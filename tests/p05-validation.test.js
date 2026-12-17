'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  V = require('../lib/p05-validation'),
  A = require('../lib/p05-auth');
const sample = {
  stationId: 'STA001',
  dateMeasured: '2026-01-01T00:00:00Z',
  temperatureC: 40,
  humidityPct: 60,
  precipitationMm: 55,
  windSpeedKmh: 75,
  windDirectionDeg: 180,
  pressureHpa: 900,
  source: 'simulated',
  units: V.units,
};
test('valid measurement and three alerts', () => {
  const m = V.measurement(sample);
  assert.equal(m.metadata.stationId, 'STA001');
  assert.equal(V.alertRules(m, V.defaults).length, 3);
});
test('reject out of range, string values, wrong units, unknown source and dates without zones', () => {
  for (const patch of [
    { humidityPct: 101 },
    { temperatureC: '28' },
    { units: {} },
    { source: 'unknown' },
    { dateMeasured: '2026-01-01' },
    { windDirectionDeg: 360 },
  ])
    assert.throws(() => V.measurement({ ...sample, ...patch }), { status: 400 });
});
test('date filters and thresholds', () => {
  assert.throws(() => V.filter({ from: '2026-01-02T00:00:00Z', to: '2026-01-01T00:00:00Z' }));
  assert.equal(V.filter({ stationId: 'STA001' })['metadata.stationId'], 'STA001');
  assert.throws(() => V.thresholds({ ...V.defaults, silentMinutes: 0 }));
});
test('passwords are hashed and verified', async () => {
  const p = 'test-passphrase-123';
  const hash = await A.hashPassword(p);
  assert.notEqual(hash, p);
  assert.equal(await A.verifyPassword(p, hash), true);
  assert.equal(await A.verifyPassword('wrong', hash), false);
});
