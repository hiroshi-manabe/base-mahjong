import { liftAt, rackSwapAt } from '../discard-origin.js';

// The short final approach in the fixed-camera study starts face up.
// Its coordinates are table units (backing pixels), z measured from the felt.
export const contact = .8;

// Opponent racks follow the eased pose. The player's DOM rack instead
// refills the selected slot on the original clock. Even a very slow hook
// must finish the lift before that swap, without jumping at the deadline.
export function flightProgress(t, last, extension, playerHold) {
  if (!extension || t<=0 || t>=contact) return t;
  const minimum = playerHold ? liftAt*Math.min(1,t/rackSwapAt)**2 : 0;
  return Math.min(contact-1e-6, Math.max(last,minimum,contact*extension.ease(t/contact)));
}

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

// Round the onset of the left seat's projection correction. The original
// ramp moved at 5 units per beat, then stopped abruptly at .2. Integrate
// a smooth deceleration over .1 to .3 and ease the correction out at touch.
function sideShift(t) {
  const u = (t-.1)/.2;
  const rise = u<0 ? t*5 : u>1 ? 1 : .5+u-u*u*u*(1-u/2);
  return rise*smoothStep((contact-t)/.05);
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
    ...tile, x:tile.x+x, y:tile.y+y+(seat === 3 ? .86*lift*sideShift(t) : 0),
    z:tile.z+lift, angle:tile.angle+yaw*[3.4,-3,3.1,-3.6][seat]*(1-u),
  };
}

export function project(model, x, y, z) {
  const { f, pitch, cx, cy, stretchY = 1, zOrigin = 0 } = model.camera;
  const c = Math.sin(pitch*Math.PI/180), s = Math.cos(pitch*Math.PI/180);
  const k = f/(f-c*y-s*(z-zOrigin));
  return [cx+x*k, cy+stretchY*(s*y-c*(z-zOrigin))*k];
}

// Intersect the screen ray with a horizontal plane in the current camera.
export function unproject(model, x, y, z) {
  const { f, pitch, cx, cy, stretchY = 1, zOrigin = 0 } = model.camera;
  const c = Math.sin(pitch*Math.PI/180), s = Math.cos(pitch*Math.PI/180);
  const run = (y-cy)/stretchY;
  const v = (run*f+(f*c-s*run)*(z-zOrigin))/(s*f+c*run);
  return [(x-cx)*(1-(c*v+s*(z-zOrigin))/f), v];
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

// The low approach and the pause before a call share the same obstacles.
// At this point the rack swap has finished. Include every settled rack
// and its melds, particularly the inner row of a two-tier kan.
export function landingZone({layout,model}, opponents) {
  const regions = opponents.map(t => bounds(model,t));
  const {scale, W, H} = model;
  const wall = layout.wall;
  return ({x0,x1,y0,y1})=>{
    if (x0<0 || x1>W || y0<0 || y1>H) return false;
    if (regions.some(r => r.x0<x1 && r.x1>x0 && r.y0<y1 && r.y1>y0)) return false;
    if (!wall) return true;
    const inset = scale*Math.max(wall.inside(y0/scale),wall.inside(y1/scale));
    return x0>=inset && x1<=W-inset && y0>=wall.far*scale && y1<=wall.near*scale;
  };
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
  // reducing the lift. The preceding carry joins this collision-free leg.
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

// Stop on the felt, a little short of the slot, only when both the
// approach and the final straight slide fit. The slot itself never moves.
export function planCallPause(model, tiles, tile, motion, bonus, inside) {
  const others = tiles.filter(t => t !== tile);
  for (const gap of [.32, .16]) {
    const [dx,dy] = rotate(tile.seat,0,gap*model.U);
    const rest = { ...tile, x:tile.x+dx, y:tile.y+dy };
    const slide = t => {
      if (t <= 0) return rest;
      if (t >= 1) return tile;
      const remaining = smoothStep(1-t);
      return { ...tile, x:tile.x+dx*remaining, y:tile.y+dy*remaining };
    };
    let clear = true;
    for (let i=0; i<=16 && clear; i++) {
      const p = slide(i/16);
      clear = inside(bounds(model,p)) && others.every(q=>separate(model,p,q));
    }
    if (!clear) continue;
    const flight = planFlight(model,others,rest,motion,bonus,inside);
    if (flight) return { rest, flight, slide };
  }
  return null;
}

// Quintic interpolation has zero velocity and acceleration at both ends.
// Overlap the axes so clearing the rack does not stop the whole tile.
export function smoothStep(t) {
  return t <= 0 ? 0 : t >= 1 ? 1 : t*t*t*(10+t*(6*t-15));
}

// A quintic joining a rest point to a moving endpoint with velocity 1
// and zero acceleration at both ends. Reverse it for the final slide.
function enter(t, duration, distance) {
  const u = Math.max(0,t/duration);
  return distance*smoothStep(u)-duration*u*u*u*(1-u)*(4-3*u);
}

// At liftAt the lowest corner clears the highest obstacle. Keep rising
// as the sideways carry starts. Begin the low approach during the carry,
// while the full tile is still above the wall, and touch down at contact.
export const approach = .56;
export function planRelease(model, source, landing, clearance = 2 * model.T * model.U, wall = true, farWallY = wall ? -Infinity : Infinity) {
  const end = landing(0);
  const U = source.U ?? model.U;
  const rackTop = Math.max(...corners(model,source).map(p=>p[2]));
  const safe = Math.max(clearance,rackTop,U*model.A) + Math.max(U,model.U) * (Math.hypot(model.A,model.T) / 2 + .08);
  // Scale the arc to clear at liftAt rather than pausing at that height.
  // The descent begins before the carry ends, still above the wall.
  const peak = .24, runIn = .38, descent = .44;
  const high = source.z+(safe-source.z)/smoothStep(liftAt/peak);
  const floor = model.camera.zOrigin ?? model.U*model.T/2;
  // The far upright can move straight inward as it rises, but must
  // stay behind the wall until the lowest corner clears both tiers.
  const top = source.seat===2
    ? unproject(model,0,2,high+U*model.A/2)[1]+U*model.T/2 : -Infinity;
  const inset = Math.max(0,Math.min(top,farWallY-U*model.T/2)-source.y);
  // A late row can put the start of the low leg too high in the image
  // when approached from above. Allow half a width for the turning tip.
  const pull = Math.max(0,top+model.U/2-end.y);
  const mix = (a,b,t) => a+(b-a)*t;
  return t => {
    if (t <= 0) return source;
    if (t >= contact) return landing(1-enter(1-t,1-contact,1-contact));
    const lift = smoothStep(t/peak);
    const travel = smoothStep((t-liftAt)/(approach-liftAt));
    const drop = smoothStep((t-descent)/(contact-descent));
    // Quadratic Bézier in the seat's axes. Its control point is 3/4
    // across the rack, 1/4 inward and 1/4 tile width above the chord.
    // Time, roll and tilt keep the same smooth endpoint derivatives.
    const bend = .5*travel*(1-travel);
    const z = mix(mix(source.z,high,lift)+U*bend,floor,drop);
    // Join the verified approach while still aloft. Use the same
    // horizontal velocity on both sides of contact, without rebounding.
    const p = landing(enter(t-runIn,contact-runIn,contact));
    // The near rack would appear to reverse as z falls. Keep the
    // projected target steady, releasing that correction smoothly before
    // the lower rim reaches the height of adjacent river faces.
    let {x,y} = p;
    const align = smoothStep(drop*(high-floor)/(high-1.5*model.T*model.U));
    if (pull) y += pull*(1-align);
    if (source.seat===0 && !wall) {
      const near = unproject(model,...project(model,x,y,end.z),high);
      x = mix(near[0],x,align);
      y = mix(near[1],y,align);
    }
    if (t >= approach) return { ...p, x, y, z };
    const turn = (p.angle-source.angle+540)%360-180;
    const extra = source.seat%2 ? -bend : bend;
    return { ...p,
      x:mix(source.x,x,travel+extra), y:mix(source.y+inset*lift,y,travel-extra), z,
      U:mix(U,model.U,travel), tip:source.tip*(1-travel),
      angle:source.angle+turn*travel, turning:true,
    };
  };
}
