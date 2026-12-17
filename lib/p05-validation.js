'use strict';
const fields = {
  temperatureC: [-50, 65],
  humidityPct: [0, 100],
  precipitationMm: [0, 500],
  windSpeedKmh: [0, 300],
  windDirectionDeg: [0, 360],
  pressureHpa: [500, 1100],
};
const units = {
  temperatureC: '°C',
  humidityPct: '%',
  precipitationMm: 'mm',
  windSpeedKmh: 'km/h',
  windDirectionDeg: '°',
  pressureHpa: 'hPa',
};
const fail = (status, message) => Object.assign(new Error(message), { status });
const text = (v, max = 100) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function date(v) {
  if (
    typeof v !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)
  )
    throw fail(400, 'Date ISO 8601 avec fuseau obligatoire.');
  const d = new Date(v);
  const [year, month, day] = v.slice(0, 10).split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (
    !Number.isFinite(+d) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth ||
    Number(v.slice(11, 13)) > 23 ||
    Number(v.slice(14, 16)) > 59 ||
    Number(v.slice(17, 19)) > 59
  )
    throw fail(400, 'Date invalide.');
  return d;
}
function measurement(b, now = Date.now()) {
  const stationId = text(b?.stationId, 40);
  if (!/^[A-Z0-9_-]{2,40}$/.test(stationId)) throw fail(400, 'Identifiant station invalide.');
  const dateMeasured = date(b.dateMeasured);
  if (+dateMeasured > now + 300000) throw fail(400, 'Mesure datée dans le futur.');
  const result = { metadata: { stationId }, dateMeasured };
  for (const [k, [lo, hi]] of Object.entries(fields)) {
    const v = b[k];
    if (['windDirectionDeg', 'pressureHpa'].includes(k) && (v === undefined || v === null)) {
      result[k] = null;
      continue;
    }
    if (
      typeof v !== 'number' ||
      !Number.isFinite(v) ||
      v < lo ||
      v > hi ||
      (k === 'windDirectionDeg' && v === 360)
    )
      throw fail(400, k + ' : valeur hors plage de test.');
    result[k] = v;
  }
  if (!b.units || Object.keys(units).some((k) => result[k] != null && b.units[k] !== units[k]))
    throw fail(400, 'Unités non conformes.');
  if (!['simulated', 'manual', 'sensor'].includes(b.source))
    throw fail(400, 'Source obligatoire : simulated, manual ou sensor.');
  return { ...result, source: b.source, units: { ...units } };
}
function station(b) {
  const id = text(b?._id, 40),
    name = text(b?.name),
    locality = text(b?.locality);
  if (!/^[A-Z0-9_-]{2,40}$/.test(id) || !name || !locality)
    throw fail(400, 'Identifiant, nom et localité obligatoires.');
  const co = b.coordinates;
  if (
    co?.type !== 'Point' ||
    !Array.isArray(co.coordinates) ||
    co.coordinates.length !== 2 ||
    !co.coordinates.every((v) => typeof v === 'number' && Number.isFinite(v)) ||
    Math.abs(co.coordinates[0]) > 180 ||
    Math.abs(co.coordinates[1]) > 90
  )
    throw fail(400, 'Coordonnées GeoJSON invalides : longitude, latitude.');
  if (!['active', 'inactive'].includes(b.status)) throw fail(400, 'Statut invalide.');
  if (
    !['test', 'verified'].includes(b.locationQuality) ||
    (b.locationQuality === 'verified' && !text(b.locationReference, 250))
  )
    throw fail(400, 'Préciser la qualité et la référence des coordonnées.');
  const department = text(b.department, 60);
  if (!['Vina', 'Mbéré', 'Djérem', 'Mayo-Banyo', 'Faro-et-Déo'].includes(department))
    throw fail(400, 'Département obligatoire.');
  const sensorTypes = ['temperature', 'humidity', 'rain', 'wind', 'windDirection', 'pressure'];
  const sensorUnits = ['°C', '%', 'mm', 'km/h', '°', 'hPa'];
  const sensors =
    b.sensors || sensorTypes.slice(0, 4).map((type, i) => ({ type, unit: sensorUnits[i] }));
  if (
    !Array.isArray(sensors) ||
    sensors.length > 6 ||
    sensors.some(
      (s) => !s || !sensorTypes.includes(s.type) || s.unit !== sensorUnits[sensorTypes.indexOf(s.type)],
    ) ||
    new Set(sensors.map((s) => s.type)).size !== sensors.length ||
    sensorTypes.slice(0, 4).some((type) => !sensors.some((s) => s.type === type))
  )
    throw fail(400, 'Capteurs obligatoires : température, humidité, pluie et vent.');
  return {
    _id: id,
    name,
    locality,
    department,
    sensors,
    samplingMinutes: 5,
    region: 'Adamaoua',
    coordinates: co,
    status: b.status,
    installationDate: date(b.installationDate),
    locationQuality: b.locationQuality,
    locationReference: text(b.locationReference, 250),
  };
}
const defaults = {
  temperatureC: 38,
  precipitationMm: 10,
  windSpeedKmh: 70,
  silentMinutes: 60,
  droughtRainMm: 5,
};
function thresholds(b) {
  const out = {};
  for (const k of Object.keys(defaults)) {
    const v = b[k],
      range = k === 'silentMinutes' ? [60, 60] : k === 'droughtRainMm' ? [0, 100] : fields[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < range[0] || v > range[1])
      throw fail(400, 'Seuil invalide : ' + k);
    out[k] = v;
  }
  return out;
}
function alertRules(m, t) {
  return [
    ['high_temperature', 'temperatureC', '°C'],
    ['heavy_rainfall', 'precipitationMm', 'mm'],
    ['strong_wind', 'windSpeedKmh', 'km/h'],
  ]
    .filter(([, k]) => m[k] > t[k])
    .map(([type, k, unit]) => ({ type, observedValue: m[k], threshold: t[k], unit, severity: 'high' }));
}
function filter(q, now = Date.now()) {
  const to = q.to ? date(q.to) : new Date(now + 1),
    from = q.from ? date(q.from) : new Date(+to - 7 * 86400000);
  if (+from >= +to || +to - +from > 93 * 86400000)
    throw fail(400, 'Période invalide (maximum 93 jours).');
  const match = { dateMeasured: { $gte: from, $lt: to } };
  if (q.stationId) {
    if (!/^[A-Z0-9_-]{2,40}$/.test(q.stationId)) throw fail(400, 'Station invalide.');
    match['metadata.stationId'] = q.stationId;
  }
  if (q.source) {
    if (!['simulated', 'manual', 'sensor'].includes(q.source)) throw fail(400, 'Source invalide.');
    match.source = q.source;
  }
  return match;
}
module.exports = {
  fields,
  units,
  fail,
  text,
  date,
  measurement,
  station,
  defaults,
  thresholds,
  alertRules,
  filter,
};
