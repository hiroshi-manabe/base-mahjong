import { corners } from './flight.js';
import { createPainter, referenceUnit } from './painter.js';

// Project each of the eight corners onto the felt in the light direction.
// All resting tiles share a path per pass, so their overlapping footprints
// are darkened once. The moving tile casts a softer shadow as it rises.
function shadowPaths(model) {
  const { camera } = model;
  const { f, cx, cy, pitch, zOrigin = 0, stretchY = 1 } = camera;
  const c = Math.sin(pitch * Math.PI / 180), s = Math.cos(pitch * Math.PI / 180);
  function edge(list) {
    const points = [];
    for (const p of list) {
      while (points.length > 1) {
        const [x, y] = points.at(-2), [a, b] = points.at(-1);
        if ((a - x) * (p[1] - y) > (b - y) * (p[0] - x)) break;
        points.pop();
      }
      points.push(p);
    }
    points.pop();
    return points;
  }
  function outline(t, dx, dy, inset) {
    const points = corners(model, t, false, inset).map(([u,v,z]) => {
      const x = u + dx*z, y = v + dy*z;
      const scale = f / (f - c * y + s * zOrigin);
      return [cx + x * scale, cy + stretchY * (s * y + c * zOrigin) * scale];
    });
    points.sort(([x, y], [u, v]) => x - u || y - v);
    const path = new Path2D();
    for (const point of edge(points).concat(edge(points.reverse()))) path.lineTo(...point);
    path.closePath();
    return path;
  }
  return t => [outline(t, .41, .28, .025), outline(t, 0, 0, .06), outline(t, 0, 0, 0)];
}

function shadowLayer({ W, H, U, light }) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const opacity = light?.shadow ?? 1;
  // Keep the source offscreen. Only the blurred shadow lands on the felt.
  ctx.translate(-2 * W, 0);
  ctx.shadowOffsetX = 2 * W;
  function pass(path, blur, alpha) {
    ctx.shadowBlur = 2 * blur * U / referenceUnit;
    ctx.shadowColor = 'rgba(0,0,0,' + Math.max(0, Math.min(1, opacity * alpha)) + ')';
    ctx.fill(path);
  }
  let still;
  return (tiles, moving, box) => {
    const [x, y, w, h] = box;
    const flight = moving && moving.lift > .0001;
    const reuse = flight && still && still.tiles.length === tiles.length &&
      box.every((n, i) => n === still.box[i]) &&
      tiles.every((tile, i) => (tile === moving ? null : tile) === still.tiles[i]);
    if (reuse) {
      ctx.putImageData(still.shadows, x, y);
    } else {
      still = null;
      ctx.clearRect(2 * W + x, y, w, h);
      const paths = [new Path2D(), new Path2D(), new Path2D()];
      for (const tile of tiles) {
        if (flight && tile === moving) continue;
        for (let k = 0; k < 3; k++) paths[k].addPath(tile.paths[k]);
      }
      pass(paths[0], 6.15, .55);
      pass(paths[1], 5, .25);
      pass(paths[2], 1.8, .54);
      if (flight) still = {
        shadows: ctx.getImageData(x, y, w, h), box: [...box],
        tiles: tiles.map(tile => tile === moving ? null : tile),
      };
    }
    if (flight) {
      const { lift, paths } = moving;
      pass(paths[0], 6.15 + lift * 9, .55 - lift * .23);
      pass(paths[1], 5 + lift * 12, .25 * Math.exp(-3 * lift));
      pass(paths[2], 1.8 + lift * 17, .54 * Math.exp(-10 * lift));
    }
    return ctx.getImageData(x, y, w, h);
  };
}

// Intersect this strip with each projected sprite. On a table with an
// active exception, first mark the actual occupied samples. Bounding
// rectangles would leave square holes around rounded tile corners.
function rasterize(strip, mark) {
  const { S, x, y, sw, sh, tiles, depth, color, rgb, coverage, hidden } = strip;
  let translucent = false;
  for (const tile of tiles) {
    const ox = tile.left - x * S, oy = tile.start - y * S;
    const i0 = Math.max(0, -ox), i1 = Math.min(tile.w, sw - ox);
    const j0 = Math.max(0, -oy), j1 = Math.min(tile.h, sh - oy);
    if (i0 >= i1 || j0 >= j1) continue;
    // Only the drawn tile fades in. Reuse its depth and opaque artwork.
    if (tile.opacity < 1) translucent = true;
    for (let j = j0; j < j1; j++) {
      let p = j * tile.w + i0, q = (oy + j) * sw + ox + i0;
      if (mark) {
        for (let i = i0; i < i1; i++, p++, q++) {
          if (tile.depth[p] > 0) coverage[q] |= tile.layer;
        }
        continue;
      }
      for (let i = i0; i < i1; i++, p++, q++) {
        const z = tile.depth[p];
        if (z > depth[q] && !(coverage && (hidden[coverage[q]] & tile.layer))) {
          depth[q] = z;
          color[q] = tile.colors[p];
          if (tile.opacity < 1) rgb[4*q+3] = Math.round(tile.opacity*255);
        }
      }
    }
  }
  return translucent;
}

// Use ordinary physical depth at every sample except for the specific
// pairs authorized by the author. Resolve shared seams after that test.
function composite(pixels, x, y, w, h, tiles, scratch, coverage) {
  const { S, depth, color, rgb } = scratch;
  const sw = w * S, sh = h * S;
  const strip = { ...scratch, x, y, sw, sh, tiles, coverage };
  depth.fill(0, 0, sw * sh);
  color.fill(0, 0, sw * sh);
  if (coverage) {
    coverage.fill(0, 0, sw * sh);
    rasterize(strip, true);
  }
  const translucent = rasterize(strip, false);
  const samples = S * S;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let r = 0, g = 0, b = 0, hits = 0;
    for (let v = 0; v < S; v++) {
      const row = (j * S + v) * sw + i * S;
      for (let u = 0; u < S; u++) {
        if (!color[row + u]) continue;
        const k = 4 * (row + u);
        const a = translucent ? rgb[k+3]/255 : 1;
        r += rgb[k]*a;
        g += rgb[k + 1]*a;
        b += rgb[k + 2]*a;
        hits += a;
      }
    }
    if (!hits) continue;
    const p = (j * w + i) * 4;
    // The only background is the translucent black shadow. Opaque samples
    // completely replace it. Convert the sum back to straight RGBA.
    const alpha = hits + (samples - hits) * pixels[p + 3] / 255;
    pixels[p] = r / alpha;
    pixels[p + 1] = g / alpha;
    pixels[p + 2] = b / alpha;
    pixels[p + 3] = alpha * 255 / samples;
  }
}

function expand(image,S) {
  const { w,h,depth,colors } = image;
  const width = w*S;
  image.w = width;
  image.h *= S;
  image.left *= S;
  image.start *= S;
  image.depth = new Float32Array(width*image.h);
  image.colors = new Uint32Array(width*image.h);
  for (let y=0; y<h; y++) {
    const offset = y*width*S;
    for (let x=0; x<width; x++) {
      const p = y*w+Math.floor(x/S);
      image.depth[offset+x] = depth[p];
      image.colors[offset+x] = colors[p];
    }
    for (let i=1; i<S; i++) {
      image.depth.copyWithin(offset+i*width,offset,offset+width);
      image.colors.copyWithin(offset+i*width,offset,offset+width);
    }
  }
}

export const spriteKey = t => [t.x, t.y, t.z, t.angle, t.tip, t.U, t.code,
  !!t.concealed, !!t.muted, !!t.called, !!t.turning, t.layer, t.kind, t.seat].join(',');

// Ambient shading changes when an adjacent tile is removed or added.
// Match the local lighting group and support height, so a moving discard
// cannot project a dark patch onto a rack or a different wall course.
// Resolve world directions only for sprites missing from the cache.
function neighbours(t, poses, unit) {
  const nearby = [];
  for (const other of poses) {
    if (other === t || other.kind !== t.kind || other.U !== t.U || other.z !== t.z) continue;
    const x = (other.x - t.x) / unit, y = (other.y - t.y) / unit;
    if (x * x + y * y < 1.87 ** 2) nearby.push(other);
  }
  return nearby;
}

// One instance per camera, resolution, material and ink sheet. A rectangle
// is [x, y, width, height] in backing pixels and replaces that area in the
// transparent target. Include both the old and new shadow when animating.
export function createCompositor(model, marks, codes, order) {
  const { W, H, U, T, S = 3 } = model;
  // The wall, all three opponents and the rivers each have a fixed unit
  // for this projection. Depth stays in the same world units across sets.
  const painters = new Map();
  const cast = model.light?.shadow === 0 ? null : shadowLayer(model);
  const paths = shadowPaths(model);
  // Work in strips on full repaints. The depth and color buffers together
  // require at most 8 MiB at ordinary table widths, even at 3 × 3 samples.
  const rows = Math.max(1, Math.floor(1024 * 1024 / (W * S * S)));
  const capacity = Math.min(rows, H) * W * S * S;
  const depth = new Float32Array(capacity), color = new Uint32Array(capacity);
  const rgb = new Uint8ClampedArray(color.buffer);
  const scratch = { S, depth, color, rgb, hidden:order?.hidden };
  // At most one more byte per sample, only after an exception occurs.
  let coverage;
  let cache = new Map();
  function sprite(t, nearby) {
    const unit = t.U ?? U;
    // A turning row can expose 14 different faces on the same frame.
    // Trace one ray per pixel only between poses, preserving the same
    // camera, illumination, and full sample grid of stationary neighbours.
    const samples = t.turning ? 1 : S;
    const key = unit + '/' + samples;
    // Flight units interpolate between rack and river sizes. Keep only
    // stationary units in the camera cache, never one per sampled frame.
    const painter = painters.get(key) ?? createPainter({ ...model, U:unit, S:samples }, marks, codes);
    if (!t.turning) painters.set(key, painter);
    const image = painter(t, nearby.map(other => {
      const a = other.angle * Math.PI / 180;
      return { x: (other.x - t.x) / unit, y: (other.y - t.y) / unit, co: Math.cos(a), si: Math.sin(a) };
    }));
    if (samples !== S) expand(image,S);
    return { ...image, layer: t.layer, paths: cast && paths(t), lift: t.z / unit - T / 2 };
  }

  return function render(target, tiles, box = [0, 0, W, H], active = -1, change = null) {
    const x = Math.max(0, Math.floor(box[0])), y = Math.max(0, Math.floor(box[1]));
    const w = Math.min(W, Math.ceil(box[0] + box[2])) - x;
    const h = Math.min(H, Math.ceil(box[1] + box[3])) - y;
    if (w <= 0 || h <= 0) return;
    // A state update may replace or mutate pose objects. Retain only the
    // previous frame's stationary poses and never cache a flight sequence.
    const next = new Map();
    const poses = change && active >= 0 ? tiles.slice() : tiles;
    if (poses !== tiles) poses[active] = change;
    const sprites = poses.map((t, i) => {
      const nearby = neighbours(t, poses, t.U ?? U);
      if (i === active && change) return sprite(t, nearby);
      let key = spriteKey(t);
      for (const n of nearby) key += '/' + n.x + ',' + n.y + ',' + n.angle;
      const tile = cache.get(key) ?? sprite(t, nearby);
      tile.opacity = t.opacity ?? 1;
      next.set(key, tile);
      return tile;
    });
    cache = next;
    const overrides = order && sprites.some(tile => tile.layer & order.exceptions);
    if (overrides) coverage ??= new Uint8Array(capacity);
    const buffer = cast ? cast(sprites, sprites[active], [x, y, w, h]) : target.createImageData(w, h);
    const height = Math.floor(capacity / (w * S * S));
    for (let j = 0; j < h; j += height) {
      const pixels = buffer.data.subarray(j * w * 4);
      composite(pixels, x, y + j, w, Math.min(height, h - j), sprites, scratch, overrides && coverage);
    }
    target.putImageData(buffer, x, y);
  };
}
