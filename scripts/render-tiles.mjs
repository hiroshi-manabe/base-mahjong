// Run with node scripts/render-tiles.mjs when the projection or tile
// dimensions change. The game only needs the pre-rendered bodies.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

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
const amber = [239, 171, 76];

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
      return Math.round(lit + (255 - lit) * glint);
    });
  }
}

function render(pixels, start, stride, pose, size) {
  const samples = 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let j = 0; j < samples; j++) {
        for (let i = 0; i < samples; i++) {
          const u = (x + (i + .5) / samples) / size;
          const v = (y + (j + .5) / samples) / size;
          const color = shade(pose, u, v);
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

function atlas(file, poses, columns, size, gutter = 0) {
  const cell = size + 2 * gutter;
  const width = cell * columns;
  const height = cell * Math.ceil(poses.length / columns);
  // Each RGBA scanline starts with a zero PNG filter byte.
  const stride = 1 + width * 4;
  const pixels = Buffer.alloc(height * stride);
  poses.forEach((pose, index) => {
    const start = 1 + gutter * (stride + 4) + cell * (Math.floor(index / columns) * stride + index % columns * 4);
    if (pose) render(pixels, start, stride, pose, size);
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
