'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  P = require('../lib/p05-partitions'),
  D = require('../lib/p05-demo');
test('station-month boundaries and 5-minute volume', () => {
  assert.deepEqual(P.months(new Date('2026-08-29T00:00Z'), new Date('2026-11-01T00:00Z')), [
    '2026-08',
    '2026-09',
    '2026-10',
  ]);
  assert.equal((150 * 90 * 24 * 60) / 5, 3888000);
  assert.throws(() => P.dayRange('2026-02-30'));
});
test('150 unique stations in 5 departments, four essential sensors with optional sensors', () => {
  const stations = Array.from({ length: 150 }, (_, i) => D.station(i + 1));
  assert.equal(new Set(stations.map((s) => s._id)).size, 150);
  assert.equal(new Set(stations.map((s) => s.department)).size, 5);
  assert.equal(stations.filter((s) => s.department === 'Vina').length, 30);
  assert.equal(stations[0].sensors.length, 4);
  assert.equal(stations[14].sensors.length, 6);
});
test('rolling mean weighted by observations, excludes missing days', () => {
  const day = new Date('2026-11-01T00:00Z'),
    rows = [
      { dateMeasured: day, temperatureC: 20, precipitationMm: 1 },
      { dateMeasured: new Date(+day + 300000), temperatureC: 30, precipitationMm: 2 },
      { dateMeasured: new Date(+day + 86400000), temperatureC: 40, precipitationMm: 3 },
    ];
  const result = P.rolling(rows, day, new Date(+day + 2 * 86400000));
  assert.equal(result[1].averageTemperature, 30);
  assert.equal(result[1].rainfallMm, 6);
  assert.equal(result[1].count, 3);
});
