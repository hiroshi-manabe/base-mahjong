// node tests/cpu-browser.mjs
// A checkpoint replays earlier CPU actions. Even an occasional different
// tie-break can invalidate a player's saved decision later in the hand.
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'
import { createServer } from 'vite'

async function simulate(src) {
  const { MatchPlayer } = await import(src + 'engine/cpu/player.js')
  const { TableGame } = await import(src + 'engine/match.js')
  const { playersFor } = await import(src + 'games/players.js')
  const { default: M } = await import(src + 'engine/core.js')
  const { coreRuleOptions } = await import(src + 'engine/rules.js')
  const { PRESETS } = await import(src + 'engine/scoring.js')
  const games = [], times = []
  for (let i = 0; i < 9; i++) {
    const [, points, uma] = PRESETS[i % PRESETS.length]
    const roster = playersFor(i % 2 ? 'base' : 'tsukikage')
    const options = {
      length: i === 7 ? 'east' : i === 8 ? 'south' : 'single', points, uma,
      redFives: i % 3 !== 0, openTanyao: i % 4 !== 0, ippatsu: i % 3 !== 0,
      uraDora: i % 4 === 0, bustEnd: i % 4 !== 3, kiriage: !!(i % 2),
      extension: i === 7, target: 35000,
    }
    const players = [0, 1, 2, 3].map(j => {
      const p = new MatchPlayer(roster[(i * 2 + j * 7) % roster.length], 'strong')
      const action = p.action
      p.action = function(msg, callback) {
        const draw = msg.zimo ?? msg.gangzimo
        const start = performance.now()
        action.call(this, msg, callback)
        if (draw && draw.l === this._menfeng) times.push(performance.now() - start)
      }
      return p
    })
    const game = new TableGame(players, () => {}, M.rule(coreRuleOptions(options)))
    game.kaiju = () => TableGame.prototype.kaiju.call(game, i % 4)
    let seed = 13300212 + i
    game.onDeal = wall => {
      const a = wall._pai.sort()
      for (let k = a.length - 1; k > 0; k--) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        const j = seed % (k+1)
        ;[a[k], a[j]] = [a[j], a[k]]
      }
      wall._baopai = [a[4]]
      if (wall._fubaopai) wall._fubaopai = [a[9]]
    }
    game.do_sync()
    const { log, rank, point, defen } = game._paipu
    games.push({ log, rank, point, defen })
  }
  times.sort((a,b) => a-b)
  return {
    records: JSON.stringify(games),
    hands: games.reduce((n, g) => n + g.log.length, 0),
    draws: times.length,
    ms: [0.5, 0.95, 0.99, 1].map(q => +times[Math.floor(q * (times.length - 1))].toFixed(2)),
  }
}

const reference = await simulate(new URL('../src/', import.meta.url).href)
const records = JSON.parse(reference.records)
assert.equal(records.length, 9)
assert(reference.draws && reference.hands >= 9)
const server = await createServer({ logLevel:'error', server:{ host:'127.0.0.1', port:0, watch:null, hmr:false } })
await server.listen()
try {
  for (const name of (process.env.BROWSERS || 'chromium,webkit,firefox').split(',')) {
    const api = ({ chromium, firefox, webkit })[name.trim()]
    const browser = await api.launch()
    try {
      const page = await browser.newPage()
      const errors = []
      page.on('pageerror', err => errors.push(err.message))
      await page.goto(server.resolvedUrls.local[0])
      await page.locator('#foyer button').first().waitFor()
      const result = await page.evaluate(simulate, '/src/')
      assert.deepEqual(errors, [])
      assert.equal(result.draws, reference.draws)
      const actual = JSON.parse(result.records)
      assert.equal(actual.length, records.length)
      records.forEach((game, i) => assert.deepEqual(actual[i], game, api.name() + ' match ' + i))
      console.log(api.name(), actual.length, 'games', result.hands, 'hands', result.draws, 'draws, ms', result.ms)
    }
    finally { await browser.close() }
  }
}
finally { await server.close() }
