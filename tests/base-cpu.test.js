import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { StylePlayer } from '../src/engine/personality.js'
import { createLocalMatch } from '../src/engine/match.js'
import { cpuPlayersFor } from '../src/games/players.js';
const roster = cpuPlayersFor('base')
import { checkpoint } from './fixtures/pacing.mjs'

function cpu(id, hand, indicator = 's5') {
  const ai = new StylePlayer(roster[id - 1])
  ai.kaiju({ id: 0, rule: Majiang.rule(), qijia: 0 })
  ai.qipai({ zhuangfeng: 0, jushu: 0, defen: Array(4).fill(25000),
    changbang: 0, lizhibang: 0, baopai: indicator, shoupai: [hand, '', '', ''] })
  return ai
}

function draw(ai, p) {
  ai.zimo({ l: 0, p })
  const move = ai.select_dapai()
  const discard = move.replace('*', '')
  assert(ai.get_dapai(ai.shoupai).includes(discard))
  if (move.endsWith('*')) assert(ai.allow_lizhi(ai.shoupai, discard))
  return move
}

test('all 18 profiles have distinct ratings and obey the 1,000-point riichi limit', () => {
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 18 }, (_, i) => String(i + 1).padStart(2, '0')))
  assert.equal(new Set(roster.map(p => p.stats.join())).size, roster.length)
  for (const { id, stats } of roster) {
    assert.equal(stats.length, 5)
    assert(stats.every(n => Number.isInteger(n) && n >= 1 && n <= 5))
    const ai = cpu(+id, 'm123456789p34s22')
    ai.model.defen[0] = 900
    assert.equal(draw(ai, 'z1'), 'z1_')
  }
})

test('same hand and tile, different decisions on declaring and folding', () => {
  const hand = 'm123456789p34s22'
  assert.equal(draw(cpu(3, hand), 'p6'), 'p6_*')
  assert.equal(draw(cpu(6, hand), 'p6'), 'p6_')
  assert.equal(draw(cpu(6, 'm123456p24s678z22'), 's1'), 's1_*', 'riichi grants a yaku')
  assert.equal(draw(cpu(12, hand), 'p6'), 'p6_*')
  assert.equal(draw(cpu(12, 'm123456789p24s22'), 'z5'), 'z5_')
  const defend = cpu(4, hand), push = cpu(7, hand)
  for (const ai of [defend, push]) ai.dapai({ l: 3, p: 'm4*' })
  assert.equal(draw(defend, 'p6'), 'm4')
  assert.equal(draw(push, 'p6'), 'p6_*')
})

test('keeping pairs changes the choice between a pair wait and a closed wait', () => {
  const hand = 'm123456p24s456z22'
  assert.equal(draw(cpu(1, hand, 'p5'), 'p2'), 'p2_*')
  assert.equal(draw(cpu(15, hand, 'p5'), 'p2'), 'p4*')
})

test('profiles cannot ron while furiten or exchange a called tile', () => {
  for (const { id } of roster) {
    const ai = cpu(+id, 'm123456789p34s22')
    ai.zimo({ l: 0, p: 'p2' })
    ai.dapai({ l: 0, p: 'p2_' })
    const other = { l: 1, p: 'p5' }
    ai.dapai(other)
    assert.equal(ai.select_hule(other), false)

    const open = cpu(+id, 'm23456p234s345z11')
    open.dapai({ l: 3, p: 'm1' })
    open.fulou({ l: 0, m: 'm1-23' })
    assert.notEqual(open.select_dapai().slice(0, 2), 'm4')
  }
})

test('high value keeps the white dragon triplet, speed takes the three-sided wait', () => {
  const hand = 'm123s789p4567z555'
  assert.equal(draw(cpu(5, hand, 'p4'), 'p8'), 'p4*')
  assert.equal(draw(cpu(10, hand, 'p4'), 'p8'), 'z5*')
})

test('calls depend on profile, still using legal pon and subsequent discard lists', () => {
  for (const id of [2, 3, 8, 16]) {
    const ai = cpu(id, 'm23467p123s45z255')
    const discard = { l: 1, p: 'z5' }
    ai.dapai(discard)
    const meld = ai.select_fulou(discard)
    if (id === 3 || id === 16) {
      assert.equal(meld, undefined)
      continue
    }
    assert.equal(meld, 'z555+')
    assert(ai.get_peng_mianzi(ai.shoupai, 'z5+').includes(meld))
    ai.fulou({ l: 0, m: meld })
    assert(ai.get_dapai(ai.shoupai).includes(ai.select_dapai()))
  }
})

test('a selected lineup survives a human decision, CPU moves and checkpoint replay', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  function open(options) {
    let state, save
    const match = createLocalMatch({ speedMs: 0, firstDealer: 0, ...options },
      s => { state = s }, c => { save = c })
    t.after(() => match.dispose())
    match.start()
    t.mock.timers.tick(0)
    return { match, get state() { return state }, get save() { return save } }
  }
  const lineup = ['16', '08', '10', '04']
  const fresh = open({ lineup })
  assert.equal(fresh.state.legacyCPU, false)
  assert.deepEqual(fresh.save.lineup, lineup)
  assert.deepEqual(fresh.state.players.map(p => p.characterId), lineup)
  assert.deepEqual(fresh.state.players.map(p => p.name), ['あなた', '08', '10', '04'])
  fresh.match.dispose()
  const resume = checkpoint(['m123456789p34s22', 'm123p4678s34679z2', 'm24568p2679s468z3',
    'm13479p467s1358z4'], ['z1', 'z5', 'z6', 'z7', 's9'])
  const game = open({ resume: { ...resume, lineup } })
  assert.equal(game.state.legacyCPU, true)
  assert.equal(game.save.version, 1)
  const discard = game.state.actions.find(a => a.type === 'discard' && a.drawn)
  assert(game.match.act(discard.id))
  t.mock.timers.tick(0)
  assert(game.state.players[1].discards.length)
  assert(game.state.actions.length)
  const restored = open({ resume: game.save, lineup: ['01', '02', '03', '04'] })
  assert.deepEqual(restored.state, game.state)
  const legacy = open({ resume, lineup })
  assert.deepEqual(legacy.state.players.map(p => p.name), resume.names)
  assert(!('lineup' in legacy.save))
  const invalid = open({ resume: { ...resume, lineup: ['01', '02', '03', '03'] }, lineup })
  assert.deepEqual(invalid.save.lineup, lineup)
})
