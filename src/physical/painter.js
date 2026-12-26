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

const gamma = new Uint8ClampedArray(8193);
for (let i = 0; i <= 8192; i++) gamma[i] = 255 * (i / 8192) ** (1 / 2.2);
const display = x => x > 1 ? 255 : gamma[(x * 8192 + .5) | 0];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Material maps and solid colours use the same calibrated diffuse response.
// Tabulate the linear values once, outside the supersampled paint loop.
const response = (white, scale = 1, gain = 1) =>
  Float64Array.from({ length: 256 }, (_, i) => (i / white) ** 2.2 * scale * gain);
const linear = response(255);
const ivoryRed = response(255, .908, .991);
const ivoryGreen = response(250, .886, 1.025);
const ivoryBlue = response(240, .807, .978);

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
// Calibration of the 3D study in scripts/level2-study/edge-scene.mjs.
// Scale the light pool and cast shadows with a tile's short edge.
export const referenceUnit = 36.1786;
const bandFraction = .216 / .74114;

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
  const lightScale = U / referenceUnit;
  const shape = { A, T, side, end, sideDrop, endDrop, band, corner, backRoll: .075, backDrop };
  let rings;
  const backing = rgb(material.back ?? '#aa722e');
  const ivory = rgb(material.ivory ?? '#fffaf0');
  const backGain = brightness ** (1 / 2.2);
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

  return function paint(t) {
    const co = Math.cos(t.angle * radians), si = Math.sin(t.angle * radians);
    const turned = Math.abs(si) > .8;
    const bottom = t.z - U * T * .5 - zOrigin, top = bottom + U * T;
    const idx = t.concealed || (t.code === 'z5' && model.customWhite !== true) ? -1 : codes.indexOf(t.code);
    let repeat;
    if (model.repeatPose && !t.muted && !t.called) {
      const key = [t.x, t.y, t.z, t.angle, t.tip].join('/');
      if (cached?.key === key) return stamp(cached, idx);
      repeat = { key, count: 0 };
    }
    function finish(shell) {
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
    const player = smooth(1e-8, .7, -st * co);
    const markSize = .965 + .031 * standing;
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
    const flatGain = 1.008 + .012 * Math.exp(-square(t.x / (500 * lightScale)) - square(t.y / (490 * lightScale)));
    const near = smooth(.73, .50, vy);
    const glare = Math.exp(-square(vx / .19));
    function highlight(nx, ny, nz, x, y, d) {
      const lip = T / 2 - d;
      const gap = turned ? .5 - Math.abs(x) : standing * (T / 2 - Math.abs(lip))
        + (1 - standing) * (A * .5 - Math.abs(y));
      const pos = turned ? x * si : co * ((1 - standing) * y * ct - standing * lip * st);
      const roll = turned ? side : end;
      const my = (pos > 0 ? 1 : -1) * (.695 * Math.abs(ny)
        + (1 - player) * (pos > 0 ? .22 * Math.exp(-square((gap - .081) / .051))
          : .086 * Math.exp(-square((gap * .083 / roll - .079) / .031))));
      const r = 2 * (nx * vx + my * vy + nz * vz) / (nx * nx + my * my + nz * nz);
      let strip = my <= .004 || nz <= .48 ? 0 : Math.exp(-square((r * my - vy - .082) / .444) - square((r * nx - vx) / .97))
        * smooth(.4, .84, r * nz - vz) * smooth(.004, .185, my) * smooth(.48, .86, nz);
      let rear = my >= 0 || nz <= .62 ? 0 : Math.exp(-square((my + .315) / .23) - square(nx / .32))
        * smooth(.62, .84, nz) * smooth(0, .24, -my);
      const edge = nz <= .56 ? 0 : Math.exp(-square((Math.abs(nx) - .53) / .24) - square(ny / .34)) * smooth(.56, .84, nz);
      if (player) {
        strip *= 1 - player * (.12 + .67 * smooth(-.63, -.17, ny));
        rear *= 1 - player * .14;
      }
      return gloss * (.331 * 1.05 * strip * (1 - .70 * (1 - standing) * smooth(.57, .99, Math.abs(turned ? 2 * y / A : 2 * x)))
        + .168 * rear + .066 * edge);
    }

    // Plane normals are constant per pose. On a standing player tile
    // the diffuser highlight is uniform across the entire ink plane.
    const faceRoll = ct > 0 ? ct ** 1.85 : 0;
    const faceShine = player === 1 && ct > .47 && gloss > 0
      ? highlight(st * si, -st * co, ct, 0, 0, 0) : 0;

    // Shared ivory, ink and backing for a flat discard or meld, upright
    // hand, turning hand or either storey of the wall.
    function color(rgba, i, x, y, d, nx, ny, worldZ, facing, height) {
      rgba[i + 3] = 255;
      if (d > T - band && (!tipped || facing <= .001 && !standing)) {
        const gain = backGain * (.86 + .09 * saturate((d - T + backDrop) / backDrop));
        rgba[i] = backing[0] * gain;
        rgba[i + 1] = backing[1] * gain;
        rgba[i + 2] = backing[2] * gain;
        return;
      }
      const nz = Math.max(0, worldZ);
      const front = Math.max(0, ny);
      const flat = flatGain - .007 * square(2 * x) - .003 * square(2 * y / A);
      const cosi = saturate(vx * nx + vy * ny + vz * worldZ);
      if (d > T - band) {
        const rise = saturate(height / (U * (T + (A - T) * standing)));
        const base = (.695 + .076 * rise + standing * (.259 * rise - .101) + .09 * nz) * flat;
        const frontness = Math.max(0, facing);
        const gain = base * (!standing ? 1 : 1 - .29 * standing * Math.exp(-square((1 - Math.abs(x * 2)) / .092)) * (1 - .4 * nz))
          * (1 - .112 * (1 - smooth(0, .16, rise))) * (1 - .19 * frontness)
          * (1 - frontness * (.06 * 2 * y / A + .12 * Math.exp(-square((1 - Math.abs(x * 2)) / .09))));
        // Calibrated against the narrow overhead diffuser and lower
        // strip in the solid study. Follow the reflected eye vector
        // so the side walls pick up the light on their inner edges.
        let shine = 0;
        if (backGloss && facing > .64) {
          const rx = 2 * cosi * nx - vx, ry = 2 * cosi * ny - vy, rz = 2 * cosi * nz - vz;
          const narrow = ny <= .01 ? 0 : Math.exp(-square(rx / .126) - square(ry / .51))
            * smooth(.72, .98, rz) * smooth(.01, .17, ny);
          const high = ny <= .76 ? 0 : Math.exp(-square(rx / .126) - square((nz - .27) / .17))
            * smooth(.76, .95, ny) * smooth(.01, .15, nz);
          const across = y * ct - (T / 2 - d) * st;
          const inset = .5 * (Math.abs(si) + A * Math.abs(ct * co)) - (x * si + across * co);
          const inward = .5 * (Math.abs(co) + A * Math.abs(ct * si)) - Math.sign(vx) * (x * co - across * si);
          // At small wall sizes the second reflector in the reference
          // collapses to a single bright dot. Use a wider, dimmer panel
          // so the highlight continues along the shoulder at game scale.
          const panel = nz <= .75 ? 0 : smooth(.75, .96, nz);
          const rim = !panel ? 0 : Math.exp(-square((inset - .078) / .055)) * panel;
          const pin = !rim ? 0 : Math.exp(-square((inward - .097) / .119)) * rim;
          const wash = !panel ? 0 : (.003 + .007 * near) * Math.exp(-square((inset - .19) / .45)) * panel;
          shine = backGloss * ((.202 + 1.12 * near) * narrow + .39 * high
            + wash + (.02 + .15 * near) * rim * (.15 + glare)
            + (.055 + .085 * near) * pin * (1 - .66 * Math.abs(co))) * smooth(.64, .92, facing);
        }
        // Turning about the short axis reverses local y. A laid back
        // reads upright from its owner's seat, including during rotation.
        const coat = reverseMap && facing > 0
          ? textureColor(reverseMap, backing, .5 + x, .5 - y / A, facing, sample) : backing;
        rgba[i] = display(brightness * (linear[coat[0]] * gain + .955 * shine));
        rgba[i + 1] = display(brightness * (linear[coat[1]] * gain + .98 * shine));
        rgba[i + 2] = display(brightness * (linear[coat[2]] * gain + shine));
        return;
      }
      const face = facing === -1;
      const roll = face ? faceRoll : nz === 0 || nz === 1 ? nz : nz ** 1.85;
      let diffuse = (.253 + .042 * front - .003 * Math.abs(nx) + .575 * roll
        + .022 * Math.max(0, -nx) * nz) * flat;
      if (standing) {
        // Keep the crown lighter than the playing face. The reference
        // uses a wide diffuser above the hand, with little forward fill.
        const fill = (.403 * front * (1 - roll) + .172 * roll) * (1 - player * smooth(0, .75, front))
          + (!player ? 0 : player * .15 * smooth(.25, .8, front) * Math.exp(-square((2 * y / A + 1) / .16)));
        diffuse += standing * fill * flat;
        diffuse *= 1 - .29 * standing * Math.exp(-square((1 - Math.abs(2 * x)) / .092)) * (1 - .4 * nz);
      }
      diffuse *= (1 - .13 * (1 - standing) * square(square(square(4 * x * y / A))) * (1 - nz))
        * (1 + .013 * front * (1 - nz));
      const env = smooth(0, .65, 2 * cosi * nz - vz);
      const fr = (.034 + .32 * square(square(1 - cosi)) * (1 - cosi)) * .64 * gloss;
      const spec = nz <= .47 || !gloss ? 0 : face && player === 1
        ? faceShine : highlight(nx, ny, nz, x, y, d);
      const base = diffuse * (1 - fr);
      const coat = frontMap && facing < 0
        ? textureColor(frontMap, ivory, .5 + x, .5 + y / A, -facing, sample) : ivory;
      const red = display(brightness * (ivoryRed[coat[0]] * base + fr * (.028 + .462 * env) + spec));
      const green = display(brightness * (ivoryGreen[coat[1]] * base + fr * (.069 + .451 * env) + spec));
      const blue = display(brightness * (ivoryBlue[coat[2]] * base + fr * (.062 + .458 * env) + .989 * spec));

      const tint = t.called && nz > .52 ? .3 : 0;
      const gain = (1 - tint) * (t.muted ? .83 : 1);
      if ((idx >= 0 || repeat) && faceVisible && d < Math.max(sideDrop, endDrop)) {
        const xx = 240 * ((x + offset * si) / markSize + .5) - .5;
        const yy = 320 * ((y + offset * co) / (markSize * A) + .5) - .5;
        if (xx >= 0 && yy >= 0 && xx < 239 && yy < 319) {
          if (!repeat) return engrave(rgba, i, idx, xx, yy, red, green, blue, gain, 255 * tint);
          repeat.map ??= new Float64Array(rgba.length * .75);
          repeat.map[repeat.count++] = i;
          repeat.map[repeat.count++] = xx;
          repeat.map[repeat.count++] = yy;
        }
      }
      rgba[i] = red * gain + 255 * tint;
      rgba[i + 1] = green * gain + 255 * tint;
      rgba[i + 2] = blue * gain + 255 * tint;
    }

    // Diagnostic views can put the eye level with the face plane.
    // Use the general projection there even for a stationary discard.
    if (tipped || pitch > 80) return finish(tiltedSprite(model, t, shape, color));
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
    return finish({ w, h, left, start, depth, colors: new Uint32Array(rgba.buffer) });
  };
}
