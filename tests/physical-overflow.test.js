import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompositor } from '../src/physical/compositor.js';
import { overflowOrder } from '../src/physical/overflow.js';
import { opponentTiles } from '../src/physical/rack.js';

const model = {
  W:88, H:88, U:32, T:.75, A:1.34, S:3, scale:1,
  camera:{ cx:44, cy:44, f:600, pitch:25, zOrigin:12, stretchY:1 },
  light:{ shadow:0 }, material:{endRound:.08},
};
const marks = new Uint8ClampedArray(240*320*4);
for (let i=0; i<marks.length; i+=4) marks[i] = marks[i+3] = 255;
const rear = { x:0, y:0, angle:0, z:12, code:'m1' };
const front = { ...rear, x:.8, y:1.7, z:18, code:'z5' };

// In this deliberately intersecting pair, the red face is farther from
// the camera. Sample at the centre of both faces, and check order reversal
// over the complete image, including edges and antialiased corners.
function compare(policy) {
  const order = overflowOrder(policy);
  const paint = createCompositor(model, marks, ['m1'], order);
  let pixels;
  const target = {
    createImageData:(w,h)=>({ data:new Uint8ClampedArray(4*w*h) }),
    putImageData:image=>{ pixels = image.data; },
  };
  return (a,b,expectRed)=>{
    const tiles = [{...rear, layer:a}, {...front, layer:b}];
    paint(target,tiles);
    const initial = pixels;
    const p = 4 * (44*model.W+44);
    assert.equal(pixels[p]>210 && pixels[p+1]<8,expectRed,JSON.stringify([policy,a,b]));
    paint(target,tiles.reverse(),undefined,1,{ ...tiles[1] });
    assert.deepEqual(pixels,initial);
    return initial;
  };
}

test('only an authorized late discard or upper kan overrides the depth buffer', () => {
  assert.equal(overflowOrder(),undefined);
  assert.equal(overflowOrder({front:'depth'}),undefined);
  const policy = {front:'river', discards:18, kans:2, against:['rack'], kanAgainst:['wall']};
  const order = overflowOrder(policy);
  const testPair = compare(policy);
  const regular = order.river(17), late = order.river(18);
  const low = order.rack(2), high = order.rack(3);
  const baseline = testPair(regular,low,false);
  const overlap = testPair(late,low,true);
  // Changing which face is on top cannot punch holes into neighbouring
  // antialiased corners or change the occupied silhouette.
  for (let i=3; i<overlap.length; i+=4) assert.equal(overlap[i],baseline[i]);
  testPair(late,order.wall,false);
  testPair(low,order.wall,false);
  testPair(high,order.wall,true);
  testPair(regular,high,false);
  testPair(late,regular,false);
  testPair(high,low,false);
  // Remove the exception and reuse the same poses and sprite cache.
  assert.deepEqual(testPair(regular,low,false),baseline);
  assert.deepEqual(compare({front:'depth'})(late,low,false),baseline);
});

test('rack priority requires a matching exception, including on a moving discard', () => {
  const policy = {front:'rack', discards:24, kans:1, against:['rack','wall'], kanAgainst:['river','wall']};
  const order = overflowOrder(policy);
  const testPair = compare(policy);
  testPair(order.rack(0),order.river(23),false);
  testPair(order.rack(0),order.river(24),true);
  testPair(order.rack(2),order.river(0),true);
  testPair(order.river(26),order.wall,true);
  testPair(order.wall,order.river(26),false);
  testPair(order.river(26),order.rack(2),false);
});

// A concealed kan occupies less space than a direct kan. The space
// reserved for a later full-width upper group must survive either choice.
function positions(groups, upperAt) {
  const plan = {pair:true,upperAt,gap:2,start:2};
  const slot = sideways => ({
    classList:{contains:name=>sideways && name==='sideways'},
    hasAttribute:()=>false, matches:()=>false,
    querySelector:()=>({dataset:{face:'m1'},style:{ setProperty(){} }}),
  });
  const row = groups.map(kind=>({
    matches:()=>kind!=='pon',
    querySelectorAll:()=>Array.from({length:kind==='pon'?3:4},(_,i)=>slot(kind!=='closed' && !i)),
  })).reverse();
  const hand = {
    parentNode:{ setAttribute(){} }, querySelectorAll:()=>row,
    querySelector:()=>({ classList:{contains:()=>false}, children:[] }),
  };
  const felt = { querySelector:key=>key.endsWith('seat-2') ? hand : null };
  const order = overflowOrder({front:'rack', kans:(upperAt ?? 2)-1});
  return opponentTiles(felt,{
    model,order,layout:{rack:{across:plan,tile:32}},
    racks:{U:32,x:0,y:0,far:0,halfAcross:9},
  });
}

test('the selected full kan moves to the upper tier without moving earlier calls', () => {
  for (const upperAt of [undefined,2,3,4]) {
    const n = upperAt ?? 2;
    const groups = ['closed',...Array(n-1).fill('direct')];
    if (n<4) groups.splice(1,0,'pon');
    const before = positions(groups.slice(0,-1),upperAt);
    const after = positions(groups,upperAt);
    assert.deepEqual(after.slice(0,-4),before);
    const order = overflowOrder({front:'rack',kans:n-1});
    assert(before.every(t=>t.layer===order.rack(0)));
    assert(after.slice(-4).every(t=>t.layer===order.rack(n) && t.y>35));
    const xCenter = tiles => {
      const left = tiles.map(t=>t.x - 16*(t.angle===-270 ? model.A : 1));
      const right = tiles.map(t=>t.x + 16*(t.angle===-270 ? model.A : 1));
      return (Math.min(...left)+Math.max(...right))/2;
    };
    assert(Math.abs(xCenter(before.slice(0,4))-xCenter(after.slice(-4)))<1e-8);
  }
});
