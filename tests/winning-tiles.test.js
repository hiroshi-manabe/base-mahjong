import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Resvg } from '@resvg/resvg-js';

// Measure the baked alpha. The front layer is painted above every wall,
// so any excess at the corner produces a square spur on an end tile.
test('The winning hand cap fits the rounded silhouette from both ends of the row', () => {
  const src = readFileSync(new URL('../src/art/winning-tiles.png', import.meta.url)).toString('base64');
  const cell = 260, gutter = 5, size = cell - 2 * gutter;
  const w = cell * 8, h = cell * 3;
  const { pixels } = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
    width="${w}" height="${h}"><image width="${w}" height="${h}" xlink:href="data:image/png;base64,${src}"/></svg>`).render();

  for (const row of [0, 1, 2]) {
    const alpha = (col, x, y) => pixels[4 * ((row * cell + gutter + y) * w + col * cell + gutter + x) + 3];
    let area = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (alpha(0, x, y) < 128) continue;
      area++;
      // The wall extends 46% beyond each edge. Its reflection must
      // preserve the registration of the cap in the 100%-wide box.
      const sx = Math.floor(size / 2 + (x + .5 - size / 2) / 1.92);
      for (let col = 1; col <= 7; col++) {
        if (alpha(col, sx, y) < 128 || alpha(col, size - 1 - sx, y) < 128)
          assert.fail(`Row ${row}, view ${col} leaves the cap exposed at ${x},${y}`);
      }
    }
    assert.ok(area > size ** 2 * .59, 'Cap is too small to cover the neighbouring rim');
    // At the foot the outer view must lean appreciably farther inward
    // than the central view, including on the sideways called tile.
    const first = col => {
      for (let x = 0; x < size; x++) if (alpha(col, x, 235) >= 128) return x;
      assert.fail('Missing lower rim');
    };
    const shift = (first(7) - first(1)) * 1.92 * (row === 1 ? 1.34 : 1) / size;
    assert.ok(shift > .34 && shift < .43, `End view shift ${shift}`);
  }
});
