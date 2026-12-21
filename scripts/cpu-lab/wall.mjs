import assert from 'node:assert/strict'

// Reserve fixed slots only for the first deal. Use the same shuffle for
// both policies on each subsequent (round, repeat number) they reach.
export function southFourWall(game, seed, fixed, scores) {
  const repeats = new Map()
  return wall => {
    const model = game.model
    if (!repeats.size) Object.assign(model, { zhuangfeng:1, jushu:3, defen:[...scores] })
    const index = model.zhuangfeng * 4 + model.jushu
    const n = repeats.get(index) ?? 0
    deal(wall, Math.imul(seed+1, 0x43ab23b5) ^ (index << 16) ^ n, repeats.size ? null : fixed)
    repeats.set(index, n+1)
  }
}

function deal(wall, seed, fixed) {
  const bag = wall._pai.sort()
  if (fixed) for (const p of fixed.values()) {
    const i = bag.indexOf(p)
    assert(i >= 0)
    bag.splice(i, 1)
  }
  let state = seed
  for (let i = bag.length - 1; i > 0; i--) {
    state = (state + 0x9e3779b9) | 0
    let b = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
    b = Math.imul(b ^ (b >>> 15), 0x735a2d97)
    const j = ((b ^ (b >>> 15)) >>> 0) % (i+1)
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  wall._pai = Array.from({length:136}, (_, i) => fixed?.has(i) ? fixed.get(i) : bag.pop())
  assert.equal(bag.length, 0)
  wall._baopai = [wall._pai[4]]
  wall._fubaopai = [wall._pai[9]]
}
