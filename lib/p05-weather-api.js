'use strict';
const crypto = require('node:crypto');
const vars =
  'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure';
const hourly = vars + ',apparent_temperature';
const ttl = 30 * 60000;
const finite = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const dt = (x) => new Date(x.endsWith('Z') ? x : x + 'Z');
function normalize(c) {
  return {
    temperatureC: finite(c.temperature_2m),
    humidityPct: finite(c.relative_humidity_2m),
    precipitationMm: finite(c.precipitation),
    windSpeedKmh: finite(c.wind_speed_10m),
    windDirectionDeg: finite(c.wind_direction_10m),
    pressureHpa: finite(c.surface_pressure),
    weatherCode: finite(c.weather_code),
    apparentTemperatureC: finite(c.apparent_temperature),
  };
}
async function json(url, options = {}) {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Error('Weather provider HTTP ' + r.status);
  return r.json();
}
function coord(s) {
  const [lon, lat] = s.coordinates.coordinates;
  return { latitude: lat.toFixed(4), longitude: lon.toFixed(4) };
}
function record(s, provider, dateMeasured, values, extra = {}) {
  return {
    stationId: s._id,
    provider,
    dateMeasured,
    location: s.coordinates,
    locationQuality: s.locationQuality,
    kind: 'model_estimate',
    ...values,
    ...extra,
  };
}
function digest(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}
async function store(db, rows) {
  if (!rows.length) return;
  for (let i = 0; i < rows.length; i += 500) {
    await db.collection('weather_api_records').bulkWrite(
      rows
        .slice(i, i + 500)
        .map((m) => ({
          updateOne: {
            filter: { _id: digest(m.stationId + '|' + m.provider + '|' + m.dateMeasured.toISOString()) },
            update: { $setOnInsert: { ...m, storedAt: new Date() } },
            upsert: true,
          },
        })),
      { ordered: false },
    );
  }
}
async function openCurrent(stations) {
  const cs = stations.map(coord),
    q = new URLSearchParams({
      latitude: cs.map((x) => x.latitude).join(','),
      longitude: cs.map((x) => x.longitude).join(','),
      current: vars + ',apparent_temperature',
      hourly: 'temperature_2m,weather_code,precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      forecast_days: '5',
      timezone: 'GMT',
    });
  const d = await json('https://api.open-meteo.com/v1/forecast?' + q);
  const list = Array.isArray(d) ? d : [d];
  if (list.length !== stations.length) throw Error('Unexpected provider response count');
  return list.map((v, i) => {
    if (!v.current || !Number.isFinite(v.current.temperature_2m))
      throw Error('Missing provider temperature');
    const at = dt(v.current.time);
    const h = v.hourly || {},
      daily = v.daily || {};
    return {
      ...record(stations[i], 'Open-Meteo', at, normalize(v.current), {
        grid: { latitude: v.latitude, longitude: v.longitude },
        intervalSeconds: v.current.interval,
      }),
      hourly: (h.time || [])
        .map((time, j) => ({
          time,
          temperature: h.temperature_2m[j],
          code: h.weather_code[j],
          rainChance: h.precipitation_probability[j],
        }))
        .filter((x) => +dt(x.time) >= +at)
        .slice(0, 24),
      daily: (daily.time || []).map((date, j) => ({
        date,
        high: daily.temperature_2m_max[j],
        low: daily.temperature_2m_min[j],
        code: daily.weather_code[j],
        rainChance: daily.precipitation_probability_max[j],
      })),
    };
  });
}
async function metCurrent(s) {
  const c = coord(s),
    q = new URLSearchParams({ lat: c.latitude, lon: c.longitude });
  const response = await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?' + q, {
    headers: { 'User-Agent': 'WeatherLab-P05/1.0 https://github.com/ephraimlifanjo/WeatherLab' },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error('MET Norway HTTP ' + response.status);
  const d = await response.json();
  const ts = d.properties?.timeseries || [],
    v = ts[0],
    a = v?.data?.instant?.details;
  if (!a || !Number.isFinite(a.air_temperature)) throw Error('Missing MET temperature');
  const expires = Date.parse(response.headers.get('expires') || '');
  return {
    ...record(s, 'MET Norway', new Date(v.time), {
      temperatureC: a.air_temperature,
      humidityPct: finite(a.relative_humidity),
      windSpeedKmh: finite(a.wind_speed) == null ? null : a.wind_speed * 3.6,
      windDirectionDeg: finite(a.wind_from_direction),
      pressureHpa: null,
      precipitationMm: null,
      weatherCode: null,
      symbol: v.data.next_1_hours?.summary?.symbol_code || null,
    }),
    expiresAt: new Date(
      Number.isFinite(expires) ? Math.max(expires, Date.now() + ttl) : Date.now() + ttl,
    ),
    hourly: ts
      .slice(0, 24)
      .map((x) => ({
        time: x.time,
        temperature: x.data.instant.details.air_temperature,
        symbol: x.data.next_1_hours?.summary?.symbol_code,
      })),
    daily: [],
  };
}
async function saveCurrent(db, rows) {
  await store(
    db,
    rows.map(({ hourly, daily, expiresAt, ...x }) => x),
  );
  if (rows.length)
    await db.collection('weather_api_latest').bulkWrite(
      rows.map((row) => {
        const { _id, ...data } = row;
        return {
          updateOne: {
            filter: { _id: row.stationId },
            update: {
              $set: {
                ...data,
                fetchedAt: new Date(),
                expiresAt: row.expiresAt || new Date(Date.now() + ttl),
              },
            },
            upsert: true,
          },
        };
      }),
      { ordered: false },
    );
}
let refreshPending;
let retryAfter = 0;
async function network(db) {
  if (refreshPending) return refreshPending;
  refreshPending = (async () => {
    const stations = await db
      .collection('stations')
      .find({ status: 'active' }, { projection: { stationSecretHash: 0 } })
      .sort({ _id: 1 })
      .limit(150)
      .toArray();
    const ids = stations.map((s) => s._id);
    const cached = await db
      .collection('weather_api_latest')
      .find({ _id: { $in: ids } })
      .toArray();
    const known = new Map(cached.map((x) => [x._id, x]));
    const missing = stations.filter(
      (s) => !known.has(s._id) || +new Date(known.get(s._id).expiresAt) < Date.now(),
    );
    const groups = [];
    for (let i = 0; Date.now() >= retryAfter && i < missing.length; i += 10)
      groups.push(missing.slice(i, i + 10));
    const errors = [];
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(4, groups.length) }, async () => {
        while (cursor < groups.length) {
          const g = groups[cursor++];
          try {
            await saveCurrent(db, await openCurrent(g));
          } catch (e) {
            errors.push(e.message);
          }
        }
      }),
    );
    if (errors.length) retryAfter = Date.now() + 5 * 60000;
    const rows = await db
      .collection('weather_api_latest')
      .find({ _id: { $in: ids } }, { projection: { hourly: 0, daily: 0 } })
      .toArray();
    return {
      items: rows,
      total: stations.length,
      available: rows.length,
      fresh: rows.filter((x) => +new Date(x.expiresAt) > Date.now()).length,
      errors: errors.length,
      kind: 'model_estimates',
    };
  })().finally(() => {
    refreshPending = null;
  });
  return refreshPending;
}
async function detail(db, id) {
  const s = await db
    .collection('stations')
    .findOne({ _id: id }, { projection: { stationSecretHash: 0 } });
  if (!s) throw Object.assign(Error('Station introuvable.'), { status: 404 });
  let row = await db.collection('weather_api_latest').findOne({ _id: id });
  if (row && +new Date(row.expiresAt) > Date.now()) return { weather: row, stale: false };
  try {
    await saveCurrent(db, await openCurrent([s]));
  } catch (e) {
    try {
      await saveCurrent(db, [await metCurrent(s)]);
    } catch {
      if (row) return { weather: row, stale: true };
      throw Object.assign(Error('Weather providers unavailable.'), { status: 503 });
    }
  }
  row = await db.collection('weather_api_latest').findOne({ _id: id });
  return { weather: row, stale: false };
}
async function history(db, id) {
  await db.collection('weather_api_records').createIndex({ stationId: 1, provider: 1, dateMeasured: 1 });
  const s = await db.collection('stations').findOne({ _id: id });
  if (!s) throw Object.assign(Error('Station introuvable.'), { status: 404 });
  const end = new Date(Date.now() - 6 * 86400000),
    start = new Date(+end - 89 * 86400000),
    a = start.toISOString().slice(0, 10),
    b = end.toISOString().slice(0, 10);
  const marker = 'weather_archive:' + id + ':' + b;
  const filter = {
    stationId: id,
    provider: 'Open-Meteo archive',
    dateMeasured: { $gte: dt(a), $lt: new Date(+dt(b) + 86400000) },
  };
  if (!(await db.collection('settings').findOne({ _id: marker }))) {
    const q = new URLSearchParams({ ...coord(s), start_date: a, end_date: b, hourly, timezone: 'GMT' });
    const d = await json('https://archive-api.open-meteo.com/v1/archive?' + q),
      h = d.hourly;
    if (!h?.time?.length) throw Error('Archive unavailable');
    const rows = h.time
      .map((t, i) =>
        record(
          s,
          'Open-Meteo archive',
          dt(t),
          normalize(Object.fromEntries(hourly.split(',').map((k) => [k, h[k]?.[i]]))),
          { kind: 'historical_reanalysis', intervalSeconds: 3600 },
        ),
      )
      .filter((x) => x.temperatureC !== null);
    await store(db, rows);
    await db
      .collection('settings')
      .updateOne({ _id: marker }, { $set: { count: rows.length, at: new Date() } }, { upsert: true });
  }
  const rows = await db
    .collection('weather_api_records')
    .find(filter)
    .sort({ dateMeasured: 1 })
    .toArray();
  const groups = new Map();
  for (const r of rows) {
    const day = r.dateMeasured.toISOString().slice(0, 10);
    const g = groups.get(day) || {
      date: day,
      count: 0,
      sum: 0,
      high: -Infinity,
      low: Infinity,
      rain: 0,
    };
    g.count++;
    g.sum += r.temperatureC;
    g.high = Math.max(g.high, r.temperatureC);
    g.low = Math.min(g.low, r.temperatureC);
    g.rain += r.precipitationMm || 0;
    groups.set(day, g);
  }
  return {
    count: rows.length,
    from: a,
    to: b,
    days: [...groups.values()].map((g) => ({
      date: g.date,
      mean: g.sum / g.count,
      high: g.high,
      low: g.low,
      rain: g.rain,
      count: g.count,
    })),
    provider: 'Open-Meteo archive',
    intervalSeconds: 3600,
  };
}
module.exports = { network, detail, history };
