'use strict';
// Explicit online fallback; local distributed experiments retain the real Cassandra driver.
const { connect } = require('./p05-db'),
  P = require('./p05-partitions'),
  D = require('./p05-demo'),
  crypto = require('node:crypto');
const enabled = () =>
  process.env.P05_MEASUREMENT_MODE === 'mongodb' ||
  (!!process.env.VERCEL &&
    !process.env.CASSANDRA_CONTACT_POINTS &&
    !process.env.CASSANDRA_SECURE_BUNDLE_BASE64);
let indexes,
  refreshPending,
  lastRefresh = -1;
async function database() {
  const { db } = await connect();
  if (!indexes)
    indexes = Promise.all([
      db
        .collection('demo_measurements')
        .createIndex({ 'metadata.stationId': 1, dateMeasured: -1 }, { unique: true }),
      db.collection('demo_measurements').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]).catch((e) => {
      indexes = null;
      throw e;
    });
  await indexes;
  return db;
}
const idFor = (m) =>
  crypto
    .createHash('sha256')
    .update(m.metadata.stationId + '|' + new Date(m.dateMeasured).toISOString())
    .digest('hex');
const seedTime = () => Math.floor(Date.now() / P.STEP) * P.STEP;
function operation(m) {
  const _id = idFor(m);
  return {
    updateOne: {
      filter: { _id },
      update: { $setOnInsert: { ...m, _id, expiresAt: new Date(+m.dateMeasured + 14 * P.DAY) } },
      upsert: true,
    },
  };
}
async function batch(db, items) {
  for (let i = 0; i < items.length; i += 500) {
    try {
      await db
        .collection('demo_measurements')
        .bulkWrite(items.slice(i, i + 500).map(operation), { ordered: false });
    } catch (e) {
      if (!(e.writeErrors?.length && e.writeErrors.every((x) => x.code === 11000))) throw e;
    }
  }
}
async function seedAlert(db, stations, t) {
  const key = 'demo_alert_v1';
  if (await db.collection('settings').findOne({ _id: key })) return;
  const st = stations.find((x) => x._id === 'STA002');
  if (!st) return;
  const date = new Date(t);
  date.setUTCHours(12, 0, 0, 0);
  if (+date > t) date.setUTCDate(date.getUTCDate() - 1);
  const m = D.sample(st, date);
  await batch(db, [m]);
  const saved = await db.collection('demo_measurements').findOne({ _id: idFor(m) });
  const V = require('./p05-validation');
  const threshold = (await db.collection('settings').findOne({ _id: 'thresholds' }))?.values || {};
  for (const rule of V.alertRules(saved, { ...V.defaults, ...threshold })) {
    try {
      await db
        .collection('alerts')
        .updateOne(
          { stationId: st._id, type: rule.type, status: 'active' },
          {
            $setOnInsert: {
              _id: crypto.randomUUID(),
              stationId: st._id,
              department: st.department,
              ...rule,
              source: 'simulated',
              sourceMeasurementId: saved._id,
              message: rule.type,
              createdAt: date,
              status: 'active',
            },
          },
          { upsert: true },
        );
    } catch (e) {
      if (e.code !== 11000) throw e;
    }
  }
  await db
    .collection('settings')
    .updateOne({ _id: key }, { $setOnInsert: { at: new Date() } }, { upsert: true });
}

// Public demo: refresh on demand. Existing observations and manual records are never replaced.
const lag = (id) => (Number(id.slice(3)) % 20 === 0 ? 2 * 3600000 : 0);
async function seedLatest() {
  const t = seedTime();
  if (t === lastRefresh) return;
  if (!refreshPending)
    refreshPending = (async () => {
      const db = await database();
      const key = 'demo_latest_v2';
      const prior = await db.collection('settings').findOne({ _id: key });
      if (!prior || +prior.at < t) {
        const items = await db
          .collection('stations')
          .find({ source: 'simulated', status: 'active', _id: /^STA[0-9]{3}$/ })
          .limit(150)
          .toArray();
        if (items.length === 0) return;
        await batch(
          db,
          items.map((st) => D.sample(st, new Date(t - lag(st._id)))),
        );
        await seedAlert(db, items, t);
        await db
          .collection('settings')
          .updateOne({ _id: key }, { $max: { at: new Date(t) } }, { upsert: true });
      }
      lastRefresh = t;
    })().finally(() => {
      refreshPending = null;
    });
  await refreshPending;
}
async function seedHistory(id) {
  if (!/^STA[0-9]{3}$/.test(id)) return;
  await seedLatest();
  const db = await database();
  const st = await db.collection('stations').findOne({ _id: id, source: 'simulated', status: 'active' });
  if (!st) return;
  const key = 'demo_history_v2:' + id;
  const marker = await db.collection('settings').findOne({ _id: key });
  const end = seedTime() - lag(id);
  const start = Math.max(end - 7 * P.DAY, marker ? +marker.at + P.STEP : 0);
  const rows = [];
  for (let n = start; n <= end; n += P.STEP) rows.push(D.sample(st, new Date(n)));
  if (rows.length) {
    await batch(db, rows);
    await db
      .collection('settings')
      .updateOne({ _id: key }, { $max: { at: new Date(end) } }, { upsert: true });
  }
}
async function latestMany(stations) {
  await seedLatest(stations);
  const db = await database();
  const ids = stations.map((s) => s._id);
  const rows = await db
    .collection('demo_measurements')
    .aggregate([
      { $match: { 'metadata.stationId': { $in: ids } } },
      { $sort: { 'metadata.stationId': 1, dateMeasured: -1 } },
      { $group: { _id: '$metadata.stationId', latest: { $first: '$$ROOT' } } },
    ])
    .toArray();
  const map = new Map(rows.map((r) => [r._id, r.latest]));
  return stations.map((s) => ({ ...s, latest: map.get(s._id) || null }));
}
async function latest(id) {
  await seedLatest([]);
  const db = await database();
  return db
    .collection('demo_measurements')
    .findOne({ 'metadata.stationId': id }, { sort: { dateMeasured: -1 } });
}
async function read(id, from, to) {
  await seedHistory(id);
  const db = await database();
  return db
    .collection('demo_measurements')
    .find({ 'metadata.stationId': id, dateMeasured: { $gte: from, $lt: to } })
    .sort({ dateMeasured: -1 })
    .toArray();
}
async function point(id, when) {
  const db = await database();
  return db.collection('demo_measurements').findOne({ 'metadata.stationId': id, dateMeasured: when });
}
async function write(m) {
  const db = await database();
  await db
    .collection('demo_measurements')
    .updateOne({ _id: idFor(m) }, { $setOnInsert: { ...m, _id: idFor(m) } }, { upsert: true });
  return m;
}
async function lww() {
  const db = await database(),
    col = db.collection('demo_lww'),
    id = crypto.randomUUID(),
    t = Date.now() * 1000;
  await col.insertOne({ _id: id, value: 31, writeTimestamp: t, createdAt: new Date() });
  const put = (value, writeTimestamp) =>
    col.updateOne(
      { _id: id, writeTimestamp: { $lt: writeTimestamp } },
      { $set: { value, writeTimestamp } },
    );
  const get = async () => {
    const r = await col.findOne({ _id: id });
    return { value: r.value, writeTimestamp: String(r.writeTimestamp) };
  };
  const first = await get();
  await put(18, t - 300000000);
  const replay = await get();
  await put(35, t + 1000);
  const newer = await get();
  return {
    id,
    first,
    replay,
    newer,
    passed: first.value === 31 && replay.value === 31 && newer.value === 35,
    backend: 'mongodb',
    consistency: 'conditional update',
    note: 'MongoDB demonstration of timestamp conflict resolution; not Cassandra USING TIMESTAMP.',
  };
}
module.exports = { enabled, latestMany, latest, read, point, write, lww };
