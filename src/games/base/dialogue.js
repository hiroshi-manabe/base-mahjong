import { bonusCount, bonusTile } from '../../dora.js';
import { lines } from './dialogue-lines.js';

// Keep this a presentation decision. Even a stall uses only what spectators
// can see. In particular, three tsumogiri do not prove a lack of useful draws.
export function dialogueTrigger({ players, event, dora }, random = Math.random) {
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
function clearLine() {
  clearTimeout(hideTimer);
  sizing?.disconnect();
  document.querySelector('#game-rail .table-dialogue')?.remove();
}

export function resetDialogue() {
  clearLine();
  script = createScript();
}

// Use only the non-interactive part of the rail. The title remains in flow
// under a narrow caption, so controls do not shift under a finger.
function positionLine(rail, box) {
  const bounds = rail.getBoundingClientRect();
  const controls = rail.querySelector('.rail-prefs').getBoundingClientRect();
  const label = rail.querySelector('.table-type').getBoundingClientRect();
  const side = getComputedStyle(rail).flexDirection === 'column';
  const start = parseFloat(getComputedStyle(rail).paddingLeft);
  const spare = controls.left - label.right;
  const keepLabel = !side && spare >= 230;
  const left = keepLabel ? label.right - bounds.left + 10 : start;
  const tight = !side && controls.left - bounds.left < 96 && start < 8;
  const width = side ? controls.width : tight ? controls.left - bounds.left : controls.left - bounds.left - left - 4;
  box.classList.toggle('over-title', !keepLabel);
  box.classList.toggle('narrow', width < 215);
  box.classList.toggle('tiny', width < 100);
  box.classList.toggle('tight', tight);
  box.style.left = (tight ? 0 : left) + 'px';
  box.style.top = (side ? controls.top - bounds.top : bounds.height) / 2 + 'px';
  box.style.maxWidth = Math.max(0, width) + 'px';
}

export function showDialogue(state, prefs) {
  const type = state.event.type;
  if (!prefs.dialogue || state.phase !== 'playing' || type === 'deal') {
    clearLine();
    return;
  }
  const trigger = dialogueTrigger(state);
  if (!trigger) return;
  const rail = document.querySelector('#game-rail');
  const player = state.players[state.event.player];
  const line = script(player.characterId, trigger, performance.now());
  if (!line || !rail) return;
  clearLine();
  const box = document.createElement('div');
  box.className = 'table-dialogue';
  box.setAttribute('role', 'status');
  box.dataset.trigger = trigger;
  const speaker = document.createElement('b');
  speaker.textContent = player.characterId;
  box.append(speaker, ' ' + line);
  rail.append(box);
  const update = () => positionLine(rail, box);
  update();
  sizing = new ResizeObserver(update);
  sizing.observe(rail);
  sizing.observe(rail.querySelector('.rail-prefs'));
  hideTimer = setTimeout(clearLine, 2850);
}

export function showWinDialogue(dialog, state, prefs) {
  const caption = dialog.querySelector('.score-win .score-player');
  if (!caption || !prefs.dialogue) return;
  const { winner, yakuman, han } = state.result;
  const id = state.players[winner]?.characterId;
  const line = script(id, yakuman || han >= 13 ? 'yakuman' : 'win', performance.now());
  if (!line) return;
  const quote = document.createElement('span');
  quote.className = 'win-dialogue';
  quote.textContent = line;
  caption.append(quote);
}
