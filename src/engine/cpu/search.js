import { bonusCount } from '../../dora.js'
import { shape } from './shape.js'
import { tileFace, isValue, isTerminalOrHonor } from './position.js'
import { liveCopies, bestWait, evaluateWait } from './waits.js'
import { discardAdvice } from './advice.js'
import { measurements } from './features.js'
import { nagashiDiscard } from './nagashi.js'
import { kokushiPlan } from './terminals.js'

function countOuts(pos, outs) {
  let n = 0
  for (const p of outs) n += pos.pool[p[0]][p[1]]
  return n
}

// Count the missing tiles of a particular three-sequence yaku. Open
// groups are irrevocable. At most one of the four groups can be outside
// the pattern. The rest of the hand (including its pair) still has to
// fit, so only award a fraction of a han until the scorer can verify it.
function sequenceRoute(hand, pos, distance) {
  const fixed = hand._fulou.map(m => m.replaceAll('0','5').replace(/[+=-]/,''))
  function missing(s, start) {
    let absent = 0
    for (let n = start; n < start+3; n++) if (!hand._bingpai[s][n]) {
      if (!pos.pool[s][n]) return 10
      absent++
    }
    return absent
  }
  const limit = Math.min(2, distance)
  function fits(suit, start) {
    let unused = fixed.length, gap = 0
    for (let i = 0; i < 3; i++) {
      const s = suit || 'mps'[i], n = start || 1 + 3*i
      if (fixed.includes(s + n + (n+1) + (n+2))) unused--
      else gap += missing(s, n)
      if (gap > limit) return false
    }
    return unused <= 1
  }
  for (let n = 1; n <= 7; n++) if (fits(null, n)) return true
  for (const s of 'mps') if (fits(s, null)) return true
  return false
}

// The public calls constrain which routes to a yaku can still work.
// Exact hand scores replace this estimate at the tenpai frontier.
function potential(hand, pos, distance) {
  let fan = 0, honors = 0, pairs = 0, ends = 0, valuePair = false, triplets = 0
  const counts = hand._bingpai
  const sizes = [0,0,0]
  for (const [i,s] of ['m','p','s','z'].entries()) {
    const a = counts[s]
    if (i < 3) {
      fan += a[0]
      ends += a[1] + a[9]
    }
    for (let n = 1; n < a.length; n++) {
      if (!a[n]) continue
      if (i === 3) {
        honors += a[n]
        if (isValue(s, n, pos.seat, pos.wind)) {
          if (a[n] === 2 && pos.pool[s][n]) valuePair = true
          if (a[n] >= 3) fan += 1 + Number(n === pos.seat+1 && n === pos.wind+1)
        }
      }
      else sizes[i] += a[n]
      if (a[n] >= 2) pairs++
      if (a[n] >= 3) triplets++
    }
  }
  let fixedYaku = fan > counts.m[0] + counts.p[0] + counts.s[0]
  for (const p of pos.dora) fan += counts[p[0]][p[1]]
  let simples = pos.rule['クイタンあり'] || hand.menqian
  let flush = null, ponOnly = true
  for (const m of hand._fulou) {
    if (isValue(m[0], +m[1], pos.seat, pos.wind)) {
      fan += 1 + Number(+m[1] === pos.seat+1 && +m[1] === pos.wind+1)
      fixedYaku = true
    }
    if (/^z|[19]/.test(m)) simples = false
    if (m[0] !== 'z') {
      const suit = 'mps'.indexOf(m[0])
      if (flush === null) flush = suit
      if (flush !== suit) flush = -1
      sizes[suit] += 3
    }
    else honors += 3
    if (!/^[mpsz](\d)\1\1/.test(m.replaceAll('0','5'))) ponOnly = false
    for (const n of m.match(/\d/g)) fan += bonusCount(m[0] + n, pos.dora)
  }
  const bestSuit = flush ?? sizes.indexOf(Math.max(...sizes))
  const flushTiles = bestSuit < 0 ? 0 : sizes[bestSuit] + honors
  const mixed = flushTiles >= Math.max(10, 13-distance)
  const tanyao = simples && ends + honors <= distance
  const sets = ponOnly && triplets + hand._fulou.length + pairs >= 5
  if (tanyao) fan += (ends + honors ? 0.45 : 0.9)
  if (mixed) fan += flushTiles === 13 ? 2 : 0.7
  if (valuePair) fan += 0.55
  const likely = fixedYaku || tanyao || valuePair || mixed || sets
  const sequences = !likely && !hand.menqian && sequenceRoute(hand, pos, distance)
  const route = likely || hand.menqian || sequences
  if (hand.menqian) fan += 1.55
  return { fan, route, pairs, valuePair, fixedYaku, tanyao, mixed }
}

function distinctDiscards(player, hand) {
  // Prefer tsumogiri when the same physical face can leave from either slot.
  const legal = player.get_dapai(hand)
  if (legal.at(-1)?.endsWith('_')) {
    const dup = legal.indexOf(legal.at(-1).slice(0,2))
    if (dup >= 0) legal.splice(dup, 1)
  }
  return legal
}

// Use the referee's discard list for both a draw and a simulated
// call. The first and second discards can each cause furiten.
function bestFollowup(player, pos, next, tile, afterDraw, canDeclare) {
  let best = 0
  for (const p of distinctDiscards(player, next)) {
    const after = next.clone().dapai(p)
    if (shape(after)) continue
    const waits = shape(after, true).outs
    const thrown = tile && waits.includes(tileFace(tile)) ? tile : p
    const wait = bestWait(player, pos, after, waits, thrown, canDeclare, afterDraw)
    // Value a useful draw net of the danger of the following discard.
    const cost = pos.threat >= 0.2 ? pos.risk(p) * pos.caution : 0
    best = Math.max(best, wait.value - cost)
  }
  return best
}

function oneAway(player, pos, row, horizon) {
  const { hand, tile, potential: route } = row
  const afterDraw = tile ? 4 : 4 - (4 + pos.turn - pos.seat) % 4
  const declare = pos.remaining - afterDraw >= 4 && (!pos.rule['トビ終了あり'] || pos.scores[pos.seat] >= 1000)
  const canCall = pos.remaining > 4 && (!hand.menqian || route.valuePair || route.tanyao || route.fixedYaku)
  const chances = []
  for (const face of row.outs) {
    for (const [draw, copies] of liveCopies(pos.pool, face)) {
      if (!copies) continue
      const n = +draw[1] || 5, pool = pos.pool[draw[0]]
      pool[n]--
      if (draw[1] === '0') pool[0]--
      const best = bestFollowup(player, pos, hand.clone().zimo(draw), tile, afterDraw, declare)
      if (best) chances.push([best, copies / pos.unseen])
      // Only one player can offer a chi, any of three can offer a pon.
      // Never count the same discard twice when both are available.
      let pon = 0, chi = 0
      if (canCall) {
        for (const m of player.get_peng_mianzi(hand, draw+'-')) {
          pon = Math.max(pon, bestFollowup(player, pos, hand.clone().fulou(m), tile, afterDraw, false))
        }
        for (const m of player.get_chi_mianzi(hand, draw+'-')) {
          chi = Math.max(chi, bestFollowup(player, pos, hand.clone().fulou(m), tile, afterDraw, false))
        }
      }
      if (pon || chi) {
        const rate = draw[1] === '0' || pos.dora.includes(face) ? 0.21 :
          draw[0] === 'z' || /[19]/.test(draw[1]) ? 0.77 : 0.43
        for (const o of pos.opponents) {
          const value = (o.seat + 1) % 4 === pos.seat ? Math.max(chi, pon) : pon
          if (value) chances.push([value, copies * (o.riichi ? 1 : rate) / pos.unseen])
        }
      }
      pool[n]++
      if (draw[1] === '0') pool[0]++
    }
  }
  // Back up one turn at a time. A cheap call may be declined if
  // waiting for a better tenpai has more value in the remaining turns.
  let ev = 0
  for (let i = 0; i < horizon; i++) {
    let mass = 0, gain = 0
    for (const [value, rate] of chances) if (value > ev) {
      gain += rate * (value-ev)
      mass += rate
    }
    if (mass) ev += (1-Math.exp(-mass)) * gain / mass
  }
  return ev
}

// At two shanten estimate how many copies still improve the next
// hand. Red and ordinary fives have the same effect on shape here.
function nextAcceptance(player, pos, row) {
  let total = 0
  for (const face of row.outs) {
    const suit = pos.pool[face[0]], n = +face[1]
    const count = suit[n]
    if (!count) continue
    const next = row.hand.clone().zimo(face)
    suit[n]--
    let best = 0
    for (const p of distinctDiscards(player, next)) {
      if (p === face + '_') continue
      const after = next.clone().dapai(p)
      if (shape(after) >= row.distance) continue
      best = Math.max(best, countOuts(pos, shape(after, true).outs))
    }
    suit[n]++
    total += count * best
  }
  return total / row.live
}

function progress(player, pos, row, deep) {
  const { distance, live, hand, potential: route } = row
  const { speed, value } = player.style
  // After our discard, it takes four live tiles to get another draw.
  // With fewer than four only an intervening call can advance the hand.
  if (!pos.remaining) return 0
  const from = row.tile ? pos.seat : pos.turn
  const turns = Math.floor((pos.remaining + (4 + from - pos.seat) % 4) / 4)
  const ready = turns ? Math.max(0, pos.turns - distance + 1) : 0
  const width = 1 - Math.exp(-live * Math.min(ready, 5) / pos.unseen)
  const p = (0.1 + width) * Math.pow(0.49, distance)
  const price = Math.min(8200, 1000 * 1.74 ** (route.fan - 1)) * (pos.seat === 0 ? 1.5 : 1)
  const incentive = 1 + (value - 3) * 0.1 * player.bias
  let ev = p * (Math.max(1200, price * incentive - pos.miss) * 0.58 + 1000)
  if (!hand.menqian && !route.route) ev *= 0.18
  if (deep && distance === 1) {
    ev = 0.18 * ev + 0.82 * oneAway(player, pos, row, Math.min(5, turns))
  }
  else if (deep && distance === 2 && live) {
    const follow = nextAcceptance(player, pos, row)
    ev *= Math.min(1.3, 0.58 + follow / 30)
  }
  // Encourage live acceptance even when both candidates have ample
  // time to improve. A hand with no live outs must first change shape.
  ev *= (live ? 0.58 + Math.min(1.25, live / (21 * distance)) : 0.06)
  ev += player.bias * (speed - 3) * live * 1.6
  // Four more advances are much less likely to fit before an opposing
  // riichi wins than a single one. Do not discount noten payments.
  ev *= (1 - 0.37 * pos.threat) ** distance
  if (!turns) ev = 0
  if (distance === 1) ev += pos.drawGain * width * Math.exp(-pos.remaining / 12)
  return ev
}

export function advance(player, pos, hand, tile = null, deep = false) {
  return evaluateRow(player, pos, { hand, tile, ...shape(hand, true) }, deep)
}

// Advice needs the same live counts and yaku estimates as the search.
// Reuse them if the candidate was already measured, without changing
// the score for a given hand.
function evaluateRow(player, pos, row, deep = false) {
  const { hand, tile, distance } = row
  row.outs ??= shape(hand, true).outs
  row.live ??= countOuts(pos, row.outs)
  if (!distance) {
    const canDeclare = tile && hand.menqian && player.allow_lizhi(player.shoupai, tile)
    Object.assign(row, bestWait(player, pos, hand, row.outs, tile, canDeclare))
  }
  else {
    row.potential ??= potential(hand, pos, distance)
    row.value = progress(player, pos, row, deep)
  }
  return row
}

function discardBias(player, pos, row, importance) {
  const { tactic } = player.style
  const tile = row.tile.slice(0,2)
  const bonus = bonusCount(tile, pos.dora)
  let adjust = -Math.min(100, importance) * 0.65
  if (row.distance > 0) {
    // Retain dora and useful floating tiles while there is still room
    // to improve. Count red fives separately from ordinary fives.
    adjust -= bonus * (tactic === 'dora' ? 240 : 95) * player.bias
    if (tactic === 'flush' && row.potential.mixed) adjust += 110 * player.bias
    if (tactic === 'pairs') adjust += row.potential.pairs * 60 * player.bias
  }
  return adjust
}

// Four complete groups can leave the fourth wind as a dead single
// wait. On our next turn *any* draw can replace it. Price the new
// waits rather than treating this as a hand with no future draws.
function replaceWind(player, pos, row) {
  let value = 0
  for (const [s, pool] of Object.entries(pos.pool)) for (let n = 1; n < pool.length; n++) {
    for (const [draw, copies] of liveCopies(pos.pool, s+n)) {
      if (!copies) continue
      const next = row.hand.clone().zimo(draw).dapai(pos.fourthWind)
      pool[n]--
      if (draw[1] === '0') pool[0]--
      const outs = shape(next, true).outs
      const wait = evaluateWait(player, pos, next, outs, row.tile, 0, 4)
      value += copies * wait.value
      pool[n]++
      if (draw[1] === '0') pool[0]++
    }
  }
  return value / pos.unseen
}

// Before North's turn the abort is only a possibility. Use this as a
// tie-break between similarly valued cuts, never as a reason to lose
// a step, live copies, dora or safety. Compare in point units before
// Beginner's shanten preference or Strong's learned discard bias.
function protectOpening(pos, rows) {
  const best = rows[0]
  const matches = r => pos.openingWinds.includes(tileFace(r.tile))
  const value = best.value + best.adjust
  if (!matches(best) || best.distance > 1 || value <= Math.max(1800, pos.abortValue())) return best
  const bonus = bonusCount(best.tile.slice(0,2), pos.dora)
  return rows.find(r => !matches(r) && r.distance === best.distance && r.live >= best.live &&
    r.risk <= best.risk + 10 && bonusCount(r.tile.slice(0,2), pos.dora) <= bonus &&
    Number.isFinite(r.score) && r.value + r.adjust >= value * 0.97) ?? best
}

// These two steps are shared with the offline trainer. The network
// never sees the seat's reply or the consequences of any actual move.
export function discardCandidates(player, pos, hand) {
  const rows = distinctDiscards(player, hand).map(tile => {
    const after = hand.clone().dapai(tile)
    return { tile, hand: after, distance: shape(after), risk: pos.risk(tile) }
  })
  return { rows, min: Math.min(...rows.map(r => r.distance)) }
}

export function discardFeatures(player, pos, hand, rows, min, importance = player._suanpai.make_paijia(hand)) {
  for (const row of rows) {
    row.importance = importance(row.tile.slice(0,2))
    if (row.distance) row.potential = potential(row.hand, pos, row.distance)
  }
  return measurements(pos, hand, rows, min,
    (row, outs) => evaluateWait(player, pos, row.hand, outs, row.tile))
}

export function chooseDiscard(player, pos, hand = player.shoupai, calling = false) {
  const easy = player.level === 'easy'
  const strong = player.level === 'strong'
  const importance = player._suanpai.make_paijia(hand)
  const { rows, min: nearest } = discardCandidates(player, pos, hand)
  // The fourth wind cannot actually take us to tenpai. Compare the
  // redeal with the best *playable* distance, including a temporary
  // step back followed by releasing the wind on a later turn.
  const avoidWind = !calling && pos.fourthWind
  const min = avoidWind ? Math.min(...rows.filter(r => tileFace(r.tile) !== avoidWind)
    .map(r => r.distance)) : nearest
  const safe = Math.min(...rows.map(r => r.risk))
  const kokushi = !calling && kokushiPlan(pos, hand)
  // At tenpai rely on the actual payments and waits unless facing riichi.
  // Leave settlement decisions and compulsory draws entirely to search.
  const consult = player.advice && (min > 0 || pos.threat === 1) && !calling &&
    (pos.left > 0 || min >= 2) && pos.remaining > 4 &&
    !kokushi && !pos.nagashiGain && !pos.fourthWind && !pos.fourthRiichi && !pos.splitKans
  const prior = consult && discardAdvice(discardFeatures(player, pos, hand, rows, min, importance))
  const bestLogit = prior && Math.max(...prior)
  // Convert differences in the learned ranking into a preference between
  // cuts. Keep it out of the expected return used to compare calls/kans.
  // Near tenpai larger swings in hand value call for a larger scale.
  const scale = [900, 580, 290, 170][Math.min(3, min)] * (1 + 0.6 * pos.threat)
  const order = (a, b) => b.score + (b.bias ?? 0) - (a.score + (a.bias ?? 0))
  const defense = 1 + (player.style.defense - 3) * player.bias * 0.21
  const caution = easy ? 0.08 : strong ? (pos.left ? 1.93 : 1.52) * pos.caution : 0.82
  // Chasing a declaration can commit the seat to risky future cuts.
  const chase = prior && pos.threat === 1 && min <= 1 ? 1.53 : 1
  const factor = defense * caution * chase
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const skip = row.distance > min
    const { tile, risk } = row
    // Ron still takes precedence. If the discard passes, these draws
    // pay no noten fee and can outweigh an otherwise better shape.
    if (!calling && (pos.splitKans || pos.fourthWind === tileFace(tile))) {
      row.score = pos.abortValue() - (risk - safe) * factor
      continue
    }
    if (pos.nagashiGain && pos.remaining < 4 && isTerminalOrHonor(tile)) {
      // On the last personal turn a subsequent call or win can still
      // prevent the payment. The final discard cannot be called.
      row.score = pos.nagashiGain[Number(row.distance === 0)] * 0.9 ** pos.remaining - (risk - safe) * factor
      continue
    }
    const retreat = prior && prior[i] >= bestLogit - 3
    const changeWait = strong && min === 0 && row.distance === 1 && !calling
    if (skip && !retreat && !changeWait && (easy || risk > safe + 5 || calling || pos.threat < 0.18)) {
      row.score = -Infinity
      continue
    }
    evaluateRow(player, pos, row)
    if (avoidWind && !row.distance && !row.live && row.outs.includes(avoidWind))
      row.value = replaceWind(player, pos, row)
    // A redeal has a point value. Keep that comparison on the same
    // scale even when Beginner normally ranks by shanten and outs.
    let value = easy && !avoidWind && row.distance > 0
      ? 480 / row.distance + row.live * 2 + row.value * 0.06 : row.value
    if (skip) value *= min ? 0.15 : 0.32
    // When folding to a declaration with no safe tile, a pair that
    // gets through also buys a safe discard against that same player.
    const copies = hand._bingpai[tile[0]][+tile[1] || 5]
    const fallback = strong && min > 0 && pos.threat === 1 && pos.remaining >= 4
      ? Math.min(2, copies - 1) * Math.min(safe, risk) * 0.22 : 0
    row.adjust = discardBias(player, pos, row, row.importance ?? importance(tile.slice(0,2))) -
      (risk - safe - fallback) * factor - (skip ? 45 * (row.distance - min) : 0)
    // At one shanten the follow-up search already scores the actual
    // yakuman waits. Reserve the estimate for more distant hands.
    if (kokushi && row.distance >= 2 && row.distance === kokushi.distance) row.adjust += kokushi.value
    row.score = value + row.adjust
    if (prior) row.bias = scale * (prior[i] - bestLogit)
  }
  rows.sort(order)
  // A fourth wind can force a temporary step back. For kokushi one
  // step away, price the actual yakuman waits at every difficulty.
  if ((strong || avoidWind || kokushi?.distance === 1) && min <= 2 && pos.remaining >= 4) {
    const deep = rows.filter(r => r.potential && r.distance === min && min > 0)
    // Do not mix partially searched and unsearched candidates on equal
    // footing. Keep a fixed search width, independent of wall-clock time.
    const limit = min === 1 ? 5 : 3
    for (const row of deep.slice(limit)) row.score = -Infinity
    for (const row of deep.slice(0, limit)) {
      row.value = progress(player, pos, row, true)
      row.score = row.value + row.adjust
    }
    rows.sort(order)
  }
  const best = !calling && !avoidWind && pos.openingWinds?.length
    ? protectOpening(pos, rows) : rows[0]
  best.score -= safe * factor
  if (pos.nagashiGain && pos.remaining >= 4 && !calling && !pos.splitKans) {
    const river = nagashiDiscard(pos, rows, factor)
    if (river && river.score > best.score + (best.bias ?? 0)) return river
  }
  return best
}
