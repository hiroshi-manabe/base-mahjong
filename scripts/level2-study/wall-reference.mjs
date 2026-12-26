// node scripts/level2-study/wall-reference.mjs [output.png] [side.png] (C++17, ImageMagick 7)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { dimensions } from '../rack-study/plan.mjs';
import { footprint } from '../../src/games/wall-projection.js';
import { scale } from '../../src/desktop-layout.js';

const [target = 'test-results/level2-study/wall-3d.png', side] = process.argv.slice(2);
const { aspect, thickness, roll, corner } = dimensions;
const { finishes } = JSON.parse(readFileSync('tests/games/slate/game.json'));
const rgb = finishes.honey[1].slice(1).match(/../g).map(c => parseInt(c, 16));
const center = (17 + aspect) / 2, width = 34;
const tiles = [];
// Equal physical pitch on both table axes, without the browser's shorter
// longitudinal spacing. Expose the third stack of the near wall.
for (const run of [0, 1, 2]) {
  for (let i = run === 1 ? 0 : 10; i < 17; i++) {
    const [l, t, r, b] = footprint(run, i);
    for (const layer of [0, 1]) tiles.push([
      ((l + r) / 2 - center) * width, ((t + b) / 2 - center) * width, width, -90 * run, layer,
      +(run === 0 && i === 12 && layer === 1),
    ]);
  }
}
const face = readFileSync('public/tiles/faces.svg', 'utf8').match(/<symbol id="m9"[^>]*>([\s\S]*?)<\/symbol>/)[1];
const mark = execFileSync('magick', ['webp:-', '-resize', '240x320!', '-depth', '8', 'rgba:-'], {
  input: Buffer.from(face.match(/data:image\/webp;base64,([^"]+)/)[1], 'base64'),
});
const scene = [aspect, thickness, roll, corner, 2050 * 1024 / 1440, scale, 512, 321, ...rgb, tiles.length, ...tiles.flat()];
const dir = mkdtempSync(join(tmpdir(), 'wall-reference-'));
try {
  const bin = join(dir, 'render'), ppm = join(dir, 'wall.ppm');
  execFileSync(process.env.CXX || 'c++', ['-std=c++17', '-O3', '-pthread', 'scripts/level2-study/wall-reference.cpp', '-o', bin]);
  const input = Buffer.concat([mark, Buffer.from(scene.join(' '))]);
  const draw = (file, args) => {
    writeFileSync(ppm, execFileSync(bin, args, { input, maxBuffer: 4 * 1024 ** 2 }));
    mkdirSync(dirname(file), { recursive: true });
    execFileSync('magick', [ppm, 'PNG24:' + file]);
  };
  draw(target, []);
  if (side) draw(side, ['side']);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
