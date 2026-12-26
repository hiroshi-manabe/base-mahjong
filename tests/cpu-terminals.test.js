import test from 'node:test'
import assert from 'node:assert/strict'
import Majiang from '../src/engine/core.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { MatchPlayer } from '../src/engine/cpu/player.js'
import { Position } from '../src/engine/cpu/position.js'
import { kokushiPlan } from '../src/engine/cpu/terminals.js'
import { cpuPlayersFor } from '../src/games/players.js'

function reply(cpu, event) {
  let result
  cpu.action(event, action => { result = action })
  return result
}

// North's first draw. Only the other players' public discards are known.
function firstDraw(level, {
  hand = 'm1479p149s149z123', draw = 'p6', scores = [51000,26000,19000,4000],
  wind = 1, sticks = 0, honba = 0, discards = ['p2','s4','m8'], indicator = 'p3',
  rules = {}, enabled = true,
} = {}) {
  const cpu = new MatchPlayer(cpuPlayersFor('base')[0], level)
  const rule = Majiang.rule({ ...coreRuleOptions({ length: 'south', ...rules }), '途中流局あり': enabled })
  cpu.kaiju({ id: 2, rule, qijia: 0 })
  cpu.qipai({ zhuangfeng: wind, jushu: 3, defen: scores, changbang: honba,
    lizhibang: sticks, baopai: indicator, shoupai: ['','','',hand] })
  for (const [l,p] of discards.entries()) {
    cpu.zimo({ l, p: '' })
    cpu.dapai({ l, p })
  }
  const move = reply(cpu, { zimo: { l: 3, p: draw } })
  assert.equal(cpu.allow_pingju(cpu.shoupai), enabled)
  if (move.dapai) assert(cpu.get_dapai(cpu.shoupai).includes(move.dapai.replace('*','')))
  return { cpu, ...move }
}

function eachLevel(name, check) {
  for (const level of ['easy','normal','strong']) {
    test(`${level} — ${name}`, () => check(options => firstDraw(level, options)))
  }
}

eachLevel('nine types without a pair can justify a last-place comeback, not every large gap to first', opening => {
  const { cpu, dapai } = opening()
  assert.match(dapai, /^[mps][2-8]/)
  assert.equal(Majiang.Util.xiangting_guoshi(cpu.shoupai.clone().dapai(dapai)), 4)
  assert(opening({ scores: [51000,26000,12000,11000] }).daopai)
  assert(opening({ scores: [23000,26000,19000,32000] }).daopai)
  assert(opening({ wind: 0 }).daopai)
  assert(opening({ rules: { points: '25/25', uma: 'none' } }).daopai)
  assert(opening({ wind: 0, enabled: false }).dapai)
})

eachLevel('North loses the tie for third after a mangan tsumo unless honba or deposits put it ahead', opening => {
  const scores = [46000,26000,19000,9000]
  assert(opening({ scores }).dapai)
  assert(opening({ scores, honba: 1 }).daopai)
  assert(opening({ scores: [45000,26000,19000,9000], sticks: 1 }).daopai)
})

eachLevel('missing White is a bottleneck for nine types and an exhausted route for twelve', opening => {
  const discards = ['z5','z5','z5']
  assert(opening({ discards }).daopai)
  const twelve = { hand: 'm149p149s19z12346', draw: 'z7', discards }
  const live = opening(twelve)
  assert(live.dapai)
  reply(live.cpu, { dapai: { l: 3, p: live.dapai } })
  assert(kokushiPlan(new Position(live.cpu), live.cpu.shoupai))
  reply(live.cpu, { zimo: { l: 0, p: '' } })
  reply(live.cpu, { dapai: { l: 0, p: 'z5' } })
  assert.equal(kokushiPlan(new Position(live.cpu), live.cpu.shoupai), null)
  const blocked = opening({ ...twelve, indicator: 'z5' })
  assert(blocked.daopai)
  assert.equal(Majiang.Util.xiangting_guoshi(blocked.cpu.shoupai), 1)
  assert.equal(kokushiPlan(new Position(blocked.cpu), blocked.cpu.shoupai), null)
  // The missing White need not be used by an ordinary hand or seven pairs.
  assert(opening({ hand: 'm1239p1239s19z123', draw: 's2', discards, indicator: 'z5' }).dapai)
  assert(opening({ hand: 'm119p119s119z1123', draw: 'm4', discards, indicator: 'z5' }).dapai)
})

eachLevel('a live kokushi keeps its types and pair through discard and call decisions', opening => {
  const twoAway = opening({ hand: 'm569p19s1z1234677', draw: 'm4' })
  assert.match(twoAway.dapai, /^m[456]/)
  const { cpu, dapai } = opening({ hand: 'm129p1389z345677', draw: 'm4' })
  assert.match(dapai, /^[mps][2-8]/)
  reply(cpu, { dapai: { l: 3, p: dapai } })
  reply(cpu, { zimo: { l: 0, p: '' } })
  assert.deepEqual(cpu.get_peng_mianzi(cpu.shoupai, 'z7+'), ['z777+'])
  assert.equal(reply(cpu, { dapai: { l: 0, p: 'z7' } }), undefined)
  assert.equal(kokushiPlan(new Position(cpu, true), cpu.shoupai).distance, 3)
})

eachLevel('a legal concealed kan would break a one-shanten kokushi', opening => {
  const { cpu, dapai } = opening({ hand: 'm1119p19s19z12345', draw: 'm1' })
  assert.deepEqual(cpu.get_gang_mianzi(cpu.shoupai), ['m1111'])
  assert.match(dapai, /^m1/)
  assert.equal(Majiang.Util.xiangting_guoshi(cpu.shoupai.clone().dapai(dapai)), 1)
})

eachLevel('a red dora can be discarded for the thirteen-sided wait and a completed hand always wins', opening => {
  const wait = opening({ hand: 'm109p19s19z123456', draw: 'z7', indicator: 'm4' })
  assert.equal(wait.dapai, 'm0') // already yakuman on every live wait
  assert.equal(Majiang.Util.tingpai(wait.cpu.shoupai.clone().dapai('m0')).length, 13)
  assert(opening({ hand: 'm19p19s19z1234567', draw: 'm1' }).hule)
})
