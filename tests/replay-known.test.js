import assert from 'node:assert/strict'
import test from 'node:test'
import { compose, draftDeal } from '../src/replay/composer.js'
import { example } from '../src/replay/example.js'
import { checkpoint, composeMove, exportReplay, frames, importReplay, readRecord } from '../src/replay/records.js'
import { checkpoint as deal } from './fixtures/pacing.mjs'

const paipu = record => JSON.parse(exportReplay(record, {paipu:true}))
const noRoll = () => assert.fail('Copying unchanged slots should preserve the private wall')

test('Majiang tracks each observed slot, independent of other copies and source metadata', () => {
  const data = paipu(example(4))
  data.log[0][0].qipai.knownWall = Array(136).fill(true)
  const record = importReplay(JSON.stringify(data))
  const {wall,knownWall} = record.hands[0].round
  assert.deepEqual(knownWall, wall.map((_, i) => i >= 82 || i === 4))
  assert.deepEqual(wall.slice(82,84), ['z1','z5'])
  assert(wall.some((p,i) => p === 'z1' && !knownWall[i]))
  assert.deepEqual(importReplay(exportReplay(record)).hands, record.hands)
  const steps = frames(record,0)
  assert(!steps.some(f => 'knownWall' in f.table || 'wall' in f.table))
  const save = checkpoint(record,0,steps[3],1)
  assert.deepEqual(save.round.knownWall, knownWall)
  save.round.knownWall.fill(true)
  assert.equal(knownWall[81], false)

  // Passing on the win makes a previously unseen tile enter play.
  const next = composeMove(record,0,steps[4],steps[4].author.actors.map(
    ({actions}) => actions.findIndex(a => a.type === 'pass')))
  assert.equal(frames(next,0).at(-1).racks[2].drawn, wall[81])
  assert.deepEqual(importReplay(exportReplay(next)).hands[0].round.knownWall, knownWall)
})

test('separate hands preserve only the replacement draws and indicator pairs present in each log', () => {
  const kan = deal(['m678p789s789z6665','m12345699p345s22','m234p678s35668z11','m234p222s3466z455'], ['p2'])
  const riichi = deal(['m123456789p34s22','m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4'],
    ['z1','z5','z6','z7','p2'])
  const data = paipu({...example(4), hands:[
    {round:kan.round,moves:[['0p2_'],['3p2222+'],[],['3z5'],['0ron']]},
    {round:riichi.round,moves:[['0z1_*'],[],['1z5_'],[],['2z6_'],[],['3z7_'],[],['0tsumo']]},
  ]})
  const {hands} = importReplay(JSON.stringify(data))
  assert.deepEqual(hands[0].round.knownWall, kan.round.wall.map((_, i) => i >= 83 || [0,4,5].includes(i)))
  assert.deepEqual(hands[1].round.knownWall, riichi.round.wall.map((_, i) => i >= 79 || [4,9].includes(i)))
})

test('editing an imported deal leaves unknown draws blank and identifies only explicitly supplied draws', () => {
  const source = importReplay(JSON.stringify(paipu(example(4))))
  const {wall,knownWall} = source.hands[0].round
  const draft = draftDeal(4,source)
  assert.deepEqual(draft.draws, ['z5','z1',...Array(10).fill(null)])
  assert.deepEqual(compose(draft,noRoll).hands[0].round, source.hands[0].round)
  draft.draws[2] = wall[81]
  const edited = readRecord(compose(draft,noRoll))
  assert.deepEqual(edited.hands[0].round.knownWall, knownWall.with(81,true))
  assert.equal(draftDeal(4,edited).draws[2], wall[81])
  assert.equal(knownWall[81], false)
})

test('an edit preserves observed replacement tiles before reusing inferred copies', () => {
  const source = importReplay(JSON.stringify(paipu(example(4))))
  const {wall,knownWall} = source.hands[0].round
  knownWall[0] = true
  assert(wall.some((tile,i) => i > 0 && !knownWall[i] && tile === wall[0]))
  const draft = draftDeal(4,source)
  draft.draws[2] = wall[0]
  const {round} = compose(draft, () => .25).hands[0]
  assert.equal(round.wall[0], wall[0])
  assert.equal(round.knownWall[0], true)
  assert.equal(round.wall[81], wall[0])
  assert.equal(round.knownWall[81], true)
})

for (const count of [3,4]) {
  test(count + 'p estimated files without slot metadata do not expose future draws in the editor', () => {
    const source = example(count)
    source.estimated = true
    const legacy = importReplay(exportReplay(source))
    assert.equal(legacy.hands[0].round.knownWall, undefined)
    const draft = draftDeal(count,legacy)
    assert.deepEqual(draft.draws, Array(12).fill(null))
    const {round} = compose(draft,noRoll).hands[0]
    assert.deepEqual(round.wall, source.hands[0].round.wall)
    assert.equal(round.knownWall.filter(Boolean).length, 13*count+1)
  })

  test(count + 'p native imports validate, copy and flag partially observed walls', () => {
    const record = example(count)
    const round = record.hands[0].round
    const known = round.wall.map((_, i) => i !== 61)
    for (const mask of [null, true, 'yes', known.slice(1), [...known,true], known.with(0,1), Array(known.length)]) {
      round.knownWall = mask
      assert.throws(() => readRecord(record), /Invalid replay/)
    }
    round.knownWall = known
    const parsed = readRecord(record)
    assert.equal(parsed.estimated, true)
    assert.deepEqual(parsed.hands[0].round.knownWall, known)
    known[61] = true
    assert.equal(parsed.hands[0].round.knownWall[61], false)
  })
}
