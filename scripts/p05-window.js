const P = require('../lib/p05-partitions');
function windowFor(days, end, now = Date.now()) {
  days = Number(days);
  const to = new Date(end);
  if (
    !Number.isInteger(days) ||
    days < 1 ||
    days > 93 ||
    !Number.isFinite(+to) ||
    +to % P.STEP !== 0 ||
    +to > now ||
    !/Z$/.test(end)
  )
    throw Error('Expected 1–93 days and a past UTC --end aligned to five minutes.');
  return {
    from: new Date(+to - days * P.DAY),
    to,
    days,
    perStation: days * 288,
    expected: 150 * days * 288,
  };
}
const arg = (name, fallback) =>
  process.argv.find((x) => x.startsWith('--' + name + '='))?.slice(name.length + 3) || fallback;
module.exports = { windowFor, arg };
