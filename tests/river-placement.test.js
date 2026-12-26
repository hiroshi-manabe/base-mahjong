import assert from 'node:assert/strict';
import test from 'node:test';
import { aspect, desktopLayout, riverPieces, thickness } from '../src/desktop-layout.js';
import { paintOrder, riverCamera } from '../src/river-renderer.js';

// Measured felt, rack and portrait inputs. Include all three continuation
// patterns for the sides, a short landscape phone and a nearly square table.
const cases = [
  [1440, 659, { layout: 'side-lanes', tile: 36, axis: 190, reach: 74, center: 376, near: 8,
    hubW: 270, hubH: 116, farAxis: 46, across: { reach: 48 } }, { inset: 14, width: 92, height: 208 }],
  [1440, 1182, { layout: 'side-lanes', tile: 45, axis: 190, reach: 60, center: 674, near: 8,
    hubW: 270, hubH: 116, farAxis: 142, across: { reach: 92 } }, { inset: 14, width: 94, height: 208 }],
  [488, 228, { layout: 'short-lanes', tile: 11, axis: 64, reach: 24.5, center: 136, near: 4,
    hubW: 126, hubH: 48, farAxis: 15, farSpan: 238, across: { reach: 14.5 } }, { inset: 4, width: 26, height: 64 }],
  [746, 289, { layout: 'short-lanes', tile: 15, axis: 98, reach: 32, center: 166, near: 4,
    hubW: 156.66, hubH: 48, farAxis: 20, farSpan: 447.6, across: { reach: 20 } }, { inset: 4, width: 38, height: 93 }],
  [1024, 625, { layout: 'side-lanes', tile: 30, axis: 135, reach: 40, center: 333, near: 73,
    hubW: 174, hubH: 128, farAxis: 35, across: { reach: 40 }, cameraGap: 5,
    wall: { deep: true, top: 73, bottom: 615, mid: 354, x: 166, unit: 38 } }, { inset: 10, width: 44, height: 108 }],
];
const seats = [0, 1, 2, 3];

test('Natural reference at 13 ordinary discards per seat', () => {
  const layout = desktopLayout(...cases[0]);
  const rivers = seats.map(s => riverPieces(layout, s).slice(0, 13));
  const angles = rivers.flat().map(t => Math.abs(t.angle)).sort((a, b) => a - b);
  const median = (angles[25] + angles[26]) / 2;
  assert(median > .93 && median < .95 && angles.at(-1) > 1.84 && angles.at(-1) < 1.85);
  // A six-tile row has about 5% of a tile width of front-to-back variation.
  for (const [seat, tiles] of rivers.entries()) {
    for (const start of [0, 6]) {
      const y = tiles.slice(start, start + 6).map(p => p.center[1 - seat % 2] / p.width);
      const spread = Math.max(...y) - Math.min(...y);
      assert(spread > .04 && spread < .06);
    }
  }
});

// Bound all eight corners including the projected rim, ignoring rounding.
function bounds(piece, { f, s, c }) {
  const { center, width, u, v } = piece;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const a of [-.5, .5]) for (const b of [-aspect / 2, aspect / 2]) {
    const x = center[0] + width * (a * u[0] + b * v[0]);
    const y = center[1] + width * (a * u[1] + b * v[1]);
    for (const z of [-width * thickness / 2, width * thickness / 2]) {
      const k = 1 / (1 - (c * y + s * z) / f);
      left = Math.min(left, x * k);
      right = Math.max(right, x * k);
      top = Math.min(top, (s * y - c * z) * k);
      bottom = Math.max(bottom, (s * y - c * z) * k);
    }
  }
  return { left, right, top, bottom, index: piece.index };
}

test('All 27 slots stay ordered, upright or exactly sideways, and clear the three other rivers', () => {
  const patterns = new Set();
  for (const args of cases) {
    const layout = desktopLayout(...args);
    const camera = riverCamera(layout);
    patterns.add(layout.vertical.map(row => row.count).join());
    const variants = seats.map(seat => {
      const unique = new Map();
      const ordinary = riverPieces(layout, seat);
      for (let declaration = -1; declaration < 27; declaration++) {
        const pieces = riverPieces(layout, seat, declaration);
        assert.equal(pieces.length, 27);
        // Intersection or cyclic occlusion would prevent rendering the hand.
        assert.equal(new Set(paintOrder(pieces, camera)).size, 27);
        if (declaration >= 0) {
          assert.deepEqual(pieces.slice(0, declaration), ordinary.slice(0, declaration));
          const tile = pieces[declaration];
          assert.equal(tile.angle, 0);
          assert.equal(Math.abs(tile.u[1 - seat % 2]), 1);
        }
        for (const tile of pieces) {
          assert.equal(tile.width, layout.width);
          assert.equal(tile.sideways, tile.index === declaration);
          const key = [tile.index, tile.sideways, ...tile.center].join();
          if (!unique.has(key)) {
            const box = bounds(tile, camera);
            box.top *= layout.stretchY;
            box.bottom *= layout.stretchY;
            unique.set(key, box);
          }
        }
      }
      return [...unique.values()];
    });
    // Combining the distinct poses covers different declaration indices
    // in neighboring rivers, including one player never declaring.
    for (const seat of seats) for (let other = 0; other < seat; other++) {
      for (const a of variants[seat]) for (const b of variants[other]) {
        const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
        assert(gap > (a.index < 18 && b.index < 18 ? .15 * layout.width : 0));
      }
    }
  }
  assert.deepEqual(patterns, new Set(['6,6,6,3,3,3', '6,6,6,6,1,1,1', '6,6,6,6,3']));
});
