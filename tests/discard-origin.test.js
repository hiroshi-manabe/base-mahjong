import test from 'node:test';
import assert from 'node:assert/strict';
import { liftAt, rackSwapAt } from '../src/discard-motion.js';
import { discardPath, discardSlot, hasOpponentDraw, retainedSlots } from '../src/discard-origin.js';
import { rackDuringDiscard } from '../src/physical/rack.js';

test('straight carry and vertical drop match the 300 ms reference at every seat', () => {
  // Independently sampled time (ms), travel, height above the chord in
  // thicknesses and turn towards face up, from the D reference.
  const samples = [
    [0, 0, 0, 0],
    [53.46, 0, 1.708537152, .045120878],
    [72.6, .003516050, 2.171332889, .144701612],
    [112.2, .080820094, 2.129027829, .5],
    [150, .270596800, 1.971180919, .842881329],
    [260.625, .949438445, 1.404711111, 1],
    [272, .992492884, 1.279370389, 1],
    [279.375, 1, 1, 1],
    [285, 1, .684946283, 1],
    [295, 1, .111938098, 1],
    [300, 1, 0, 1],
  ];
  for (const [dx,dy] of [[0,82],[105,256],[158,-217],[217,-158],[-158,217],[-540,91]]) {
    for (const rim of [{x:0,y:5},{x:-3,y:16},{x:3,y:16}]) {
      const path = discardPath(dx,dy,rim);
      for (const [ms,carry,height,tip] of samples) {
        const p = path(ms/300);
        assert.ok(Math.abs(p.x - (dx*(1-carry) - rim.x*height)) < 1e-6);
        assert.ok(Math.abs(p.y - (dy*(1-carry) - rim.y*height)) < 1e-6);
        assert.ok(Math.abs(p.tip-tip) < 1e-8);
      }
      for (let i = 0; i <= 1000; i++) {
        const t = i/1000, p = path(t);
        assert.ok(Math.abs(p.groundX*dy-p.groundY*dx) < 1e-9, 'bow in the table plane');
        if (t <= liftAt) assert.ok(p.groundX === dx && p.groundY === dy);
        else if (p.height < 1) assert.ok(p.groundX === 0 && p.groundY === 0, 'dropped before alignment');
        if (t >= rackSwapAt && t < 279.375/300) assert.ok(p.height > 1, 'below other discards');
      }
    }
  }
});

test('the lift, turn, change of speed and landing join smoothly, including a cropped far rack', () => {
  const h = 2e-6;
  for (const headroom of [Infinity, 5]) {
    const path = discardPath(540,-158,{x:2,y:16},headroom);
    assert.ok(path(liftAt).height * 16 <= headroom);
    assert.ok(Math.abs(path(279.375/300).height-1) < 1e-10);
    for (const ms of [0,19.8,53.46,72.6,81.18,159.72,204.6,245.85,255.75,260.625,279.375,283.5,293.8125,300]) {
      const points = [-2,-1,0,1,2].map(k => path(ms/300 + k*h));
      for (const axis of ['x','y','tip']) {
        const [a,b,c,d,e] = points.map(p => p[axis]);
        assert.ok(Math.abs((d-c) - (c-b)) / h < .03, 'velocity jump at ' + ms);
        assert.ok(Math.abs((e-2*d+c) - (c-2*b+a)) / (h*h) < 12, 'acceleration jump at ' + ms);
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
    for (const t of [.1,.18,.22,.2419]) assert.equal(row(t),row(0));
    for (const t of [.242,.25,.5,.75,1]) assert.equal(row(t),settled);
    assert.equal(rackDuringDiscard(settled,{seat,poses,index:10,drawn:true}),undefined);
  }
});
