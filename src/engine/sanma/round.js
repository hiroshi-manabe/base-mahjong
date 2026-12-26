import Majiang from '../core.js'
import { face, furiten, selfActions, terminal, unseenTiles, waits } from './hand.js'
import { scoreWin, winPayments } from './scoring.js'
import { drawPayments } from './settlement.js'
import { SanmaWall } from './wall.js'

const winds = [0, 1, 2]
const opponents = seat => [(seat + 1) % 3, (seat + 2) % 3]
const isDiscard = a => a.type === 'discard' || a.type === 'riichi'

function checkBalance(scores, sticks) {
  if (scores.length !== 3 || !scores.every(n => Number.isInteger(n) && n % 100 === 0) ||
      scores.reduce((sum, n) => sum + n, 1000 * sticks) !== 105000)
    throw new Error('Invalid sanma point balance')
}

function deal(wall, score) {
  const hand = new Majiang.Shoupai(Array.from({ length: 13 }, () => wall.draw()))
  return {
    hand, score, river: [], waits: waits(hand), north: 0, kans: 0,
    riichi: 0, ippatsu: false, passed: false,
  }
}

// All indexes inside a hand are winds. A declaration creates a response
// window, even if both players can only pass. Nothing is paid or drawn until
// both replies are in. A caller may collect them in either order.
export class SanmaRound {
  #wall
  #seats
  #uninterrupted = true
  #rinshan = false
  #choices = new Map()
  #replies = new Map()
  #step = 0

  constructor({ wall, scores = [35000, 35000, 35000], sticks = 0, honba = 0, roundWind = 0 } = {}) {
    if (!winds.includes(roundWind) || ![honba, sticks].every(n => Number.isInteger(n) && n >= 0))
      throw new Error('Invalid sanma round')
    checkBalance(scores, sticks)
    this.roundWind = roundWind
    this.honba = honba
    this.sticks = sticks
    this.#wall = new SanmaWall(wall)
    this.#seats = scores.map(score => deal(this.#wall, score))
    this.result = null
    this.#draw(0)
  }

  get scores() { return this.#seats.map(p => p.score) }
  get actors() { return [...this.#choices.keys()] }
  get remaining() { return this.#wall.remaining }
  get indicators() { return this.#wall.indicators }

  // Only this packet is given to a player. Never expose another player's
  // decisions, waits, draw, future wall or unrevealed ura indicators.
  view(seat) {
    if (!winds.includes(seat)) throw new RangeError('Invalid wind')
    const self = this.#seats[seat]
    const waiting = !this.result && !self.hand._zimo
    return structuredClone({
      seat, phase: this.phase, turn: this.turn, pending: this.pending,
      roundWind: this.roundWind, honba: this.honba, sticks: this.sticks,
      remaining: this.remaining, replacements: this.#wall.replacements, indicators: this.indicators,
      seats: this.#seats.map(p => ({
        score: p.score, river: p.river, melds: p.hand._fulou, north: p.north,
        riichi: p.riichi, ippatsu: p.ippatsu,
      })),
      hand: self.hand.toString(), replacement: self.hand._zimo?.length === 2 && this.#rinshan,
      waits: waiting ? self.waits : [],
      furiten: waiting && furiten(self), passed: self.passed,
      unseen: this.result ? null : unseenTiles(this.#seats, seat, this.indicators, this.pending),
      actions: this.#choices.get(seat) ?? [], result: this.result,
    })
  }

  #offer(seat, actions) {
    this.#choices.set(seat, actions.map((action, index) => ({
      ...action, id: this.#step + ':' + seat + ':' + index,
    })))
  }

  act(seat, id) {
    const action = this.#choices.get(seat)?.find(a => a.id === id)
    if (!action) throw new Error('Illegal or expired sanma action')
    this.#choices.delete(seat)
    this.#step++
    if (this.phase === 'response') {
      this.#replies.set(seat, action)
      if (!this.#choices.size) this.#resolve()
    } else if (action.type === 'tsumo') this.#win([seat])
    else if (action.type === 'nine') this.#abort('nine')
    else this.#declare(action)
  }

  #first(seat) { return this.#uninterrupted && this.#seats[seat].river.length === 0 }
  #canKan() { return this.#wall.canReplace && this.#wall.kans < 4 }
  #fourKans() { return this.#wall.kans === 4 && this.#seats.every(p => p.kans < 4) }

  #score(seat, settle = false) {
    const p = this.#seats[seat]
    const claim = this.pending
    return scoreWin({
      hand: p.hand, seat, roundWind: this.roundWind,
      from: claim?.seat, tile: claim?.tile, riichi: p.riichi, ippatsu: p.ippatsu,
      first: !claim && this.#first(seat), rinshan: !claim && this.#rinshan,
      chankan: claim?.kind === 'kakan',
      last: !this.remaining && (claim ? isDiscard(claim) : !this.#rinshan),
      north: p.north, indicators: this.indicators, ura: settle && p.riichi ? this.#wall.ura : [],
    })
  }

  #draw(seat, kind = null) {
    const p = this.#seats[seat]
    this.#rinshan = !!kind
    const tile = kind ? this.#wall.replace(kind) : this.#wall.draw()
    p.hand.zimo(tile)
    if (!p.riichi) p.passed = false
    this.#startTurn(seat)
  }

  #startTurn(seat) {
    this.turn = seat
    this.phase = 'turn'
    this.pending = null
    const p = this.#seats[seat]
    const actions = selfActions(p, this.#wall.canReplace, this.#canKan(),
      this.remaining >= 3 && p.score >= 1000, this.#first(seat))
    if (p.hand._zimo.length === 2 && p.waits.includes(face(p.hand._zimo)) && this.#score(seat))
      actions.push({ type: 'tsumo', tile: p.hand._zimo })
    this.#offer(seat, actions)
  }

  #declare({ id, ...action }) {
    const p = this.#seats[this.turn]
    // The option index in id can reveal how many private choices were offered.
    this.pending = { ...action, seat: this.turn }
    this.phase = 'response'
    if (isDiscard(action)) {
      this.#wall.revealKanDora()
      p.hand.dapai(action.tile)
      p.waits = waits(p.hand)
      p.river.push({ tile: action.tile, drawn: action.drawn, riichi: action.type === 'riichi', called: false })
      p.ippatsu = false
      if (!p.riichi) p.passed = false
    }
    this.#replies.clear()
    for (const seat of opponents(this.turn)) this.#offer(seat, this.#responses(seat))
  }

  #completes(p) {
    return p.waits.includes(face(this.pending.tile)) &&
      (this.pending.kind !== 'ankan' || Majiang.Util.xiangting_guoshi(p.hand) === 0)
  }

  #responses(seat) {
    const p = this.#seats[seat]
    const actions = []
    if (this.#completes(p) && !furiten(p) && this.#score(seat))
      actions.push({ type: 'ron', tile: this.pending.tile })
    if (isDiscard(this.pending) && this.remaining && !this.#fourKans()) {
      const tile = this.pending.tile
      const claimed = tile + (this.turn === (seat + 1) % 3 ? '+' : '-')
      for (const meld of p.hand.get_peng_mianzi(claimed)) {
        if (p.hand.clone().fulou(meld).get_dapai().length)
          actions.push({ type: 'pon', meld, tile })
      }
      if (this.#canKan()) {
        for (const meld of p.hand.get_gang_mianzi(claimed))
          actions.push({ type: 'kan', kind: 'daiminkan', meld, tile })
      }
    }
    actions.push({ type: 'pass' })
    return actions
  }

  #resolve() {
    const order = opponents(this.turn)
    const winners = order.filter(seat => this.#replies.get(seat).type === 'ron')
    if (winners.length) return this.#win(winners)

    // Also applies when the shape completed without a qualifying yaku.
    for (const seat of order) {
      const p = this.#seats[seat]
      if (this.#completes(p)) p.passed = true
    }
    const p = this.#seats[this.turn]
    if (!isDiscard(this.pending)) {
      this.#interrupt()
      if (this.pending.type === 'nuki') {
        p.hand.dapai('z4')
        p.north++
      } else {
        p.hand.gang(this.pending.meld)
        p.kans++
      }
      p.waits = waits(p.hand)
      return this.#draw(this.turn, this.pending.kind ?? 'nuki')
    }

    if (this.pending.type === 'riichi') {
      p.riichi = this.#uninterrupted && p.river.length === 1 ? 2 : 1
      p.hand._lizhi = true
      p.ippatsu = true
      p.score -= 1000
      this.sticks++
      checkBalance(this.scores, this.sticks)
    }
    if (this.#fourKans()) return this.#abort('fourKans')
    if (!this.remaining) return this.#exhaustive()
    for (const seat of order) {
      const call = this.#replies.get(seat)
      if (call.type === 'pass') continue
      this.#interrupt()
      p.river.at(-1).called = true
      const caller = this.#seats[seat]
      caller.hand.fulou(call.meld)
      if (call.type === 'pon') return this.#startTurn(seat)
      caller.kans++
      caller.waits = waits(caller.hand)
      return this.#draw(seat, 'daiminkan')
    }
    this.#draw(order[0])
  }

  #interrupt() {
    this.#uninterrupted = false
    for (const p of this.#seats) p.ippatsu = false
  }

  #win(winners) {
    const wins = winners.map(seat => ({
      ...this.#score(seat, true),
      hand: this.#seats[seat].hand.toString(),
    }))
    const delta = winPayments(wins, this.honba, this.sticks)
    const ura = winners.some(seat => this.#seats[seat].riichi) ? this.#wall.ura : []
    const source = this.pending
    // A robbed tile was neither melded nor extracted. Remove it once, even
    // with two winners. An ordinary ron tile stays in the river.
    if (source && !isDiscard(source)) this.#seats[this.turn].hand.dapai(source.tile)
    this.sticks = 0
    this.#finish({ type: source ? 'ron' : 'tsumo', wins, source, ura, delta, repeat: winners.includes(0) })
  }

  #abort(reason) {
    const hands = reason === 'nine' ? this.#seats.map((p, i) => i === this.turn ? p.hand.toString() : null) : []
    this.#finish({ type: 'abort', reason, hands, delta: [0, 0, 0], repeat: true })
  }

  #exhaustive() {
    const tenpai = this.#seats.map(p => !!p.waits.length)
    const hands = this.#seats.map((p, i) => tenpai[i] ? p.hand.toString() : null)
    const nagashi = this.#seats.map(p => p.river.length > 0 && p.river.every(d => !d.called && terminal(d.tile)))
    const delta = drawPayments(tenpai, nagashi)
    this.#finish({ type: 'draw', tenpai, hands, nagashi, delta, repeat: tenpai[0] })
  }

  #finish(result) {
    this.phase = 'ended'
    this.pending = null
    this.result = result
    this.#seats.forEach((p, seat) => { p.score += result.delta[seat] })
    checkBalance(this.scores, this.sticks)
  }
}
