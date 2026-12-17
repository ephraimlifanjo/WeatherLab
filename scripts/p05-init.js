'use strict';
require('dotenv').config();
const { connect } = require('../lib/p05-db'),
  A = require('../lib/p05-auth'),
  D = require('../lib/p05-demo'),
  C = require('../lib/p05-cassandra');
(async () => {
  const email = String(process.env.P05_ADMIN_EMAIL || '')
      .trim()
      .toLowerCase(),
    password = process.env.P05_ADMIN_PASSWORD;
  if (email === 'demo@weatherlab.test' || !/^\S+@\S+\.\S+$/.test(email))
    throw Error('Set P05_ADMIN_EMAIL');
  const passwordHash = await A.hashPassword(password);
  const { db, client } = await connect();
  try {
    await db
      .collection('users')
      .updateOne(
        { email },
        {
          $setOnInsert: {
            _id: require('node:crypto').randomUUID(),
            email,
            name: 'Administrateur P05',
            role: 'administrator',
            active: true,
            passwordHash,
            createdAt: new Date(),
          },
        },
        { upsert: true },
      );
    if (process.argv.includes('--demo')) {
      const demo = 'demo@weatherlab.test';

      await db
        .collection('users')
        .updateOne(
          { email: demo },
          {
            $setOnInsert: {
              _id: require('node:crypto').randomUUID(),
              email: demo,
              name: 'Visiteur P05',
              role: 'observer',
              active: true,
              passwordHash: await A.hashPassword('WeatherLabDemo2026!'),
              createdAt: new Date(),
            },
          },
          { upsert: true },
        );
      const stations = await D.ensureStations(db);
      console.log('Demo station profiles:', stations.length);
    }
    console.log(JSON.stringify(await C.topology()));
  } finally {
    await client.close();
    try {
      await (await C.connect()).shutdown();
    } catch {}
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
