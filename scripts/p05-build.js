'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
(async () => {
  const out = path.join(root, 'public');
  await esbuild.build({
    absWorkingDir: root,
    entryPoints: ['frontend/p05.js'],
    bundle: true,
    minify: true,
    platform: 'browser',
    target: ['es2020'],
    outfile: 'public/p05.js',
    loader: { '.png': 'file', '.svg': 'file' },
    assetNames: 'p05-assets/[name]-[hash]',
  });
  for (const f of ['p05.js', 'p05.css', 'index.html', 'p05-style.css']) {
    const file = path.join(out, f);
    if (!fs.existsSync(file) || fs.statSync(file).size === 0)
      throw Error('Missing deployment asset: ' + f);
  }
  console.log('P05 static assets verified:', fs.statSync(path.join(out, 'p05.js')).size, 'bytes');
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
