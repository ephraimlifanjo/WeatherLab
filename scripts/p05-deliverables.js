'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const dest = path.join(root, 'public/livrables');
fs.mkdirSync(dest, { recursive: true });
for (const [src, name] of [
  ['rapport/P05_Rapport.pdf', 'P05_Rapport_final.pdf'],
  ['soutenance/P05_Presentation.pptx', 'P05_Presentation_final.pptx'],
]) {
  const from = path.join(root, 'docs', src);
  if (!fs.existsSync(from) && src.endsWith('.pptx')) continue;
  if (!fs.statSync(from).size) throw Error('Empty document: ' + src);
  fs.copyFileSync(from, path.join(dest, name));
}
