import { shape } from '../engine/cpu/shape.js';
import { bonusCount, bonusTiles } from '../dora.js';
import { handAction } from '../call-controls.js';

const decisions = new Set(['discard','riichi','tsumo','ron','nuki','chi','pon','kan','abort','pass']);
const face = code => code.replace('0','5');

// Scenario powers and any new action types require the player's decision.
export function canDelegate(state) {
  return state?.phase === 'playing' && !state.presenting && state.actions.length > 0 &&
    state.actions.every(a => decisions.has(a.type));
}

// A zero shanten count on a draw can mean that only a different discard
// reaches tenpai. Preserve the current wait, including a dead/furiten wait.
export function canStartTenpaiAuto(state) {
  if (state?.phase !== 'playing' || state.presenting) return false;
  if (state.players[0].riichi) return true;
  if (!state.drawn) return !!state.waits?.length;
  return state.actions.some(a => a.type === 'tsumo') ||
    !!state.previews?.[state.drawn]?.waits?.length && !!handAction(state,state.actions,false,state.hand.length);
}

// Per-hand switch. The separate preference to turn it on after a *paid*
// declaration belongs to the player. Neither a resume nor a rejected riichi
// should trigger it. A kan decision stays manual through the replacement draw.
export class TenpaiAuto {
  active = false;
  paused = false;

  reset() {
    this.active = this.paused = false;
  }

  update(state, start = false) {
    if (state.phase !== 'playing' || state.event.type === 'deal') return this.reset();
    if (start) this.active = true;
    if (!this.active) return;
    if (state.event.player === 0 && ['discard','riichi'].includes(state.event.type)) {
      this.paused = false;
      if (!canStartTenpaiAuto(state)) return this.reset();
    }
    if (state.turn === 0 && state.drawn && state.actions.some(a => ['kan','nuki'].includes(a.type)))
      this.paused = true;
  }

  action(state) {
    if (!this.active || this.paused || !canDelegate(state)) return;
    const win = state.actions.find(a => a.type === 'ron' || a.type === 'tsumo');
    if (win) return win;
    const pass = state.actions.find(a => a.type === 'pass');
    if (pass) return pass;
    if (state.turn === 0 && state.drawn && canStartTenpaiAuto(state) &&
        state.actions.every(a => ['discard','riichi'].includes(a.type)))
      return handAction(state,state.actions,false,state.hand.length);
  }
}

// shape() uses suit counts and exposed groups. Build just that input
// from tiles visible to the player. No saves, worker data or future draws.
function evaluate(tiles, melds) {
  const counts = {m:Array(10).fill(0), p:Array(10).fill(0), s:Array(10).fill(0), z:Array(8).fill(0)};
  for (const tile of tiles) {
    const [s,n] = face(tile);
    counts[s][n]++;
  }
  const exposed = melds.map(m => m.tiles[0][0] + m.tiles.map(t => t[1]).join(''));
  return shape({_bingpai:counts, _fulou:exposed}, true);
}

function inventory({players, hand, drawn, dora, rules}) {
  const seen = new Map();
  function mark(code) {
    const key = face(code);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  hand.forEach(mark);
  if (drawn) mark(drawn);
  dora.forEach(mark);
  for (const player of players) {
    for (const d of player.discards) if (!d.called) mark(d.tile);
    for (const meld of player.melds) meld.tiles.forEach(mark);
    for (let i = 0; i < player.north; i++) mark('z4');
  }
  return code => rules?.sanma && /^m[2-8]$/.test(code) ? 0 : Math.max(0, 4 - (seen.get(code) ?? 0));
}

// Prefer a closed hand. An improving value pon secures a yaku even
// when the following discard cannot be chosen until after the call.
function improvingPon(state, actions) {
  const self = state.players[0];
  const pon = actions.find(a => a.type === 'pon');
  const code = pon?.tiles[0];
  const wind = code && '東南西北'[Number(code[1])-1];
  if (!code || code[0] !== 'z' || (wind && wind !== self.wind && wind !== state.roundWind)) return;
  const rest = [...state.hand];
  for (let i=0; i<2; i++) {
    const at = rest.indexOf(code);
    if (at < 0) return;
    rest.splice(at, 1);
  }
  return rest.some((discard, i) => discard !== code && evaluate(rest.filter((_, j) => i !== j),
    [...self.melds, pon]).distance < state.shanten) ? pon : undefined;
}

export function autoplayAction(state, actions = state.actions) {
  // Call preferences may remove actions. Only accept the worker's original
  // choices from this turn, even if a stale choice has the same face and ID.
  if (!canDelegate(state) || !actions.every(a => state.actions.includes(a))) return;
  const win = actions.find(a => a.type === 'tsumo' || a.type === 'ron');
  if (win) return win;
  const self = state.players[0];
  const threats = state.players.slice(1).filter(p => p.riichi);
  const pass = actions.find(a => a.type === 'pass');
  if (pass) return threats.length ? pass : improvingPon(state, actions) ?? pass;

  const hand = state.drawn ? [...state.hand, state.drawn] : state.hand;
  const unseen = inventory(state);
  const bonuses = bonusTiles(state);
  const abort = actions.find(a => a.type === 'abort');
  const terminals = new Set(hand.filter(t => t[0] === 'z' || /[19]$/.test(t)));
  if (abort && state.shanten >= 3 && terminals.size <= 10) return abort;

  let best, highest = -Infinity;
  for (const a of actions) {
    const extracting = a.type === 'nuki';
    if (!extracting && a.type !== 'discard') continue;
    const index = a.drawn ? state.hand.length : state.hand.indexOf(a.tile);
    const {distance, outs} = evaluate(hand.filter((_, i) => i !== index), self.melds);
    const live = outs.reduce((sum, t) => sum + unseen(t), 0);
    const preview = !extracting && state.previews?.[a.tile];
    const riichi = distance === 0 && live && !extracting && !preview?.furiten &&
      actions.find(r => r.type === 'riichi' && r.tile === a.tile && !!r.drawn === !!a.drawn);
    const danger = threats.filter(p => !p.discards.some(d => face(d.tile) === face(a.tile))).length;
    // Seek a lower shanten first, then live draws. Against riichi while
    // far from tenpai, allow a step back to discard a known safe tile.
    let score = -distance + live / 80;
    score += extracting ? .25 : -.1 * bonusCount(a.tile, bonuses);
    if (riichi) score += .12;
    if (preview?.furiten) score -= .15;
    if (!live) score -= .4;
    score -= danger * (distance >= 2 ? 1.6 : distance === 1 ? .5 : .1);
    if (a.drawn) score += .001;
    if (score > highest) {
      highest = score;
      best = riichi || a;
    }
  }
  return best;
}
