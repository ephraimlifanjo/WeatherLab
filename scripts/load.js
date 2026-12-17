'use strict';
const { spawnSync } = require('node:child_process');
const { STEP } = require('../lib/p05-partitions');
const { windowFor, arg } = require('./p05-window');
const { days, to } = windowFor(
  arg('days', 1),
  arg('end', new Date(Math.floor(Date.now() / STEP) * STEP).toISOString()),
);
for (const script of ['p05-seed-volume', 'p05-verify-volume']) {
  const r = spawnSync(
    process.execPath,
    ['scripts/' + script + '.js', '--days=' + days, '--end=' + to.toISOString(), '--confirm-simulated'],
    { stdio: 'inherit' },
  );
  if (r.status !== 0) process.exit(r.status || 1);
}
