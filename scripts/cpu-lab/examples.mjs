// Convert only the reference seat's own public event stream to features.
// There are no results, future moves, other players' hands or wall seeds
// in the feature vectors. Seeds group both seat rotations in one split.
import assert from 'node:assert/strict'
import { createReadStream, openSync, closeSync, mkdirSync, writeFileSync, writeSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { MatchPlayer } from '../../src/engine/cpu/player.js'
import { shape } from '../../src/engine/cpu/shape.js'
import { Position } from '../../src/engine/cpu/position.js'
import { advance, chooseDiscard, discardCandidates, discardFeatures } from '../../src/engine/cpu/search.js'
import { evaluateWait } from '../../src/engine/cpu/waits.js'
import { callFactors, declarationFactors } from '../../src/engine/cpu/features.js'

const [dir, ...files] = process.argv.slice(2)
assert(dir && files.length, 'Specify an empty dataset directory and at least one sample file')
mkdirSync(dir)
const counts = {}
function writer(name) {
  const fd = openSync(join(dir, name + '.f32'), 'wx')
  const buffer = new Float32Array(256 * 1024)
  let offset = 0
  const info = (counts[name] = { examples: 0, rows: 0, width: 0 })
  function flush() {
    const b = Buffer.from(buffer.buffer, 0, offset * 4)
    for (let i = 0; i < b.length;) i += writeSync(fd, b, i)
    offset = 0
  }
  return {
    add(seed, features, choice) {
      for (let i = 0; i < features.length; i++) {
        const values = [info.examples, seed, +(i === choice), i, ...features[i]]
        assert(values.every(Number.isFinite))
        info.width ||= values.length
        assert.equal(values.length, info.width)
        if (offset + values.length > buffer.length) flush()
        buffer.set(values, offset)
        offset += values.length
        info.rows++
      }
      info.examples++
    },
    close() {
      flush()
      closeSync(fd)
    },
  }
}

const discards = writer('discards'),
  calls = writer('calls'),
  riichi = writer('riichi')

function recordDiscard(seed, p, action) {
  const h = p.shoupai
  if (!p.shan.paishu) return
  const pos = new Position(p)
  if (pos.fourthWind || pos.splitKans || pos.nagashiGain) return
  const { rows, min } = discardCandidates(p, pos, h)
  if (rows.length < 2) return
  const choice = rows.findIndex(row => row.tile.slice(0, 2) === action.slice(0, 2))
  assert(choice >= 0)
  discards.add(seed, discardFeatures(p, pos, h, rows, min), choice)
  if (min) return
  const { tile, hand, distance } = rows[choice]
  if (distance || !p.allow_lizhi(h, tile)) return
  const { outs } = shape(hand, true)
  const dama = evaluateWait(p, pos, hand, outs, tile)
  if (!dama.live) return
  const reach = evaluateWait(p, pos, hand, outs, tile, p._diyizimo ? 2 : 1)
  riichi.add(seed, [declarationFactors(pos, hand, outs, dama, reach)], action.endsWith('*') ? 0 : -1)
}

function recordResponse(seed, p, discard, reply) {
  const tile = discard.p.slice(0, 2) + '_+=-'[(discard.l + 4 - p._menfeng) % 4]
  const h = p.shoupai
  const choices = [...p.get_peng_mianzi(h, tile), ...p.get_chi_mianzi(h, tile)]
  if (!choices.length) return
  const pos = new Position(p, true)
  const pass = advance(p, pos, h, null, true)
  if (!pass.distance && pass.live && pass.ron) return
  for (const m of choices) {
    const next = h.clone().fulou(m)
    if (shape(next) > pass.distance) continue
    const row = chooseDiscard(p, pos, next, true)
    if (row.distance <= pass.distance)
      calls.add(seed, [callFactors(pos, pass, row, m, tile)], m === reply?.fulou ? 0 : -1)
  }
}

const games = new Set()
for (const file of files) {
  for await (const line of createInterface({ input: createReadStream(file) })) {
    const { seed, flip, pending } = JSON.parse(line)
    assert(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 24)
    assert(flip === 0 || flip === 1)
    const key = seed * 2 + flip
    assert(!games.has(key))
    games.add(key)
    // Use search without learned scores, with a neutral character.
    // Exported features cannot depend on which weights.json was present.
    const players = Array.from({ length: 4 }, () => new MatchPlayer({ stats: [3, 3, 3, 3, 3] }, 'strong', false))
    for (const [id, msg, reply] of pending) {
      if (msg.hule || msg.pingju) continue
      const p = players[id]
      p.action(msg)
      if (msg.qipai) assert(msg.qipai.shoupai.every((h, i) => !h || i === p._menfeng))
      const draw = msg.zimo ?? msg.gangzimo
      if (draw) assert(!draw.p || draw.l === p._menfeng)
      if (p.shoupai?.lizhi) continue
      if (reply?.dapai) recordDiscard(seed, p, reply.dapai)
      if (msg.dapai && msg.dapai.l !== p._menfeng && !reply?.hule) recordResponse(seed, p, msg.dapai, reply)
    }
    if (games.size % 100 === 0) console.error(games.size, 'matches')
  }
}
for (const key of games) assert(games.has(key ^ 1), 'Missing swapped seats')
for (const out of [discards, calls, riichi]) out.close()
writeFileSync(join(dir, 'counts.json'), JSON.stringify(counts))
console.log(counts)
