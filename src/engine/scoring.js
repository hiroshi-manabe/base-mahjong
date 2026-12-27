// The displayed key selects an allowed pair. Match length and extension
// threshold are independent of the points used for settlement.
export const SCORE_PAIRS = {
  '25/30': [25000, 30000], '25/25': [25000, 25000],
  '30/30': [30000, 30000], '20/25': [20000, 25000],
}
export const UMA = {
  'none': [0, 0, 0, 0], '5-10': [10, 5, -5, -10],
  '5-15': [15, 5, -5, -15], '10-20': [20, 10, -10, -20],
  '10-30': [30, 10, -10, -30],
}
export const PRESETS = [
  ['標準', '25/30', '10-20'], ['順位点控えめ', '25/25', '5-15'],
  ['Mリーグ式', '25/30', '10-30'], ['最高位戦式', '30/30', '10-30'],
  ['短期戦', '20/25', '10-30'],
]
export const TARGETS = [25000, 30000, 35000, 40000]
export const LEVELS = { easy: '入門', normal: '標準', strong: '強い' }

export function scoringOptions({ points, uma, target, level }) {
  const valid = (choices, key) => typeof key === 'string' && Object.hasOwn(choices, key)
  return {
    points: valid(SCORE_PAIRS, points) ? points : '25/30',
    uma: valid(UMA, uma) ? uma : '10-20',
    target: TARGETS.includes(target) ? target : 30000,
    level: valid(LEVELS, level) ? level : 'normal',
  }
}

// Seat order for the referee is by player ID. Forecasts can use wind
// order instead, provided first is also expressed in wind order.
export function orderOf(scores, first) {
  return Array.from({ length: scores.length }, (_, i) => (first + i) % scores.length)
    .sort((a,b) => scores[b] - scores[a])
}

export function bonuses(rule) {
  const bonus = rule['順位点'].map(Number)
  bonus[0] += 4 * ((rule['返し点'] ?? 30000) - rule['配給原点']) / 1000
  return bonus
}

export function settlement(rule, scores, first, sticks) {
  const order = orderOf(scores, first)
  const defen = [...scores]
  defen[order[0]] += sticks * 1000
  const bonus = bonuses(rule)
  const rank = scores.map((_, id) => order.indexOf(id) + 1)
  const point = defen.map((n, id) =>
    ((n - (rule['返し点'] ?? 30000)) / 1000 + bonus[rank[id] - 1]).toFixed(1))
  return { defen, rank, point }
}

// hand is zero-based, before advancing. Deposits are awarded only
// after this check. The extension lasts at most one extra wind.
export function endsMatch(rule, hand, scores, first, repeat, abortive = false) {
  const scheduled = rule['場数'] * 4
  if (!scheduled || (rule['トビ終了あり'] && Math.min(...scores) < 0)) return true
  if (hand < scheduled - 1) return false
  const enough = Math.max(...scores) >= (rule['終局点'] ?? 30000)
  if (hand === scheduled - 1 && repeat) {
    return !abortive && rule['オーラス止めあり'] && enough &&
      orderOf(scores, first)[0] === (first + hand) % 4
  }
  return !rule['延長戦方式'] || enough || (!repeat && hand >= scheduled + 3)
}
