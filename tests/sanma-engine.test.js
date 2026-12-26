import test from 'node:test'
import assert from 'node:assert/strict'
import { SanmaRound, SanmaMatch } from '../src/engine/sanma/index.js'
import { SanmaWall, tileSet } from '../src/engine/sanma/wall.js'
import { wallStacks, wallSpec } from '../src/games/wall.js'
import { fixedWall } from './sanma-fixture.js'

const pairs = 'p112244s336688z4'

function act(game, player, type, tile) {
  const a = game.view(player).actions.find(a => a.type === type && (!tile || a.tile === tile))
  assert(a, 'Expected ' + type + ' for player ' + player)
  game.act(player, a.id)
  return a.id
}

function pass(game) {
  for (const player of game.actors) act(game, player, 'pass')
}

test('108 tiles with two red fives, no middle manzu, 55 draws after 39 dealt', () => {
  const set = tileSet()
  assert.equal(set.length, 108)
  assert.equal(wallSpec(3).stacks * 2, set.length)
  assert(!set.some(p => /^m[2-8]/.test(p)))
  assert.deepEqual(set.filter(p => p[1] === '0'), ['p0', 's0'])
  const counts = Object.groupBy(set, p => p.replace('0', '5'))
  assert.equal(Object.keys(counts).length, 27)
  assert(Object.values(counts).every(group => group.length === 4))
  const wall = new SanmaWall(set)
  set[0] = 'm5'
  assert.throws(() => new SanmaWall(set), /Invalid/)
  assert.throws(() => new SanmaRound({ scores: [35000, 34000, 35000] }), /balance/)
  for (let i = 0; i < 39; i++) wall.draw()
  assert.equal(wall.remaining, 55)
  assert.equal(wallSpec(3).draws, wall.remaining)
  for (let i = 0; i < 55; i++) wall.draw()
  assert.throws(() => wall.draw(), /exhausted/)
})

test('all 70 orderings of four kans and four Norths preserve a 14-tile dead wall', () => {
  const tiles = fixedWall()
  let checked = 0
  for (let bits = 0; bits < 256; bits++) {
    if (bits.toString(2).replaceAll('0', '').length !== 4) continue
    const wall = new SanmaWall(tiles)
    for (let i = 0; i < 86; i++) assert.equal(wall.draw(), tiles[i])
    for (let i = 0; i < 8; i++) {
      assert.equal(wall.replace((bits >> i) & 1 ? 'ankan' : 'nuki'), tiles.at(-1 - i))
      assert.equal(wall.remaining, 7 - i)
      assert.equal(wall.indicators.length, wall.kans + 1)
      assert.equal(wall.ura.length, wall.indicators.length)
      assert.deepEqual(wall.indicators.flatMap((t, j) => [t, wall.ura[j]]),
        tiles.slice(-10 - wall.kans * 2, -8).reverse())
      const stacks = wallStacks(wall.remaining, wall.indicators, wall.replacements, 3)
      assert.equal(stacks.reduce((sum, s) => sum + s.count, 0), wall.remaining + 14)
      assert.equal(stacks.findIndex(s => s.next), wall.remaining ? 10 : -1)
      assert.equal(stacks.findIndex(s => s.indicator), 4)
      assert.deepEqual(stacks.filter(s => s.indicator && s.count === 2 && s.dead).map(s => s.indicator),
        wall.indicators)
    }
    assert.throws(() => wall.replace('nuki'))
    checked++
  }
  assert.equal(checked, 70)
})

test('a declaration and the other reply never reveal private choices or hidden draws', () => {
  const base = fixedWall({ hands: [pairs], draws: 's9' })
  const swapped = [...base]
  const i = swapped.indexOf('z7', 40)
  assert(i >= 40 && i < 99)
  swapped[0] = base[i]
  swapped[i] = base[0]
  const packets = [base, swapped].map(wall => {
    const g = new SanmaRound({ wall })
    const id = act(g, 0, 'nuki')
    const south = g.view(1)
    assert(!('id' in south.pending))
    assert(!('ura' in south))
    assert(!('hand' in south.seats[0]))
    assert.throws(() => g.act(0, id), /Illegal/)
    act(g, 2, 'pass')
    assert.deepEqual(g.view(1), south)
    south.seats[0].score++
    south.actions.length = 0
    assert.equal(g.view(1).seats[0].score, 35000)
    assert(g.view(1).actions.length)
    return g.view(1)
  })
  assert.deepEqual(...packets)
})

test('ron precedes a pon even with two replies in reverse order, and chi is never offered', () => {
  const g = new SanmaRound({ wall: fixedWall({ hands: ['', 'z44p23', pairs], draws: 'z4' }) })
  act(g, 0, 'discard', 'z4')
  act(g, 2, 'ron')
  assert.equal(g.remaining, 54)
  act(g, 1, 'pon')
  assert.equal(g.result.type, 'ron')
  assert.equal(g.result.wins[0].seat, 2)
  assert.equal(g.view(1).seats[1].melds.length, 0)
  const h = new SanmaRound({ wall: fixedWall({ hands: ['', 'p23'], draws: 'p4' }) })
  act(h, 0, 'discard', 'p4')
  assert(!h.view(1).actions.some(a => a.type === 'chi'))
})

test('kokushi can rob a concealed North kan before any dora is revealed', () => {
  const g = new SanmaRound({ wall: fixedWall({ hands: ['z444', 'm119p19s19z123567'], draws: 'z4' }) })
  act(g, 0, 'kan', 'z4')
  act(g, 1, 'ron')
  act(g, 2, 'pass')
  assert.equal(g.result.wins[0].yaku[0].name, '国士無双')
  assert.equal(g.indicators.length, 1)
  assert.equal(g.remaining, 54)
  assert.deepEqual(g.view(0).seats[0].melds, [])
})

test('post-riichi concealed kan must preserve the whole wait', () => {
  for (const [hand, allowed] of [['p1112223455s123', false], ['p222345678s123z4', true]]) {
    const g = new SanmaRound({ wall: fixedWall({ hands: [hand], draws: 'z765p2' }) })
    act(g, 0, 'riichi', 'z7')
    pass(g)
    for (const seat of [1, 2]) {
      act(g, seat, 'discard', seat === 1 ? 'z6' : 'z5')
      pass(g)
    }
    assert.equal(g.view(0).actions.some(a => a.type === 'kan'), allowed)
  }
})

test('three extracted Norths and a held North give a live tenpai shape with zero unseen', () => {
  const g = new SanmaRound({ wall: fixedWall({ hands: [pairs], draws: 'z4', back: 'z44s9' }) })
  for (let n = 0; n < 3; n++) {
    act(g, 0, 'nuki')
    pass(g)
  }
  act(g, 0, 'riichi', 's9')
  pass(g)
  const east = g.view(0)
  assert.equal(east.unseen.z4, 0)
  assert.deepEqual(east.waits, ['z4'])
  assert.equal(east.furiten, false)
  assert.equal(east.seats[0].riichi, 1)
})

test('twelve legal pons let East discard 25 times including eight claimed tiles', () => {
  const g = new SanmaRound({ wall: fixedWall({
    hands: ['p112233446z1234', 's11223344z1234m1', 'p66778899z1234m9'],
    draws: 'z5p1234789s19293949',
  }) })
  function discard(seat, tile, caller) {
    assert.equal(g.turn, seat)
    act(g, seat, 'discard', tile)
    for (const id of g.actors) act(g, id, id === caller ? 'pon' : 'pass')
  }
  discard(0, 'z5')
  // East calls South four times. The fourth pon feeds West's first.
  for (let i = 1; i <= 4; i++) {
    discard(1, 'p' + i, 0)
    if (i < 4) discard(0, 'z' + i)
  }
  for (let i = 1; i <= 4; i++) {
    discard(0, 'p' + (5 + i), 2)
    discard(2, 'z' + i)
  }
  for (let i = 1; i <= 4; i++) {
    discard(0, 's' + i, 1)
    discard(1, 'z' + i)
    discard(2, 's9')
  }
  // East is about to discard for the 13th time. Twelve full circuits
  // later the 25th discard leaves only South's and West's final draws.
  for (let i = 0; i < 13; i++) {
    if (i === 12) assert.equal(g.remaining, 2)
    for (const seat of [0,1,2]) {
      const draw = g.view(seat).actions.find(a => a.type === 'discard' && a.drawn)
      discard(seat, draw.tile)
    }
  }
  assert.equal(g.result.type, 'draw')
  const { seats } = g.view(0)
  assert.deepEqual(seats.map(s => s.melds.length), [4,4,4])
  assert.deepEqual(seats.map(s => s.river.length), [25,21,21])
  assert.equal(seats[0].river.filter(d => d.called).length, 8)
})

test('a repeated dealer keeps the seat and adds honba, then the score follows each player', () => {
  const g = new SanmaMatch({ first: 2, wall: fixedWall({ hands: ['m19p19s19z1234567'] }) })
  const id = act(g, 2, 'nine')
  g.advance(fixedWall({ hands: ['', pairs], draws: 'z4' }))
  assert.throws(() => g.act(2, id), /Expired/)
  assert.equal(g.view(2).honba, 1)
  assert.deepEqual(g.players, [2, 0, 1])
  act(g, 2, 'discard', 'z4')
  act(g, 0, 'ron')
  act(g, 1, 'pass')
  assert.deepEqual(g.scores, [36800, 35000, 33200])
  assert.throws(() => g.advance([]), /Invalid/)
  assert.equal(g.hand, 0)
  g.advance()
  assert.equal(g.hand, 1)
  assert.deepEqual(g.players, [0, 1, 2])
  assert.equal(g.view(0).honba, 0)
  assert.deepEqual(g.view(0).seats.map(p => p.score), g.scores)
})

test('human decisions keep extraction and ron under noCalls and prioritize autoWin', () => {
  const wall = fixedWall({ hands: [pairs], draws: 'z4' })
  const human = new SanmaMatch({ length: 'single', first: 0, wall })
  const view = human.playToDecision(0, { noCalls: true })
  assert(view.actions.some(a => a.type === 'nuki'))
  assert(view.actions.some(a => a.type === 'tsumo'))
  const end = human.playToDecision(0, { autoWin: true })
  assert.equal(end.result.type, 'tsumo')
  assert.equal(end.seats[0].north, 0)
  assert.equal(end.final.rank[0], 1)
  const other = fixedWall({ hands: ['', pairs], draws: 'z4' })
  const claim = new SanmaMatch({ length: 'single', first: 2, wall: other })
  act(claim, 2, 'nuki')
  const prompt = claim.playToDecision(0, { noCalls: true })
  assert.deepEqual(prompt.actions.map(a => a.type), ['ron', 'pass'])
  const won = claim.playToDecision(0, { noCalls: true, autoWin: true })
  assert.equal(won.result.type, 'ron')
  assert.equal(won.result.wins[0].seat, 1)
})

test('a human can play a complete hand against two CPUs without manually passing', () => {
  const game = new SanmaMatch({ length: 'single', first: 1, wall: fixedWall() })
  const opts = { noCalls: true, autoWin: true }
  let decisions = 0
  for (let view = game.playToDecision(0, opts); !view.result; view = game.playToDecision(0, opts)) {
    assert.equal(view.seat, 2)
    assert.equal(view.phase, 'turn')
    const draw = view.actions.find(a => a.type === 'discard' && a.drawn)
    game.act(0, draw.id)
    decisions++
  }
  assert(decisions > 0)
  assert(game.final)
})

test('complete CPU games use only offered decisions and conserve points across all seats', () => {
  for (const length of ['single', 'east', 'south']) {
    let seed = 827
    const game = new SanmaMatch({ length, random: () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32 })
    let hands = 0
    for (let n = 0; n < 6000; n++) {
      const view = game.view(game.actors[0] ?? 0)
      assert.equal(view.seats.reduce((sum, p) => sum + p.score, view.sticks * 1000), 105000)
      assert.deepEqual(view.players.map(id => game.view(id).seat), [0, 1, 2])
      if (view.result) {
        hands++
        if (game.final) break
        game.advance()
      } else {
        assert(Object.values(view.unseen).every(count => count >= 0 && count <= 4))
        const move = game.stepCpu()
        assert(view.actions.some(a => a.id === move.id))
      }
    }
    assert(game.final)
    if (length === 'single') assert.equal(hands, 1)
    assert.deepEqual([...game.final.rank].sort(), [1, 2, 3])
    assert.equal(game.scores.reduce((sum, n) => sum + n), 105000)
    assert.equal(game.final.point.reduce((sum, n) => sum + Math.round(10 * Number(n)), 0), 0)
    assert.throws(() => game.advance(), /No next/)
  }
})
