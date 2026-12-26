import assert from 'node:assert/strict'
import { shuffleWall } from '../src/engine/sanma/wall.js'

function tiles(str) {
  return (str.match(/[mpsz]\d+/g) ?? []).flatMap(group => [...group.slice(1)].map(n => group[0] + n))
}

// Specify only relevant tiles. Reserve every specified copy from a real
// 108-tile set before filling unspecified slots. No mutation of game state.
export function fixedWall({ hands = [], draws = '', offset = 0, back = '', indicators = 'z1' } = {}) {
  let seed = 703
  const pool = shuffleWall(() => (seed = Math.imul(seed, 48271) >>> 0) / 2 ** 32)
  const wall = Array(108).fill(null)
  function place(str, start, step, limit) {
    const list = tiles(str)
    assert(list.length <= limit)
    list.forEach((tile, i) => {
      const index = pool.indexOf(tile)
      assert(index >= 0, 'Unavailable fixture tile ' + tile)
      assert.equal(wall[start + i * step], null)
      wall[start + i * step] = pool.splice(index, 1)[0]
    })
  }
  hands.forEach((s, seat) => place(s, seat * 13, 1, 13))
  place(draws, 39 + offset, 1, 55 - offset)
  place(back, 107, -1, 8)
  place(indicators, 99, -2, 5)
  return wall.map(t => t ?? pool.pop())
}
