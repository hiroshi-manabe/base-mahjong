import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { TableGame, createLocalMatch } from '../src/engine/match.js'
import { coreRuleOptions } from '../src/engine/rules.js'

function table(settings, finalHand = false) {
  const players = Array.from({ length: 4 }, () => ({ action() {} }))
  const game = new TableGame(players, () => {}, Majiang.rule(coreRuleOptions(settings)))
  game.onDeal = () => {}
  game._sync = true // Run settlement and the next deal synchronously, without autoplay.
  game.kaiju(0)
  if (finalHand) {
    game.model.zhuangfeng = settings.length === 'south' ? 1 : 0
    game.model.jushu = 3
  }
  game.qipai()
  return game
}

function nextHand(game) {
  if (game._status === 'jieju') return 'end'
  const { zhuangfeng, jushu, changbang } = game.model
  return `${'東南西北'[zhuangfeng]}${jushu + 1}局${changbang}本場`
}

function exhaust(game, tenpaiSeats = []) {
  const { shan, he, shoupai } = game.model
  shan._pai.length = 14
  he.forEach((river, seat) => {
    river.dapai(['s2', 's3', 's4', 's6'][seat]) // exclude nagashi mangan
    shoupai[seat] = Majiang.Shoupai.fromString(tenpaiSeats.includes(seat)
      ? 'm123456p789s345z5' : 'm6789p36s1589z123')
  })
  game.pingju('')
  game.reply_pingju()
  return nextHand(game)
}

test('a dealer in tenpai receives the same payments and honba under both defaults', () => {
  for (const [length, next] of [['east', '東2局1本場'], ['south', '東1局1本場']]) {
    const game = table({ length })
    assert.equal(exhaust(game, [0]), next)
    assert.deepEqual(game.model.defen, [28000, 24000, 24000, 24000])
  }
})

test('dealer wins and abortive draws still repeat in a win-only East game', () => {
  const game = table({ length: 'east' })
  game.pingju('九種九牌')
  game.reply_pingju()
  assert.equal(nextHand(game), '東1局1本場')
  game._diyizimo = false
  game.model.lunban = 0
  game.model.shoupai[0] = Majiang.Shoupai.fromString('m123456p789s345z5').zimo('z5')
  game.hule()
  game.reply_hule()
  assert.equal(nextHand(game), '東1局2本場')
})

test('one-hand practice always ends, including a tenpai dealer or an abortive draw', () => {
  const rules = { length: 'single', tenpaiRenchan: true, extension: true }
  assert.equal(exhaust(table(rules), [0]), 'end')
  const game = table(rules)
  game.pingju('九種九牌')
  game.reply_pingju()
  assert.equal(nextHand(game), 'end')
})

for (const [length, last, extra] of [['east', '東4局', '南'], ['south', '南4局', '西']]) {
  test(`${length} – dealer repeats and extensions can be selected independently`, () => {
    assert.equal(exhaust(table({ length }, true)), length === 'east' ? 'end' : '西1局1本場')
    for (const tenpaiRenchan of [true, false]) {
      for (const extension of [true, false]) {
        const rules = { length, tenpaiRenchan, extension }
        const rotated = extension ? extra + '1局1本場' : 'end'
        assert.equal(exhaust(table(rules, true)), rotated)
        const game = table(rules, true)
        game.model.defen = [24000, 23000, 26100, 26900]
        assert.equal(exhaust(game, [0]), tenpaiRenchan ? last + '1本場' : rotated)
        assert.equal(game.model.defen[3], 29900)
      }
    }
  })

  test(`${length} – 30,000 is inclusive after settlement for extension and dealer stop`, () => {
    const rules = { length, tenpaiRenchan: true, extension: true }
    for (const score of [29900, 30000]) {
      const rotate = table(rules, true)
      // Player 0 is a non-dealer in seat 1, collecting 3,000 at the draw.
      rotate.model.defen = [score - 3000, 24000, 22000, 57000 - score]
      assert.equal(exhaust(rotate, [1]), score === 30000 ? 'end' : extra + '1局1本場')
      assert.equal(rotate.model.defen[0], score)

      // Player 3 deals the scheduled final hand and collects 3,000 in noten payments.
      for (const agariYame of [true, false]) {
        const game = table({ ...rules, agariYame }, true)
        game.model.defen = [24000, 23000, 56000 - score, score - 3000]
        const stop = agariYame && score === 30000
        assert.equal(exhaust(game, [0]), stop ? 'end' : last + '1本場')
        assert.equal(game.model.defen[3], score)
      }
    }
  })

  test(`${length} – sudden death applies even if the dealer is tenpai, with one extra wind at most`, () => {
    const rules = { length, tenpaiRenchan: true, extension: true }
    const game = table(rules, true)
    game.model.defen = [24000, 28500, 23000, 24500]
    assert.equal(exhaust(game), extra + '1局1本場')
    assert.equal(exhaust(game, [0, 1]), 'end')
    assert.equal(game.model.defen[1], 30000)

    const capped = table(rules, true)
    for (let n = 1; n <= 4; n++) assert.equal(exhaust(capped), `${extra}${n}局${n}本場`)
    assert.equal(exhaust(capped, [0]), extra + '4局5本場')
    assert.equal(exhaust(capped), 'end')
  })
}

test('an old East checkpoint retains its original tenpai repeats and South extension', t => {
  const { storage } = JSON.parse(readFileSync(new URL('./fixtures/v1-hand.json', import.meta.url), 'utf8'))
  const resume = storage.checkpoint
  resume.rules.length = 'east'
  resume.round.maxHand = 3
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let saved
  const match = createLocalMatch({ resume, speedMs: 0 }, () => {}, data => { saved = data })
  t.after(() => match.dispose())
  match.start()
  t.mock.timers.tick(0)
  assert.deepEqual(saved.round, resume.round)
  assert.deepEqual(saved.decisions, resume.decisions)
  assert.equal(saved.rules.tenpaiRenchan, true)
  assert.equal(saved.rules.extension, true)
})
