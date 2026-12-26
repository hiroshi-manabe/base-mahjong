// An exhaustive draw is settled in wind order, with East at index 0.
// Each nagashi winner receives a mangan tsumo from the other two seats,
// including any other nagashi winner. Honba and deposits carry over.
const manganTsumo = [
  [8000, -4000, -4000],
  [-4000, 6000, -2000],
  [-4000, -2000, 6000],
]

export function drawPayments(tenpai, nagashi = []) {
  if (nagashi.some(Boolean)) {
    const delta = [0, 0, 0]
    nagashi.forEach((won, seat) => {
      if (won) manganTsumo[seat].forEach((points, payer) => { delta[payer] += points })
    })
    return delta
  }
  // Each noten player gives each tenpai player 1,000 points.
  const ready = tenpai.filter(Boolean).length
  return tenpai.map(t => ((t ? 3 : 0) - ready) * 1000)
}

// Scores are in fixed player order. Stable sorting resolves ties in
// starting wind order even when the current dealer has changed.
function orderOf(scores, first) {
  return [first, (first + 1) % 3, (first + 2) % 3].sort((a, b) => scores[b] - scores[a])
}

// Test the just-settled hand before advancing or awarding leftover sticks.
export function endsMatch({ length = 'east', hand, scores, first, repeat, abortive = false }) {
  if (length === 'single' || Math.min(...scores) < 0) return true
  const last = length === 'south' ? 5 : 2
  if (hand < last) return false
  const enough = Math.max(...scores) >= 40000
  if (hand === last && repeat) {
    return !abortive && enough && orderOf(scores, first)[0] === (first + hand) % 3
  }
  return enough || (!repeat && hand >= last + 3)
}

export function settlement(scores, first, sticks = 0) {
  const order = orderOf(scores, first)
  const rank = scores.map((_, id) => order.indexOf(id) + 1)
  const defen = [...scores]
  defen[order[0]] += sticks * 1000
  const bonus = [20 + 15, 0, -20] // uma plus the three 5,000-point differences for first
  const point = defen.map((n, id) => ((n - 40000) / 1000 + bonus[rank[id] - 1]).toFixed(1))
  return { defen, rank, point }
}
