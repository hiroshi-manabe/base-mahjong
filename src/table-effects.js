import './table-effects.css';
import { duelArt } from './duel-art.js';
import { escape } from './table.js';

const calls = { chi: 'チー', pon: 'ポン', kan: 'カン', riichi: 'リーチ' };
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let finishBeat;

// The table runs one visible beat at a time. A detached animation, a missing
// stylesheet, a hidden tab or a skipped opening must still release its owner.
export function clearEffects() {
  finishBeat?.();
  // A visibility event can arrive after the table has been detached.
  document.getElementById('table-fx')?.replaceChildren();
}

function untilFinished(ms, animation, companion) {
  return new Promise(resolve => {
    const finish = () => {
      if (finishBeat !== finish) return;
      clearTimeout(timer);
      finishBeat = null;
      animation?.cancel();
      companion?.cancel();
      resolve();
    };
    const timer = setTimeout(finish, animation ? ms + 100 : ms);
    finishBeat = finish;
    animation?.finished.then(finish, finish);
  });
}

export function playOpening(intro, concise) {
  const ms = concise ? 750 : 1550;
  const animation = !reducedMotion() && intro.animate(
    [{ opacity: 1, offset: .8 }, { opacity: 0 }], { duration: ms, easing: 'ease-in' },
  );
  const done = untilFinished(ms, animation || null);
  intro.querySelector('button').onclick = clearEffects;
  return done.then(() => {
    intro.hidden = true;
    intro.replaceChildren();
  });
}

function animateDraw(player, duration) {
  if (reducedMotion()) return;
  const selector = player === 0
    ? '.hand .drawn .mj-tile'
    : `.rack-anchor.seat-${player} .concealed .mj-tile:last-child`;
  // A slide along a tightly packed rack can pass through an exposed
  // set or cross the frame. Keep the draw inside its reserved slot.
  return document.querySelector(selector)?.animate(
    [{ opacity: .25 }, { opacity: 1 }],
    { duration, easing: 'ease-out' },
  );
}

// The rack is replaced on each announcement. Only the transition from standing
// to laid tiles belongs to our seat. Skip and restore already show the final pose.
export function layDownHand(standing, laid) {
  if (!laid || reducedMotion() || document.hidden) return;
  const down = laid.firstElementChild?.classList.contains('face-down');
  const fronts = standing.querySelectorAll('.mj-tile__face');
  if (down) {
    // For noten the old faces form the underside of the turning hand.
    fronts.forEach((front, i) => {
      front.setAttribute('aria-hidden', 'true');
      laid.children[i].append(front);
    });
  }
  // The upright hand shows 15° of edge. Compensate for its foreshortening.
  laid.classList.add('turning');
  const turn = laid.animate([
    { '--hand-pitch': down ? '195deg' : '15deg', '--standing-fraction': 1, transform: 'scaleY(1.035)' },
    { '--hand-pitch': '38deg', '--standing-fraction': 0, transform: 'scaleY(1)' },
  ], { duration: 250, easing: 'cubic-bezier(.32,.05,.38,1)' });
  turn.onfinish = turn.oncancel = () => {
    if (down) fronts.forEach(front => front.remove());
    laid.classList.remove('turning');
  };
}

// Read the rack before the draw disappears. Only the public discard flag is
// needed: a hand discard always starts at the same part of the concealed rack.
export function discardOrigin({ event, players }) {
  if (!['discard', 'riichi'].includes(event.type) || reducedMotion() || document.hidden) return null;
  const id = event.player;
  const drawn = players[id].discards.at(-1)?.tsumogiri;
  const rack = document.querySelector(id === 0 ? '.rack .hand' : `.rack-anchor.seat-${id} .concealed`);
  const piece = drawn && rack?.querySelector(id === 0 ? '.drawn .mj-tile' : '.mj-tile:last-child .tile-crown');
  const rect = (piece || rack)?.getBoundingClientRect();
  return rect?.width ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
}

function animateDiscard(id, origin, dwell) {
  if (!origin || reducedMotion() || document.hidden) return;
  const anchor = document.querySelector(`.river-anchor.seat-${id}`);
  const target = anchor?.querySelector('.latest-tile');
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const delta = new DOMPoint(origin.x - rect.left - rect.width / 2, origin.y - rect.top - rect.height / 2, 0, 0);
  // All rivers share the same vertically foreshortened plane.
  // Transform a direction (w = 0) so a table translation cannot offset it.
  const matrixOf = el => {
    const css = getComputedStyle(el).transform;
    return new DOMMatrix(css === 'none' ? undefined : css);
  };
  const projection = matrixOf(anchor.closest('.ground'))
    .multiply(matrixOf(anchor.closest('.river-plane')));
  const { x, y } = projection.inverse().transformPoint(delta);
  // Use the same easing for position and depth, including the final frame.
  // y is already in the unprojected coordinates used by the river rows.
  const depth = Number(getComputedStyle(target).zIndex);
  const timing = { duration: Math.min(165, dwell), easing: 'cubic-bezier(.20,.65,.25,1)' };
  const start = { translate: `${x}px ${y}px`, opacity: .65 };
  const end = { translate: '0px 0px', opacity: 1 };
  // The shadow follows the same path but never rises above the felt.
  const shadow = target.parentElement.querySelector('.river-shadow').animate([start, end], timing);
  const tile = target.animate([
    { ...start, zIndex: depth + Math.round(y) },
    { ...end, zIndex: depth },
  ], timing);
  return { tile, shadow };
}

function showCall(state, compact, duration) {
  const { type, player } = state.event;
  const fx = document.getElementById('table-fx');
  const actor = state.players[player];
  const riichi = type === 'riichi';
  // Keep the declaration tile uncovered, even in a third row or a small window.
  const target = fx.parentElement.querySelector('.latest-tile')?.getBoundingClientRect();
  const bounds = fx.getBoundingClientRect();
  const below = target && target.top + target.height / 2 < bounds.top + bounds.height / 2;
  fx.innerHTML = `<div class="call-scene ${riichi ? 'riichi-sweep' : 'call-seal'} actor-${player}${compact ? ' compact' : ''}${below ? ' below' : ''}" data-seat="${player}" style="--call-duration:${duration}ms">
    <div class="call-band">
      ${duelArt(state.players, player, riichi ? 'riichi-art' : 'call-art', riichi ? 'riichi' : undefined)}
      <strong class="call-stroke">${riichi ? '立直' : calls[type]}</strong>
      <small class="call-label">${escape(actor.wind)}家　${escape(actor.name)}</small>
    </div>
  </div>`;
  const scene = fx.firstElementChild;
  if (riichi && !compact && target) {
    const room = below ? bounds.bottom - target.bottom : target.top - bounds.top;
    scene.style.maxHeight = Math.max(0, room - 3) + 'px';
  }
  return untilFinished(duration, scene.getAnimations()[0]).then(() => scene.remove());
}

export function confirmStick(player, concise) {
  const stick = document.querySelector(`.bet-anchor.seat-${player} .stick`);
  const duration = concise ? 120 : 200;
  const slide = !reducedMotion() && stick?.animate([
    { opacity: 0, translate: '0 75%', filter: 'brightness(2)' },
    { opacity: 1, translate: '0 0', filter: 'none' },
  ], { duration, easing: 'ease-out' });
  return untilFinished(duration, slide || null);
}

// Keep the actual winning tile in view briefly, including the concealed rack
// when the winner draws. A robbed kan has no new discard to highlight.
export function showWinSource(state, previous, concise) {
  const { loser, winner } = state.result;
  let selector;
  if (loser == null) selector = winner === 0 ? '.hand .drawn .mj-tile'
    : `.rack-anchor.seat-${winner} .concealed .mj-tile:last-child`;
  else if (previous?.type === 'kan' || state.result.yaku.some(y => y.name === '槍槓')) {
    // An added kan can be in any exposed set, and a second ron follows
    // the first winner's sheet. Match the fourth tile, including red fives.
    const rack = loser === 0 ? '.own-melds' : `.rack-anchor.seat-${loser}`;
    const tile = state.result.hand.at(-1);
    selector = `${rack} .stacked-kan .meld-piece:last-child [data-face="${tile}"]`;
  }
  else selector = `.river-anchor.seat-${loser} .latest-tile .mj-tile__face`;
  const target = document.querySelector(selector);
  const duration = concise ? 120 : 260;
  target?.classList.add('winning-source');
  const pulse = !reducedMotion() && target?.animate(
    [{ filter: 'brightness(1.45)' }, { filter: 'brightness(1)' }], { duration },
  );
  return untilFinished(duration, pulse || null).then(() => target?.classList.remove('winning-source'));
}

export async function playTableEvent(state, origin, dwell = 165, concise = false, onContact, signal) {
  const { type, player } = state.event;
  clearEffects();
  if (document.hidden) return;
  const brief = concise || reducedMotion();
  if (type === 'draw') {
    const duration = Math.min(135, dwell);
    const draw = animateDraw(player, duration);
    if (draw) await untilFinished(duration, draw);
  }
  if (type === 'dora') {
    const tile = document.querySelectorAll('.dora-line .mj-tile')[state.dora.length - 1];
    const duration = brief ? 100 : 210;
    const flip = !reducedMotion() && tile?.animate(
      [{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0deg)' }], { duration, easing: 'ease-out' },
    );
    await untilFinished(duration, flip || null);
  }
  if (type === 'discard' || type === 'riichi') {
    const movement = animateDiscard(player, origin, dwell);
    if (movement) await untilFinished(Math.min(165, dwell), movement.tile, movement.shadow);
    if (document.hidden || signal?.aborted) return;
    onContact?.();
  }
  if (!calls[type]) return;
  document.getElementById('announce').textContent = `${state.players[player].name}、${calls[type]}`;
  const duration = type === 'riichi' ? (brief ? 300 : 600)
    : type === 'kan' ? (brief ? 270 : 450) : (brief ? 220 : 360);
  await showCall(state, brief || type !== 'riichi', duration);
}

export function installInspection(table) {
  let marked = [];
  function highlight(element) {
    const face =
      element instanceof Element &&
      (element.closest('[data-face]') || element.closest('.hand-tile')?.querySelector('[data-face]'));
    for (const el of marked) el.classList.remove('tile-match');
    marked = [];
    if (!face) return;
    const code = face.dataset.face;
    const selector = /^[mps][05]$/.test(code)
      ? `[data-face="${code[0]}5"],[data-face="${code[0]}0"]`
      : `[data-face="${code}"]`;
    marked = [...table.querySelectorAll(selector)];
    for (const el of marked) el.classList.add('tile-match');
  }
  for (const [event, leave] of [
    ['pointerover', false],
    ['pointerout', true],
    ['focusin', false],
    ['focusout', true],
  ]) {
    table.addEventListener(event, (e) => {
      if (e.pointerType === 'touch') return;
      highlight(leave ? e.relatedTarget : e.target);
    });
  }
}
