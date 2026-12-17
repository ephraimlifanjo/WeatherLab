'use strict';
require('dotenv').config();
const express = require('express'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { connect } = require('./lib/p05-db'),
  V = require('./lib/p05-validation'),
  A = require('./lib/p05-auth'),
  S = require('./lib/p05-service'),
  C = require('./lib/p05-measurements'),
  P = require('./lib/p05-partitions');
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use((_q, r, n) => {
  r.set('X-Content-Type-Options', 'nosniff');
  r.set('Referrer-Policy', 'same-origin');
  n();
});
if (!process.env.VERCEL) app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (_q, r) => r.redirect(302, '/index.html'));
app.get('/api/version', (_q, r) =>
  r
    .set('Cache-Control', 'no-store')
    .json({
      service: 'P05 Adamaoua Weather',
      version: '4.0.0',
      commit: process.env.VERCEL_GIT_COMMIT_SHA || null,
    }),
);
const wrap = (fn) => async (q, r, n) => {
  try {
    r.set('Cache-Control', 'no-store');
    const { db, mode } = await connect();
    await fn(q, r, db, mode);
  } catch (e) {
    n(e);
  }
};
const auth = (fn, admin = false) =>
  wrap(async (q, r, db, mode) => fn(q, r, db, mode, await A.authenticate(db, q, admin)));
const admin = (fn) => auth(fn, true);
const project = { stationSecretHash: 0 };
app.get('/api/health', async (_q, r) => {
  const [m, c] = await Promise.allSettled([
    (async () => {
      const { db } = await connect();
      await db.command({ ping: 1 });
      return true;
    })(),
    C.topology(),
  ]);
  const mongo = m.status === 'fulfilled',
    cassandra = c.status === 'fulfilled' && c.value.connected === true,
    measurementMode = C.mode();
  r.set('Cache-Control', 'no-store')
    .status(mongo && (cassandra || measurementMode === 'mongodb') ? 200 : 503)
    .json({
      service: 'P05 Adamaoua Weather',
      mongo: mongo ? 'connected' : 'unavailable',
      cassandra: cassandra ? 'connected' : 'unavailable',
      measurementMode,
      nodes: cassandra ? c.value.hosts.length : null,
    });
});
app.post(
  '/api/auth/login',
  wrap(async (q, r, db) => r.json(await A.login(db, q.body || {}, q.ip || 'unknown'))),
);
app.get(
  '/api/auth/me',
  auth(async (q, r, db, mode, user) => r.json({ user: A.publicUser(user) })),
);
app.post(
  '/api/auth/password',
  admin(async (q, r, db, mode, user) => {
    const b = q.body || {};
    if (!(await A.verifyPassword(b.currentPassword, user.passwordHash)))
      throw V.fail(400, 'Mot de passe actuel incorrect.');
    const passwordHash = await A.hashPassword(b.newPassword);
    await db.collection('users').updateOne({ _id: user._id }, { $set: { passwordHash } });
    await db
      .collection('sessions')
      .deleteMany({ userId: user._id, _id: { $ne: A.hashToken(q.headers.authorization.slice(7)) } });
    r.json({ ok: true });
  }),
);
app.post(
  '/api/auth/logout',
  auth(async (q, r, db) => {
    await db.collection('sessions').deleteOne({ _id: A.hashToken(q.headers.authorization.slice(7)) });
    r.json({ ok: true });
  }),
);
const W = require('./lib/p05-weather-api');
app.get(
  '/api/weather/network',
  wrap(async (q, r, db) => r.json(await W.network(db))),
);
app.get(
  '/api/weather/station/:id',
  auth(async (q, r, db) => r.json(await W.detail(db, q.params.id))),
);
app.get(
  '/api/weather/archive/:id',
  auth(async (q, r, db) => r.json(await W.history(db, q.params.id))),
);
app.get(
  '/api/stations',
  auth(async (q, r, db) => {
    const filter = q.query.status === 'active' ? { status: 'active' } : {};
    if (q.query.department) filter.department = V.text(q.query.department, 60);
    try {
      r.json({
        items: await S.stationLatest(db, filter),
        measurementsAvailable: true,
        measurementMode: C.mode(),
      });
    } catch (e) {
      if (e.status !== 503) throw e;
      const items = await db
        .collection('stations')
        .find(filter, { projection: project })
        .sort({ _id: 1 })
        .limit(1000)
        .toArray();
      r.json({ items: items.map((st) => ({ ...st, latest: null })), measurementsAvailable: false });
    }
  }),
);
app.get(
  '/api/stations/near',
  auth(async (q, r, db) => {
    const lon = Number(q.query.lon),
      lat = Number(q.query.lat),
      km = Number(q.query.km || 50);
    if (
      !q.query.lon ||
      !q.query.lat ||
      !Number.isFinite(lon) ||
      !Number.isFinite(lat) ||
      Math.abs(lon) > 180 ||
      Math.abs(lat) > 90 ||
      !Number.isFinite(km) ||
      km < 1 ||
      km > 500
    )
      throw V.fail(400, 'Coordonnées ou rayon invalides.');
    r.json({
      items: await db
        .collection('stations')
        .find(
          {
            coordinates: {
              $near: { $geometry: { type: 'Point', coordinates: [lon, lat] }, $maxDistance: km * 1000 },
            },
          },
          { projection: project },
        )
        .limit(50)
        .toArray(),
    });
  }),
);
app.post(
  '/api/stations',
  admin(async (q, r, db) => {
    const s = V.station(q.body),
      secret = A.token();
    await db
      .collection('stations')
      .insertOne({
        ...s,
        stationSecretHash: A.hashToken(secret),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    r.status(201).json({ station: s, stationToken: secret });
  }),
);
app.get(
  '/api/stations/:id',
  auth(async (q, r, db) => {
    const s = await db.collection('stations').findOne({ _id: q.params.id }, { projection: project });
    if (!s) throw V.fail(404, 'Station introuvable.');
    try {
      r.json({ station: s, latest: await C.latest(s._id), measurementsAvailable: true });
    } catch (e) {
      if (e.status !== 503) throw e;
      r.json({ station: s, latest: null, measurementsAvailable: false });
    }
  }),
);
app.patch(
  '/api/stations/:id',
  admin(async (q, r, db) => {
    const old = await db.collection('stations').findOne({ _id: q.params.id });
    if (!old) throw V.fail(404, 'Station introuvable.');
    const s = V.station({
      ...old,
      installationDate: old.installationDate.toISOString(),
      ...q.body,
      _id: old._id,
    });
    delete s._id;
    await db
      .collection('stations')
      .updateOne({ _id: old._id }, { $set: { ...s, updatedAt: new Date() } });
    r.json({ ok: true });
  }),
);
app.post(
  '/api/stations/:id/rotate-token',
  admin(async (q, r, db) => {
    const secret = A.token();
    const result = await db
      .collection('stations')
      .updateOne(
        { _id: q.params.id },
        { $set: { stationSecretHash: A.hashToken(secret), updatedAt: new Date() } },
      );
    if (!result.matchedCount) throw V.fail(404, 'Station introuvable.');
    r.json({ stationToken: secret });
  }),
);
app.post(
  '/api/measurements',
  wrap(async (q, r, db, mode) => {
    const m = V.measurement(q.body);
    const secret = q.get('x-station-token');
    if (secret) {
      if (
        !/^[a-f0-9]{64}$/.test(secret) ||
        !(await db
          .collection('stations')
          .findOne({
            _id: m.metadata.stationId,
            status: 'active',
            stationSecretHash: A.hashToken(secret),
          }))
      )
        throw V.fail(401, 'Station non authentifiée.');
      if (m.source === 'manual') throw V.fail(403, 'Source manuelle réservée à un administrateur.');
    } else {
      await A.authenticate(db, q, true);
      if (m.source === 'sensor') throw V.fail(400, 'Les capteurs utilisent leurs propres identifiants.');
    }
    const result = await S.ingest(db, mode, m);
    r.status(result.duplicate ? 200 : 201).json(result);
  }),
);
app.get(
  '/api/measurements/stats',
  auth(async (q, r, db) => {
    const match = V.filter(q.query);
    r.json({
      items: await S.stats(db, match),
      from: match.dateMeasured.$gte,
      to: match.dateMeasured.$lt,
    });
  }),
);
app.get(
  '/api/measurements',
  auth(async (q, r, db) => {
    const match = V.filter(q.query),
      page = Math.max(1, Math.min(1000, parseInt(q.query.page) || 1)),
      limit = Math.max(1, Math.min(100, parseInt(q.query.limit) || 50));
    const rows = await S.records(match);
    r.json({
      items: rows.slice((page - 1) * limit, page * limit),
      page,
      hasMore: rows.length > page * limit,
      from: match.dateMeasured.$gte,
      to: match.dateMeasured.$lt,
    });
  }),
);
app.get(
  '/api/p05/q1',
  auth(async (q, r, db) => {
    const { from, to } = P.dayRange(q.query.day);
    r.json({
      items: await S.records(
        V.filter({
          stationId: q.query.stationId,
          from: from.toISOString(),
          to: to.toISOString(),
          source: q.query.source,
        }),
      ),
      from,
      to,
    });
  }),
);
app.get(
  '/api/p05/q2',
  auth(async (q, r, db) => {
    const department = V.text(q.query.department, 60);
    if (!department) throw V.fail(400, 'Département obligatoire.');
    r.json({ items: await S.stationLatest(db, { department }) });
  }),
);
app.get(
  '/api/p05/q3',
  auth(async (q, r, db) => {
    const { from, to } = P.range(q.query.month);
    const rows = await S.records(
      V.filter({
        stationId: q.query.stationId,
        from: from.toISOString(),
        to: to.toISOString(),
        source: q.query.source,
      }),
    );
    r.json({ items: S.aggregate(rows), from, to });
  }),
);
app.get(
  '/api/p05/q4',
  auth(async (q, r, db) =>
    r.json({
      items: await db
        .collection('alerts')
        .find({ status: 'active' })
        .sort({ createdAt: -1 })
        .limit(1000)
        .toArray(),
    }),
  ),
);
app.get(
  '/api/p05/q5',
  auth(async (q, r, db) => r.json({ items: await S.failures(db) })),
);
app.get(
  ['/api/p05/q6', '/api/p05/rolling'],
  auth(async (q, r, db) => {
    const { from, to } = P.range(q.query.month);
    const start = new Date(+from - 6 * P.DAY);
    const rows = await S.records(
      V.filter({
        stationId: q.query.stationId,
        from: start.toISOString(),
        to: to.toISOString(),
        source: q.query.source,
      }),
    );
    r.json({
      items: ['simulated', 'manual', 'sensor']
        .filter((s) => !q.query.source || s === q.query.source)
        .map((source) => ({
          source,
          days: P.rolling(
            rows.filter((x) => x.source === source),
            from,
            to,
          ),
        })),
    });
  }),
);
app.get(
  ['/api/p05/q7', '/api/p05/alerts-by-department'],
  auth(async (q, r, db) => r.json({ items: await S.alertCounts(db) })),
);
app.get(
  '/api/p05/q8',
  auth(async (q, r, db) => {
    const stationId = V.text(q.query.stationId, 40);
    if (!/^[A-Z0-9_-]{2,40}$/.test(stationId)) throw V.fail(400, 'Identifiant station invalide.');
    const row = await db
      .collection('stations')
      .findOne({ _id: stationId }, { projection: { maintenance: 1 } });
    if (!row) throw V.fail(404, 'Station introuvable.');
    r.json({ stationId, items: (row.maintenance || []).sort((a, b) => +b.date - +a.date) });
  }),
);
app.post(
  '/api/p05/drought',
  admin(async (q, r, db) => r.json(await S.scanDrought(db, V.text(q.body.stationId, 40)))),
);
app.get(
  '/api/p05/topology',
  auth(async (q, r) => r.json(await C.topology())),
);
app.post(
  '/api/p05/lww',
  admin(async (q, r) => r.json(await C.lww())),
);
app.post(
  '/api/stations/:id/maintenance',
  admin(async (q, r, db) => {
    const type = V.text(q.body.type, 60),
      note = V.text(q.body.note, 500);
    if (!type || !note) throw V.fail(400, 'Type et note obligatoires.');
    const result = await db
      .collection('stations')
      .updateOne(
        { _id: q.params.id },
        {
          $push: { maintenance: { date: new Date(), type, note, source: 'manual' } },
          $set: { updatedAt: new Date() },
        },
      );
    if (!result.matchedCount) throw V.fail(404, 'Station introuvable.');
    r.json({ ok: true });
  }),
);
app.get(
  '/api/alerts',
  auth(async (q, r, db) =>
    r.json({
      items: await db
        .collection('alerts')
        .find(q.query.status === 'active' ? { status: 'active' } : {})
        .sort({ createdAt: -1 })
        .limit(200)
        .toArray(),
    }),
  ),
);
app.patch(
  '/api/alerts/:id',
  admin(async (q, r, db) => {
    if (q.body.status !== 'resolved') throw V.fail(400, 'Seule la clôture est autorisée.');
    const a = await db
      .collection('alerts')
      .updateOne(
        { _id: q.params.id, status: 'active' },
        { $set: { status: 'resolved', resolvedAt: new Date() } },
      );
    if (!a.matchedCount) throw V.fail(404, 'Alerte active introuvable.');
    r.json({ ok: true });
  }),
);
app.post(
  '/api/alerts/scan',
  admin(async (q, r, db) => r.json(await S.scanSilent(db))),
);
app.get(
  '/api/settings/thresholds',
  auth(async (q, r, db) =>
    r.json({ values: await S.getThresholds(db), notice: 'Seuils de démonstration non officiels' }),
  ),
);
app.patch(
  '/api/settings/thresholds',
  admin(async (q, r, db, mode, user) => {
    const values = V.thresholds(q.body);
    await db
      .collection('settings')
      .updateOne(
        { _id: 'thresholds' },
        { $set: { values, updatedAt: new Date(), updatedBy: user._id } },
        { upsert: true },
      );
    r.json({ values });
  }),
);
app.get(
  '/api/users',
  admin(async (q, r, db) =>
    r.json({
      items: (
        await db
          .collection('users')
          .find({}, { projection: { passwordHash: 0 } })
          .limit(500)
          .toArray()
      ).map(A.publicUser),
    }),
  ),
);
app.post(
  '/api/users',
  admin(async (q, r, db) => {
    const name = V.text(q.body.name),
      email = V.text(q.body.email, 254).toLowerCase(),
      role = q.body.role;
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !['administrator', 'observer'].includes(role))
      throw V.fail(400, 'Compte invalide.');
    const u = {
      _id: crypto.randomUUID(),
      name,
      email,
      role,
      active: true,
      passwordHash: await A.hashPassword(q.body.password),
      createdAt: new Date(),
    };
    await db.collection('users').insertOne(u);
    r.status(201).json({ user: A.publicUser(u) });
  }),
);
app.patch(
  '/api/users/:id',
  admin(async (q, r, db, mode, user) => {
    if (q.params.id === user._id) throw V.fail(400, 'Impossible de modifier son propre rôle ou statut.');
    const old = await db.collection('users').findOne({ _id: q.params.id });
    if (!old) throw V.fail(404, 'Compte introuvable.');
    const { role = old.role, active = old.active } = q.body;
    if (!['administrator', 'observer'].includes(role) || typeof active !== 'boolean')
      throw V.fail(400, 'Compte invalide.');
    await db.collection('users').updateOne({ _id: old._id }, { $set: { role, active } });
    await db.collection('sessions').deleteMany({ userId: old._id });
    r.json({ ok: true });
  }),
);
app.use('/api', (_q, r) => r.status(404).json({ error: 'Route inconnue.' }));
app.use((e, q, r, n) => {
  const status =
    e.status ||
    (e.code === 11000 ? 409 : /Mongo|server selection|ECONNREFUSED/i.test(e.message) ? 503 : 500);
  if (status >= 500) console.error('P05 API:', e.name, e.code || '');
  r.status(status).json({
    error:
      status >= 500
        ? 'Service temporairement indisponible. Vérifiez la connexion à la base de données.'
        : e.code === 11000
          ? 'Cet identifiant existe déjà.'
          : e.message,
  });
});
module.exports = app;
if (require.main === module)
  app.listen(Number(process.env.PORT) || 3000, () => console.log('P05 Weather running'));
