import { alignAt, discardMotion, dropHeights, rackSwapAt, smoothStep } from '../discard-motion.js';

// Author easing can alter the carry. Reserve the actual drop and keep
// the player's DOM rack clear before it switches on its own clock.
export function flightProgress(t, last, extension, playerHold) {
  if (!extension || t<=0 || t>=alignAt) return t;
  const minimum = playerHold ? clearAt*Math.min(1,t/rackSwapAt)**2 : 0;
  return Math.min(alignAt, Math.max(last,minimum,alignAt*extension.ease(t/alignAt)));
}

function rotate(seat, x, y) {
  switch (seat) {
    case 1: return [y,-x];
    case 2: return [-x,-y];
    case 3: return [-y,x];
    default: return [x,y];
  }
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

// Reserve the pause and the short slide in front of a call.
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

// Check a slide at felt height, including a sideways declaration.
export function separate({U,A}, a, b) {
  const dx = a.x-b.x, dy = a.y-b.y;
  if (Math.abs(dx)>2*U || Math.abs(dy)>2*U) return true;
  const l=axes(a), r=axes(b);
  const radius=([u,v],x,y)=>.5*U*(Math.abs(u[0]*x+u[1]*y)+A*Math.abs(v[0]*x+v[1]*y));
  return [...l,...r].some(([x,y])=>Math.abs(dx*x+dy*y)>=radius(l,x,y)+radius(r,x,y)-1e-6);
}

// Stop on the felt, a little short of the slot, only when both the
// approach and the final straight slide fit. The slot itself never moves.
export function planCallPause(model, tiles, tile, inside) {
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
    if (clear) return { rest, slide };
  }
  return null;
}

// A standing rack has no gap between copies. The model study left 1.3%
// between them. Hold lateral travel for the first fraction of a millimetre
// until the turning lower edge clears the adjacent crowns.
const clearAt = .21;
const flatAt = .682;
const mix = (a,b,u) => a+(b-a)*u;

// In the flat part of the flight the centre travels on a line, with a
// constant footprint. Intersect that line with the four separating axes of
// each taller obstacle to find when the last part of the wall is behind us.
function exitFraction(model, from, target, obstacle) {
  const [u,v] = axes(target), [a,b] = axes(obstacle);
  const extent = ([x,y],axis) => Math.abs(x*axis[0]+y*axis[1]);
  const size = obstacle.U ?? model.U;
  const angle = (obstacle.tip || 0)*Math.PI/180;
  const length = Math.abs(Math.cos(angle))*model.A+Math.abs(Math.sin(angle))*model.T;
  let lo=0, hi=1;
  for (const axis of [a,b,u,v]) {
    const reach = (size*(extent(a,axis)+length*extent(b,axis))+
      model.U*(extent(u,axis)+model.A*extent(v,axis)))/2;
    const d = (from.x-obstacle.x)*axis[0]+(from.y-obstacle.y)*axis[1];
    const step = (target.x-from.x)*axis[0]+(target.y-from.y)*axis[1];
    if (Math.abs(step)<1e-8) {
      if (Math.abs(d)>=reach) return 0;
    } else {
      const x=(-reach-d)/step, y=(reach-d)/step;
      lo=Math.max(lo,Math.min(x,y));
      hi=Math.min(hi,Math.max(x,y));
      if (lo>=hi) return 0;
    }
  }
  return hi;
}

export function planRelease(model, source, target, {lift=.3, obstacles=[], farWallY=Infinity}={}) {
  const {A,T,U} = model;
  const width = source.U ?? U;
  const depth = U*T, over = depth*dropHeights;
  const yaw = (target.angle-source.angle+540)%360-180;
  const radius = Math.max(width,U)*Math.hypot(A,T)/2;
  const rack = Math.max(...corners(model,source).map(p=>p[2]));
  const tall = [];
  let ceiling = Math.max(rack,depth);
  for (const tile of obstacles) {
    const top = tile.z + (tile.U ?? U)*(tile.tip===-90 ? A : T)/2;
    if (top<=depth+1e-6) continue;
    ceiling=Math.max(ceiling,top);
    tall.push(tile);
  }
  const safe = ceiling+radius+.01*U;
  const high = Math.max((2.34 + (lift-.3))*U, target.z+over,
    source.z+(safe-source.z)/discardMotion(clearAt).lift);
  // A high far rack can touch the upper edge. Move it inward only as
  // needed to fit the projection, remaining behind a two-tier wall.
  const edge = source.seat===2 ? unproject(model,0,2,high+radius)[1]+radius : -Infinity;
  const tilt = discardMotion(clearAt).tip*Math.PI/2;
  const reach = width*(T*Math.cos(tilt)+A*Math.sin(tilt))/2;
  const inset = Math.max(0, Math.min(edge,farWallY-reach)-source.y);
  const from = {x:source.x,y:source.y+inset};
  const exit = tall.reduce((end,t)=>Math.max(end,exitFraction(model,from,target,t)),0);
  // Delay descent over a tall wall instead of increasing the peak near
  // the screen edge. Once clear, rejoin the same one-thickness drop.
  const descent = high-target.z-over;
  const delay = exit*descent > high-safe && exit < 1;
  return t => {
    if (t<=0) return source;
    if (t>=1) return target;
    const {lift:rise,carry,tip,lower} = discardMotion(t);
    const free = smoothStep((t-clearAt)/.04);
    const run = free*carry;
    const turn = smoothStep((t-clearAt)/(flatAt-clearAt));
    const drop = descent*run+over*lower;
    const z = mix(source.z,high,rise) - (delay
      ? mix((high-safe)*run,drop,smoothStep((run-exit)/(1-exit))) : drop);
    return {...target,x:mix(source.x,target.x,run),y:mix(source.y+inset*rise,target.y,run),z,
      U:mix(width,U,turn), tip:(source.tip || 0)*(1-tip),
      angle:source.angle+yaw*turn,turning:t<flatAt};
  };
}
