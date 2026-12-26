// The four runs share one plane. The last stack of one run meets the
// long side of its neighbour. Indices follow screen order, independently
// of where the dealer broke the wall or which tiles have been drawn.
const count = 17;
const length = 1.345;
const size = count + length;

export function footprint(run, i, aspect = length) {
  const edge = count + aspect;
  switch (run) {
    case 0: return [aspect + i, count, aspect + i + 1, edge];
    case 1: return [count, i, edge, i + 1];
    case 2: return [i, 0, i + 1, aspect];
    case 3: return [0, aspect + i, aspect, aspect + i + 1];
  }
}

// Keep the camera's vanishing point. Fit the whole wall before dealing,
// allowing different horizontal and longitudinal pitches on short felt.
// Depth zero is the upper surface. Depth two touches the felt.
export function wallPlane(width, wall, {distance, cy, lift, thickness, focal, scale}) {
  const { top, bottom, mid } = wall;
  const radius = Math.min(width / 2 - wall.x, size * wall.unit / 2, (bottom - top) * .74);
  const pitch = 2 * radius / size;
  const horizon = distance - cy;
  const zoom = y => (horizon + y) / (horizon + mid);
  // Use a shallow vertical perspective so the two courses read clearly
  // without exposing more of the side than the neighbouring angled racks.
  const rise = pitch * lift;
  const retreat = thickness * pitch / (1.05 * focal * scale);
  const front = bottom - 2 * rise * zoom(bottom) / (1 + 2 * rise / (horizon + mid));
  const ordinate = v => top + (front - top) * v * zoom(top) /
    ((size - v) * zoom(front) + v * zoom(top));
  const edge = (u, y, depth) => width / 2 + (u - size / 2) * pitch * zoom(y) / (1 + depth * retreat);
  function point(u, v, depth) {
    const surface = ordinate(v);
    const y = surface + depth * rise * zoom(surface);
    return [edge(u, y, depth), y];
  }
  return {
    far: point(0, length, 2)[1], near: ordinate(count),
    outside: y => edge(0, y, 0), inside: y => edge(length, y, 2),
    point,
  };
}

// A physical wall is a square in the same coordinate system as the rivers.
// Reserve both courses on all four sides, including empty stacks. Coordinates
// here are relative to the camera centre, with z=0 halfway up a river tile.
export function fitWall(width, wall, {distance, focal, scale, thickness, aspect, stretchY}, half, limit, available) {
  const span = count + aspect;
  const sin = focal * scale * stretchY / distance;
  const project = (y,z) => stretchY * (scale*y - sin*z) / (1 - (sin*y + scale*z)/focal);
  const inverse = (v,z) => (focal*v + z*(sin*focal*stretchY - scale*v)) /
    (scale*focal*stretchY + sin*v);
  const space = width / 2 - wall.x;
  // At principal height, perspective enlarges the top course by
  // 1/(1-z/(f*cos)). Solve the side inset for the tile unit.
  const maxUnit = Math.min(wall.unit, 2*space*(focal*scale+half) /
    (span*focal*scale + 4*space*thickness));
  if (maxUnit <= 0) return;
  const far = project(-limit, half) - 5, near = project(limit, -half) + 5;
  function bounds(unit) {
    const top = 2*unit*thickness - half;
    // The camera may look straight down on the near wall at shallow
    // pitches. In that case the upper edge can extend past the foot.
    const hi = Math.min(inverse(far,-half), inverse(far,top)) - aspect*unit;
    const lo = Math.max(inverse(near,-half), inverse(near,top)) - count*unit;
    const y = (lo + hi) / 2;
    const end = y + span*unit;
    const first = Math.min(project(y,top),project(y,-half));
    const last = Math.max(project(end,top),project(end,-half));
    const cy = (wall.bottom + wall.top - last - first) / 2;
    const radius = span*unit*.5 / (1 - top/(focal*scale));
    const fits = last - first <= wall.bottom - wall.top && [wall.top, wall.bottom].every(v =>
      radius * (1 + (v-cy)/distance) <= available(v));
    return { y, top, cy, fits, clear:lo<=hi };
  }
  let unit = maxUnit;
  let fit = bounds(unit);
  if (!fit.clear) return;
  if (!fit.fits) {
    // Short screens and the spread of the near corners can both limit
    // the unit. Shrink the whole square, keeping its corners joined.
    let low = 0, high = unit;
    for (let i=0; i<20; i++) {
      const mid = (low + high) / 2;
      if (bounds(mid).fits) low = mid;
      else high = mid;
    }
    unit = low;
    fit = bounds(unit);
    if (!fit.clear) return;
  }
  const {y,top,cy} = fit;
  const edge = (u, v, z) => width/2 + (u - span/2)*unit*(1 + (v-cy)/distance)/(1 - z/(focal*scale));
  function point(u,v,d) {
    const z = (2-d)*unit*thickness - half;
    const py = cy + project(y+v*unit, z);
    return [edge(u,py,z),py];
  }
  return {
    cy, unit, aspect, y,
    far: Math.max(point(0,aspect,0)[1], point(0,aspect,2)[1]),
    near: Math.min(point(0,count,0)[1], point(0,count,2)[1]),
    outside: v => edge(0, v, top), inside: v => edge(aspect, v, -half),
    point,
  };
}

export function projectStack(plane, run, i) {
  const [l, t, r, b] = footprint(run, i, plane.aspect);
  const layers = [0, 1, 2].map(z => [[l,t], [r,t], [r,b], [l,b]].map(([u,v]) => plane.point(u,v,z)));
  const bounds = layers.flat();
  const xs = bounds.map(p => p[0]), ys = bounds.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w:Math.max(...xs) - x, h:Math.max(...ys) - y,
    layers:layers.map(layer => layer.map(([u,v]) => [u - x, v - y])) };
}
