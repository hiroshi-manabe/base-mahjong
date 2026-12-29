import test from 'node:test';
import assert from 'node:assert/strict';
import { discardPath, discardSlot, hasOpponentDraw, liftAt, retainedSlots } from '../src/discard-origin.js';
import { rackDuringDiscard } from '../src/physical/rack.js';

test('discard curves accelerate smoothly through the lift and approach at every seat', () => {
  for (const [seat, dx, dy] of [[0,105,256],[1,158,-217],[2,217,-158],[3,-158,217],[2,0,-91],[0,-2,78]]) {
    for (const dora of [false, true]) {
      const path = discardPath(seat, dx, dy, { width:35, height:41 }, seat ? 29 : 64, dora);
      const across = seat % 2 ? 'y' : 'x';
      const normal = seat % 2 ? 'x' : 'y';
      assert.deepEqual(path(0), { x:dx, y:dy });
      assert.equal(path(liftAt)[across], path(0)[across]);
      assert.deepEqual(path(1), { x:0, y:0 });
      // Sample both sides of each join, including the stationary poses.
      // Check acceleration as well as speed so a hard brake cannot hide
      // behind a continuous position or a turn with matching tangents.
      const h = 1e-5;
      for (const t of [0,.16,liftAt,.22,.32,.5,.56,.84,1]) {
        const points = [-2,-1,0,1,2].map(k => path(t + k*h));
        for (const axis of ['x','y']) {
          const [a,b,c,d,e] = points.map(p => p[axis]);
          const where = `seat ${seat}, ${axis} at ${t}`;
          assert.ok(Math.abs((d-c) - (c-b)) / h < .2, 'velocity jump at ' + where);
          assert.ok(Math.abs((e-2*d+c) - (c-2*b+a)) / (h*h) < 24, 'acceleration jump at ' + where);
        }
      }
      let p = path(0);
      for (let i = 1; i <= 1000; i++) {
        const q = path(i/1000);
        assert.ok(Math.abs(q[normal]) <= Math.abs(p[normal]), 'reversed on the way to the river');
        assert.ok(Math.hypot(p.x-q.x, p.y-q.y) > 0, 'stopped during flight');
        p = q;
      }
    }
  }
});

test('the sweep bends into the empty slot even on a straight or very long discard', () => {
  for (const seat of [0,1,2,3]) {
    const side = seat % 2;
    const open = [1,-1,-1,1][seat];
    const face = side ? {width:41,height:35} : {width:35,height:41};
    for (const lateral of [0,104,217,540]) for (const run of [82,91,158,256]) {
      const dx = side ? run * (seat === 1 ? 1 : -1) : -open * lateral;
      const dy = side ? -open * lateral : run * (seat === 0 ? 1 : -1);
      for (const dora of [false,true]) {
        const path = discardPath(seat,dx,dy,face,seat ? 29 : 64,dora);
        let bend = 0;
        for (let i = 0; i <= 1000; i++) {
          const {x,y} = path(i/1000);
          const across = open * (side ? y : x);
          const distance = Math.abs(side ? x : y);
          bend = Math.max(bend,across);
          if (distance < 41) assert.ok(across >= 0, 'crossed the previous face on approach');
        }
        assert.ok(bend > 1 && bend < 35/2, 'expected a visible bow within the slot');
      }
    }
  }
});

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

test('the release pose excludes precisely the selected copy, including a retained draw', () => {
  assert.deepEqual(retainedSlots(['p5','p0','p5','p5'],2,['p0','p5','p5']),[1,0,3]);
  assert.deepEqual(retainedSlots(['m5','m1','m5','s1'],0,['m1','m5','s1']),[1,2,3]);
  assert.deepEqual(retainedSlots(['z6','s1','p1','s1'],1,['z6','p1','s1']),[0,2,3]);
  assert.deepEqual(retainedSlots(Array(11),3,Array(10)),[0,1,2,4,5,6,7,8,9,10]);
});

test('physical opponents switch racks once after lift-off, with no intermediate positions', () => {
  for (const seat of [1,2,3]) {
    const poses = Array.from({length:11}, (_,i) =>
      ({kind:'rack', seat, tip:-90, x:i, y:i === 10 ? .23 : 0}));
    const fixed = [{kind:'river',seat}, {kind:'rack',seat,tip:0}, {kind:'rack',seat:seat%3+1,tip:-90}];
    const settled = [...fixed, ...poses.slice(0,-1)];
    const row = rackDuringDiscard(settled,{seat,poses,index:3});
    assert.deepEqual(row(0),[...fixed, ...poses.filter((_,i)=>i!==3)]);
    for (const t of [.1,.18,.21]) assert.equal(row(t),row(0));
    for (const t of [.22,.25,.5,.75,1]) assert.equal(row(t),settled);
    assert.equal(rackDuringDiscard(settled,{seat,poses,index:10,drawn:true}),undefined);
  }
});
