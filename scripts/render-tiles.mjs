// Run with node scripts/render-tiles.mjs when the projection or tile
// dimensions change. The game only needs the pre-rendered bodies.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { farLift, riverLift, scale, sideLift, sideWall, thickness as THICK } from '../src/desktop-layout.js';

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

// The body has two separate radii. The first rounds the four corners
// of its footprint. The smaller one rolls the flat face into the wall.
// These lengths use the short edge of the tile as the unit.
const R = 0.083,
  shoulder = 0.066,
  band = 0.216;
const { min, max, abs, sqrt, exp, round, pow } = Math;
const clamp = v => min(1, max(0, v));
const bell = x => exp(-x * x);
const ramp = (lo, hi, t) => {
  const a = clamp((t - lo) / (hi - lo));
  return a * a * (3 - 2 * a);
};
const views = Array.from({ length: 7 }, (_, i) => 0.04 * i);
const desktop = [
  [1, 1.34, 0.72, 'river'],
  [1.34, 1, 0.72, 'river'],
  [1, 1.34, 0.72, 'up'],
  [1.34, 1, 0.72, 'up'],
  [1, 1.34, 0.72, 'down'],
  [1, 1.34, 0.72, 'distant'],
  [1.34, 1, 0.72, 'distant'],
  [1, 1.34, 0.72, 'near'],
  [1.34, 1, 0.72, 'near'],
].flatMap(pose => views.map(dx => [...pose, dx]));
const offset = (v, h) => v - max(-h, min(h, v));
const liner = [224, 225, 212],
  lip = [139, 139, 131],
  bamboo = [0.545, 0.270, 0.070];

// Same linear pigment and polished finish as rack-study/light.h. Coordinates
// follow the tile, never its identity. A turned back reverses the long axis.
// Keep reflected light off the thin cut edge visible beneath the ivory.
function bambooFinish(u, v, facing, light, specular, reflection) {
  const wash = bell((v + 0.54 - 0.12 * u) / 0.54);
  const joint = bell((1 - abs(u)) / 0.09);
  const value = light * (1 - facing * (0.06 * v + 0.12 * joint));
  const glaze = facing * (0.031 * wash + 0.12 * reflection * bell((facing - 0.89) / 0.09));
  const glint = bell((facing - 0.915) / 0.068) * reflection * ramp(1, 0.72, abs(u));
  const sweep = bell((v + 0.64 - 0.05 * u) / 0.26) * facing ** 4;
  const side = bell((u + 0.91) / 0.052) * bell((v + 0.53) / 0.55) * facing ** 3;
  const extra = 0.65 * glint + 0.047 * sweep + 0.068 * side;
  return bamboo.map((c, i) =>
    round(255 * pow(clamp(c * value * (1 - 0.096 * facing) + [1, 0.925, 0.79][i] * (glaze + specular) + extra), 1 / 2.2)),
  );
}

// Sample the same fixed overhead strip light as the reference. A wall
// beyond the rounded shoulder gets diffuse fill only. Keep the material
// in linear light until the last step, including the thin bamboo layer.
function laidFinish(x, y, W, D, nx, ny, nz, t, back, view, fill) {
  const { vx, vy, vz } = view;
  const rise = 1 - t,
    z = clamp(nz),
    edge = abs(nx),
    front = clamp(ny);
  const bottom = ramp(0, 0.16, rise);
  const corner = pow(abs((x * y) / (W * D)), 8);
  const flat = (1.016 - 0.007 * (x / W) ** 2 - 0.003 * (y / D) ** 2) * (1 - 0.13 * corner * (1 - z));
  const ambient = 0.253 + 0.042 * front - 0.003 * edge;
  const diffuse = (ambient + 0.575 * pow(z, 1.85)) * (0.93 + 0.07 * bottom) * (1 + 0.013 * front * (1 - z));
  const backing = (0.695 + 0.076 * rise + 0.09 * z) * (1 - 0.112 * (1 - bottom));
  const bevel =
    Math.sign(y) * (0.695 * abs(ny) + 0.086 * bell((((D - abs(y)) * 0.083) / shoulder - 0.079) / 0.031));
  const len = sqrt(nx * nx + bevel * bevel + z * z) || 1;
  const by = bevel / len;
  const twice = (2 * (nx * vx + bevel * vy + z * vz)) / (len * len);
  const rx = nx * twice - vx,
    ry = bevel * twice - vy,
    rz = z * twice - vz;
  const strip =
    bell((ry - 0.082) / 0.444) * bell(rx / 0.97) * ramp(0.4, 0.84, rz) * ramp(0, 0.185, by) * ramp(0.48, 0.86, z);
  const rear = bell((by + 0.315) / 0.23) * bell(nx / 0.32) * ramp(0.62, 0.84, z) * ramp(0, 0.24, -by);
  const rim = bell((edge - 0.53) / 0.24) * bell(ny / 0.34) * ramp(0.56, 0.84, z);
  const reflection = 0.331 * strip + 0.168 * rear + 0.066 * rim;
  if (back) return bambooFinish(x / W, -y / D, z, backing * flat, reflection * 0.42, front);
  return [0.9, 0.908, 0.789].map(c =>
    min(255, round(255 * pow(clamp(c * diffuse * flat + reflection), 1 / 2.2) + fill * (1 - z))),
  );
}
function sight(x, y) {
  return { vx: x, vy: y, vz: sqrt(1 - x * x - y * y) };
}

// This is an offline sampler. The runtime only paints an RGBA body,
// a separate engraving and the shadow of the assembled group.
function profile(w, d, kind, height, dx, dy, sx, sy, fill = 0, view = null) {
  const rack = kind === 'far' || kind === 'own' || kind === 'end';
  const held = kind === 'own',
    standing = rack && kind !== 'end';
  const W = w / 2,
    D = d / 2,
    H = height / 2;
  const x0 = sx - W,
    y0 = sy - D;
  let t = 0;
  // Follow the local viewing direction from the face to the first
  // rounded contour. The crown on an upright tile is its short side.
  for (let i = 0; i < 18 && t <= 1.00001; i++) {
    const x = x0 - t * dx,
      y = y0 - t * dy,
      z = H - t * height;
    let a = offset(x, W - R),
      b = offset(y, D - R),
      c = offset(z, H - shoulder);
    const f = max(0, 1 - (R - shoulder) / max(1e-12, sqrt(a * a + b * b)));
    a *= f;
    b *= f;
    const dist = sqrt(a * a + b * b + c * c);
    if (dist > shoulder + 0.000001) {
      const toward = a * dx + b * dy + c * height;
      if (toward <= 0) return;
      t += (dist * (dist - shoulder)) / toward;
      continue;
    }
    const nx = a / dist,
      ny = b / dist,
      nz = c / dist;
    const top = clamp(nz),
      front = clamp(ny),
      side = abs(nx);
    const reverse = kind === 'down';
    const back =
      kind === 'end'
        ? x + W < band
        : standing
          ? D - (held ? -y : y) < band
          : (reverse ? t : 1 - t) * height < band;
    if (view) return laidFinish(x, y, W, D, nx, ny, nz, t, back, view, fill);
    const foot = ramp(0.15, 0, 1 - t);
    const vertical = pow(top, kind === 'river' ? 1.53 : 1.72);
    const faceShade = 1 - 0.004 * (x / W) ** 2 - 0.004 * (y / D) ** 2;
    const edgeTone = 1 - 0.067 * pow(abs((x / W) * (y / D)), 8) * (1 - top);
    // An extended strip above the face leaves a narrow reflection
    // which attenuates at the corners and does not continue on the wall.
    const gap = D - abs(y);
    const gloss = bell((gap - 0.059) / 0.023) * ramp(0.3, 0.9, top) * ramp(0.92, 0.18, side);
    const light = kind === 'far' || kind === 'own' || kind === 'end' ? 0 : 1;
    const highlight = (y > 0 ? 34 : 11) * gloss + 10 * bell((side - 0.51) / 0.23) * top * bell(ny / 0.39);
    const ambient = (1 - (kind === 'river' ? 0.042 : 0.065) * side) * edgeTone * faceShade;
    const sideFade = 1 - 0.13 * foot - 0.1 * max(0, -nz);
    const blend = vertical;
    const brightness = rack ? 1.075 : 1;
    let rgb;
    if (back) {
      const end = kind === 'end';
      const facing = reverse ? top : end ? clamp(-nx) : held ? 0 : front;
      const u = end ? y / D : x / W;
      const v = reverse ? -y / D : 2 * t - 1;
      const light = rack ? 0.94 - 0.32 * t : 0.77 - 0.075 * t;
      const falloff = (1 - 0.11 * foot - 0.06 * side) * edgeTone;
      const strip = reverse ? 0.003 * highlight : 0.064 * bell((ny - 0.48) / 0.29) * top;
      const finish = bambooFinish(u, v, facing, (light + 0.09 * top) * falloff, strip, reverse ? front : top);
      // Keep the standing rack's contact bevel symmetric. At 1× Linux
      // WebKit blends the two sides of a joint with different weights.
      // Fade in the reflection only beyond the shared rounded edge.
      const joint = W - abs(x);
      if (kind !== 'far' || joint >= R) return finish;
      const shade = (1 - 0.19 * t) * (1 - 0.07 * side - 0.09 * foot - 0.165 * bell(joint / 0.061)) * edgeTone;
      const sheen = 9 * bell((ny - 0.395) / 0.24) * top + 0.18 * highlight;
      const polish = ramp(shoulder, R, joint);
      // Retain the previous bevel's peak red level with the new pigment.
      return finish.map((c, i) => {
        const bevel = 196 * pow(bamboo[i] / bamboo[0], 1 / 2.2) * shade + sheen;
        return round(c * polish + bevel * (1 - polish));
      });
    } else if (held) {
      const transition = ramp(0.3, 0.92, front);
      const gleam = 10 * bell((ny - 0.53) / 0.28) + 6 * bell((gap - 0.033) / 0.033);
      const end = 1 - 0.41 * bell((W - abs(x)) / 0.043) - 0.05 * foot;
      rgb = [241, 241, 227].map(
        (c, i) => (([209, 209, 197][i] - 3 * t) * transition + c * (1 - transition) + gleam) * end * faceShade,
      );
    } else {
      rgb = liner.map((c, i) => {
        const shade = (lip[i] + fill) * sideFade * (1 - 0.018 * side);
        const l = shade + (c * brightness - shade) * blend;
        return l * ambient + highlight * (0.35 + 0.65 * light);
      });
    }
    return rgb.map(c => round(min(255, c)));
  }
}

// Fit the same solid to each pre-reserved tile box. Preserve the game
// plane and touch area when a smaller viewport needs a steeper view.
function fit(w, d, kind, shift, rim, u, v, fill = 0, view = null) {
  const depth = kind === 'end' ? THICK : w;
  const h = kind === 'end' || kind === 'far' || kind === 'own' ? 1.345 : THICK;
  const length = kind === 'far' || kind === 'own' ? THICK : d;
  const trim = shoulder * (1 + rim / h - sqrt(1 + (rim / h) ** 2));
  return profile(
    depth,
    length,
    kind,
    h,
    shift,
    rim,
    u * (depth + abs(shift)) + min(0, shift),
    trim + v * (length + rim - 2 * trim),
    fill,
    view,
  );
}
function shade([w, d, h, pose, dx, dy], u, v) {
  if (dx) {
    const end = pose === 'standing';
    return fit(d, w, end ? 'end' : pose, (end ? -1 : 1) * dy * h, dx * h, end ? v : 1 - v, u, end ? 0 : 36);
  }
  // Keep the transition into short, almost edge-on strips legible after downsampling.
  if (h === 0.72 && dy > 0.44 && dy < 0.45 && (pose === 'up' || pose === 'down'))
    return fit(w, d, pose, 0, dy * h, u, v, 14, sight(0, 0.405));
  const fill = h === 0.72 && dy > 0.4 && (pose === 'up' || pose === 'down') ? 23 : 0;
  return fit(w, d, pose === 'standing' ? 'far' : pose, 0, dy * h, u, v, fill);
}
function shadeDesktop([w, d, h, pose, shift], u, v) {
  if (pose === 'distant') return fit(w, d, 'river', shift, (riverLift / scale) * 1.114, u, v);
  if (pose === 'near') return fit(w, d, 'river', shift, (riverLift / scale) * 0.944, u, v);
  if (pose === 'river') return fit(w, d, 'river', shift, riverLift / scale, u, v);
  // The far rack turns away from the viewer. Tilt the face and the
  // wall separately. The foot always converges towards the centre.
  // The rack bounds already include the rolled shoulders. Fit the
  // rounded contour inside them, using the short edge in screen space.
  const rim = farLift * 1.2;
  const trim = shoulder * (1 + rim / THICK - sqrt(1 + (rim / THICK) ** 2));
  const sy = trim + v * (d + rim - 2 * trim);
  const sx = w * (2 * u - 0.5) + shift * 0.5;
  return profile(
    w,
    d,
    pose,
    THICK,
    shift * (0.62 + rim / d),
    rim,
    sx - shift * (1 - sy / d),
    sy,
    0,
    sight(shift, 0.56),
  );
}
function shadeMeld([w, d, h, pose, dx, dy], u, v) {
  if (pose === 'side-back') return fit(d, w, 'end', -sideWall * h, dx * h, v, u);
  // The standing row already has a 1px joint. Trim one texel of
  // bevel per side so resampling it cannot add a second dark line.
  if (pose === 'far-back') return fit(w, d, 'far', 0, dy * h, .5 + (u - .5) * .99, v);
  if (dx) return fit(d, w, pose, sideWall * THICK, sideLift, 1 - v, u, 0, sight(0.22, 0.44));
  return fit(w, d, pose, 0, dy * h, u, v);
}
function render(pixels, start, stride, pose, size, sample) {
  const samples = 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let j = 0; j < samples; j++) {
        for (let i = 0; i < samples; i++) {
          const u = (x + (i + 0.5) / samples) / size;
          const v = (y + (j + 0.5) / samples) / size;
          const color = sample(pose, u, v);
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

function atlas(file, poses, columns, size, gutter = 0, sample = shade, paddedCells = []) {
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
    render(pixels, start, stride, pose, size, sample);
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

atlas('side-tiles.png', angled, 2, 224);
// Parallel rivers, opponent melds and revealed hands share the two face-up
// tiles in the 24° row (--pitch-row: 1, --column: 2 or 3).
atlas('table-tiles.png', straight, 5, 200, 4, shade, [7, 8]);
atlas('desktop-tiles.png', desktop, views.length, 150, 3, shadeDesktop);

// Same three orientations for the angled racks and the player's 38° rack.
const laid = angled.slice(1);
const own = laid.map(([w, d, h, pose]) => [w, d, h, pose, 0, Math.tan((38 * Math.PI) / 180)]);
// Standing hands use the same camera and physical dimensions as the
// exposed tiles. The last row keeps mobile artwork independent.
const backs = [
  [1, THICK, 1.34, 'side-back', sideLift / THICK, 0],
  [1, THICK, 1.34, 'far-back', 0, farLift / THICK * 1.2],
];
atlas('desktop-melds.png', [...laid, ...own, ...backs], 3, 200, 4, shadeMeld);

atlas('desktop-hand.png', [[1]], 1, 320, 0, (_, u, v) =>
  fit(1, THICK, 'own', 0, 1.345 / Math.tan((20 * Math.PI) / 180), u, v),
);
const miniatures = [
  [1, 1.34, 'up'],
  [1.34, 1, 'up'],
  [1, 1.34, 'down'],
  [1.34, 1, 'down'],
];
atlas('reading-tiles.png', miniatures, 4, 150, 3, ([w, d, kind], u, v) => fit(w, d, kind, 0, 0.14, u, v));

// The tilted winning hand shares a single face with seven wall directions.
// The complete lower silhouette also supplies the mask for the gold glow.
const winRim = 0.85 * Math.tan((20 * Math.PI) / 180);
const poses = [
  [1, 1.34, 'up'],
  [1.34, 1, 'up'],
  [1, 1.34, 'down'],
];
const winViews = poses.flatMap(pose => Array.from({ length: 8 }, (_, i) => [...pose, i - 1]));
atlas('winning-tiles.png', winViews, 8, 250, 5, ([w, d, kind, view], u, v) => {
  // Column zero carries the opaque top. Dye the recess between adjacent
  // pieces with the contour of the actual solid on the lower layer.
  const cap = view < 0;
  const x = w * (cap ? u : 1.4 * u - 0.2);
  const y = v * (d + winRim);
  if (cap && (y > d - 0.016 || x < 0.018 || x > w - 0.018)) return;
  const vx = cap ? 0 : view * 0.014;
  const vy = 0.365;
  const light = { vx, vy, vz: Math.sqrt(1 - vx * vx - vy * vy) };
  return profile(w, d, kind, THICK, cap ? 0 : view * 0.019, winRim, x, y, -3, light);
});
