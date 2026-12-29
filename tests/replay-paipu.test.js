import assert from 'node:assert/strict'
import test from 'node:test'
import { checkpoint } from './fixtures/pacing.mjs'
import { composeMove, exportReplay, frames, importReplay, readRecord } from '../src/replay/records.js'

function record(hands, draws, moves, dealer = 0) {
  const { firstDealer, round, names, rules } = checkpoint(hands, draws, dealer)
  return readRecord({ format: 'base-mahjong', version: 1, gameId: 'base', rules, firstDealer,
    names, lineup: ['00', '01', '02', '03'], hands: [{ round, moves }] })
}

function openKan() {
  return record(['m678p789s789z6665', 'm12345699p345s22', 'm234p678s35668z11', 'm234p222s3466z455'],
    ['p2'], [['0p2_'], ['3p2222+'], [], ['3z5'], ['0ron']])
}

const external = data => JSON.parse(exportReplay(data, { anonymous: false, paipu: true }))

test('native JSON preserves the exact wall, standard paipu keeps observations and marks the rest as estimated', () => {
  const original = openKan()
  assert.deepEqual(importReplay(exportReplay(original, { anonymous: false })), original)
  const anonymous = importReplay(exportReplay(original))
  assert.deepEqual(anonymous.names, ['席1', '席2', '席3', '席4'])
  assert(!('lineup' in anonymous))
  assert.deepEqual(JSON.parse(exportReplay(original, { paipu: true })).player, anonymous.names)
  assert.deepEqual(original.names, ['A', 'B', 'C', 'D'])

  const paipu = external(original)
  assert.deepEqual(paipu.log[0].map(e => Object.keys(e)[0]),
    ['qipai', 'zimo', 'dapai', 'fulou', 'gangzimo', 'dapai', 'kaigang', 'hule'])
  assert(!/"(?:wall|lineup|cpu|moves)"/.test(JSON.stringify(paipu)))
  const imported = importReplay(JSON.stringify([paipu]), [4])
  assert.equal(imported.estimated, true)
  assert.deepEqual(imported.hands[0].moves, original.hands[0].moves)
  assert.deepEqual(external(imported), paipu)
  const steps = frames(imported, 0)
  assert.deepEqual(steps.map(f => f.table.event.type), ['deal', 'draw', 'discard', 'kan', 'draw', 'dora', 'discard', 'ron'])
  assert.deepEqual(steps[5].racks, steps[4].racks)
  assert.equal(steps[5].table.players[3].discards.length, 0)
  assert.equal(steps[5].table.dora[1], paipu.log[0][6].kaigang.baopai)
  assert.equal(steps[6].table.players[3].discards.length, 1)
  // A client can write the dora event in observed order before the discard.
  const log = paipu.log[0]
  ;[log[5], log[6]] = [log[6], log[5]]
  assert.deepEqual(importReplay(JSON.stringify(paipu)).hands, imported.hands)
})

test('a concealed kan keeps the immediate indicator and the observed winning replacement tile', () => {
  const original = record(['m111p123s123z5551', 'm234567p123s123z1', 'm678p234567s789z1', 'm248p4678s34679z4'],
    ['m1'], [])
  const { wall } = original.hands[0].round
  const i = wall.indexOf('z1')
  ;[wall[0], wall[i]] = [wall[i], wall[0]]
  original.hands[0].moves = [['0m1111'], [], ['0tsumo']]
  const paipu = external(original)
  const imported = importReplay(JSON.stringify(paipu))
  assert.deepEqual(external(imported), paipu)
  const steps = frames(imported, 0)
  assert.deepEqual(steps.map(f => f.table.event.type), ['deal', 'draw', 'kan', 'dora', 'draw', 'tsumo'])
  assert.equal(steps[3].table.drawn, null)
  assert.equal(steps[4].table.drawn, 'z1')
  assert.equal(steps[4].author.offset, 2)
})

test('seat-relative scores, a declaration, its ura and a rotated winner survive external exchange', () => {
  const original = record(['m123456789p34s22', 'm123p4678s34679z2', 'm24568p2679s468z3', 'm13479p467s1358z4'],
    ['z1', 'z5', 'z6', 'z7', 'p2'], [], 2)
  Object.assign(original.hands[0].round, {
    zhuangfeng: 1, jushu: 3, changbang: 2, lizhibang: 1, defen: [20000, 27000, 22000, 30000],
  })
  original.hands[0].moves = [['1z1_*'], [], ['2z5_'], [], ['3z6_'], [], ['0z7_'], [], ['1tsumo']]
  const paipu = external(original)
  assert.deepEqual(paipu.log[0][0].qipai.defen, [27000, 22000, 30000, 20000])
  assert.deepEqual(paipu.log[0].at(-1).hule.fubaopai, [original.hands[0].round.wall[9]])
  const imported = importReplay(JSON.stringify(paipu))
  assert.equal(imported.firstDealer, 2)
  assert.deepEqual(imported.hands[0].round.defen, original.hands[0].round.defen)
  assert.equal(frames(imported, 0).at(-1).table.result.winner, 1)
  assert.deepEqual(external(imported), paipu)
})

test('an earlier all-pass response replaces the continuation and exposes a legal unfinished decision', () => {
  const original = openKan()
  const discard = frames(original, 0)[2]
  const next = composeMove(original, 0, discard, discard.author.actors.map(actor =>
    actor.actions.findIndex(a => a.type === 'pass')))
  assert.deepEqual(next.hands[0].moves, [['0p2_'], []])
  assert.deepEqual(frames(importReplay(exportReplay(next)), 0).at(-1).choices, [false, true, false, false])
  assert.throws(() => external(next), /Incomplete/)
  assert.equal(original.hands[0].moves.length, 5)
})

test('the adapter refuses inconsistent events, unavailable seats and impossible inventories', () => {
  const paipu = external(openKan())
  assert.throws(() => importReplay(JSON.stringify(paipu), [3]))
  assert.throws(() => importReplay(JSON.stringify([paipu, paipu])))
  for (const corrupt of [
    log => { log[0].qipai.shoupai[0] = 'm1111111111111' },
    log => { log[0].qipai.defen[0]++ },
    log => { log[1].zimo.l = 3 },
    log => { log[2].dapai.p = 'z6_' },
    log => { log[3].fulou.l = 0 },
    log => { log[7].hule.baojia = 1 },
    log => { log.splice(6, 1) },
    log => { log.pop() },
  ]) {
    const data = structuredClone(paipu)
    corrupt(data.log[0])
    assert.throws(() => importReplay(JSON.stringify(data)))
  }
})
