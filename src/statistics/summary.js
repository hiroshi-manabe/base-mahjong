export const me = match => match.standings.find(p => p.id === 0)
export const level = match => match.legacy ? 'legacy' : match.rules.level
export const win = hand => hand.wins.find(w => w.winner === 0)
export const lost = hand => hand.wins.some(w => w.loser === 0)
export const mean = (items, get) => items.length ? items.reduce((s,x) => s + get(x), 0) / items.length : null
export const rate = (items, test) => items.length ? items.filter(test).length / items.length : null

export function select(records, {format = 'regular', strength = '', opponent = '', recent = 0} = {}) {
  return records.filter(m =>
    (format === 'regular' ? m.rules.length !== 'single' : !format || m.rules.length === format)
    && (!strength || level(m) === strength)
    && (!opponent || m.lineup.slice(1).includes(opponent)))
    .sort((a,b) => a.date - b.date).slice(-Number(recent))
}

function streak(results, places) {
  let best = 0, current = 0
  for (const p of results) {
    current = p.rank <= places ? current + 1 : 0
    best = Math.max(current, best)
  }
  return best
}

export function summarize(matches) {
  const results = matches.map(me)
  const hands = matches.flatMap(m => m.hands)
  const wins = hands.flatMap(h => h.wins.filter(w => w.winner === 0))
  const deals = hands.filter(lost)
  const ready = hands.filter(h => h.riichi)
  const calls = hands.filter(h => h.open)
  const draws = hands.filter(h => h.draw === '流局')
  const normal = wins.filter(w => !w.yakuman)
  const counts = new Map()
  for (const w of wins) {
    const names = w.yaku.map(y => y.name.replace(/^(役牌|場風|自風) .*/, '役牌')
      .replace('国士無双十三面','国士無双').replace('四暗刻単騎','四暗刻').replace('純正九蓮宝燈','九蓮宝燈'))
    for (const name of new Set(names)) counts.set(name, (counts.get(name) || 0) + 1)
  }
  counts.set('流し満貫', hands.filter(h => h.nagashi).length)
  let points = 0
  const cumulative = results.map(p => (points += Math.round(p.points * 10)) / 10)
  return {
    results, hands, wins, deals, ready, calls, draws, normal, counts, cumulative,
    ranks: [1,2,3,4].map(rank => results.filter(p => p.rank === rank).length),
    firstRun: streak(results, 1), pairRun: streak(results, 2),
    avgRank: mean(results, p => p.rank), avgScore: mean(results, p => p.points),
    winRate: rate(hands, win), lossRate: rate(hands, lost),
    avgWin: mean(wins, w => w.points), avgTurn: mean(wins, w => w.turn),
    avgLoss: mean(deals, h => h.wins.reduce((s,w) => s + w.loss, 0)),
    avgDora: mean(normal, w => w.yaku.reduce((s,y) => s + (y.name.endsWith('ドラ') ? y.han : 0), 0)),
  }
}
