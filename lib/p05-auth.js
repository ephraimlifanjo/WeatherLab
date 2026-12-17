'use strict';
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const { fail } = require('./p05-validation');
const hashToken = (v) => crypto.createHash('sha256').update(v).digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
async function hashPassword(p) {
  if (typeof p !== 'string' || p.length < 12 || p.length > 128)
    throw fail(400, 'Mot de passe : 12 à 128 caractères.');
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + (await scrypt(p, salt, 64)).toString('hex');
}
async function verifyPassword(p, stored) {
  if (typeof p !== 'string' || p.length > 128 || typeof stored !== 'string') return false;
  const [salt, hex] = stored.split(':');
  if (!/^[0-9a-f]{32}$/.test(salt || '') || !/^[0-9a-f]{128}$/.test(hex || '')) return false;
  return crypto.timingSafeEqual(await scrypt(p, salt, 64), Buffer.from(hex, 'hex'));
}
function publicUser(u) {
  return { _id: u._id, name: u.name, email: u.email, role: u.role, active: u.active };
}
async function authenticate(db, req, admin = false) {
  const raw = String(req.headers.authorization || '').replace(/^Bearer /, '');
  if (!/^[a-f0-9]{64}$/.test(raw)) throw fail(401, 'Connectez-vous.');
  const session = await db
    .collection('sessions')
    .findOne({ _id: hashToken(raw), expiresAt: { $gt: new Date() } });
  const user = session && (await db.collection('users').findOne({ _id: session.userId, active: true }));
  if (!user) throw fail(401, 'Session expirée.');
  if (user.email === 'demo@weatherlab.test' && user.role !== 'observer')
    throw fail(403, 'Le compte de démonstration est réservé à la consultation.');
  if (admin && user.role !== 'administrator') throw fail(403, 'Accès administrateur requis.');
  return user;
}
async function login(db, b, ip) {
  const email = String(b.email || '')
      .trim()
      .toLowerCase()
      .slice(0, 254),
    now = Date.now(),
    slot = Math.floor(now / 900000);
  const demo = email === 'demo@weatherlab.test';
  // A shared, read-only account must not lock out the class after eight sign-ins.
  for (const key of demo ? ['ip:' + ip] : ['email:' + email, 'ip:' + ip]) {
    const r = await db
      .collection('login_limits')
      .findOneAndUpdate(
        { _id: hashToken(key + ':' + slot) },
        { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date((slot + 2) * 900000) } },
        { upsert: true, returnDocument: 'after' },
      );
    if (r.attempts > (key.startsWith('ip:') ? 40 : 8))
      throw fail(429, 'Trop de tentatives. Réessayez plus tard.');
  }
  const u = await db.collection('users').findOne({ email, active: true });
  const dummy = '0'.repeat(32) + ':' + '0'.repeat(128);
  if (
    !(await verifyPassword(b.password, u?.passwordHash || dummy)) ||
    !u ||
    (demo && u.role !== 'observer')
  )
    throw fail(401, 'Identifiants invalides.');
  const t = token();
  await db
    .collection('sessions')
    .insertOne({ _id: hashToken(t), userId: u._id, expiresAt: new Date(now + 8 * 3600000) });
  return { token: t, user: publicUser(u) };
}
module.exports = { hashToken, token, hashPassword, verifyPassword, publicUser, authenticate, login };
