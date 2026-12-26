import './river-view.css';
import { riverPieces } from '../desktop-layout.js';
import { currentRiverLayout } from '../river-layout.js';
import { tileSurface } from '../games/tile-material.js';
import { resolveRendering } from '../games/render-options.js';
import { createCompositor, spriteKey } from './compositor.js';
import { wallTiles } from './wall.js';
import { rackFrame, opponentTiles } from './rack.js';
import { playerPainter } from './player.js';
import { bounds, contact, planFlight } from './flight.js';

// Reuse the game's already decoded, embedded engravings. No second download
// or generated sheet. Only an explicit replacement gives z5 an ink cell.
function marks() {
  const faces = [...document.querySelectorAll('#tile-atlas symbol > image')];
  if (faces.length !== (tileSurface?.marks.has('z5') ? 37 : 36)) throw Error('Incomplete tile atlas');
  const codes = faces.map(image => image.parentNode.id);
  const sheet = document.createElement('canvas');
  sheet.width = 240;
  sheet.height = faces.length * 320;
  const ctx = sheet.getContext('2d', {willReadFrequently:true});
  faces.forEach((face,i) => ctx.drawImage(face,0,i*320,240,320));
  const bytes = ctx.getImageData(0,0,sheet.width,sheet.height).data;
  sheet.width = 0;
  for (let i=0; i<faces.length; i++) {
    const stride = 240*320*4;
    if (!bytes.subarray(i*stride,(i+1)*stride).some(x=>x)) throw Error('Empty engraving');
  }
  return {bytes,codes,marks:tileSurface?.marks};
}

function layer(ground, model, role) {
  const canvas = document.createElement('canvas');
  canvas.className = 'physical-' + role;
  canvas.setAttribute('aria-hidden','true');
  canvas.width = model.W;
  canvas.height = model.H;
  canvas.style.cssText = 'left:-'+model.camera.cx/model.scale+'px;top:-'+model.camera.cy/model.scale+
    'px;width:'+model.W/model.scale+'px;height:'+model.H/model.scale+'px';
  const ctx = canvas.getContext('2d',{willReadFrequently:role==='river'});
  if (!ctx) throw Error('Canvas unavailable');
  ground.prepend(canvas);
  return ctx;
}

function scene(felt, layout, options, back, ground, ink) {
  const w = felt.clientWidth, h = felt.clientHeight;
  // Limit both axes on narrow portrait tables. Choose resolution before a
  // hand starts, independently of tile count and devicePixelRatio.
  const scale = Math.min(1,options.maxWidth/Math.max(w,h));
  const U = layout.width*scale, T = layout.thickness;
  const model = {
    W:Math.round(w*scale), H:Math.round(h*scale), U, T, A:layout.aspect, S:options.samples, scale,
    camera:{ cx:w*scale/2, cy:layout.cy*scale, f:layout.focal*scale, pitch:layout.pitch*180/Math.PI,
      stretchY:layout.stretchY, zOrigin:U*T/2 },
    material:{ ...(tileSurface?.material ?? options.material), back }, light:options.light,
    textures:tileSurface?.textures, customWhite:tileSurface?.marks.has('z5'),
  };
  const paint = createCompositor(model,ink.bytes,ink.codes);
  const ctx = layer(ground,model,'river');
  return {layout,back,surface:tileSurface,model,ctx,paint,tiles:[],racks:rackFrame(layout,model)};
}

function readTiles(ground, {layout,model}, muted) {
  const tiles = [];
  for (let seat=0;seat<4;seat++) {
    const faces = [...ground.querySelectorAll('.river-anchor.seat-'+seat+' .mj-tile')];
    const declaration = faces.findIndex(t=>t.classList.contains('mj-tile--sideways'));
    const slots = riverPieces(layout,seat,declaration);
    faces.forEach((node,i)=>{
      const {center, u, sideways} = slots[i];
      tiles.push({
        seat, sideways, code:node.dataset.face, angle:Math.atan2(u[1],u[0])*180/Math.PI,
        x:center[0]*model.scale, y:center[1]*model.scale, z:model.camera.zOrigin,
        muted:muted && node.classList.contains('tsumogiri'), called:node.classList.contains('called-discard'),
      });
    });
  }
  return tiles;
}

// Include departed poses when a tile is called. A full repaint is only
// needed on initial load, new projection, finish change or loss of context.
function difference(before, after) {
  const changed = [];
  const keys = t => spriteKey(t) + '/' + t.opacity;
  const prior = new Map(before.map(t=>[keys(t),t]));
  for (const t of after) if (!prior.delete(keys(t))) changed.push(t);
  return changed.concat([...prior.values()]);
}

function area(model, poses) {
  const boxes = poses.map(t=>bounds(model,t));
  // The penumbra, offset shadow and anti-aliased contour can extend well
  // beyond the projected body during the highest part of a throw.
  const pad = Math.ceil(Math.max(model.U,...poses.map(t=>t.U??0))*1.45 + 34*model.scale);
  const x = Math.max(0,Math.floor(Math.min(...boxes.map(b=>b.x0)))-pad);
  const y = Math.max(0,Math.floor(Math.min(...boxes.map(b=>b.y0)))-pad);
  const right = Math.min(model.W,Math.ceil(Math.max(...boxes.map(b=>b.x1)))+pad);
  const bottom = Math.min(model.H,Math.ceil(Math.max(...boxes.map(b=>b.y1)))+pad);
  return [x,y,right-x,bottom-y];
}

function inside({layout,model}) {
  const {scale, W, H} = model;
  const wall = layout.wall;
  return ({x0,x1,y0,y1})=>{
    if (x0<0 || x1>W || y0<0 || y1>H) return false;
    if (!wall) return true;
    const inset = scale*Math.max(wall.inside(y0/scale),wall.inside(y1/scale));
    return x0>=inset && x1<=W-inset && y0>=wall.far*scale && y1<=wall.near*scale;
  };
}

function animate(view, active, pose, box, duration, extension, onContact) {
  const {ctx,tiles,model,paint} = view;
  const ground = ctx.canvas.parentNode;
  const overlay = extension && layer(ground,model,'effect');
  let done, id, start, stopped = false, last = 0;
  const finished = new Promise(resolve=>{done=resolve;});
  const clean = ()=>{
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(id);
    ground.removeAttribute('data-flight');
    overlay?.canvas.remove();
    done();
  };
  function frame(t) {
    // An authored easing can change speed in flight. It cannot move contact
    // earlier, reverse direction, skip the release, or override the landing.
    if (extension && t>0 && t<contact)
      t = Math.min(contact-1e-6, Math.max(last,contact*extension.ease(t/contact)));
    const landed = last<contact && t>=contact;
    last = t;
    const moving = pose(t);
    paint(ctx,tiles,box,active,moving);
    if (landed) onContact();
    if (overlay) {
      const {x0,y0,x1,y1} = bounds(model,moving,true);
      overlay.clearRect(0,0,model.W,model.H);
      extension.paint(overlay,{progress:t,x:(x0+x1)/2,y:(y0+y1)/2,width:x1-x0,height:y1-y0});
    }
  }
  const cancel = ()=>{
    if (stopped) return;
    try { paint(ctx,tiles,box); }
    catch { view.fail(); }
    finally { clean(); }
  };
  function tick() {
    if (stopped) return;
    const t = (performance.now()-start)/duration;
    if (t>=1 || document.hidden || !ground.isConnected) return cancel();
    try { frame(t); id=requestAnimationFrame(tick); }
    catch { clean(); view.fail(); }
  }
  ground.setAttribute('data-flight','');
  try {
    frame(0);
    start = performance.now();
    id = requestAnimationFrame(tick);
  } catch (error) { clean(); throw error; }
  return {finished,cancel,clean};
}

export function mountPhysicalTable(felt, config, startHook, signal) {
  const options = resolveRendering(config);
  const rack = felt.closest('#table').querySelector('#rack');
  const wall = felt.parentNode.querySelector('.tiles-wall');
  let ink, view, movement, failed = false, turn;
  function followTurn() {
    turn = null;
    sync();
  }
  function remove() {
    const old = view;
    view = null;
    if (!old) return;
    cancelAnimationFrame(turn);
    turn = null;
    for (const el of felt.querySelectorAll('[data-physical-rack]')) el.removeAttribute('data-physical-rack');
    rack.removeAttribute('data-physical-player');
    for (const name of ['--meld-aspect','--meld-thickness','--meld-shadow']) rack.style.removeProperty(name);
    for (const el of rack.querySelectorAll('.physical-piece')) el.remove();
    old.ctx.canvas.removeEventListener('contextlost',fail);
    old.ctx.canvas.parentNode?.removeAttribute('data-physical');
    old.ctx.canvas.remove();
  }
  function fail(error) {
    if (!failed) console.warn('Physical table unavailable. Using the standard tiles.', error);
    failed = true;
    observer.disconnect();
    movement?.clean();
    movement = ink = null;
    remove();
  }
  function refresh(throwing) {
    if (failed || signal.aborted) return;
    const ground = felt.querySelector('.ground');
    const layout = currentRiverLayout();
    const back = document.body.style.getPropertyValue('--skin-backing').trim() || options.material.back || '#cc8a39';
    if (movement && !throwing && view && felt.hasAttribute('data-perspective') && view.ctx.canvas.parentNode===ground &&
        layout===view.layout && back===view.back && tileSurface===view.surface) {
      view.pending = true;
      return;
    }
    movement?.cancel();
    movement = null;
    if (!layout || !ground || !felt.hasAttribute('data-perspective')) return remove();
    if (view?.layout!==layout || view.back!==back || view.surface!==tileSurface) {
      if (ink?.marks !== tileSurface?.marks) ink = null;
      remove();
      ink ??= marks();
      view = scene(felt,layout,options,back,ground,ink);
      view.fail = fail;
      view.player = playerPainter(view.model,ink,options.handTilt,fail);
      view.ctx.canvas.addEventListener('contextlost',fail,{once:true});
    }
    if (view.ctx.canvas.parentNode!==ground) ground.prepend(view.ctx.canvas);
    const {ctx,model,paint} = view;
    const rivers = readTiles(ground,view,felt.classList.contains('shade-discards'));
    const opponents = opponentTiles(felt,view);
    const tiles = rivers.concat(opponents,wallTiles(felt,layout,model));
    view.player(rack);
    if (!turn && (rack.querySelector('.hand.turning') || felt.querySelector('.concealed.turning') || opponents.some(t=>t.opacity<1)))
      turn = requestAnimationFrame(followTurn);
    const dirty = difference(view.tiles,tiles);
    view.tiles = tiles;
    if (throwing) {
      const {event,dwell,bonus} = throwing;
      const active = rivers.findLastIndex(t=>t.seat===event.player);
      const target = tiles[active];
      if (target && target.code===event.tile) {
        const duration = Math.min(dwell,options.motion.duration);
        const path = planFlight(model,rivers,target,options.motion,bonus,inside(view));
        if (path && duration>0) {
          const samples = Array.from({length:21},(_,i)=>path(i/20));
          const hooks = startHook({seq:event.seq,player:event.player,tile:event.tile,
            riichi:event.type==='riichi',durationMs:duration});
          // A simultaneous draw or change of wall belongs to the first
          // frame only. Keep the successive repaints local to the throw.
          const still = dirty.filter(t=>t!==target);
          if (still.length) paint(ctx,tiles.filter(t=>t!==target),area(model,still));
          const flight = animate(view,active,path,area(model,samples),duration,hooks,throwing.onContact);
          movement = flight;
          flight.finished.then(()=>{
            if (movement===flight) {
              movement = null;
              if (view?.pending) {
                view.pending = false;
                sync();
              }
            }
          });
        }
      }
    }
    if (!movement && dirty.length) paint(ctx,tiles,area(model,dirty));
    ground.setAttribute('data-physical','');
    return movement;
  }
  function sync(request) {
    try { return refresh(request); }
    catch (error) { fail(error); }
  }
  // The game replaces the ground even when only scores have changed. Keep
  // the backing canvas and reattach it before the next paint.
  const observer = new MutationObserver(()=>sync());
  observer.observe(felt,{childList:true,attributes:true,attributeFilter:['data-perspective','data-dealing','style','class']});
  observer.observe(rack,{childList:true});
  if (wall) observer.observe(wall,{subtree:true,attributes:true,attributeFilter:['hidden','data-indicator']});
  observer.observe(document.body,{attributes:true,attributeFilter:['data-finish','style']});
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    movement?.cancel();
    remove();
  },{once:true});
  sync();
  return (event,dwell,bonus,onContact)=>{
    if (failed || !felt.hasAttribute('data-perspective')) return;
    const animation = sync({event,dwell,bonus,onContact});
    return failed ? undefined : {tile:animation,duration:Math.min(dwell,options.motion.duration)};
  };
}
