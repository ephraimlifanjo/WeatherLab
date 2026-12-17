'use strict';
require('dotenv').config();
const test = require('node:test'),
  assert = require('node:assert/strict');
test(
  'Isolated P05: Cassandra QUORUM, MongoDB profiles and Q1–Q5',
  { skip: process.env.P05_DISTRIBUTED_TEST !== '1', timeout: 180000 },
  async () => {
    if (
      !['cassandra1,cassandra2,cassandra3', '127.0.0.1,127.0.0.2,127.0.0.3'].includes(
        process.env.CASSANDRA_CONTACT_POINTS,
      ) ||
      !['mongo:27017', '127.0.0.1:27027'].includes(new URL(process.env.MONGODB_URI).host) ||
      process.env.VERCEL
    )
      throw Error('Use the isolated Docker Compose lab, not a cloud or production database');
    const C = require('../lib/p05-cassandra'),
      D = require('../lib/p05-demo'),
      S = require('../lib/p05-service'),
      P = require('../lib/p05-partitions'),
      { connect } = require('../lib/p05-db');
    const { db, client } = await connect();
    let cass;
    try {
      cass = await C.connect();
      const top = await C.topology();
      assert.ok([3, 4].includes(top.hosts.filter((h) => h.up).length));
      assert.equal(String(top.replication.datacenter1), '3');
      const stations = await D.ensureStations(db);
      assert.equal(stations.length, 150);
      const now = new Date(Math.floor(Date.now() / P.STEP) * P.STEP - 300000);
      const s = stations.find((x) => x._id === 'STA002');
      const m = D.sample(s, now);
      const ingest = await S.ingest(db, 'cassandra', m);
      assert.equal(ingest.measurement.precipitationMm, m.precipitationMm);
      assert.ok((await S.ingest(db, 'cassandra', m)).duplicate);
      const day = P.dayRange(now.toISOString().slice(0, 10));
      assert.ok((await C.read(s._id, day.from, day.to)).some((x) => +x.dateMeasured === +now));
      const department = await S.stationLatest(db, { department: 'Mbéré' });
      assert.equal(department.length, 30);
      const period = P.range(P.month(now));
      const aggregate = S.aggregate(await C.read(s._id, period.from, period.to));
      assert.ok(aggregate[0].rainfallMm >= m.precipitationMm);
      const noon = new Date(now);
      noon.setUTCHours(12, 0, 0, 0);
      if (+noon > +now) noon.setUTCDate(noon.getUTCDate() - 1);
      await S.ingest(db, 'cassandra', D.sample(s, noon));
      assert.ok(
        await db
          .collection('alerts')
          .countDocuments({ stationId: s._id, type: 'heavy_rainfall', status: 'active' }),
      );
      const failures = await S.failures(db);
      assert.ok(!failures.some((x) => x.stationId === 'STA002'));
      const lww = await C.lww();
      assert.equal(lww.passed, true);
      console.log('LWW real Cassandra', JSON.stringify(lww));
    } finally {
      await client.close();
      if (cass) await cass.shutdown();
    }
  },
);
