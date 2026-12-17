'use strict';
require('dotenv').config();
const { connect } = require('../lib/p05-db');
const C = require('../lib/p05-cassandra'),
  P = require('../lib/p05-partitions'),
  D = require('../lib/p05-demo');
const { windowFor, arg } = require('./p05-window');
async function main() {
  if (!process.argv.includes('--confirm-simulated') || process.env.VERCEL)
    throw Error('Local simulated load only. Use --confirm-simulated.');
  const { from, to, days, expected } = windowFor(
    arg('days', 90),
    arg('end', new Date(Math.floor(Date.now() / P.STEP) * P.STEP).toISOString()),
  );
  const { db, client } = await connect();
  let cass,
    written = 0;
  const start = Date.now();
  try {
    cass = await C.connect();
    const stations = await D.ensureStations(db);
    if (stations.length !== 150 || stations.some((st, i) => st._id !== D.station(i + 1)._id))
      throw Error('Expected STA001 through STA150, active and simulated');
    for (const st of stations) {
      let slices = [],
        batch = [];
      for (let t = +from; t < +to; t += P.STEP) {
        batch.push(D.sample(st, new Date(t)));
        if (batch.length === 12 || (t + P.STEP) % P.DAY === 0 || t + P.STEP === +to) {
          slices.push(batch);
          batch = [];
        }
        if (slices.length === 192 || t + P.STEP === +to) {
          await C.bounded(slices, (b) => C.writeSlice(cass, b), 12);
          written += slices.reduce((n, s) => n + s.length, 0);
          slices = [];
        }
      }
      const latest = D.sample(st, new Date(+to - P.STEP));
      await C.writeLatest(cass, latest);
      await db
        .collection('stations')
        .updateOne({ _id: st._id }, { $max: { lastCommunication: latest.dateMeasured } });
      console.log(
        JSON.stringify({ station: st._id, written, expected, seconds: (Date.now() - start) / 1000 }),
      );
    }
    console.log(
      JSON.stringify({
        from,
        to,
        days,
        written,
        expected,
        seconds: (Date.now() - start) / 1000,
        source: 'simulated',
        operation: 'upsert',
      }),
    );
  } finally {
    await client.close();
    if (cass) await cass.shutdown();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
