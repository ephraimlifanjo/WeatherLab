'use strict';
// Only for isolated Compose or native labs. No connection to production.
require('dotenv').config();
const { Client, auth } = require('cassandra-driver');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const hosts = process.env.CASSANDRA_CONTACT_POINTS || '';
const pass = process.env.CASSANDRA_PASSWORD || '';
if (
  !['cassandra1,cassandra2,cassandra3', '127.0.0.1,127.0.0.2,127.0.0.3'].includes(hosts) ||
  process.env.VERCEL ||
  process.env.CASSANDRA_USERNAME !== 'p05' ||
  !/^[A-Za-z0-9_-]{20,120}$/.test(pass)
)
  throw Error('Invalid local lab configuration');
const open = (user, password) =>
  new Client({
    contactPoints: hosts.split(','),
    localDataCenter: 'datacenter1',
    authProvider: new auth.PlainTextAuthProvider(user, password),
    socketOptions: { connectTimeout: 4000 },
  });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function ready() {
  const app = open('p05', pass);
  try {
    await app.connect();
    await app.execute('SELECT * FROM p05_weather.latest_by_station LIMIT 1');
    return true;
  } catch {
    return false;
  } finally {
    await app.shutdown();
  }
}
async function provision() {
  if (await ready()) return;
  for (let index = 0; index < 45; index++) {
    const admin = open('cassandra', 'cassandra');
    try {
      await admin.connect();
      if (admin.hosts.values().filter((h) => h.isUp()).length < 3) {
        await pause(3000);
        continue;
      }
      await admin.execute(
        "ALTER KEYSPACE system_auth WITH replication={'class':'NetworkTopologyStrategy','datacenter1':3}",
      );
      const ddl = readFileSync(join(__dirname, '../db/schema-p05.cql'), 'utf8').replace(/^--.*$/gm, '');
      for (const command of ddl
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean))
        await admin.execute(command);
      await admin.execute("CREATE ROLE IF NOT EXISTS p05 WITH LOGIN=true AND PASSWORD='" + pass + "'");
      for (const privilege of ['SELECT', 'MODIFY'])
        await admin.execute('GRANT ' + privilege + ' ON KEYSPACE p05_weather TO p05');
      if (!(await ready())) {
        await pause(2000);
        continue;
      }
      // A fresh random local password replaces the image default, outside the repository.
      const master = process.env.P05_CQL_ROOT || randomBytes(32).toString('hex');
      if (!/^[A-Za-z0-9_-]{20,120}$/.test(master)) throw Error('Invalid maintenance password');
      await admin.execute("ALTER ROLE cassandra WITH PASSWORD='" + master + "'");
      return;
    } catch (e) {
      if (index === 44)
        throw Error('Cannot provision local cluster, check account and volumes (' + e.name + ')');
      await pause(2500);
    } finally {
      await admin.shutdown();
    }
  }
  throw Error('Three healthy nodes required');
}
provision()
  .then(() => console.log('P05 schema and application role ready.'))
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
