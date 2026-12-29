import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desktopLayout, riverPieces } from '../src/desktop-layout.js';
import { alignAt, discardDuration, liftAt, rackSwapAt } from '../src/discard-motion.js';
import { resolveRendering } from '../src/games/render-options.js';
import { footprint } from '../src/games/wall-projection.js';
import { turnPose } from '../src/physical/rack.js';
import { bounds, corners, flightProgress, landingZone, planCallPause, planRelease, project, separate, unproject } from '../src/physical/flight.js';

test('standard and slow turns show the full throw, fast play respects its deadline', () => {
  assert.equal(discardDuration(380),300);
  assert.equal(discardDuration(195),300);
  assert.equal(discardDuration(55),55);
  assert.equal(discardDuration(0),0);
  assert.equal(discardDuration(195,140),140);
  assert.equal(discardDuration(55,80),55);
});

// Independently sampled 3D study D. Each row is elapsed ms, table travel,
// centre height in mm and tilt in degrees. The actual racks can touch, so
// the first fraction of a millimetre of horizontal movement is deferred.
test('the 16 reference throws arrive exactly one thickness above the destination in motion', () => {
  const model = {U:21,T:16/21,A:28/21,camera:{cx:500,cy:500,pitch:31,f:1400}};
  const samples = [
    [0,0,14,-90], [25,0,20.10614356,-89.98078531],
    [60,.00014941,45.08385521,-83.49556265], [72.6,.00351605,48.72022993,-76.97685488],
    [100,.04338630,48.30229692,-56.01162417], [150,.27059680,43.91531390,-14.14068042],
    [225,.73679298,34.91399273,0], [260.625,.94943844,30.77874710,0],
    [270,.98669727,29.19463468,0], [279.375,1,24,0], [290,1,14.35687679,0],
    [299,1,8.02209924,0], [300,1,8,0],
  ];
  for (const seat of [0,1,2,3]) {
    const angle = -90*seat;
    const at = (a,b,z,tip) => {
      const [x,y] = [[a,b],[b,-a],[-a,-b],[-b,a]][seat];
      return {seat,x:x*21,y:y*21,z,tip,angle};
    };
    for (const [n,...slots] of [[0,8,10,4,6],[4,3,4,2,5],[9,13,13,13,13],[16,5,4,6,3]]) {
      const slot = slots[seat];
      const source = at(-6.54+1.013*slot+(slot===13?.27:0),10.1,14,-90);
      const tile = at((n%6-2.5)*1.043,4.17+1.39*Math.floor(n/6),8,0);
      const path = planRelease(model,source,tile);
      for (const [ms,travel,z,tip] of samples) {
        const p = path(ms/300);
        const tolerance = ms===60 || ms===72.6 ? .06 : .00001;
        for (const k of ['x','y'])
          assert(Math.abs(p[k]-source[k]-(tile[k]-source[k])*travel)<tolerance,seat+' / '+ms+' / '+k);
        assert(Math.abs(p.z-z)<tolerance && Math.abs(p.tip-tip)<.00001);
      }
      for (let i=0;i<=300;i++) {
        const t=i/300, p=path(t);
        const bottom = Math.min(...corners(model,p).map(q=>q[2]));
        if (t>=rackSwapAt && t<=alignAt) assert(bottom>=16-1e-6);
        if (t>=alignAt) assert(Math.hypot(p.x-tile.x,p.y-tile.y)<1e-8);
      }
      const speed=(path(alignAt-.0001).z-path(alignAt+.0001).z)/.06;
      assert(speed>.82 && speed<.83, 'no hover above the landing');
    }
  }
});

test('a call offer keeps contact, orientation and neighbours fixed through the final slide', () => {
  const model = {U:32,T:.72,A:1.34,camera:{cx:512,cy:330,pitch:31,f:1450,zOrigin:11.52}};
  for (let seat=0; seat<4; seat++) for (const sideways of [true,false]) {
    const tile = Object.freeze({x:0,y:0,z:model.camera.zOrigin,angle:-90*(seat+Number(sideways)),seat,sideways});
    const {rest,slide} = planCallPause(model,[tile],tile,()=>true);
    assert.equal(slide(0),rest);
    assert.equal(slide(1),tile);
    for (const t of [0,1]) {
      const start = slide(t), next = slide(t ? .999 : .001);
      assert(Math.hypot(start.x-next.x,start.y-next.y)<1e-6, 'slide must start and end at rest');
    }
    assert(Math.hypot(rest.x,rest.y)>.3*model.U);
    for (let i=0;i<=40;i++) {
      const p=slide(i/40);
      assert.equal(p.z,tile.z);
      assert.equal(p.angle,tile.angle);
      assert(Math.hypot(p.x,p.y)<=Math.hypot(rest.x,rest.y));
    }
    const gap = (sideways ? 1 : model.A) + .05;
    const previous={...tile,x:rest.x*gap/.32,y:rest.y*gap/.32};
    assert(separate(model,previous,tile));
    assert.equal(planCallPause(model,[tile,previous],tile,()=>true),null);
    assert.equal(planCallPause(model,[tile],tile,()=>false),null);
  }
});

test('the vertical drop and call offer clear an inner kan even when the standing hand is clear', () => {
  // 1144 × 582, left seat, discard 17. Reproduce the hit on the last
  // tile of the inner kan. Coordinates are in backing pixels.
  const model = {W:1024,H:411,U:24.168,T:.785714,A:1.345,
    camera:{cx:512,cy:220.425,f:1457.778,pitch:26,stretchY:.9,zOrigin:9.495}};
  const source = {seat:3,U:21.483,x:-269.068,y:-143.228,z:14.447,angle:-270,tip:-90};
  const meld = {...source,x:-238.384,y:33.662,z:8.44,tip:0};
  const tile = {seat:3,x:-176.396,y:23.606,z:model.camera.zOrigin,angle:90};
  const zone = racks => landingZone({layout:{},model},racks);
  const release = end => planRelease(model,source,end,{lift:.36,obstacles:[meld]});
  const kan = corners(model,meld);
  // Test the 3D bodies independently of the projected planning bounds.
  function clear(pose) {
    const body = corners(model,pose);
    return [0,1,2].some(i =>
      Math.max(...body.map(p=>p[i])) <= Math.min(...kan.map(p=>p[i])) ||
      Math.min(...body.map(p=>p[i])) >= Math.max(...kan.map(p=>p[i])));
  }
  const offer = planCallPause(model,[tile],tile,zone([meld,source]));
  assert(offer, 'there is room for the call pause');
  for (const path of [release(tile),release(offer.rest),offer.slide])
    for (let i=0;i<=200;i++) assert(clear(path(i/200)), 'kan contact at '+i/200);
});

test('Fly over a crowded river without disturbing any of the 27 settled poses', () => {
  const opts = resolveRendering({mode:'physical',camera:{pitch:31,focal:1.3}});
  const layout = desktopLayout(1024,625,{layout:'side-lanes',tile:30,axis:135,reach:40,
    center:333,near:73,hubW:174,hubH:128,farAxis:35,across:{reach:40},cameraGap:5,
    wall:{deep:true,top:73,bottom:615,mid:354,x:166,unit:38}},
  {inset:10,width:44,height:108},opts);
  const model = {W:1024,H:625,scale:1,U:layout.width,T:layout.thickness,A:layout.aspect,
    camera:{cx:512,cy:layout.cy,f:layout.focal,pitch:31,stretchY:layout.stretchY,zOrigin:layout.width*layout.thickness/2}};
  const inside = landingZone({layout,model},[]);
  const {unit,aspect,y} = layout.wall;
  const wallTop = 2*unit*model.T;
  const obstacles = [0,1,2,3].flatMap(run => Array.from({length:17},(_,i)=>{
    const [l,t,r,b] = footprint(run,i,aspect);
    return {x:unit*(l+r-17-aspect)/2, y:y+unit*(t+b)/2, z:wallTop*.75,
      U:unit, tip:180, angle:-run*90};
  }));
  const inner = unit*(17-aspect)/2;
  const wallCenter = y+unit*(17+aspect)/2;
  for (const seat of [0,1,2,3]) {
    const poses = riverPieces(layout,seat,4).map(({center:[x,y],u,sideways}) =>
      Object.freeze({seat,x,y,z:model.camera.zOrigin,angle:Math.atan2(u[1],u[0])*180/Math.PI,sideways}));
    const placed = [];
    const a = -seat*Math.PI/2;
    const source = {x:-380*Math.sin(a),y:380*Math.cos(a),seat,angle:-90*seat,tip:-90,z:model.U*model.A/2};
    for (const tile of poses) {
      const path = planRelease(model,source,tile,{obstacles,farWallY:y});
      for (let j=0;j<=200;j++) {
        const t=j/200, p=path(t);
        const body = corners(model,p);
        const bottom = Math.min(...body.map(q=>q[2]));
        // While passing through wall height, every corner must still
        // be outside the wall or already inside its inner perimeter.
        if (bottom<wallTop) {
          const distances = body.map(([x,y])=>Math.max(Math.abs(x),Math.abs(y-wallCenter)));
          assert(Math.min(...distances)>=inner+aspect*unit || Math.max(...distances)<=inner,
            'wall overlap '+[seat,placed.length+1,t]);
        }
        if (t>=rackSwapAt && bottom<2*tile.z-1e-6) {
          // The lifted tile can project over the far wall. Its footprint
          // on the felt must already be the final, reserved one.
          assert(inside(bounds(model,{...p,z:tile.z})));
          assert(placed.every(q=>separate(model,p,q)));
          assert(Math.abs(Math.sin((p.angle-tile.angle)*Math.PI/180))<1e-6);
        }
      }
      assert.equal(path(1),tile);
      placed.push(tile);
    }
    assert.equal(placed.length,27);
  }
});

test('standing release crosses both tiers before descent and keeps the contact clock', () => {
  const model = {U:32,T:.72,A:1.34,camera:{cx:512,cy:330,pitch:31,f:1450,zOrigin:11.52}};
  const wall = 2*38*model.T;
  for (let seat=0;seat<4;seat++) for (const sideways of [false,true]) {
    const angle = 0-90*seat, a = angle*Math.PI/180;
    const xy = (along,across) => ({ x:along*Math.cos(a)-across*Math.sin(a), y:along*Math.sin(a)+across*Math.cos(a) });
    const source = { ...xy(174,355),seat,U:26,z:26*model.A/2,angle,tip:-90 };
    const tile = { ...xy(-80,125),seat,z:model.camera.zOrigin,angle:angle-(sideways?90:0),sideways };
    const stacks = Array.from({length:17},(_,i)=>({...xy(38*(i-8),240),angle,z:.75*wall,U:38,tip:180}));
    const release = planRelease(model,source,tile,{obstacles:stacks});
    assert.equal(release(0),source);
    assert.equal(release(1),tile);
    assert(Math.abs(release(alignAt).z-tile.z-model.U*model.T)<1e-6);
    const bottom = t => Math.min(...corners(model,release(t)).map(p=>p[2]));
    assert.ok(Math.abs(bottom(0))<1e-7);
    for (let j=1;j<200;j++) {
      const t=j/200;
      assert.ok(bottom(t)>0, 'early contact '+seat+' / '+t);
      const depth = corners(model,release(t)).map(([x,y])=>y*Math.cos(a)-x*Math.sin(a));
      if (Math.min(...depth)<240+19*model.A && Math.max(...depth)>240-19*model.A)
        assert.ok(bottom(t)>wall,'wall at '+seat+' / '+t);
      if (t<.18) assert.equal(release(t).angle,source.angle);
    }
    assert.ok(Math.abs(bottom(1))<1e-7);
    for (const t of [.21,.25,.682,alignAt,1]) {
      const left=corners(model,release(t-1e-6)),right=corners(model,release(t));
      left.forEach((p,i)=>p.forEach((value,j)=>assert.ok(Math.abs(value-right[i][j])<.005)));
    }
  }
});

test('the carry is straight and joins the drop without a velocity step', () => {
  const model = {U:32,T:.72,A:1.34,camera:{cx:512,cy:430,pitch:31,f:1450,zOrigin:11.52}};
  for (const seat of [0,1,2,3]) for (const sideways of [false,true]) {
    const angle = -90*seat, a = angle*Math.PI/180;
    const source = { x:-355*Math.sin(a), y:355*Math.cos(a), seat, U:26, z:26*model.A/2, angle, tip:-90 };
    const tile = { x:-125*Math.sin(a)+160*Math.cos(a), y:125*Math.cos(a)+160*Math.sin(a),
      seat, z:model.camera.zOrigin, angle:angle-(sideways?90:0) };
    const release = planRelease(model,source,tile);
    for (let j=0;j<=200;j++) {
      const p=release(j/200);
      const cross=(p.x-source.x)*(tile.y-source.y)-(p.y-source.y)*(tile.x-source.x);
      assert(Math.abs(cross)<1e-6);
      if (j/200<=liftAt) assert.equal(p.x,source.x);
    }
    // Check incoming and outgoing velocities on every corner, including
    // rotation. At the old .60 splice the change exceeded 9 tile widths
    // per throw duration, and the tile stopped at .18 and .45.
    const dt = .001;
    const at = j => corners(model,release(j*dt));
    let before = at(-1), now = at(0);
    for (let j=0; j<=1000; j++) {
      const after = at(j+1);
      for (let i=0;i<8;i++) {
        const difference = now[i].map((v,k)=>after[i][k]+before[i][k]-2*v);
        assert(Math.hypot(...difference)/(dt*model.U)<1, 'speed step at '+j*dt);
      }
      if (j>=180 && j<=975) {
        const l=release((j-1)*dt), r=release((j+1)*dt);
        assert(Math.hypot(r.x-l.x,r.y-l.y,r.z-l.z)/(2*dt*model.U)>1, 'stopped in flight at '+j*dt);
      }
      before=now;
      now=after;
    }
  }
});

test('slow authored easing still clears the human rack before the slot refills', () => {
  const model = {U:32,T:.785714,A:1.345,camera:{cx:512,cy:330,pitch:26,f:1450,zOrigin:12.5714}};
  const tile = {seat:0,x:30,y:115,z:model.camera.zOrigin,angle:0};
  const slow = {ease:t=>t*t};
  const raw = alignAt*slow.ease(rackSwapAt/alignAt);
  assert.equal(flightProgress(rackSwapAt,0,slow,false),raw, 'opponents share the eased clock');
  for (const lean of [0,38,56]) {
    const source = {seat:0,x:0,y:315,angle:0,...turnPose(model,false,0,lean)};
    const release = planRelease(model,source,tile);
    const top = Math.max(...corners(model,source).map(p=>p[2]));
    const bottom = t => Math.min(...corners(model,release(t)).map(p=>p[2]));
    assert(bottom(raw)<top);
    const t = flightProgress(rackSwapAt,0,slow,true);
    assert(bottom(t)>top);
    assert(t-flightProgress(rackSwapAt-1e-6,0,slow,true)<1e-5);
    assert.equal(flightProgress(alignAt,t,slow,true),alignAt);
  }
});

test('close-up release projects to the selected button and the high far rack stays in frame', () => {
  const model = {U:32,T:.72,A:1.34,camera:{cx:512,cy:330,pitch:31,f:1450,zOrigin:11.52,stretchY:.86}};
  for (const [x,y] of [[52,718],[932,718],[530,718]]) {
    const uv = unproject(model,x,y,19);
    const image = project(model,...uv,19);
    assert.ok(Math.hypot(x-image[0],y-image[1])<1e-6);
  }
  const z = model.A*16;
  const [x,y] = unproject(model,600,32,z);
  const source = {x,y,z,tip:-90,seat:2,angle:-180};
  for (const row of [-60,-362]) {
    // The later approach fits when low but clipped the top during the carry.
    const tile = {x:60,y:row,z:model.camera.zOrigin,seat:2,angle:-180};
    const release = planRelease(model,source,tile);
    for (let i=0;i<100;i++) assert.ok(bounds(model,release(i/100)).y0>0);
    const wallY = y+model.U*.5;
    const limited = planRelease(model,source,tile,{farWallY:wallY});
    for (let j=0;j<=18;j++) {
      const body = corners(model,limited(j*liftAt/18));
      assert(body.every(point=>point[1]<=wallY), 'upright crossed wall before clearing it');
    }
  }
});
