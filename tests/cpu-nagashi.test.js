import test from 'node:test'
import assert from 'node:assert/strict'
import Majiang from '../src/engine/core.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { MatchPlayer } from '../src/engine/cpu/player.js'
import { Position } from '../src/engine/cpu/position.js'
import { cpuPlayersFor } from '../src/games/players.js'

function eachLevel(name, check) {
  for (const level of ['easy','normal','strong']) test(`${level} – ${name}`, () => check(level))
}

// South can keep tenpai on 2/5s, or use White, White, 1m for
// three consecutive discards. Replay public turns up to that choice.
function deal(level, { rounds = 15, called = false, middle = false, enabled = true,
  scores, riichi = false } = {}) {
  const cpu = new MatchPlayer(cpuPlayersFor('base')[0], level)
  const rule = Majiang.rule(coreRuleOptions({ length:'south', redFives:false,
    ...(scores ? {} : { points:'25/25', uma:'none' }) }))
  rule['流し満貫あり'] = enabled
  cpu.kaiju({ id:0, rule, qijia:0 })
  cpu.qipai({ zhuangfeng:scores ? 1 : 0, jushu:3, defen:scores ?? [25000,25000,25000,25000],
    changbang:0, lizhibang:0, baopai:'z2', shoupai:['','m123456p234s34z55','',''] })
  const rivers = [
    'p1 z7 z3 s9 m4 p7 s8 m8 m6 p3 s6 m3 p2 s3 m7',
    'm9 p9 s9 z7 z6 s1 p1 z2 z3 z4 z1 m9 s9 z3 z4',
    'm1 z1 z5 z2 p9 s2 p3 p7 m6 s4 p6 s5 m7 p8 s8',
    's1 z6 p1 m8 p2 m4 s7 p6 s3 p4 m2 s8 p8 s2 m5',
  ].map(line => line.split(' '))
  if (middle) rivers[1][0] = 'm4'
  for (let i = 0; i < rounds; i++) for (let l = 0; l < 4; l++) {
    const tile = rivers[l][i]
    if (called && i === 14 && l === 2) cpu.fulou({ l, m:'z444-' })
    else cpu.zimo({ l, p:l === 1 ? tile : '' })
    cpu.dapai({ l, p:l === 1 ? tile+'_' : tile })
  }
  cpu.zimo({ l:0, p:'' })
  cpu.dapai({ l:0, p:riichi ? 's7*' : 's7' })
  return cpu
}

function draw(cpu, tile = 's7') {
  let move
  cpu.action({ zimo:{ l:1, p:tile } }, reply => { move = reply.dapai })
  assert(cpu.get_dapai(cpu.shoupai).includes(move.replace('*','')))
  return move
}

eachLevel('the last three discards can secure nagashi without locking into riichi', level => {
  const cpu = deal(level)
  assert.deepEqual(cpu.hulepai, ['s2','s5'])
  for (const [remaining, others, tile, expected] of [
    [8, [], 's7', 'z5'],
    [4, ['s6','p5','m5'], 's5', 'z5'],
    [0, ['p8','m8','p7'], 'p2', 'm1'],
  ]) {
    for (const [i,p] of others.entries()) {
      const l = (2+i)%4
      cpu.action({ zimo:{ l, p:'' } }, () => {})
      cpu.action({ dapai:{ l, p } }, reply => assert.equal(reply, undefined))
    }
    assert.equal(draw(cpu,tile),expected)
    assert.equal(cpu.shan.paishu,remaining)
    assert(Object.values(new Position(cpu).pool).flat().every(n => n >= 0))
    cpu.action({ dapai:{ l:1, p:expected } }, () => {})
  }
})

eachLevel('nagashi needs an eligible river and enough reserve to cover the remaining draws', level => {
  for (const options of [{ called:true }, { middle:true }, { enabled:false }, { rounds:14 }]) {
    const cpu = deal(level, options)
    const context = JSON.stringify(options)
    // All keep tenpai. Beginner and Standard may declare riichi here.
    assert.match(draw(cpu), level === 'strong' ? /^s7_$/ : /^s7_\*?$/, context)
    assert.equal(new Position(cpu).nagashiGain, undefined, context)
  }
})

eachLevel('South 4 compares nagashi with a live riichi and the risk of the remaining pushes', level => {
  assert.equal(draw(deal(level, { scores:[20000,15000,41000,24000] })),'z5')
  assert.equal(draw(deal(level, { scores:[41000,39000,12500,7500] })),'s7_*')
  const scores = [32000,39000,20000,9000]
  assert.equal(draw(deal(level, { scores })),'z5')
  const danger = deal(level, { scores, riichi:true })
  assert.equal(draw(danger),'s7_*')
  const pos = new Position(danger)
  assert.equal(pos.risk('s7'),0)
  assert(pos.risk('m1') > pos.risk('z5'))
})
