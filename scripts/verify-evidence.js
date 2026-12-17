'use strict';
const folder = process.argv[2] || 'evidence/2026-12-17';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (file) => fs.readFileSync(folder + '/' + file, 'utf8').trim();
const parse = (file) => JSON.parse(read(file + '.json'));
for (const file of ['volume', 'volume-4']) {
  const v = parse(file);
  assert.equal(v.actual, 3888000);
  assert.equal(v.expected, v.actual);
  assert.equal(v.complete, true);
  assert.equal(new Set(v.counts.map((row) => row.stationId)).size, 150);
  for (const row of v.counts) {
    assert.equal(row.count, 25920);
    assert.equal(row.gaps + row.incorrect, 0);
    assert.equal(row.read, row.count);
  }
}
const tokens = (n) =>
  new Map(
    read('ring-' + n + '.txt')
      .split('\n')
      .filter((s) => /Up\s+Normal/.test(s))
      .map((row) => {
        const x = row.trim().split(/\s+/);
        return [x.at(-1), x[0]];
      }),
  );
const a = tokens(3),
  b = tokens(4);
assert.equal(a.size, 48);
assert.equal(b.size, 64);
for (const [token, host] of a) assert.equal(b.get(token), host);
for (const phase of ['healthy', 'one-down', 'recovered']) {
  const test = parse(phase);
  assert.equal(test.attempted, 60);
  assert.equal(test.confirmedPairs, test.attempted);
}
const loss = parse('two-down');
assert.equal(loss.read, 'UnavailableException');
assert.equal(loss.write, 'UnavailableException');
const batches = read('simulator.jsonl')
  .split('\n')
  .map((x) => JSON.parse(x));
assert.ok(batches.length >= 2);
assert.ok(batches.every((b) => b.inserted === 150));
assert.equal(Date.parse(batches[1].time) - Date.parse(batches[0].time), 300000);
const result = parse('api');
for (let i = 1; i <= 8; i++)
  assert.ok(result.calls.some((x) => x.route.split('?')[0] === 'p05/q' + i && x.status === 200));
for (const test of parse('indexes').tests) {
  assert.equal(test.before.returned, test.after.returned);
  assert.equal(test.after.plan, 'IXSCAN');
  assert.ok(test.after.docs < test.before.docs);
}
const lww = JSON.parse(read('tests.txt').split('LWW real Cassandra ')[1].split('\n')[0]);
assert.equal(lww.passed, true);
assert.deepEqual([lww.first.value, lww.replay.value, lww.newer.value], [31, 31, 35]);
console.log(
  'Evidence verified: 2 counts, 48/64 tokens, quorum, LWW, simulator, Q1–Q8 and two index plans.',
);
