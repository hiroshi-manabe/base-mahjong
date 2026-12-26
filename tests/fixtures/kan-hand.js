// A legal dealer hand that can call all four concealed kans in one turn.
import Majiang from '@kobalab/majiang-core';
import { DEFAULT_RULES } from '../../src/engine/rules.js';

export const indicators = ['m4', 'm4', 'z7', 's9', 'p4'];
export function kanHand() {
  const pool = new Majiang.Shan(Majiang.rule())._pai.sort();
  const take = code => {
    const index = pool.indexOf(code);
    if (index < 0) throw Error('Too many copies of ' + code);
    return pool.splice(index, 1)[0];
  };
  const hand = 'm1 m1 m1 m1 p1 p1 p1 s1 s1 s1 z1 z1 z1'.split(' ').map(take);
  const firstDraw = take('z1');
  const deadWall = ['s1', 'p1', 'm6', 'm6', ...indicators].map(take);
  const otherHands = pool.splice(0, 39);
  return {
    version: 1, firstDealer: 0, rules: { ...DEFAULT_RULES, length: 'single' },
    names: ['あなた', '紅狐', '白鶴', '夜梟'], decisions: [],
    round: {
      wall: [...deadWall, ...pool, firstDraw, ...otherHands.reverse(), ...hand.reverse()],
      zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0, maxHand: 0, defen: [25000, 25000, 25000, 25000],
    },
  };
}
