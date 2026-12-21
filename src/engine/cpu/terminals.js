import Majiang from '../core.js'
import { orderOf } from '../scoring.js'

export const orphans = ['m1','m9','p1','p9','s1','s9','z1','z2','z3','z4','z5','z6','z7']

function otherDistance(hand) {
  return Math.min(Majiang.Util.xiangting_yiban(hand), Majiang.Util.xiangting_qidui(hand))
}

// Mangan, haneman and yakuman all use the same split. Each player
// pays exactly 100 points per honba regardless of the dealer's share.
function tsumoDelta(pos, unit) {
  const me = pos.seat
  return pos.scores.map((_, i) => i === me
    ? unit * (me ? 4 : 6) + 300 * pos.honba + 1000 * pos.sticks
    : -unit * (!me || !i ? 2 : 1) - 100 * pos.honba)
}

// Consider a four-shanten chase only when even a mangan tsumo is
// insufficient to move up. Compare with the next place, including ties,
// rather than the leader. With another scheduled hand, demand a bigger gap.
function needsSwing(pos) {
  if (pos.left > 1 || pos.rank === 1 || pos.bonus[0] === pos.bonus[pos.rank-1]) return false
  const order = orderOf(pos.scores, pos.first)
  const me = pos.seat
  if (pos.rank < 4 && pos.scores[me] - pos.scores[order[pos.rank]] < 12000) return false
  const delta = tsumoDelta(pos, pos.left ? 3000 : 2000)
  const scores = pos.scores.map((n, i) => n + delta[i])
  return orderOf(scores, pos.first).indexOf(me) + 1 >= pos.rank
}

// Chance of seeing a type in our next draws, sampling without replacement
// from all unseen tiles. Multiplying these chances for different types is
// an approximation. A single exhausted type rules out a win altogether.
function hit(copies, unseen, draws) {
  let miss = 1
  for (let i = 0; i < draws; i++) miss *= 1 - copies / (unseen - i)
  return 1 - miss
}

// Reassess after every public event. Never lock the hand into a route
// that has dried up or displaced a nearer ordinary or seven-pairs hand.
export function kokushiPlan(pos, hand) {
  if (!pos.strong || hand._fulou.length) return null
  let pair = false, singles = 0
  const missing = []
  for (const face of orphans) {
    const count = hand._bingpai[face[0]][face[1]]
    if (count >= 2) pair = true
    else if (count) singles += pos.pool[face[0]][face[1]]
    else {
      const copies = pos.pool[face[0]][face[1]]
      if (!copies || missing.length === 4) return null
      missing.push(copies)
    }
  }
  const distance = missing.length - Number(pair)
  if (distance < 0 || (distance === 4 && !needsSwing(pos))) return null
  const draws = Math.min(pos.turns, Math.floor((pos.remaining + (4 + pos.turn - pos.seat) % 4) / 4))
  if (draws < distance || otherDistance(hand) <= distance) return null
  if (!distance) return { distance, value: 0 } // actual waits are scored by bestWait
  let chance = pair ? 1 : hit(singles, pos.unseen, draws)
  for (const copies of missing) chance *= hit(copies, pos.unseen, draws)

  // Allow the last tile to come from a discard. Compare the settlement
  // from each payer, since a direct hit can change the resulting order.
  const me = pos.seat
  const points = (me ? 32000 : 48000) + 300 * pos.honba
  let gain = pos.after(tsumoDelta(pos, 8000)) - pos.miss
  const ron = 0.65
  for (const o of pos.opponents) {
    gain += ron * (pos.transfer(me, o.seat, points) - pos.miss)
  }
  const value = Math.min(chance, 1 / (1 + 3 * ron)) * gain * (1 - 0.37 * pos.threat) ** distance
  return value > 0 ? { distance, value } : null
}

// The caller has already checked the referee's nine-terminals rule.
export function shouldAbortNine(player, pos) {
  if (otherDistance(player.shoupai) < 4) return false
  if (!pos.rule['場数']) {
    const average = pos.bonus.reduce((s,x) => s+x, 0) / 4
    if (pos.bonus[pos.rank-1] < average) return false
  }
  const plan = kokushiPlan(pos, player.shoupai)
  return !plan || (plan.distance > 1 && plan.value < pos.abortValue())
}
