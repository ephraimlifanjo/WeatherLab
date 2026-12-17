'use strict';
require('dotenv').config();
const fs = require('node:fs');
const C = require('../lib/p05-cassandra'),
  S = require('../lib/p05-service'),
  P = require('../lib/p05-partitions');
const { connect } = require('../lib/p05-db');
const { windowFor, arg } = require('./p05-window');
async function run() {
  const { from, to } = windowFor(90, arg('end'));
  const { db, client } = await connect();
  let cass;
  try {
    cass = await C.connect();
    const profiles = await db
      .collection('stations')
      .find(
        { source: 'simulated', status: 'active' },
        { projection: { name: 1, locality: 1, department: 1, coordinates: 1 } },
      )
      .sort({ _id: 1 })
      .limit(150)
      .toArray();
    const stations = await C.bounded(
      profiles,
      async (st) => {
        const dayStart = new Date(+to - P.DAY);
        const rows = (await C.read(st._id, dayStart, to)).reverse();
        if (
          rows.length !== 288 ||
          rows.some(
            (row, i) => row.source !== 'simulated' || +row.dateMeasured !== +dayStart + i * P.STEP,
          )
        )
          throw Error(st._id + ' incomplete');
        const stats = S.aggregate(rows)[0];
        return {
          id: st._id,
          place: st.locality,
          department: st.department,
          position: st.coordinates.coordinates.map((v) => +v.toFixed(5)),
          temp: +stats.temperatureC.toFixed(2),
          rain: +stats.rainfallMm.toFixed(1),
          series: rows.map((x) => [x.temperatureC, x.humidityPct, x.precipitationMm, x.windSpeedKmh]),
        };
      },
      6,
    );
    if (stations.length !== 150) throw Error('150 profiles required');
    const example = {};
    for (const id of ['STA001', 'STA002']) {
      const rows = await C.read(id, from, to);
      const month = rows.filter((x) => P.month(x.dateMeasured) === '2026-11');
      example[id] = {
        total: S.aggregate(rows),
        november: S.aggregate(month),
        week: P.rolling(rows, new Date(+to - 7 * P.DAY), to),
      };
    }
    fs.writeFileSync(
      'public/observations.js',
      'window.P05_SNAPSHOT=' +
        JSON.stringify({ day: new Date(+to - P.DAY).toISOString().slice(0, 10), stations }) +
        ';\n',
    );
    console.log(JSON.stringify({ from, to, example }, null, 2));
  } finally {
    await client.close();
    if (cass) await cass.shutdown();
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
