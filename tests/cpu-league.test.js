import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function run(a, b, workers, pairs = '', rules = {}) {
  const file = fileURLToPath(new URL('../scripts/cpu-league.mjs', import.meta.url))
  const report = JSON.parse(execFileSync(process.execPath, [
    file, a, b, '3', '99', 'single', '3', String(workers),
  ], { encoding: 'utf8', stdio: 'pipe',
    env: { ...process.env, CPU_EXAMPLES: '', CPU_PAIRS: pairs, CPU_RULES: JSON.stringify(rules) } }))
  for (const row of report.results) {
    assert.equal(row.seats, 12)
    assert.equal(row.hands, row.seats)
    for (const key of ['drawMs', 'responseMs']) {
      assert.equal(row[key].length, 4)
      assert.deepEqual(row[key].toSorted((x,y) => x-y),row[key])
      delete row[key]
    }
  }
  return report
}

test('paired matches give identical policies the same result in every seat', () => {
  const r = run('strong','strong',2)
  assert.deepEqual(r.results[0],r.results[1])
  assert.equal(r.meanDifference,0)
  assert.deepEqual(r.paired95,[0,0])
  assert.equal(r.results[0].rank,2.5)
  assert.equal(r.results[0].score,0)
})

test('custom rules are reported and misspelled or incompatible options fail before simulation', () => {
  const rules = { openTanyao:false, redFives:false, points:'25/25', uma:'none' }
  const report = run('strong','strong',1,'',rules)
  assert.deepEqual(report.overrides, rules)
  assert.equal(report.meanDifference, 0)
  for (const [key, value] of Object.entries({
    openTanayo:false, bustEnd:1, uma:'bad', level:'strong', extension:true, target:42000,
  })) {
    assert.throws(() => run('easy','easy',1,'',{[key]:value}), new RegExp(key))
  }
})

test('seeds give reproducible results regardless of worker count or policy order', () => {
  const a = run('strong','easy',1)
  const b = run('easy','strong',2)
  assert.deepEqual(a.results,b.results.reverse())
  assert.equal(a.meanDifference + b.meanDifference,0)
  assert.equal(a.paired95[0] + b.paired95[1],0)
  assert.equal(a.paired95[1] + b.paired95[0],0)
})

test('one record per swapped pair reproduces the reported result', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mahjong-league-'))
  try {
    const out = join(dir, 'pairs.jsonl')
    const report = run('search','strong',2,out)
    const pairs = readFileSync(out,'utf8').trim().split('\n').map(line => JSON.parse(line))
    assert.deepEqual(pairs.map(p => p.seed).sort((a,b) => a-b),[99,100,101])
    let score = 0
    for (const {result:[a,b]} of pairs) {
      assert.equal(a.seats,4)
      assert.equal(b.seats,4)
      score += (a.score - b.score) / 4
    }
    assert.equal(+(score / pairs.length).toFixed(3),report.meanDifference)
  }
  finally { rmSync(dir,{recursive:true}) }
})
