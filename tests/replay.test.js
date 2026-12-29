import assert from 'node:assert/strict'
import test from 'node:test'
import { example } from '../src/replay/example.js'
import { replayLibrary } from '../src/replay/library.js'
import {
  checkpoint, composeMove, exportReplay, frames, goalText, importReplay, maxBytes, readRecord, verdict,
} from '../src/replay/records.js'

const named = record => exportReplay(record, { anonymous: false })

for (const count of [3, 4]) {
  test(count + 'p sample survives native exchange and can be played from either draw or the ron offer', () => {
    const sample = example(count)
    assert.deepEqual(example(count), sample)
    const data = importReplay(named(sample), [count])
    assert.deepEqual(data, sample)
    assert.deepEqual(data.focus, { hand: 0, event: 1, seat: 0 })
    const steps = frames(data, 0)
    assert.deepEqual(steps.map(f => f.table.event.type), ['deal', 'draw', 'discard', 'draw', 'discard', 'ron'])
    assert.equal(steps[1].racks[0].drawn, 'z5')
    assert.equal(steps[2].table.event.tile, 'z2')
    assert.equal(steps[3].racks[1].drawn, 'z1')
    assert.equal(steps[4].table.players[1].discards[0].tsumogiri, true)
    assert.equal(steps[5].table.result.winner, 0)
    assert.equal(steps[5].table.result.loser, 1)
    for (const [cursor, seat] of [[1, 0], [3, 1], [4, 0]]) {
      const save = checkpoint(data, 0, steps[cursor], seat)
      assert.equal(save.names[0], sample.names[seat])
      assert.equal(save.firstDealer, (count - seat) % count)
      assert.equal(save.rules.length, 'single')
      assert.deepEqual(save.round.wall, sample.hands[0].round.wall)
      assert(!('scenario' in save || 'lineup' in save))
    }
    for (const [cursor, seat] of [[0, 0], [1, 1], [4, 1], [5, 0]])
      assert.throws(() => checkpoint(data, 0, steps[cursor], seat))
    if (count === 3) assert.throws(() => exportReplay(data, { paipu: true }))
    else assert.deepEqual(frames(importReplay(exportReplay(data, { paipu: true })), 0).at(-1).table.result,
      steps.at(-1).table.result)
  })

  test(count + 'p author can pass on the recorded ron, save that position and restore the winning choice', () => {
    const source = example(count)
    const offer = frames(source, 0)[4]
    const choices = takeWin => offer.author.actors.map(({ id, actions }) =>
      actions.findIndex(a => a.type === (takeWin && id === 0 ? 'ron' : 'pass')))
    assert.throws(() => composeMove(source, 0, offer, []))
    const passed = composeMove(source, 0, offer, choices(false))
    assert(!('focus' in passed))
    const next = frames(passed, 0).at(-1)
    assert.equal(next.table.event.type, 'draw')
    assert.equal(next.table.event.player, 2)
    assert.equal(next.table.result, null)
    passed.focus = { hand: 0, event: next.cursor, seat: 2 }
    const archived = importReplay(named(passed))
    const steps = frames(archived, 0)
    assert(steps[archived.focus.event].choices[2])
    const won = composeMove(archived, 0, steps[4], choices(true))
    assert.deepEqual(won.hands, source.hands)
    assert.deepEqual(source, example(count))
  })

  test(count + 'p imports keep the study data separate from live options, CPU instructions and forged results', () => {
    const clean = example(count)
    const untrusted = structuredClone(clean)
    Object.assign(untrusted, { gameId: '../another-game', modeId: 'story', cpu: ['other'], estimated: 'yes',
      lineup: ['wrong size'], standings: [], replayHands: [], record: { id: 'duplicate' } })
    untrusted.rules.policy = 'other'
    untrusted.hands[0].round.favorPlan = { player: 1 }
    untrusted.hands[0].result = { winner: 1 }
    untrusted.scenario.abilities = [{ exchange: 3 }]
    const read = readRecord(untrusted)
    assert.deepEqual(read, clean)
    untrusted.names[0] = 'changed'
    untrusted.hands[0].round.wall.length = 0
    untrusted.hands[0].moves.length = 0
    assert.deepEqual(read, clean)

    clean.estimated = true
    clean.lineup = clean.names.map((_, i) => '0' + i)
    const copy = importReplay(exportReplay(clean))
    assert.deepEqual(copy.names, clean.names.map((_, i) => '席' + (i + 1)))
    assert(!('lineup' in copy))
    assert.equal(copy.estimated, true)
    assert.deepEqual(importReplay(named(clean)), clean)
  })

  test(count + 'p rejects broken metadata, impossible deals, invalid actions and out-of-range bookmarks', () => {
    const original = example(count)
    assert.throws(() => importReplay(named(original), [7 - count]))
    for (const corrupt of [
      r => { r.format = 'other' },
      r => { r.version = 2 },
      r => { r.rules.length = 'week' },
      r => { r.rules.level = 'unknown' },
      r => { r.rules.sanma = 'false' },
      r => { r.firstDealer = count },
      r => { r.names.pop() },
      r => { r.names[0] = 'two\nlines' },
      r => { r.names[0] = '名'.repeat(81) },
      r => { r.scenario.goal = 'unlock' },
      r => { r.scenario.title = 'x'.repeat(41) },
      r => { r.scenario.points = 150 },
      r => { r.scenario.yaku = ' ' },
      r => { r.focus.hand = 1 },
      r => { r.focus.event = 6 },
      r => { r.focus.seat = count },
      r => { r.hands = [] },
      r => { r.hands = Array(129).fill(r.hands[0]) },
      (_, h) => { h.moves[0] = count === 3 ? 99 : ['1z2'] },
      (_, h) => { h.moves.push(count === 3 ? 0 : []) },
      (_, h) => { h.moves = Array(257).fill(0) },
      (_, h, r) => { r.wall.pop() },
      (_, h, r) => { r.wall[r.wall.indexOf('p0')] = 'p5' },
      (_, h, r) => { r.jushu = count },
      (_, h, r) => { r.zhuangfeng = -1 },
      (_, h, r) => { r.changbang = 1.5 },
      (_, h, r) => { r.lizhibang++ },
      (_, h, r) => { r.defen[0] -= 50; r.defen[1] += 50 },
      (_, h, r) => { r[count === 3 ? 'sequence' : 'maxHand'] = -1 },
    ]) {
      const copy = structuredClone(original)
      corrupt(copy, copy.hands[0], copy.hands[0].round)
      assert.throws(() => importReplay(JSON.stringify(copy)), String(corrupt))
    }
  })
}

test('only the final hand can stop at an unfinished decision', () => {
  const record = example(4)
  record.rules.length = 'east'
  const end = frames(record, 0).at(-1).table.result
  const round = structuredClone(record.hands[0].round)
  round.changbang++
  round.defen = round.defen.map((n, i) => n + end.deltas[i])
  record.hands.push({ round, moves: [] })
  record.focus.hand = 1
  assert.deepEqual(importReplay(named(record)), record)
  record.hands[0].moves = []
  assert.throws(() => importReplay(named(record)))
})

test('goals use the player’s own award and yaku after the last win has been announced', () => {
  const result = frames(example(4), 0).at(-1).table.result
  const target = { goal: 'points', points: result.points }
  assert.equal(goalText(target), '18,000点以上で和了')
  assert.equal(verdict(target, result), '達成　18,000点以上で和了')
  assert.match(verdict({ ...target, points: result.points + 100 }, result), /^未達成/)
  assert.equal(verdict({ goal: 'win' }, result), '達成　和了する')
  assert.equal(verdict({ goal: 'practice' }, result), '')
  assert.equal(verdict(target, null), '')
  assert.equal(verdict(target, { ...result, moreWinners: true }), '')
  const other = { ...result, winner: 2, points: 24000, yaku: [{ name: '立直' }] }
  assert.match(verdict(target, other), /^未達成/)
  assert.match(verdict({ goal: 'win' }, { kind: 'draw' }), /^未達成/)
  const both = { ...other, previousWins: [result] }
  assert.equal(verdict({ goal: 'yaku', yaku: '三色同順' }, both), '達成　三色同順で和了')
  assert.equal(verdict({ goal: 'yaku', yaku: '立直' }, both), '未達成　立直で和了')
})

test('invalid files and oversized inputs cannot be opened as native or external records', () => {
  for (const value of [null, 0, '', '{', '[]', '{}', 'null', '[{},{}]', ' '.repeat(maxBytes) + named(example(3))])
    assert.throws(() => importReplay(value))
})

test('without IndexedDB, saves remain local to one library and can be replaced or removed', async () => {
  const library = replayLibrary('base.')
  const other = replayLibrary('tsukikage.')
  const first = example(3), second = example(4)
  const writes = [
    library.save(first, { id: 'one', date: 10 }),
    library.save(second, { id: 'two', date: 20 }),
    library.save(second, { id: 'one', date: 30 }),
  ]
  const { rows, temporary } = await library.read()
  assert.deepEqual(await Promise.all(writes), [false, false, false])
  assert.equal(temporary, true)
  assert.deepEqual(rows.map(r => r.id), ['one', 'two'])
  assert.deepEqual(rows[0].record, second)
  assert.deepEqual((await other.read()).rows, [])
  assert.equal(await library.remove('one'), true)
  assert.equal(await library.remove('one'), false)
  assert.deepEqual((await library.read()).rows.map(r => r.id), ['two'])
})

test('automatic free games and practice each have their own limit, while bookmarks survive both', async () => {
  const library = replayLibrary('base.', 2)
  const exercise = example(3), game = example(4)
  delete game.scenario
  const store = (record, id, date, auto = true) => library.save(record, { id, date, auto })
  await Promise.all([
    store(game, 'position', 1, false), store(exercise, 'problem', 2, false),
    store(game, 'a', 10), store(game, 'b', 20), store(exercise, 'c', 30),
    store(exercise, 'd', 40), store(exercise, 'e', 50), store(game, 'f', 60),
    store(game, 'older', 15),
  ])
  const ids = async () => (await library.read()).rows.map(row => row.id)
  assert.deepEqual(await ids(), ['f', 'e', 'd', 'b', 'problem', 'position'])
  // Removing a recent row must not revive an expired row in the same group.
  await library.remove('d')
  await library.remove('f')
  assert.deepEqual(await ids(), ['e', 'b', 'problem', 'position'])
  await Promise.all([store(game, 'pending', 70), library.remove('pending')])
  assert.deepEqual(await ids(), ['e', 'b', 'problem', 'position'])
})

test('a local HTTP game can save separate exercises when randomUUID is unavailable', async t => {
  const descriptor = Object.getOwnPropertyDescriptor(crypto, 'randomUUID')
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined })
  t.after(() => {
    if (descriptor) Object.defineProperty(crypto, 'randomUUID', descriptor)
    else delete crypto.randomUUID
  })
  const library = replayLibrary('base.')
  const record = example(4)
  await library.save(record)
  await library.save(record)
  const { rows } = await library.read()
  assert.equal(rows.length, 2)
  assert(rows.every(row => typeof row.id === 'string' && row.id))
  assert.notEqual(rows[0].id, rows[1].id)
})
