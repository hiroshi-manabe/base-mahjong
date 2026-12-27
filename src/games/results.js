import { orderOf } from '../engine/scoring.js';

// Treat the result as a public view. In particular neither a saved match nor
// the losing players' concealed hands belong in a presentation extension.
function freeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function winData(win) {
  const { kind, winner, loser, fu, han, yakuman, points } = win;
  return {
    kind, winner, loser, fu, han, yakuman, points,
    deltas: [...win.deltas],
    hand: [...(win.hand || [])], uraDora: [...(win.uraDora || [])],
    melds: (win.melds || []).map(({ kind, tiles, calledIndex, from, concealed, added }) =>
      ({ kind, tiles: [...tiles], calledIndex, from, concealed, added })),
    yaku: win.yaku.map(({ name, han, yakuman, liable }) => ({ name, han, yakuman, liable: liable ?? null })),
  };
}

export function settlementData(s) {
  const { roundWind, handNumber, honba, result: r } = s;
  const draw = r.kind === 'draw';
  const exhaustive = draw && r.title === '流局';
  // Each ron is paid separately. Scores at the second win already include
  // the first transfer, so add only the current deltas to get final balances.
  const wins = draw ? [] : [...(r.previousWins || []), r].map(winData);
  const seats = s.players.map(({ id, name, wind, score }) => {
    const after = score + r.deltas[id];
    const delta = draw ? r.deltas[id] : wins.reduce((sum, w) => sum + w.deltas[id], 0);
    return {
      id, name, wind, before: after - delta, delta, after,
      winner: wins.some(w => w.winner === id),
      discarder: r.kind === 'ron' && r.loser === id,
      liable: wins.some(w => w.yaku.some(y => y.liable === id)),
      tenpai: exhaustive ? r.revealed.some(h => h.id === id) : null,
    };
  });
  // Player IDs never rotate. Each advance of the hand number rotates
  // East once. Honba and a change of prevailing wind do not alter ties.
  const east = seats.find(seat => seat.wind === '東');
  const first = ((east?.id ?? 0) - ((handNumber ?? 1) - 1) + seats.length) % seats.length;
  for (const key of ['before','after']) {
    const order = orderOf(seats.map(seat => seat[key]), first);
    for (const seat of seats) seat[key + 'Rank'] = order.indexOf(seat.id) + 1;
  }
  const deposits = wins.flatMap(w => w.deltas).reduce((sum, d) => sum + d, 0);
  const honbaPoints = wins.reduce((sum, w) => sum + w.deltas[w.winner] - w.points, 0) - deposits;
  return freeze({
    kind: r.kind, title: r.title, roundWind, handNumber, honba, honbaPoints,
    deposits, unclaimedSticks: draw ? s.riichiSticks : 0, moreWinners: !!r.moreWinners,
    dealerRepeats: r.dealerRepeats ?? null, dora: [...(s.dora || [])], seats, wins,
  });
}

export function standingsData(s) {
  return freeze({
    kind: 'final',
    standings: s.standings.map(({ id, rank, score, points }) =>
      ({ id, name: s.players[id].name, rank, score, points })),
  });
}
