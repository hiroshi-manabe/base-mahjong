import test from 'node:test'
import assert from 'node:assert/strict'
import { dimensions, radians, extent, project } from '../scripts/rack-study/plan.mjs'
import { solidScene, measure, tileProjection } from '../scripts/level2-study/solid-scene.mjs'
import { scenes, makeScene, meldScene } from '../scripts/level2-study/scene-data.mjs'
import { angles, shapes, seams, cameraRegion, detail } from '../scripts/level2-study/shape-models.mjs'
import { spritePlan } from '../scripts/level2-study/shape-pseudo.mjs'

const {aspect:H,thickness:T,roll:R} = dimensions
const eps = 1e-6

// The only tilted solids are the front rack. Test their larger plan
// envelopes too, to reject interpenetration regardless of elevation.
function body(tile, unit) {
  const a = radians(tile.lean)
  const standing = tile.pose==='standing'
  const depth = standing ? H*Math.sin(a)+T*Math.cos(a) : H
  const z = standing ? (H/2-R)*Math.cos(a)+(T/2-R)*Math.sin(a)+R : T/2
  return {...tile, depth:depth*unit, halfHeight:z*unit}
}

function separate(a,b,unit) {
  if (Math.abs(b.z-a.z)+eps >= a.halfHeight+b.halfHeight) return true
  const span = (t,axis) => t.lean
    ? (Math.abs(Math.cos(radians(axis-t.angle)))*unit + Math.abs(Math.sin(radians(axis-t.angle)))*t.depth)/2
    : extent({...t,type:t.pose,width:unit},axis)
  return [a.angle,b.angle,a.angle+90,b.angle+90].some(axis=>{
    const d = (a.x-b.x)*Math.cos(radians(axis))+(a.y-b.y)*Math.sin(radians(axis))
    return Math.abs(d)+eps >= span(a,axis)+span(b,axis)
  })
}

test('one scale for 136 solids, supported on the felt or a lower tile, without penetration',()=>{
  for (const fixture of [...scenes,meldScene]) for (const lean of [0,38]) {
    const model = solidScene(makeScene(fixture).state,lean)
    const {unit,tiles} = model
    assert.equal(tiles.length,136)
    assert.equal(tiles.filter(t=>t.kind==='wall').length,fixture.remaining+14)
    assert.deepEqual(tiles.filter(t=>t.kind==='wall' && t.pose==='up').map(t=>t.code),['s2'])
    const bodies = tiles.map(t=>body(t,unit))
    for (const [i,a] of bodies.entries()) {
      if (Math.abs(a.z-a.halfHeight)>eps) {
        assert.equal(a.kind,'wall')
        assert(bodies.some(b=>b.x===a.x && b.y===a.y && b.angle===a.angle &&
          b.kind==='wall' && Math.abs(a.z-b.z-T*unit)<eps))
      }
      for (let j=0;j<i;j++) {
        const b = bodies[j]
        if (!separate(a,b,unit)) assert.fail(fixture.name+' '+JSON.stringify([a,b]))
      }
    }
    for (const [key,[x,y,w,h]] of Object.entries(measure(model))
      .filter(([,box])=>Array.isArray(box))) {
      assert(x>0 && y>0 && x+w<1024 && y+h<726,fixture.name+' '+key)
    }
  }
})

test('only player hand pitch changes between views, the camera is fitted to the walls',()=>{
  const state = makeScene(scenes[0]).state
  const upright = solidScene(state), leaning = solidScene(state,38)
  const fixed = s=>s.tiles.filter(t=>!(t.kind==='rack' && t.seat===0))
  assert.deepEqual(fixed(upright),fixed(leaning))
  assert.deepEqual(upright.camera,leaning.camera)
  const a = measure(upright), b = measure(leaning)
  for (const [key,target] of [['wall0',[603,538,293,81]],['wall2',[536,72,234,70]]])
    assert(target.every((n,i)=>Math.abs(a[key][i]-n)<=6),key)
  assert(b.frontFace>52 && b.crown<14 && a.frontFace<28 && a.crown>29)
  assert(Math.abs(b.rack0[2]-a.rack0[2])<3)
})

test('the tilted hand rests on its rounded edge without moving the rack, melds or camera',()=>{
  const state = makeScene(meldScene).state
  const upright = solidScene(state)
  assert.deepEqual(solidScene(state,38),solidScene(state,{playerHandTilt:38}))
  for (const tileShape of shapes) for (const playerHandTilt of new Set([0, ...angles, 37.625, 90])) {
    const model = solidScene(state,{tileShape,playerHandTilt,polish:1})
    const {corner,roll,drop} = tileShape
    assert.deepEqual(model.dimensions,{...dimensions,corner,roll,drop})
    assert.equal(model.polish,1)
    assert.deepEqual(model.camera,upright.camera)
    assert.equal(model.unit,upright.unit)

    // Sample the lower quarter ellipse independently of the support formula.
    const a = radians(playerHandTilt)
    let reach = 0
    for (let i=0;i<=4096;i++) {
      const p = i*Math.PI/8192
      const along = H/2-roll+roll*Math.cos(p)
      const across = T/2-drop+drop*Math.sin(p)
      reach = Math.max(reach,along*Math.cos(a)+across*Math.sin(a))
    }
    assert.equal(model.tiles.length,upright.tiles.length)
    for (const [i,base] of upright.tiles.entries()) {
      const t = model.tiles[i]
      const front = base.kind==='rack' && base.seat===0
      assert.deepEqual({...t,z:base.z},front ? {...base,lean:playerHandTilt} : base)
      const gap = t.z-(front ? reach*model.unit : base.z)
      assert(Math.abs(gap)<eps,`${tileShape.id} at ${playerHandTilt}°, tile ${i} has gap ${gap}`)
    }
  }
})

test('invalid tilt, edge radii and polish are rejected before rendering',()=>{
  const {state} = makeScene(scenes[0])
  for (const playerHandTilt of [-.01,90.01,NaN,Infinity,'38',null])
    assert.throws(()=>solidScene(state,{playerHandTilt}),RangeError)
  for (const tileShape of [{corner:.5},{corner:NaN},{roll:0},{roll:.11,corner:.1},
    {roll:Infinity},{drop:0},{drop:T/2},{drop:NaN},{backRoll:.4},{backDrop:0},{backDrop:T/2},
    {endRoll:.4},{endDrop:T/2},{roll:.1,endRoll:.11,corner:.11}])
    assert.throws(()=>solidScene(state,{tileShape}),RangeError)
  for (const polish of [-.1,1.1,NaN])
    assert.throws(()=>solidScene(state,{polish}),RangeError)
})

test('a tighter face leaves the backing, support and touching row positions unchanged',()=>{
  const state = makeScene(meldScene).state
  const models = seams.map(tileShape=>solidScene(state,{tileShape,playerHandTilt:38,touching:true}))
  const [same,tight,ends] = models
  assert.deepEqual(tight.tiles,same.tiles)
  assert.deepEqual(ends.tiles,same.tiles)
  assert.equal(ends.dimensions.roll,tight.dimensions.roll)
  assert.equal(ends.dimensions.endRoll,same.dimensions.roll)
  assert.equal(ends.dimensions.endDrop,same.dimensions.drop)
  assert(tight.dimensions.roll<same.dimensions.roll)
  assert(tight.dimensions.drop<same.dimensions.drop)
  assert.equal(tight.dimensions.backRoll,same.dimensions.roll)
  assert.equal(tight.dimensions.backDrop,same.dimensions.drop)
  const {unit,tiles} = tight
  for (let seat=0;seat<4;seat++) for (const kind of ['rack','meld','river']) {
    const row = tiles.filter(t=>t.kind===kind && t.seat===seat)
    assert(row.length>=3)
    for (let i=1;i<row.length;i++) {
      const a = row[i-1], b = row[i]
      const sideways = t=>t.angle!==-90*seat
      const span = sideways(a)||sideways(b) ? (1+H)/2 : 1
      const delta = seat%2 ? a.y-b.y : a.x-b.x
      assert(Math.abs(Math.abs(delta)/unit-span)<eps)
    }
  }
})

test('the enlarged detail samples the same camera rays as the full table',()=>{
  const model = solidScene(makeScene(meldScene).state,{playerHandTilt:38})
  const [x,y,w,h] = detail
  const crop = cameraRegion(model,detail,4)
  assert.deepEqual([crop.width,crop.height,crop.sampleScale],[w*4,h*4,4])
  assert.equal(crop.unit,model.unit)
  assert.deepEqual(crop.tiles,model.tiles)
  for (const t of model.tiles) {
    const [u,v] = tileProjection(model,t)(1,-1,1)
    const [cu,cv] = tileProjection(crop,t)(1,-1,1)
    assert(Math.abs(cu-(u-x))<eps && Math.abs(cv-(v-y))<eps)
  }
})

test('sprite sorting preserves shell and face assignments and paints each wall stack bottom up',()=>{
  const playerHandTilt = 37.625
  const model = solidScene(makeScene(meldScene).state,{playerHandTilt,tileShape:shapes[1]})
  // Deliberately supply the upper tiles before their supports.
  model.tiles.reverse()
  const atlas = {tiles:model.tiles.map((_,i)=>({sx:i}))}
  assert.throws(()=>spritePlan(model,{tiles:atlas.tiles.slice(1)}),/Incomplete shell atlas/)
  const plan = spritePlan(model,atlas)
  assert.equal(plan.length,model.tiles.length)
  assert.equal(new Set(plan.map(s=>s.id)).size,model.tiles.length)
  const pitch = radians(model.camera.pitch)
  const camera = {...model.camera,c:Math.sin(pitch),s:Math.cos(pitch)}
  const lower = new Set()
  for (const {id,cell,code,matrix,foot} of plan) {
    const t = model.tiles[id]
    assert.deepEqual(cell,atlas.tiles[id])
    assert.equal(code,t.code)
    assert(matrix.every(Number.isFinite))
    if (t.kind==='rack' && t.seat===0) {
      const a = radians(playerHandTilt), d = T*model.unit/2
      const [u,v] = project(camera,t.x,t.y+d*Math.cos(a),t.z+d*Math.sin(a))
      assert(Math.abs(matrix[4]-u)<eps && Math.abs(matrix[5]-v)<eps)
    }
    if (t.kind!=='wall') continue
    const key = [t.x,t.y].join(',')
    if (t.z<model.unit*T) lower.add(key)
    else {
      assert(lower.has(key),'missing lower wall tile at '+key)
      assert.equal(foot.length,0)
    }
  }
})

test('the hand shadow lies on the cloth and gains depth as the printed face turns up',()=>{
  for (const playerHandTilt of [0,32.5,90]) {
    const model = solidScene(makeScene(scenes[0]).state,{playerHandTilt,tileShape:shapes[1]})
    const {unit, camera, tiles, dimensions:{drop,roll}} = model
    const pitch = radians(camera.pitch)
    const projector = {...camera,c:Math.sin(pitch),s:Math.cos(pitch)}
    const plan = spritePlan(model,{tiles:tiles.map(()=>({}))})
    const id = tiles.findIndex(t=>t.kind==='rack' && t.seat===0)
    const {foot} = plan.find(s=>s.id===id)
    const a = radians(playerHandTilt)
    const dx = unit/2
    const dy = unit*((H/2-roll)*Math.sin(a)+(T/2-drop)*Math.cos(a)+
      Math.hypot(roll*Math.sin(a),drop*Math.cos(a)))
    for (const [i,[x,y]] of foot.entries()) {
      const [px,py] = project(projector,tiles[id].x+(i===0||i===3?-dx:dx),
        tiles[id].y+(i<2?-dy:dy),0)
      assert(Math.hypot(x-px,y-py)<eps)
    }
  }
})
