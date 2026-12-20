// node scripts/rack-study/reveal-center.mjs (C++17, ImageMagick 7, cwebp)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pose, steps } from '../../src/reveal-geometry.js';

const svg = readFileSync('public/tiles/faces.svg', 'utf8');
const face = svg.match(/<symbol id="p5"[^>]*>([\s\S]*?)<\/symbol>/)[1];
const mark = execFileSync('magick', ['webp:-', '-resize', '240x320!', '-depth', '8', 'rgba:-'], {
  input: Buffer.from(face.match(/data:image\/webp;base64,([^"]+)/)[1], 'base64')
});
const frames = [];
for (const down of [false, true]) for (let i = 0; i <= 4; i++) {
  const { length, depth, radius, c, s, cy, cz } = pose('player', down, steps * i / 4);
  frames.push(length, depth, radius, c, s, cy, cz);
}
const work = mkdtempSync(join(tmpdir(), 'reveal-center-'));
try {
  const bin = join(work, 'reference');
  execFileSync(process.env.CXX || 'c++', ['-std=c++17', '-O3', 'scripts/rack-study/reveal-center.cpp', '-o', bin]);
  const input = Buffer.concat([mark, Buffer.from(frames.join(' '))]);
  const ppm = execFileSync(bin, { input, maxBuffer: 4 * 1024 ** 2 });
  execFileSync('cwebp', ['-quiet', '-q', '94', '-o', 'docs/design/reveal-center.webp', '--', '-'], { input: ppm });
} finally {
  rmSync(work, { recursive: true, force: true });
}
