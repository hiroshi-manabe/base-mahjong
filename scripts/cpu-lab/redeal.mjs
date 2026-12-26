// Compare only the initial decision. The other seats receive no part
// of North's hand and the CPU sees neither the seed nor the hidden wall.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import Majiang from '../../src/engine/core.js'
import { TableGame } from '../../src/engine/match.js'
import { coreRuleOptions } from '../../src/engine/rules.js'
import { MatchPlayer } from '../../src/engine/cpu/player.js'
import { cpuPlayersFor } from '../../src/games/players.js'
import { southFourWall } from './wall.mjs'

const openings = {
  nine: ['m1479p149s149z123', 'p3', ['p2','s4','m8','p6']],
  blocked: ['m149p149s19z12346', 'z5', ['z5','z5','z5','z7']],
  dragons: ['m34p55z555666777', 'p3', ['z4','z4','z4','z4']],
}

class Seat extends MatchPlayer {
  opening = true

  action_zimo(draw, kan) {
    if (!this.opening) return super.action_zimo(draw, kan)
    if (draw.l === 3) this.opening = false
    if (draw.l !== this._menfeng) return this._callback()
    if (draw.l < 3) return this._callback({ dapai:draw.p + '_' })

    const nine = this.allow_pingju(this.shoupai)
    const abort = this.select_pingju()
    const cut = this.select_dapai()
    this.choice = abort || (!nine && cut.startsWith('z4')) ? 'redeal' : cut
    if (this.redeal && nine) return this._callback({ daopai:'-' })
    const dapai = nine ? cut : this.redeal ? 'z4_' : 'm4'
    assert(this.get_dapai(this.shoupai).includes(dapai))
    this._callback({ dapai })
  }

  action_dapai(cut) {
    if (this.opening) return this._callback()
    super.action_dapai(cut)
  }
}

export function playOpening(seed, name, redeal) {
  const [hand, indicator, draws] = openings[name]
  const fixed = new Map([[4,indicator]])
  for (const [i,p] of draws.entries()) fixed.set(83-i,p)
  const tiles = hand.match(/[mpsz]\d+/g).flatMap(g => [...g.slice(1)].map(n => g[0]+n))
  for (const [i,p] of tiles.entries()) fixed.set(96-i,p)
  const players = Array.from({length:4}, () => new Seat(cpuPlayersFor('base')[0], 'strong'))
  // North in South 4 is player 2 in the initial dealer's order.
  players[2].redeal = redeal
  const rule = Majiang.rule(coreRuleOptions({ length:'south' }))
  const game = new TableGame(players, () => {}, rule, 'South 4')
  game.kaiju = () => TableGame.prototype.kaiju.call(game, 0)
  game.onDeal = southFourWall(game, seed, fixed, [26000,19000,4000,51000])
  game.do_sync()
  const {log, rank, point} = game._paipu
  assert.equal(log[0][0].qipai.shoupai[3],hand)
  const result = log[0].at(-1).pingju?.name
  const repeat = result === '四風連打' || result === '九種九牌'
  if (repeat) {
    assert(redeal)
    assert.equal(log[1][0].qipai.changbang,1)
    assert.equal(log[1][0].qipai.jushu,3)
  }
  return { choice:players[2].choice, repeat, rank:rank[2], point:+point[2] }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = Number(process.argv[2] ?? 16), from = Number(process.argv[3] ?? 400000)
  assert(Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(from) && from >= 0 && n+from < 2**32)
  for (const name of Object.keys(openings)) {
    const choices = new Set()
    let repeats = 0, afterRedeal = 0, playingOn = 0, gain = 0
    for (let seed = from; seed < from+n; seed++) {
      const a = playOpening(seed,name,true), b = playOpening(seed,name,false)
      assert.equal(a.choice,b.choice)
      choices.add(a.choice)
      repeats += +a.repeat
      afterRedeal += +(a.rank < 4)
      playingOn += +(b.rank < 4)
      gain += b.point - a.point
    }
    assert.equal(choices.size,1)
    console.log(JSON.stringify({name,n,from,choice:[...choices][0],repeats,afterRedeal,playingOn,gain:+(gain/n).toFixed(5)}))
  }
}
