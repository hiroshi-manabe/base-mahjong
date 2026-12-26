import assert from 'node:assert/strict'
import test from 'node:test'
import { parseBackup } from '../src/statistics/storage.js'
import { createLocalMatch } from '../src/engine/match.js'
import { cleanPlayerName, countPlayerName, normalizePlayerName, PLAYER_NAME_LIMIT } from '../src/player-name.js'
import { checkpoint } from './fixtures/pacing.mjs'

function automaticMove(state) {
  return state.actions.find(a => ['ron', 'tsumo', 'next', 'pass'].includes(a.type))
    || state.actions.find(a => a.type === 'discard' && a.drawn) || state.actions[0]
}

function runUntil(options, stopWhen) {
  let latestSave = null
  return new Promise((resolve, reject) => {
    const game = createLocalMatch({ firstDealer: 0, speedMs: 0, ...options }, state => {
      try {
        if (stopWhen(state)) {
          game.dispose()
          resolve({ state, save: latestSave })
        } else {
          const move = automaticMove(state)
          if (move) {
            assert.equal(game.act('stale'), false)
            assert.equal(game.act(move.id), true)
            assert.equal(game.act(move.id), false)
          }
        }
      } catch (error) {
        game.dispose()
        reject(error)
      }
    }, data => { latestSave = structuredClone(data) })
    game.start()
  })
}

test('player names are plain, single-line text limited to eight whole graphemes', () => {
  assert.equal(PLAYER_NAME_LIMIT, 8)
  for (const value of [null, 42, {}, '　 ', '\t\u202e\u200b\u200d\ufe0f']) {
    assert.equal(normalizePlayerName(value), '')
    assert.equal(countPlayerName(value), 0)
  }
  assert.equal(countPlayerName('　か\u3099んは\u3099る雀士🀄️👩🏽‍💻超過　'), 10)
  assert.equal(normalizePlayerName('　雀\n\r\t\u202e士\u2069\u2028\u2029\ud800　'), '雀士')
  assert.equal(normalizePlayerName('  <A&B> '), '<A&B>')
  assert.equal(normalizePlayerName('か\u3099んは\u3099る雀士🀄️👩🏽‍💻超過'), 'がんばる雀士🀄️👩🏽‍💻')
  assert.equal(normalizePlayerName('一二三四五六七　九'), '一二三四五六七')
  const family = '👩‍👩‍👧‍👦'
  assert.equal(cleanPlayerName(' ' + family.repeat(8) + '\n'), family.repeat(8))
  assert.equal(normalizePlayerName(family.repeat(8)), family.repeat(7))
})

test('a player name survives a new preference on resume, independent of the character and CPU', async () => {
  const firstChoice = s => s.actions.length > 0
  for (const [gameId, lineup, opponents, extra] of [
    ['base', ['00','01','02','03'], ['01','02','03'], {}],
    ['tsukikage', ['wayfarer','fox','owl','traveler'], ['紅狐','夜梟','旅人'], {}],
    ['base', ['07','08','10','04'], ['08','10','04'], {}],
    ['tsukikage', ['fox','crane','owl','traveler'], ['白鶴','夜梟','旅人'], {}],
    ['base', ['01','17','18','05'], ['17','18','05'], {modeId:'story', cpu:[null,null,null]}],
    ['base', ['08','08','10','04'], ['08','10','04'], {}],
    ['tsukikage', ['owl','crane','owl','traveler'], ['白鶴','夜梟','旅人'], {}],
    ['base', ['05','17','18','05'], ['17','18','05'], {modeId:'story', cpu:[null,null,null]}],
  ]) {
    const {state, save} = await runUntil({gameId, lineup, playerName:'　雀の子　', ...extra}, firstChoice)
    assert.deepEqual(state.players.map(p => p.characterId), lineup)
    assert.deepEqual(state.players.map(p => p.name), ['雀の子', ...opponents])
    assert.deepEqual(save.names, ['雀の子', ...opponents])
    const restored = await runUntil({resume:save, playerName:'新しい名前', ...extra}, firstChoice)
    assert.deepEqual(restored.state, state)
    assert.deepEqual(restored.save.names, save.names)
  }
  const {save} = await runUntil({lineup:['01','02','03','04'], playerName:'　'}, firstChoice)
  assert.equal(save.names[0], 'あなた')
  const legacy = await runUntil({resume:{...save, version:1}, playerName:'新しい名前'}, firstChoice)
  assert.equal(legacy.state.players[0].name, 'あなた')
})

test('two CPUs cannot share a character on a fresh or suspended table', async () => {
  const lineup = ['01','01','02','01']
  assert.throws(() => createLocalMatch({lineup}), /Invalid game or lineup/)
  const {save} = await runUntil({lineup:['01','01','02','03']}, s => s.actions.length > 0)
  assert.throws(() => createLocalMatch({resume:{...save, lineup}, requireResume:true}), /Invalid suspended match/)
})

test('changing the avatar leaves the same legal choices, hints and CPU moves on a fixed wall', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const deal = checkpoint(['m123456789p34s22','m123p4678s34679z2','m24568p2679s468z3',
    'm13479p467s1358z4'], ['z1','z5','z6','z7','s9'])
  function play(avatar) {
    const resume = {...deal, version:2, lineup:[avatar,'02','05','10']}
    const decisions = []
    const match = createLocalMatch({resume, speedMs:0}, s => {
      if (s.actions.length) decisions.push({actions:s.actions, previews:s.previews, players:s.players.slice(1)})
    })
    t.after(()=>match.dispose())
    match.start()
    t.mock.timers.tick(0)
    const discard = decisions[0].actions.find(a=>a.type === 'discard' && a.drawn)
    assert(match.act(discard.id))
    t.mock.timers.tick(0)
    assert.equal(decisions.length,2)
    assert(decisions[1].players.every(p=>p.discards.length))
    return decisions
  }
  assert.deepEqual(play('02'),play('16'))
  assert.deepEqual(play('00'),play('16'))
})

test('a saved hand reconstructs the same player choice and public table', { timeout: 20000 }, async () => {
  let choice = 0
  const { state: expected, save } = await runUntil({ rules: { length: 'single' } },
    s => s.actions.length > 0 && (++choice === 3 || s.phase === 'result'))
  assert(save.round.wall.length === 136)
  assert(!JSON.stringify(expected).includes('"wall"'))
  assert(!expected.players.some(p => 'hand' in p))
  const { state: restored } = await runUntil({ resume: save }, s => s.actions.length > 0)
  assert.deepEqual(restored, expected)

  const legacy = structuredClone(save)
  delete legacy.rules.bustEnd
  delete legacy.rules.agariYame
  const migrated = await runUntil({ resume: legacy }, s => s.actions.length > 0)
  assert.deepEqual(migrated.state, expected)
  assert.equal(migrated.save.rules.bustEnd, true)
  assert.equal(migrated.save.rules.agariYame, true)
})

test('three computer players finish a one-hand match and settle the accounts', { timeout: 30000 }, async () => {
  let result = null
  let results = 0
  const { state, save } = await runUntil({ rules: { length: 'single' }, firstDealer: 2, playerName: '<A&B>' }, s => {
    if (s.phase === 'result' && s.actions.length) { results++; result = s.result }
    return s.phase === 'finished'
  })
  assert.equal(state.record.hands.length, 1)
  assert.equal(state.record.names[0], '<A&B>')
  assert.equal(state.record.hands[0].wind, '西')
  assert.deepEqual(parseBackup(JSON.stringify({ version: 1, game: 'base', matches: [state.record] }), 'base', []), [state.record])
  // A double ron produces two separately acknowledged score sheets.
  assert(results === 1 || results === 2)
  assert(['ron', 'tsumo', 'draw'].includes(result.kind))
  if (result.kind !== 'draw') {
    assert(result.yaku.length > 0)
    assert(result.hand.length + result.melds.length * 3 === 14)
    assert(result.points > 0)
  }
  assert.deepEqual(state.standings.map(p => p.rank), [1, 2, 3, 4])
  assert.equal(state.standings.reduce((sum, p) => sum + p.score, 0), 100000)
  assert(Math.abs(state.standings.reduce((sum, p) => sum + p.points, 0)) < 0.001)
  assert.equal(save, null)
})

test('after riichi a compulsory drawn-tile discard advances without user input', { timeout: 20000 }, async () => {
  const { default: Majiang } = await import('@kobalab/majiang-core')
  const { DEFAULT_RULES } = await import('../src/engine/rules.js')
  const deal = ['m123456789p34s22', 'm123p4678s34679z2', 'm24568p2679s468z3', 'm13479p467s1358z4']
  const planned = deal.flatMap(hand => [...hand.matchAll(/([mpsz])(\d+)/g)]
    .flatMap(([, suit, digits]) => [...digits].map(n => suit + n)))
  planned.push('z1', 'z5', 'z6', 'z7', 's9')
  const rest = new Majiang.Shan(Majiang.rule())._pai.sort()
  for (const p of planned) {
    assert(rest.includes(p))
    rest.splice(rest.indexOf(p), 1)
  }
  const resume = {
    version: 1, rules: { ...DEFAULT_RULES, length: 'single' }, names: ['A', 'B', 'C', 'D'], firstDealer: 0,
    round: { wall: [...rest, ...planned.reverse()], zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0,
      defen: [25000, 25000, 25000, 25000], maxHand: 0 }, decisions: [],
  }
  await new Promise((resolve, reject) => {
    let automaticDraw
    const game = createLocalMatch({ resume, speedMs: 0 }, state => {
      try {
        if (state.event.type === 'draw' && state.event.player === 0 && state.players[0].riichi) {
          assert.deepEqual(state.actions, [])
          automaticDraw = state.drawn
        }
        if (automaticDraw && state.event.type === 'discard' && state.event.player === 0) {
          assert.equal(state.event.tile, automaticDraw)
          assert(state.players[0].discards.at(-1).tsumogiri)
          game.dispose()
          return resolve()
        }
        if (!state.actions.length) return
        const action = state.actions.find(a => a.type === 'riichi' && a.drawn && a.tile === 'z1')
          || state.actions.find(a => a.type === 'pass')
        assert(action, 'Expected the opening riichi or an optional pass')
        game.act(action.id)
      } catch (error) {
        game.dispose()
        reject(error)
      }
    })
    game.start()
  })
})

test('an incompatible or malformed save falls back to a fresh playable round', async () => {
  for (const resume of [{ version: 0 }, { version: 1, names: ['A', 'B', 'C', 'D'], firstDealer: 0, decisions: [], round: {} }]) {
    const { state, save } = await runUntil({ resume }, s => s.actions.length > 0)
    assert.equal(state.roundWind, '東')
    assert.equal(state.handNumber, 1)
    assert.equal(save.round.wall.length, 136)
  }
})

test('a checkpoint carries settled hands without counting the replay twice', {timeout:20000}, async () => {
  const resume = checkpoint(['m123456789p34s22', 'm123p4678s34679z2', 'm24568p2679s468z3',
    'm13479p467s1358z4'], ['p2'])
  resume.rules.length = 'east'
  resume.round.maxHand = 3
  resume.record = { id: 'my-game', hands: [], partial: false }
  let won = false
  const { save } = await runUntil({resume}, s => {
    if (s.phase === 'result') won = true
    return won && s.phase === 'playing' && s.actions.length > 0
  })
  assert.deepEqual(resume.record.hands, [])
  assert.equal(save.record.id, 'my-game')
  assert.equal(save.record.hands.length, 1)
  const first = save.record.hands[0]
  assert.equal(first.wins[0].winner, 0)
  assert.equal(first.delta, save.round.defen[0] - 25000)
  const replay = await runUntil({resume:save}, s => s.actions.length > 0)
  assert.deepEqual(replay.save.record, save.record)
})
