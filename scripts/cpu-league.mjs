// Paired games with the same four characters and walls, swapping policies
// across seats. Only the referee here receives the seed or builds a wall.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { appendFileSync, closeSync, openSync } from 'node:fs'
import assert from 'node:assert/strict'
import Majiang from '../src/engine/core.js'
import Stock from '@kobalab/majiang-ai'
import { StylePlayer } from '../src/engine/personality.js'
import { MatchPlayer } from '../src/engine/cpu/player.js'
import { TableGame } from '../src/engine/match.js'
import { coreRuleOptions, rulesForMatch } from '../src/engine/rules.js'
import { LEVELS, PRESETS } from '../src/engine/scoring.js'
import { cpuPlayersFor } from '../src/games/players.js'
import { S42Seat } from './cpu-lab/s42.mjs'
import { startDriver } from './cpu-lab/driver.mjs'

function shuffle(wall, seed) {
  const a = wall._pai.sort()
  let state = seed | 0
  for (let i = a.length - 1; i > 0; i--) {
    state = (state + 0x9e3779b9) | 0
    let bits = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
    bits = Math.imul(bits ^ (bits >>> 15), 0x735a2d97)
    const j = ((bits ^ (bits >>> 15)) >>> 0) % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  wall._baopai = [a[4]]
  if (wall._fubaopai) wall._fubaopai = [a[9]]
}

const fields = () => ({ seats: 0, score: 0, rank: 0, first: 0, last: 0, hands: 0,
  wins: 0, dealtIn: 0, value: 0, riichi: 0, open: 0 })
function combine(t, r) {
  for (const k of Object.keys(t)) t[k] += r[k]
}

// The normal referee can replace a malformed discard with tsumogiri
// or ignore an invalid call. Neither is acceptable in an evaluation.
class AuditGame extends TableGame {
  checkDiscard(reply) {
    assert(reply.dapai)
    const tile = reply.dapai.replace(/\*$/, '')
    assert(this.get_dapai().includes(tile), 'invalid discard ' + tile)
    if (reply.dapai.endsWith('*')) assert(this.allow_lizhi(tile), 'invalid riichi')
  }
  reply_zimo() {
    const reply = this.get_reply(this.model.lunban)
    if (reply.daopai) assert(this.allow_pingju())
    else if (reply.hule) assert(this.allow_hule())
    else if (reply.gang) assert(this.get_gang_mianzi().includes(reply.gang))
    else this.checkDiscard(reply)
    super.reply_zimo()
  }
  reply_fulou() {
    if (!this._gang) this.checkDiscard(this.get_reply(this.model.lunban))
    super.reply_fulou()
  }
  reply_dapai() {
    for (let l = 0; l < 4; l++) if (l !== this.model.lunban) {
      const { hule, fulou } = this.get_reply(l)
      if (hule) assert(this.allow_hule(l))
      if (fulou) assert(this.get_peng_mianzi(l).includes(fulou) ||
        this.get_gang_mianzi(l).includes(fulou) || this.get_chi_mianzi(l).includes(fulou), 'invalid call ' + fulou)
    }
    super.reply_dapai()
  }
  reply_gang() {
    for (let l = 0; l < 4; l++) if (this.get_reply(l).hule) assert(this.allow_hule(l))
    super.reply_gang()
  }
}

function tableRules(length, preset, overrides) {
  const [, points, uma] = PRESETS[preset]
  const settings = rulesForMatch({ length, points, uma, ...overrides })
  const allowed = rulesForMatch()
  // The UI tolerates old settings. Failing a benchmark with a typo is
  // preferable to silently collecting thousands of games at defaults.
  for (const [key, value] of Object.entries(overrides)) {
    assert(Object.hasOwn(allowed, key) && !['length', 'level'].includes(key), 'Unknown table rule: ' + key)
    assert.equal(typeof value, typeof allowed[key], 'Wrong type for ' + key)
    assert.equal(settings[key], value, 'Invalid or inapplicable value for ' + key)
  }
  return settings
}

function pair(seed, options, timings, driver, samples) {
  const { levels, rules } = options
  const rule = Majiang.rule(coreRuleOptions(rules))
  const roster = cpuPlayersFor(seed % 2 ? 'tsukikage' : 'base')
  const totals = [fields(),fields()]
  // Rotate the other seat sharing seat zero's policy. Testing only A-B-A-B
  // would force every chi opportunity to come from the opposing policy.
  const partner = 1 + seed % 3
  for (const flip of [0,1]) {
    const side = id => (id === 0 || id === partner) ? flip : 1-flip
    const pending = []
    const players = [0,1,2,3].map(id => {
      const profile = roster[(Math.floor(seed/2) + id * 5) % roster.length]
      const level = levels[side(id)]
      const p = level === 's42' ? new S42Seat(driver.request) :
        level === 'search' ? new MatchPlayer(profile, 'strong', false) :
        level === 'stock' ? new Stock() : level === 'legacy'
        ? new StylePlayer(profile) : new MatchPlayer(profile, level)
      const original = p.action
      p.action = function(msg, cb) {
        const start = performance.now()
        if (samples != null && level === 's42' && !msg.jieju) {
          const item = [id, structuredClone(msg), null]
          pending.push(item)
          original.call(this, msg, cb && (action => { item[2] = action; cb(action) }))
        }
        else original.call(this, msg, cb)
        const draw = msg.zimo ?? msg.gangzimo
        const kind = draw && draw.l === this._menfeng ? 'draw' :
          msg.dapai && msg.dapai.l !== this._menfeng && !this.shoupai.lizhi ? 'response' : null
        if (kind) timings[side(id)][kind].push(performance.now() - start)
      }
      return p
    })
    // The default title contains a locale-dependent timestamp. A fixed
    // title also makes the optional training streams reproducible.
    const game = new AuditGame(players, () => {}, rule, 'Base Mahjong CPU league')
    const repeats = new Map()
    game.kaiju = () => TableGame.prototype.kaiju.call(game, 0)
    game.onDeal = wall => {
      const hand = game.model.zhuangfeng * 4 + game.model.jushu
      const n = repeats.get(hand) ?? 0
      repeats.set(hand, n+1)
      shuffle(wall, Math.imul(seed+1, 0x43ab23b5) ^ (hand << 16) ^ n)
    }
    try { game.do_sync() }
    catch (error) { throw new Error(`CPU league failed at seed ${seed}, swap ${flip}`, { cause: error }) }
    const { log, rank, point } = game._paipu
    if (samples != null) appendFileSync(samples, JSON.stringify({ seed, flip, pending })+'\n')
    assert(Math.abs(point.reduce((s,p) => s + Number(p),0)) < 0.001)
    for (let id = 0; id < 4; id++) {
      const t = totals[side(id)]
      t.seats++
      t.score += Number(point[id])
      t.rank += rank[id]
      t.first += +(rank[id] === 1)
      t.last += +(rank[id] === 4)
      t.hands += log.length
      for (const hand of log) {
        const l = (id + 4 - hand[0].qipai.jushu) % 4
        t.open += +hand.some(m => m.fulou?.l === l)
        t.riichi += +hand.some(m => m.dapai?.l === l && m.dapai.p.includes('*'))
        t.dealtIn += +hand.some(m => m.hule?.baojia === l)
        for (const { hule } of hand) if (hule?.l === l) { t.wins++; t.value += hule.defen }
      }
    }
  }
  return totals
}

function stats(t, times) {
  const { seats, hands } = t
  const pct = n => +(100*n/hands).toFixed(2)
  const out = { seats, hands, score: +(t.score/seats).toFixed(3), rank: +(t.rank/seats).toFixed(3),
    first: +(100*t.first/seats).toFixed(2), last: +(100*t.last/seats).toFixed(2),
    win: pct(t.wins), dealIn: pct(t.dealtIn), riichi: pct(t.riichi), open: pct(t.open),
    winValue: t.wins ? Math.round(t.value / t.wins) : null }
  for (const [name, a] of Object.entries(times)) {
    a.sort((x,y) => x-y)
    out[name + 'Ms'] = a.length ? [0.5, 0.95, 0.99, 1].map(p => +a[Math.floor((a.length-1)*p)].toFixed(2)) : []
  }
  return out
}

async function league() {
  const [a = 'strong', b = 'normal', n = '32', from = '0', length = 'east', preset = '0', threads = '3'] = process.argv.slice(2)
  assert(Number.isSafeInteger(+threads) && +threads >= 1)
  const workers = Math.min(+n, +threads, availableParallelism())
  for (const level of [a,b]) assert([...Object.keys(LEVELS), 'legacy', 'stock', 'search', 's42'].includes(level))
  if ([a,b].includes('s42')) {
    assert(length === 'south', 'Mortal-S42 is intended for four-player South matches')
    assert(process.env.MORTAL_S42, 'Set MORTAL_S42 to the local model checkout')
  }
  if (process.env.CPU_EXAMPLES) {
    assert([a,b].includes('s42'), 'Samples require a local Mortal-S42 opponent')
    assert.equal(workers, 1, 'Use one worker when writing training examples')
  }
  assert(['single','east','south'].includes(length) && Number.isInteger(+preset) && PRESETS[+preset])
  assert(+n > 1 && Number.isSafeInteger(+n) && Number.isSafeInteger(+from) && +from >= 0 &&
    +from + +n <= 2**32 && Number.isSafeInteger(workers) && workers >= 1)
  const overrides = JSON.parse(process.env.CPU_RULES || '{}')
  assert(overrides && typeof overrides === 'object' && !Array.isArray(overrides), 'Expected CPU_RULES to be a JSON object')
  if ([a,b].includes('s42')) assert.equal(Object.keys(overrides).length, 0, 'Custom table rules are unsupported by Mortal-S42')
  const rules = tableRules(length, +preset, overrides)
  const options = { levels: [a,b], length, preset: +preset, seeds: +n, from: +from }
  if (Object.keys(overrides).length) options.overrides = overrides
  const all = [fields(),fields()]
  const timings = all.map(() => ({ draw: [], response: [] }))
  const paired = []
  const output = process.env.CPU_PAIRS ? openSync(process.env.CPU_PAIRS, 'wx') : null
  await Promise.all(Array.from({ length: workers }, (_, i) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { i, workers, rules, ...options } })
    worker.on('error', reject)
    worker.on('exit', code => code ? reject(Error('Worker exited ' + code)) : resolve())
    worker.on('message', ({ seed, result, times }) => {
      if (output != null) appendFileSync(output, JSON.stringify({ seed, result })+'\n')
      result.forEach((t,j) => {
        combine(all[j], t)
        for (const k of ['draw','response']) timings[j][k].push(...times[j][k])
      })
      paired.push((result[0].score - result[1].score)/4)
      if (paired.length % 25 === 0) console.error(paired.length, 'pairs', (all[0].score/all[0].seats).toFixed(2))
    })
  })))
  if (output != null) closeSync(output)
  assert.equal(paired.length, +n)
  const gap = paired.reduce((sum,v) => sum + v, 0) / n
  const margin = 1.96 * Math.sqrt(paired.reduce((s,x) => s + (x-gap)**2, 0) / (n-1) / n)
  console.log(JSON.stringify({ ...options, results: all.map((t,i) => stats(t,timings[i])),
    meanDifference: +gap.toFixed(3), paired95: [gap-margin, gap+margin].map(v => +v.toFixed(3)) }))
}

if (isMainThread) await league()
else {
  const { i, workers, seeds, from } = workerData
  const external = workerData.levels.includes('s42')
  const samples = external && process.env.CPU_EXAMPLES ? openSync(process.env.CPU_EXAMPLES, 'wx') : null
  const driver = external ? startDriver() : null
  try {
    for (let seed = from+i; seed < from+seeds; seed += workers) {
      const times = [0,1].map(() => ({ draw: [], response: [] }))
      parentPort.postMessage({ seed, result: pair(seed, workerData, times, driver, samples), times })
    }
  }
  finally {
    driver?.close()
    if (samples != null) closeSync(samples)
  }
}
