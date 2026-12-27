import { corners, project } from '../physical/flight.js';
import { overflowOrder } from '../physical/overflow.js';

// Only the active physical scene can supply projected bodies. Keep the
// latest scene behind a callback, and do no intersection work during play.
const scenes = new WeakMap();

export function registerContacts(felt, read) {
  scenes.set(felt, read);
  return () => {
    if (scenes.get(felt) === read) scenes.delete(felt);
  };
}

function hull(model, tile) {
  const points = corners(model, tile).map(p => project(model,...p).map(x => x/model.scale));
  points.sort(([x,y],[u,v]) => x-u || y-v);
  function chain() {
    const result = [];
    for (const point of points) {
      while (result.length >= 2) {
        const [x,y] = result.at(-2), [u,v] = result.at(-1);
        if ((u-x)*(point[1]-y) > (v-y)*(point[0]-x)) break;
        result.pop();
      }
      result.push(point);
    }
    result.pop();
    return result;
  }
  const lower = chain();
  points.reverse();
  return lower.concat(chain());
}

// Minimum separating translation along any edge normal of either hull.
// Ignore contacts shallower than one logical pixel, including seams.
function penetration(a,b) {
  let depth = Infinity;
  for (const edge of [a,b]) {
    let [x,y] = edge.at(-1);
    for (const [u,v] of edge) {
      const dx = y-v, dy = u-x;
      x = u;
      y = v;
      const length = Math.hypot(dx,dy);
      if (!length) continue;
      const axis = ([p,q]) => dx*p + dy*q;
      const l = a.map(axis), r = b.map(axis);
      depth = Math.min(depth, (Math.max(...l)-Math.min(...r))/length,
        (Math.max(...r)-Math.min(...l))/length);
      if (depth < 1) return 0;
    }
  }
  return depth;
}

export function geometryContacts(felt) {
  const scene = scenes.get(felt)?.();
  if (!scene) return null;
  const { model, tiles, layout } = scene;
  // Physical depth leaves no authored paint mask. Recreate just the
  // permission bits from the same visible slot and actual upper group.
  const order = scene.order ?? (layout.overflow && overflowOrder({...layout.overflow,front:'river'}));
  const bodies = tiles.map(tile => {
    const { kind, slot } = tile;
    const seat = kind !== 'wall' && layout.rack.sanma && tile.seat === 3 ? 2 : tile.seat;
    const layer = tile.layer ?? (kind === 'river' ? order?.river(slot-1) :
      kind === 'rack' ? order?.rack(tile.upper) : order?.wall);
    const shape = hull(model,tile);
    const ys = shape.map(p=>p[1]);
    return { ref:Object.freeze({kind,seat,slot}), shape, layer, left:shape[0][0],
      right:Math.max(...shape.map(p=>p[0])), top:Math.min(...ys), bottom:Math.max(...ys) };
  });
  const hits = [];
  for (const [i,a] of bodies.entries()) for (let j=i+1; j<bodies.length; j++) {
    const b = bodies[j];
    if (a.ref.kind === b.ref.kind && (a.ref.kind === 'wall' || a.ref.seat === b.ref.seat)) continue;
    if (a.right-b.left<1 || b.right-a.left<1 || a.bottom-b.top<1 || b.bottom-a.top<1) continue;
    const overlap = penetration(a.shape,b.shape);
    if (!overlap) continue;
    const mask = a.layer | b.layer;
    const permitted = !!(order && (order.hidden[mask] & mask));
    hits.push(Object.freeze({ a:a.ref, b:b.ref, permitted, overlap }));
  }
  return Object.freeze(hits);
}
