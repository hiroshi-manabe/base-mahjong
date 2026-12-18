// Package the original 2× frames losslessly into one portable comparison.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { presets } from './presets.mjs';

const dir = resolve(process.argv[2] || 'test-results/rack-study');
const file = name => join(dir, name);
const source = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const metrics = JSON.parse(readFileSync(file('metrics.json')));
const cases = presets.map(p => {
  const config = JSON.parse(readFileSync(file(p.key + '.json')));
  for (const [k, val] of Object.entries(p))
    if (k !== 'label') assert.equal(config[k], val, 'Rebuild ' + p.key + ' before packaging');
  assert(metrics[p.key], 'Missing measurements for ' + p.key);
  return { ...p, lean: config.lean };
});
const frames = ['live', ...cases.flatMap(p => [p.key + '-3d', p.key + '-pseudo'])];
const assets = {};
mkdirSync(file('full'), { recursive: true });
for (const name of frames) {
  const png = file(name + '.png'),
    img = file('full/' + name + '.webp');
  // Interrupted encodes must never be reused as completed frames.
  const cached = statSync(img, { throwIfNoEntry: false });
  if (!cached?.size || cached.mtimeMs < statSync(png).mtimeMs) {
    execFileSync('cwebp', ['-quiet', '-lossless', '-m', '2', png, '-o', img + '.tmp']);
    renameSync(img + '.tmp', img);
  }
  assets[name] = readFileSync(img).toString('base64');
}
const json = JSON.stringify({ cases, metrics, assets }).replaceAll('<', '\\u003c');
writeFileSync(
  file('comparison.html'),
  source('viewer.html').replace('@@STUDY@@', () => json),
);
console.log(file('comparison.html'));
