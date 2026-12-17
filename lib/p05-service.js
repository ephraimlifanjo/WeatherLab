'use strict';
const crypto = require('node:crypto'),
  V = require('./p05-validation'),
  C = require('./p05-measurements'),
  P = require('./p05-partitions');
const digest = (s) => crypto.createHash('sha256').update(s).digest('hex');
async function getThresholds(db) {
  const stored = (await db.collection('settings').findOne({ _id: 'thresholds' }))?.values || {};
  return { ...V.defaults, ...stored, silentMinutes: 60 };
}
async function openAlert(db, st, rule, sourceMeasurementId, source) {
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
            source,
            sourceMeasurementId,
            message: rule.type,
            createdAt: new Date(),
            status: 'active',
          },
        },
        { upsert: true },
      );
  } catch (e) {
    if (e.code !== 11000) throw e;
  }
}
async function ingest(db, mode, m) {
  const st = await db.collection('stations').findOne({ _id: m.metadata.stationId, status: 'active' });
  if (!st) throw V.fail(409, 'Station inconnue ou inactive.');
  const types = new Set((st.sensors || []).map((s) => s.type));
  for (const [field, type] of [
    ['pressureHpa', 'pressure'],
    ['windDirectionDeg', 'windDirection'],
  ]) {
    if (m[field] != null && !types.has(type)) throw V.fail(400, 'Capteur non déclaré : ' + type);
  }
  m._id = digest(st._id + '|' + m.dateMeasured.toISOString());
  const prior = await C.point(st._id, m.dateMeasured);
  if (
    prior &&
    (Object.keys(V.fields).some((k) => (m[k] ?? null) !== (prior[k] ?? null)) ||
      m.source !== prior.source)
  )
    throw V.fail(409, 'Mesure différente au même horodatage. Utiliser le labo LWW.');
  await C.write(m);
  await db
    .collection('stations')
    .updateOne({ _id: st._id }, { $max: { lastCommunication: m.dateMeasured } });
  if (Date.now() - +m.dateMeasured < 3600000)
    await db
      .collection('alerts')
      .updateMany(
        { stationId: st._id, type: 'silent_station', status: 'active' },
        { $set: { status: 'resolved', resolvedAt: new Date() } },
      );
  for (const rule of V.alertRules(m, await getThresholds(db)))
    await openAlert(db, st, rule, m._id, m.source);
  return { measurement: m, duplicate: !!prior };
}
async function stationLatest(db, filter = {}) {
  const items = await db
    .collection('stations')
    .find(filter, { projection: { stationSecretHash: 0 } })
    .sort({ _id: 1 })
    .limit(1000)
    .toArray();
  return C.latestMany(items);
}
async function failures(db) {
  const items = await stationLatest(db, { status: 'active' });
  const now = Date.now();
  return items
    .filter((s) => !s.latest || now - +s.latest.dateMeasured >= 3600000)
    .map((s) => ({
      stationId: s._id,
      name: s.name,
      department: s.department,
      lastMeasurement: s.latest?.dateMeasured || null,
      minutesSinceLast: s.latest ? Math.floor((now - +s.latest.dateMeasured) / 60000) : null,
    }));
}
async function scanSilent(db) {
  const items = await failures(db);
  for (const s of items)
    await openAlert(
      db,
      { _id: s.stationId, department: s.department },
      {
        type: 'silent_station',
        observedValue: s.minutesSinceLast,
        threshold: 60,
        unit: 'min',
        severity: 'medium',
      },
      null,
      'system',
    );
  return {
    checked: await db.collection('stations').countDocuments({ status: 'active' }),
    silent: items.length,
    items,
  };
}
async function scanDrought(db, stationId) {
  const st = await db.collection('stations').findOne({ _id: stationId, status: 'active' });
  if (!st) throw V.fail(404, 'Station active introuvable.');
  const end = new Date(Math.floor(Date.now() / P.STEP) * P.STEP),
    start = new Date(+end - 7 * P.DAY),
    rows = await C.read(st._id, start, end),
    t = await getThresholds(db);
  const result = [];
  for (const source of ['simulated', 'manual', 'sensor']) {
    const filtered = rows.filter((r) => r.source === source);
    const coverage = new Set(filtered.map((r) => Math.floor(+r.dateMeasured / P.STEP))).size / 2016;
    const rain = filtered.reduce((s, r) => s + r.precipitationMm, 0);
    if (coverage >= 0.8) {
      const dry = rain < t.droughtRainMm;
      if (dry)
        await openAlert(
          db,
          st,
          {
            type: 'drought',
            observedValue: rain,
            threshold: t.droughtRainMm,
            unit: 'mm / 7j',
            severity: 'medium',
          },
          null,
          source,
        );
      result.push({ source, coverage, rainfallMm: rain, dry });
    }
  }
  return { stationId, from: start, to: end, items: result, minimumCoverage: 0.8 };
}
async function records(match) {
  const id = match['metadata.stationId'];
  if (!id) throw V.fail(400, 'Sélectionner une station.');
  const from = match.dateMeasured.$gte,
    to = match.dateMeasured.$lt;
  if (+to - +from > 93 * P.DAY) throw V.fail(400, 'Période maximale : 93 jours.');
  const rows = await C.read(id, from, to);
  return match.source ? rows.filter((m) => m.source === match.source) : rows;
}
function aggregate(rows) {
  const groups = new Map();
  for (const r of rows) {
    const k = r.metadata.stationId + '|' + r.source;
    let g = groups.get(k);
    if (!g) {
      g = { _id: { stationId: r.metadata.stationId, source: r.source }, count: 0, rainfallMm: 0 };
      for (const p of Object.keys(V.fields)) {
        g[p] = 0;
        g[p + 'Count'] = 0;
        g[p + 'Min'] = null;
        g[p + 'Max'] = null;
      }
      groups.set(k, g);
    }
    g.count++;
    g.rainfallMm += r.precipitationMm;
    for (const p of Object.keys(V.fields)) {
      if (r[p] == null) continue;
      g[p] += r[p];
      g[p + 'Count']++;
      g[p + 'Min'] = g[p + 'Min'] === null ? r[p] : Math.min(g[p + 'Min'], r[p]);
      g[p + 'Max'] = g[p + 'Max'] === null ? r[p] : Math.max(g[p + 'Max'], r[p]);
    }
  }
  return [...groups.values()].map((g) => {
    for (const p of Object.keys(V.fields)) g[p] = g[p + 'Count'] ? g[p] / g[p + 'Count'] : null;
    return g;
  });
}
async function stats(db, match) {
  return aggregate(await records(match));
}
async function alertCounts(db) {
  return db
    .collection('alerts')
    .aggregate([
      { $lookup: { from: 'stations', localField: 'stationId', foreignField: '_id', as: 'station' } },
      { $unwind: '$station' },
      {
        $group: {
          _id: { department: '$station.department', status: '$status', source: '$source' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.department': 1 } },
    ])
    .toArray();
}
module.exports = {
  getThresholds,
  ingest,
  stationLatest,
  scanSilent,
  scanDrought,
  failures,
  records,
  stats,
  aggregate,
  alertCounts,
};
