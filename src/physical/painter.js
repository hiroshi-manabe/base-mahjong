import { bandFraction, createResin } from './resin.js';
import { tiltedSprite } from './tilt.js';

// Rounded tile in table space. Lengths use backing pixels and a unit is
// the short edge. Camera pitch and tile yaw are in degrees. The viewer is
// on the positive y side. Heights are measured from the felt.
const radians = Math.PI / 180;
const square = x => x * x;
const saturate = x => Math.min(1, Math.max(0, x));
function smooth(a, b, value) {
  const t = saturate((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Bilinear sampling in tile space. Blend the image over the unlit base
// colour, fading it out on the roll before the flat sides begin. Keep
// reflections separate, even where the artwork is completely opaque.
function textureColor({ width, height, data }, base, u, v, facing, out) {
  const x = saturate(u) * (width - 1), y = saturate(v) * (height - 1);
  const a = Math.floor(x), b = Math.floor(y);
  const p = 4 * (a + width * b);
  const q = a + 1 < width ? p + 4 : p;
  const row = b + 1 < height ? 4 * width : 0;
  const dx = x - a, dy = y - b;
  const k = smooth(0, .65, facing) / 255;
  const w0 = (1 - dx) * (1 - dy) * data[p + 3] * k;
  const w1 = dx * (1 - dy) * data[q + 3] * k;
  const w2 = (1 - dx) * dy * data[p + row + 3] * k;
  const w3 = dx * dy * data[q + row + 3] * k;
  const rest = 1 - w0 - w1 - w2 - w3;
  for (let i = 0; i < 3; i++)
    out[i] = base[i] * rest + w0 * data[p + i] + w1 * data[q + i]
      + w2 * data[p + row + i] + w3 * data[q + row + i];
  return out;
}

const corner = .112;
const backDrop = .09;
const arcSteps = 28;
const points = (arcSteps + 1) * 4;
// Scale the cast shadows with a tile's short edge.
export const referenceUnit = 36.1786;

// In each section the boundary is a rounded rectangle. The outer corners
// join quarter ellipses with different roll radii at the sides and ends.
// Reserve more sections near the face where the visible highlights turn.
function sections({ A, T, side, end, sideDrop, endDrop, band }) {
  const roll = Math.max(sideDrop, endDrop);
  const depths = new Set([0, sideDrop, endDrop, T - band, T - backDrop, T]);
  for (let i = 1; i < 44; i++) depths.add(roll + (T - backDrop - roll) * i / 44);
  for (let i = 1; i < 24; i++) depths.add(roll * square(Math.sin(i * Math.PI / 48)));
  for (let i = 1; i < 12; i++) depths.add(T - backDrop * square(Math.sin(i * Math.PI / 24)));
  return Array.from(depths).sort((a, b) => a - b).map(d => {
    const back = d > T - backDrop;
    const t = back ? T - d : d;
    const u = Math.min(1, t / (back ? backDrop : sideDrop));
    const v = Math.min(1, t / (back ? backDrop : endDrop));
    const insetX = (back ? .075 : side) * (1 - Math.sqrt(u * (2 - u)));
    const insetY = (back ? .075 : end) * (1 - Math.sqrt(v * (2 - v)));
    const radius = corner - insetX;
    const ox = .5 - corner, oy = A * .5 - insetY - radius;
    const path = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j <= arcSteps; j++) {
      const a = (i + j / arcSteps) * Math.PI / 2;
      path.push((i === 0 || i === 3 ? ox : -ox) + radius * Math.cos(a),
        (i < 2 ? oy : -oy) + radius * Math.sin(a));
    }
    return { d, radius, ox, oy, path };
  });
}

function distance(x, y, ring) {
  x = Math.max(0, Math.abs(x) - ring.ox);
  y = Math.max(0, Math.abs(y) - ring.oy);
  return Math.sqrt(x * x + y * y) - ring.radius;
}

// The plane crosses this ray between the two sections. Refine only
// samples near a corner where a linear interpolation cuts through it.
function crossing(u, v, a, b, previous, ring) {
  const first = distance(u + a * previous.d, v + b * previous.d, previous);
  const last = distance(u + a * ring.d, v + b * ring.d, ring);
  let d = previous.d + (ring.d - previous.d) * saturate(first / (first - last || 1));
  if (ring.d - previous.d > .03 && distance(u + a * d, v + b * d, ring) < -.0005) {
    let lo = previous.d, hi = d;
    for (let n = 0; n < 8; n++) {
      const m = (lo + hi) / 2;
      if (distance(u + a * m, v + b * m, ring) > 0) lo = m;
      else hi = m;
    }
    d = (lo + hi) / 2;
  }
  return d;
}

// The ink atlas has one 240 × 320 RGBA cell per visible face. The Japanese
// white dragon stays blank unless a game explicitly provides its artwork.
export function createPainter(model, marks, codes) {
  const { W, H, U, A, T, S = 3, camera, light = {}, material = {} } = model;
  const { cx, cy, pitch, f, zOrigin = 0, stretchY = 1 } = camera;
  const { sideRound: side = .06, endRound: end = .08 } = material;
  const gloss = material.faceGloss ?? material.gloss ?? 1;
  const backGloss = material.backGloss ?? material.gloss ?? 1;
  const { face: faceMap, back: backMap } = model.textures ?? {};
  const sample = new Uint8ClampedArray(3);
  const { brightness = 1 } = light;
  const c = Math.sin(pitch * radians), s = Math.cos(pitch * radians);
  const sideDrop = .066 * (side / .06), endDrop = .096 * (end / .08), band = T * bandFraction;
  const shape = { A, T, side, end, sideDrop, endDrop, band, corner, backRoll: .075, backDrop };
  let rings;
  const backing = rgb(material.back ?? '#cc8a39');
  const ivory = rgb(material.ivory ?? '#fffaf0');
  const lightGain = brightness ** (1 / 2.2);
  const finish = new Float64Array(3), turnedFinish = new Float64Array(3);
  const X = new Float64Array(points), Y = new Float64Array(points);
  let workspace = new Float64Array(0);

  // Bilinear lookup in premultiplied ink, entirely inside one cell.
  function engrave(rgba, i, idx, xx, yy, red, green, blue, gain, tint) {
    const a = xx | 0, b = yy | 0, u = xx - a, v = yy - b, Q = 4 * (a + 240 * (b + idx * 320));
    const s0 = (1 - u) * (1 - v) * marks[Q + 3] / 255, s1 = u * (1 - v) * marks[Q + 7] / 255;
    const s2 = (1 - u) * v * marks[Q + 963] / 255, s3 = u * v * marks[Q + 967] / 255;
    const l = 1 - s0 - s1 - s2 - s3;
    if (l < 1) {
      red = l * red + .96 * (s0 * marks[Q] + s1 * marks[Q + 4] + s2 * marks[Q + 960] + s3 * marks[Q + 964]);
      green = l * green + .96 * (s0 * marks[Q + 1] + s1 * marks[Q + 5] + s2 * marks[Q + 961] + s3 * marks[Q + 965]);
      blue = l * blue + .96 * (s0 * marks[Q + 2] + s1 * marks[Q + 6] + s2 * marks[Q + 962] + s3 * marks[Q + 966]);
    }
    rgba[i] = red * gain + tint;
    rgba[i + 1] = green * gain + tint;
    rgba[i + 2] = blue * gain + tint;
  }

  // The player's row reuses one exact close-up pose with several marks.
  // Save only its current blank shell and registered ink coordinates.
  // Every stamped colour buffer is independent of the next mark.
  let cached;
  function stamp({ shell, map, count }, idx) {
    if (idx < 0 || !count) return shell;
    const colors = shell.colors.slice();
    const rgba = new Uint8ClampedArray(colors.buffer);
    for (let n = 0; n < count; n += 3) {
      const i = map[n];
      engrave(rgba, i, idx, map[n + 1], map[n + 2], rgba[i], rgba[i + 1], rgba[i + 2], 1, 0);
    }
    return { ...shell, colors };
  }

  return function paint(t, neighbours = []) {
    const co = Math.cos(t.angle * radians), si = Math.sin(t.angle * radians);
    const bottom = t.z - U * T * .5 - zOrigin, top = bottom + U * T;
    const custom = model.customMarks?.has(t.code) ?? false;
    const idx = t.concealed || (t.code === 'z5' && !custom) ? -1 : codes.indexOf(t.code);
    let repeat;
    if (model.repeatPose && !neighbours.length && !t.muted && !t.called) {
      const key = [t.x, t.y, t.z, t.angle, t.tip, t.kind, t.seat, custom].join('/');
      if (cached?.key === key) return stamp(cached, idx);
      repeat = { key, count: 0 };
    }
    function complete(shell) {
      if (!repeat) return shell;
      repeat.shell = shell;
      cached = repeat;
      return stamp(repeat, idx);
    }
    const tipped = !!t.tip;
    const st = tipped ? Math.sin(t.tip * radians) : 0;
    const ct = tipped ? Math.cos(t.tip * radians) : 1;
    // Blend the standing-hand fill and mark registration into the flat
    // treatment as a hand opens. At either rest pose match a laid tile.
    const standing = smooth(1e-8, .70, Math.abs(st));
    const player = t.seat === 0 || (t.seat == null && co > .7);
    const upright = player ? smooth(1e-8, .55, Math.abs(st)) : standing;
    // Match the inset on the bundled symbols in tiles.css directly in
    // tile space. Preserve full resolution and the extent of custom art.
    const markSize = .965 + (.996 * (custom ? 1 : .95) - .965) * standing;
    const offset = .013 * (1 - standing);
    const xv = -t.x, yv = f * c - t.y, zv = f * s - (tipped ? t.z - zOrigin : top);
    const q = 1 / Math.sqrt(xv * xv + yv * yv + zv * zv);
    const vx = xv * q, vy = yv * q, vz = zv * q;
    // The shoulder of the far cap may still be visible beyond the side.
    // Keep print off that sliver once the cap itself turns out of sight.
    const eye = st * (vx * si - vy * co) + ct * vz;
    const half = tipped ? U * T * .5 * q : 0;
    const faceVisible = eye > half;
    const frontMap = faceVisible && faceMap;
    const reverseMap = eye < -half && backMap;
    // The player leans towards the camera. Express its normals in the
    // upright reference pose before mixing with the laid treatment. This
    // also keeps the near and far ends of a turn on their static finishes.
    const lighting = { A, T, pitch, angle: t.angle, vx, vy, vz, gloss, backGloss };
    const bandWidth = Math.min(.5 * band, .44 / (U * S * Math.max(.16, c)));
    const laid = upright < 1 && createResin({
      ...lighting, kind: ct < 0 ? 'down' : t.kind === 'wall' ? 'indicator' : t.kind, bandWidth,
    });
    const adjacent = direction => neighbours.some(n => {
      const offset = direction * (n.x * co + n.y * si);
      return offset > .5 && offset < 1.1;
    });
    const held = upright > 0 && createResin({
      ...lighting, kind: player ? 'hand' : 'back', left: adjacent(-1), right: adjacent(1),
    });

    function color(rgba, i, x, y, d, nx, ny, nz, facing) {
      rgba[i + 3] = 255;
      let shine = 0;
      if (laid) {
        let joint = 0;
        if (neighbours.length && nz < 1 && Math.min(.5 - Math.abs(x), A / 2 - Math.abs(y)) < .11) {
          const u = co * x - si * y, v = si * x + co * y;
          for (const n of neighbours) {
            const a = Math.abs(n.co * (u - n.x) + n.si * (v - n.y)) - .5;
            const b = Math.abs(n.co * (v - n.y) - n.si * (u - n.x)) - A / 2;
            const toward = saturate((nx * n.x + ny * n.y) * 1.6 - .25);
            joint = Math.max(joint, toward * Math.exp(-Math.max(0, a, b) * 12));
          }
        }
        shine = laid(finish, 0, x, y, d, nx, ny, nz, facing, joint);
      }
      if (held) {
        const crown = -ct * (ny * co - nx * si) - st * nz;
        const spec = held(laid ? turnedFinish : finish, 0, x, y, d, nx, ny, crown, facing);
        shine += (spec - shine) * upright;
        if (laid) for (let j = 0; j < 3; j++) finish[j] += (turnedFinish[j] - finish[j]) * upright;
      }

      const back = d > T - band;
      if (back || (laid && d > T - band - bandWidth)) {
        // Include the filtered edge above the band. Remove the ivory's
        // six-level chroma from the transition before tinting the bamboo.
        const coat = reverseMap && facing > 0
          ? textureColor(reverseMap, backing, .5 + x, .5 - y / A, facing, sample) : backing;
        const ivoryShare = laid ? saturate(.5 + (T - band - d) / (2 * bandWidth)) : 0;
        const amount = (finish[0] - finish[2] - 6 * ivoryShare) / 147;
        finish[0] += amount * (coat[0] - 204);
        finish[1] += amount * (coat[1] - 138);
        finish[2] += amount * (coat[2] - 57);
      } else {
        const coat = frontMap && facing < 0
          ? textureColor(frontMap, ivory, .5 + x, .5 + y / A, -facing, sample) : ivory;
        finish[0] += (finish[0] - shine) * (coat[0] / 255 - 1);
        finish[1] += (finish[1] - shine) * (coat[1] / 250 - 1);
        finish[2] += (finish[2] - shine) * (coat[2] / 240 - 1);
      }
      // Quantize the shell before adding ink, identically for a direct
      // draw and a stamped mark on a cached blank shell.
      rgba[i] = finish[0] * lightGain;
      rgba[i + 1] = finish[1] * lightGain;
      rgba[i + 2] = finish[2] * lightGain;
      if (back) return;
      const tint = t.called && nz > .52 ? .3 : 0;
      const gain = (1 - tint) * (t.muted ? .83 : 1);
      if ((idx >= 0 || repeat) && faceVisible && d < Math.max(sideDrop, endDrop)) {
        const xx = 240 * ((x + offset * si) / markSize + .5) - .5;
        const yy = 320 * ((y + offset * co) / (markSize * A) + .5) - .5;
        if (xx >= 0 && yy >= 0 && xx < 239 && yy < 319) {
          if (!repeat) return engrave(rgba, i, idx, xx, yy, rgba[i], rgba[i + 1], rgba[i + 2], gain, 255 * tint);
          repeat.map ??= new Float64Array(rgba.length * .75);
          repeat.map[repeat.count++] = i;
          repeat.map[repeat.count++] = xx;
          repeat.map[repeat.count++] = yy;
        }
      }
      if (gain !== 1) {
        rgba[i] = rgba[i] * gain + 255 * tint;
        rgba[i + 1] = rgba[i + 1] * gain + 255 * tint;
        rgba[i + 2] = rgba[i + 2] * gain + 255 * tint;
      }
    }

    // Diagnostic views can put the eye level with the face plane.
    // Use the general projection there even for a stationary discard.
    if (tipped || pitch > 80) return complete(tiltedSprite(model, t, shape, color));
    rings ??= sections(shape);
    let minX = W * S, maxX = 0, minY = H * S, maxY = 0;
    for (const a of [-.5, .5]) for (const b of [-A / 2, A / 2]) for (const z of [top, bottom]) {
      const x = t.x + U * (a * co - b * si), y = t.y + U * (a * si + b * co);
      const k = f / (f - c * y - s * z);
      const px = S * (cx + x * k), py = S * (cy + stretchY * (s * y - c * z) * k);
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    if (minX >= W * S || maxX <= 0 || minY >= H * S || maxY <= 0)
      return { w: 0, h: 0, left: 0, start: 0, depth: new Float32Array(), colors: new Uint32Array() };
    const left = Math.max(0, Math.floor(minX) - 1), start = Math.max(0, Math.floor(minY) - 1);
    const w = Math.min(W * S, Math.ceil(maxX) + 1) - left;
    const h = Math.min(H * S, Math.ceil(maxY) + 1) - start;
    const size = w * h;
    const rgba = new Uint8ClampedArray(size * 4), depth = new Float32Array(size);
    const L = new Float64Array(h), R = new Float64Array(h);
    const xl = new Int32Array(h).fill(w), xr = new Int32Array(h).fill(-1);
    // Scratch lasts only until the next sprite is drawn. Cache the finished
    // RGBA and depth arrays separately so later tiles cannot change them.
    if (workspace.length < 4 * size) workspace = new Float64Array(4 * size);
    const ux = workspace.subarray(0, size), uy = workspace.subarray(size, 2 * size);
    const dx = workspace.subarray(2 * size, 3 * size), dy = workspace.subarray(3 * size);

    // Inverse projection at the face. Coordinates along a given ray
    // interpolate linearly in height for a fixed display sample.
    for (let j = 0; j < h; j++) {
      const b = ((start + j + .5) / S - cy) / stretchY, den = f * s + c * b;
      const yy = (b * f + (c * f - s * b) * top) / den, ky = (s * b - c * f) / den;
      const mag = 1 - (c * yy + s * top) / f;
      for (let i = 0; i < w; i++) {
        const a = (left + i + .5) / S - cx, xx = a * mag, kx = a / den, p = j * w + i;
        ux[p] = ((xx - t.x) * co + (yy - t.y) * si) / U;
        uy[p] = ((yy - t.y) * co - (xx - t.x) * si) / U;
        dx[p] = co * kx + si * ky;
        dy[p] = co * ky - si * kx;
      }
    }

    function shade(p, d) {
      const x = ux[p] + dx[p] * d, y = uy[p] + dy[p] * d;
      depth[p] = top - U * d + zOrigin;
      const i = 4 * p;
      // Analytic normals on the two rolled edges. Interpolate the slope
      // in the corner so the specular band continues around the bend.
      let nx = 0, ny = 0, nz = 1;
      if (d > 1e-8) {
        const u = Math.min(1, d / sideDrop), v = Math.min(1, d / endDrop);
        const a = Math.sqrt(u * (2 - u)), b = Math.sqrt(v * (2 - v));
        const rx = Math.max(0, Math.abs(x) - .5 + corner);
        const ry = Math.max(0, Math.abs(y) - .5 * A + end * (1 - b) + corner - side * (1 - a));
        const inv = 1 / (Math.sqrt(rx * rx + ry * ry) || 1);
        const gx = rx * inv * Math.sign(x), gy = ry * inv * Math.sign(y);
        const slope = (1 - Math.abs(gy)) * side * (1 - u) / (sideDrop * a)
          + Math.abs(gy) * end * (1 - v) / (endDrop * b);
        const scale = 1 / Math.sqrt(1 + slope * slope);
        nx = scale * (gx * co - gy * si);
        ny = scale * (gx * si + gy * co);
        nz = slope * scale;
      }
      color(rgba, i, x, y, d, nx, ny, nz, -nz, depth[p]);
    }

    // Scan-convert projected profiles top to bottom. Each newly exposed
    // strip receives a height sample for comparison with adjacent tiles.
    let previous = null;
    for (const ring of rings) {
      const { path, d } = ring, z = top - U * d;
      for (let i = 0; i < points; i++) {
        const a = path[2 * i], b = path[2 * i + 1];
        const x = t.x + U * (a * co - b * si), y = t.y + U * (a * si + b * co);
        const k = f / (f - c * y - s * z);
        X[i] = S * (cx + x * k) - left - .5;
        Y[i] = S * (cy + stretchY * (s * y - c * z) * k) - start - .5;
      }
      L.fill(w);
      R.fill(-1);
      for (let i = 0; i < points; i++) {
        let a = i, b = (i + 1) % points;
        if (Y[a] > Y[b]) [a, b] = [b, a];
        const k = (X[b] - X[a]) / (Y[b] - Y[a]);
        for (let j = Math.max(0, Math.ceil(Y[a])); j < h && j < Y[b]; j++) {
          const x = X[a] + k * (j - Y[a]);
          if (x < L[j]) L[j] = x;
          if (x > R[j]) R[j] = x;
        }
      }
      for (let j = 0; j < h; j++) {
        const lo = Math.max(0, Math.ceil(L[j])), hi = Math.min(w - 1, Math.floor(R[j]));
        if (hi < lo) continue;
        const pl = xl[j], pr = xr[j];
        xl[j] = Math.min(lo, pl);
        xr[j] = Math.max(hi, pr);
        for (let i = lo; i <= hi; i++) {
          if (i >= pl && i <= pr) {
            i = pr;
            continue;
          }
          const p = j * w + i;
          shade(p, previous ? crossing(ux[p], uy[p], dx[p], dy[p], previous, ring) : d);
        }
      }
      previous = ring;
    }
    return complete({ w, h, left, start, depth, colors: new Uint32Array(rgba.buffer) });
  };
}
