import test from 'node:test';
import assert from 'node:assert/strict';
import { discardSlot, hasOpponentDraw, retainedSlots } from '../src/discard-origin.js';

test('a delayed kan indicator preserves the draw slot but chi and pon do not create one', () => {
  const player = { id: 1, concealedCount: 11, melds: [{}] };
  const state = { turn: 1, event: { type: 'dora' } };
  assert.ok(hasOpponentDraw({ turn: 1, event: { type: 'draw', player: 1 } }, player));
  assert.ok(hasOpponentDraw(state, player));
  assert.equal(hasOpponentDraw({ ...state, turn: 2 }, player), false);
  assert.equal(hasOpponentDraw(state, { ...player, concealedCount: 10 }), false);
  for (const type of ['chi', 'pon'])
    assert.equal(hasOpponentDraw({ turn: 1, event: { type, player: 1 } }, player), false);
});

test('opponent hand discard uses only public history unless the work opts in', () => {
  for (const count of [1,4,7,10,13]) {
    const slots = new Set();
    const state = { event:{player:1}, dora:['p4'], players:[{discards:[]},{discards:[]},{discards:[]}] };
    for (let i=0; i<27; i++) {
      state.players[1].discards.push({tile:'s'+(1+i%9)});
      const index = discardSlot(state,count);
      assert.ok(index>=0 && index<count);
      slots.add(index);
      const next = { ...state, event:{player:1,seq:120+i,handIndex:0}, hand:['p0'] };
      assert.equal(discardSlot(next,count,'random'),index);
      assert.equal(discardSlot(next,count,'center'),Math.floor(count/2));
      assert.equal(discardSlot(next,count,'actual'),0);
      assert.equal(discardSlot(state,count,'actual'),Math.floor(count/2));
    }
    assert.ok(slots.size>=Math.min(count,6));
  }
});

test('gap closure consumes precisely the selected copy, including a retained draw', () => {
  assert.deepEqual(retainedSlots(['p5','p0','p5','p5'],2,['p0','p5','p5']),[1,0,3]);
  assert.deepEqual(retainedSlots(['m5','m1','m5','s1'],0,['m1','m5','s1']),[1,2,3]);
  assert.deepEqual(retainedSlots(['z6','s1','p1','s1'],1,['z6','p1','s1']),[0,2,3]);
  assert.deepEqual(retainedSlots(Array(11),3,Array(10)),[0,1,2,4,5,6,7,8,9,10]);
});
