import { bounds } from './flight.js';

// Project the exact cross sections used for a discard, including when
// they are edge-on. The axis of the turn is the short edge before yaw.
// For a nearly vertical tile scan-converting the face plane can leave
// holes, so start at the oriented box and advance to the rounded edge
// along each sample ray, as in scripts/rack-study/trace.cpp.
export function tiltedSprite(model, tile, shape, shade) {
  const { W, H, U, S = 3, camera } = model;
  const { cx, cy, f, pitch, stretchY = 1, zOrigin = 0 } = camera;
  const c = Math.sin(pitch * Math.PI / 180), s = Math.cos(pitch * Math.PI / 180);
  const cast = createTileCaster(model, tile, shape, shade);
  const center = tile.z - zOrigin;
  const { x0, x1, y0, y1 } = bounds(model, tile);
  const left = Math.max(0, Math.floor(S * x0)), start = Math.max(0, Math.floor(S * y0));
  const w = Math.max(0, Math.min(W * S, Math.ceil(S * x1)) - left);
  const h = Math.max(0, Math.min(H * S, Math.ceil(S * y1)) - start);
  const rgba = new Uint8ClampedArray(w * h * 4), depth = new Float32Array(w * h);
  // Measure ray distance from the plane through the centre, in units
  // of tile width per unit of vertical descent. No divisions by the
  // angle between the flat face and the eye are needed.
  for (let j = 0; j < h; j++) {
    const run = ((start + j + .5) / S - cy) / stretchY;
    const inv = 1 / (f * s + c * run), ky = (s * run - c * f) * inv;
    const y = run * f * inv - ky * center;
    const mag = 1 - (c * y + s * center) / f, localY = (y - tile.y) / U;
    for (let i = 0; i < w; i++) {
      const offset = (left + i + .5) / S - cx;
      const localX = (offset * mag - tile.x) / U, kx = offset * inv;
      cast(rgba, depth, j * w + i, localX, localY, kx, ky);
    }
  }
  return { w, h, left, start, depth, colors: new Uint32Array(rgba.buffer) };
}

// A ray starts on the plane through the tile centre. kx and ky are its
// horizontal travel per unit descent. The offline sheets use this same
// intersection in the local coordinates of their CSS projection.
export function createTileCaster({ U, T, A }, tile, shape, shade) {
  const { corner, side, end, sideDrop, endDrop, backRoll, backDrop } = shape;
  const rad = Math.PI / 180;
  const co = Math.cos(tile.angle * rad), si = Math.sin(tile.angle * rad);
  const a = Math.cos((tile.tip ?? 0) * rad), b = Math.sin((tile.tip ?? 0) * rad);
  return (rgba, depth, p, localX, localY, kx, ky) => {
    const x = co * localX + si * localY, across = co * localY - si * localX;
    const v = across * a, z = -across * b;
    const dx = co * kx + si * ky, da = co * ky - si * kx;
    const dv = da * a - b, dz = -da * b - a;
    // Intersect the three slabs. A parallel ray inside a slab gives
    // unbounded limits. Avoid 0/0 on the exact boundary.
    const ix = 1 / (dx || 1e-20), iv = 1 / (dv || 1e-20), iz = 1 / (dz || 1e-20);
    const ux = .5 * Math.abs(ix), uv = A / 2 * Math.abs(iv), uz = T / 2 * Math.abs(iz);
    let at = Math.max(-ux - x * ix, -uv - v * iv, -uz - z * iz);
    const limit = Math.min(ux - x * ix, uv - v * iv, uz - z * iz);
    for (let n = 0; at < limit && n < 20; n++) {
      const u = x + at * dx, q = v + at * dv, r = z + at * dz;
      const back = r < 0, sign = back ? -1 : 1;
      const rx = back ? backRoll : side, ry = back ? backRoll : end;
      const sx = back ? backDrop : sideDrop, sy = back ? backDrop : endDrop;
      const below = Math.max(0, T / 2 - Math.abs(r));
      const fx = Math.min(1, below / sx), fy = Math.min(1, below / sy);
      const mx = Math.sqrt(fx * (2 - fx)), my = Math.sqrt(fy * (2 - fy));
      const radius = corner - rx * (1 - mx);
      const hx = Math.max(0, Math.abs(u) - .5 + corner);
      const hy = Math.max(0, Math.abs(q) - A / 2 + ry * (1 - my) + radius);
      const length = Math.sqrt(hx * hx + hy * hy), gap = length - radius;
      let nx = 0, ny = 0, nz = sign;
      if (below > 1e-10 && length > 0) {
        nx = Math.sign(u) * hx / length;
        ny = Math.sign(q) * hy / length;
        nz = sign * ((1 - Math.abs(ny)) * rx * (1 - fx) / (sx * mx)
          + Math.abs(ny) * ry * (1 - fy) / (sy * my));
      }
      if (gap < 1e-7) {
        const k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        const lateral = a * ny - b * nz;
        const height = tile.z - U * at;
        if (depth) depth[p] = height;
        shade(rgba, p * 4, u, q, T / 2 - r, (nx * co - lateral * si) * k,
          (nx * si + lateral * co) * k, (b * ny + a * nz) * k, -nz * k, height);
        break;
      }
      // The tangent plane never steps past the solid. At the cap
      // its slope is infinite, so bound the closing rate by that of
      // the two ellipses plus the planar speed of the sample ray.
      if (below <= 1e-10) {
        const down = -sign * dz;
        if (down <= 0) break;
        const B = rx * Math.sqrt(2 * down / sx) + ry * Math.sqrt(2 * down / sy);
        const speed = Math.sqrt(dx * dx + dv * dv);
        const root = 2 * gap / (B + Math.sqrt(B * B + 4 * speed * gap));
        at += Math.max(1e-10, root * root);
      } else {
        const dot = -(nx * dx + ny * dv + nz * dz);
        if (dot <= 0) break;
        at += gap / dot;
      }
    }
  };
}
