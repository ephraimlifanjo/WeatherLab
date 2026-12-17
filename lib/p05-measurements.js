'use strict';
const C = require('./p05-cassandra'),
  M = require('./p05-mongo-measurements');
const active = () => (M.enabled() ? M : C);
module.exports = {
  mode: () => (M.enabled() ? 'mongodb' : 'cassandra'),
  latest: (id) => active().latest(id),
  read: (...a) => active().read(...a),
  point: (...a) => active().point(...a),
  write: (m) => active().write(m),
  lww: () => active().lww(),
  latestMany: (items) =>
    M.enabled()
      ? M.latestMany(items)
      : C.bounded(items, async (st) => ({ ...st, latest: await C.latest(st._id) }), 12),
  topology: async () => {
    if (!M.enabled()) return C.topology();
    return {
      connected: false,
      backend: 'mongodb',
      keyspace: null,
      replication: {},
      hosts: [],
      consistency: 'MongoDB',
      note: 'Cassandra unavailable; real MongoDB demonstration mode. No simulated Cassandra nodes.',
    };
  },
};
