// Run after changing the river geometry, lighting, camera or view grid.
// Requires C++17 and Python 3 with Pillow, like render-reveal.mjs.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aspect, thickness, pitch, scale } from '../src/desktop-layout.js';
import { riverAtlas } from '../src/river-optics.js';

const work = mkdtempSync(join(tmpdir(), 'river-'));
try {
  const bin = join(work, 'render');
  execFileSync(process.env.CXX || 'c++', ['-std=c++17', '-O3', '-pthread', 'scripts/render-river.cpp', '-o', bin]);
  const { distance, unit, columns, rows, upright, turned, height, dx, dy, firstY } = riverAtlas;
  const input = [aspect, thickness, Math.sin(pitch), scale, distance, unit,
    columns, rows, upright, turned, height, dx, dy, firstY].join(' ');
  const size = [columns * (upright + turned), rows * height];
  const pixels = execFileSync(bin, { input, maxBuffer: 4 * size[0] * size[1] });
  execFileSync('python3', ['-c', `
from PIL import Image
import sys
sheet = Image.frombytes('RGBA', (${size}), sys.stdin.buffer.read())
alpha = sheet.getchannel('A')
# Filtering on small screens must never pick up a neighbouring tile.
for y in range(0, sheet.height, ${height}):
    for base, width in [(0, ${upright}), (${upright * columns}, ${turned})]:
        for col in range(${columns}):
            x = base + col * width
            bounds = alpha.crop((x, y, x + width, y + ${height})).getbbox()
            if not bounds or min(*bounds[:2], width - bounds[2], ${height} - bounds[3]) < 4:
                raise ValueError(f'Invalid river tile gutter at {x}, {y}')
sheet.save('src/art/river.webp', lossless=True, method=5)
`], { input: pixels });
} finally {
  rmSync(work, { recursive: true, force: true });
}
