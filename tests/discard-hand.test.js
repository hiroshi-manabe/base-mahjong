import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { handFrame } from '../src/games/discard-hand.js';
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

const discard = {seq:9,player:2,tile:'s7',seat:3,characterId:'a',tsumogiri:true,riichi:false};
function hooks(factory) {
  const owner = new AbortController();
  const entry = {
    id:'hand', gameId:'test', target:'table.discardHand',
    load:() => ({ default:({register}) => register(factory) }),
  };
  const start = createHandHooks([entry],owner.signal,()=>({}));
  return {owner,start};
}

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
