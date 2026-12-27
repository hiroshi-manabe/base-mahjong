// Adjacent copies may share an action. The draw slot is distinct even
// when it holds the same face as the last tile in the hand.
export function handAction(state, actions, riichi, index) {
  const drawn = index === state.hand.length;
  const code = drawn ? state.drawn : state.hand[index];
  if (code) return actions.find(a => a.type === (riichi ? 'riichi' : 'discard') &&
    a.tile === code && !!a.drawn === drawn);
}

// Only an opponent's call window includes a pass. Own-turn kan, riichi and
// nine-terminals decisions stay available under every call setting.
export function callChoices(state, prefs, autoTsumogiri = false) {
  const { actions } = state;
  const win = prefs.autoWin && actions.find(a => a.type === 'ron' || a.type === 'tsumo');
  if (win) return { manual: [], automatic: win };

  // A drawn tile may share its face with another tile in the hand. Never
  // infer its identity from the tile code alone, or skip a special decision.
  if (autoTsumogiri && state.phase === 'playing' && state.turn === 0 && !state.presenting &&
      state.drawn && actions.every(a => a.type === 'discard')) {
    const drawn = handAction(state, actions, false, state.hand.length);
    if (drawn) return { manual: [], automatic: drawn };
  }

  const pass = actions.find(a => a.type === 'pass');
  if (!pass || (!prefs.noCalls && !prefs.valueCallsOnly)) return { manual: actions };

  const manual = actions.filter(a => {
    if (!['chi', 'pon', 'kan'].includes(a.type)) return true;
    if (prefs.noCalls || a.type === 'chi') return false;
    const tile = a.tiles[0];
    if (tile[0] !== 'z') return false;
    const rank = Number(tile[1]);
    const wind = '東南西北'[rank - 1];
    return rank >= 5 || wind === state.roundWind || wind === state.players[0].wind;
  });
  return manual.length === 1 ? { manual: [], automatic: pass } : { manual };
}
