'use strict';
require('dotenv').config();
const { randomUUID } = require('node:crypto');
const { MongoClient } = require('mongodb');
const D = require('../lib/p05-demo');
const { performance } = require('node:perf_hooks');
const assert = require('node:assert/strict');
async function evaluate() {
  const uri = process.env.MONGODB_URI;
  if (
    process.env.VERCEL ||
    !['mongo:27017', '127.0.0.1:27027', 'localhost:27017', '127.0.0.1:27017'].includes(new URL(uri).host)
  )
    throw Error('Benchmark requires a dedicated local database');
  const client = new MongoClient(uri);
  const name = 'bench_' + randomUUID().replaceAll('-', '');
  const col = client.db('meteo_adamaoua').collection(name);
  try {
    await client.connect();
    await col.insertMany(Array.from({ length: 150 }, (_, i) => D.station(i + 1)));
    const tests = [
      {
        name: 'department',
        filter: { department: 'Vina', status: 'active' },
        keys: { department: 1, status: 1 },
      },
      { name: 'locality', filter: { locality: 'Meiganga' }, keys: { locality: 1 } },
    ];
    async function plan(filter) {
      const query = () => col.find(filter).toArray();
      const report = await col.find(filter).explain('executionStats');
      const s = report.executionStats;
      const sample = await query();
      const timings = [];
      for (let i = 0; i < 31; i++) {
        const t = performance.now();
        await query();
        timings.push(performance.now() - t);
      }
      timings.sort((a, b) => a - b);
      return {
        ids: sample.map((x) => x._id).sort(),
        plan: JSON.stringify(report.queryPlanner.winningPlan).includes('IXSCAN') ? 'IXSCAN' : 'COLLSCAN',
        docs: s.totalDocsExamined,
        keys: s.totalKeysExamined,
        returned: s.nReturned,
        serverMs: s.executionTimeMillis,
        medianMs: +timings[15].toFixed(3),
        p95Ms: +timings[29].toFixed(3),
      };
    }
    for (const test of tests) {
      test.before = await plan(test.filter);
      const index = await col.createIndex(test.keys);
      test.after = await plan(test.filter);
      assert.deepEqual(test.before.ids, test.after.ids);
      assert.equal(test.after.returned, 30);
      assert.equal(test.after.plan, 'IXSCAN');
      delete test.before.ids;
      delete test.after.ids;
      await col.dropIndex(index);
    }
    console.log(
      JSON.stringify(
        {
          version: (await client.db().command({ buildInfo: 1 })).version,
          profiles: 150,
          repeat: 31,
          tests,
        },
        null,
        2,
      ),
    );
  } finally {
    await col.drop().catch(() => {});
    await client.close();
  }
}
evaluate().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
