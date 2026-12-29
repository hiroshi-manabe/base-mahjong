import assert from 'node:assert/strict'
import test from 'node:test'
import { SanmaRound } from '../src/engine/sanma/round.js'
import { wallSpec, wallStacks } from '../src/games/wall.js'
import { example } from '../src/replay/example.js'
import { frames } from '../src/replay/records.js'
import { inspectWall, replacementCount } from '../src/replay/wall.js'
import { scenario } from './fixtures/game-scenes.mjs'
import { indicators, kanHand } from './fixtures/kan-hand.js'
import { checkpoint } from './fixtures/pacing.mjs'
import { fixedWall } from './sanma-fixture.js'

function four({ round, ...record }, moves) {
  return { ...record, hands: [{ round, moves }] }
}

function three(tiles, ...commands) {
  const record = example(3)
  record.firstDealer = 1
  const { round, moves } = record.hands[0]
  round.wall = fixedWall(tiles)
  moves.length = 0
  for (const cmd of commands) {
    const { actors } = frames(record, 0).at(-1).author
    const [type, tile] = cmd.split(' ')
    for (const { actions } of actors)
      moves.push(actions.find(a => a.type === type && (!tile || a.tile === tile)).key)
  }
  return record
}

// Visit every frame, including separate declaration, indicator and draw
// packets. Compare physical occupancy with the same model as the table.
function inspect(record, seat = 0) {
  const { round } = record.hands[0]
  const steps = frames(record, 0)
  const seats = record.names.length
  return steps.map(({ table, choices }, index) => {
    const wall = inspectWall({ round, table, steps, index, seat })
    const { live, rinshan, dora, ura, reserve, replacements, counts } = wall
    assert.equal(live.length, wallSpec(seats).draws)
    assert.equal(replacements, replacementCount(steps, index))
    const active = live.filter(t => t.status === 'live')
    assert.equal(active.length, table.remaining)
    assert.equal(counts.reduce((n, t) => n + t.count, 0), table.remaining)
    assert.deepEqual(dora.filter(t => t.revealed).map(t => t.tile), table.dora)
    assert.equal(live.filter(t => t.status === 'reserved').length, replacements)
    const dead = [...rinshan.filter(t => t.status === 'rinshan'), ...dora, ...ura, ...reserve]
    assert.equal(dead.length, 14)
    const stacks = wallStacks(table.remaining, table.dora, replacements, seats)
    const actual = stacks.map(() => 0)
    for (const tile of [...active, ...dead]) actual[tile.stack]++
    assert.deepEqual(actual, stacks.map(s => s.count))
    if (!table.result && table.remaining)
      assert.equal(live.find(t => t.next).stack, stacks.findIndex(s => s.next))
    if (table.event.type === 'draw') {
      const drawn = [...live, ...rinshan].find(t => t.event === index)
      assert.equal(drawn.status, 'drawn')
      assert.equal(drawn.recorded, table.event.player)
      assert.equal(drawn.tile, steps[index].racks[drawn.recorded].drawn)
    }
    if (choices.some(Boolean)) {
      const practice = inspectWall({ round, table, seat })
      assert.equal(practice.replacements, replacements)
      assert.deepEqual(practice.live, live.map(t => ({ ...t, event: null, recorded: null })))
    }
    return wall
  })
}

test('a call moves the projected turn but keeps the actual recorded draw on the same tile', () => {
  const game = scenario('base', 'chankan')
  const record = four(game, [['0z7_'], [], ['1z6_'], [], ['2p2_'], ['3p222-'], ['3z4'], [],
    ['0z3_'], [], ['1z4_'], [], ['2z7_'], [], ['3p222-2'], ['0ron']])
  const views = inspect(record, 3)
  assert.equal(views[6].seat, 3)
  const before = views[6].live[3], after = views[7].live[3]
  assert.equal(before.projected, 3)
  assert.equal(after.projected, 0)
  assert.equal(before.recorded, 0)
  assert.equal(after.event, 9)
  assert.equal(before.tile, after.tile)
  // Neither the declaration nor the ron that robs it takes a replacement.
  assert(views.every(w => w.replacements === 0))
  assert(views.at(-1).live.every(t => !t.next && t.projected == null))
})

test('four concealed kans expose their indicators before consuming each replacement', () => {
  const game = kanHand()
  const record = four(game, [['0z1111'], [], ['0s1111'], [], ['0p1111'], [], ['0m1111'], [], ['0tsumo']])
  const views = inspect(record)
  assert.deepEqual(views.map(w => w.replacements), [0,0,0,0,1,1,1,2,2,2,3,3,3,4,4])
  const final = views.at(-1)
  assert.deepEqual(final.rinshan.map(t => t.event), [4, 7, 10, 13])
  assert.deepEqual(final.dora.map(t => t.tile), indicators)
  assert.deepEqual(final.ura.map(t => t.tile), game.round.wall.slice(9, 14))
  assert.deepEqual(final.reserve.map(t => t.tile), game.round.wall.slice(14, 18))
  assert.deepEqual(final.dora.map(t => t.stack), final.ura.map(t => t.stack))
})

test('a direct kan consumes a replacement while the new indicator is still face down', () => {
  const game = checkpoint(['m678p789s789z6665', 'm12345699p345s22', 'm234p678s35668z11', 'm234p222s3466z455'], ['p2'])
  const views = inspect(four(game, [['0p2_'], ['3p2222+'], [], ['3z5'], ['0ron']]))
  assert.equal(views[3].rinshan[0].status, 'rinshan')
  assert.equal(views[4].rinshan[0].status, 'drawn')
  assert.equal(views[4].rinshan[0].recorded, 3)
  assert.equal(views[4].dora[1].revealed, false)
  assert.equal(views[5].dora[1].revealed, true)
})

test('rotated East draws first and the ura indicator turns only on a riichi win', () => {
  const game = checkpoint(['m123456789p34s22', 'm123p4678s34679z2', 'm24568p2679s468z3', 'm13479p467s1358z4'],
    ['z1', 'z5', 'z6', 'z7', 'p2'], 2)
  const views = inspect(four(game, [['2z1_*'], [], ['3z5_'], [], ['0z6_'], [], ['1z7_'], [], ['2tsumo']]))
  assert.equal(views[0].live[0].projected, 2)
  assert.equal(views[0].live[4].recorded, 2)
  assert(views.slice(0, -1).every(w => !w.ura[0].revealed))
  assert.equal(views.at(-1).ura[0].revealed, true)
})

test('the three-player dead wall acquires extra indicator pairs as Norths and kans draw from the same end', () => {
  const record = three({ hands: ['z1111222233334'], draws: 's7', back: 'p1z4p1z4p1z4p1s8', indicators: 'm19p23s9' },
    ...['z1', 'z2', 'z3', 'p1'].flatMap(tile => ['nuki', 'pass', 'kan ' + tile, 'pass']))
  const views = inspect(record)
  const end = views.at(-1)
  assert.equal(views[0].live[0].projected, 1)
  assert.equal(views[0].dora.length, 3)
  assert.equal(views[2].replacements, 0)
  assert.equal(views[3].replacements, 1)
  assert.equal(views[3].dora.length, 4)
  assert.equal(views[3].ura.length, 3)
  assert.equal(end.replacements, 8)
  assert.equal(end.remaining, 46)
  assert(end.rinshan.every(t => t.recorded === 1))
  assert.deepEqual(end.dora.map(t => t.tile), ['m1','m9','p2','p3','s9'])
  assert.deepEqual(end.ura.map(t => t.tile), [98,96,94,92,90].map(i => record.hands[0].round.wall[i]))
})

test('a robbed North with two winners takes no replacement on either score sheet', () => {
  const record = three({ hands: ['', 'p112244s330588z4', 'p330588s224499z4'], draws: 'z4' }, 'nuki', 'ron')
  const views = inspect(record)
  assert(views.every(w => w.replacements === 0 && w.rinshan[0].event === null))
  assert.deepEqual(views.map(w => w.remaining), [55, 54, 54, 54, 54])
})

for (const n of [3, 4]) {
  test(n + 'p uninterrupted draws keep red counts separate and leave only the dead wall at exhaustion', () => {
    const record = example(n)
    const { round, moves } = record.hands[0]
    moves.length = 0
    if (n === 4) {
      round.wall.slice(14, 84).reverse().forEach((tile, i) => moves.push([(i % 4) + tile + '_'], []))
    } else {
      const game = new SanmaRound({ wall: round.wall })
      while (!game.result) for (const id of game.actors) {
        const { actions } = game.view(id)
        const index = actions.findIndex(a => a.type === 'pass' || a.type === 'discard' && a.drawn)
        moves.push(index)
        game.act(id, actions[index].id)
      }
    }
    const views = inspect(record)
    const { live, counts } = views[0]
    assert(live.every(t => t.projected === t.recorded))
    const suit = n === 3 ? 's' : 'm'
    for (const tile of [suit + '0', suit + '5'])
      assert.equal(counts.find(c => c.tile === tile).count, live.filter(t => t.tile === tile).length)
    assert.equal(views.at(-4).remaining, 1)
    assert.equal(views.at(-4).live.at(-1).next, true)
    assert.deepEqual(views.at(-1).counts, [])
    assert(views.at(-1).live.every(t => t.status === 'drawn' && !t.next))
  })
}

test('masked tiles stay unknown in the wall and counts, and extensions get an immutable snapshot', () => {
  const record = example(4)
  const { round } = record.hands[0]
  const steps = frames(record, 0)
  const params = { round, table: steps[0].table, index: 0, steps, estimated: true }
  const old = inspectWall(params)
  assert.deepEqual(old.counts, [{ tile: null, count: 70 }])
  assert([...old.live, ...old.dora, ...old.ura, ...old.rinshan].every(t => t.tile === null))
  round.knownWall = round.wall.map((_, i) => [83, 4, 10].includes(i))
  const copy = structuredClone(params)
  const wall = inspectWall(params)
  assert.deepEqual(wall.counts, [{ tile: 'z5', count: 1 }, { tile: null, count: 69 }])
  assert.equal(wall.dora[0].tile, 'p9')
  assert.equal(wall.ura[0].tile, null)
  assert.equal(wall.ura[1].tile, round.wall[10])
  assert(Object.isFrozen(wall))
  for (const row of [wall.live, wall.rinshan, wall.dora, wall.ura, wall.reserve, wall.counts])
    assert(Object.isFrozen(row) && row.every(Object.isFrozen))
  assert.deepEqual(params, copy)
})
