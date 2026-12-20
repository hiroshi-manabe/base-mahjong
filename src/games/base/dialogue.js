import { bonusCount, bonusTile } from '../../dora.js';
import { lines } from './dialogue-lines.js';
import { positions } from './free-play.js';

// Keep this a presentation decision. Even a stall uses only what spectators
// can see. In particular, three tsumogiri do not prove a lack of useful draws.
export function dialogueTrigger({ players, event, dora }, random = Math.random) {
  // The human chooses an appearance, never a scripted reaction.
  if (event.player === 0) return;
  const player = players[event.player];
  if (!player || !Object.hasOwn(lines, player.characterId)) return;
  if (event.type === 'riichi') return 'riichi';
  if (['chi', 'pon', 'kan'].includes(event.type)) return 'call';
  if (event.type !== 'discard') return;
  if (bonusCount(event.tile, dora.map(bonusTile))) return 'dora';
  if (player.riichi) return;
  const river = player.discards;
  const last = river.slice(-4);
  if (last.length >= 3 && last.slice(-3).every(d => d.tsumogiri) && (last.length === 3 || !last[0].tsumogiri))
    return 'stall';
  if (random() < 0.075) return 'idle';
}

export function createScript(random = Math.random) {
  const last = new Map();
  let nextLine = 0;
  return (id, trigger, now) => {
    const choices = lines[id]?.[trigger];
    if (!choices) return;
    if (now < nextLine && ['idle', 'stall', 'call'].includes(trigger)) return;
    const key = id + trigger;
    const options = choices.filter(line => line !== last.get(key));
    const line = options[Math.floor(random() * options.length)];
    last.set(key, line);
    nextLine = now + 4700;
    return line;
  };
}

let script = createScript();
let hideTimer;
let sizing;

export function clearDialogue() {
  clearTimeout(hideTimer);
  sizing?.disconnect();
  sizing = undefined;
  document.querySelector('.table-dialogue')?.remove();
}

export function resetDialogue() {
  clearDialogue();
  script = createScript();
}

// Draw one contour so the tail and the body share the same translucent fill.
// The right speaker mirrors the left contour, including the curved tail.
function outline(box, w, h, em, top, tip) {
  const r = Math.min(em * .65, h / 4), half = Math.min(em * .52, h / 4), depth = em * .88;
  const mid = Math.max(r + half, Math.min((top ? w : h) - r - half, tip));
  const above = top ? `H${mid - half} L${mid} ${-depth} L${mid + half} 0` : '';
  const side = top ? '' : tip > h
    ? `L${-depth} ${h + half * .72} Q0 ${h - r} 0 ${h - r - half}`
    : `V${mid + half} Q0 ${mid} ${-depth} ${mid - half * .42} L0 ${mid - half}`;
  box.querySelector('.dialogue-outline path').setAttribute('d',
    `M${r} 0 ${above} H${w - r} Q${w} 0 ${w} ${r} V${h - r} Q${w} ${h} ${w - r} ${h} ` +
    `H${r} Q0 ${h} 0 ${h - r} ${side} V${r} Q0 0 ${r} 0 Z`);
}

// The felt and its badges are replaced on every turn. Keep the bubble on
// the persistent surface and measure the current seat each time it resizes.
function positionLine(surface, box, seat) {
  const badge = surface.querySelector('.nameplate.seat-' + seat);
  if (!badge || !box.isConnected) return;
  const bounds = surface.getBoundingClientRect();
  const plate = badge.getBoundingClientRect();
  const portrait = badge.querySelector('.portrait').getBoundingClientRect();
  const compass = surface.querySelector('.compass').getBoundingClientRect();
  const em = parseFloat(getComputedStyle(box).fontSize);
  const w = box.offsetWidth, h = box.offsetHeight;
  const center = plate.left + plate.width / 2;
  const top = seat === 2 || plate.top < bounds.top + em;
  const left = top ? center - w / 2 : seat === 1 ? plate.left - w - em * 1.1 : plate.right + em * 1.1;
  const x = Math.max(bounds.left + 3, Math.min(left, bounds.right - w - 3));
  // In short landscape layouts keep the middle of the side rivers visible.
  const lift = bounds.height <= 375 && bounds.width >= 1.7 * bounds.height ? h / 2 : 0;
  let y = top ? Math.max(plate.bottom, portrait.bottom) + em : plate.top - lift;
  // A player may still be deciding whether to call this tile. Leave it
  // readable if possible while keeping the tail close to the speaker.
  const latest = surface.querySelector(`.river-anchor.seat-${seat} .latest-tile`)?.getBoundingClientRect();
  if (!top && latest && x < latest.right && x + w > latest.left && y < latest.bottom) {
    y = Math.min(y, Math.max(plate.top - h, latest.top - h - 4));
  }
  // On short phones lift a side bubble just above its portrait. A diagonal
  // tail keeps the speaker identifiable without covering the score panel.
  if (x < compass.right && x + w > compass.left && y + h > compass.top - 4) {
    y = Math.min(compass.top - h - 4, top ? y : plate.top - h);
  }
  y = Math.max(bounds.top + em, Math.min(y, bounds.bottom - h - 3));
  box.style.left = x - bounds.left + 'px';
  box.style.top = y - bounds.top + 'px';
  box.dataset.tail = top ? 'top' : seat === 1 ? 'right' : 'left';
  outline(box, w, h, em, top, top ? center - x : portrait.top + portrait.height / 2 - y);
}

export function showDialogue(state, prefs) {
  if (!prefs.dialogue || state.phase !== 'playing' || state.event.type === 'deal') {
    clearDialogue();
    return;
  }
  const trigger = dialogueTrigger(state);
  if (!trigger) return;
  const seat = state.event.player;
  const surface = document.querySelector('.table-surface');
  const portrait = surface?.querySelector(`.nameplate.seat-${seat} .portrait`);
  if (!portrait) return;
  const id = state.players[seat].characterId;
  const line = script(id, trigger, performance.now());
  if (!line) return;
  clearDialogue();
  const box = document.createElement('div');
  box.className = 'table-dialogue';
  box.setAttribute('role', 'status');
  box.dataset.trigger = trigger;
  box.innerHTML = `<svg class="dialogue-outline" aria-hidden="true"><path/></svg>
    <div class="dialogue-content"><div class="dialogue-speaker">${positions[seat]} <b></b></div><span></span></div>`;
  box.querySelector('b').textContent = id;
  box.querySelector('span').textContent = line;
  const face = portrait.cloneNode(true);
  face.setAttribute('class', 'dialogue-portrait');
  box.prepend(face);
  surface.append(box);
  const update = () => positionLine(surface, box, seat);
  update();
  sizing = new ResizeObserver(update);
  sizing.observe(surface);
  sizing.observe(box);
  hideTimer = setTimeout(clearDialogue, 1900);
}

export function showWinDialogue(dialog, state, prefs) {
  const caption = dialog.querySelector('.score-win .score-player');
  if (!caption || !prefs.dialogue) return;
  const { winner, yakuman, han } = state.result;
  if (winner === 0) return;
  const id = state.players[winner]?.characterId;
  const line = script(id, yakuman || han >= 13 ? 'yakuman' : 'win', performance.now());
  if (!line) return;
  const quote = document.createElement('span');
  quote.className = 'win-dialogue';
  quote.textContent = line;
  caption.append(quote);
}
