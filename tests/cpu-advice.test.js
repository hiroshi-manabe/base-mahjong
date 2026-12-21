import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Majiang from '../src/engine/core.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { MatchPlayer } from '../src/engine/cpu/player.js'
import { Position } from '../src/engine/cpu/position.js'
import { discardAdvice } from '../src/engine/cpu/advice.js'
import { discardCandidates, discardFeatures } from '../src/engine/cpu/search.js'
import weights from '../src/engine/cpu/weights.json' with { type: 'json' }

const neutral = { stats: [3,3,3,3,3] }
const start = { kaiju: { id: 1, qijia: 0, rule: Majiang.rule(coreRuleOptions({ length: 'south' })) } }
function deal(hand) {
  return { qipai: { zhuangfeng: 0, jushu: 0, defen: [25000,25000,25000,25000],
    changbang: 0, lizhibang: 0, baopai: 'p4', shoupai: ['', hand, '', ''] } }
}

// Direct matrix formulation of Rank.forward in scripts/cpu-lab/train.py.
// The worker instead splits the second matrix to reuse the shared half.
function referenceScores(inputs) {
  const [local, bias, compare, intercept, output] = weights.discards
  const dot = (x, y) => x.reduce((total, v, i) => total + v*y[i], 0)
  const relu = (x, matrix, offsets) => offsets.map((b, i) => {
    const row = matrix.slice(i*x.length, (i+1)*x.length)
    return Math.max(0, dot(x, row) + b)
  })
  const rows = inputs.map(x => relu(x, local, bias))
  const pooled = bias.map((_, i) => Math.max(...rows.map(r => r[i])))
  return rows.map(r => dot(relu([...r, ...pooled], compare, intercept), output))
}

test('only Strong uses learned advice and a search-only comparison is available', () => {
  for (const level of ['easy','normal','strong']) {
    const p = new MatchPlayer(neutral, level)
    assert.equal(p.advice, level === 'strong')
  }
  assert.equal(new MatchPlayer(neutral, 'strong', false).advice, false)
})

test('the price study counts a ron once and can remove either of its two bonuses', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mahjong-prices-'))
  const script = fileURLToPath(new URL('../scripts/cpu-lab/rescore.mjs', import.meta.url))
  try {
    const qipai = { ...deal('m123p406s789z2555').qipai, baopai:'s2' }
    const hule = { shoupai:'m123p406s789z2555z2*', l:1, baojia:0, defen:8000, fubaopai:['p3'],
      hupai:['立直','翻牌 白','赤ドラ','裏ドラ'].map(name => ({name,fanshu:1})) }
    const pending = [start, {qipai}, {hule}].flatMap(msg => [[1,msg,null], [2,msg,null]])
    const file = join(dir, 'one.jsonl')
    writeFileSync(file, JSON.stringify({seed:11,pending}) + '\n')
    const report = execFileSync(process.execPath, [script, file], {encoding:'utf8'})
    assert.match(report, /validation riichi 1 8000 6400 6400 3200 /)
  }
  finally { rmSync(dir, { recursive:true, force:true }) }
})

test('the training importer rejects hidden information and incomplete or repeated seat pairs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mahjong-masking-'))
  const script = fileURLToPath(new URL('../scripts/cpu-lab/examples.mjs', import.meta.url))
  const initial = [1, deal('m123p4567s789z555'), null]
  const leaked = structuredClone(initial)
  leaked[1].qipai.shoupai[2] = 'm123456789p34z77'
  try {
    for (const [name, tile, first, flips] of [
      ['hands', '', leaked, [0,1]],
      ['draw', 'p7', initial, [0,1]],
      ['incomplete', '', initial, [1]],
      ['repeated', '', initial, [0,1,0]],
    ]) {
      const file = join(dir, name + '.jsonl')
      const pending = [[1,start,null], first, [1,{zimo:{l:0,p:tile}},null]]
      writeFileSync(file, flips.map(flip => JSON.stringify({ seed:10, flip, pending })).join('\n'))
      assert.throws(() => execFileSync(process.execPath, [script, join(dir, name), file],
        { stdio:'pipe' }), /AssertionError/, name)
    }
  }
  finally { rmSync(dir, {recursive:true}) }
})

test('the order of legal tiles cannot change a discard score or the public counts', () => {
  for (const [hand, drawn] of [
    ['m1367p45789s56z44','p0'], ['m123p4567s789z555','p8'], ['m19p19s19z1234567','m4'],
  ]) {
    const p = new MatchPlayer(neutral, 'strong')
    for (const msg of [start, deal(hand), {zimo:{l:0,p:''}}, {dapai:{l:0,p:'s7*'}},
      {zimo:{l:1,p:drawn}}]) p.action(msg)
    const pos = new Position(p)
    const before = structuredClone(pos.pool)
    const { rows, min } = discardCandidates(p, pos, p.shoupai)
    const inputs = discardFeatures(p, pos, p.shoupai, rows, min)
    const [local, bias, shared, intercept, output] = weights.discards
    assert.equal(bias.length,weights.hidden)
    assert.equal(output.length,intercept.length)
    assert.equal(shared.length,2*bias.length*output.length)
    for (const input of inputs) {
      assert.equal(input.length*bias.length,local.length)
      assert(input.every(Number.isFinite))
    }
    const scores = discardAdvice(inputs)
    assert(scores.every(Number.isFinite))
    assert(Math.max(...scores) > Math.min(...scores))
    const expected = referenceScores(inputs)
    for (const [i, score] of scores.entries()) assert(Math.abs(score - expected[i]) < 1e-8)
    rows.reverse()
    const reversed = discardFeatures(p, pos, p.shoupai, rows, min)
    assert.deepEqual(discardAdvice(reversed).reverse(),scores)
    assert.deepEqual(pos.pool,before)
  }
})

test('offline examples use the same feature widths, one label per discard and both seat rotations', () => {
  const dir = mkdtempSync(join(tmpdir(),'mahjong-samples-'))
  try {
    const samples = join(dir, 'samples.jsonl'), out = join(dir, 'train')
    const script = fileURLToPath(new URL('../scripts/cpu-lab/examples.mjs', import.meta.url))
    // Three isolated decisions with only the reference seat's own tiles.
    const pending = [
      [1,start,null], [1,deal('m123p4567s789z555'),null],
      [1,{zimo:{l:1,p:'p8'}},{dapai:'z5*'}],
      [1,deal('m23467p23477s34z1'),null],
      [1,{zimo:{l:0,p:''}},null],[1,{dapai:{l:0,p:'s5'}},{fulou:'s345-'}],
      [1,deal('m1367p45789s56z44'),null],
      [1,{zimo:{l:1,p:'p0'}},{dapai:'m1'}],
    ]
    const example = flip => JSON.stringify({ seed: 7, flip, pending })
    writeFileSync(samples,[example(0),example(1)].join('\n'))
    execFileSync(process.execPath,[script, out, samples])
    const meta = JSON.parse(readFileSync(join(out,'counts.json')))
    const { calls, riichi, discards } = meta
    assert.equal(calls.width-4,weights.calls.length-1)
    assert.equal(riichi.width-4,weights.riichi.length-1)
    assert.equal(discards.width-4,weights.discards[0].length / weights.hidden)
    assert.equal(riichi.examples,2)
    assert.equal(calls.examples,2)
    assert.equal(discards.examples,4)
    for (const [name, { rows, width, examples }] of Object.entries(meta)) {
      const raw = readFileSync(join(out,name+'.f32'))
      const values = new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
      assert.equal(values.length, rows*width)
      assert(values.every(Number.isFinite))
      const chosen = Array(examples).fill(0)
      for (let i = 0; i < values.length; i += width) {
        assert.equal(values[i+1],7)
        chosen[values[i]] += values[i+2]
      }
      assert.deepEqual(chosen,Array(examples).fill(1))
    }
  }
  finally { rmSync(dir,{recursive:true}) }
})
