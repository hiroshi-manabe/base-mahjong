import assert from 'node:assert/strict'
import test from 'node:test'
import { MatchPlayer } from '../src/engine/cpu/player.js'
import { createLocalMatch } from '../src/engine/match.js'
import { fourBranch, fourFrames, fourMoves, fourPaipu } from '../src/engine/replay-four.js'
import { checkpoint } from './fixtures/pacing.mjs'

const initial = ['m123456789p34s22', 'm123p4678s34679z2', 'm24568p2679s468z3', 'm13479p467s1358z4']
const calls = ['m678p3789s1289z37', 'm12345699p345s22', 'm234p678s35668z11', 'm234p22s3466z4555']

function fixture(hands, draws, moves = [], dealer = 0) {
  const { round, names, rules, firstDealer } = checkpoint(hands, draws, dealer)
  return { format: 'base-mahjong', version: 1, gameId: 'base', names, rules, firstDealer, hands: [{ round, moves }] }
}

function table(t, options) {
  const states = []
  let save
  const match = createLocalMatch({ speedMs: 0, recordReplay: true, ...options }, state => {
    // act() also publishes a copy with the pending buttons cleared.
    if (states.at(-1)?.event.seq !== state.event.seq) states.push(state)
  }, data => { save = data })
  t.after(() => match.dispose())
  match.start()
  t.mock.timers.tick(0)
  return {
    match, states,
    get state() { return states.at(-1) },
    get saved() { return structuredClone(save) },
    play(type) {
      const actions = this.state.actions
      const move = type ? actions.find(a => a.type === type)
        : actions.find(a => ['tsumo', 'ron', 'next', 'pass'].includes(a.type))
          ?? actions.find(a => a.type === 'discard' && a.drawn) ?? actions[0]
      assert(move)
      assert(match.act(move.id))
      t.mock.timers.tick(0)
    },
  }
}

test('a recorded game resumes the same CPU choices, replays every event and exports its actual settlement', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let seed = 314159
  t.mock.method(Math, 'random', () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32)
  const live = table(t, { firstDealer: 2, rules: { length: 'single' } })
  while (live.state.phase === 'playing' && live.saved.decisions.length < 3) live.play()
  const before = live.match.replay()
  const resume = live.saved
  assert.deepEqual(resume.replayHands, [])
  assert(resume.cpuLog.every(row => row.length))
  const copy = table(t, { resume })
  assert.deepEqual(copy.state, live.state)
  assert.deepEqual(copy.match.replay(), before)
  copy.match.dispose()
  while (live.state.phase !== 'finished') live.play()
  assert.equal(live.saved, null)
  const record = live.match.replay()
  assert.deepEqual(before.hands[0].moves, record.hands[0].moves.slice(0, before.hands[0].moves.length))
  assert(!/"(?:wall|moves|cpuLog|replayHands|racks)"/.test(JSON.stringify(live.states)))
  assert(record.hands[0].moves.length > 10)
  seed = 314159
  const plain = table(t, { firstDealer: 2, rules: { length: 'single' }, recordReplay: false })
  while (plain.state.phase !== 'finished') plain.play()
  assert.deepEqual(plain.states.map(s => s.event), live.states.map(s => s.event))
  t.mock.method(MatchPlayer.prototype, 'select_dapai', () => assert.fail('replay consulted a CPU'))
  const frames = fourFrames(record, 0)
  assert.equal(frames.length, live.states.length - 1)
  for (const [cursor, frame] of frames.entries()) {
    const actual = live.states[cursor]
    assert.equal(frame.cursor, cursor)
    for (const key of ['event', 'hand', 'drawn', 'players', 'result', 'dora', 'remaining', 'riichiSticks'])
      assert.deepEqual(frame.table[key], actual[key], key + ' at ' + cursor)
    assert.deepEqual(frame.racks[0], { tiles: actual.hand, drawn: actual.drawn })
    assert.equal(frame.choices[0], actual.phase === 'playing' && actual.actions.length > 0)
  }
  const paipu = fourPaipu(record)
  for (const { id, score, rank, points } of live.state.standings)
    assert.deepEqual([paipu.defen[id], paipu.rank[id], +paipu.point[id]], [score, rank, points])
  const moves = fourMoves(record, 0, paipu.log[0])
  assert.deepEqual(fourPaipu({ ...record, hands: [{ ...record.hands[0], moves }] }), paipu)
  record.hands[0].moves.length = 0
  assert(live.match.replay().hands[0].moves.length)
})

test('completed hands are saved once across deals, current hand comes from the checkpoint decisions', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resume = { ...checkpoint(initial, ['p2']), version: 3, cpu: [null, null, null], cpuLog: [[], [], []] }
  resume.rules.length = 'east'
  resume.round.maxHand = 3
  const first = table(t, { resume })
  first.play('tsumo')
  assert.deepEqual(first.saved.replayHands, [])
  const completed = first.match.replay().hands[0]
  assert.deepEqual(completed.moves, [['0tsumo']])
  first.play('next')
  assert.deepEqual(first.saved.replayHands, [completed])
  assert.equal(first.match.replay().hands.length, 2)
  const resumed = table(t, { resume: first.saved })
  assert.deepEqual(resumed.match.replay(), first.match.replay())
  assert.deepEqual(resumed.saved.replayHands, [completed])
  assert.equal(fourFrames(resumed.match.replay(), 1).at(-1).table.honba, 1)
})

test('recording stays off by default and for an authored mode', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const options of [{ recordReplay: undefined }, { modeId: 'story', scenario: { draws: ['p1'] } }]) {
    const live = table(t, { firstDealer: 0, ...options })
    assert.equal(live.match.replay(), null)
    assert(!('replayHands' in live.saved))
  }
})

test('any seat can take over South 3 at the chosen draw, claim or post-chi discard', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const record = fixture(calls, ['p2', 'z6', 'z7', 'z4', 'z2'],
    [['1p2_'], ['2p2-34'], ['2m1'], [], ['3z6_'], [], ['0z7_'], [], ['1z4_'], [], ['2z2_']], 3)
  record.rules.length = 'south'
  Object.assign(record.hands[0].round, {
    zhuangfeng: 1, jushu: 2, changbang: 2, lizhibang: 1, defen: [29000, 17000, 23000, 30000],
  })
  const frames = fourFrames(record, 0)
  assert.deepEqual(frames[2].choices, [true, false, true, false])
  assert.deepEqual(frames[2].author.actors.flatMap(a => a.actions.map(m => m.key)), ['0p222+', null, '2p2-34', null])
  assert.equal(frames[3].table.players[2].melds[0].from, 1)
  assert.deepEqual(frames[6].author, { offset: 5, actors: [] })
  const late = fourBranch(record, 0, 11, 2)
  assert.deepEqual(late.cpuLog, [['pass', 'z6_'], ['pass', 'z7_'], ['p2_', 'z4_']])
  assert.equal(late.decisions.length, 2)
  for (const frame of frames) {
    for (const { id, actions } of frame.author?.actors ?? []) {
      const resume = fourBranch(record, 0, frame.cursor, id)
      assert.equal(resume.rules.length, 'single')
      const { state, match } = table(t, { resume })
      assert.equal(state.event.seq, frame.cursor + 1)
      assert.equal(state.event.type, frame.table.event.type)
      assert.deepEqual([state.roundWind, state.handNumber, state.honba, state.riichiSticks], ['南', 3, 2, 1])
      assert.deepEqual({ tiles: state.hand, drawn: state.drawn }, frame.racks[id])
      assert.deepEqual(state.players.map(p => p.score), resume.round.defen)
      assert.deepEqual(state.actions.map(a => a.type), actions.map(a => a.type))
      assert.equal(match.replay().hands[0].moves.length, frame.author.offset)
      match.dispose()
    }
  }
})

test('an authored empty hand exposes the deal and legal first draw, then forced and optional steps', () => {
  const record = fixture(initial, ['z1', 'z5', 'z6', 'z7', 's9'])
  const opening = fourFrames(record, 0)
  assert.deepEqual(opening.map(f => f.table.event.type), ['deal', 'draw'])
  assert.deepEqual(opening[1].choices, [true, false, false, false])
  assert.deepEqual(fourBranch(record, 0, 1, 0).decisions, [])
  const declaration = opening[1].author.actors[0].actions.find(a => a.type === 'riichi' && a.drawn)
  assert.equal(declaration.key, '0z1_*')
  record.hands[0].moves.push([declaration.key], [], ['1z5_'], [], ['2z6_'], [], ['3z7_'], [])
  const frames = fourFrames(record, 0)
  assert.equal(frames[2].table.players[0].riichi, false)
  assert.equal(frames[3].table.players[0].riichi, true)
  assert.equal(frames[3].table.riichiSticks, 1)
  assert.equal(frames.at(-1).choices[0], false)
  assert.equal(frames.at(-1).author.actors[0].actions[0].key, '0s9_')
  assert.throws(() => fourBranch(record, 0, frames.at(-1).cursor, 0), /decision/)
})

test('a double ron against a declaration keeps both sheets and never takes the stick', () => {
  const record = fixture([initial[0], 'm123p123s123z5551', 'm789p789s789z6661', 'm248p4678s34679z4'],
    ['z1'], [['0z1_*'], ['1ron', '2ron']])
  const frames = fourFrames(record, 0)
  assert.deepEqual(frames.map(f => f.table.event.type), ['deal', 'draw', 'riichi', 'ron', 'ron'])
  assert(frames.every(f => !f.table.players[0].riichi && f.table.riichiSticks === 0))
  assert.equal(frames.at(-1).table.result.previousWins[0].winner, 1)
  const paipu = fourPaipu(record)
  assert.deepEqual(paipu.defen, [9000, 33000, 33000, 25000])
  assert.deepEqual(fourMoves(record, 0, paipu.log[0]), record.hands[0].moves)
})

test('invalid, extra, out-of-order or missing replies and unreachable branches are rejected', () => {
  const record = fixture(calls, ['p2'])
  for (const moves of [null, [null], [1], [[]], [['1p2_']], [['0bad']], [['0p2_', '0p2_']],
    [['0p2_'], ['3p222+', '1p2-34']], [['0p2_'], ['1pass']], [['0p2_'], [null]], Array(201)]) {
    record.hands[0].moves = moves
    assert.throws(() => fourFrames(record, 0), /replay/)
    assert.throws(() => fourBranch(record, 0, 1, 0), /replay/)
  }
  record.hands[0].moves = []
  for (const [index, cursor, id] of [[1, 0, 0], [0, 0, 0], [0, 2, 0], [0, 1, 3], [0, 1, 4], [0, 1.5, 0], [0, 1, '0']])
    assert.throws(() => fourBranch(record, index, cursor, id), /replay/)
  assert.throws(() => fourPaipu(record), /Incomplete/)
  assert.throws(() => fourFrames(fixture(initial, ['p2'], [['0tsumo'], []]), 0), /Unused/)
})
