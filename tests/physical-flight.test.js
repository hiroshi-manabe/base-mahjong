import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desktopLayout, riverPieces } from '../src/desktop-layout.js';
import { resolveRendering } from '../src/games/render-options.js';
import { bounds, contact, planFlight, sampleFlight, separate } from '../src/physical/flight.js';

// Table coordinates from the four 3D reference throws, sampled every 5%.
// Each row gives release x/y, final x/y/yaw, then x/y/yaw at frames
// 1, 6, 15, 16 (contact), 17 and 19. Seat 1 discards a dora.
const reference = [
  [[0,310],[57.6826,215.67938,-1.55781],
    [26.21947,302.23716,1.28137],[57.6826,249.66702,-.71345],[57.6826,218.12336,-1.50241],
    [57.6826,217.16989,-1.52411],[57.6826,216.47994,-1.53974],[57.6826,215.76092,-1.55597]],
  [[356,-24],[243.7819,-85.83348,-88.31404],
    [351.0782,-41.45584,-91.02645],[315.2289,-82.88645,-89.7744],[262.57953,-85.83348,-88.64153],
    [258.39388,-85.83348,-88.56613],[254.44253,-85.83348,-88.49632],[247.15535,-85.83348,-88.37081]],
  [[0,-353],[-96.15122,-269.85487,-181.05186],
    [-49.53419,-346.15693,-178.46319],[-96.15122,-299.81552,-180.282],[-96.15122,-272.00928,-181.00135],
    [-96.15122,-271.16878,-181.02113],[-96.15122,-270.56058,-181.03538],[-96.15122,-269.92675,-181.05018]],
  [[-356,-24],[-245.6376,68.90437,-269.36533],
    [-346.91688,20.82729,-272.37153],[-285.40576,81.3012,-270.25936],[-248.49725,71.12851,-269.42399],
    [-247.38161,68.90437,-269.40102],[-246.57432,68.90437,-269.38447],[-245.73301,68.90437,-269.36728]],
];

test('Release, lift, contact and settlement match the reference on all sides', () => {
  assert.equal(contact, .8);
  const close = (v,expected)=>assert.ok(Math.abs(v-expected)<.000025, [v,expected].join(' vs '));
  reference.forEach(([[sx,sy],[x,y,angle],...samples], seat) => {
    const tile = {seat,x,y,angle,z:13.406703802};
    const pose = i=>sampleFlight(tile,{x:sx,y:sy},i/20,.3*36.1786,seat===1);
    close(pose(0).x,sx);
    close(pose(0).y,sy);
    close(pose(0).z,24.26028);
    samples.forEach(([px,py,a],i)=>{
      const p = pose([1,6,15,16,17,19][i]);
      close(p.x,px);
      close(p.y,py);
      close(p.angle,a);
      close(p.z,[25.48979,27.82161,15.99291,tile.z,tile.z,tile.z][i]);
    });
    assert.equal(pose(20),tile);
  });
});

test('Shorten crowded throws without disturbing any of the 27 settled poses', () => {
  const opts = resolveRendering({mode:'physical',camera:{pitch:31,focal:1.3}});
  const layout = desktopLayout(1024,625,{layout:'side-lanes',tile:30,axis:135,reach:40,
    center:333,near:73,hubW:174,hubH:128,farAxis:35,across:{reach:40},cameraGap:5,
    wall:{deep:true,top:73,bottom:615,mid:354,x:166,unit:38}},
  {inset:10,width:44,height:108},opts);
  const model = {U:layout.width,T:layout.thickness,A:layout.aspect,
    camera:{cx:512,cy:layout.cy,f:layout.focal,pitch:31,stretchY:layout.stretchY,zOrigin:layout.width*layout.thickness/2}};
  const {wall} = layout;
  function inside({x0,x1,y0,y1}) {
    const inset = Math.max(wall.inside(y0),wall.inside(y1));
    return x0>=inset && x1<=1024-inset && y0>=wall.far && y1<=wall.near;
  }
  for (const seat of [0,1,2,3]) {
    const poses = riverPieces(layout,seat,4).map(({center:[x,y],u,sideways}) =>
      Object.freeze({seat,x,y,z:model.camera.zOrigin,angle:Math.atan2(u[1],u[0])*180/Math.PI,sideways}));
    const placed = [];
    let animated = 0;
    for (const tile of poses) {
      const path = planFlight(model,[...placed,tile],tile,opts.motion,false,inside);
      if (path) {
        for (let j=0;j<=80;j++) {
          const p = path(j/80);
          assert(inside(bounds(model,p)));
          assert(placed.every(q=>separate(model,p,q)));
          if (tile.sideways) assert.equal(p.angle,tile.angle);
        }
        assert.equal(path(1),tile);
        animated++;
      }
      placed.push(tile);
    }
    assert.equal(placed.length,27);
    assert( animated>=18, 'seat '+seat+' animated '+animated );
    assert.equal(planFlight(model,placed,placed.at(-1),opts.motion,false,()=>false),null);
  }
});
