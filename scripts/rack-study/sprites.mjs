// Bake a bank of blank reusable tiles at quantized view directions. Only
// camera and tile transforms cross over from the 3D scene, never its pixels.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { dimensions, radians, footprint, project } from './plan.mjs';
import { presets } from './presets.mjs';

const output = resolve(process.argv[2] || 'test-results/rack-study');
const load = name => JSON.parse(readFileSync(join(output, name + '.json')));
const layouts = presets.map(p => load(p.key));
const { aspect, thickness, roll, corner } = dimensions;
const cells = new Map();
const unit = 116;
const bin = (x, step) => Math.round(x / step) * step;
function cellFor(t, { f, s, c, floor }) {
  const standing = t.type === 'standing',
    top = standing ? aspect : thickness;
  // A lying blank can turn through 180° with no visible change.
  const angle = standing ? t.angle : Math.abs(Math.round(t.angle / 90) % 2) * 90;
  const delta = radians(t.angle - 90 * Math.round(t.angle / 90));
  const cs = Math.cos(delta),
    sn = Math.sin(delta);
  // Map the bottom to the plane of the upper surface along a quantized
  // local sight line. Distant and nearby tiles reuse these sprites.
  // The nearest edge (rather than the centre) determines the visible
  // silhouette. Use its tangent point to compensate for the different
  // magnifications at the upper and lower surfaces of the true solid.
  const [w, d] = footprint({ ...t, width: 1 });
  const [dx, dy] = angle % 180 ? [d, w] : [w, d];
  const step = standing ? 0.008 : t.type === 'meld' ? 0.014 : 0.046;
  function slope(distance, span) {
    const tangent = Math.max(0, Math.abs(distance) - (span * 0.5 - roll) * t.width);
    return bin((Math.sign(distance) * tangent) / (s * f - floor), step);
  }
  const qx = slope(cs * t.x + sn * (t.y - c * f), dx);
  const qy = slope(-sn * t.x + cs * (t.y - c * f), dy);
  const key = [+standing, angle, qx, qy].join('/');
  if (!cells.has(key)) {
    const x0 = -dx / 2 + Math.min(0, -qx * top) - 2 / unit;
    const y0 = -dy / 2 + Math.min(0, -qy * top) - 2 / unit;
    const width = Math.ceil((dx + Math.abs(qx) * top) * unit) + 4;
    const height = Math.ceil((dy + Math.abs(qy) * top) * unit) + 4;
    cells.set(key, { id: cells.size, width, height, x0, y0, unit, angle, qx, qy, standing });
  }
  return { cell: cells.get(key), cs, sn };
}
// A plane-to-screen homography. z stays constant over the entire sprite.
// The runtime does no mesh, normal calculation, ray tracing or depth test.
function matrix(t, { cx, cy, f, s, c }, cell, cs, sn) {
  const { x0, y0 } = cell;
  const size = t.width / unit;
  const x = t.x + (cs * x0 - sn * y0) * t.width;
  const y = t.y + (sn * x0 + cs * y0) * t.width;
  function column(x, y, z, origin) {
    const d = origin - (c * y + s * z) / f;
    return [x + cx * d, s * y - c * z + cy * d, 0, d];
  }
  return [
    ...column(size * cs, size * sn, 0, 0),
    ...column(-size * sn, size * cs, 0, 0),
    0,
    0,
    1,
    0,
    ...column(x, y, t.z, 1),
  ];
}
function shape(t, camera) {
  const { cell, cs, sn } = cellFor(t, camera);
  const { x, y, width } = t;
  const angle = radians(t.angle),
    [w, d] = footprint(t);
  const corner = (a, b) =>
    project(
      camera,
      x + a * Math.cos(angle) - b * Math.sin(angle),
      y + a * Math.sin(angle) + b * Math.cos(angle),
      camera.floor,
    );
  const foot = [corner(-w / 2, -d / 2), corner(w / 2, -d / 2), corner(w / 2, d / 2), corner(-w / 2, d / 2)];
  // Paint from the far end to the viewer, and from the outside in.
  // Each body covers an earlier tile's side, and no shadows hit the ink.
  const order = y - Math.abs(x) * 0.47;
  return {
    cell: cell.id,
    code: t.code,
    seat: t.seat,
    type: t.type,
    index: t.index,
    order,
    foot,
    matrix: matrix(t, camera, cell, cs, sn),
    turn: Math.round(t.angle / 90) * 90,
    local: [-cell.x0 * unit - 0.013 * unit * sn, -cell.y0 * unit - 0.013 * unit * cs],
  };
}
const tables = layouts.map(p => ({
  key: p.key,
  stage: 'stage' + (p.scoreShift || '') + '.png',
  pieces: p.tiles.map(t => shape(t, p.camera)).sort((a, b) => a.order - b.order),
}));
const grid = [...cells.values()];
let left = 0,
  row = 0,
  end = 0;
const W = 2048;
for (const cell of [...grid].sort((a, b) => b.height - a.height)) {
  if (left + cell.width > W) {
    left = 0;
    row = end;
  }
  cell.left = left;
  cell.top = row;
  left += cell.width;
  end = Math.max(end, row + cell.height);
}
const lines = [
  ['atlas', aspect, thickness, roll, corner],
  [W, end, grid.length],
  ...grid.map(g => [g.left, g.top, g.width, g.height, +g.standing, g.angle, g.qx, g.qy, g.x0, g.y0, unit]),
];
writeFileSync(join(output, 'sprites.txt'), lines.map(r => r.join(' ')).join('\n'));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: output, stdio: 'inherit' });
run('./trace', ['sprites.txt', 'sprites.rgba', '2', '6']);
run('magick', ['-size', W + 'x' + end, '-depth', '8', 'rgba:sprites.rgba', 'PNG32:sprites.png']);
const data = { tables, grid, aspect };
writeFileSync(
  join(output, 'sprites.json'),
  JSON.stringify(data, (k, v) => (typeof v === 'number' ? +v.toFixed(11) : v)),
);
console.log(
  grid.length +
    ' sprite cells for ' +
    tables.reduce((n, t) => n + t.pieces.length, 0) +
    ' placements, ' +
    W +
    '×' +
    end,
);
