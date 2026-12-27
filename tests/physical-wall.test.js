import test from 'node:test';
import assert from 'node:assert/strict';
import { desktopLayout } from '../src/desktop-layout.js';
import { resolveRendering } from '../src/games/render-options.js';
import { wallPainter } from '../src/games/wall.js';
import { projectStack } from '../src/games/wall-projection.js';
import { wallTiles } from '../src/physical/wall.js';
import { project } from '../src/physical/flight.js';

// The live display supplies the mask. Put a sentinel on every lower tile
// to detect code that reads anything except upper dora indicators.
function surface() {
  const piece = () => ({ hidden:false, dataset:{},
    querySelector: () => ({ setAttribute() {}, removeAttribute() {} }) });
  const runs = Array.from({length:4}, (_,seat) => ({
    dataset:{run:String(seat)},
    children:Array.from({length:17}, () => {
      const lower = piece(), upper = piece();
      lower.dataset.indicator = 'private';
      return { firstChild:lower, firstElementChild:lower, lastChild:upper,
        toggleAttribute() {}, removeAttribute() {}, children:[lower,upper] };
    }),
  }));
  const layer = {querySelectorAll:()=>runs};
  return {layer, felt:{parentElement:{querySelector:()=>layer}}};
}

function table(pitch, aspect, thickness, scale) {
  const config = resolveRendering({mode:'physical',camera:{pitch},tile:{aspect,thickness}});
  const layout = desktopLayout(1024,625,{layout:'side-lanes',tile:30,axis:135,reach:40,
    center:333,near:73,hubW:174,hubH:128,farAxis:35,across:{reach:40},cameraGap:5,
    wall:{deep:true,top:73,bottom:615,mid:354,x:166,unit:38}},
  {inset:10,width:44,height:108},config);
  const model = {scale, T:thickness, A:aspect,
    camera:{cx:512*scale,cy:layout.cy*scale,f:layout.focal*scale,pitch,
      stretchY:layout.stretchY,zOrigin:layout.width*scale*thickness/2}};
  return {layout,model};
}

test('the 136 wall bodies and SVG fallback share one pinhole camera with the discards', () => {
  const {felt} = surface();
  for (const args of [[27,1.34,.76,1],[15,1.25,.55,.5],[42,1.45,.8,.625]]) {
    const {layout,model} = table(...args);
    const {scale,T,A} = model;
    const bodies = wallTiles(felt,layout,model);
    assert.equal(bodies.length,136);
    const close = (a,b) => assert(Math.abs(a-b)<1e-7, [a,b].join(' vs '));
    bodies.forEach(({x,y,z,U,tip,angle,concealed},i) => {
      assert(concealed && tip===180);
      const seat = Math.floor(i/34), level = i%2;
      close(angle,-90*seat);
      close(z, U*T*(.5+level));
      if (i%34>=2) close(Math.hypot(x-bodies[i-2].x,y-bodies[i-2].y), U);
      const box = projectStack(layout.wall,seat,Math.floor(i%34/2));
      assert(box.x>=0 && box.y>=73-1e-7 && box.x+box.w<=1024 && box.y+box.h<=615+1e-7);
      const w = U*(seat%2 ? A : 1)/2, h = U*(seat%2 ? 1 : A)/2;
      for (const d of [1-level,2-level]) {
        box.layers[d].forEach(([a,b],j) => {
          const [px,py] = project(model,x+(j===1 || j===2 ? w : -w), y+(j<2 ? -h : h), (2-d)*T*U);
          close(px,(box.x+a)*scale);
          close(py,(box.y+b)*scale);
        });
      }
    });
  }
});

test('parallel construction advances all four runs together and never reveals the break early', () => {
  const {layout,model} = table(27,1.34,.76,.8);
  for (const direction of ['clockwise','counterclockwise']) for (const count of [3,4]) {
    const {felt,layer} = surface();
    const draw = wallPainter(layer,{start:5,direction});
    const players = Array(count).fill({});
    let previous = new Set();
    for (let i=0; i<=17; i++) {
      draw({players,dora:['s3'],remaining:count===4?122:94,parallel:true,built:4*i});
      const tiles = wallTiles(felt,layout,model);
      const slots = new Set(tiles.map(t=>t.seat+'/'+t.slot));
      assert(previous.isSubsetOf(slots));
      assert.equal(tiles.filter(t=>!t.tip).length,Number(i===17));
      if (i===17) assert.equal(slots.size,count===4?136:108);
      for (const seat of [0,1,2,3]) {
        const n = tiles.filter(t=>t.seat===seat).length;
        assert(count===4 ? n===2*i : n<=2*i);
      }
      previous = slots;
    }
  }
});

test('sanma builds only the 54 occupied stacks, then deals from the live end', () => {
  const {layout,model} = table(27,1.34,.76,.8);
  for (const direction of ['clockwise','counterclockwise']) {
    const {felt,layer} = surface();
    const draw = wallPainter(layer,{start:66,direction});
    const players = [{},{},{}], dora = ['s3'];
    let previous = new Set();
    for (const built of [0,7,14,20,27,34,41,47,54]) {
      draw({players,dora,remaining:94,built});
      const pieces = wallTiles(felt,layout,model);
      assert.equal(pieces.length,built*2);
      assert.equal(pieces.filter(t=>!t.tip).length,Number(built===54));
      const positions = new Set(pieces.map(t=>[t.x,t.y,t.z,t.angle].join(',')));
      assert(previous.isSubsetOf(positions));
      previous = positions;
    }
    for (const remaining of [82,70,58,55,54]) {
      draw({players,dora,remaining});
      const pieces = wallTiles(felt,layout,model);
      assert.equal(pieces.length,remaining+14);
      assert.deepEqual(pieces.filter(t=>!t.tip).map(t=>t.code),dora);
    }
  }
});

test('public draw, replacement and indicator changes never relocate remaining wall tiles', () => {
  const {layout,model} = table(27,1.34,.76,.8);
  const dora = ['m0','s8','z5','p3','z7'];
  for (const start of [0,17,34,51]) for (const direction of ['clockwise','counterclockwise']) {
    const {felt,layer} = surface();
    const draw = wallPainter(layer,{start,direction});
    let previous;
    for (let left=70; left>=0; left--) {
      const replacements = Math.min(4,70-left);
      draw({remaining:left,replacements,dora:dora.slice(0,1+replacements)});
      const pieces = wallTiles(felt,layout,model);
      assert.equal(pieces.length,left+14);
      assert.deepEqual(pieces.filter(t=>!t.tip).map(t=>t.code).sort(),dora.slice(0,1+replacements).sort());
      const positions = new Set();
      for (const tile of pieces) {
        if (tile.concealed) assert.equal(tile.code,'_');
        else assert.equal(tile.z,tile.U*model.T*1.5);
        const key = [tile.x,tile.y,tile.z,tile.angle].join(',');
        assert(!previous || previous.has(key));
        positions.add(key);
      }
      previous = positions;
    }
  }
  assert.deepEqual(wallTiles(null,{},model),[]);
});
