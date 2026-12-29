import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desktopLayout, riverPieces } from '../src/desktop-layout.js';
import { liftAt, rackSwapAt } from '../src/discard-origin.js';
import { resolveRendering } from '../src/games/render-options.js';
import { turnPose } from '../src/physical/rack.js';
import { bounds, contact, corners, flightProgress, landingZone, planCallPause, planFlight, planRelease, project, sampleFlight, separate, unproject } from '../src/physical/flight.js';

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

test('a call offer keeps contact, orientation and neighbours fixed through the final slide', () => {
  const model = {U:32,T:.72,A:1.34,camera:{cx:512,cy:330,pitch:31,f:1450,zOrigin:11.52}};
  const motion = {lift:.16};
  for (let seat=0; seat<4; seat++) for (const sideways of [true,false]) {
    const tile = Object.freeze({x:0,y:0,z:model.camera.zOrigin,angle:-90*(seat+Number(sideways)),seat,sideways});
    const {rest,flight,slide} = planCallPause(model,[tile],tile,motion,false,()=>true);
    assert.equal(flight(1),rest);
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
    assert.equal(planCallPause(model,[tile,previous],tile,motion,false,()=>true),null);
    assert.equal(planCallPause(model,[tile],tile,motion,false,()=>false),null);
  }
});

test('the low approach and call offer clear an inner kan even when the standing hand is clear', () => {
  // 1144 × 582, left seat, discard 17. Reproduce the hit on the last
  // tile of the inner kan. Coordinates are in backing pixels.
  const model = {W:1024,H:411,U:24.168,T:.785714,A:1.345,
    camera:{cx:512,cy:220.425,f:1457.778,pitch:26,stretchY:.9,zOrigin:9.495}};
  const source = {seat:3,U:21.483,x:-269.068,y:-143.228,z:14.447,angle:-270,tip:-90};
  const meld = {...source,x:-238.384,y:33.662,z:8.44,tip:0};
  const tile = {seat:3,x:-176.396,y:23.606,z:model.camera.zOrigin,angle:90};
  const motion = {lift:.36};
  const zone = racks => landingZone({layout:{},model},racks);
  const release = flight => planRelease(model,source,flight,model.U*model.T,false);
  const kan = corners(model,meld);
  // Test the 3D bodies independently of the projected planning bounds.
  function clear(pose) {
    const body = corners(model,pose);
    return [0,1,2].some(i =>
      Math.max(...body.map(p=>p[i])) <= Math.min(...kan.map(p=>p[i])) ||
      Math.min(...body.map(p=>p[i])) >= Math.max(...kan.map(p=>p[i])));
  }
  const unchecked = planFlight(model,[tile],tile,motion,false,zone([source]));
  // The carry is now higher at this point. Probe the actual unchecked
  // low leg, with no lift from the preceding release to mask the hit.
  assert(!clear(unchecked(.2)), 'the unchecked low path must exercise the collision');
  const inside = zone([meld,source]);
  const direct = planFlight(model,[tile],tile,motion,false,inside);
  const offer = planCallPause(model,[tile],tile,motion,false,inside);
  assert(direct && offer, 'there is room for a shorter approach and a call pause');
  for (const path of [release(direct),release(offer.flight),offer.slide])
    for (let i=0;i<=200;i++) assert(clear(path(i/200)), 'kan contact at '+i/200);
});

test('Shorten crowded throws without disturbing any of the 27 settled poses', () => {
  const opts = resolveRendering({mode:'physical',camera:{pitch:31,focal:1.3}});
  const layout = desktopLayout(1024,625,{layout:'side-lanes',tile:30,axis:135,reach:40,
    center:333,near:73,hubW:174,hubH:128,farAxis:35,across:{reach:40},cameraGap:5,
    wall:{deep:true,top:73,bottom:615,mid:354,x:166,unit:38}},
  {inset:10,width:44,height:108},opts);
  const model = {W:1024,H:625,scale:1,U:layout.width,T:layout.thickness,A:layout.aspect,
    camera:{cx:512,cy:layout.cy,f:layout.focal,pitch:31,stretchY:layout.stretchY,zOrigin:layout.width*layout.thickness/2}};
  const inside = landingZone({layout,model},[]);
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

test('standing release crosses both tiers before descent and keeps the contact clock', () => {
  const model = {U:32,T:.72,A:1.34,camera:{cx:512,cy:330,pitch:31,f:1450,zOrigin:11.52}};
  const wall = 2*38*model.T;
  for (let seat=0;seat<4;seat++) for (const sideways of [false,true]) {
    const angle = 0-90*seat, a = angle*Math.PI/180;
    const xy = (along,across) => ({ x:along*Math.cos(a)-across*Math.sin(a), y:along*Math.sin(a)+across*Math.cos(a) });
    const source = { ...xy(174,355),seat,U:26,z:26*model.A/2,angle,tip:-90 };
    const tile = { ...xy(-80,125),seat,z:model.camera.zOrigin,angle:angle-(sideways?90:0),sideways };
    const final = planFlight(model,[tile],tile,{lift:.3},false,()=>true);
    const release = planRelease(model,source,final,wall);
    assert.equal(release(0),source);
    assert.equal(release(1),tile);
    assert.deepEqual(release(contact),final(contact));
    const bottom = t => Math.min(...corners(model,release(t)).map(p=>p[2]));
    assert.ok(Math.abs(bottom(0))<1e-7);
    for (let j=1;j<160;j++) {
      const t=j/200;
      assert.ok(bottom(t)>0, 'early contact '+seat+' / '+t);
      if (t>=.18 && t<=.45) assert.ok(bottom(t)>wall);
      if (t<.18) assert.equal(release(t).angle,source.angle);
    }
    assert.ok(Math.abs(bottom(contact))<1e-7);
    for (const t of [.18,.45,.6,.8,1]) {
      const left=corners(model,release(t-1e-6)),right=corners(model,release(t));
      left.forEach((p,i)=>p.forEach((value,j)=>assert.ok(Math.abs(value-right[i][j])<.005)));
    }
  }
});

test('the carry keeps moving and joins the low approach without a velocity step', () => {
  const model = {U:32,T:.72,A:1.34,camera:{cx:512,cy:330,pitch:31,f:1450,zOrigin:11.52}};
  for (const seat of [0,1,2,3]) for (const bonus of [false,true]) {
    const angle = -90*seat, a = angle*Math.PI/180;
    const source = { x:-355*Math.sin(a), y:355*Math.cos(a), seat, U:26, z:26*model.A/2, angle, tip:-90 };
    const tile = { x:-125*Math.sin(a)+160*Math.cos(a), y:125*Math.cos(a)+160*Math.sin(a),
      seat, z:model.camera.zOrigin, angle };
    const final = planFlight(model,[tile],tile,{lift:.3},bonus,()=>true);
    const release = planRelease(model,source,final,2*38*model.T);
    // Cross the rack only when clear. Measure the bow in the playing
    // view, where the old carry missed its chord by at most .052 U.
    const along = seat%2 ? 'y' : 'x';
    for (let j=0;j<=18;j++) assert.equal(release(j*liftAt/18)[along],source[along]);
    const screen = t=>{
      const p = release(t);
      return project(model,p.x,p.y,p.z);
    };
    const [x,y] = screen(.24), [mx,my] = screen(.37), [ex,ey] = screen(.45);
    const bow = Math.abs((mx-x)*(ey-y)-(my-y)*(ex-x))/Math.hypot(ex-x,ey-y);
    assert(bow>.25*model.U && bow<model.U, 'carry curvature, seat '+seat);
    assert(release(.37).z>release(.24).z && release(.37).z>release(.45).z);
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
      if (j>=180 && j<=620) {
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
  const raw = contact*slow.ease(rackSwapAt/contact);
  assert.equal(flightProgress(rackSwapAt,0,slow,false),raw, 'opponents share the eased clock');
  for (const lean of [0,38,56]) {
    const source = {seat:0,x:0,y:315,angle:0,...turnPose(model,false,0,lean)};
    const release = planRelease(model,source,()=>tile,model.U*model.T,false);
    const top = Math.max(...corners(model,source).map(p=>p[2]));
    const bottom = t => Math.min(...corners(model,release(t)).map(p=>p[2]));
    assert(bottom(raw)<top);
    const t = flightProgress(rackSwapAt,0,slow,true);
    assert(bottom(t)>top);
    assert(t-flightProgress(rackSwapAt-1e-6,0,slow,true)<1e-5);
    assert.equal(flightProgress(contact,t,slow,true),contact);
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
    const final = planFlight(model,[tile],tile,{lift:.3},false,()=>true);
    assert(bounds(model,final(0)).y0>0);
    const release = planRelease(model,source,final,32*model.T,false);
    for (let i=0;i<100;i++) assert.ok(bounds(model,release(i/100)).y0>0);
    const wallY = y+model.U*.5;
    const limited = planRelease(model,source,final,2*model.U*model.T,true,wallY);
    for (let j=0;j<=18;j++) {
      const body = corners(model,limited(j*liftAt/18));
      assert(body.every(point=>point[1]<=wallY), 'upright crossed wall before clearing it');
    }
  }
});
