import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dimensions, plan } from './plan.mjs';
import { presets } from './presets.mjs';

const dir = resolve(process.argv[2] || 'test-results/rack-study');
const keys = process.argv.slice(3);
const scene = JSON.parse(readFileSync(join(dir, 'scene.json')));
const codes = JSON.parse(readFileSync(join(dir, 'codes.json')));
const command = (cmd, args) => execFileSync(cmd, args, { cwd: dir, stdio: 'inherit' });
command(process.env.CXX || 'c++', [
  '-O3',
  '-std=c++17',
  '-pthread',
  fileURLToPath(new URL('./trace.cpp', import.meta.url)),
  '-o',
  'trace',
]);
const { aspect, thickness, roll, corner } = dimensions;
const cases = presets.map(p => plan(scene, p));
const hand = plan => plan.tiles.map(t => [t.seat, t.type, t.index, t.code, t.meld, t.sideways, t.angle]);
for (const p of cases) assert.deepEqual(hand(p), hand(cases[0]), 'Scene differs between presets');

for (const layout of cases) {
  const { tiles, camera, key, score, scoreShift } = layout;
  if (keys.length && !keys.includes(key)) continue;
  const { f, s, cx, cy, floor } = camera;
  const lines = [
    ['reference', aspect, thickness, roll, corner],
    [f, s, cx, cy, floor, codes.length, tiles.length, scoreShift, ...score],
    ...tiles.map(t => {
      const mark = codes.indexOf(t.code);
      const up = t.type === 'standing';
      assert(up ? t.code === '_' : mark >= 0, 'Unrecognized tile ' + t.code);
      return [mark, +up, t.x, t.y, t.width, t.angle];
    }),
  ];
  writeFileSync(join(dir, key + '.txt'), lines.map(l => l.join(' ')).join('\n'));
  writeFileSync(join(dir, key + '.json'), JSON.stringify(layout, null, 2));
  const file = key + '-3d';
  const fast = process.env.DRAFT === '1';
  command('./trace', [key + '.txt', file + '.rgb', fast ? '1' : '2', fast ? '3' : '12']);
  command('magick', ['-size', '2880x1800', '-depth', '8', 'rgb:' + file + '.rgb', 'PNG24:' + file + '.png']);
  command('magick', [file + '.png', '-resize', '1152x', file + '-small.png']);
}
