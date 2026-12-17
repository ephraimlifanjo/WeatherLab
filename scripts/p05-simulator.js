'use strict';
require('dotenv').config();
const { connect } = require('../lib/p05-db'),
  C = require('../lib/p05-cassandra'),
  P = require('../lib/p05-partitions'),
  D = require('../lib/p05-demo'),
  S = require('../lib/p05-service');
let stopped = false;
for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, () => {
    stopped = true;
  });
(async () => {
  const { db, client } = await connect();
  const cass = await C.connect();
  let lastSlot = -1;
  try {
    while (!stopped) {
      const slot = Math.floor(Date.now() / P.STEP) * P.STEP;
      if (slot !== lastSlot) {
        const stations = await db
          .collection('stations')
          .find({ source: 'simulated', status: 'active' })
          .limit(150)
          .toArray();
        await C.bounded(
          stations,
          async (st) => {
            const m = D.sample(st, new Date(slot));
            await S.ingest(db, 'cassandra', m);
          },
          8,
        );
        lastSlot = slot;
        console.log(
          JSON.stringify({ time: new Date(slot), inserted: stations.length, source: 'simulated' }),
        );
        if (new Date(slot).getUTCMinutes() === 0) {
          await S.scanSilent(db);
          await C.bounded(stations, (st) => S.scanDrought(db, st._id), 4);
        }
      }
      await new Promise((r) => setTimeout(r, 5000));
    }
  } finally {
    await client.close();
    await cass.shutdown();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
