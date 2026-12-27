import './river-view.css';
import { riverPieces } from '../desktop-layout.js';
import { currentRiverLayout, enablePlanner } from '../river-layout.js';
import { pausedRiverStyle } from '../river-renderer.js';
import { tileSurface } from '../games/tile-material.js';
import { resolveRendering } from '../games/render-options.js';
import { createCompositor, spriteKey } from './compositor.js';
import { overflowOrder } from './overflow.js';
import { geometryContacts, registerContacts } from '../games/geometry-contacts.js';
import { wallTiles } from './wall.js';
import { rackFrame, opponentTiles } from './rack.js';
import { playerDeparture, playerPainter } from './player.js';
import { bounds, contact, planCallPause, planFlight, planRelease } from './flight.js';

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
  const order = overflowOrder(layout.overflow);
  const paint = createCompositor(model,ink.bytes,ink.codes,order);
  const ctx = layer(ground,model,'river');
  return {layout,back,surface:tileSurface,model,ctx,paint,order,ink,options,tiles:[],racks:rackFrame(layout,model)};
}

function readTiles(ground, {layout,model,order}, muted) {
  const tiles = [];
  for (let seat=0;seat<4;seat++) {
    const faces = [...ground.querySelectorAll('.river-anchor.seat-'+seat+' .mj-tile')];
    const declaration = faces.findIndex(t=>t.classList.contains('mj-tile--sideways'));
    const slots = riverPieces(layout,seat,declaration);
    faces.forEach((node,i)=>{
      const {center, u, sideways} = slots[i];
      const tile = {
        kind:'river', seat, slot:i+1, sideways, layer:order?.river(i), code:node.dataset.face, angle:Math.atan2(u[1],u[0])*180/Math.PI,
        x:center[0]*model.scale, y:center[1]*model.scale, z:model.camera.zOrigin,
        muted:muted && node.classList.contains('tsumogiri'), called:node.classList.contains('called-discard'),
      };
      if (layout.overflow) tile.overlay = node;
      tiles.push(tile);
    });
  }
  return tiles;
}

// CSS paints dora, latest-discard and matching marks above the entire
// canvas. Suppress the rear overlay at authorized contacts. With physical
// depth either body can show through, so neither gets a rectangular wash.
// Cache by public slot, since a score update can replace all the DOM nodes.
function coverOverlays(felt, view, dirty, turning) {
  const {tiles, layout:{overflow, rack}} = view;
  const key = (kind, seat, slot) => kind + '/' + seat + '/' + slot;
  const previous = view.covered;
  if (dirty) view.coverDirty = true;
  if (view.coverDirty && !turning) {
    view.coverDirty = false;
    view.covered = new Set();
    if (tiles.some(t=>(t.kind==='river' && t.slot>overflow.discards) || t.upper>overflow.kans)) {
      for (const {a,b,permitted} of geometryContacts(felt) ?? []) {
        if (!permitted) continue;
        // Both explicit foreground policies paint walls behind other tiles.
        if (overflow.front !== 'depth' && (a.kind === 'wall' || b.kind === 'wall')) continue;
        for (const {kind,seat,slot} of [a,b]) {
          if (kind !== 'wall' && kind !== overflow.front)
            view.covered.add(key(kind,seat,slot));
        }
      }
    }
  }
  if (!previous?.size && !view.covered?.size) return;
  for (const t of tiles) if (t.overlay) {
    const seat = rack.sanma && t.seat===3 ? 2 : t.seat;
    t.overlay.toggleAttribute('data-physical-covered',view.covered.has(key(t.kind,seat,t.slot)));
  }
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

function inside({layout,model}, origin) {
  // The last low approach must clear the departing rack, even when the
  // extra rows of a long river leave less than a tile of open felt.
  const regions = origin?.poses?.filter(Boolean).map(t => bounds(model,t));
  const {scale, W, H} = model;
  const wall = layout.wall;
  return ({x0,x1,y0,y1})=>{
    if (x0<0 || x1>W || y0<0 || y1>H) return false;
    if (regions?.some(r => r.x0<x1 && r.x1>x0 && r.y0<y1 && r.y1>y0)) return false;
    if (!wall) return true;
    const inset = scale*Math.max(wall.inside(y0/scale),wall.inside(y1/scale));
    return x0>=inset && x1<=W-inset && y0>=wall.far*scale && y1<=wall.near*scale;
  };
}

// The drawn tile is kept at the end of the concealed row on a hand
// discard. Move each survivor from its own old position within this row.
function closingRack(tiles, origin) {
  if (!origin?.poses || origin.drawn) return;
  const before = origin.poses.filter((_,i) => i!==origin.index);
  const prior = new Map();
  let i = 0;
  for (const tile of tiles) {
    if (tile.kind!=='rack' || tile.seat!==origin.seat || tile.tip!==-90) continue;
    const from = before[i++];
    if (from && (from.x!==tile.x || from.y!==tile.y)) prior.set(tile,from);
  }
  if (!prior.size) return;
  return t => {
    const k = Math.max(0,Math.min(1,(t-.22)/.68));
    return tiles.map(tile => {
      const old = prior.get(tile);
      if (!old || k===1) return tile;
      if (!k) return old;
      return { ...tile, x:old.x+(tile.x-old.x)*k, y:old.y+(tile.y-old.y)*k, turning:true };
    });
  };
}

function animate(view, active, pose, box, duration, extension, onContact, origin, departure) {
  const {ctx,tiles,model,paint} = view;
  const ground = ctx.canvas.parentNode;
  const row = closingRack(tiles, origin);
  const overlay = extension && layer(ground,model,'effect');
  let done, id, start, stopped = false, last = 0;
  const finished = new Promise(resolve=>{done=resolve;});
  const clean = ()=>{
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(id);
    ground.removeAttribute('data-flight');
    overlay?.canvas.remove();
    departure?.remove();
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
    if (departure && t < .45) {
      if (!t) paint(ctx,tiles.filter((_,i)=>i!==active),box);
      departure.paint(moving,t);
    } else {
      departure?.remove();
      paint(ctx,row?.(t) ?? tiles,box,active,moving);
    }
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

export function mountPhysicalTable(felt, config, startHook, signal, planner) {
  const disablePlanner = enablePlanner(felt, planner, signal);
  const options = resolveRendering(config);
  const rack = felt.closest('#table').querySelector('#rack');
  const wall = felt.parentNode.querySelector('.tiles-wall');
  let ink, view, movement, pause, failed = false, turn;
  function releasePause() {
    if (!pause) return;
    const { slot, original, applied } = pause;
    // A resize may already have projected this slot into another camera.
    if (slot.style.cssText === applied) slot.style.cssText = original;
    slot.removeAttribute('data-call-pause');
    pause = null;
  }
  function track(animation) {
    movement = animation;
    animation.finished.then(()=>{
      if (movement!==animation) return;
      movement = null;
      if (view?.pending) {
        view.pending = false;
        sync();
      }
    });
  }
  function followTurn() {
    turn = null;
    sync();
  }
  function remove() {
    releasePause();
    const old = view;
    view = null;
    if (!old) return;
    old.releaseContacts();
    if (old.layout.overflow)
      for (const t of old.tiles) t.overlay?.removeAttribute('data-physical-covered');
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
    disablePlanner();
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
      view.releaseContacts = registerContacts(felt,()=>view.ctx.canvas.isConnected ? view : null);
      view.fail = fail;
      view.player = playerPainter(view.model,ink,options,fail);
      view.ctx.canvas.addEventListener('contextlost',fail,{once:true});
    }
    if (view.ctx.canvas.parentNode!==ground) ground.prepend(view.ctx.canvas);
    const {ctx,model,paint} = view;
    const rivers = readTiles(ground,view,felt.classList.contains('shade-discards'));
    if (pause && (throwing || !ground.contains(pause.slot))) releasePause();
    if (pause) rivers[pause.active] = pause.rest;
    let landing;
    if (throwing?.offer) {
      const {seat, event, bonus} = throwing;
      const active = rivers.findLastIndex(t=>t.seat===seat);
      const tile = rivers[active];
      const slot = ground.querySelector('.river-anchor.seat-'+seat+' .latest-tile')?.parentElement;
      if (slot && tile?.code===event.tile && throwing.dwell>0) {
        landing = planCallPause(model,rivers,tile,options.motion,bonus,inside(view,throwing.origin));
        if (landing) {
          const {rest,slide} = landing;
          const original = slot.style.cssText;
          const rank = slot.style.getPropertyValue('--body-depth');
          const declaration = rivers.filter(t=>t.seat===seat).findIndex(t=>t.sideways);
          slot.style.cssText = pausedRiverStyle(layout,seat,declaration,tile.slot-1,
            rest.x/model.scale,rest.y/model.scale,rank);
          slot.dataset.callPause = '';
          pause = {seq:event.seq,slot,original,applied:slot.style.cssText,active,tile,rest,slide};
          rivers[active] = rest;
        }
      }
    }
    const opponents = opponentTiles(felt,view);
    const stacks = wallTiles(felt,layout,model);
    if (view.order) for (const t of stacks) t.layer = view.order.wall;
    const tiles = rivers.concat(opponents,stacks);
    view.player(rack);
    if (!turn && (rack.querySelector('.hand.turning') || felt.querySelector('.concealed.turning') || opponents.some(t=>t.opacity<1)))
      turn = requestAnimationFrame(followTurn);
    const dirty = difference(view.tiles,tiles);
    view.tiles = tiles;
    if (layout.overflow) coverOverlays(felt,view,dirty.length,turn);
    if (throwing) {
      const {event,dwell,bonus,seat,origin} = throwing;
      const active = rivers.findLastIndex(t=>t.seat===seat);
      const target = tiles[active];
      if (target && target.code===event.tile) {
        const duration = Math.min(dwell,options.motion.duration);
        const final = landing?.flight ?? planFlight(model,rivers,target,options.motion,bonus,inside(view,throwing.origin));
        const departure = origin && !seat && duration>0 ? playerDeparture(view,origin,target) : null;
        const standing = origin?.poses?.[origin.index];
        const source = departure?.source ?? (standing && { ...standing, code:target.code, concealed:false });
        const clearance = layout.wall ? 2*layout.wall.unit*model.scale*model.T : model.U*model.T;
        const vertical = t => t>=contact ? target : { ...target, z:target.z+options.motion.lift*model.U*(1-t/contact) };
        const path = source ? planRelease(model,source,final ?? vertical,clearance,!!layout.wall) : final;
        if (path && duration>0) {
          const samples = Array.from({length:21},(_,i)=>path(i/20));
          if (origin?.poses && !origin.drawn) samples.push(...origin.poses.filter(Boolean));
          const hooks = startHook({seq:event.seq,player:event.player,tile:event.tile,
            riichi:event.type==='riichi',durationMs:duration});
          // A simultaneous draw or change of wall belongs to the first
          // frame only. Keep the successive repaints local to the throw.
          const still = dirty.filter(t=>t!==target);
          if (still.length) paint(ctx,tiles.filter(t=>t!==target),area(model,still));
          const flight = animate(view,active,path,area(model,samples),duration,hooks,throwing.onContact,origin,departure);
          track(flight);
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
  function discard(event,dwell,bonus,onContact,seat=event.player,offer=false,origin) {
    if (failed || !felt.hasAttribute('data-perspective')) return;
    const animation = sync({event,dwell,bonus,onContact,seat,offer,origin});
    return failed ? undefined : {tile:animation,duration:Math.min(dwell,options.motion.duration)};
  }
  discard.settle = async seq => {
    if (pause?.seq !== seq || !pause) return;
    const {active,tile,rest,slide,slot} = pause;
    releasePause();
    if (!slot.isConnected || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return sync();
    // The worker consumed the reply. Finish before showing a new draw,
    // meld, stick or ron. No second impact sound or author flight hook.
    try {
      view.tiles[active] = tile;
      const animation = animate(view,active,slide,area(view.model,[rest,tile]),100,null,()=>{});
      track(animation);
      const deadline = setTimeout(animation.cancel,180);
      await animation.finished;
      clearTimeout(deadline);
    } catch (error) { fail(error); }
  };
  return discard;
}
