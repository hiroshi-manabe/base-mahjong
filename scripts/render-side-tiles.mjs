// Run with node scripts/render-side-tiles.mjs when the projection or tile
// dimensions change. The game only needs the small, pre-rendered PNG.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

// Each row is [width along the rack, depth towards the owner, height, side
// with the amber backing]. Units are tile widths. See --pose in board.css.
const poses = [
  [1, .72, 1.32, 'standing'], [1, 1.34, .72, 'up'],
  [1.34, 1, .72, 'up'], [1, 1.34, .72, 'down'],
];
const radius = .095;
const ivory = [252, 249, 236];
const amber = [239, 171, 76];

// Each point on the rounded surface is one radius from an inner box.
const offset = (p, length) => p - Math.max(radius, Math.min(p, length - radius));

function shade([width, depth, height, pose], u, v) {
  // Invert the projection (x - .54z, y + .30z) in local rack coordinates.
  const sx = u * (width + .54 * height) - .54 * height;
  const sy = v * (depth + .30 * height);
  let z = height;
  for (let step = 0; step < 48 && z >= 0; step++) {
    const x = sx + .54 * z;
    const y = sy - .30 * z;
    let nx = offset(x, width), ny = offset(y, depth), nz = offset(z, height);
    const d = Math.hypot(nx, ny, nz);
    if (d > radius + .0001) {
      // Advance by the distance to the surface along the slanted ray.
      z -= (d - radius) / Math.hypot(.54, .30, 1);
      continue;
    }
    nx /= d;
    ny /= d;
    nz /= d;

    // The material boundary crosses the rounded ends. Light varies smoothly
    // with the surface normal even where three sides of the tile meet.
    const backingDistance = pose === 'standing' ? y : pose === 'up' ? z : height - z;
    const color = backingDistance < .215 ? amber : ivory;
    const light = .815 + .18 * nz - .055 * ny - .015 * nx;
    const glint = .25 * Math.max(0, .093 * nx - .308 * ny + .947 * nz) ** 22;
    const ambient = .76 + .24 * z / height - .10 * Math.exp(-z * 15) + .012 * (.95 - y / depth - x / width);
    return color.map(c => {
      const lit = c * light * ambient;
      return Math.round(lit + (255 - lit) * glint);
    });
  }
}

const size = 224;
const side = size * 2;
const samples = 2;
// Each RGBA scanline starts with a zero PNG filter byte.
const stride = 1 + side * 4;
const pixels = Buffer.alloc(side * stride);
for (let y = 0; y < side; y++) {
  for (let x = 0; x < side; x++) {
    const pose = poses[Math.floor(x / size) + 2 * Math.floor(y / size)];
    const sum = [0, 0, 0];
    let hits = 0;
    for (let j = 0; j < samples; j++) {
      for (let i = 0; i < samples; i++) {
        const u = (x % size + (i + .5) / samples) / size;
        const v = (y % size + (j + .5) / samples) / size;
        const color = shade(pose, u, v);
        if (!color) continue;
        for (let c = 0; c < 3; c++) sum[c] += color[c];
        hits++;
      }
    }
    if (!hits) continue;
    const alpha = Math.round(255 * hits / samples ** 2);
    pixels.set([...sum.map(c => Math.round(c / hits)), alpha], 1 + y * stride + x * 4);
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

const header = Buffer.concat([uint32(side), uint32(side), Buffer.from([8, 6, 0, 0, 0])]);
writeFileSync(new URL('../src/art/side-tiles.png', import.meta.url), Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(pixels, { level: 9 })),
  chunk('IEND'),
]));
