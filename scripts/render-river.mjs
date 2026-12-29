// Run after changing the river geometry, lighting, camera or view grid.
// Python 3 with Pillow encodes the finished lossless sheet.
import { execFileSync } from 'node:child_process';
import { aspect, thickness, pitch, scale } from '../src/desktop-layout.js';
import { riverAtlas } from '../src/river-optics.js';
import { createBlank } from './tile-blank.mjs';

const { distance, unit, columns, rows, upright, turned, height, dx, dy, firstY } = riverAtlas;
const size = [columns * (upright + turned), rows * height];
const pixels = Buffer.alloc(4 * size[0] * size[1]);
const c = Math.sin(pitch);
const samples = 2;

for (const side of [false, true]) {
  const width = side ? turned : upright;
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const left = (side ? columns * upright : 0) + col * width;
    const qx = col * dx, qy = firstY + row * dy;
    const sample = createBlank({
      kind: 'river', A: aspect, T: thickness, angle: side ? 90 : 0,
      pitch: pitch * 180 / Math.PI, qx, qy, bandWidth: .44 / (unit * samples * c),
    });
    // Undo the perspective within this cell, then intersect the ray
    // through the tile's centre plane with its rolled face and back.
    const inverseZ = (scale + c * qy) / distance;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = 0; j < samples; j++) for (let k = 0; k < samples; k++) {
        const v = (y - height / 2 + (j + .5) / samples) / unit;
        const mag = 1 / (1 + c * v / distance);
        const px = mag * (x - width / 2 + (k + .5) / samples) / unit;
        const py = mag * v;
        const color = sample(px, py, px * inverseZ - qx, py * inverseZ - qy);
        if (!color) continue;
        r += color[0]; g += color[1]; b += color[2]; n++;
      }
      if (!n) continue;
      const i = 4 * ((row * height + y) * size[0] + left + x);
      pixels[i] = Math.round(r / n);
      pixels[i + 1] = Math.round(g / n);
      pixels[i + 2] = Math.round(b / n);
      pixels[i + 3] = Math.round(255 * n / samples ** 2);
    }
  }
}

execFileSync('python3', ['-c', `
from PIL import Image
import sys
sheet = Image.frombytes('RGBA', (${size}), sys.stdin.buffer.read(${pixels.length}))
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
