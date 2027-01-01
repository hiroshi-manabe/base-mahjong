import { t, playerName } from './i18n/index.js';
import { notation } from './games/current-notation.js';
import { discardPath, discardSlot, glide, retainedSlots, standingPoses } from './discard-origin.js';
import { alignAt, discardDuration, liftAt, rackSwapAt, standardDwell } from './discard-motion.js';
import { callTiming } from './call-timing.js';
import { installTouchMatch } from './games/assists.js';
import './table-effects.css';
import { winKind, winLightOptions } from './games/win-effect-options.js';
import { winTarget, sourceLight } from './games/win-effects.js';
import './games/announcements.css';
import { game } from './games/catalog.js';
import { doraCue, makeCutin, makeWinCutin, placeStick } from './games/stage-effects.js';
import { cutinFor } from './games/stage-options.js';
import { tablePhase } from './games/phases.js';
import { duelArt } from './duel-art.js';
import { bonusCount, bonusTiles } from './dora.js';
import { escape, tableSeat } from './table.js';
import { limitName } from './win-show.js';
import { actionHand, discardHand, physicalDiscard, replaceRiichi } from './games/extensions.js';

const calls = { chi: t('チー'), pon: t('ポン'), kan: t('カン'), nuki: t('北抜き'), riichi: t('リーチ') };
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let finishBeat, activeHand;

// The table runs one visible beat at a time. A detached animation, a missing
// stylesheet, a hidden tab or a skipped opening must still release its owner.
export function clearEffects(keepHand) {
  if (activeHand && activeHand !== keepHand) {
    activeHand.stop();
    activeHand = null;
  }
  finishBeat?.();
  // A visibility event can arrive after the table has been detached.
  document.getElementById('table-fx')?.replaceChildren();
}

function untilFinished(ms, animation, cleanup) {
  return new Promise(resolve => {
    const finish = () => {
      if (finishBeat !== finish) return;
      clearTimeout(timer);
      finishBeat = null;
      animation?.cancel();
      cleanup?.();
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
  let skipped = false;
  intro.querySelector('button').onclick = () => { skipped = true; clearEffects(); };
  return done.then(() => {
    intro.hidden = true;
    intro.replaceChildren();
    return !skipped;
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

function discardRow(seat) {
  return document.querySelector(seat === 0 ? '.rack .hand' : `.rack-anchor.seat-${seat} .concealed`);
}

// Measure the old row before rendering the shortened hand. The confirmed
// button index disambiguates equal tiles, even with manual sorting.
export function discardOrigin(state, selectedIndex, mode = game.table?.opponentTedashi) {
  const { event, players } = state;
  if (!['discard', 'riichi'].includes(event.type) || reducedMotion() || document.hidden) return null;
  const id = event.player;
  const seat = tableSeat(players, id);
  const rack = discardRow(seat);
  if (!rack?.children.length) return null;
  const slots = [...rack.children];
  const drawn = !!players[id].discards.at(-1)?.tsumogiri;
  const last = slots.length - 1;
  const hasDraw = seat ? rack.classList.contains('draw-pending') : slots[last].classList.contains('drawn');
  const count = slots.length - Number(hasDraw);
  const codes = slots.map(el => el.querySelector('.mj-tile')?.dataset.face);
  let index;
  if (drawn) index = last;
  else if (seat) index = discardSlot(state, count, mode);
  else if (selectedIndex != null && selectedIndex < count && codes[selectedIndex] === event.tile)
    index = selectedIndex;
  else index = Math.max(0, codes.slice(0, count).indexOf(event.tile));
  const piece = slots[index]?.querySelector(seat ? '.tile-crown' : '.mj-tile');
  const rect = piece?.getBoundingClientRect();
  if (!rect?.width) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width:rect.width, height:rect.height,
    seat, drawn, index, codes, piece, poses:seat ? slots.map(el => standingPoses.get(el)) : null,
    offsets:slots.map(el => el.offsetLeft) };
}

// The new row is already sorted. Hold it at the old positions only during
// lift-off. The constant offsets expire together on the discard's clock.
function holdRack(origin, ms, physical) {
  if (origin.drawn || (physical && origin.seat) || !ms) return [];
  const rack = discardRow(origin.seat);
  if (!rack || rack.children.length !== origin.codes.length - 1) return [];
  const slots = [...rack.children];
  const prior = retainedSlots(origin.codes, origin.index, slots.map(el => el.querySelector('.mj-tile')?.dataset.face));
  const moves = slots.map((el, i) => origin.offsets[prior[i]] - el.offsetLeft);
  return slots.flatMap((el, i) => {
    if (!moves[i]) return [];
    const fixed = { '--discard-hold': moves[i] + 'px 0' };
    return [el.animate([fixed, fixed], ms * rackSwapAt)];
  });
}

// A compositor-only transform can advance ahead of the main thread's paint
// order. Use the same typed CSS properties for all three views of the throw.
function discardFrame(offset, x, y, opacity) {
  return { offset, '--discard-x': x + 'px', '--discard-y': y + 'px', '--discard-opacity': opacity };
}

// During lift-off the projected face can be wider than the occupied slot.
// Keep the old upright artwork until the tile has cleared its neighbours.
// The opponent layer lives outside .concealed so it is never a hand slot.
function releaseTile(origin, rect, path, handoff, duration) {
  const opponent = origin.seat !== 0;
  const rack = opponent ? discardRow(origin.seat)?.parentElement : document.querySelector('#rack .rack-pieces');
  if (!rack || !origin.piece) return;
  const layer = opponent ? origin.piece.parentElement.cloneNode(true) : document.createElement('span');
  if (!opponent) {
    layer.className = 'hand-tile';
    layer.style.setProperty('--tile-w', origin.width + 'px');
    layer.append(origin.piece.cloneNode(true));
  }
  layer.classList.add('discard-release');
  layer.setAttribute('aria-hidden','true');
  rack.append(layer);
  // The side racks overlap in projection. Insert the airborne body back
  // into its old depth slot, without making it an extra concealed tile.
  // The right row paints above its melds (layers 1–14), the left below.
  const sides = origin.seat % 2 ? [...rack.querySelector('.concealed').children] : [];
  if (sides.length) {
    sides.splice(origin.index, 0, layer);
    sides.forEach((el,i) => { el.style.zIndex = origin.seat === 1 ? 14 + sides.length - i : i - sides.length; });
  }
  const start = (opponent ? layer.querySelector('.tile-crown') : layer).getBoundingClientRect();
  // The rack has already flattened its rotateX. Invert the two screen
  // axes only so the upright tile moves straight out of the selected slot.
  const { a,b,c,d } = matrixOf(rack);
  const local = new DOMMatrix([a,b,c,d,0,0]).inverse();
  const frames = path.slice(0,handoff+1).map(({offset,x,y}) => {
    const p = local.transformPoint(new DOMPoint(
      origin.x - start.left - start.width/2 + x - path[0].x,
      origin.y - start.top - start.height/2 + y - path[0].y));
    const scale = opponent ? 1 : 1 + (Math.min(rect.width,rect.height)/origin.width - 1)
      * glide(offset/Math.min(.32,path[handoff].offset));
    return { ...discardFrame(offset, p.x, p.y, 1), '--discard-scale': scale };
  });
  if (sides.length) {
    // After clearing the standing row the upright sprite passes over it
    // until the face-up artwork takes over.
    const swap = frames.findIndex(f => f.offset === rackSwapAt);
    for (const frame of frames) frame.zIndex = frame.offset < rackSwapAt ? layer.style.zIndex : 30;
    frames.splice(swap, 0, { ...frames[swap], zIndex:layer.style.zIndex });
  }
  // Give the two opaque layers the same clock and exact hand-off time.
  // A shorter animation can leave both hidden for a frame on Firefox.
  const hidden = { ...frames.at(-1), '--discard-opacity': 0 };
  const motion = layer.animate([...frames, hidden, { ...hidden, offset:1 }], duration);
  return () => {
    motion.cancel();
    layer.remove();
    for (const el of sides) el.style.removeProperty('z-index');
  };
}

function matrixOf(el) {
  const css = getComputedStyle(el).transform;
  return new DOMMatrix(css === 'none' ? undefined : css);
}

// Reach over the preceding row, before the renderer installs the shorter one.
// An unconfigured table never acquires a new await point.
export function reachForDiscard(state, origin, dwell, concise, signal) {
  if (!origin || !dwell || concise || reducedMotion() || document.hidden || signal?.aborted ||
      matchMedia('(forced-colors: active)').matches) return;
  const hand = discardHand(signal,state,origin,dwell);
  if (!hand) return;
  clearEffects();
  activeHand = hand;
  return hand.reach()?.then(() => activeHand === hand ? hand : undefined);
}

// Interpolate the same sampled keyframes on the actual Web Animation clock.
// This also follows a paused or scrubbed flight and the upright/flat handoff.
function followDiscard(hand, tile, path, rect, duration) {
  const width = Math.min(rect.width,rect.height);
  const x = rect.left+rect.width/2, y = rect.top+rect.height/2;
  let frame;
  function tick() {
    const t = Math.min(1,Math.max(0,(tile.currentTime ?? 0)/duration));
    const i = Math.max(1,path.findIndex(p => p.offset >= t));
    const a = path[i-1], b = path[i];
    const mix = (t-a.offset)/(b.offset-a.offset);
    hand.flight(t, x+a.x+(b.x-a.x)*mix, y+a.y+(b.y-a.y)*mix, width);
    if (t < 1) frame = requestAnimationFrame(tick);
  }
  tick();
  return () => {
    cancelAnimationFrame(frame);
    hand.flight(1,x,y,width);
  };
}

function animateDiscard(id, origin, dwell, hand) {
  if (!origin || reducedMotion() || document.hidden) return;
  const anchor = document.querySelector(`.river-anchor.seat-${id}`);
  const target = anchor?.querySelector('.latest-tile');
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const dx = origin.x - rect.left - rect.width / 2;
  const dy = origin.y - rect.top - rect.height / 2;
  // Project the vertical edge of this particular slot, including the
  // inward lean of the wall on the perspective table. Use directions
  // (w = 0) so the origin of the plane cannot translate them.
  const plane = anchor.closest('.river-plane');
  const screen = matrixOf(anchor.closest('.ground')).multiply(matrixOf(plane));
  const inverse = screen.inverse();
  const css = getComputedStyle(target);
  const rim = screen.multiply(matrixOf(target)).transformPoint(new DOMPoint(
    parseFloat(css.getPropertyValue('--foot-x')) || 0, parseFloat(css.getPropertyValue('--river-rim')), 0, 0));
  const table = document.getElementById('felt');
  const felt = table.getBoundingClientRect();
  // The top strip can be only four pixels above the far rack on mobile.
  // Keep the crown below it, then wait until the wider face is clear of
  // the nameplates (including the side seats) before changing artwork.
  const panels = id ? Array.from(table.querySelectorAll('.nameplate,.nameplate .portrait,.dora,.table-counters'),
    el => el.getBoundingClientRect()).filter(r => r.width && r.height) : [];
  let top = felt.top;
  for (const r of panels) {
    if (r.bottom <= origin.y && Math.abs(r.left + r.width/2 - origin.x) < (r.width + origin.width)/2)
      top = Math.max(top, r.bottom);
  }
  const headroom = origin.y - origin.height/2 - top - 1;
  const position = discardPath(dx,dy,rim,headroom);
  // Keep exact keys at the departure, rack switch and vertical drop.
  const times = Array.from({ length:81 }, (_,i) => i/80);
  times.push(liftAt, rackSwapAt, alignAt);
  const path = times.sort((a,b) => a-b).map(offset => ({ offset, ...position(offset) }));
  // Two opaque views stand in for the turn. The player's rack is outside
  // the clipped felt, so wait for the entire incoming body to fit too.
  const handoff = path.findIndex(p => p.offset === 1 || (p.tip >= .5 &&
    rect.top + p.y >= felt.top + 2 && rect.bottom + rim.y + p.y <= felt.bottom &&
    panels.every(r => rect.right+p.x+2 <= r.left || rect.left+p.x-2 >= r.right ||
      rect.bottom+rim.y+p.y <= r.top || rect.top+p.y-2 >= r.bottom)));
  const duration = discardDuration(dwell);
  const release = releaseTile(origin, rect, path, handoff, duration);
  const crossing = !!anchor.closest('[data-perspective]');
  const depth = Number(css.zIndex);
  const frames = path.map(({offset,x,y},i) => {
    const p = inverse.transformPoint(new DOMPoint(x,y,0,0));
    return { ...discardFrame(offset, p.x, p.y, release && i < handoff ? 0 : 1),
      '--discard-depth': depth + Math.round(p.y) };
  });
  if (release) frames.splice(handoff, 0, { ...frames[handoff], '--discard-opacity': 0 });
  const slot = target.parentElement;
  const cast = slot.querySelector('.river-shadow');
  // While the tile passes above the river, lift only its face above the
  // other faces. Keep its rim below them, as on the perspective table.
  if (crossing) plane.classList.add('crossing');
  else {
    const blank = getComputedStyle(target,'::before');
    cast.style.background = blank.background;
    cast.style.filter = blank.filter;
    cast.style.boxShadow = 'none';
  }
  const align = frames.findIndex(f => f.offset === alignAt);
  frames.splice(align,0,{ ...frames[align] });
  frames.forEach((frame,i) => {
    if (i <= align) frame['--discard-depth'] = 200000;
    if (!crossing) frame['--discard-clip'] = i <= align ? 'inset(-2px -2px 0)' : 'none';
  });
  // A negative child of the river plane would still darken the rack
  // behind it. Cast directly on the felt, under both stacking contexts.
  const floor = document.createElement('i');
  floor.className = 'discard-cast';
  floor.style.cssText = 'position:absolute;pointer-events:none;z-index:-1;'
    + 'background:#010a1359;border-radius:8%;filter:blur(1px);'
    + `left:${rect.left + rim.x - felt.left}px;top:${rect.top + rim.y - felt.top}px;`
    + `width:${rect.width}px;height:${rect.height}px`;
  table.append(floor);
  const shadow = floor.animate(path.map(({offset,groundX,groundY,height,tip}) =>
    discardFrame(offset, groundX, groundY, Math.min(1,height,tip*2))), duration);
  // The body and the depth-sorted face must sample the same painted frame.
  // Separate animations could advance on different threads in Chromium.
  slot.classList.add('in-flight');
  // Keep the landed face visible until the normal river style takes over.
  const tile = slot.animate(frames, { duration, fill: 'forwards' });
  const finishHand = hand && followDiscard(hand,tile,path,rect,duration);
  return { tile, duration, cleanup() {
    shadow.cancel();
    floor.remove();
    slot.classList.remove('in-flight');
    if (crossing) plane.classList.remove('crossing');
    else cast.removeAttribute('style');
    finishHand?.();
    release?.();
  } };
}

// The authored placement moves the *host* region. A replacement inside it
// therefore has the same anchor and deadline as the stock lettering.
function announcement(type, player, spec) {
  const scene = document.createElement('div');
  const variant = type === 'riichi' ? 'riichi-sweep' : calls[type] ? 'call-seal' : 'table-win';
  scene.className = `call-scene seat-announcement ${variant} actor-${player}`;
  scene.dataset.seat = player;
  scene.dataset.anchor = spec.anchor;
  scene.dataset.motion = spec.motion || 'stamp';
  scene.style.setProperty('--call-duration', spec.durationMs + 'ms');
  const ink = document.createElement('strong');
  ink.className = 'call-stroke';
  ink.textContent = type === 'riichi' ? notation.yaku('立直') : calls[type] || t(type === 'tsumo' ? 'ツモ' : 'ロン');
  const image = game.table?.announcementImages?.[type === 'chankan' ? 'ron' : type];
  if (image && !matchMedia('(forced-colors: active)').matches) {
    const art = new Image();
    art.alt = '';
    art.src = import.meta.env.BASE_URL + image;
    // Keep the declaration in the accessibility tree. Never wait for art
    // or extend the beat if the renderer has already advanced.
    art.decode().then(() => {
      if (ink.isConnected) ink.append(art);
    }).catch(() => {});
  }
  scene.append(ink);
  const host = document.getElementById('table-fx');
  host.append(scene);
  if (type === 'riichi') {
    const tile = document.querySelector(`.river-anchor.seat-${player} .latest-tile`);
    if (tile) clearDeclaration(host, scene, tile);
  }
  return scene;
}

// A late sideways tile can occupy the requested anchor. Move the whole
// slot by the shortest displacement that keeps it on the felt. A custom
// renderer will then see the same clearance as the built-in declaration.
function clearDeclaration(host, scene, tile) {
  const b = host.getBoundingClientRect();
  const r = scene.getBoundingClientRect();
  const t = tile.getBoundingClientRect();
  if (r.bottom + 4 <= t.top || r.top >= t.bottom + 4 || r.right + 4 <= t.left || r.left >= t.right + 4) return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const options = [[t.left - 4 - r.width / 2, y], [t.right + 4 + r.width / 2, y],
    [x, t.top - 4 - r.height / 2], [x, t.bottom + 4 + r.height / 2]];
  const distance = ([cx, cy]) => Math.hypot(cx - x, cy - y);
  for (const [cx, cy] of options.sort((a, b) => distance(a) - distance(b))) {
    if (cx - r.width / 2 < b.left || cx + r.width / 2 > b.right ||
        cy - r.height / 2 < b.top || cy + r.height / 2 > b.bottom) continue;
    scene.style.left = 100 * (cx - b.left) / b.width + '%';
    scene.style.top = 100 * (cy - b.top) / b.height + '%';
    break;
  }
}

function stockCall(state, compact, duration, label) {
  const { type, player } = state.event;
  const fx = document.getElementById('table-fx');
  const actor = state.players[player];
  const seat = tableSeat(state.players, player);
  const riichi = type === 'riichi';
  // Keep the declaration tile uncovered, even in a third row or a small window.
  const target = fx.parentElement.querySelector('.latest-tile')?.getBoundingClientRect();
  const bounds = fx.getBoundingClientRect();
  const below = target && target.top + target.height / 2 < bounds.top + bounds.height / 2;
  fx.innerHTML = `<div class="call-scene ${riichi ? 'riichi-sweep' : 'call-seal'} actor-${seat}${compact ? ' compact' : ''}${below ? ' below' : ''}" data-seat="${seat}" style="--call-duration:${duration}ms">
    <div class="call-band">
      ${duelArt(state.players, player, riichi ? 'riichi-art' : 'call-art', riichi ? 'riichi' : undefined)}
      <strong class="call-stroke">${escape(t(label) ?? (riichi ? notation.yaku('立直') : calls[type]))}</strong>
      <small class="call-label">${escape(t(actor.wind))}${t('家')}　${escape(playerName(actor))}</small>
    </div>
  </div>`;
  const scene = fx.firstElementChild;
  if (riichi && !compact && target) {
    const room = below ? bounds.bottom - target.bottom : target.top - bounds.top;
    scene.style.maxHeight = Math.max(0, room - 3) + 'px';
  }
  return scene;
}

function showCall(state, brief, defaultDuration) {
  const { type, player } = state.event;
  const riichi = type === 'riichi';
  const event = riichi ? 'riichi' : 'call';
  const cutin = cutinFor(game.table?.effects?.cutins, event, player);
  // A short declaration still needs its lettering. Do not bring back the
  // combined stock portrait for an excluded seat or reduced presentation.
  const spec = (!brief && game.table?.announcements?.[event])
    || (cutin && { anchor:'seat', durationMs:defaultDuration });
  const duration = spec?.durationMs ?? defaultDuration;
  const compact = brief || !riichi || !!spec;
  const seat = tableSeat(state.players, player);
  const scene = spec ? announcement(type, seat, spec) : stockCall(state, compact, duration);
  const beat = new AbortController();
  if (!brief && cutin) {
    const tile = riichi && document.querySelector(`.river-anchor.seat-${seat} .latest-tile`);
    makeCutin(state.players, player, cutin, duration, tile, beat.signal);
  }
  if (!brief) tablePhase('announce', type, player, scene, beat.signal, duration);
  if (riichi) replaceRiichi(scene.firstElementChild, state.players[player], compact, duration, beat.signal);
  return untilFinished(duration, scene.getAnimations()[0]).then(() => {
    beat.abort();
    scene.remove();
  });
}

export function confirmStick(player, concise) {
  const stick = document.querySelector(`.bet-anchor.seat-${player} .stick`);
  const duration = concise ? 120 : 200;
  const motion = concise && game.table?.effects?.stick ? null : placeStick(stick, duration);
  return untilFinished(duration, motion || null);
}

// A robbed kan has no new discard. Multiple winners can claim the same
// fourth tile, even when the first winner's sheet was shown in between.
export function showWinSource({ players, result, rules }, previous, concise, onSource) {
  const { loser, winner, yaku } = result;
  const kind = winKind(result, previous);
  const seat = tableSeat(players, winner);
  const target = result.source === 'nuki'
    ? document.querySelector(`.nuki-row[data-player="${loser}"] .nuki-pending .mj-tile__face`)
    : result.source === 'kan' ? document.querySelector('.kan-pending .mj-tile__face')
    : winTarget(kind, seat, tableSeat(players, loser), result.hand?.at(-1));
  if (document.hidden) return Promise.resolve();

  const special = kind === 'chankan' || yaku.some(y => ['一発', '海底摸月', '河底撈魚', '嶺上開花'].includes(y.name));
  const limit = limitName(result, rules || {});
  const tier = result.yakuman || result.han >= 13 ? 2 : special || limit ? 1 : 0;
  const options = winLightOptions(game.table?.effects?.win, result, kind, limit, tier);
  const brief = concise || reducedMotion();
  const spec = !brief && game.table?.announcements?.win;
  const duration = spec?.durationMs ?? (brief ? 120 : [300, 440, 560][tier]);
  const beat = new AbortController();
  const claimed = onSource?.({ target, tier, duration, brief, signal: beat.signal });
  const cutin = !brief && makeWinCutin(players, result, duration, target, beat.signal, limit);
  if (!target && !spec && !cutin && !claimed) {
    beat.abort();
    return Promise.resolve();
  }
  const scene = spec ? announcement(kind, seat, spec) : null;
  if (!brief) tablePhase('contact', kind, winner, target, beat.signal, duration);

  // Ron can interrupt a dora's contact light before its 150 ms expire.
  for (const animation of target?.getAnimations() ?? []) {
    if (animation.id === 'dora-contact') animation.cancel();
  }
  // A Level 2 owner keeps the stock anchor, without the Level 1 motion.
  const mark = target && (claimed || options.effect !== 'none');
  const animate = mark && !brief && !claimed && options.effect !== 'outline';
  if (mark) {
    target.classList.add('winning-source');
    if (!animate) target.classList.add('winning-outline');
    if (!claimed && options.color) target.style.setProperty('--win-accent', options.color);
  }
  const light = animate ? sourceLight(target, kind, options, duration, seat) : null;
  const pulse = !animate ? null : target.animate([
    { filter: 'brightness(1)' }, { filter: 'brightness(1.32)', offset: .25 }, { filter: 'brightness(1)' },
  ], { duration });
  // Rotation invalidates the measured coordinates. Keep only the in-place outline.
  const remove = () => light?.remove();
  if (light) window.addEventListener('resize', remove, { once: true });
  return untilFinished(duration, pulse).then(() => {
    beat.abort();
    scene?.remove();
    window.removeEventListener('resize', remove);
    remove();
    if (mark) {
      target.classList.remove('winning-source', 'winning-outline');
      if (!claimed && options.color) target.style.removeProperty('--win-accent');
    }
  });
}

export async function revealDora(state, brief = false) {
  const tile = document.querySelectorAll('#felt .dora-line .mj-tile')[state.dora.length - 1];
  const cue = doraCue(tile, brief);
  await untilFinished(cue.duration, cue.animation);
  cue.clear();
}

// The caller still owns the previous visible hand. Never expose the new
// river, response buttons or a stick during a pre-discard announcement.
export function announceBeforeDiscard(state) {
  clearEffects();
  document.getElementById('announce').textContent = playerName(state.players[state.event.player]) + '、' + notation.yaku('立直');
  return showCall(state, false, 600);
}

// Observe the public slot after the physical rack has projected it. A
// meld's gesture is confined to the declaration beat. No river pickup,
// reshuffling of an older pon, or second discard is simulated.
async function placeHand(state, action, duration, signal) {
  await Promise.resolve();
  const hand = actionHand(signal,state,state.event.player,action,false);
  if (!hand) return;
  activeHand = hand;
  await hand.place(duration);
  if (activeHand === hand) activeHand = null;
}

export async function playTableEvent(state, origin, dwell = standardDwell, concise = false, onContact, signal,
  { announced = false, offer = false, hand, continued = false } = {}) {
  const { type, player } = state.event;
  if (signal?.aborted || document.hidden || concise || reducedMotion()) {
    hand?.stop();
    hand = undefined;
  }
  clearEffects(hand);
  if (document.hidden) return;
  const brief = concise || reducedMotion();
  if (type === 'draw') {
    const duration = Math.min(135, dwell);
    const draw = animateDraw(tableSeat(state.players, player), duration);
    const placement = !brief && !continued && draw && dwell &&
      placeHand(state,'draw',Math.min(300,dwell*1.6),signal);
    if (draw) await Promise.all([untilFinished(duration, draw),placement]);
    // A CPU ability is confirmed together with its real draw. Keep the
    // actor visible before the next discard without announcing a meld.
    if (player && state.event.intervention && !document.hidden && !signal?.aborted) {
      const text = t(state.event.intervention === 'exchange' ? '交換' : '配り直し');
      document.getElementById('announce').textContent = `${playerName(state.players[player])}、${text}`;
      const ms = brief ? 430 : 720;
      const scene = stockCall(state, true, ms, text);
      await untilFinished(ms, scene.getAnimations()[0]);
      scene.remove();
    }
  }
  if (type === 'dora') await revealDora(state, brief);
  if (type === 'discard' || type === 'riichi') {
    const { tile } = state.event;
    // Riichi has its own accent. Only indicators visible at contact count.
    const count = type === 'discard' && tile ? bonusCount(tile, bonusTiles(state)) : 0;
    const motion = origin && !brief && physicalDiscard(signal, state.event, dwell,
      tableSeat(state.players, player), offer, origin, hand);
    const movement = motion || (game.table?.rendering?.mode === 'physical' && brief
      ? null : animateDiscard(tableSeat(state.players, player), origin, dwell, hand));
    if (movement?.tile) {
      const duration = movement.duration ?? discardDuration(dwell);
      const holds = holdRack(origin, duration, !!motion);
      await untilFinished(duration, movement.tile, () => {
        movement.cleanup?.();
        for (const hold of holds) hold.cancel();
      });
    }
    if (hand && (!movement?.tile || document.hidden || signal?.aborted)) {
      hand.stop();
      if (activeHand === hand) activeHand = null;
    }
    if (document.hidden || signal?.aborted) return;
    // Both renderers finish on contact. A later slide after a call
    // decision is silent, even when a browser skipped the last frame.
    onContact?.(count ? 'doraDiscard' : 'discard');
    if (count && !brief) {
      const face = document.querySelector(`.river-anchor.seat-${tableSeat(state.players, player)} .latest-tile .mj-tile__face`);
      // Never hold the next action or change the depth of a settled tile.
      face?.animate([
        { boxShadow: `inset 0 0 ${count >= 2 ? 13 : 9}px 2px #ffc231`,
          backgroundColor: count >= 2 ? '#ffda6180' : '#ffda614d' },
        { boxShadow: 'inset 0 0 0 0 transparent', backgroundColor: 'transparent' },
      ], { id: 'dora-contact', duration: 150, easing: 'ease-out' });
    }
  }
  if (hand && activeHand === hand) {
    await hand.release();
    hand.stop();
    if (activeHand === hand) activeHand = null;
    if (signal?.aborted || document.hidden) return;
  }
  if (!calls[type] || announced) return;
  document.getElementById('announce').textContent = `${playerName(state.players[player])}、${calls[type]}`;
  const { duration, handMs } = callTiming(type, dwell, brief, game.table?.announcements?.call?.durationMs);
  const placement = handMs && !continued && placeHand(state, 'meld', handMs, signal);
  await Promise.all([showCall(state, brief, duration),placement]);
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
  if (game.table?.assists?.touchMatch) installTouchMatch(table, highlight);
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
