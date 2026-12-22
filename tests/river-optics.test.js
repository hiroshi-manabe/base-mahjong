import assert from 'node:assert/strict';
import test from 'node:test';
import { aspect, pitch, thickness } from '../src/desktop-layout.js';
import { riverAtlas, riverOptics } from '../src/river-optics.js';

const c = Math.sin(pitch), s = Math.cos(pitch);
const apply = ([a, b, d, e, tx, ty], x, y) => [a*x + d*y + tx, b*x + e*y + ty];
const error = ([x, y], [u, v]) => Math.hypot(u - x, v - y);

// Read the selected cell's viewing direction back from its coordinates.
// Intersect each corner-to-camera ray with the plane of the unmarked
// sprite, then use the actual CSS body matrix to reach the screen.
function paintedCorners({ left, top, width, height, body }) {
  const { columns, rows, upright, turned, unit, firstY, dx, dy, distance } = riverAtlas;
  const side = width === turned;
  const col = (left - (side ? columns * upright : 0)) / width;
  const row = top / height;
  assert(Number.isInteger(col) && col >= 0 && col < columns);
  assert(Number.isInteger(row) && row >= 0 && row < rows);
  const qx = col * dx, qy = firstY + row * dy;
  const result = [];
  for (const i of [-.5, .5]) for (const j of [-.5, .5]) for (const k of [-.5, .5]) {
    const x = i * (side ? aspect : 1), y = j * (side ? 1 : aspect), z = thickness * k;
    const scale = unit / (1 - (c*y + s*z) / distance);
    result.push(apply(body, width/2 + (x - qx*z)*scale, height/2 + (y - qy*z)*scale));
  }
  return result;
}

test('river blanks and unmirrored ink follow the projected 3D tile at all four orientations', () => {
  // Measure distances in short tile widths. Include the extremes of
  // natural yaw and both ordinary and sideways poses at each seat.
  for (const f of [35, 46, 76]) for (const seat of [0, 1, 2, 3]) {
    for (const yaw of [-1.85, 0, 1.85]) for (const nx of [-.23, -.11, 0, .11, .23]) {
      for (const ny of [-.16, -.05, .05, .16]) {
        const angle = (yaw - seat * 90) * Math.PI / 180;
        const a = Math.cos(angle), b = Math.sin(angle);
        const p = { center: [nx*f, ny*f, 0], width: 1, u: [a,b,0], v: [-b,a,0] };
        const cell = riverOptics(p, { cx: 0, cy: 0, c, s, f });
        const corners = paintedCorners(cell);
        function project(u, v, z, offset = 0) {
          const x = nx*f + a*u - b*v, y = ny*f + b*u + a*v + offset;
          const k = f / (f - c*y - s*z);
          return [x*k, (s*y - c*z)*k];
        }
        for (const i of [-.5, .5]) for (const j of [-.5, .5]) {
          for (const z of [-thickness/2, thickness/2]) {
            const point = project(i, j*aspect, z);
            assert(Math.min(...corners.map(other => error(other, point))) < .017);
          }
          // Corresponding SVG corners must agree in order, even on the
          // right half of the table where the blank body is mirrored.
          const target = project(.965*i, .965*j*aspect, thickness/2, -.013);
          assert(error(apply(cell.ink, (i+.5)*240, (j+.5)*320), target) < .012);
        }
      }
    }
  }
});
