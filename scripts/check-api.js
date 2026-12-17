'use strict';
// This test always targets the local application, never a public endpoint.
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:3000/api/';
let token = '';
const report = { utc: new Date(), calls: [] };
async function request(route, body, expected = 200, method = body ? 'POST' : 'GET') {
  const result = await fetch(base + route, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(45000),
  });
  const data = await result.json();
  assert.equal(result.status, expected, route + ' ' + data.error);
  report.calls.push({ route, status: result.status, rows: data.items?.length });
  return data;
}
async function main() {
  const state = await request('health');
  assert.equal(state.mongo, 'connected');
  assert.equal(state.cassandra, 'connected');
  assert.equal(state.measurementMode, 'cassandra');
  report.health = state;
  await request('stations', null, 401);
  const auth = await request('auth/login', {
    email: 'demo@weatherlab.test',
    password: 'WeatherLabDemo2026!',
  });
  assert.equal(auth.user.role, 'observer');
  token = auth.token;
  try {
    const list = (await request('stations')).items;
    assert.equal(list.filter((x) => /^STA\d{3}$/.test(x._id)).length, 150);
    assert.ok(list.every((st) => !('stationSecretHash' in st)));
    const day = list.find((x) => x._id === 'STA001').latest.dateMeasured.slice(0, 10);
    const station = '?stationId=STA001';
    const month = station + '&month=' + day.slice(0, 7) + '&source=simulated';
    const q1 = await request('p05/q1' + station + '&day=' + day + '&source=simulated');
    assert.ok(q1.items.length > 0 && q1.items.length <= 288);
    assert.equal(
      (await request('p05/q2?department=Vina')).items.filter((x) => x.source === 'simulated').length,
      30,
    );
    const q3 = await request('p05/q3' + month);
    assert.equal(q3.items[0].rainfallMm, 0);
    assert.ok((await request('p05/q4')).items.every((x) => x.status === 'active'));
    assert.ok(
      (await request('p05/q5')).items.every(
        (x) => x.minutesSinceLast === null || x.minutesSinceLast >= 60,
      ),
    );
    assert.ok((await request('p05/q6' + month)).items[0].days.length >= 28);
    assert.ok(Array.isArray((await request('p05/q7')).items));
    assert.ok((await request('p05/q8' + station)).items.length >= 1);
    const near = await request('stations/near?lon=13.5833&lat=7.3167&km=2');
    assert.ok(near.items.some((st) => st._id === 'STA001'));
    await request('stations/near?lon=500&lat=7', null, 400);
    await request('p05/q1' + station + '&day=2026-02-30', null, 400);
    await request('p05/q8?stationId=ABSENT', null, 404);
    await request('p05/lww', {}, 403);
    await request('users', null, 403);
    assert.ok((await request('p05/topology')).hosts.length >= 3);
  } finally {
    await request('auth/logout', {});
  }
  await request('auth/me', null, 401);
  console.log(JSON.stringify(report, null, 2));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
