// Bake the same rounded solid and material as the live painter into a CSS
// sheet. The caller supplies the ray in its own projection. Reuse one
// sample buffer and resolve coverage separately from its unassociated RGB.
import { createTileCaster } from '../src/physical/tilt.js';
import { createResin } from '../src/physical/resin.js';

export const shape = {
  corner: .112, side: .060, end: .080, sideDrop: .066, endDrop: .096,
  backRoll: .075, backDrop: .090,
};

export function createBlank({ kind, A, T, angle, pitch, qx, qy, offset, bandWidth }) {
  const length = Math.hypot(qx, qy, 1);
  const shade = createResin({
    kind, A, T, angle, pitch, offset, bandWidth,
    // In the mirrored side views the next tile covers the nearer end.
    // Leave it lit where it shows at a gap, lift-off or the end of a row.
    left: angle !== -90,
    vx: qx / length, vy: qy / length, vz: 1 / length,
  });
  const standing = kind === 'hand' || kind === 'back';
  const tile = { angle, z: 0, tip: standing ? -90 : kind === 'down' ? 180 : 0 };
  const cast = createTileCaster({ U: 1, T, A }, tile, shape, (rgb, k, u, v, drop, nx, ny, nz, facing) => {
    shade(rgb, k, u, v, drop, nx, ny, nz, facing);
    rgb[k + 3] = 255;
  });
  const color = new Uint8ClampedArray(4);
  return (x, y, dx, dy) => {
    color[3] = 0;
    cast(color, null, 0, x, y, dx, dy);
    if (color[3]) return color;
  };
}
