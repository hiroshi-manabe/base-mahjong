import './table-effects.css';
import { duelArt } from './duel-art.js';
import { bonusCount, bonusTile } from './dora.js';
import { escape } from './table.js';
import { limitName } from './win-show.js';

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
  // The perspective rack shows the top edge. A -20° pitch puts 16.5%
  // of the tile above its face. Other layouts show the bottom edge.
  const crown = document.querySelector('#felt[data-perspective]');
  const pitch = (down ? 180 : 0) + (crown ? -20 : 15);
  laid.classList.add('turning');
  const turn = laid.animate([
    { '--hand-pitch': pitch + 'deg', '--standing-fraction': 1, transform: crown ? 'scaleY(1.017)' : 'scaleY(1.035)' },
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

function animateDiscard(id, origin, dwell, dora) {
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
  const timing = { duration: Math.min(165, dwell),
    easing: dora ? 'cubic-bezier(.25,.48,.4,.78)' : 'cubic-bezier(.20,.65,.25,1)' };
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

// The highlight is on the original face. The light is a separate, inert layer
// spanning both felt and rack, so it never reorders the tiles or their rims.
function sourceLight(target, kind, tier, duration) {
  const table = document.getElementById('table');
  const rect = target.getBoundingClientRect();
  if (!table || !rect.width || !rect.height) return;
  const bounds = table.getBoundingClientRect();
  const x = rect.left + rect.width / 2 - bounds.left;
  const y = rect.top + rect.height / 2 - bounds.top;
  const radius = Math.hypot(rect.width, rect.height) / 2;
  const reach = Math.max(36, radius * [1.75, 2.45, 3.25][tier]);
  const room = rect.top - document.getElementById('felt').getBoundingClientRect().top;
  const light = document.createElement('div');
  light.className = 'source-light';
  light.setAttribute('aria-hidden', 'true');
  light.dataset.kind = kind;
  light.dataset.tier = tier;
  light.style.cssText = `left:${x}px;top:${y}px;--radius:${radius}px;--reach:${reach}px;
    --top:${rect.height / 2}px;--room:${Math.max(room, 0)}px;--duration:${duration}ms`;
  const count = [8, 15, 24][tier];
  // Stagger the glints around the outside, leaving the engraving clear.
  const rays = Array.from({ length: count }, (_, i) =>
    `<i style="--angle:${i * 360 / count + (i % 3) * 5}deg;--length:${.26 + (i * 7 % 5) * .12}"></i>`).join('');
  const bolt = kind !== 'tsumo' && tier > 0
    ? `<svg viewBox="0 0 100 180" preserveAspectRatio="none" fill="currentColor">
      <path d="M79 0 38 57 49 54 20 107 43 97 31 128 47 122 50 180 53 114 41 119 55 87 32 96 58 48 46 51Z"/>
      <path d="M48 43 67 55 75 54 94 98 73 57 65 59Z M38 118 18 128 2 157 16 126Z"/>
      ${tier === 2 ? '<path d="M14 0 22 38 17 39 38 76 13 37 19 36Z M51 142 79 105 65 109 90 61 73 104 86 99Z"/>' : ''}
    </svg>`
    : '';
  light.innerHTML = `${bolt}<b></b>${rays}`;
  if (bolt && room < reach) light.classList.add('from-below');
  table.append(light);
  return light;
}

// A robbed kan has no new discard. Multiple winners can claim the same
// fourth tile, even when the first winner's sheet was shown in between.
export function showWinSource({ result, rules }, previous, concise) {
  const { loser, winner, yaku } = result;
  const robbed = previous?.type === 'kan' || yaku.some(y => y.name === '槍槓');
  const kind = loser == null ? 'tsumo' : robbed ? 'chankan' : 'ron';
  let selector;
  if (kind === 'tsumo') selector = winner === 0 ? '.hand .drawn .mj-tile'
    : `.rack-anchor.seat-${winner} .concealed .mj-tile:last-child .tile-solid`;
  else if (kind === 'chankan') {
    const rack = loser === 0 ? '.own-melds' : `.rack-anchor.seat-${loser}`;
    selector = `${rack} .stacked-kan .meld-piece:last-child [data-face="${result.hand.at(-1)}"]`;
  } else selector = `.river-anchor.seat-${loser} .latest-tile .mj-tile__face`;
  const target = document.querySelector(selector);
  if (!target || document.hidden) return Promise.resolve();

  // Ron can interrupt a dora's contact light before its 150 ms expire.
  for (const animation of target.getAnimations()) {
    if (animation.id === 'dora-contact') animation.cancel();
  }
  const special = robbed || yaku.some(y => ['一発', '海底摸月', '河底撈魚', '嶺上開花'].includes(y.name));
  const tier = result.yakuman || result.han >= 13 ? 2 : special || limitName(result, rules || {}) ? 1 : 0;
  const brief = concise || reducedMotion();
  const duration = brief ? 120 : [300, 440, 560][tier];
  target.classList.add('winning-source');
  const light = brief ? null : sourceLight(target, kind, tier, duration);
  const pulse = brief ? null : target.animate([
    { filter: 'brightness(1)' }, { filter: 'brightness(1.32)', offset: .25 }, { filter: 'brightness(1)' },
  ], { duration });
  // Rotation invalidates the measured coordinates. Keep only the in-place outline.
  const remove = () => light?.remove();
  if (light) window.addEventListener('resize', remove, { once: true });
  return untilFinished(duration, pulse).then(() => {
    window.removeEventListener('resize', remove);
    remove();
    target.classList.remove('winning-source');
  });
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
    const { tile } = state.event;
    // Riichi has its own accent. Only indicators visible at contact count.
    const count = type === 'discard' && tile ? bonusCount(tile, state.dora.map(bonusTile)) : 0;
    const movement = animateDiscard(player, origin, dwell, count);
    if (movement) await untilFinished(Math.min(165, dwell), movement.tile, movement.shadow);
    if (document.hidden || signal?.aborted) return;
    onContact?.(count ? 'doraDiscard' : 'discard');
    if (count && !brief) {
      const face = document.querySelector(`.river-anchor.seat-${player} .latest-tile .mj-tile__face`);
      // Never hold the next action or change the depth of a settled tile.
      face?.animate([
        { boxShadow: `inset 0 0 ${count >= 2 ? 13 : 9}px 2px #ffc231`,
          backgroundColor: count >= 2 ? '#ffda6180' : '#ffda614d' },
        { boxShadow: 'inset 0 0 0 0 transparent', backgroundColor: 'transparent' },
      ], { id: 'dora-contact', duration: 150, easing: 'ease-out' });
    }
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
