import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { tileSet } from '../src/engine/sanma/wall.js'
import { balance, compose, draftDeal, remaining, tilePool, windOf } from '../src/replay/composer.js'
import { frames, readRecord } from '../src/replay/records.js'

const fixed = () => .321
const noRoll = () => assert.fail('Reopening a complete deal must not shuffle')
const sorted = a => [...a].sort()

for (const count of [3, 4]) {
  test(count + 'p editor reserves each rack, first draws and dora at their actual referee positions', () => {
    const edit = draftDeal(count)
    const dealer = count - 1
    edit.jushu = 1
    edit.zhuangfeng = count - 1
    edit.dealer = dealer
    edit.changbang = 2
    edit.lizhibang = 1
    edit.defen[1] -= 1000
    edit.indicator = 'z5'
    edit.hands[0] = ['p1','p2','p3','s2','s3','s4','p0','p5','s7','s8','s9','z1','z1']
    for (let i = 1; i < count; i++) edit.hands[i][12] = 'p' + (5 + i)
    edit.draws[0] = 's0'
    edit.draws[1] = 's1'
    edit.draws[11] = 'z4'
    edit.scenario = { title: '  練習  ', goal: 'yaku', points: 8000, yaku: '平和' }
    const record = readRecord(compose(edit, fixed))
    assert.equal(record.rules.length, 'single')
    assert.equal(record.firstDealer, dealer - 1)
    assert.equal(record.scenario.title, '練習')
    assert.equal(record.scenario.yaku, '平和')
    const { round, moves } = record.hands[0]
    assert.deepEqual(moves, [])
    assert.equal(round.wall[count === 3 ? 40 : 82], 's1')
    assert.equal(round.wall[count === 3 ? 50 : 72], 'z4')
    const expected = count === 3 ? tileSet() : new Majiang.Shan(Majiang.rule(coreRuleOptions(edit.rules)))._pai
    assert.deepEqual(sorted(round.wall), sorted(expected))
    const [deal, draw] = frames(record, 0)
    assert.deepEqual(deal.table.dora, ['z5'])
    assert.deepEqual(deal.table.players.map(p => p.score), edit.defen)
    assert.equal(deal.table.players[dealer].wind, '東')
    assert.equal(deal.table.handNumber, 2)
    assert.equal(deal.table.roundWind, count === 3 ? '西' : '北')
    assert.deepEqual(sorted(deal.racks[0].tiles), sorted(edit.hands[0]))
    for (let i = 1; i < count; i++) assert(deal.racks[i].tiles.includes(edit.hands[i][12]))
    assert.equal(draw.racks[dealer].drawn, 's0')
  })

  test(count + 'p editor copies the selected deal only and preserves hidden positions when editing', () => {
    const edit = draftDeal(count)
    edit.dealer = 1
    edit.jushu = count - 1
    edit.draws[0] = 'm9'
    const source = compose(edit, fixed)
    source.gameId = 'tsukikage'
    source.estimated = true
    source.hands[0].round.knownWall = source.hands[0].round.wall.map((_, i) => i !== (count === 3 ? 107 : 0))
    source.hands.unshift(compose(draftDeal(count), fixed).hands[0])
    source.hands[1].moves.push(count === 3 ? 0 : ['1m9_'])
    const untouched = structuredClone(source)
    const copy = draftDeal(count, source, 1)
    assert.equal(copy.dealer, 1)
    assert.equal(copy.draws[0], 'm9')
    assert.equal(windOf(copy, 0), count - 1)
    const opened = compose(copy, noRoll)
    assert.equal(opened.hands.length, 1)
    assert.deepEqual(opened.hands[0].round.wall, source.hands[1].round.wall)
    assert.deepEqual(opened.hands[0].moves, [])
    assert.equal(opened.gameId, 'base')
    assert.equal(opened.estimated, true)
    copy.draws[0] = [...remaining(copy)].find(([code, n]) => n && code !== 'm9')[0]
    const changed = readRecord(compose(copy, fixed))
    const wall = changed.hands[0].round.wall
    assert.equal(wall.filter((code, i) => code !== source.hands[1].round.wall[i]).length, 2)
    assert.equal(wall[count === 3 ? 39 : 83], copy.draws[0])
    copy.dealer = 0
    assert.deepEqual(draftDeal(count, compose(copy, fixed)).hands, copy.hands)
    assert.deepEqual(source, untouched)
  })

  test(count + 'p editor rejects duplicate red copies, five of a kind, bad scores and unpaid deposits', () => {
    const edit = draftDeal(count)
    edit.hands[0][2] = 'p0'
    edit.draws[1] = 'p0'
    assert.throws(() => compose(edit), /枚数/)
    edit.draws[1] = 'p5'
    edit.hands[1][0] = 'p5'
    edit.indicator = 'p5'
    assert.equal(remaining(edit).get('p5'), 0)
    edit.draws[10] = 'p5'
    assert.throws(() => compose(edit), /枚数/)
    edit.draws[10] = null
    edit.defen[1] -= 50
    edit.defen[2] += 50
    assert.equal(balance(edit), 0)
    assert.throws(() => compose(edit), /100点/)
    edit.defen[1] += 50
    edit.defen[2] -= 50
    edit.lizhibang = 2
    assert.equal(balance(edit), -2000)
    assert.throws(() => compose(edit), /供託/)
    edit.defen[0] += balance(edit)
    assert.doesNotThrow(() => readRecord(compose(edit, fixed)))
    edit.zhuangfeng = count
    assert.throws(() => compose(edit), /局/)
  })
}

test('sanma excludes the middle characters, while yonma preserves a different starting score and no reds', () => {
  const three = draftDeal(3)
  three.indicator = 'm2'
  assert.throws(() => compose(three), /使えない/)
  const four = draftDeal(4)
  four.rules.points = '30/30'
  four.rules.redFives = false
  four.defen.fill(30000)
  four.scenario.goal = 'points'
  four.scenario.points = 8300
  const source = compose(four, fixed)
  source.rules.length = 'south'
  source.gameId = 'other'
  const edit = draftDeal(4, readRecord(source))
  assert.equal(balance(edit), 0)
  assert.equal(edit.rules.length, 'single')
  assert.equal(edit.scenario.points, 8300)
  assert.deepEqual(sorted(tilePool(edit.rules)), sorted(new Majiang.Shan(Majiang.rule(coreRuleOptions(edit.rules)))._pai))
  assert(!remaining(edit).has('m0'))
  assert.deepEqual(compose(edit, noRoll).hands, source.hands)
  edit.scenario.points = 8050
  assert.throws(() => compose(edit), /目標/)
})
