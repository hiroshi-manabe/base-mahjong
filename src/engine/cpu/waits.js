import Majiang from '../core.js'
import { Position, tileFace } from './position.js'
import { shape } from './shape.js'
import { uraOutcomes } from './bonuses.js'
import { endsMatch, orderOf } from '../scoring.js'
import { riichiAdvice } from './advice.js'

// Only known tiles enter the count. The pool also contains the other
// concealed hands and the dead wall, so these are opportunity weights.
export function liveCopies(pool, tile) {
  const s = tile[0], n = +tile[1]
  if (s === 'z' || n !== 5) return [[tile, pool[s][n]]]
  return [[tile, pool[s][5] - pool[s][0]], [s+'0', pool[s][0]]]
}

function payment(player, pos, hand, tile, riichi, last = false, indicators = [], ippatsu = false) {
  const key = hand.toString() + '/' + tile + '/' + riichi + (last ? 'h' : '') +
    (ippatsu ? 'i' : '') + indicators.join('')
  if (pos.winCache.has(key)) return pos.winCache.get(key)
  const param = Majiang.Util.hule_param({
    rule: pos.rule, menfeng: pos.seat, zhuangfeng: pos.wind,
    lizhi: riichi, baopai: player.shan.baopai, changbang: pos.honba, lizhibang: pos.sticks,
    fubaopai: indicators, yifa: ippatsu, haidi: last ? 1 : 0,
  })
  const tsumo = Majiang.Util.hule(hand.clone().zimo(tile), null, param)
  if (last) param.hupai.haidi = 2
  const ron = Majiang.Util.hule(hand, tile + '+', param)
  const result = { tsumo: tsumo?.defen ? pos.after(tsumo.fenpei) : null, ron: [],
    points: ron?.defen, yakuman: !!ron?.damanguan }
  if (ron?.defen) {
    const pao = ron.hupai.some(y => y.baojia)
    for (const { seat } of pos.opponents) {
      // Responsibility payments depend on both the provider and the discarder.
      if (pao) {
        const source = '_+=-'[(seat + 4 - pos.seat) % 4]
        result.ron[seat] = pos.after(Majiang.Util.hule(hand, tile + source, param).fenpei)
      }
      else result.ron[seat] = pos.transfer(pos.seat, seat, ron.defen + pos.honba * 300)
    }
  }
  pos.winCache.set(key, result)
  return result
}

function declarationPayoff(player, pos, hand, tile, riichi, last) {
  const result = { tsumo: 0, ron: [0,0,0,0], points: 0 }
  const firstTurn = !hand.lizhi && pos.rule['一発あり'] ? Math.min(0.45, 0.7 / Math.min(6, pos.turns)) : 0
  for (const { weight, indicators } of uraOutcomes(pos, hand, tile)) {
    for (const ippatsu of firstTurn ? [false, true] : [false]) {
      const chance = weight * (ippatsu ? firstTurn : 1 - firstTurn)
      const win = payment(player, pos, hand, tile, riichi, last, indicators, ippatsu)
      result.tsumo += chance * win.tsumo
      result.points += chance * win.points
      for (const { seat } of pos.opponents) result.ron[seat] += chance * win.ron[seat]
    }
  }
  return result
}

export function evaluateWait(player, pos, hand, outs, discard, riichi = 0, afterDraw = 0, missed = false) {
  const furiten = outs.some(p => pos.river.find(p) || (discard && p === tileFace(discard)))
  let live = 0, mass = 0, gain = 0, ron = 0
  let allYakuman = true
  const remaining = Math.max(0, pos.remaining - afterDraw)
  const turns = Math.ceil(remaining / 4)
  const from = !discard && !afterDraw ? pos.turn : pos.seat
  const last = (from + remaining) % 4
  const exactBonus = riichi && !afterDraw && player.level === 'strong'
  // Close to the end, a seat may have no further draw. Only that seat's
  // last opportunity can carry haitei or houtei. Assume no further calls.
  const until = seat => 4 - (4 + from - seat) % 4
  const share = seat => {
    const draws = Math.floor((remaining + 4 - until(seat)) / 4)
    // Passing on a win rules out all intervening discards until our
    // next turn. A tsumo is still available on that very first draw.
    const skip = missed && until(seat) < until(pos.seat) ? 1 : 0
    return Math.max(0, draws - skip) / (turns || 1)
  }
  for (const face of outs) {
    for (const [tile, count] of liveCopies(pos.pool, face)) {
      if (count <= 0) continue
      const win = exactBonus ? declarationPayoff(player, pos, hand, tile, riichi, false)
        : payment(player, pos, hand, tile, riichi)
      const final = remaining && remaining <= 4 ? (exactBonus ?
        declarationPayoff(player, pos, hand, tile, riichi, true) : payment(player, pos, hand, tile, riichi, true)) : null
      live += count
      if (!win.yakuman) allYakuman = false
      const tsumo = (final && last === pos.seat ? final : win).tsumo
      if (tsumo != null) {
        mass += count * share(pos.seat)
        gain += count * share(pos.seat) * (tsumo - pos.miss)
      }
      if (furiten || !(win.points || (last !== pos.seat && final?.points))) continue
      const edge = tile[0] === 'z' || /[1289]/.test(tile[1])
      const expensive = tile[1] === '0' || pos.dora.includes(face)
      ron += count
      for (const o of pos.opponents) {
        const ronValue = (final && last === o.seat ? final : win).ron[o.seat]
        if (ronValue == null) continue
        const rate = share(o.seat) * (o.riichi ? 1 : (riichi ? 0.31 : 0.56) *
          (edge ? 1.35 : 1) * (expensive ? 0.55 : 1))
        mass += count * rate
        gain += count * rate * (ronValue - pos.miss)
      }
    }
  }
  // Competing wins shorten the available draw horizon. A declaration
  // discourages discards and can cost a stick if the hand fails.
  const draws = Math.min(turns, 6.8 - 2.2 * pos.threat)
  const unseen = pos.unseen
  const p = Math.min(0.94, 1 - Math.exp(-mass * draws / unseen))
  let value = p * gain / (mass || 1)
  if (riichi && !hand.lizhi) {
    const bonus = (pos.rule['一発あり'] ? 0.065 : 0)
      + (pos.rule['裏ドラあり'] ? 0.13 * player.shan.baopai.length : 0)
    if (!exactBonus) value += p * Math.min(8000, Math.max(0, gain / (mass || 1))) * bonus
    const cost = [0,0,0,0]
    cost[pos.seat] = -1000
    const loss = -pos.after(cost, false, pos.sticks + 1)
    value -= (1-p) * Math.max(450, Math.min(5000, loss)) * 0.7
    value *= 1 + (player.style.riichi - 3) * player.bias * 0.14
  }
  const draw = Math.exp(-remaining / 17)
  if (outs.length) value += (1-p) * pos.drawGain * draw
  const preference = (player.style.speed - player.style.value) * player.bias
  value += preference * p * 1450
  return { value, live, ron, furiten, probability: p, riichi: !!riichi, allYakuman: !!ron && allYakuman }
}

export function bestWait(player, pos, hand, outs, tile, canDeclare, afterDraw = 0) {
  const dama = evaluateWait(player, pos, hand, outs, tile, 0, afterDraw)
  if (!canDeclare || !hand.menqian) return dama
  if (pos.fourthRiichi) {
    const value = pos.abortValue(true)
    return value > dama.value ? { ...dama, value, probability: 0, riichi: true } : dama
  }
  // A declaration cannot increase a guaranteed yakuman. A mixed
  // wait such as big/small three dragons still needs the comparison.
  if (!dama.live || dama.allYakuman) return dama
  const level = !afterDraw && player._diyizimo ? 2 : 1
  const reach = evaluateWait(player, pos, hand, outs, tile, level, afterDraw)
  if (!reach.probability) return dama
  if (player.level === 'easy') return player.style.riichi <= 2 && dama.ron ? dama : reach
  if (dama.ron && player.style.riichi === 1 && (player.level !== 'strong' || pos.left))
    return dama
  if (!afterDraw && player.advice && pos.left && !player._diyizimo) {
    // The declaration locks in later discards. Demand more evidence
    // before chasing an opponent who is already in riichi.
    const vote = riichiAdvice(pos, hand, outs, dama, reach)
    const bias = (player.style.riichi - 3) * 0.45
    const cost = pos.threat === 1 ? 0.55 : 0.05
    const gain = 0.45 * Math.tanh((reach.value - dama.value) / 1000)
    return vote + bias + gain > cost ? reach : dama
  }
  if (!dama.ron && !dama.furiten && pos.remaining > 8 && pos.left) return reach
  if (player.style.tactic === 'wait' && dama.live < 5) reach.value *= 1 - 0.12 * player.bias
  return reach.value > dama.value ? reach : dama
}

// A pass incurs temporary furiten. Consider it only when this win
// would settle the match without improving our place. A player above
// fourth must also have a substantial cushion against losing a place.
export function passRon(player, pos, discard) {
  const me = pos.seat, hand = player.shoupai
  if (me === 0 || hand.lizhi || pos.left || !pos.rule['場数'] || pos.remaining < 12 || pos.rank === 1) return false
  const below = orderOf(pos.scores, pos.first)[pos.rank]
  if (below != null && pos.scores[me] - pos.scores[below] < 12000) return false
  const tile = discard.p.slice(0, 2)
  const win = payment(player, pos, hand, tile, 0)
  if (!win.points || win.points >= 3900) return false
  const climbs = (scores, delta) =>
    orderOf(scores.map((s,i) => s + delta[i]), pos.first).indexOf(me) + 1 < pos.rank
  const points = win.points + pos.honba * 300
  const delta = [0,0,0,0]
  delta[me] = points + pos.sticks * 1000
  delta[discard.l] = -points
  if (climbs(pos.scores, delta)) return false
  // Take the points if this win still leaves another hand to play.
  if (!endsMatch(pos.rule, pos.hand, pos.scores.map((s,i) => s + delta[i]), pos.first, false)) return false
  const later = player.model._lizhi ? new Position(player, true) : pos
  const outs = shape(hand, true).outs
  const next = evaluateWait(player, later, hand, outs, null, 0, 0, true)
  const gain = next.value + later.miss + later.reference - pos.reference
  if (next.live < 3 || gain < win.ron[discard.l] + (below == null ? 1000 : 3500)) return false

  // Never pass merely because the projected value of a repeat is high.
  // Require a real, live improvement in rank by tsumo or direct hit.
  const param = Majiang.Util.hule_param({
    rule: pos.rule, menfeng: me, zhuangfeng: pos.wind, baopai: player.shan.baopai,
    changbang: pos.honba, lizhibang: later.sticks,
  })
  for (const face of outs) for (const [p, count] of liveCopies(pos.pool, face)) {
    if (!count) continue
    const tsumo = Majiang.Util.hule(hand.clone().zimo(p), null, param)
    if (tsumo?.defen && climbs(later.scores, tsumo.fenpei)) return true
    for (const direction of ['+', '=', '-']) {
      const ron = Majiang.Util.hule(hand, p + direction, param)
      if (ron?.defen && climbs(later.scores, ron.fenpei)) return true
    }
  }
  return false
}
