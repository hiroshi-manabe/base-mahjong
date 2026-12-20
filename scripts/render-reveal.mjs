// Requires C++17 and Python 3 with Pillow. Run after changing reveal geometry.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { views, steps, settle, cell, pose } from '../src/reveal-geometry.js';

const work = mkdtempSync(join(tmpdir(), 'reveal-'));
try {
  const bin = join(work, 'render');
  execFileSync(process.env.CXX || 'c++', ['-std=c++17', '-O3', 'scripts/rack-study/reveal.cpp', '-o', bin]);
  const size = 136;
  const frames = [size, cell];
  for (const view of views) for (const down of [false, true]) {
    for (let i = 0; i <= steps + settle; i++) {
      const { length, depth, radius, c, s, y, z, lift } = pose(view, down, i);
      frames.push(length, depth, radius, c, s, y, z, lift);
    }
  }
  const pixels = execFileSync(bin, { input: frames.join(' '), maxBuffer: 64 * 1024 ** 2 });
  execFileSync('python3', ['-c', `
from PIL import Image
import sys
n, cols, rows = ${size}, ${steps+settle+1}, ${2*views.length}
sheet = Image.new('RGBA', (n*cols,n*rows))
for i in range(cols*rows):
    tile = Image.frombytes('RGBA', (n,n), sys.stdin.buffer.read(n*n*4))
    sheet.paste(tile, (i%cols*n,i//cols*n))
sheet.save('src/art/reveal.webp',quality=93,method=6)
`], { input: pixels });
} finally {
  rmSync(work, { recursive: true, force: true });
}
