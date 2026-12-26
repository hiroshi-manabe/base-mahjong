// node tests/cpu-browser.mjs
// A checkpoint replays earlier CPU actions. Even an occasional different
// tie-break can invalidate a player's saved decision later in the hand.
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'
import { createServer } from 'vite'

async function simulate(src) {
  const { MatchPlayer } = await import(src + 'engine/cpu/player.js')
  const { TableGame } = await import(src + 'engine/match.js')
  const { cpuPlayersFor } = await import(src + 'games/players.js')
  const { default: M } = await import(src + 'engine/core.js')
  const { coreRuleOptions } = await import(src + 'engine/rules.js')
  const { PRESETS } = await import(src + 'engine/scoring.js')
  // Random matches rarely include these opening decisions. Run them
  // through the same action interface in Node and each browser engine.
  const openings = []
  for (const game of ['base','tsukikage']) for (const level of ['easy','normal','strong']) {
    for (const [hand, p, first] of [
      ['m223344p23477s4z3','z5', []],
      ['m34p55z555666777','z4', ['z4','z4','z4']],
      ['m1479p149s149z123','p6', ['p2','s4','m8']],
      ['m149p149s19z12346','z7', ['z5','z5','z5']],
    ]) {
      const cpu = new MatchPlayer(cpuPlayersFor(game)[0], level)
      const seat = first.length
      const rule = M.rule(coreRuleOptions({ length:'south' }))
      cpu.kaiju({ id:seat ? 2 : 0, rule, qijia:0 })
      const shoupai = ['','','','']
      shoupai[seat] = hand
      cpu.qipai({ zhuangfeng:seat ? 1 : 0, jushu:seat, changbang:0, lizhibang:0, shoupai,
        defen:seat ? [51000,26000,19000,4000] : [25000,25000,25000,25000],
        baopai:seat ? (first[0] === 'z5' ? 'z5' : 'p3') : 'p1' })
      for (const [l,tile] of first.entries()) {
        cpu.zimo({ l, p:'' })
        cpu.dapai({ l, p:tile+'_' })
      }
      cpu.action({ zimo:{l:seat,p} }, move => openings.push(move))
    }
  }
  const games = [], times = []
  for (let i = 0; i < 9; i++) {
    const [, points, uma] = PRESETS[i % PRESETS.length]
    const roster = cpuPlayersFor(i % 2 ? 'base' : 'tsukikage')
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
    openings,
    records: JSON.stringify(games),
    hands: games.reduce((n, g) => n + g.log.length, 0),
    draws: times.length,
    ms: [0.5, 0.95, 0.99, 1].map(q => +times[Math.floor(q * (times.length - 1))].toFixed(2)),
  }
}

const reference = await simulate(new URL('../src/', import.meta.url).href)
assert.equal(reference.openings.length, 24)
for (let i = 0; i < reference.openings.length; i += 4) {
  const [dealer, dragons, nine, blocked] = reference.openings.slice(i,i+4)
  assert.equal(dealer.dapai,'z5_')
  assert.match(dragons.dapai,/^m[34]$/)
  assert.match(nine.dapai,/^[mps][2-8]/)
  assert(blocked.daopai)
}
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
      assert.deepEqual(result.openings, reference.openings, api.name() + ' rare opening decisions')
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
