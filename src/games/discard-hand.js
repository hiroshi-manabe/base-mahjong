import { glide } from '../discard-origin.js';
import { createHandHooks } from './render-hooks.js';
import { discardHandImages, resolveDiscardHand } from './discard-hand-options.js';

// Coordinates are local CSS pixels, independent of the backing buffer and
// of the optional downscaled physical table. The artist paints facing up.
const directions = [[0,1],[1,0],[0,-1],[-1,0]];
const angles = [0,-90,180,90];

export function handFrame(seat, phase, progress, tileX, tileY, tileWidth, angle = 0) {
  const [dx,dy] = directions[seat];
  const reach = phase === 'reach';
  const out = phase === 'flight' ? 0 : glide(reach ? 1-progress : progress);
  const distance = out * (reach ? 4 : 6);
  const side = distance * .32 + out * (1-out);
  return {
    phase, progress, tileX, tileY, tileWidth,
    x:tileX + (dx*distance + dy*side)*tileWidth,
    y:tileY + (dy*distance - dx*side)*tileWidth,
    angle:angles[seat] + angle + 7*out,
    opacity:1-glide((out-.4)/.6),
  };
}

function artwork(spec, images) {
  if (!spec || !spec.opacity) return;
  const base = images.get(spec.image);
  if (!base) return;
  // Freeze the choice for this entire throw, including an optional missing pose.
  const poses = {};
  for (const [name,path] of Object.entries(spec.poses)) poses[name] = images.get(path) ?? base;
  return (ctx, { phase, progress, x, y, angle, tileWidth, opacity }) => {
    const holding = phase === 'flight' || (phase === 'reach' ? progress === 1 : progress === 0);
    const image = poses[holding ? 'grip' : phase];
    const width = spec.width * tileWidth;
    const height = width * image.naturalHeight / image.naturalWidth;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle*Math.PI/180);
    ctx.globalAlpha = opacity*spec.opacity;
    if (spec.shadow) {
      const {a,b} = ctx.getTransform();
      const unit = tileWidth * Math.hypot(a,b);
      ctx.shadowColor = 'rgba(2,14,16,.36)';
      ctx.shadowBlur = unit*.32;
      ctx.shadowOffsetY = unit*.22;
    }
    ctx.drawImage(image,-width*spec.grip[0],-height*spec.grip[1],width,height);
    ctx.restore();
  };
}

export function mountDiscardHands(table, config, entries, settings, signal) {
  const images = new Map();
  for (const path of discardHandImages(config)) {
    const image = new Image();
    image.src = import.meta.env.BASE_URL + path;
    image.decode().then(() => {
      if (!signal.aborted && image.naturalWidth && image.naturalHeight) images.set(path,image);
    }).catch(() => {});
  }
  const start = createHandHooks(entries,signal,settings);
  return (data,origin,dwell) => {
    const spec = resolveDiscardHand(config,data.seat,data.characterId);
    const draw = artwork(spec,images);
    const paint = start(data);
    if (!draw && !paint) return;
    return overlay(table,signal,origin,dwell,spec?.angle,draw,paint);
  };
}

function overlay(table, owner, origin, dwell, angle, draw, custom) {
  const root = table.getBoundingClientRect();
  if (!root.width || !root.height || owner.aborted) return;
  const scale = Math.min(devicePixelRatio, 2, 2048/Math.max(root.width,root.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(root.width*scale);
  canvas.height = Math.ceil(root.height*scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = 'discard-hand';
  canvas.setAttribute('aria-hidden','true');
  canvas.dataset.seat = origin.seat;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:8;pointer-events:none';
  table.append(canvas);
  ctx.scale(canvas.width/root.width,canvas.height/root.height);
  const life = new AbortController();
  const {signal} = life;
  let endPhase, x=origin.x, y=origin.y, width=origin.width;
  function stop() {
    if (signal.aborted) return;
    life.abort();
    canvas.remove();
    endPhase?.();
  }
  owner.addEventListener('abort',stop,{signal});
  window.addEventListener('resize',() => {
    const rect = table.getBoundingClientRect();
    if (rect.width !== root.width || rect.height !== root.height ||
        rect.left !== root.left || rect.top !== root.top) stop();
  },{signal});
  document.addEventListener('visibilitychange',stop,{signal});
  canvas.addEventListener('contextlost',stop,{signal});

  function render(phase,t) {
    if (signal.aborted) return;
    if (document.hidden || !canvas.isConnected) return stop();
    const f = handFrame(origin.seat,phase,t,x-root.left,y-root.top,width,angle);
    if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase;
    ctx.clearRect(0,0,root.width,root.height);
    // drawDefault is only valid inside this paint call. If a module fails
    // after drawing, remove its partial pixels before the Level 1 fallback.
    let active = true;
    const drawDefault = () => { if (active) draw?.(ctx,f); };
    try {
      if (custom) {
        if (custom(ctx,Object.freeze({...f,drawDefault}))) return;
        custom = null;
        ctx.clearRect(0,0,root.width,root.height);
        if (!draw) return stop();
      }
      drawDefault();
    } catch { stop(); }
    finally { active = false; }
  }

  // Only the two unladen movements have their own clock. During the throw
  // the renderer supplies the actual pose, including easing and call pauses.
  function move(phase,ms) {
    if (signal.aborted) return;
    return new Promise(resolve => {
      const start = performance.now();
      let frame;
      function finish() {
        endPhase = null;
        clearTimeout(timeout);
        cancelAnimationFrame(frame);
        resolve();
      }
      endPhase = finish;
      // A busy, visible tab can miss the whole reach. Paint its endpoint
      // and hand off to the tile clock. Only an actual abort removes it.
      const timeout = setTimeout(() => step(1),ms+100);
      function tick() {
        step(Math.min(1,(performance.now()-start)/ms));
      }
      function step(t) {
        render(phase,t);
        if (signal.aborted) return;
        if (t < 1) frame = requestAnimationFrame(tick);
        else finish();
      }
      step(0);
    });
  }
  return {
    stop,
    get stopped() { return signal.aborted; },
    reach: () => move('reach',Math.min(165,dwell)),
    flight(t,cx,cy,short) {
      x=cx; y=cy;
      width = origin.width + (short-origin.width)*glide(t/.8);
      render('flight',t);
    },
    release: () => move('release',Math.min(230,dwell*1.35)),
  };
}
