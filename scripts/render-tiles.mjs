// Run with node scripts/render-tiles.mjs when the projection or tile
// dimensions change. The game only needs the pre-rendered bodies.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { createBlank, shape } from './tile-blank.mjs';
import { farLift, sideLift, sideWall, thickness as THICK } from '../src/desktop-layout.js';

// Dimensions in tile widths, material orientation and projection of a unit
// of height onto the table. Angled hands use the rack's local coordinates.
const angled = [
  [1, 0.72, 1.32, 'standing'],
  [1, 1.34, 0.72, 'up'],
  [1.34, 1, 0.72, 'up'],
  [1, 1.34, 0.72, 'down'],
].map(pose => [...pose, 0.445, 0.3]);

// Straight views face the camera. Each row uses the pitch from board.css.
// Columns are standing back, end-on back, exposed, called, and face down.
const straight = [
  [1, 1.34, 0.72, 'up', 0, 0.19 / 0.72], // player's hand
  [1, 1.34, 0.72, 'ivory', 0, 0.075 / 0.72], // upright discard
  [1.34, 1, 0.72, 'ivory', 0, 0.075 / 0.72], // landscape discard
  [1, 1.34, 0.72, 'ivory', 0, 0.14 / 0.72], // dora indicator
  null,
  ...[24, 28, 38, 45].flatMap(degrees =>
    [
      [1, 0.72, 1.32, 'standing'],
      [0.72, 1, 1.32, 'end'],
      [1, 1.34, 0.72, 'up'],
      [1.34, 1, 0.72, 'up'],
      [1, 1.34, 0.72, 'down'],
    ].map(pose => [...pose, 0, Math.tan((degrees * Math.PI) / 180)]),
  ),
];

const views = Array.from({ length: 7 }, (_, i) => 0.04 * i);
const desktop = [
  [1, 1.34, 'meld'],
  [1.34, 1, 'meld'],
  [1, 1.34, 'down'],
].flatMap(pose => views.map(dx => [...pose, dx]));

// Fit the rounded outline into the existing tile box. Projecting an
// elliptical shoulder trims the nearer and farther extremities by
// different amounts. The end-on rack shows the corner of the long face.
function contour(slope, angle, kind) {
  const trim = (r, h) => r + slope * h - Math.hypot(r, slope * h);
  const { end, endDrop, side, sideDrop, backRoll, backDrop, corner } = shape;
  if (kind === 'back' && angle === -90) return Array(2).fill(trim(corner, corner));
  if (kind === 'hand' || kind === 'back') {
    const edges = [trim(endDrop, end), trim(backDrop, backRoll)];
    return kind === 'hand' ? edges.reverse() : edges;
  }
  const edges = [angle ? trim(side, sideDrop) : trim(end, endDrop), trim(backRoll, backDrop)];
  return kind === 'down' ? edges.reverse() : edges;
}

// Keep lighting and projection separate. The reserved rack dimensions
// include CSS compression and the enlarged touch targets on phones.
function fit(w, d, kind, shift, rim, pitch, angle = w > d ? 90 : 0) {
  const standing = kind === 'back' || kind === 'hand';
  const height = standing ? 1.345 : THICK;
  const qx = shift / height, qy = rim / height;
  const sample = createBlank({ kind, A: standing ? height : Math.max(w, d), T: THICK, angle, pitch, qx, qy });
  const [top, bottom] = contour(qy, angle, kind);
  return (u, v) => sample(
    (u - .5) * (w + Math.abs(shift)),
    top + v * (d + rim - top - bottom) - (d + rim) / 2,
    -qx, -qy,
  );
}

function sideView(w, d, pose, shift, rim) {
  const end = pose === 'standing';
  const sample = end
    ? fit(THICK, w, 'back', -shift, rim, 28, -90)
    : fit(d, w, pose === 'down' ? 'down' : 'meld', shift, rim, 28);
  return (u, v) => sample(end ? v : 1 - v, u);
}

function shade([w, d, h, pose, dx, dy]) {
  if (dx) return sideView(w, d, pose, dy * h, dx * h);
  if (pose === 'standing') return fit(w, THICK, 'back', 0, dy * h, 12, 180);
  if (pose === 'end') return fit(THICK, d, 'back', 0, dy * h, 17, -90);
  const pitch = Math.atan(dy) * 180 / Math.PI;
  const kind = pose === 'down' ? 'down' : pose === 'ivory' ? 'indicator' : pitch < 25 ? 'river' : 'meld';
  return fit(w, d, kind, 0, dy * h, pitch);
}

function shadeDesktop([w, d, kind, shift]) {
  // The far rack turns away from the viewer. Tilt the face and the
  // wall separately. The foot always converges towards the centre.
  const rim = farLift * 1.2;
  const dx = shift * (0.62 + rim / d);
  const qx = dx / THICK, qy = rim / THICK;
  const angle = w > d ? 90 : 0;
  const sample = createBlank({ kind, A: 1.34, T: THICK, angle, pitch: 36, qx, qy });
  const [top, bottom] = contour(qy, angle, kind);
  return (u, v) => {
    const sy = top + v * (d + rim - top - bottom);
    const sx = w * (2 * u - .5) + shift * .5;
    return sample(sx - shift * (1 - sy / d) - (w + dx) / 2, sy - (d + rim) / 2, -qx, -qy);
  };
}

function render(pixels, start, stride, size, sample) {
  const samples = 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let j = 0; j < samples; j++) {
        for (let i = 0; i < samples; i++) {
          const u = (x + (i + 0.5) / samples) / size;
          const v = (y + (j + 0.5) / samples) / size;
          const color = sample(u, v);
          if (!color) continue;
          for (let c = 0; c < 3; c++) sum[c] += color[c];
          hits++;
        }
      }
      if (!hits) continue;
      const alpha = Math.round((255 * hits) / samples ** 2);
      pixels.set([...sum.map(c => Math.round(c / hits)), alpha], start + y * stride + x * 4);
    }
  }
}

function uint32(n) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(n);
  return bytes;
}

function chunk(type, data = Buffer.alloc(0)) {
  const block = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([uint32(data.length), block, uint32(crc32(block))]);
}

// Downsampling can mix the transparent gutter into a shared tile edge.
// Extend only fully covered pixels so rounded corners keep their alpha.
function padSides(pixels, start, stride, size, gutter) {
  for (let y = 0; y < size; y++) {
    const left = start + y * stride;
    const right = left + (size - 1) * 4;
    if (pixels[left + 3] === 255)
      pixels.fill(pixels.subarray(left, left + 4), left - gutter * 4, left);
    if (pixels[right + 3] === 255)
      pixels.fill(pixels.subarray(right, right + 4), right + 4, right + 4 + gutter * 4);
  }
}

function atlas(file, poses, columns, size, gutter = 0, paddedCells = []) {
  const cell = size + 2 * gutter;
  const width = cell * columns;
  const height = cell * Math.ceil(poses.length / columns);
  // Each RGBA scanline starts with a zero PNG filter byte.
  const stride = 1 + width * 4;
  const pixels = Buffer.alloc(height * stride);
  poses.forEach((pose, index) => {
    const start =
      1 + gutter * (stride + 4) + cell * (Math.floor(index / columns) * stride + (index % columns) * 4);
    if (!pose) return;
    render(pixels, start, stride, size, pose);
    if (paddedCells.includes(index)) padSides(pixels, start, stride, size, gutter);
  });
  const header = Buffer.concat([uint32(width), uint32(height), Buffer.from([8, 6, 0, 0, 0])]);
  writeFileSync(
    new URL('../src/art/' + file, import.meta.url),
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(pixels, { level: 9 })),
      chunk('IEND'),
    ]),
  );
}

atlas('side-tiles.png', angled.map(shade), 2, 224);
// Parallel rivers, opponent melds and revealed hands share the two face-up
// tiles in the 24° row (--pitch-row: 1, --column: 2 or 3).
atlas('table-tiles.png', straight.map(p => p && shade(p)), 5, 200, 4, [7, 8]);
atlas('desktop-tiles.png', desktop.map(shadeDesktop), views.length, 150, 3);

// Same three orientations for the angled racks and the player's 38° rack.
const laid = angled.slice(1).map(([w, d, , pose]) => sideView(w, d, pose, sideWall * THICK, sideLift));
const own = angled.slice(1).map(([w, d, h, pose]) => shade([w, d, h, pose, 0, Math.tan(38 * Math.PI / 180)]));
const sideBack = sideView(1, THICK, 'standing', sideWall * 1.34, 1.34 * sideLift / THICK);
const farBack = fit(1, THICK, 'back', 0, 1.34 * farLift / THICK * 1.2, 32, 180);
// The standing row already has a 1px joint. Trim one texel of bevel per
// side so resampling it cannot add a second dark line.
const backs = [sideBack, (u, v) => farBack(.5 + (u - .5) * .99, v)];
atlas('desktop-melds.png', [...laid, ...own, ...backs], 3, 200, 4);

const handRim = 1.345 / Math.tan(20 * Math.PI / 180);
atlas('desktop-hand.png', [fit(1, THICK, 'hand', 0, handRim, 68, 0)], 1, 320);
const miniatures = [
  [1, 1.34, 'indicator'],
  [1.34, 1, 'indicator'],
  [1, 1.34, 'down'],
  [1.34, 1, 'down'],
];
atlas('reading-tiles.png', miniatures.map(([w, d, kind]) =>
  fit(w, d, kind, 0, 0.14, 10.5),
), 4, 150, 3);

// The top is painted in front of *all* the walls. Project each wall back
// onto the CSS plane of the faces, including the inward lean at the ends
// of the row. Column zero is the shared cap, columns 1–7 the full solids
// whose silhouettes also cast the winning glow. See projectWinningRow.
const winDepth = 16 / 21;
const winRim = winDepth * Math.tan(20 * Math.PI / 180);
const winViews = ['win', 'sideways', 'down'].flatMap(kind =>
  Array.from({ length: 8 }, (_, i) => {
    const cap = i === 0;
    const side = kind === 'sideways';
    const w = side ? 1.34 : 1, d = side ? 1 : 1.34;
    const qx = cap ? 0 : .075 * (i - 1) / winDepth;
    const qy = winRim / winDepth;
    const sample = createBlank({
      kind: side ? 'win' : kind, A: 1.34, T: winDepth, angle: side ? 90 : 0,
      pitch: 20, qx, qy, offset: 1 - i,
    });
    return (u, v) => {
      const x = w * (u - .5) * (cap ? 1 : 1.92);
      const y = v * (d + winRim) - d / 2;
      // A rectangular patch would project a sharp spur beyond the
      // rounded shoulder of the first and last tiles. Keep only the
      // planar part here. The view-specific body supplies the roll.
      if (cap) {
        const r = shape.corner - shape.side;
        const dx = Math.abs(x) - w / 2 + (side ? shape.end : shape.side) + r;
        const dy = Math.abs(y) - d / 2 + (side ? shape.side : shape.end) + r;
        if (Math.hypot(Math.max(0, dx), Math.max(0, dy)) > r) return;
      }
      // The sprite is mirrored in CSS. The projected foot moves toward
      // the viewer in the positive X direction of the unmirrored sheet.
      return sample(x - qx * winDepth / 2, y - winRim / 2, -qx, -qy);
    };
  }),
);
atlas('winning-tiles.png', winViews, 8, 250, 5);
