import assert from 'node:assert/strict';
import test from 'node:test';
import { validateGame } from '../scripts/game-files.mjs';
import { fitFarHandOffset, geometryFor, publishGeometry, tableGeometry } from '../src/games/geometry-options.js';
import { desktopLayout, riverPieces } from '../src/desktop-layout.js';
import { paintOrder, riverCamera } from '../src/river-renderer.js';
import { resolveRendering } from '../src/games/render-options.js';
import { geometryContacts, registerContacts } from '../src/games/geometry-contacts.js';
import { project } from '../src/physical/flight.js';
import { wallTiles } from '../src/physical/wall.js';

const landscape = { hubY: 311, riverPitch: 36.5, rackPitch: 26.5, rackSpan: 577,
  farSpan: 666, nearRoom: 46, farAxis: 38, sideCenter: 297 };
const authored = { sideInset: 100, landscape, portrait: { aboveHub: 30, sideInset: 0 } };
const validate = geometry => validateGame({ formatVersion: 1, id:'work', title:'卓',
  players: [...'abcd'].map(id => ({ id, name:id })), table:{ geometry } });

test('geometry has bounded logical pixels and at most one orientation override', () => {
  validate(authored);
  assert.deepEqual(geometryFor(authored, false), { aboveHub:30, sideInset:0 });
  assert.deepEqual(geometryFor(authored, true), { ...landscape, sideInset:100 });
  assert.deepEqual(geometryFor(), {});
  for (const invalid of [null, [], { foo:21 }, { riverPitch:0 }, { rackPitch:121 }, { hubY:NaN },
    { aboveHub:-1 }, { sideCenter:Infinity }, { portrait:null }, { nearRoom:'10' }, { farSpan:0 },
    { landscape:{portrait:{}} }, { portrait:{ rackSpan:4100 } }])
    assert.throws(() => validate(invalid), /invalid table\.geometry/);
});

test('each felt publishes its own immutable snapshot', () => {
  const felt = {};
  publishGeometry(felt, { hubY:355 });
  const first = tableGeometry(felt);
  assert.equal(tableGeometry({}), null);
  assert.throws(() => { first.hubY = 0; });
  publishGeometry(felt, { hubY:205 });
  assert.equal(tableGeometry(felt).hubY, 205);
  assert.equal(first.hubY, 355);
});

test('far hand alignment respects both the projected rack and the CSS draw slot', () => {
  validate({ farHandOffset:512, portrait:{ farHandOffset:-512 } });
  for (const invalid of [-513,513,null,'20',Infinity,NaN])
    assert.throws(()=>validate({farHandOffset:invalid}),/table\.geometry\.farHandOffset/);
  const rack = { tile:30 };
  const frame = { halfAcross:8.115, rackPitch:25 };
  // A full CSS hand takes 440 pixels. At 510 there are 35 spare pixels
  // per end but the physical row only leaves 25 at the same axis.
  assert.equal(fitFarHandOffset(14,rack,510,1,frame),14);
  assert.equal(fitFarHandOffset(-100,rack,510,1,frame),-24);
  assert.equal(fitFarHandOffset(100,rack,470,1,frame),14);
  assert.equal(fitFarHandOffset(-100,rack,440,1),0);
  assert.equal(fitFarHandOffset(10,{...rack,sanma:true},510,1),0);
  assert.equal(fitFarHandOffset(undefined,rack,510,1),0);
});

test('river offsets use the screen seats and a pair of finite logical distances', () => {
  const value = {riverOffsets:{self:[512,-512],right:[0,1.5]},sanma:{riverOffsets:{left:[2,-10]}}};
  validate(value);
  const {riverOffsets} = geometryFor(value,true,true);
  assert.deepEqual(riverOffsets,{left:[2,-10]});
  assert.throws(()=>{ riverOffsets.left[0]=0; });
  for (const invalid of [null, [], {near:[1,2]}, {left:null}, {left:[1]}, {self:[0,0,0]},
    {far:['0',2]}, {right:[NaN,1]}, {left:[513,0]}, {left:[0,-513]}])
    assert.throws(()=>validate({landscape:{riverOffsets:invalid}}),/table\.geometry\.landscape\.riverOffsets/);
});

// A wall with little vertical spare space. Moving the left side up by 29 px
// would put its first discard on top of the far seat's 19th through 21st.
function offsetTable(riverOffsets, strict=false) {
  const rack = {layout:'side-lanes', tile:36, axis:135, reach:74, center:356, near:67,
    hubW:174, hubH:128, farAxis:46, farSpan:655, across:{reach:74,pair:true}, sides:{reach:74,pair:true},
    wall:{x:128,top:67,bottom:621,unit:38}, cameraGap:5,
    preferences:{hubY:326,riverPitch:38,priority:'balanced',riverOffsets,...(!strict && {policy:'overflow',
      overflow:{discards:18,against:['wall'],kans:1,kanAgainst:['wall']}})}};
  return desktopLayout(1024,625,rack,{inset:10,width:44,height:108},resolveRendering({mode:'physical',
    camera:{pitch:31,focal:1.12},tile:{aspect:1.34,thickness:.8},placement:'aligned'}));
}

test('a shifted river preserves the lens, 27 disjoint positions and the ordinary first face target', () => {
  const targets = {self:[5,-4],right:[-7,-3],far:[-1,-3],left:[8,-29]};
  const base = offsetTable();
  const layout = offsetTable(targets);
  assert.equal(layout.width,base.width);
  assert.equal(layout.cy,base.cy);
  assert.equal(layout.wall.unit,base.wall.unit);
  const model = {U:layout.width,T:layout.thickness,A:layout.aspect,scale:1,
    camera:{cx:512,cy:layout.cy,f:layout.focal,stretchY:layout.stretchY,pitch:31}};
  const face = p => project(model,p.center[0],p.center[1],model.U*model.T/2);
  for (const [seat,name] of ['self','right','far','left'].entries()) {
    const from = face(riverPieces(base,seat)[0]), to = face(riverPieces(layout,seat)[0]);
    for (const i of [0,1]) {
      assert(Math.abs(to[i]-from[i]-targets[name][i])<1e-6,name+' face');
      assert(Math.abs(layout.riverOffsets[name][i]-targets[name][i])<1e-6,name+' reported offset');
    }
  }
  assert.throws(()=>{ layout.riverOffsets.left[0]=123; });
  const strict = offsetTable(targets,true);
  assert(strict.riverOffsets.left[1]>-29,'protect the far wall before slot 19 is needed');
  const extreme = offsetTable({self:[512,-512],far:[-512,512],right:[-512,512],left:[512,-512]});
  const stack = {firstElementChild:{},children:[{},{dataset:{}}]};
  const runs = [0,1,2,3].map(run=>({dataset:{run},children:Array(17).fill(stack)}));
  const wall = {parentElement:{querySelector:()=>({querySelectorAll:()=>runs})}};
  for (const camera of [layout,strict,extreme]) {
    const felt = {};
    const zOrigin = camera.width*model.T/2;
    const scene = {model:{...model,U:camera.width,camera:{...model.camera,cy:camera.cy,
      stretchY:camera.stretchY,zOrigin}},layout:{overflow:camera.overflow,rack:{}}};
    const walls = wallTiles(wall,camera,scene.model);
    const release = registerContacts(felt,()=>scene);
    for (let turn=-1;turn<27;turn++) {
      const tiles = [0,1,2,3].flatMap(seat=>{
        const ordinary = riverPieces(camera,seat);
        return riverPieces(camera,seat,turn).map((p,i)=>{
          if (i<turn) assert.deepEqual(p.center,ordinary[i].center);
          return {kind:'river',seat,slot:i+1,x:p.center[0],y:p.center[1],z:zOrigin,
            angle:Math.atan2(p.u[1],p.u[0])*180/Math.PI};
        });
      });
      assert.equal(tiles.length,108);
      scene.tiles = tiles.concat(walls);
      const hits = geometryContacts(felt);
      for (const {a,b,permitted} of hits)
        assert(permitted && camera!==strict && a.kind==='river' && a.slot>18 && b.kind==='wall');
      if (camera===layout) assert(hits.length>0);
    }
    release();
  }
});

test('a requested pitch still reserves all 27 projected positions in every direction', () => {
  const table = { layout:'side-lanes', tile:30, axis:169, reach:62, center:297, near:46,
    hubW:296, hubH:204, farAxis:38, farSpan:666, across:{ reach:40 }, cameraGap:6 };
  const portrait = { inset:13, width:85, height:208 };
  const rendering = resolveRendering({ mode:'physical', placement:'aligned',
    camera:{ pitch:37, focal:1.05, verticalScale:.94 } });
  for (const preferences of [landscape, { hubY:0, riverPitch:23, sideInset:0 },
    { hubY:4096, riverPitch:120, sideInset:2048 }]) {
    const layout = desktopLayout(1280,607,{ ...table, preferences },portrait,rendering);
    assert(layout);
    if (preferences === landscape) assert(Math.abs(layout.riverPitch - preferences.riverPitch) < 1);
    assert(layout.riverPitch < preferences.riverPitch + .61);
    for (const seat of [0,1,2,3]) {
      for (let turn=-1; turn<27; turn++) {
        const pieces = riverPieces(layout,seat,turn);
        assert.equal(new Set(paintOrder(pieces,riverCamera(layout))).size,27);
        for (const tile of pieces) {
          const [x,y] = tile.center;
          const depth = layout.height/2;
          const k = 1/(1 + layout.convergence*(y+depth) - Math.cos(layout.pitch)*layout.thickness*layout.width/(2*layout.focal));
          assert((Math.abs(x)+depth)*k < 640);
          for (const dir of [-1,1]) {
            const dy = y + dir * (seat % 2 === Number(tile.sideways) ? layout.height : layout.width) / 2;
            const z = -dir * layout.thickness * tile.width / 2;
            const screenY = layout.cy + layout.stretchY * (dy * Math.cos(layout.pitch) - z * Math.sin(layout.pitch)) /
              (1 + layout.convergence*dy - z * Math.cos(layout.pitch)/layout.focal);
            assert(screenY > 0 && screenY < 607);
          }
        }
      }
    }
  }
});
