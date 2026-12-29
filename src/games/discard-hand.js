import { glide } from '../discard-origin.js';
import { createHandHooks } from './render-hooks.js';
import { discardHandImages, resolveDiscardHand } from './discard-hand-options.js';
import { gestureFrames, handFrame, handTargets } from './action-hand.js';
export { handFrame };

function artwork(spec, images) {
  if (!spec || !spec.opacity) return;
  const base = images.get(spec.image);
  if (!base) return;
  // Freeze the choice for this entire action, including an optional missing pose.
  const poses = {};
  for (const [name,path] of Object.entries(spec.poses)) poses[name] = images.get(path) ?? base;
  return (ctx, { phase, progress, x, y, angle, tileWidth, opacity, side }) => {
    const holding = phase === 'flight' || phase === 'contact' || (phase === 'reach' ? progress === 1 : progress === 0);
    const image = poses[holding ? 'grip' : phase];
    const width = spec.width * tileWidth;
    const height = width * image.naturalHeight / image.naturalWidth;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle*Math.PI/180);
    if (side === 'left') ctx.scale(-1,1);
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

export function mountTableHands(table, options, settings, signal) {
  const images = new Map();
  const hands = {};
  for (const {key,config,painters} of options) {
    for (const path of discardHandImages(config)) {
      if (images.has(path)) continue;
      images.set(path,null);
      const image = new Image();
      image.src = import.meta.env.BASE_URL + path;
      image.decode().then(() => {
        if (!signal.aborted && image.naturalWidth && image.naturalHeight) images.set(path,image);
      }).catch(() => {});
    }
    const start = createHandHooks(painters,signal,settings);
    hands[key] = (data,source,dwell) => {
      const spec = resolveDiscardHand(config,data.seat,data.characterId);
      const draw = artwork(spec,images);
      const paint = start(data);
      if (!draw && !paint) return;
      const targets = data.action && handTargets(table,data,source);
      if (data.action && !targets) return;
      return overlay(table,signal,data,targets || source,dwell,spec?.angle ?? 0,draw,paint);
    };
  }
  return hands;
}

function overlay(table, owner, data, origin, dwell, angle, draw, custom) {
  const desktop = table.querySelector('#felt')?.hasAttribute('data-perspective');
  const root = table.getBoundingClientRect();
  if (!root.width || !root.height || owner.aborted) return;
  const scale = Math.min(devicePixelRatio, 2, 2048/Math.max(root.width,root.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(root.width*scale);
  canvas.height = Math.ceil(root.height*scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = data.action ? 'action-hand' : 'discard-hand';
  if (data.action) canvas.dataset.action = data.action;
  canvas.setAttribute('aria-hidden','true');
  canvas.dataset.seat = data.seat;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:8;pointer-events:none';
  table.append(canvas);
  ctx.scale(canvas.width/root.width,canvas.height/root.height);
  const life = new AbortController();
  const {signal} = life;
  let endPhase;
  const flight = data.action ? null : {x:origin.x,y:origin.y,width:origin.width};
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
    const frames = data.action ? gestureFrames(data,origin,phase,t,angle,desktop)
      : [handFrame(data.seat,phase,t,flight.x-root.left,flight.y-root.top,flight.width,angle)];
    if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase;
    ctx.clearRect(0,0,root.width,root.height);
    // If either wrist fails, clear the whole pair and repaint both with
    // the same default. A callback cannot retain a live drawing closure.
    try {
      if (custom) {
        const ok = frames.every(f => {
          let active = true;
          const drawDefault = () => { if (active) draw?.(ctx,f); };
          try { return custom(ctx,Object.freeze({...f,drawDefault})); }
          finally { active = false; }
        });
        if (ok) return;
        custom = null;
        ctx.clearRect(0,0,root.width,root.height);
        if (!draw) return stop();
      }
      for (const f of frames) draw(ctx,f);
    } catch { stop(); }
  }

  // During a reveal sample the actual turn clock. During the throw
  // the renderer supplies the actual pose, including easing and call pauses.
  function move(phase,ms,animation) {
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
        const elapsed = animation ? animation.currentTime ?? ms : performance.now()-start;
        step(Math.min(1,Math.max(0,elapsed/ms)));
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
  if (data.action) return {
    stop,
    async place(ms) {
      await move('reach',ms*.35);
      await move('contact',ms*.3);
      await move('release',ms*.35);
      stop();
    },
    async turn(reveal, cancel) {
      if (cancel?.aborted) return stop();
      cancel?.addEventListener('abort',stop,{signal});
      await move('reach',110);
      if (owner.aborted || cancel?.aborted) return stop();
      // Even if the optional art failed or was removed by a resize the
      // table still has to turn the real tiles and finish the declaration.
      const animation = reveal();
      if (animation) await move('contact',animation.effect.getTiming().duration,animation);
      await move('release',135);
      stop();
    },
  };
  return {
    stop,
    get stopped() { return signal.aborted; },
    reach: () => move('reach',Math.min(165,dwell)),
    flight(t,cx,cy,short) {
      flight.x=cx; flight.y=cy;
      flight.width = origin.width + (short-origin.width)*glide(t/.8);
      render('flight',t);
    },
    release: () => move('release',Math.min(230,dwell*1.35)),
  };
}
