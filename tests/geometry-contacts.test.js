import assert from 'node:assert/strict';
import test from 'node:test';
import { geometryContacts, registerContacts } from '../src/games/geometry-contacts.js';
import { overflowOrder } from '../src/physical/overflow.js';

const wall = {kind:'wall',seat:2,slot:11,x:0,y:0,z:3,angle:0,code:'private'};
const river = {...wall,kind:'river',seat:3,slot:19,code:'p5'};
const rack = {...wall,kind:'rack',seat:1,slot:6,upper:3};
const policy = {front:'rack',discards:18,kans:2,against:['wall'],kanAgainst:['river']};

function scene(tiles, overflow, scale=1) {
  const model = {
    U:scale*10, T:.6, A:1.34, scale,
    camera:{cx:0,cy:0,f:1e8*scale,pitch:0,zOrigin:0},
  };
  return { tiles, model, layout:{rack:{sanma:true},overflow} };
}

test('contacts follow the active scene and expose only immutable public positions', () => {
  const felt = {};
  assert.equal(geometryContacts(felt),null);
  const remove = registerContacts(felt,()=>scene([river,rack]));
  const [hit] = geometryContacts(felt);
  assert.deepEqual(hit.a,{kind:'river',seat:2,slot:19});
  assert.deepEqual(hit.b,{kind:'rack',seat:1,slot:6});
  assert.deepEqual(Object.keys(hit).sort(),['a','b','overlap','permitted']);
  assert.equal(hit.permitted,false);
  assert.throws(()=>{hit.a.slot = 0});
  assert.throws(()=>{hit.permitted = true});
  const stop = registerContacts(felt,()=>scene([]));
  remove();
  assert.deepEqual(geometryContacts(felt),[]);
  assert.throws(()=>geometryContacts(felt).push(hit));
  stop();
  assert.equal(geometryContacts(felt),null);
});

test('hulls reject empty corners and subpixel contacts at both backing scales', () => {
  for (const scale of [1,.5]) {
    const felt = {};
    let position = 8;
    const read = () => scene([river,{...rack,x:position*scale}],undefined,scale);
    registerContacts(felt,read);
    assert(Math.abs(geometryContacts(felt)[0].overlap-2)<1e-5);
    position = 9.2;
    assert.deepEqual(geometryContacts(felt),[]);
    registerContacts(felt,()=>scene([river,{...rack,angle:45,x:10*scale,y:12*scale}],undefined,scale));
    assert.deepEqual(geometryContacts(felt),[]);
  }
});

test('permission is specific to the pair and slot for both physical depth and authored paint', () => {
  for (const front of ['depth','rack','river']) {
    const felt = {};
    const overflow = {...policy,front};
    const order = overflowOrder(overflow);
    registerContacts(felt,()=>({...scene([
      {...river,layer:order?.river(18)}, {...rack,layer:order?.rack(3)},
      {...wall,layer:order?.wall},
    ],overflow),order}));
    const hits = geometryContacts(felt);
    assert.deepEqual(hits.map(h=>h.permitted),[true,true,false]);
    registerContacts(felt,()=>scene([{...river,slot:18},{...rack,upper:2},wall],overflow));
    assert.deepEqual(geometryContacts(felt).map(h=>h.permitted),[false,false,false]);
  }
});

test('compare separate seats and tile groups, excluding internal contacts and wall stacks', () => {
  const inspect = pair => {
    const felt = {};
    registerContacts(felt,()=>scene(pair));
    return geometryContacts(felt);
  };
  for (const t of [wall,river,rack]) {
    assert.deepEqual(inspect([t,{...t,slot:t.slot+1}]),[]);
    assert.equal(inspect([t,{...t,seat:0}]).length,t===wall?0:1);
  }
  assert.equal(inspect([river,{...rack,seat:3}]).length,1);
});
