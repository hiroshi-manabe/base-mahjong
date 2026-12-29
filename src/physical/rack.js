import { rackSwapAt } from '../discard-motion.js';
import { standingPoses } from '../discard-origin.js';
import { bounds } from './flight.js';
import { steps, revealTime } from '../reveal-geometry.js';

// Angle from vertical towards the felt. The shoulder touching the cloth
// changes as a leaned near hand passes through vertical to show its back.
// Support of the rounded end profile, as in solid-scene.mjs / rackHeight.
export function turnPose({ U, A, T, material }, down, step, lean = 0) {
  const angle = lean + ((down ? -90 : 90) - lean) * step / steps;
  const radians = angle * Math.PI / 180;
  const c = Math.cos(radians), s = Math.abs(Math.sin(radians));
  const roll = angle < 0 ? material.endRound : .075;
  const drop = angle < 0 ? 1.2 * roll : .09;
  const z = U * ((A / 2 - roll) * c + (T / 2 - drop) * s + Math.hypot(roll * c, drop * s));
  return { tip: angle - 90, z };
}

// Sample the same clock as the fallback, including both end frames.
export function turnStep(el) {
  if (!el.classList.contains('turning')) return steps;
  const animation = el.getAnimations().find(a => a.effect?.getTiming().duration === revealTime(steps));
  if (!animation) return steps;
  const elapsed = animation.currentTime ?? 0;
  let step = 0;
  while (step < steps && revealTime(step + 1) <= elapsed) step++;
  return step;
}

export { rackFrame } from './rack-frame.js';

// Keep the original draw slot occupied until the discarded tile lifts out.
// Only the throw moves. The next rack is already laid out in tiles.
export function rackDuringDiscard(tiles, origin) {
  if (!origin?.poses || origin.drawn) return;
  const before = origin.poses.filter((_,i) => i!==origin.index);
  let i = 0;
  const release = tiles.map(tile => {
    if (tile.kind!=='rack' || tile.seat!==origin.seat || tile.tip!==-90) return tile;
    return before[i++] ?? tile;
  });
  return t => t < rackSwapAt ? release : tiles;
}

// Read the grouped public slots, never a concealed code. A paired kan
// shares the centre of the first full kan. An added tile sits on the
// felt just inside the called tile, without moving its original pon.
function row(hand, plan, half, A, nominal, add, closedShift = 0) {
  const groups = [...hand.querySelectorAll(':scope > .meld')].reverse();
  const closed = hand.querySelector('.concealed');
  const step = turnStep(closed);
  const gap = plan.gap / nominal;
  let edge = half, firstKan, fullCount = 0;
  for (const group of groups) {
    const full = group.matches('.closed-kan,.direct-kan');
    // Only a four-wide group consumes a full slot. The fallback markup
    // always marks the second one, but a physical plan may defer pairing.
    if (full) fullCount++;
    const upper = full && plan.pair && fullCount === (plan.upperAt ?? 2);
    const entries = [...group.querySelectorAll('.meld-piece')];
    const span = el => el.classList.contains('sideways') ? A : 1;
    const added = el => el.matches('.stacked-kan > :last-child');
    const width = entries.reduce((w,e) => w + (added(e) ? 0 : span(e)), 0);
    const reserve = full && plan.pair && firstKan == null ? 3+A : width;
    const middle = upper ? firstKan : edge - reserve/2;
    if (full && firstKan == null) firstKan = middle;
    let u = middle - width/2;
    for (const slot of entries) {
      const side = span(slot) === A;
      const x = u + (added(slot) ? -1 : 1) * span(slot)/2;
      const v = (side ? (A-1)/2 : 0) - (added(slot) ? 1 : 0) - (upper ? A + 2/nominal : 0);
      add(slot,x,v,side,steps,upper ? fullCount : 0);
      if (!added(slot)) u += span(slot);
    }
    if (!upper) edge -= reserve + gap;
  }
  const count = 14 - groups.length * 3;
  const draw = .23;
  const width = count + draw;
  const end = groups.length ? edge + gap - plan.start/nominal : width/2;
  const left = groups.length ? Math.max(-half,(end-half-width)/2) : -width/2 - closedShift;
  const extra = closed.classList.contains('draw-pending');
  for (const [i,slot] of [...closed.children].entries())
    add(slot,left+i+.5+(extra && i===count-1 ? draw : 0),0,false,step);
}

// Preserve the actual DOM targets for inspection, match and dora sweeps,
// tsumo, and chankan. The logical flex slots keep their original sizes.
// Only their children follow the projected body and face rectangles.
function hit(node, rect, scale, dx, dy) {
  const pos = [rect.x0/scale-dx,rect.y0/scale-dy,(rect.x1-rect.x0)/scale,(rect.y1-rect.y0)/scale];
  const [x,y,w,h] = pos.map(n=>n.toFixed(3)+'px');
  node.style.setProperty('--projected-offset',x+' '+y);
  node.style.setProperty('--projected-width',w);
  node.style.setProperty('--projected-height',h);
}

export function opponentTiles(felt, view) {
  const { layout, model } = view;
  const { A, scale } = model;
  const { rack } = layout;
  const { U, x, y, far, halfLength, halfAcross } = view.racks;
  const shape = { ...model, U };
  const tiles = [], targets = [];
  for (const seat of [1,2,3]) {
    const hand = felt.querySelector('.opponent-hand.seat-'+seat);
    if (!hand) continue;
    hand.parentNode.setAttribute('data-physical-rack','');
    const across = seat===2;
    let position = 0;
    row(hand, across ? rack.across : rack.sides, across ? halfAcross : halfLength,
      A, rack.tile, (slot,u,v,side,step,upper) => {
        if (slot.hasAttribute('data-deal-hidden')) return;
        const standing = slot.classList.contains('mj-tile--back');
        const down = slot.classList.contains('face-down');
        const face = slot.querySelector(':scope > .mj-tile');
        const code = step===0 ? '_' : face?.dataset.face ?? '_';
        const fading = standing && slot.matches('.draw-pending > :last-child') && slot.getAnimations().length;
        const opacity = fading ? Number(getComputedStyle(slot).opacity) : 1;
        const [a,b] = across ? [-U*u,far-U*v] : seat===1 ? [x+U*v,y-U*u] : [-x-U*v,y+U*u];
        const pose = turnPose(shape, down, standing ? 0 : step);
        const tile = { kind:'rack',slot:++position,upper,x:a,y:b,U,seat,angle:-90*seat-(side ? 90 : 0),...pose,code,opacity,turning:!standing && step>0 && step<steps,concealed:code==='_' };
        if (view.order) tile.layer = view.order.rack(upper);
        if (layout.overflow) tile.overlay = face;
        // A discard can arrive before the last draw repaint. Only the live
        // draw fades. The next release starts from the fully opaque rack.
        if (standing) standingPoses.set(slot,opacity < 1 ? { ...tile, opacity:1 } : tile);
        tiles.push(tile);
        targets.push({slot,face,tile});
      }, across && rack.farHandOffset ? rack.farHandOffset * scale / view.racks.rackPitch : 0);
  }
  // Batch layout reads before applying any transforms.
  for (const target of targets) {
    const { slot, tile } = target;
    let dx = 0, dy = 0;
    for (let node = slot; node && node!==felt; node=node.offsetParent) {
      dx += node.offsetLeft;
      dy += node.offsetTop;
    }
    Object.assign(target,{dx,dy,body:bounds(model,tile)});
  }
  for (const {slot,face,tile,body,dx,dy} of targets) {
    hit(slot.querySelector(':scope > .tile-solid'),body,scale,dx,dy);
    if (face) hit(face, tile.tip===0 ? bounds(model,tile,true) : body,scale,dx,dy);
    else hit(slot.querySelector('.tile-crown'),body,scale,dx,dy);
  }
  return tiles;
}
