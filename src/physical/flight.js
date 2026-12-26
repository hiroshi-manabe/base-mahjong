// The fixed-camera study starts at release, with the tile already face up.
// Its coordinates are table units (backing pixels), z measured from the felt.
export const contact = .8;

function ease(t, bonus) {
  const [a,b,c,d] = bonus ? [.25,.48,.4,.78] : [.20,.65,.25,1];
  const cubic = (u, v, w) => 3*u*(1-u)*(v*(1-u)+u*w) + u*u*u;
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low+high)/2;
    if (cubic(mid,a,c) < t) low = mid;
    else high = mid;
  }
  return cubic((low+high)/2,b,d);
}

function rotate(seat, x, y) {
  switch (seat) {
    case 1: return [y,-x];
    case 2: return [-x,-y];
    case 3: return [-y,x];
    default: return [x,y];
  }
}

export function sampleFlight(tile, from, t, height, bonus, yaw = 1) {
  if (t >= 1) return tile;
  const { seat } = tile;
  const u = t <= 0 ? 0 : ease(t, bonus);
  const descent = Math.min(1,t/contact);
  const lift = height*(1-descent)*(1+3*descent);
  const along = 1-Math.max(0,1-u*(seat === 2 ? 1.70 : 1.46))**2.2;
  const across = u*(.4+.6*u);
  const [dx,dy] = rotate((4-seat)%4,from.x-tile.x,from.y-tile.y);
  const [x,y] = rotate(seat, dx*(1-along), dy*(1-across));
  return {
    ...tile, x:tile.x+x, y:tile.y+y+(seat === 3 ? .86*lift*Math.min(1,t*5) : 0),
    z:tile.z+lift, angle:tile.angle+yaw*[3.4,-3,3.1,-3.6][seat]*(1-u),
  };
}

export function project(model, x, y, z) {
  const { f, pitch, cx, cy, stretchY = 1, zOrigin = 0 } = model.camera;
  const c = Math.sin(pitch*Math.PI/180), s = Math.cos(pitch*Math.PI/180);
  const k = f/(f-c*y-s*(z-zOrigin));
  return [cx+x*k, cy+stretchY*(s*y-c*(z-zOrigin))*k];
}

function axes(t) {
  const a = t.angle*Math.PI/180, x = Math.cos(a), y = Math.sin(a);
  return [[x,y],[-y,x]];
}

// Same order of rotations as the solid model. These corners also define
// the shadows, damage rectangles and accessible overlay positions.
export function corners(model, t, faceOnly = false, inset = 0) {
  const [u,v] = axes(t);
  const U = t.U ?? model.U;
  const tip = (t.tip || 0) * Math.PI / 180;
  const co = Math.cos(tip), si = Math.sin(tip);
  const points = [];
  for (const h of faceOnly ? [.5] : [-.5, .5]) for (const q of [-1,1]) for (const p of [-1,1]) {
    const along = U * p * (.5 - inset), depth = U * q * (model.A / 2 - inset);
    const height = h * U * model.T, across = depth * co - height * si;
    points.push([t.x + u[0]*along + v[0]*across, t.y + u[1]*along + v[1]*across,
      t.z + depth * si + height * co]);
  }
  return points;
}

export function bounds(model, t, faceOnly = false) {
  let x0=Infinity, y0=Infinity, x1=-Infinity, y1=-Infinity;
  for (const point of corners(model, t, faceOnly)) {
    const [x,y] = project(model, ...point);
    x0 = Math.min(x0,x); x1 = Math.max(x1,x);
    y0 = Math.min(y0,y); y1 = Math.max(y1,y);
  }
  return { x0,y0,x1,y1 };
}

// Check the entire footprint, including a sideways declaration. The flight
// stays below one tile thickness, so separation in the table plane matters.
export function separate({U,A}, a, b) {
  const dx = a.x-b.x, dy = a.y-b.y;
  if (Math.abs(dx)>2*U || Math.abs(dy)>2*U) return true;
  const l=axes(a), r=axes(b);
  const radius=([u,v],x,y)=>.5*U*(Math.abs(u[0]*x+u[1]*y)+A*Math.abs(v[0]*x+v[1]*y));
  return [...l,...r].some(([x,y])=>Math.abs(dx*x+dy*y)>=radius(l,x,y)+radius(r,x,y)-1e-6);
}

export function planFlight(model, tiles, tile, {lift}, bonus, inside) {
  const {U} = model;
  // Start on the caller's side of this row. Reduce the reach before
  // reducing the lift. Never use a concealed tile's position as input.
  const nearby = tiles.filter(p=>p!==tile && Math.hypot(p.x-tile.x,p.y-tile.y)<6*U);
  for (const [travel, turn, rise] of [[3,1,1],[2,1,1],[1,1,1],[.5,0,.65],[.2,0,.25]]) {
    const [dx,dy] = rotate(tile.seat,0,travel*U);
    const from = {x:tile.x+dx,y:tile.y+dy};
    const pose = t=>sampleFlight(tile, from, t, lift*U*rise, bonus, tile.sideways?0:turn);
    let clear = true;
    for (let j=0;j<=40 && clear;j++) {
      const p = pose(j/40);
      clear = inside(bounds(model,p)) && nearby.every(q=>separate(model,p,q));
    }
    if (clear) return pose;
  }
  // Leave a crowded corner in place. The contact cue is still delivered.
  return null;
}
