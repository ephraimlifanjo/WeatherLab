'use strict';
require('dotenv').config();
const { connect } = require('../lib/p05-db');
const C = require('../lib/p05-cassandra'),
  P = require('../lib/p05-partitions'),
  D = require('../lib/p05-demo');
const { windowFor, arg } = require('./p05-window');
async function verify() {
  const { from, to, days, expected, perStation } = windowFor(arg('days', 90), arg('end'));
  const { db, client } = await connect();
  let cass;
  try {
    cass = await C.connect();
    const stations = await db
      .collection('stations')
      .find({ source: 'simulated', status: 'active' })
      .sort({ _id: 1 })
      .limit(150)
      .toArray();
    const counts = await C.bounded(
      stations,
      async (st) => {
        const count = await C.countRange(st._id, from, to);
        const rows = await C.read(st._id, from, to);
        let gaps = 0,
          incorrect = 0;
        for (let index = 0; index < rows.length; index++) {
          const row = rows[index];
          if (+row.dateMeasured !== +to - (index + 1) * P.STEP) gaps++;
          const reference = D.sample(st, row.dateMeasured);
          if (
            [
              'source',
              'temperatureC',
              'humidityPct',
              'precipitationMm',
              'windSpeedKmh',
              'windDirectionDeg',
              'pressureHpa',
            ].some((key) => reference[key] !== row[key])
          )
            incorrect++;
        }
        return { stationId: st._id, count, gaps, incorrect, read: rows.length };
      },
      3,
    );
    const actual = counts.reduce((n, x) => n + x.count, 0);
    const complete =
      counts.length === 150 &&
      counts.every(
        (x, i) =>
          x.stationId === D.station(i + 1)._id &&
          x.count === perStation &&
          x.read === perStation &&
          !x.gaps &&
          !x.incorrect,
      );
    console.log(
      JSON.stringify(
        { from, to, days, actual, expected, stations: stations.length, complete, counts },
        null,
        2,
      ),
    );
    if (!complete) process.exitCode = 1;
  } finally {
    await client.close();
    if (cass) await cass.shutdown();
  }
}
verify().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
