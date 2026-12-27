// The four rivers are disjoint. Compute each bank's 27 poses once per
// camera and declaration, independently of face codes and later discards.
import { aspect, pitch, riverPieces, thickness } from './desktop-layout.js';
import { axes, riverOptics } from './river-optics.js';

export function riverCamera(layout) {
  const tilt = layout.pitch ?? pitch;
  const c = Math.sin(tilt);
  return { cx: 0, cy: 0, c, s: Math.cos(tilt), f: layout.focal ?? -c / layout.convergence,
    aspect: layout.aspect ?? aspect, thickness: layout.thickness ?? thickness };
}

function extent(p, [x, y], ratio) {
  return p.width / 2 * (Math.abs(x * p.u[0] + y * p.u[1]) + ratio * Math.abs(x * p.v[0] + y * p.v[1]));
}

// Upright boxes with a common height can only be separated by a vertical
// plane. The box on the camera side of that plane must cover the other.
// Sorting by screen y alone reverses some nearly horizontal neighbours.
function nearer(a, b, eye, ratio = aspect) {
  for (const n of [a.u, a.v, b.u, b.v]) {
    const x = a.center[0] * n[0] + a.center[1] * n[1];
    const y = b.center[0] * n[0] + b.center[1] * n[1];
    const r = extent(a, n, ratio), t = extent(b, n, ratio);
    if (Math.abs(y - x) < r + t - 1e-7) continue;
    const sign = Math.sign(y - x);
    const plane = (x + y + sign * (r - t)) / 2;
    return sign * (eye * n[1] - plane) > 0 ? b : a;
  }
  throw Error('Overlapping discard positions');
}

// Project both ends of every vertical edge. Use the full envelope when
// deciding which pairs can overlap, including sideways declarations.
function envelope(piece, { c, s, f, aspect: ratio = aspect, thickness: depth = thickness }) {
  const { width, center, u, v } = piece;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i < 8; i++) {
    const a = (i & 1 ? .5 : -.5) * width;
    const b = (i & 2 ? .5 : -.5) * ratio * width;
    const z = (i & 4 ? .5 : -.5) * depth * width;
    const x = center[0] + a * u[0] + b * v[0];
    const y = center[1] + a * u[1] + b * v[1];
    const k = f / (f - c * y - s * z);
    const sy = (s * y - c * z) * k;
    left = Math.min(left, x * k);
    right = Math.max(right, x * k);
    top = Math.min(top, sy);
    bottom = Math.max(bottom, sy);
  }
  return { left, top, right, bottom, piece, behind: [] };
}

export function paintOrder(pieces, camera) {
  const boxes = pieces.map(p => envelope(p, camera)).sort((a, b) =>
    a.left - b.left || a.top - b.top || a.piece.index - b.piece.index);
  for (const [i, a] of boxes.entries()) {
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      if (b.left >= a.right) break;
      if (a.bottom <= b.top || b.bottom <= a.top) continue;
      if (nearer(a.piece, b.piece, camera.c * camera.f, camera.aspect) === a.piece) a.behind.push(b);
      else b.behind.push(a);
    }
  }
  const order = [];
  function visit(box) {
    if (box.done) return;
    if (box.visiting) throw Error('Cyclic discard order');
    box.visiting = true;
    box.behind.forEach(visit);
    order.push(box.piece);
    box.done = true;
  }
  boxes.forEach(visit);
  return order;
}

function matrix(m) {
  return 'matrix(' + m.map(x => +x.toFixed(7)).join(',') + ')';
}

function style(piece, camera, rank) {
  const { center: [x, y], width, angle, sideways, seat } = piece;
  const wide = Boolean(seat % 2) !== sideways;
  const w = wide ? camera.aspect * width : width, h = wide ? width : camera.aspect * width;
  const z = camera.thickness * width / 2;
  // Keep the CSS face in screen orientation. Only the engraving makes
  // quarter turns. Highlights, markers and hit testing follow this plane.
  const a = angle * Math.PI / 180, u = Math.cos(a), v = Math.sin(a);
  const [A,B,C,D,X,Y] = axes([x,y,z], [u,v,0], [-v,u,0], camera);
  const left = X - (A*w + C*h)/2, top = Y - (B*w + D*h)/2;
  const det = A*D - B*C;
  const local = (dx, dy) => [(D*dx - C*dy)/det, (A*dy - B*dx)/det];
  const relative = ([i,j,k,l,m,n]) =>
    matrix([...local(i,j), ...local(k,l), ...local(m-left,n-top)]);
  const cell = riverOptics(piece, camera);
  const base = camera.f / (camera.f - camera.c*y + camera.s*z);
  const [dx,dy] = local(base*x - X, base*(camera.s*y + camera.c*z) - Y);
  const originX = x - w/2, originY = y - h/2;
  const projection = matrix([A,B,C,D,left-originX,top-originY]);
  const depth = Y + (Math.abs(B)*w + D*h)/2;
  return `left:${originX}px;top:${originY}px;--tilt:${angle}deg;--projection:${projection};`
    + `--body-depth:${rank};--projected-depth:${Math.round(depth)};`
    + `--foot-x:${dx}px;--river-rim:${dy}px;--body-matrix:${relative(cell.body)};`
    + `--ink-matrix:${relative(cell.ink)};--blank-position:-${cell.left}px -${cell.top}px;`
    + `--blank-w:${cell.width}px;--blank-h:${cell.height}px`;
}

export function riverStyles(layout, seat, declaration) {
  const camera = riverCamera(layout);
  const ordered = paintOrder(riverPieces(layout, seat, declaration), camera);
  const styles = [];
  ordered.forEach((p, i) => { styles[p.index] = style(p, camera, i); });
  return styles;
}

// Reproject the hit area and highlight with the same optical transform
// as the regular slot. Only the unconfirmed discard has a second pose.
export function pausedRiverStyle(layout, seat, declaration, index, x, y, rank) {
  const piece = riverPieces(layout, seat, declaration)[index];
  return style({ ...piece, center:[x,y,0] }, riverCamera(layout), rank);
}
