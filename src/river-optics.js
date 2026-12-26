import { aspect, thickness } from './desktop-layout.js';

// Shared by the offline ray tracer and the in-game view selector. Each row
// holds upright blanks followed by quarter-turn blanks. View directions are
// horizontal displacements per unit of height in the tile's local frame.
export const riverAtlas = {
  unit: 72, distance: 46,
  columns: 9, rows: 13, upright: 100, turned: 124, height: 148,
  dx: .0375, dy: .043, firstY: .23,
};

// The two tangent vectors and origin of a plane in screen coordinates.
// Perspective is evaluated at the centre of the plane. The individual
// blanks also contain the small change of scale within a single solid.
export function axes([x, y, z], u, v, { cx, cy, f, c, s }) {
  const k = 1 / (1 - (c * y + s * z) / f);
  const X = k * x, Y = k * (s * y - c * z);
  const column = ([a, b, d]) => {
    const r = (c * b + s * d) / f;
    return [k * (a + X * r), k * (s * b - c * d + Y * r)];
  };
  return [...column(u), ...column(v), cx + X, cy + Y];
}

// CSS transform-origin is the top left of the sprite or engraving.
function matrix([a, b, c, d, x, y], sx, sy, width, height) {
  return [a * sx, b * sx, c * sy, d * sy,
    x - (a * sx * width + c * sy * height) / 2,
    y - (b * sx * width + d * sy * height) / 2];
}

export function riverOptics({ center, width: size, u, v }, camera) {
  const { unit, columns, rows, upright, turned, height, dx, dy, firstY } = riverAtlas;
  const { f, c, s, aspect: length = aspect, thickness: depth = thickness } = camera;
  const [x, y, z] = center;
  // Undo the quarter turns, preserving the small individual yaw. Only
  // a blank body is symmetric under reflection across its centreline.
  const side = Math.abs(u[1]) > Math.abs(u[0]);
  const sign = Math.sign(side ? u[1] : u[0]);
  const a = sign * (side ? u[1] : u[0]);
  const b = sign * (side ? -u[0] : u[1]);
  // In fallback mode, stretch the fixed atlas along the long axis. Select
  // its view in the inverse scale to retain the requested rim displacement.
  const sx = side ? length / aspect : 1, sy = side ? 1 : length / aspect;
  const qx = (-a * x + b * (c * f - y)) / (s * f - z) * (depth / thickness) / sx;
  const qy = (b * x + a * (c * f - y)) / (s * f - z) * (depth / thickness) / sy;
  const mirror = qx < 0 ? -1 : 1;
  const col = Math.min(columns - 1, Math.round(Math.abs(qx) / dx));
  const row = Math.max(0, Math.min(rows - 1, Math.round((qy - firstY) / dy)));
  const width = side ? turned : upright;
  const left = (side ? upright * columns : 0) + col * width;
  const plane = axes(center, [a * mirror, b * mirror, 0], [-b, a, 0], camera);
  const body = matrix(plane, size / unit * sx, size / unit * sy, width, height);

  // Project the engraved face independently of view quantization. The
  // engraving rotates with its seat and retains the reference's inset.
  const face = axes([x, y - .013 * size, z + depth * size / 2], u, v, camera);
  const ink = matrix(face, .965 * size / 240, .965 * size * length / 320, 240, 320);
  return { left, top: row * height, width, height, body, ink };
}
