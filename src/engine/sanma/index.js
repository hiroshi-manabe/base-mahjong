import { SanmaRound } from './round.js'
import { shuffleWall } from './wall.js'
import { endsMatch, settlement } from './settlement.js'
import { chooseAction } from './cpu.js'

export { SanmaRound, chooseAction }

// Headless local match. The host supplies a fixed player ID (0..2).
// The round and CPU always see East, South, West, in that order.
export class SanmaMatch {
  #random
  #round
  #serial = 0

  constructor({ length = 'east', random = Math.random, first = Math.floor(random() * 3), wall,
    hand = 0, scores, honba, sticks, singleRound = false } = {}) {
    // A practice hand may start at a later wind. Its original dealer and
    // round wind still govern turn order and scoring, even in single play.
    if (!['single', 'east', 'south'].includes(length) || ![0, 1, 2].includes(first)
        || !Number.isInteger(hand) || hand < 0 || hand > { single: singleRound ? 8 : 0, east: 5, south: 8 }[length])
      throw new Error('Invalid sanma match')
    this.length = length
    this.first = first
    this.hand = hand
    this.final = null
    this.#random = random
    this.#round = new SanmaRound({
      wall: wall ?? shuffleWall(random), scores, honba, sticks, roundWind: Math.floor(hand / 3),
    })
  }

  get players() { return [0, 1, 2].map(seat => (this.first + this.hand + seat) % 3) }
  get actors() { return this.#round.actors.map(seat => this.players[seat]) }
  get scores() {
    if (this.final) return [...this.final.defen]
    const scores = []
    this.#round.scores.forEach((n, seat) => { scores[this.players[seat]] = n })
    return scores
  }

  view(player) {
    const players = this.players
    const view = this.#round.view(players.indexOf(player))
    for (const action of view.actions) action.id = this.#serial + '/' + action.id
    return { ...view, players, length: this.length, handIndex: this.hand, final: structuredClone(this.final) }
  }

  act(player, id) {
    const prefix = this.#serial + '/'
    if (typeof id !== 'string' || !id.startsWith(prefix)) throw new Error('Expired sanma hand')
    this.#round.act(this.players.indexOf(player), id.slice(prefix.length))
    const { result, sticks } = this.#round
    if (!result) return
    const scores = this.scores
    if (endsMatch({
      length: this.length, first: this.first, hand: this.hand, scores,
      repeat: result.repeat, abortive: result.type === 'abort',
    })) this.final = settlement(scores, this.first, sticks)
  }

  // Advance exactly one decision, allowing the host to pause for input
  // or display before another CPU responds.
  stepCpu(player = this.actors[0]) {
    const choice = chooseAction(this.view(player))
    if (!choice) throw new Error('No pending sanma action')
    this.act(player, choice.id)
    return choice
  }

  // Convenience for a human versus two CPUs. Leave the completed hand
  // visible until advance(). The step API is available for timed playback.
  playToDecision(player = 0, { noCalls = false, autoWin = false } = {}) {
    if (!this.players.includes(player)) throw new RangeError('Invalid sanma player')
    while (!this.#round.result) {
      const cpu = this.actors.find(id => id !== player)
      if (cpu !== undefined) {
        this.stepCpu(cpu)
        continue
      }
      const view = this.view(player)
      if (noCalls && view.phase === 'response')
        view.actions = view.actions.filter(a => a.type === 'ron' || a.type === 'pass')
      const win = autoWin && view.actions.find(a => a.type === 'ron' || a.type === 'tsumo')
      const forced = view.actions.length === 1 && view.actions[0].type === 'pass'
      if (!win && !forced) return view
      this.act(player, (win || view.actions[0]).id)
    }
    return this.view(player)
  }

  advance(wall) {
    const { result, honba, sticks } = this.#round
    if (!result || this.final) throw new Error('No next sanma hand')
    const scores = this.#round.scores
    if (!result.repeat) scores.push(scores.shift())
    const hand = this.hand + (result.repeat ? 0 : 1)
    this.#round = new SanmaRound({
      wall: wall ?? shuffleWall(this.#random), scores, sticks, roundWind: Math.floor(hand / 3),
      honba: result.repeat || result.type === 'draw' ? honba + 1 : 0,
    })
    this.hand = hand
    this.#serial++
  }
}
