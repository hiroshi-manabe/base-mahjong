import assert from 'node:assert/strict'
import Majiang from '@kobalab/majiang-core'
import { handTiles } from '../../src/engine/presentation.js'
import { DEFAULT_RULES } from '../../src/engine/rules.js'

export function checkpoint(hands, draws, firstDealer = 0) {
  const planned = hands.flatMap(code => handTiles(Majiang.Shoupai.fromString(code)).tiles).concat(draws)
  const wall = new Majiang.Shan(Majiang.rule())._pai.sort()
  for (const tile of planned) {
    const i = wall.indexOf(tile)
    assert.notEqual(i, -1)
    wall.splice(i, 1)
  }
  return {
    version: 1, firstDealer, rules: { ...DEFAULT_RULES, length: 'single' },
    names: ['A', 'B', 'C', 'D'], decisions: [],
    round: { wall: wall.concat(planned.reverse()), zhuangfeng: 0, jushu: 0, changbang: 0,
      lizhibang: 0, maxHand: 0, defen: [25000, 25000, 25000, 25000] },
  }
}
