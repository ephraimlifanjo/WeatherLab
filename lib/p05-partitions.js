'use strict';
const DAY = 86400000,
  STEP = 300000;
function month(date) {
  return new Date(date).toISOString().slice(0, 7);
}
function months(from, to) {
  let cursor = new Date(from);
  cursor.setUTCDate(1);
  cursor.setUTCHours(0, 0, 0, 0);
  const out = [];
  while (+cursor < +to) {
    out.push(month(cursor));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    if (out.length > 14) throw Error('Range too large');
  }
  return out;
}
function range(monthKey) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey))
    throw Object.assign(Error('Mois invalide (AAAA-MM).'), { status: 400 });
  const from = new Date(monthKey + '-01T00:00:00Z');
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + 1);
  return { from, to };
}
function dayRange(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Object.assign(Error('Jour invalide.'), { status: 400 });
  const from = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(+from) || from.toISOString().slice(0, 10) !== day)
    throw Object.assign(Error('Jour invalide.'), { status: 400 });
  return { from, to: new Date(+from + DAY) };
}
function rolling(rows, start, end) {
  const daily = new Map();
  for (const m of rows) {
    const k = new Date(m.dateMeasured).toISOString().slice(0, 10);
    const d = daily.get(k) || { count: 0, temp: 0, rain: 0 };
    d.count++;
    d.temp += m.temperatureC;
    d.rain += m.precipitationMm;
    daily.set(k, d);
  }
  const out = [];
  for (let t = +start; t < +end; t += DAY) {
    let count = 0,
      temp = 0,
      rain = 0;
    for (let j = 0; j < 7; j++) {
      const d = daily.get(new Date(t - j * DAY).toISOString().slice(0, 10));
      if (d) {
        count += d.count;
        temp += d.temp;
        rain += d.rain;
      }
    }
    out.push({
      day: new Date(t).toISOString().slice(0, 10),
      count,
      averageTemperature: count ? temp / count : null,
      rainfallMm: count ? rain : null,
    });
  }
  return out;
}
function generated(i, when) {
  const t = +when / STEP;
  const n = (Math.imul(i + 1, 1103515245) ^ Math.imul(t | 0, 2654435761)) >>> 0;
  return {
    temperatureC:
      Math.round((20 + 7 * Math.sin(((t % 288) / 288) * Math.PI * 2) + (n % 45) / 10) * 10) / 10,
    humidityPct: 45 + (n % 51),
    precipitationMm: n % 31 === 0 ? Math.round(((n % 90) / 10) * 10) / 10 : 0,
    windSpeedKmh: n % 31,
    windDirectionDeg: n % 360,
    pressureHpa: 890 + (n % 40),
    source: 'simulated',
  };
}
module.exports = { DAY, STEP, month, months, range, dayRange, rolling, generated };
