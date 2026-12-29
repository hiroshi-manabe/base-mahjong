// Bake the moving blanks from the same poses as the browser. Only the
// final WebP encoding needs Python 3 and Pillow.
import { execFileSync } from 'node:child_process';
import { createTileCaster } from '../src/physical/tilt.js';
import { createResin } from '../src/physical/resin.js';
import { views, steps, cell, pose } from '../src/reveal-geometry.js';

const size = 136, samples = 2;
const pixels = Buffer.alloc(4 * size ** 2 * (steps + 1) * 2 * views.length);
const color = new Uint8ClampedArray(4), end = new Uint8ClampedArray(3);

function frame(view, down, i, start) {
  const { length: A, depth: T, radius: r, c, s, y, z, lift } = pose(view, down, i);
  const side = view === 'side' || view === 'desktopSide';
  const player = view === 'player' || view === 'desktopPlayer';
  const desktop = view.startsWith('desktop');
  const angle = player ? 0 : side ? -90 : 180;
  // The animation's contact height uses a circular roll. Keep that roll
  // at every angle, including the frame just before landing.
  const shape = { corner: .083, side: r, end: r, sideDrop: r, endDrop: r, backRoll: r, backDrop: r };
  const tile = { angle: 0, z: 0, tip: Math.atan2(s, c) * 180 / Math.PI - 90 };
  const upright = createResin({
    kind: player ? 'hand' : 'back', A, T, angle, left: !side,
    pitch: player ? 68 : side ? (desktop ? 28 : 17) : (desktop ? 32 : 12),
  });
  const laid = createResin({
    kind: down ? 'down' : player || desktop ? 'meld' : 'river', A, T, angle,
    pitch: player ? 38 : desktop ? (side ? 28 : 36) : 24,
  });
  // Both lights use the current normal and the very same point on the
  // solid. Change the fill continuously as the long face turns upwards.
  const t = s * s;
  const cast = createTileCaster({ U: 1, A, T }, tile, shape, (rgb, k, u, v, drop, nx, ny, nz, facing) => {
    const x = side ? ny : player ? nx : -nx;
    const y = side ? -nx : player ? ny : -ny;
    upright(rgb, k, u, v, drop, x, y, nz, facing);
    laid(end, 0, u, v, drop, x, y, nz, facing);
    for (let c = 0; c < 3; c++) rgb[k + c] += (end[c] - rgb[k + c]) * t;
    rgb[k + 3] = 255;
  });

  for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    let red = 0, green = 0, blue = 0, hits = 0;
    for (let j = 0; j < samples; j++) for (let k = 0; k < samples; k++) {
      const u = ((col + (k + .5) / samples) / size - .5) * cell;
      const v = ((row + (j + .5) / samples) / size - .5) * cell;
      color[3] = 0;
      // Invert projected (x + lift * height, y * along + z * height)
      // at the tile centre plane, per unit descent towards the felt.
      cast(color, null, 0, u, v / y, lift, z / y);
      if (!color[3]) continue;
      red += color[0]; green += color[1]; blue += color[2]; hits++;
    }
    if (!hits) continue;
    const at = start + (row * size + col) * 4;
    pixels[at] = Math.round(red / hits);
    pixels[at + 1] = Math.round(green / hits);
    pixels[at + 2] = Math.round(blue / hits);
    pixels[at + 3] = Math.round(255 * hits / samples ** 2);
  }
}

let offset = 0;
for (const view of views) for (const down of [false, true]) for (let i = 0; i <= steps; i++) {
  frame(view, down, i, offset);
  offset += 4 * size ** 2;
}

execFileSync('python3', ['-c', `
from PIL import Image
import sys
n, cols, rows = ${size}, ${steps+1}, ${2*views.length}
sheet = Image.new('RGBA', (n*cols,n*rows))
for i in range(cols*rows):
    tile = Image.frombytes('RGBA', (n,n), sys.stdin.buffer.read(n*n*4))
    sheet.paste(tile, (i%cols*n,i//cols*n))
sheet.save('src/art/reveal.webp',quality=93,method=6)
`], { input: pixels });
