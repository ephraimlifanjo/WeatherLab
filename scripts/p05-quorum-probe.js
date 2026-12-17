'use strict';
require('dotenv').config();
const { Client, auth, types } = require('cassandra-driver');
const { performance } = require('node:perf_hooks');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const hosts = process.env.CASSANDRA_CONTACT_POINTS;
if (
  !['cassandra1,cassandra2,cassandra3', '127.0.0.1,127.0.0.2,127.0.0.3'].includes(hosts) ||
  process.env.VERCEL
)
  throw Error('Isolated three-node P05 lab only');
async function connectFirst() {
  const ip = (await require('node:dns').promises.lookup(hosts.split(',')[0], { family: 4 })).address;
  const { AllowListPolicy, RoundRobinPolicy } = require('cassandra-driver').policies.loadBalancing;
  client = new Client({
    contactPoints: [ip],
    localDataCenter: 'datacenter1',
    policies: { loadBalancing: new AllowListPolicy(new RoundRobinPolicy(), [ip + ':9042']) },
    authProvider: new auth.PlainTextAuthProvider(
      process.env.CASSANDRA_USERNAME,
      process.env.CASSANDRA_PASSWORD,
    ),
    socketOptions: { readTimeout: 7000 },
  });
  await client.connect();
}
let client;
const opts = { prepare: true, consistency: types.consistencies.localQuorum };
const id = 'probe-' + randomUUID();
const write = (value) =>
  client.execute('INSERT INTO p05_weather.lww_demo (id,value) VALUES (?,?)', [id, value], opts);
const read = async () =>
  (await client.execute('SELECT value FROM p05_weather.lww_demo WHERE id=?', [id], opts)).first()?.value;
const isUnavailable = (err) =>
  err.code === types.responseErrorCodes.unavailableException ||
  Object.values(err.innerErrors || {}).some(isUnavailable);
async function run() {
  const phase = process.argv[2];
  await connectFirst();
  const results = { phase, utc: new Date(), rf: 3, consistency: 'LOCAL_QUORUM' };
  if (phase === 'two-down') {
    await write(16);
    assert.equal(await read(), 16);
    console.error('PROBE_CONNECTED');
    await sleep(Number(process.env.P05_PROBE_WAIT_MS || 45000));
    results.utc = new Date();
    for (const [title, call] of [
      ['read', read],
      ['write', () => write(42)],
    ]) {
      await assert.rejects(call, (e) => {
        if (!isUnavailable(e)) return false;
        results[title] = e.code === 0x1000 ? e.message : 'UnavailableException';
        return true;
      });
    }
  } else {
    assert.ok(['healthy', 'transition', 'one-down', 'recovered'].includes(phase));
    const times = [],
      errors = {};
    const count = phase === 'transition' ? 80 : 60;
    for (let i = 1; i <= count; i++) {
      const start = performance.now();
      try {
        await write(i);
        assert.equal(await read(), i);
        times.push(performance.now() - start);
      } catch (e) {
        if (phase !== 'transition' || e.name === 'AssertionError') throw e;
        errors[e.name] = (errors[e.name] || 0) + 1;
      }
      if (phase === 'transition') await sleep(150);
    }
    times.sort((a, b) => a - b);
    const percentile = (p) => Number(times[Math.ceil(p * times.length) - 1]?.toFixed(3));
    Object.assign(results, {
      attempted: count,
      confirmedPairs: times.length,
      errors,
      medianMs: percentile(0.5),
      p95Ms: percentile(0.95),
    });
    assert.ok(times.length > 0);
  }
  console.log(JSON.stringify(results));
}
run()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => client?.shutdown());
