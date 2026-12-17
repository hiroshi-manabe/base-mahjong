// Run with node scripts/render-tiles.mjs when the projection or tile
// dimensions change. The game only needs the pre-rendered bodies.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { farLift, riverLift, scale, sideLift } from '../src/desktop-layout.js';

// Dimensions in tile widths, material orientation and projection of a unit
// of height onto the table. Angled hands use the rack's local coordinates.
const angled = [
  [1, .72, 1.32, 'standing'], [1, 1.34, .72, 'up'],
  [1.34, 1, .72, 'up'], [1, 1.34, .72, 'down'],
].map(pose => [...pose, .445, .30]);

// Straight views face the camera. Each row uses the pitch from board.css.
// Columns are standing back, end-on back, exposed, called, and face down.
const straight = [
  [1, 1.34, .72, 'up', 0, .19 / .72],         // player's hand
  [1, 1.34, .72, 'ivory', 0, .075 / .72],     // upright discard
  [1.34, 1, .72, 'ivory', 0, .075 / .72],     // landscape discard
  [1, 1.34, .72, 'ivory', 0, .14 / .72],      // dora indicator
  null,
  ...[24, 28, 38, 45].flatMap(degrees => [
    [1, .72, 1.32, 'standing'], [.72, 1, 1.32, 'end'],
    [1, 1.34, .72, 'up'], [1.34, 1, .72, 'up'], [1, 1.34, .72, 'down'],
  ].map(pose => [...pose, 0, Math.tan(degrees * Math.PI / 180)])),
];
// The winning row holds one pose throughout the call and yaku reading.
// Keep the face, corner radius and amber backing at their table dimensions.
const winning = [
  [1, 1.34, .85, 'up'], [1.34, 1, .85, 'up'], [1, 1.34, .85, 'down'],
].map(pose => [...pose, 0, Math.tan(20 * Math.PI / 180)]);
const radius = .095;
const ivory = [252, 249, 236];
// Shared by standing, face down and exposed backs, including win views.
// Match --tile-bamboo in tiles.css for the intermediate turning frames.
const amber = [196, 138, 66];

// Each point on the rounded surface is one radius from an inner box.
const offset = (p, length) => p - Math.max(radius, Math.min(p, length - radius));

function shade([width, depth, height, pose, dx, dy], u, v) {
  // Invert (x - dx*z, y + dy*z). Straight views put the visible rim
  // below the ink. Trim the empty rows outside the rounded silhouette.
  const trim = dx ? 0 : radius * (1 + dy - Math.hypot(1, dy));
  const sx = u * (width + dx * height) - dx * height;
  const sy = trim + (dx ? v : 1 - v) * (depth + dy * height - 2 * trim);
  const rayLength = Math.hypot(dx, dy, 1);
  let z = height;
  for (let step = 0; step < 48 && z >= 0; step++) {
    const x = sx + dx * z;
    const y = sy - dy * z;
    let nx = offset(x, width), ny = offset(y, depth), nz = offset(z, height);
    const d = Math.hypot(nx, ny, nz);
    if (d > radius + .0001) {
      // Advance by the distance to the surface along the slanted ray.
      z -= (d - radius) / rayLength;
      continue;
    }
    nx /= d;
    ny /= d;
    nz /= d;

    // The material boundary crosses the rounded ends. Light varies smoothly
    // with the surface normal even where three sides of the tile meet.
    const backingDistance = { standing: y, end: x, up: z, down: height - z, ivory: Infinity }[pose];
    const color = backingDistance < .215 ? amber : ivory;
    const back = color === amber;
    const light = dx ? .815 + .18 * nz - .055 * ny - .015 * nx
      : back ? .87 + .13 * nz - .074 * ny
      : .83 + .17 * nz + .04 * ny - .046 * nx;
    const glint = dx ? .25 * Math.max(0, .093 * nx - .308 * ny + .947 * nz) ** 22
      : .38 * Math.max(0, -.18 * nx - .29 * ny + .94 * nz) ** 18;
    const base = dx ? .76 : back ? .84 : .81;
    const falloff = dx ? .95 - y / depth - x / width : y / depth - .65;
    const ambient = base + (1 - base) * z / height - .10 * Math.exp(-z * 15) + .012 * falloff;
    return color.map((c, channel) => {
      const warmth = dx || back ? 0 : (1 - nz) * channel * 6;
      const lit = (c - warmth) * light * ambient;
      return Math.round(lit + (255 - lit) * glint * (back ? .35 : 1));
    });
  }
}

// Tangent views for the desktop camera. In screen coordinates the front
// wall goes down and towards the table centre. At the far rack the face
// itself also opens towards the viewer. The river already has this shear
// in its CSS projection, so bake only the displacement due to height.
const views = Array.from({ length: 7 }, (_, i) => .04 * i);
const desktop = [
  [1, 1.34, .72, 'river'], [1.34, 1, .72, 'river'],
  [1, 1.34, .72, 'up'], [1.34, 1, .72, 'up'],
  [1, 1.34, .72, 'down'],
].flatMap(pose => views.map(dx => [...pose, dx]));

// Profile of a laid tile in the local tangent plane. A single exposed
// shoulder runs into a shaded ivory wall and then the bamboo backing.
// No felt or cast shadow belongs in the sprite.
const clamp = x => Math.min(1, Math.max(0, x));
const bell = x => Math.exp(-x * x);

// On the river the face and body are composited separately. Keep the
// full aligned silhouette to avoid showing felt under a shared bevel.
function shadeRiver(w, d, rim, shift, x, y) {
  if (x < 0 || x > w + shift) return;
  const front = y - d;
  const foot = rim - front;
  // Follow the ray to the first visible surface. At the right of the
  // face it can meet the flank before reaching the front wall.
  const drop = Math.max(0, front, x > w ? rim * (x - w) / shift : 0);
  if (drop > y) return;
  const edge = Math.min(x - shift * Math.max(0, front) / rim,
    w + shift * Math.min(1, y / rim) - x);
  const corner = 1 - clamp(Math.min(y, foot) / radius);
  if (edge < radius * (1 - Math.sqrt(1 - corner * corner))) return;

  const across = Math.min(x, w - x);
  const bevel = clamp((across + .009) / (.041 + .018 * bell(front / .06)));
  const top = (.5 - .5 * Math.tanh(front / .038)) * (1 - (1 - bevel) ** 1.14);
  const shine = 41 * bell((front + .054) / .031) + 13 * bell((y - .034) / .016);
  const gloss = shine * clamp((edge - .015) / .095) * clamp(across / .06);
  // Use the same bamboo as the standing backs. Only its illumination
  // changes at the lower edge and the rounded corners.
  const back = clamp(.5 + (drop / rim - .70 + .09 * bell(edge / .043)) * 65);
  const shade = 1 - .11 * bell(edge / .024);
  const light = .86 - .11 * bell(foot / .048);
  return amber.map((c, i) => {
    const side = i === 2 ? 130 : 138;
    const face = [224, 225, 211][i];
    return Math.round(shade * ((1 - back) * Math.min(255, side + (face - side) * top + gloss)
      + back * c * light));
  });
}

// Project a rounded solid into the local plane. At the shoulder of a
// sideways call the surface turns towards both the front and the side.
// The specular band must follow that normal, not the entire screen row.
function shadeRack(w, d, h, rim, shift, sx, sy, down) {
  if (sx < 0 || sx > w + shift) return;
  let t = 0;
  for (let n = 0; n < 24 && t <= 1; n++) {
    const x = sx - t * shift, y = sy - t * rim, z = h * (1 - t);
    let nx = offset(x, w), ny = offset(y, d), nz = offset(z, h);
    const distance = Math.hypot(nx, ny, nz);
    nx /= distance;
    ny /= distance;
    nz /= distance;
    if (distance > radius + 1e-6) {
      // Intersect the supporting plane so grazing rays reach the flank.
      const approach = nx * shift + ny * rim + nz * h;
      if (approach <= 0) return;
      t += (distance - radius) / approach;
      continue;
    }
    const bamboo = (down ? h - z : z) < .215;
    const top = clamp(nz);
    const across = Math.min(x, w - x);
    const side = 1 - .12 * Math.abs(nx) - .24 * Math.max(0, -nz);
    const shade = side * (1 - .08 * bell(across / .047) - .07 * t ** 3);
    const shine = 51 * clamp(.44 * ny + .898 * nz) ** 32
      + 22 * clamp(-.49 * ny + .872 * nz) ** 36
      + 14 * clamp(.54 * Math.abs(nx) + .842 * nz) ** 32;
    return amber.map((c, i) => {
      const wall = i === 2 ? 130 : 138;
      const face = [224, 225, 211][i];
      const light = bamboo ? c * (.90 + .10 * top) + .18 * shine
        : wall + (face - wall) * top ** 1.45 + shine;
      return Math.round(shade * Math.min(255, light));
    });
  }
}

function shadeDesktop([w, d, h, pose, shift], u, v) {
  if (pose === 'river') {
    const rim = riverLift / scale;
    return shadeRiver(w, d, rim, shift, u * (w + shift), v * (d + rim));
  }
  const rim = farLift;
  const sy = v * (d + rim);
  // The back of a far face and its foot both lean inwards relative to the front shoulder.
  // Keep a constant sampling grid across the far rack. Its tiles can
  // have different slopes but the centre spacing must not vary by a
  // pixel when a browser rounds their individual background sizes.
  const sx = w * (2 * u - .5) + shift * .5;
  return shadeRack(w, d, h, rim, shift * (1 - rim / d), sx - shift * (1 - sy / d), sy, pose === 'down');
}

// The side racks run along local X. Rotate their samples into the same
// screen-facing profile before mirroring the right rack in CSS.
function shadeMeld([w, d, h, pose, dx, dy], u, v) {
  if (dx) return shadeRack(d, w, h, sideLift, dy * h,
    (1 - v) * (d + dy * h), u * (w + sideLift), pose === 'down');
  return shadeRack(w, d, h, dy * h, 0, u * w, v * (d + dy * h), pose === 'down');
}

function render(pixels, start, stride, pose, size, sample) {
  const samples = 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let j = 0; j < samples; j++) {
        for (let i = 0; i < samples; i++) {
          const u = (x + (i + .5) / samples) / size;
          const v = (y + (j + .5) / samples) / size;
          const color = sample(pose, u, v);
          if (!color) continue;
          for (let c = 0; c < 3; c++) sum[c] += color[c];
          hits++;
        }
      }
      if (!hits) continue;
      const alpha = Math.round(255 * hits / samples ** 2);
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

function atlas(file, poses, columns, size, gutter = 0, sample = shade) {
  const cell = size + 2 * gutter;
  const width = cell * columns;
  const height = cell * Math.ceil(poses.length / columns);
  // Each RGBA scanline starts with a zero PNG filter byte.
  const stride = 1 + width * 4;
  const pixels = Buffer.alloc(height * stride);
  poses.forEach((pose, index) => {
    const start = 1 + gutter * (stride + 4) + cell * (Math.floor(index / columns) * stride + index % columns * 4);
    if (pose) render(pixels, start, stride, pose, size, sample);
  });
  const header = Buffer.concat([uint32(width), uint32(height), Buffer.from([8, 6, 0, 0, 0])]);
  writeFileSync(new URL('../src/art/' + file, import.meta.url), Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels, { level: 9 })),
    chunk('IEND'),
  ]));
}

atlas('side-tiles.png', angled, 2, 224);
// Leave a 2% transparent margin so resizing cannot blend adjacent poses.
atlas('table-tiles.png', straight, 5, 200, 4);
atlas('winning-tiles.png', winning, 3, 200, 4);
atlas('desktop-tiles.png', desktop, views.length, 150, 3, shadeDesktop);

// Same three orientations for the angled racks and the player's 38° rack.
const laid = angled.slice(1);
const own = laid.map(([w, d, h, pose]) => [w, d, h, pose, 0, Math.tan(38 * Math.PI / 180)]);
atlas('desktop-melds.png', [...laid, ...own], 3, 200, 4, shadeMeld);

// The near player sees the top of a standing tile and its engraved front.
// The rounded shoulder is 16.5% down the image, at the top of the ink box.
function shadeStandingHand([height], u, v) {
  const edge = Math.min(u, 1 - u);
  const end = Math.min(v, 1 - v) * height;
  const corner = .077;
  if (Math.hypot(Math.max(0, corner - edge), Math.max(0, corner - end)) > corner) return;
  const shoulder = (v - .165) * height;
  const crown = .5 - .5 * Math.tanh(shoulder / .026);
  const reflection = 22 * bell((shoulder + .01) / .02);
  const shade = 1 - .23 * bell(edge / .042) - .08 * bell(end / .05);
  const bamboo = clamp(.5 + (.039 - v) * 150);
  return amber.map((color, i) => {
    const face = [210, 209, 201][i] - 6 * v - 2 * (u - .5);
    const top = [243, 242, 231][i];
    const ivory = Math.min(255, face + (top - face) * crown + reflection);
    return Math.round(shade * (ivory + (color - ivory) * bamboo));
  });
}

atlas('desktop-hand.png', [[1.53]], 1, 256, 0, shadeStandingHand);
