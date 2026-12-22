import assert from 'node:assert/strict';
import test from 'node:test';
import { aspect, pitch, riverPieces, thickness } from '../src/desktop-layout.js';
import { paintOrder } from '../src/river-renderer.js';

// Independent visibility oracle. Each sampled ray starts on the image plane
// and points back to the eye. Its intersections with the three pairs of
// parallel box faces must occur in the same order as the CSS bodies.
function trace(tiles, { c, s, f }) {
  const depths = new Map();
  let contacts = 0;
  for (const tile of tiles) {
    const [x, y] = tile.center;
    const k = f / (f - y * c);
    const radius = Math.ceil(1.5 * tile.width);
    const planes = [tile.u, tile.v, tile.w].map(([a,b,d], i) => ({
      dx: a, dy: b*s - d*c, dz: b*c + d*s, offset: x*a + y*b,
      half: tile.width * [1, aspect, thickness][i] / 2,
    }));
    for (let j = Math.floor(s*y*k) - radius; j <= s*y*k + radius; j++) {
      for (let i = Math.floor(x*k) - radius; i <= x*k + radius; i++) {
        let lo = -Infinity, hi = Infinity;
        for (const n of planes) {
          const p = (i + .5)*n.dx + (j + .5)*n.dy;
          const dir = n.dz - p/f;
          if (Math.abs(dir) < 1e-10) {
            if (Math.abs(p - n.offset) > n.half) hi = -Infinity;
          } else {
            const a = (n.offset - n.half - p) / dir;
            const b = (n.offset + n.half - p) / dir;
            lo = Math.max(lo, Math.min(a, b));
            hi = Math.min(hi, Math.max(a, b));
          }
          if (hi <= lo) break;
        }
        if (hi <= lo) continue;
        const key = i + 4096*j;
        if (depths.has(key)) {
          assert(depths.get(key) <= lo + 1e-6, 'Reversed discard order at ' + [i, j]);
          contacts++;
        }
        depths.set(key, hi);
      }
    }
  }
  return contacts;
}

test('River paint order agrees with 3D ray intersections, including riichi and continuation rows', () => {
  const width = 20, height = aspect * width;
  const rows = [6, 6, 6, 3, 3, 3].map((count, i) => ({
    x1: width * (i < 3 ? -3.3 : 3.21),
    y2: width * (4.8 + i % 3 * 1.42), count, after: i < 3 ? undefined : 18,
  }));
  const layout = { width, height, vertical: rows, horizontal: rows };
  const camera = { c: Math.sin(pitch), s: Math.cos(pitch), f: 46 * width };
  for (let seat = 0; seat < 4; seat++) {
    for (const turn of [-1, 1, 11, 17, 21, 26]) {
      const pieces = riverPieces(layout, seat, turn);
      const order = paintOrder(pieces, camera);
      assert.deepEqual(paintOrder(pieces.reverse(), camera), order);
      assert(trace(order, camera) > 500);
    }
  }
});
