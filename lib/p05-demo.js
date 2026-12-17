'use strict';
const P = require('./p05-partitions'),
  A = require('./p05-auth');
const locations = [
  ['Ngaoundéré', 'Vina', 13.5833, 7.3167],
  ['Meiganga', 'Mbéré', 14.3, 6.52],
  ['Tibati', 'Djérem', 12.63, 6.47],
  ['Banyo', 'Mayo-Banyo', 11.82, 6.75],
  ['Tignère', 'Faro-et-Déo', 12.65, 7.37],
];
function station(i) {
  const [locality, department, lon, lat] = locations[(i - 1) % 5],
    id = 'STA' + String(i).padStart(3, '0'),
    offset = i <= 5 ? 0 : (Math.floor((i - 1) / 5) - 14) * 0.006;
  const sensors = [
    { type: 'temperature', unit: '°C' },
    { type: 'humidity', unit: '%' },
    { type: 'rain', unit: 'mm' },
    { type: 'wind', unit: 'km/h' },
    ...(i % 3 === 0 ? [{ type: 'pressure', unit: 'hPa' }] : []),
    ...(i % 5 === 0 ? [{ type: 'windDirection', unit: '°' }] : []),
  ];
  return {
    _id: id,
    name: 'Station ' + locality + (i <= 5 ? '' : ' ' + String(i).padStart(3, '0')),
    locality,
    department,
    region: 'Adamaoua',
    coordinates: {
      type: 'Point',
      coordinates: [lon + offset, lat + (i <= 5 ? 0 : ((i % 7) - 3) * 0.009)],
    },
    status: 'active',
    installationDate: new Date('2026-08-29T00:00:00Z'),
    locationQuality: 'test',
    locationReference: 'Coordonnées synthétiques',
    source: 'simulated',
    samplingMinutes: 5,
    sensors,
    maintenance: [
      {
        date: new Date('2026-08-29T00:00:00Z'),
        type: 'installation',
        note: 'Installation simulée',
        source: 'simulated',
      },
    ],
  };
}
async function ensureStations(db) {
  for (let i = 1; i <= 150; i++) {
    const s = station(i);
    await db
      .collection('stations')
      .updateOne(
        { _id: s._id },
        {
          $setOnInsert: {
            ...s,
            stationSecretHash: A.hashToken(A.token()),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );
  }
  return db
    .collection('stations')
    .find({ source: 'simulated', status: 'active' })
    .sort({ _id: 1 })
    .limit(150)
    .toArray();
}
function sample(st, when) {
  const n = Number(st._id.slice(3)),
    m = P.generated(n, when),
    types = new Set(st.sensors.map((s) => s.type));
  if (!types.has('pressure')) m.pressureHpa = null;
  if (!types.has('windDirection')) m.windDirectionDeg = null;
  // One deliberately dry test station and one strong-rain scenario. No real weather claims.
  if (n % 30 === 1) m.precipitationMm = 0;
  if (n % 30 === 2 && when.getUTCHours() === 12 && when.getUTCMinutes() === 0) m.precipitationMm = 18;
  return { ...m, metadata: { stationId: st._id }, dateMeasured: when };
}
module.exports = { station, ensureStations, sample };
