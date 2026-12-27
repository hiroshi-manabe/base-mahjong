import assert from 'node:assert/strict'
import test from 'node:test'
import { createLocalMatch } from '../src/engine/match.js'
import { meldInfo } from '../src/engine/presentation.js'
import { SanmaMatch } from '../src/engine/sanma/index.js'
import { scoreSheets } from '../src/engine/sanma/presentation.js'
import { parseBackup, serializeBackup } from '../src/statistics/storage.js'
import { playersFor } from '../src/games/players.js'
import { fixedWall } from './sanma-fixture.js'

const pairs = 'p112244s336688z4'
const single = { sanma: true, length: 'single' }

function checkpoint(tiles, firstDealer = 0) {
  return {
    version: 3, gameId: 'base', firstDealer, rules: single,
    names: ['私', '01', '02'], lineup: ['00', '01', '02'], decisions: [],
    record: { id: 'test-sanma', partial: false, hands: [] },
    round: { zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0,
      defen: [35000, 35000, 35000], wall: fixedWall(tiles), sequence: 0 },
  }
}

// Replay a sequence of offered choices on the real wall. This also lets
// us test old CPU decisions that the current policy would not make.
function replayMoves(resume) {
  const { wall, lizhibang: sticks, defen } = resume.round
  const scores = [0,1,2].map(i => defen[(i + resume.firstDealer) % 3])
  const game = new SanmaMatch({ length: 'single', first: resume.firstDealer, wall, scores, sticks })
  const act = (id, type, tile) => {
    const { actions } = game.view(id)
    const index = actions.findIndex(a => a.type === type && (tile ? a.tile === tile : type !== 'discard' || a.drawn))
    assert(index >= 0)
    resume.decisions.push(index)
    game.act(id, actions[index].id)
  }
  return (type, tile, calls = {}) => {
    act(game.actors[0], type, tile)
    if (calls) for (const id of game.actors) act(id, calls[id] || 'pass')
    return game.view(0)
  }
}

function table(t, resume, options) {
  const states = []
  let save
  const game = createLocalMatch({ rules: single, speedMs: 0, presentation: true, resume, ...options },
    s => {
      assert.equal(s.players.reduce((sum, p) => sum + p.score, 1000 * s.riichiSticks), 105000)
      assert(s.players.every(p => p.score % 100 === 0 && !('hand' in p)))
      assert(!JSON.stringify(s).includes('"wall"'))
      states.push(s)
    }, s => { save = structuredClone(s) })
  t.after(() => game.dispose())
  const current = () => states.at(-1)
  const tick = (ms = 0) => { t.mock.timers.tick(ms); return current() }
  game.start()
  tick()
  return {
    states, current, game, save: () => save, tick,
    release() {
      const { event, awaitingPresentation } = current()
      assert(awaitingPresentation)
      assert(!game.presented(event.seq - 1))
      assert(game.presented(event.seq))
      assert(!game.presented(event.seq))
      return tick()
    },
    play(type, tile) {
      const choice = current().actions.find(a => a.type === type && (!tile || a.tile === tile))
      assert(choice, 'missing ' + type)
      assert(game.act(choice.id))
      assert(!game.act(choice.id))
      return tick()
    },
  }
}

test('both games present a hidden first draw, preserve names and reject stale actions', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const [gameId, lineup] of [['base', ['00', '01', '02']], ['tsukikage', ['wayfarer', 'fox', 'owl']]]) {
    const g = table(t, null, { gameId, lineup, playerName: '　私　', firstDealer: 0, speedMs: 100,
      rules: { ...single, redFives: false, level: 'strong' } })
    const deal = g.current()
    assert.equal(deal.event.type, 'deal')
    assert.equal(deal.remaining, 55)
    assert.equal(deal.replacements, 0)
    assert.equal(deal.drawn, null)
    assert.equal(deal.hand.length, 13)
    assert.equal(deal.turn, null)
    assert.deepEqual(deal.rules, single)
    assert.deepEqual(deal.players.map(p => p.characterId), lineup)
    assert.deepEqual(deal.players.map(p => p.wind), ['東', '南', '西'])
    assert.equal(deal.players[0].name, '私')
    assert.equal(g.tick(500), deal)
    const draw = g.release()
    assert.equal(draw.remaining, 54)
    assert.equal(draw.drawn, g.save().round.wall[39])
    assert(!g.game.act(draw.actions[0].id))
    const other = table(t, g.save(), { gameId, playerName: '別名' })
    assert.deepEqual(other.current(), { ...draw, awaitingPresentation: false })
    other.game.dispose()
    g.release()
    g.play('discard')
    assert.deepEqual(g.current().actions, [])
    assert.equal(g.tick(99).event.type, 'draw')
    assert.equal(g.tick(1).event.type, 'discard')
    g.game.dispose()
  }
})

test('only an opted-in opponent tedashi exposes its pre-discard standing slot in sanma', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const [hand, draws, turn, type, tile, expected, opponentTedashi] of [
    ['m19p123478s35689', 'z356', 'draw', 'discard', 'm1', 0, 'actual'],
    ['p123456s123z1255', 'z56', 'pon', 'discard', 'z1', 9, 'actual'],
    ['p123456789s23z56', 'z356', 'draw', 'riichi', 'z6', 12, 'actual'],
    ['p123456789s23z55', 'z56', 'draw', 'riichi', 'z6', 'draw', 'actual'],
    ['m19p123478s35689', 'z356', 'draw', 'discard', 'm1', null],
    ['m19p123478s35689', 'z356', 'draw', 'discard', 'm1', null, 'center'],
    ['m19p123478s35689', 'z356', 'draw', 'discard', 'm1', null, 'random'],
  ]) {
    const hands = ['m19p123457s135z12', hand, 'm19p012478s33678']
    const g = table(t, checkpoint({ hands, draws }), { opponentTedashi })
    const self = g.play('discard', draws.slice(0, 2))
    assert(!('handIndex' in self.event))
    assert.equal(g.release().event.type, turn)
    const { event, players, pending } = g.release()
    assert.equal(event.player, 1)
    assert.equal(event.type, type)
    assert.equal(event.tile, tile)
    assert.equal(players[1].discards.at(-1).tsumogiri, expected === 'draw')
    if (typeof expected === 'number') assert.equal(event.handIndex, expected)
    else assert(!('handIndex' in event))
    assert(!JSON.stringify([pending, players, g.save()]).includes('"handIndex"'))
    g.game.dispose()
  }
})

test('separate North declarations and replacements survive replay and leave a dead North wait', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const g = table(t, checkpoint({ hands: [pairs], draws: 'z4', back: 'z44s9' }))
  assert(g.current().actions.some(a => a.type === 'tsumo'))
  for (let n = 0; n < 3; n++) {
    if (n) g.release()
    const claim = g.play('nuki')
    assert.deepEqual(claim.pending, { type: 'nuki', tile: 'z4', player: 0 })
    assert.equal(claim.drawn, null)
    assert.equal(claim.hand.length, 13)
    assert.equal(claim.event.type, 'nuki')
    assert.equal(claim.players[0].north, n)
    assert.equal(claim.remaining, 54 - n)
    assert.equal(claim.replacements, n)
    assert.equal(g.tick(500), claim)
    const next = g.release()
    assert.equal(next.event.type, 'draw')
    assert.equal(next.players[0].north, n + 1)
    assert.equal(next.remaining, 53 - n)
    assert.equal(next.replacements, n + 1)
    assert.deepEqual(next.players[0].discards, [])
    assert.deepEqual(next.dora, ['z1'])
    const replay = table(t, g.save())
    assert.deepEqual(replay.current(), { ...next, awaitingPresentation: false })
    replay.game.dispose()
  }
  const preview = g.release().previews.s9
  assert.equal(preview.riichiLevel, 1)
  assert.deepEqual(preview.waits, [{ tile: 'z4', remaining: 0, ronYaku: true }])
  assert.deepEqual(preview.scores, [{ tile: 'z4', remaining: 0, ron: 12000, tsumo: 12000, payments: [6000] }])
  const declared = g.play('riichi', 's9')
  assert.equal(declared.riichiSticks, 0)
  assert(declared.players[0].discards[0].riichi)
  assert(!declared.players[0].riichi)
  const accepted = g.release()
  assert.equal(accepted.riichiSticks, 1)
  assert.equal(accepted.players[0].score, 34000)
  assert(accepted.players[0].riichi)
  assert.equal(accepted.waitPreview.waits[0].remaining, 0)
  assert.deepEqual(accepted.waitPreview.scores, preview.riichiScores)
})

test('two ron sheets on one robbed North resume separately and settle one deal-in', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resume = checkpoint({ hands: ['', 'p112244s330588z4', 'p330588s224499z4'], draws: 'z4', indicators: 'z3' })
  Object.assign(resume.round, { defen: [34000, 35000, 35000], changbang: 2, lizhibang: 1 })
  const g = table(t, resume)
  g.play('nuki')
  const first = g.release()
  assert.equal(first.result.winner, 1)
  assert.equal(first.result.source, 'nuki')
  assert.equal(first.result.hand.at(-1), 'z4')
  assert.equal(first.players[0].north, 0)
  assert.equal(first.remaining, 54)
  assert.equal(first.replacements, 0)
  assert.deepEqual(first.result.deltas, [-8400, 9400, 0])
  assert(first.result.moreWinners)
  assert.deepEqual(table(t, g.save()).current(), first)
  const second = g.play('next')
  assert.deepEqual(second.players.map(p => p.score), [25600, 44400, 35000])
  assert.equal(second.result.winner, 2)
  assert.equal(second.replacements, 0)
  assert.equal(second.riichiSticks, 0)
  assert.deepEqual(second.result.deltas, [-8000, 0, 8000])
  assert.deepEqual(second.result.previousWins[0].deltas, first.result.deltas)
  const replay = table(t, g.save())
  assert.deepEqual(replay.current(), second)
  const final = replay.play('next')
  assert.equal(replay.save(), null)
  assert.equal(final.phase, 'finished')
  assert.deepEqual(final.players.map(p => p.score), [17600, 44400, 43000])
  assert.deepEqual(final.standings.map(p => p.id), [1, 2, 0])
  assert.equal(final.record.id, resume.record.id)
  const hand = final.record.hands[0]
  assert.deepEqual(hand.wins.map(w => w.loss), [8400, 8000])
  assert.equal(hand.delta, -16400)
  assert.equal(hand.open, false)
  const backup = serializeBackup([final.record], 'base')
  assert.deepEqual(parseBackup(backup, 'base', playersFor('base')), [final.record])
})

test('CPU declaration offers ron to a non-dealer and a pass produces temporary furiten', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resume = checkpoint({ hands: ['p123456s123567z1', pairs], draws: 'z4', back: 'p9' }, 2)
  const g = table(t, resume)
  const offer = g.current()
  assert.deepEqual(offer.pending, { type: 'nuki', tile: 'z4', player: 2 })
  assert.deepEqual(offer.actions.map(a => a.type), ['ron', 'pass'])
  assert.deepEqual(offer.waitPreview.scores, [{ tile: 'z4', remaining: 2, ron: 1600, tsumo: 2400, payments: [800, 1600] }])
  const next = g.play('pass')
  assert.equal(next.players[2].north, 1)
  assert.equal(next.furitenReason, '同巡フリテン')
  assert.equal(next.waitPreview.waits[0].remaining, 2)
  const win = table(t, resume)
  assert.equal(win.play('ron').result.loser, 2)
  const final = win.play('next')
  assert.equal(final.record.hands[0].wind, '南')
  assert.equal(final.record.hands[0].wins[0].code, pairs + 'z4')
})

test('a confirmed ankan reveals dora before its replacement, with no extra draw at the notice', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const g = table(t, checkpoint({ hands: ['p111'], draws: 'p1', indicators: 'z12', back: 's9' }))
  const claim = g.play('kan', 'p1')
  assert.equal(claim.event.type, 'kan')
  assert.equal(claim.pending.kind, 'ankan')
  assert.equal(claim.hand.length, 13)
  assert.equal(claim.drawn, null)
  assert.equal(claim.players[0].melds.length, 0)
  const drawn = g.release()
  const notice = g.states.at(-2)
  assert.equal(notice.event.type, 'dora')
  assert.equal(notice.awaitingPresentation, false)
  assert.deepEqual(notice.dora, ['z1','z2'])
  assert.equal(notice.drawn, null)
  assert.equal(notice.remaining, 54)
  assert.equal(notice.replacements, 0)
  assert.equal(notice.players[0].melds.length, 1)
  assert.equal(drawn.remaining, 53)
  assert.equal(drawn.replacements, 1)
  assert.equal(drawn.drawn, 's9')
})

test('a direct kan after a North appears before its replacement, with the indicator still deferred', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resume = checkpoint({ hands: ['', 'p111s123456789z1'], draws: 'z4', back: 'p1s8' }, 2)
  const move = replayMoves(resume)
  move('nuki')
  move('discard', 'p1', null)
  const g = table(t, resume)
  const call = g.play('kan', 'p1')
  assert.equal(call.event.type, 'kan')
  assert.equal(call.players[0].melds[0].kind, 'kan')
  assert.equal(call.remaining, 53)
  assert.equal(call.replacements, 1)
  const draw = g.release()
  assert.equal(draw.remaining, 52)
  assert.equal(draw.replacements, 2)
  assert.deepEqual(draw.dora, ['z1'])
})

test('robbed kan keeps just the declaration tile visible and never confirms a fourth tile or indicator', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const kind of ['ankan', 'kakan']) {
    const closed = kind === 'ankan'
    const resume = closed
      ? checkpoint({ hands: ['z444', 'm119p19s19z123567'], draws: 'z4' }, 2)
      : checkpoint({ hands: ['', 'p33456789s123z12', 'p12s123456789z55'], draws:'z4m19p3', back:'p3' }, 1)
    const move = replayMoves(resume)
    if (!closed) {
      move('nuki')
      move('discard', 'p3', { 2: 'pon' })
      for (const tile of ['z2', 'm1', 'm9']) move('discard', tile)
    }
    const tile = closed ? 'z4' : 'p3'
    move('kan', tile, null)
    const g = table(t, resume)
    const offer = g.current()
    assert.deepEqual(offer.pending, { type: 'kan', player: 2, tile, kind })
    assert.equal(offer.players[2].concealedCount, closed ? 13 : 10)
    assert.deepEqual(offer.actions.map(a => a.type), ['ron','pass'])
    const end = g.play('ron')
    assert.equal(end.result.source, 'kan')
    assert.equal(end.result.sourceKind, kind)
    assert.equal(end.result.tile, tile)
    assert.deepEqual(end.dora, offer.dora)
    assert.equal(end.remaining, offer.remaining)
    assert.equal(offer.replacements, closed ? 0 : 1)
    assert.equal(end.replacements, offer.replacements)
    assert.equal(table(t, g.save()).current().replacements, offer.replacements)
    assert.deepEqual(end.players[2].melds.map(m => m.kind), closed ? [] : ['pon'])
  }
})

test('a pending North after an added kan cannot consume the next tile or expose the deferred indicator', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resume = checkpoint({ hands: ['', 'p33456789s123z12', 's112233446688z4'],
    draws: 'p3m19p3', back: 'z4s7', indicators: 'z13' }, 1)
  const move = replayMoves(resume)
  move('discard', 'p3', { 2: 'pon' })
  for (const tile of ['z2', 'm1', 'm9']) move('discard', tile)
  move('kan', 'p3')
  move('nuki', 'z4', null)
  for (const response of ['ron', 'pass']) {
    const g = table(t, resume)
    const offer = g.current()
    assert.equal(offer.event.type, 'nuki')
    assert.equal(offer.replacements, 1)
    assert.deepEqual(offer.dora, ['z1'])
    const next = g.play(response)
    if (response === 'ron') {
      assert.equal(next.result.source, 'nuki')
      assert.equal(next.remaining, offer.remaining)
      assert.equal(next.replacements, 1)
      assert.deepEqual(next.dora, offer.dora)
    } else {
      const notice = g.states.at(-2)
      assert.equal(notice.event.type, 'dora')
      assert.equal(notice.replacements, 1)
      assert.deepEqual(notice.dora, ['z1', 'z3'])
      assert.equal(next.remaining, offer.remaining - 1)
      assert.equal(next.replacements, 2)
    }
  }
})

test('an exhaustive draw reveals only the declared hands and awards outstanding sticks at final settlement', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resume = checkpoint({ hands: ['',pairs] }, 2)
  resume.round.defen = [30000,34000,40000]
  resume.round.lizhibang = 1
  const move = replayMoves(resume)
  let view
  do view = move('discard')
  while (!view.result)
  const g = table(t, resume)
  const draw = g.current()
  assert.equal(draw.result.title, '流局')
  assert.equal(draw.riichiSticks, 1)
  assert.deepEqual(draw.result.revealed.map(h => h.id), view.players.filter((_, i) => view.result.tenpai[i]))
  assert.deepEqual(draw.result.revealed.find(h => h.id === 0).waits, ['z4'])
  const final = g.play('next')
  assert.equal(final.riichiSticks, 0)
  assert.equal(final.players[2].score, 40000 + draw.result.deltas[2] + 1000)
  assert.equal(final.record.hands[0].delta, draw.result.deltas[0])
  assert.equal(final.record.hands[0].tenpai, true)
})

test('wind-relative meld sources and pao in double ron use real player IDs', () => {
  for (const owner of [0,1,2]) for (const [source,relative] of [['+',1],['-',3]]) {
    const meld = meldInfo('z555' + source, owner, 3)
    assert.equal(meld.relative, relative)
    assert.equal(meld.from, (owner + (source === '+' ? 1 : 2)) % 3)
  }
  const g = new SanmaMatch({ first: 1, honba: 1, wall: fixedWall({
    hands: ['', 'z556677p234s2m19p7', 'p116688s330599s2'], draws: 'z567p9s2', indicators: 's1',
  }) })
  function move(type, tile, calls = {}) {
    const play = (id, action, code) => g.act(id, g.view(id).actions.find(a => a.type === action && (!code || a.tile === code)).id)
    play(g.actors[0], type, tile)
    for (const id of g.actors) play(id, calls[id] || 'pass')
  }
  for (const [dragon, discard] of [['z5','m1'], ['z6','m9'], ['z7','p7']]) {
    move('discard', dragon, { 2: 'pon' })
    move('discard', discard)
  }
  move('discard', 'p9')
  move('discard', 's2', { 2: 'ron', 0: 'ron' })
  const [first,second] = scoreSheets(g.view(0))
  assert.equal(first.yaku.find(y => y.name === '大三元').liable, 0)
  assert.equal(first.loser, 1)
  assert.equal(first.winner, 2)
  assert.equal(second.winner, 0)
  assert.deepEqual(first.deltas, [-16000, -16200, 32200])
  assert.deepEqual(second.deltas, [8000, -8000, 0])
})

test('repeated dealer and previous hands survive replay without counting them twice', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resume = checkpoint({ hands: ['m19p19s19z1234567'], draws: 'z1' })
  resume.rules = { sanma: true, length: 'east' }
  const g = table(t, resume)
  const abort = g.play('abort')
  assert.equal(abort.result.title, '九種九牌')
  assert.equal(abort.result.revealed[0].hand.length, 14)
  const next = g.play('next')
  assert.equal(next.event.type, 'deal')
  const draw = g.release()
  assert.equal(draw.honba, 1)
  assert.equal(draw.handNumber, 1)
  assert.equal(g.save().record.hands.length, 1)
  const restored = table(t, g.save())
  assert.deepEqual(restored.current(), { ...draw, awaitingPresentation: false })
  assert.deepEqual(restored.save(), g.save())
})

test('a damaged or foreign three-player save cannot become a fresh table', () => {
  const saved = checkpoint({})
  for (const change of [{ version: 2 }, { gameId: 'tsukikage' }, { lineup: ['00','01','01'] },
    { round: { ...saved.round, defen: [35000,35000,34900] } }, { round: { ...saved.round, wall: [] } },
    { decisions: [999] }, { modeId: 'story' }]) {
    assert.throws(() => createLocalMatch({ gameId: 'base', resume: { ...saved, ...change } }).start(), /Invalid/)
  }
  assert.throws(() => createLocalMatch({ rules: single, modeId: 'story' }), /Invalid/)
})
