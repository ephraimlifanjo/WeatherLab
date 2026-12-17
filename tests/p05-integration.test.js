'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const { windowFor } = require('../scripts/p05-window');
const C = require('../lib/p05-cassandra'),
  D = require('../lib/p05-demo'),
  S = require('../lib/p05-service');
const time = '2026-12-17T00:00:00Z',
  now = Date.parse(time);
test('Volume and half-open UTC range use the same aligned end', () => {
  const w = windowFor(90, time, now);
  assert.deepEqual(
    [w.from.toISOString(), w.expected, w.perStation],
    ['2026-09-18T00:00:00.000Z', 3888000, 25920],
  );
  for (const bad of [null, 'x', '2026-12-17T00:05:00Z', '2026-12-16T00:00:01Z'])
    assert.throws(() => windowFor(90, bad, now));
  for (const days of [0, 1.5, 94]) assert.throws(() => windowFor(days, time, now));
});
test('Refuse batches across station or month boundaries', async () => {
  const a = D.sample(D.station(1), new Date(time));
  await assert.rejects(C.writeSlice(null, [a, D.sample(D.station(2), new Date(time))]), /partition/);
  await assert.rejects(
    C.writeSlice(null, [a, D.sample(D.station(1), new Date('2026-11-30'))]),
    /partition/,
  );
});
test('Analytics: absent optional sensors are null, zero rain remains zero, sources stay separate', () => {
  const a = D.sample(D.station(1), new Date(time));
  const rows = S.aggregate([a, { ...a, source: 'manual', precipitationMm: 20 }]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].rainfallMm, 0);
  assert.equal(rows[0].pressureHpa, null);
  assert.equal(rows[1].rainfallMm, 20);
});
test('Generator reproduces rainfall exactly at noon in Meiganga', () => {
  const row = D.sample(D.station(2), new Date('2026-11-01T12:00:00Z'));
  assert.equal(row.precipitationMm, 18);
  assert.deepEqual(row, D.sample(D.station(2), new Date('2026-11-01T12:00:00Z')));
});
