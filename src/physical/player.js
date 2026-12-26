import { createCompositor } from './compositor.js';
import { bounds } from './flight.js';
import { steps } from '../reveal-geometry.js';
import { turnPose, turnStep } from './rack.js';

// The player rack lives below the felt. A long lens preserves a constant
// button width all the way to either end. Each actionable tile has its
// own canvas so that lift, opacity, focus and pointer handling stay local.
function surface(parent, W, H, fail, previous) {
  // The host replaces the rack after every action. Reattach the same
  // backing store instead of allocating up to 14 new contexts per turn.
  let canvas = previous?.canvas;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'physical-piece';
    canvas.setAttribute('aria-hidden','true');
    canvas.addEventListener('contextlost',event=>{
      if (canvas.isConnected) fail(event);
    },{once:true});
  }
  if (canvas.parentNode!==parent) parent.prepend(canvas);
  if (canvas.width!==W) canvas.width = W;
  if (canvas.height!==H) canvas.height = H;
  return previous ?? canvas.getContext('2d',{willReadFrequently:true});
}

function closeUp(model, U, W, H, pitch, cy) {
  return { ...model, U, W, H, camera:{cx:W/2,cy,f:U*10000,pitch,stretchY:1,zOrigin:0},
    light:{...model.light,shadow:0} };
}

function handPainter(model, ink, lean, fail) {
  const surfaces = [];
  let prior = new Map(), recent = [], last;
  return hand => {
    const laid = hand.classList.contains('laid-hand');
    const step = laid ? turnStep(hand) : 0;
    if (last?.hand===hand && last.step===step) return;
    last = {hand,step};
    const slots = [...hand.children];
    if (!slots.length) return;
    const turn = step < steps && laid;
    const U = slots[0].offsetWidth;
    if (!U) return;
    const W = U, H = 2 * Math.ceil(Math.hypot(model.A,model.T)*U/2 + 1);
    const pitch = 34;
    const rad = pitch*Math.PI/180;
    const shape = closeUp(model,U,W,H,pitch,H/2);
    shape.repeatPose = true;
    if (turn && step>0) shape.S = 1;
    const down = slots[0].classList.contains('face-down');
    const pose = turnPose(shape,down,step,lean);
    // Frame the tile centre in the fixed button. Height still determines
    // the rounded corner in contact with the supporting plane.
    shape.camera.cy += pose.z*Math.sin(rad);
    // Position the dora and inspection overlay on the face, accounting
    // for the exposed crown at the game's chosen lean.
    if (!laid) {
      const box = bounds(shape,{...pose,x:0,y:0,angle:0},true);
      hand.style.setProperty('--face-top', (box.y0-H/2)+'px');
      hand.style.setProperty('--face-height', (box.y1-box.y0)+'px');
    }
    const next = new Map();
    let paint;
    slots.forEach((slot,i)=>{
      const face = slot.querySelector(':scope > .mj-tile');
      // A player's own noten hand remains public until the face turns away.
      // Use only artwork that was already in the player's preceding rack.
      const code = face.dataset.face ?? (turn ? recent[i] : undefined) ?? '_';
      if (!laid) recent[i] = code;
      const key = [U,code,pose.tip].join('/');
      let source = next.get(key) ?? prior.get(key);
      if (!source) {
        source = document.createElement('canvas');
        source.width = W;
        source.height = H;
        paint ??= createCompositor(shape,ink.bytes,ink.codes);
        paint(source.getContext('2d'),[{x:0,y:0,...pose,code,angle:0}]);
      }
      next.set(key,source);
      const context = surface(laid ? slot : face,W,H,fail,surfaces[i]?.context);
      if (surfaces[i]?.source!==source) {
        context.clearRect(0,0,W,H);
        context.drawImage(source,0,0);
      }
      surfaces[i] = {context,source};
    });
    surfaces.length = slots.length;
    if (!laid) recent.length = slots.length;
    if (laid && !turn) recent = [];
    prior = next;
  };
}

function meldPainter(model, ink, fail) {
  let cached, last, ctx;
  return row=>{
    if (last === row) return;
    last = row;
    const slots = [...row.querySelectorAll('.meld-piece')];
    if (!slots.length || !row.offsetWidth) return;
    // The existing groups are rotated by CSS about their common baseline.
    // Measure the untransformed offsets, including the second added tile.
    const U = slots.find(el=>!el.classList.contains('sideways')).offsetWidth;
    const pitch = 38;
    const W = row.offsetWidth, H = Math.ceil(2.2*U);
    const shape = closeUp(model,U,W,H,pitch,H);
    const poses = slots.map(slot=>{
      const side = slot.classList.contains('sideways');
      const code = slot.querySelector('.mj-tile').dataset.face ?? '_';
      const tip = code==='_' ? 180 : 0;
      let x = slot.offsetWidth/2;
      for (let n=slot; n && n!==row; n=n.offsetParent) x += n.offsetLeft;
      const y = -U*((side ? 1 : shape.A)/2 + Number(slot.matches('.stacked-kan > :last-child')));
      return {x:x-W/2,y,z:U*shape.T/2,angle:side?-90:0,tip,code};
    });
    const key = JSON.stringify([W,U,poses]);
    if (cached?.key!==key) {
      const sheet = document.createElement('canvas');
      sheet.width = W;
      sheet.height = H;
      createCompositor(shape,ink.bytes,ink.codes)(sheet.getContext('2d'),poses);
      cached = {key,sheet};
    }
    ctx = surface(row,W,H,fail,ctx);
    if (!cached.drawn) {
      ctx.clearRect(0,0,W,H);
      ctx.drawImage(cached.sheet,0,0);
      cached.drawn = true;
    }
  };
}

export function playerPainter(model,ink,lean,fail) {
  const hand = handPainter(model,ink,lean,fail);
  const melds = meldPainter(model,ink,fail);
  return rack=>{
    const row = rack.querySelector('.hand');
    if (!row) return;
    if (!rack.hasAttribute('data-physical-player')) {
      rack.style.setProperty('--meld-aspect',model.A);
      rack.style.setProperty('--meld-thickness',model.T);
      rack.style.setProperty('--meld-shadow',.6*model.light.shadow);
      rack.setAttribute('data-physical-player','');
    }
    hand(row);
    melds(rack.querySelector('.own-melds'));
  };
}
