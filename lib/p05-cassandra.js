'use strict';
const cassandra = require('cassandra-driver'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  P = require('./p05-partitions');
const { Client, types, auth } = cassandra;
let pending;
const keyspace = process.env.CASSANDRA_KEYSPACE || 'p05_weather';
if (!/^[a-z][a-z0-9_]*$/.test(keyspace)) throw Error('Invalid keyspace');
const q = (table) => keyspace + '.' + table;
const quorum = { prepare: true, consistency: types.consistencies.localQuorum, isIdempotent: true };
const unavailable = () =>
  Object.assign(Error('Cassandra non configurée ou indisponible.'), { status: 503 });
async function connect() {
  if (!pending)
    pending = (async () => {
      const hosts = process.env.CASSANDRA_CONTACT_POINTS || (!process.env.VERCEL ? '127.0.0.1' : '');
      const dc = process.env.CASSANDRA_DATACENTER || 'datacenter1';
      const opts = {
        localDataCenter: dc,
        socketOptions: { connectTimeout: 5000, readTimeout: 15000 },
        protocolOptions: { port: Number(process.env.CASSANDRA_PORT) || 9042 },
        queryOptions: { consistency: types.consistencies.localQuorum },
      };
      if (process.env.CASSANDRA_SECURE_BUNDLE_BASE64) {
        const bundle = path.join(os.tmpdir(), 'p05-' + crypto.randomBytes(8).toString('hex') + '.zip');
        fs.writeFileSync(bundle, Buffer.from(process.env.CASSANDRA_SECURE_BUNDLE_BASE64, 'base64'), {
          mode: 0o600,
        });
        opts.cloud = { secureConnectBundle: bundle };
      } else {
        if (!hosts) throw unavailable();
        opts.contactPoints = hosts
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (process.env.CASSANDRA_TLS === 'true') opts.sslOptions = { rejectUnauthorized: true };
      }
      if (process.env.CASSANDRA_USERNAME)
        opts.authProvider = new auth.PlainTextAuthProvider(
          process.env.CASSANDRA_USERNAME,
          process.env.CASSANDRA_PASSWORD || '',
        );
      const client = new Client(opts);
      try {
        await client.connect();
        if (process.env.CASSANDRA_INIT_SCHEMA === 'true') {
          if (!/^[a-zA-Z0-9_-]+$/.test(dc)) throw Error('Invalid DC');
          await client.execute(
            'CREATE KEYSPACE IF NOT EXISTS ' +
              keyspace +
              " WITH replication = {'class':'NetworkTopologyStrategy','" +
              dc +
              "':3}",
          );
          await client.execute(
            'CREATE TABLE IF NOT EXISTS ' +
              q('measurements_by_station_month') +
              ' (station_id text, month text, measured_at timestamp, temperature double, humidity double, rain_mm double, wind_kmh double, direction double, pressure double, source text, PRIMARY KEY ((station_id, month), measured_at)) WITH CLUSTERING ORDER BY (measured_at DESC)',
          );
          await client.execute(
            'CREATE TABLE IF NOT EXISTS ' +
              q('latest_by_station') +
              ' (station_id text PRIMARY KEY, measured_at timestamp, temperature double, humidity double, rain_mm double, wind_kmh double, direction double, pressure double, source text)',
          );
          await client.execute(
            'CREATE TABLE IF NOT EXISTS ' + q('lww_demo') + ' (id text PRIMARY KEY, value double)',
          );
        }
        await client.execute('SELECT * FROM ' + q('latest_by_station') + ' LIMIT 1', [], quorum);
        return client;
      } catch (e) {
        await client.shutdown().catch(() => {});
        throw unavailable();
      }
    })().catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}
function unpack(r) {
  if (!r) return null;
  return {
    metadata: { stationId: r.station_id },
    dateMeasured: r.measured_at,
    temperatureC: r.temperature,
    humidityPct: r.humidity,
    precipitationMm: r.rain_mm,
    windSpeedKmh: r.wind_kmh,
    windDirectionDeg: r.direction,
    pressureHpa: r.pressure,
    source: r.source,
  };
}
function args(m) {
  return [
    m.metadata.stationId,
    m.dateMeasured,
    m.temperatureC,
    m.humidityPct,
    m.precipitationMm,
    m.windSpeedKmh,
    m.windDirectionDeg ?? types.unset,
    m.pressureHpa ?? types.unset,
    m.source,
  ];
}
function insertion(m) {
  const a = args(m);
  return {
    query:
      'INSERT INTO ' +
      q('measurements_by_station_month') +
      ' (station_id,month,measured_at,temperature,humidity,rain_mm,wind_kmh,direction,pressure,source) VALUES (?,?,?,?,?,?,?,?,?,?) USING TIMESTAMP ?',
    params: [a[0], P.month(a[1]), ...a.slice(1), types.Long.fromString(String(+m.dateMeasured * 1000))],
  };
}
async function writeRaw(client, m) {
  const { query, params } = insertion(m);
  return client.execute(query, params, quorum);
}
// Every unlogged batch is confined to a single hourly slice of one partition.
async function writeSlice(client, rows) {
  if (
    !rows.length ||
    rows.length > 24 ||
    rows.some(
      (r) =>
        r.metadata.stationId !== rows[0].metadata.stationId ||
        P.month(r.dateMeasured) !== P.month(rows[0].dateMeasured),
    )
  )
    throw Error('Invalid partition batch');
  return client.batch(rows.map(insertion), { ...quorum, logged: false });
}
async function writeLatest(client, m) {
  const current = args(m);
  current[6] = m.windDirectionDeg ?? null;
  current[7] = m.pressureHpa ?? null;
  await client.execute(
    'INSERT INTO ' +
      q('latest_by_station') +
      ' (station_id,measured_at,temperature,humidity,rain_mm,wind_kmh,direction,pressure,source) VALUES (?,?,?,?,?,?,?,?,?) USING TIMESTAMP ?',
    [...current, types.Long.fromString(String(+m.dateMeasured * 1000))],
    quorum,
  );
}
async function write(m) {
  const client = await connect();
  await writeRaw(client, m);
  await writeLatest(client, m);
  return m;
}
async function latest(id) {
  const c = await connect();
  const r = await c.execute(
    'SELECT * FROM ' + q('latest_by_station') + ' WHERE station_id=?',
    [id],
    quorum,
  );
  return unpack(r.first());
}
async function bounded(items, fn, concurrency = 8) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}
async function read(id, from, to) {
  const c = await connect(),
    out = [];
  for (const month of P.months(from, to)) {
    let pageState;
    do {
      const r = await c.execute(
        'SELECT * FROM ' +
          q('measurements_by_station_month') +
          ' WHERE station_id=? AND month=? AND measured_at>=? AND measured_at<?',
        [id, month, from, to],
        { ...quorum, fetchSize: 1000, pageState },
      );
      out.push(...r.rows.map(unpack));
      pageState = r.pageState;
    } while (pageState);
  }
  return out.sort((a, b) => +b.dateMeasured - +a.dateMeasured);
}
async function point(id, when) {
  const c = await connect(),
    r = await c.execute(
      'SELECT * FROM ' +
        q('measurements_by_station_month') +
        ' WHERE station_id=? AND month=? AND measured_at=?',
      [id, P.month(when), when],
      quorum,
    );
  return unpack(r.first());
}
async function lww() {
  const c = await connect(),
    id = crypto.randomUUID(),
    t = Date.now() * 1000;
  const put = (v, ts) =>
    c.execute(
      'UPDATE ' + q('lww_demo') + ' USING TIMESTAMP ? SET value=? WHERE id=?',
      [types.Long.fromString(String(ts)), v, id],
      quorum,
    );
  const get = async () => {
    const r = (
      await c.execute(
        'SELECT value, writetime(value) AS write_ts FROM ' + q('lww_demo') + ' WHERE id=?',
        [id],
        quorum,
      )
    ).first();
    return { value: r.value, writeTimestamp: r.write_ts.toString() };
  };
  await put(31, t);
  const first = await get();
  await put(18, t - 300000000);
  const replay = await get();
  await put(35, t + 1000);
  const newer = await get();
  await Promise.all([put(29, t + 2000), put(33, t + 3000)]);
  const concurrent = await get();
  return {
    id,
    first,
    replay,
    newer,
    concurrent,
    passed: first.value === 31 && replay.value === 31 && newer.value === 35 && concurrent.value === 33,
    consistency: 'LOCAL_QUORUM',
    note: 'Isolated demonstration row; no production observation modified.',
  };
}
async function countRange(id, from, to) {
  const c = await connect();
  let count = 0;
  for (const month of P.months(from, to)) {
    const r = await c.execute(
      'SELECT count(*) AS total FROM ' +
        q('measurements_by_station_month') +
        ' WHERE station_id=? AND month=? AND measured_at>=? AND measured_at<?',
      [id, month, from, to],
      quorum,
    );
    count += Number(r.first().total.toString());
  }
  return count;
}
async function topology() {
  const c = await connect();
  const rs = await c.execute(
    'SELECT keyspace_name,replication FROM system_schema.keyspaces WHERE keyspace_name=?',
    [keyspace],
    { prepare: true, consistency: types.consistencies.localOne },
  );
  const replication = rs.first()?.replication || {};
  const hosts = c.hosts
    .values()
    .map((h) => ({
      address: h.address,
      datacenter: h.datacenter,
      rack: h.rack,
      up: h.isUp(),
      tokenCount: h.tokens?.length ?? null,
    }));
  return {
    connected: true,
    keyspace,
    replication,
    hosts,
    consistency: 'LOCAL_QUORUM',
    note: 'Driver metadata; nodetool ring/status required for physical redistribution evidence.',
  };
}
module.exports = {
  connect,
  writeSlice,
  writeRaw,
  writeLatest,
  write,
  latest,
  read,
  point,
  bounded,
  lww,
  topology,
  countRange,
  quorum,
};
