import { bonuses, endsMatch, orderOf } from '../scoring.js'
import { bonusTile, bonusCount } from '../../dora.js'
import { hasNagashiReserve } from './nagashi.js'

export function tileFace(p) { return p[0] + (+p[1] || 5) }

export function isValue(s, n, seat, wind) {
  return s === 'z' && (n >= 5 || n === seat + 1 || n === wind + 1)
}

export function isTerminalOrHonor(p) { return p[0] === 'z' || p[1] === '1' || p[1] === '9' }

// At the last discard the rivers determine who can receive nagashi
// mangan. A called discard disqualifies its owner even when hidden by
// the river display setting. Multiple winners' payments are cumulative.
function nagashiPayment(seats) {
  const delta = [0,0,0,0]
  for (const winner of seats) {
    for (let l = 0; l < 4; l++) if (l !== winner) {
      const payment = !winner || !l ? 4000 : 2000
      delta[l] -= payment
      delta[winner] += payment
    }
  }
  return delta
}

// Starting estimates, by visible calls and number of discards (in
// groups of three). Deliberately smooth the sparse early/late buckets.
// A dama hand rarely has a legal ron as early as a hand with two pons.
const readiness = [
  [0.001, 0.004, 0.015, 0.032, 0.055, 0.10],
  [0.018, 0.072, 0.165, 0.27, 0.36, 0.44],
  [0.06, 0.16, 0.34, 0.47, 0.56, 0.66],
  [0.15, 0.31, 0.5, 0.64, 0.73, 0.8],
]

function readyChance(river, open) {
  if (open === 4) return 0.98
  const cuts = river.slice(-3).filter(p => p.includes('_')).length
  const i = Math.min(5, Math.floor(river.length / 3))
  const p = readiness[open][i]
  return Math.max(0.001, Math.min(0.94, p * (1 + (cuts - 1.5) * (open ? 0.22 : 0.38))))
}

function liabilityRisk(calls, pool) {
  // A discard can incur responsibility via a pon even when it is safe
  // for ron. Concealed sets cannot be inferred. Only count known groups.
  if (calls.length < 2 || calls.length >= 4) return
  const shown = calls.filter(m => m[0] === 'z').map(m => +m[1])
  for (const group of [[5,6,7], [1,2,3,4]]) {
    const missing = group.filter(n => !shown.includes(n))
    if (missing.length === 1 && pool.z[missing[0]] >= 2) return 'z' + missing[0]
  }
}

// Weights relative to the base suji and wall estimate. These patterns
// are cues only. A flush read in particular cannot rule out other suits.
function publicWeight(key, seat, pos, read, held) {
  const s = key[0], n = +key[1]
  const { early, declared, open, honors, flush, terminal } = read
  let weight = 1
  const seen = 4 - pos.pool[s][n] - held
  // Repeated discards are less informative against a locked riichi
  // wait. For open hands especially, a previously visible copy of an
  // honor is less likely to remain a live pair or triplet wait.
  if (seen) weight *= (declared ? 0.88 : s === 'z' ? 0.52 : 0.72) ** Math.min(2, seen)
  if (pos.dora.includes(key)) weight *= declared ? 1.3 : 1.35
  if (declared) {
    if (s === 'z') return weight * (pos.pool[s][n] === 1 ? 0.8 : 1.25)
    const pool = pos.pool[s]
    // A live two-sided wait needs one copy from each of two ranks.
    // Their product distinguishes a thin wall from four unseen copies
    // per rank. A suji (opposite end already passed) removes this route.
    const low = n > 3 && !read.safe[s+(n-3)] ? pool[n-1]*pool[n-2] : 0
    const high = n < 7 && !read.safe[s+(n+3)] ? pool[n+1]*pool[n+2] : 0
    const sides = Number(!!low) + Number(!!high)
    // The base estimate already counts both sides. Normalize to three
    // unseen copies of each neighbor, then temper the adjustment.
    if (sides) weight *= 1 + ((low + high) / (9*sides) - 1) * 0.33
    if (sides === 2) weight *= 0.87
    if (!sides) weight *= 1.2
    if (n === 1 || n === 9) weight *= 0.82
    if (n === 3 || n === 7) {
      const edge = n === 3 ? pool[1]*pool[2] : pool[9]*pool[8]
      weight *= 1 + edge * 0.024
    }
    // Fewer unseen copies reduce pair waits, but a two-sided wait
    // does not need the winning tile in the opponent’s hand.
    if (pool[n] <= 1) weight *= 1.28
    const near = Math.min(...early.map(p => p[0] === s ? Math.abs(p[1]-n) : 9))
    if (near <= 2) weight *= 0.55
    else if (near === 3) weight *= 0.85
    else if (read.handCuts.some(p => p[0] === s && Math.abs(p[1]-n) <= 2)) weight *= 0.7
    if (declared[0] === s && Math.abs(declared[1]-n) === 3)
      weight *= n >= 4 && n <= 6 ? 1.47 : 1.08
  }
  if (flush) weight *= s === flush ? 1.37 : s === 'z' ? 1.08 : 0.83
  if (open && !honors) {
    const needsYaku = terminal || !pos.rule['クイタンあり']
    if (isValue(s, n, seat, pos.wind)) weight *= needsYaku ? 4 : 2
    else if (s === 'z' || n === 1 || n === 9) weight *= needsYaku ? 0.64 : 0.25
  }
  return weight
}

// Relative weights in a Plackett–Luce order. Of the three opponents
// we beat 3, 2, 1 or 0. Summing our win probabilities over opponents
// and pairs counts those events with multiplicities [3,2,1,0] and
// [3,1,0,0] respectively. Invert to get the four finish probabilities.
function places(a, b, c) {
  const first = 1 / (1+a+b+c)
  const pairs = 1/(1+a+b) + 1/(1+b+c) + 1/(1+c+a)
  const singles = 1/(1+a) + 1/(1+b) + 1/(1+c)
  return [first, pairs - 3*first, singles - 2*pairs + 3*first, 1 - singles + pairs - first]
}

// Average models for first-to-last and last-to-first to avoid giving
// one end a heavier tail. Equal scores give 25% per rank. The spread
// is calibrated on CPU games. Never smooth a settled result.
export function projectedBonus(scores, seat, bonus, remaining) {
  const spread = 5000 * Math.sqrt(remaining)
  const odds = i => Math.exp((scores[(seat+i)%4] - scores[seat]) / spread)
  const a = odds(1), b = odds(2), c = odds(3)
  const high = places(a, b, c)
  const low = places(1/a, 1/b, 1/c)
  let ev = 0
  for (let i = 0; i < 4; i++) ev += bonus[i] * (high[i] + low[3-i]) / 2
  return ev
}

export class Position {
  constructor(player, responding = false) {
    const model = player.model
    this.rule = player._rule
    this.strong = player.level === 'strong'
    this.seat = player._menfeng
    this.turn = model.lunban
    this.wind = model.zhuangfeng
    this.first = model.player_id.indexOf(model.qijia)
    this.hand = this.wind * 4 + model.jushu
    this.left = Math.max(0, this.rule['場数'] * 4 - this.hand - 1)
    this.scores = model.player_id.map(id => model.defen[id])
    this.bonus = bonuses(this.rule)
    this.honba = model.changbang
    this.sticks = model.lizhibang
    // On a declaration discard, a legal ron precedes payment. Evaluating
    // pass or a call assumes that the stick will be paid.
    if (responding && model._lizhi) {
      this.sticks++
      this.scores[model.lunban] -= 1000
    }
    this.remaining = model.shan.paishu
    this.rank = orderOf(this.scores, this.first).indexOf(this.seat) + 1
    this.turns = Math.min(12, Math.ceil(this.remaining / 4))
    const pool = player._suanpai._paishu
    this.pool = { m: [...pool.m], p: [...pool.p], s: [...pool.s], z: [...pool.z] }
    this.unseen = Object.values(this.pool).reduce((sum, suit) =>
      sum + suit.slice(1).reduce((a, b) => a + b, 0), 0)
    this.dora = model.shan.baopai.map(bonusTile)
    this.river = model.he[this.seat]
    this.opponents = []
    for (let l = 0; l < 4; l++) if (l !== this.seat) {
      this.opponents.push(this.readOpponent(player, l))
    }
    this.threat = Math.max(...this.opponents.map(o => o.ready))
    // Once the last hand can decide the order outright, the first
    // player can defend a lead. Last place needs to take more risks.
    const place = !this.left ? [0, 1.5, 1.06, 0.96, 0.72][this.rank] : 1
    this.caution = 1 + (place - 1) * Math.min(1, (this.bonus[0] - this.bonus[3]) / 45)
    this.reference = this.value(this.scores, false)
    this.winCache = new Map()
    this.risks = new Map()
    if (this.rule['途中流局あり']) {
      this.fourthRiichi = this.opponents.every(o => o.riichi)
      if (this.turn === this.seat && player._diyizimo && !player.shoupai._fulou.length && !this.river._pai.length) {
        // The other seats must each have a copy available. Even one
        // extra in our hand or among the indicators rules it out.
        const earlier = model.he.slice(0, this.seat)
        this.openingWinds = []
        for (let n = 1; n <= 4; n++) {
          const wind = 'z' + n
          if (player.shoupai._bingpai.z[n] === 1 && this.pool.z[n] === 3 - this.seat &&
              earlier.every(h => h._pai.length === 1 && h._pai[0].startsWith(wind)))
            this.openingWinds.push(wind)
        }
        if (this.seat === 3) this.fourthWind = this.openingWinds[0]
      }
      if (player._n_gang === 4) {
        const owners = model.shoupai.filter(hand => hand._fulou.some(m => m.match(/\d/g).length === 4))
        this.splitKans = owners.length > 1
      }
    }
    const stillEligible = l => model.he[l]._pai.length &&
      model.he[l]._pai.every(p => isTerminalOrHonor(p) && !/[+=-]$/.test(p))
    const lastTurn = this.remaining < 4 && this.rule['流し満貫あり']
    const others = lastTurn && !this.remaining ? this.opponents.map(o => o.seat).filter(stillEligible) : []
    if (others.length) this.riverPayment = nagashiPayment(others)
    const noten = this.drawValue(false)
    this.drawGain = this.drawValue(true) - noten
    const considerNagashi = lastTurn || (this.strong && this.remaining < 16 && this.rule['流し満貫あり'])
    if (considerNagashi && this.turn === this.seat && stillEligible(this.seat) &&
        (lastTurn || hasNagashiReserve(player.shoupai, this.remaining))) {
      const delta = nagashiPayment([...others, this.seat])
      this.nagashiGain = [false, true].map(ready => this.drawValue(ready, delta) - noten)
    }
    this.miss = this.otherWinValue(noten)
  }

  value(scores, repeat, deposits = 0, abortive = false) {
    const me = this.seat
    const base = scores[me] - (this.rule['返し点'] ?? 30000)
    if (endsMatch(this.rule, this.hand, scores, this.first, repeat, abortive)) {
      const rank = orderOf(scores, this.first).indexOf(me)
      return base + 1000 * (this.bonus[rank] + (rank ? 0 : deposits))
    }
    const future = Math.max(1, this.left + Number(repeat))
    return base + 1000 * projectedBonus(scores, me, this.bonus, future)
  }

  after(delta, dealerRepeats = this.seat === 0, deposits = 0) {
    return this.value(this.scores.map((v, i) => v + delta[i]), dealerRepeats, deposits) - this.reference
  }

  // A fourth riichi pays its stick but leaves no future winning draws.
  // Abortive draws repeat even for an otherwise eligible leading dealer.
  abortValue(declare = false) {
    const scores = [...this.scores]
    if (declare) scores[this.seat] -= 1000
    return this.value(scores, true, this.sticks + Number(declare), true) - this.reference - this.miss
  }

  // Do not count a dead public wait as noten. Evaluate all eight possible
  // assignments of tenpai to the other players at an exhaustive draw.
  drawValue(ready, riverPayment = this.riverPayment) {
    let ev = 0
    for (let mask = 0; mask < 8; mask++) {
      const tenpai = []
      tenpai[this.seat] = ready
      let weight = 1
      this.opponents.forEach(({ seat, ready }, i) => {
        const p = ready + (1 - ready) * Math.min(0.46, 0.045 * this.turns)
        tenpai[seat] = !!(mask & (1 << i))
        weight *= tenpai[seat] ? p : 1-p
      })
      const n = tenpai.filter(Boolean).length
      const delta = riverPayment ?? tenpai.map(t => !n || n === 4 ? 0 : t ? 3000/n : -3000/(4-n))
      ev += weight * this.after(delta, this.rule['連荘方式'] === 2 && tenpai[0], this.sticks)
    }
    return ev
  }

  // Value of losing the race without personally dealing in. This also
  // prices denying another player's win when protecting a small lead.
  otherWinValue(noten) {
    let total = 0, weight = 0
    for (const opponent of this.opponents) {
      const { seat, ready, price } = opponent
      const w = 0.25 + ready
      const delta = this.scores.map((_, i) => i === seat ? price + 1000 * this.sticks
        : -price * (seat === 0 ? 1/3 : i === 0 ? 0.5 : 0.25))
      let ev = 0.46 * this.after(delta, seat === 0)
      for (const other of this.opponents) if (other !== opponent) {
        ev += 0.27 * this.transfer(seat, other.seat, price)
      }
      total += w * ev
      weight += w
    }
    const drawChance = Math.max(0.08, 1 - this.remaining * 0.065)
    return total / weight * (1-drawChance) + noten * drawChance
  }

  transfer(winner, loser, points) {
    const delta = [0,0,0,0]
    delta[winner] = points + this.sticks * 1000
    delta[loser] = -points
    return this.after(delta, winner === 0)
  }

  readOpponent(player, seat) {
    const hand = player.model.shoupai[seat]
    const river = player.model.he[seat]._pai
    const calls = hand._fulou
    let extra = 0, honors = 0
    const suits = new Set()
    for (const m of calls) {
      if (m[0] !== 'z') suits.add(m[0])
      if (isValue(m[0], +m[1], seat, this.wind)) honors++
      for (const n of m.match(/\d/g)) extra += bonusCount(m[0] + n, this.dora)
    }
    const flush = suits.size === 1 && calls.length >= 2 &&
      river.filter(p => suits.has(p[0])).length <= river.length * 0.15 ? [...suits][0] : null
    const open = calls.filter(m => /[=+-]/.test(m)).length
    const ready = hand.lizhi ? 1 : readyChance(river, open)
    const ippatsu = hand.lizhi && this.rule['一発あり'] && player.ippatsu[seat]
    let value = hand.lizhi ? 6100 + (ippatsu ? 1800 : 0)
      : open ? Math.min(12000, 2700 * 1.6 ** (extra + Math.max(0, honors - 1) + (flush ? 1 : 0))) : 5300
    // Reprice unknown bonuses before dealer and honba. Keep the extra
    // cost of visible dora in melds. See scripts/cpu-lab/rescore.mjs.
    const red = this.rule['赤牌']
    if (!(red.m || red.p || red.s)) {
      value -= (open ? 2700 : value) * (ippatsu ? 0.15 : 0.2)
    }
    if (hand.lizhi && !this.rule['裏ドラあり']) value *= ippatsu ? 0.9 : 0.85
    const price = Math.round(value * (seat === 0 ? 1.5 : 1) / 100) * 100 + 300 * this.honba
    const read = { open, honors, flush, terminal: calls.some(m => /^z|[19]/.test(m)),
      safe: player._suanpai._dapai[seat],
      handCuts: hand.lizhi && river.filter(p => !/[_*]/.test(p)).map(tileFace),
      early: river.slice(0,4).filter(p => !p.includes('_')).map(tileFace),
      declared: hand.lizhi && tileFace(river.find(p => p.includes('*')) ?? 'z0') }
    const liability = this.remaining && this.rule['役満パオあり'] && !hand.lizhi && liabilityRisk(calls, this.pool)
    let sum = 0
    const risk = {}
    for (const s of ['m','p','s','z']) for (let n = 1; n < this.pool[s].length; n++) {
      const key = s + n
      const held = player.shoupai._bingpai[s][n]
      let r = player._suanpai.suan_weixian(key, seat, held)
      if (player.passed[seat].has(key)) r = 0
      if (r && this.strong) r *= publicWeight(key, seat, this, read, held)
      // A player retaining only one tile is restricted to a pair wait.
      if (open === 4 && r) r = this.pool[s][n]
      if (s === 'z' && !this.pool[s][n]) r = 0
      if (s === 'z' && hand.lizhi) r *= 0.55
      risk[key] = r
      sum += r
    }
    // Expected number of distinct winning faces conditional on tenpai.
    const riichiWidth = this.strong ? 1.53 : 1.62
    const width = open === 4 ? 1 : hand.lizhi ? riichiWidth : 1.82
    return { seat, ready, price, risk, sum: sum || 1, riichi: hand.lizhi, flush, liability, width }
  }

  risk(tile) {
    const code = tile.slice(0, 2)
    if (this.risks.has(code)) return this.risks.get(code)
    const key = tileFace(tile)
    const dora = bonusCount(code, this.dora)
    let loss = 0
    for (const o of this.opponents) {
      if (o.liability === key) {
        const points = (o.seat ? 32000 : 48000) * (key[1] <= 4 && this.rule['ダブル役満あり'] ? 2 : 1)
        loss += Math.max(points, -this.transfer(o.seat, this.seat, points)) *
          (this.pool.z[key[1]] === 3 ? 0.14 : 0.07)
      }
      if (!o.risk[key]) continue
      const p = Math.min(0.5, o.width * o.ready * o.risk[key] / o.sum)
      const price = o.price + 100 * Math.round(Math.min(2, dora) * o.price * 0.004)
      const drop = this.transfer(o.seat, this.seat, price)
      loss += p * Math.max(price * 0.35, this.miss - drop)
    }
    this.risks.set(code, loss)
    return loss
  }
}
