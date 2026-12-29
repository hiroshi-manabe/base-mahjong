import assert from 'node:assert/strict'
import test from 'node:test'
import { createSanmaMatch, threeBranch, threeFrames } from '../src/engine/sanma/bridge.js'
import { fixedWall } from './sanma-fixture.js'

function opening(tiles, firstDealer = 0) {
  return {
    format: 'base-mahjong', version: 1, gameId: 'base', firstDealer,
    rules: { sanma: true, length: 'single' }, names: ['A', 'B', 'C'],
    hands: [{ round: { zhuangfeng: 0, jushu: 0, changbang: 2, lizhibang: 1,
      defen: [34000, 32000, 38000], wall: fixedWall(tiles), sequence: 20 }, moves: [] }],
  }
}

// Author only from actions returned by the current frame. The two replies
// to a declaration are chosen together, including compulsory passes.
function append(record, ...types) {
  const { actors, offset } = threeFrames(record, 0).at(-1).author
  const hand = record.hands[0]
  assert.equal(actors.length, types.length)
  hand.moves = hand.moves.slice(0, offset).concat(actors.map(({ actions }, i) => {
    const [type, tile] = types[i].split(' ')
    const action = actions.find(a => a.type === type && (!tile || a.tile === tile))
    assert(action, types[i])
    return action.key
  }))
  return threeFrames(record, 0).at(-1)
}

function play(t, options) {
  const states = []
  let saved, current
  const match = createSanmaMatch({ recordReplay: true, presentation: true, speedMs: 1, ...options }, table => {
    assert(!JSON.stringify(table).includes('"wall"'))
    assert(!('author' in table || 'racks' in table || 'replayHands' in table))
    if (current?.event.seq !== table.event.seq) states.push(table)
    current = table
  }, checkpoint => { saved = structuredClone(checkpoint) })
  t.after(() => match.dispose())
  match.start()
  return {
    match, states, save: () => saved, current: () => current,
    step(type) {
      const { actions } = current
      if (current.awaitingPresentation) assert(match.presented(current.event.seq))
      if (actions.length) {
        const action = actions.find(a => a.type === type) ?? (!type &&
          (actions.find(a => a.type === 'pass' || a.type === 'discard' && a.drawn) ?? actions[0]))
        assert(action, type)
        assert(match.act(action.id))
      }
      t.mock.timers.tick(1)
      return current
    },
  }
}

test('an opted-in match replays all hands after reload with the same draws, calls and score sheets', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let seed = 703
  t.mock.method(Math, 'random', () => (seed = Math.imul(seed, 48271) >>> 0) / 2 ** 32)
  const rules = { length: 'east', sanma: true }
  const inactive = play(t, { rules, recordReplay: false })
  assert(!('replayHands' in inactive.save()))
  assert.equal(inactive.match.replay(), null)
  inactive.match.dispose()

  const game = play(t, { rules, firstDealer: 2 })
  for (let i = 0; i < 300 && (!game.save().replayHands.length || !game.current().actions.length); i++)
    game.step()
  const saved = game.save()
  assert.equal(saved.replayHands.length, 1)
  const partial = game.match.replay()
  assert.deepEqual(saved.replayHands, [partial.hands[0]])
  assert.deepEqual(partial.hands[1], { round: saved.round, moves: saved.decisions })
  game.match.dispose()
  const resumed = play(t, { resume: JSON.parse(JSON.stringify(saved)) })
  assert.deepEqual(resumed.match.replay(), partial)
  for (let i = 0; i < 1500 && !resumed.current().standings; i++) resumed.step()
  assert.equal(resumed.save(), null)
  const record = JSON.parse(JSON.stringify(resumed.match.replay()))
  assert.equal(record.hands.length, resumed.current().record.hands.length)
  assert(record.hands.length >= 3)
  assert.deepEqual(record.rules, rules)
  assert.equal(record.firstDealer, 2)
  assert.equal(record.version, 1)
  assert.equal(record.format, 'base-mahjong')
  assert.equal(record.gameId, 'base')
  assert(!('replayHands' in resumed.current().record))
  const states = [...game.states, ...resumed.states.slice(1, -1)]
  t.mock.method(Math, 'random', () => assert.fail('Replay shuffled a new wall'))
  const frames = record.hands.flatMap((_, i) => threeFrames(record, i))
  assert.equal(frames.length, states.length)
  for (const [i, { table, racks, choices }] of frames.entries()) {
    const original = states[i]
    for (const field of ['event', 'players', 'result', 'remaining', 'replacements', 'pending', 'dora', 'riichiSticks'])
      assert.deepEqual(table[field], original[field], field + ' at ' + i)
    assert.equal(choices[0], !!original.actions.length && !original.result)
    assert.deepEqual(racks[0], { tiles: original.hand, drawn: original.drawn })
    for (const [id, rack] of racks.entries())
      assert.equal(rack.tiles.length + Number(!!rack.drawn), table.players[id].concealedCount)
  }
  record.hands[0].moves.length = 0
  assert(resumed.match.replay().hands[0].moves.length)
})

test('a custom West 3 deal, North extraction and replacement are visible and branchable at their real steps', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const record = opening({ hands: ['p112244s336688z4'], draws: 'z4', back: 'z4p9' })
  Object.assign(record.hands[0].round, { zhuangfeng: 2, jushu: 2 })
  const [deal, draw] = threeFrames(record, 0)
  assert(deal.racks.every(r => r.tiles.length === 13 && !r.drawn))
  assert.equal(draw.racks[2].drawn, 'z4')
  assert.deepEqual(draw.choices, [false, false, true])
  assert.deepEqual(threeBranch(record, 0, draw.cursor, 2).decisions, [])
  const claim = append(record, 'nuki')
  assert.equal(claim.racks[2].drawn, null)
  assert.equal(claim.racks[2].tiles.length, 13)
  assert.deepEqual(claim.table.pending, { type: 'nuki', player: 2, tile: 'z4' })
  assert.equal(claim.table.players[2].north, 0)
  assert.deepEqual(claim.choices, [false, false, false])
  const next = append(record, 'pass', 'pass')
  assert.equal(next.table.players[2].north, 1)
  assert.equal(next.table.replacements, 1)
  assert.equal(next.racks[2].drawn, 'z4')
  append(record, 'nuki')
  append(record, 'pass', 'pass')
  const resume = threeBranch(record, 0, next.cursor, 2)
  assert.deepEqual(resume.decisions, record.hands[0].moves.slice(0, 3))
  assert.deepEqual(resume.round.defen, [38000, 34000, 32000])
  assert.equal(resume.firstDealer, 1)
  const branch = play(t, { resume })
  const table = branch.current()
  assert.deepEqual(table.players.map(p => p.name), ['C', 'A', 'B'])
  assert.equal(table.handNumber, 3)
  assert.equal(table.roundWind, '西')
  assert.equal(table.players[0].wind, '東')
  assert.equal(table.players[0].north, 1)
  assert.equal(table.drawn, next.racks[2].drawn)
  assert.deepEqual(table.hand, next.racks[2].tiles)
  const reloaded = play(t, { resume: branch.save() })
  assert.deepEqual(reloaded.current(), table)
  assert.equal(reloaded.step('tsumo').result.winner, 0)
  assert.equal(reloaded.step('next').phase, 'finished')
  assert.equal(record.hands[0].moves.length, 6)
})

test('both responders to a robbed North can take over before either reply or payment', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const record = opening({ hands: ['', 'p112244s330588z4', 'p330588s224499z4'], draws: 'z4', indicators: 'z3' }, 2)
  const claim = append(record, 'nuki')
  assert.deepEqual(claim.choices, [true, true, false])
  const last = append(record, 'ron', 'ron')
  assert.equal(last.table.result.previousWins[0].winner, 0)
  assert.equal(last.table.result.winner, 1)
  assert.equal(last.table.riichiSticks, 0)
  for (const seat of [0, 1]) {
    const resume = threeBranch(record, 0, claim.cursor, seat)
    assert.equal(resume.decisions.length, 1)
    const branch = play(t, { resume })
    assert.deepEqual(branch.current().actions.map(a => a.type), ['ron', 'pass'])
    assert.deepEqual(branch.current().hand, claim.racks[seat].tiles)
    assert.equal(branch.current().riichiSticks, 1)
    assert.equal(branch.current().pending.player, 2 - seat)
    branch.step('ron')
    branch.step('next')
    const replay = threeFrames(branch.match.replay(), 0)
    assert.equal(replay.at(-1).table.result.winner, 1 - seat)
    assert.deepEqual(replay.at(-1).table.result, branch.current().result)
  }
})

test('a direct kan and deferred dora show the correct opposing rack on each side of the discard', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const record = opening({ hands: ['', 'p111s123456789z1'], draws: 'p1', back: 's8', indicators: 'z12' })
  const offer = append(record, 'discard p1')
  assert.deepEqual(offer.author.actors.map(a => a.id), [1, 2])
  const replacement = append(record, 'kan', 'pass')
  assert.equal(replacement.racks[1].drawn, 's8')
  append(record, 'discard z1')
  const frames = threeFrames(record, 0)
  assert.deepEqual(frames.map(f => f.table.event.type), ['deal', 'draw', 'discard', 'kan', 'draw', 'dora', 'discard'])
  assert.equal(frames[3].racks[1].drawn, null)
  assert.deepEqual(frames[5].racks[1], frames[4].racks[1])
  assert.equal(frames[6].racks[1].drawn, null)
  assert(!frames[6].racks[1].tiles.includes('z1'))
  const branch = play(t, { resume: threeBranch(record, 0, replacement.cursor, 1) })
  assert.equal(branch.current().drawn, 's8')
  assert.equal(branch.current().players[0].melds[0].from, 2)
  assert.deepEqual(branch.current().dora, ['z1'])
})

test('replay rejects malformed, partial or extra moves and cursors without a real decision', () => {
  const record = opening({ hands: ['m19p19s19z1234567'], draws: 'z1' })
  const result = append(record, 'abort')
  assert.equal(result.table.result.title, '九種九牌')
  for (const moves of [null, {}, ['0'], [-1], [0.5], [999], [0, 0], Array(257).fill(0),
    [...record.hands[0].moves, 0]]) {
    const malformed = structuredClone(record)
    malformed.hands[0].moves = moves
    assert.throws(() => threeFrames(malformed, 0))
    assert.throws(() => threeBranch(malformed, 0, 1, 0))
  }
  for (const [handIndex, cursor, seat] of [[1, 1, 0], ['0', 1, 0], [0, 0, 0], [0, 1.5, 0], [0, 1, '0'],
    [0, 1, 1], [0, 1, 3], [0, 2, 0], [0, 50, 0]])
    assert.throws(() => threeBranch(record, handIndex, cursor, seat))
})
