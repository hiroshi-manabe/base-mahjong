import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { handFrame } from '../src/games/discard-hand.js';
import { gestureFrames, meldIndex, turnOffset } from '../src/games/action-hand.js';
import { revealTime, steps } from '../src/reveal-geometry.js';
import { createHandHooks } from '../src/games/render-hooks.js';

test('the hand approaches from each seat and meets the unchanged grip at both ends of flight', () => {
  for (const [seat,angle] of [0,-90,180,90].entries()) {
    for (const [phase,start,end] of [['reach',0,1],['release',1,0]]) {
      const sample = t => handFrame(seat,phase,t,320,210,25,12);
      const outside = sample(start);
      assert.equal(outside.opacity,0);
      assert([outside.y>210,outside.x>320,outside.y<210,outside.x<320][seat]);
      const {x,y,opacity,angle:rotation} = sample(end);
      assert.deepEqual([x,y,opacity,rotation],[320,210,1,angle+12]);
      const near = sample(end ? .99 : .01);
      assert(Math.hypot(near.x-x,near.y-y)<.01);
    }
    for (let i=0; i<=50; i++) {
      const f = handFrame(seat,'flight',i/50,30+i,90-i,20+i,12);
      assert.deepEqual([f.x,f.y,f.tileWidth,f.opacity,f.angle],[30+i,90-i,20+i,1,angle+12]);
    }
  }
});

test('each grip stays continuous at contact and release, turning with the real rack clock', () => {
  for (const desktop of [false,true]) for (const seat of [0,1,2,3]) {
    for (const action of ['draw','meld','win','tenpai','noten']) {
      const targets = [{side:'right',width:20,x:300,y:210}];
      if (['win','tenpai','noten'].includes(action)) targets.unshift({side:'left',width:20,x:180,y:210});
      const sample = (phase,t) => gestureFrames({seat,action},targets,phase,t,3,desktop)
        .map(({x,y,side,angle,opacity})=>({x,y,side,angle,opacity}));
      assert.deepEqual(sample('reach',1),sample('contact',0));
      assert.deepEqual(sample('contact',1),sample('release',0));
      if (targets.length === 1) {
        assert.deepEqual(sample('contact',1).map(f=>[f.x,f.y]),[[300,210]]);
        continue;
      }
      for (let i=0; i<=steps; i++) {
        const [left,right] = sample('contact',revealTime(i)/revealTime(steps));
        assert.equal(left.side,'left');
        assert.equal(right.side,'right');
        assert(Math.abs(right.x-left.x-120)<1e-6 && right.y===left.y);
      }
    }
    // A concealed row tips toward its owner, an open row toward the centre.
    const [x,y] = turnOffset(seat,true,1,desktop);
    const [u,v] = turnOffset(seat,false,1,desktop);
    assert([y>v,x>u,y<v,x<u][seat]);
  }
});

test('an added kan targets its pon even after another upgrade or a later call', () => {
  const groups = [
    {added:true,tiles:['p5','p5','p5','p0']},
    {added:true,tiles:['m1','m1','m1','m1']},
    {tiles:['s1','s2','s3']},
  ];
  assert.equal(meldIndex(groups,'p5'),2);
  assert.equal(meldIndex(groups,'m1'),1);
  assert.equal(meldIndex(groups),0);
});

const discard = {seq:9,player:2,tile:'s7',seat:3,characterId:'a',tsumogiri:true,riichi:false};
function hooks(factory, target = 'table.discardHand', owner = new AbortController()) {
  const entry = {
    id:'hand', gameId:'test', target,
    load:() => ({ default:({register}) => register(factory) }),
  };
  const start = createHandHooks([entry],owner.signal,()=>({}));
  return {owner,start};
}

test('a failed draw hook leaves other actions live and exposes no private tiles', async t => {
  const warnings = t.mock.method(console,'warn',()=>{});
  const seen = [];
  const {owner,start} = hooks(data=>{ seen.push(data); throw Error('bad draw'); },'table.drawHand');
  const meld = hooks(data=>{ seen.push(data); return {paint(){}}; },'table.meldHand',owner);
  await setImmediate();
  const invoke = (fn,action,kind) => fn({...discard,action,kind,hand:['s8'],index:1});
  assert.equal(invoke(start,'draw','draw'),undefined);
  assert.equal(invoke(start,'draw','draw'),undefined);
  assert.equal(typeof invoke(meld.start,'meld','kan'),'function');
  const common = {seq:9,player:2,seat:3,characterId:'a'};
  assert.deepEqual(seen,[{...common,action:'draw',kind:'draw'},{...common,action:'meld',kind:'kan'}]);
  assert(seen.every(Object.isFrozen));
  assert.equal(warnings.mock.callCount(),1);
  owner.abort();
});

test('a standalone painter receives public identifiers, cleans up canvas state and expires with its match', async () => {
  let frames=0, depth=0, saved;
  const real = { save(){depth++;}, restore(){depth--;}, beginPath(){} };
  const {owner,start} = hooks(data=>{
    assert(Object.isFrozen(data));
    assert.deepEqual(data,discard);
    return {paint(ctx) {
      frames++;
      saved=ctx;
      ctx.restore();
      ctx.save();
      ctx.save();
    }};
  });
  assert.equal(start(discard),undefined);
  await setImmediate();
  const paint = start({...discard,poses:[1],index:8,hand:['s7']});
  assert(paint(real,{}));
  assert.equal(depth,0);
  assert.throws(()=>saved.save(), TypeError);
  owner.abort();
  assert.equal(paint(real,{}),false);
  assert.equal(start(discard),undefined);
  assert.equal(frames,1);
});

test('declining one throw leaves future hands available, a broken painter stops only its own registration', async t => {
  const warnings = t.mock.method(console,'warn',()=>{});
  for (const invalid of [()=>{throw Error('failed');},async()=>{},null]) {
    const {owner,start} = hooks(data=>data.riichi ? {paint:invalid} : null);
    await setImmediate();
    assert.equal(start(discard),undefined);
    const paint = start({...discard,riichi:true});
    if (invalid) assert.equal(paint({save(){},beginPath(){},restore(){}},{}),false);
    else assert.equal(paint,undefined);
    assert.equal(start({...discard,riichi:true}),undefined);
    assert(!owner.signal.aborted);
    owner.abort();
  }
  assert.equal(warnings.mock.callCount(),3);
});
