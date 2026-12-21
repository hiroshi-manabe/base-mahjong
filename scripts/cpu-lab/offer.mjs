// Paired continuations from the South 4 chi decision in cpu-search.test.js.
// Only the referee sees the seed. The preceding five discards are scripted.
// After the offer, all four players use the production Strong policy.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import Majiang from '../../src/engine/core.js'
import { TableGame } from '../../src/engine/match.js'
import { coreRuleOptions } from '../../src/engine/rules.js'
import { MatchPlayer } from '../../src/engine/cpu/player.js'
import { playersFor } from '../../src/games/players.js'

const hand = 'm23467p23477s34z1'
// Draws pop from the end. Reserve the indicator, one 5s in East's
// starting hand, South's thirteen tiles and all four first draws.
const fixed = new Map([[4, 'z2'], [135, 's5']])
for (const [i, p] of ['z4', 'z3', 'z5', 'z6'].entries()) fixed.set(83-i, p)
const south = hand.match(/[mpsz]\d+/g).flatMap(g => [...g.slice(1)].map(n => g[0]+n))
for (const [i, p] of south.entries()) fixed.set(122-i, p)

function deal(wall, seed, first) {
  const bag = wall._pai.sort()
  if (first) for (const p of fixed.values()) {
    const i = bag.indexOf(p)
    assert(i >= 0)
    bag.splice(i, 1)
  }
  let state = seed
  for (let i = bag.length - 1; i > 0; i--) {
    state = (state + 0x9e3779b9) | 0
    let b = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
    b = Math.imul(b ^ (b >>> 15), 0x735a2d97)
    const j = ((b ^ (b >>> 15)) >>> 0) % (i+1)
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  wall._pai = Array.from({length:136}, (_, i) => first && fixed.has(i) ? fixed.get(i) : bag.pop())
  assert.equal(bag.length, 0)
  wall._baopai = [wall._pai[4]]
  wall._fubaopai = [wall._pai[9]]
}

class Seat extends MatchPlayer {
  opening = true

  action_zimo(draw, kan) {
    if (!this.opening || this.shan.paishu < 65) return super.action_zimo(draw, kan)
    if (draw.l !== this._menfeng) return this._callback()
    const dapai = this.shan.paishu === 65 ? 's5' : draw.p + '_'
    assert(this.get_dapai(this.shoupai).includes(dapai))
    this._callback({ dapai })
  }

  action_dapai(cut) {
    if (this.opening && this.shan.paishu > 65) return this._callback()
    if (this.opening && this.shan.paishu === 65) {
      this.opening = false
      if (this._menfeng === 1) {
        assert.equal(this.shoupai.toString(), hand)
        assert.equal(cut.p, 's5')
        assert(this.get_chi_mianzi(this.shoupai,'s5-').includes('s345-'))
        this.choice = this.select_fulou(cut) ?? 'pass'
        return this._callback(this.call ? { fulou: 's345-' } : undefined)
      }
    }
    super.action_dapai(cut)
  }
}

export function playOffer(seed, gap, call) {
  const players = Array.from({ length: 4 }, () => new Seat(playersFor('base')[0], 'strong'))
  // The initial dealer (id 0) is South in South 4.
  players[0].call = call
  const rule = Majiang.rule(coreRuleOptions({ length: 'south', redFives: false }))
  const game = new TableGame(players, () => {}, rule, 'South 4')
  game.kaiju = () => TableGame.prototype.kaiju.call(game, 0)
  const repeats = new Map()
  game.onDeal = wall => {
    const model = game.model
    if (!repeats.size) {
      model.zhuangfeng = 1
      model.jushu = 3
      model.defen = [30000, 22500-gap, 17500, 30000+gap]
    }
    const index = model.zhuangfeng * 4 + model.jushu
    const n = repeats.get(index) ?? 0
    deal(wall, Math.imul(seed+1, 0x43ab23b5) ^ (index << 16) ^ n, !repeats.size)
    repeats.set(index, n+1)
  }
  game.do_sync()
  const { log, rank, point } = game._paipu
  assert(players[0].choice)
  assert.equal(log[0][0].qipai.shoupai[1], hand)
  assert.equal(log[0][10].dapai.p, 's5')
  const actual = log[0][11].fulou?.m === 's345-'
  if (actual) assert(call)
  return { choice: players[0].choice, actual, rank: rank[0], point: +point[0],
    win: log[0].some(m => m.hule?.l === 1) }
}

function compare(n, from, gap) {
  const choices = new Set()
  const summary = () => ({ first: 0, wins: 0, points: 0 })
  const chi = summary(), pass = summary()
  let completed = 0, sum = 0, squares = 0
  for (let seed = from; seed < from+n; seed++) {
    const a = playOffer(seed, gap, true), b = playOffer(seed, gap, false)
    assert.equal(a.choice, b.choice)
    choices.add(a.choice)
    if (a.actual) completed++
    else assert.deepEqual(a, b) // another seat's ron, pon or kan took priority
    for (const [r,t] of [[a,chi],[b,pass]]) {
      t.first += +(r.rank === 1)
      t.wins += +r.win
      t.points += r.point
    }
    const d = a.point-b.point
    sum += d
    squares += d*d
    if ((seed-from+1) % 256 === 0) console.error(gap, seed-from+1, '/', n)
  }
  assert.equal(choices.size, 1)
  for (const t of [chi,pass]) t.points = +(t.points/n).toFixed(3)
  const mean = sum / n
  const margin = 1.96 * Math.sqrt((squares - sum*mean)/(n-1)/n)
  const [difference, low, high] = [mean, mean-margin, mean+margin].map(x => +x.toFixed(3))
  return { gap, n, from, choice: [...choices][0], completed, chi, pass, difference, paired95: [low,high] }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = Number(process.argv[2] ?? 16), from = Number(process.argv[3] ?? 200000)
  assert(Number.isSafeInteger(n) && n > 1 && Number.isSafeInteger(from) && from >= 0 && n+from < 2**32)
  for (const gap of [500,9000]) console.log(JSON.stringify(compare(n, from, gap)))
}
