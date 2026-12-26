import test from 'node:test'
import assert from 'node:assert/strict'
import { edgeScene, edgeGrid, endSweep, pilot, profiles, samples, sections, project } from '../scripts/level2-study/edge-scene.mjs'
import { measureStrips, luma, errors, rank, shoulders, highlights, widthError } from '../scripts/level2-study/edge-measure.mjs'

test('3D edge study changes only the four parameters on the printed face',()=>{
  assert.equal(profiles.length,sections.length**2)
  assert.equal(new Set(profiles.map(p=>p.id)).size,profiles.length)
  assert.equal(profiles.filter(p=>p.roll===p.endRoll).length,sections.length)
  for(const sample of samples) {
    const original=edgeScene(sample,profiles[0])
    for(const profile of profiles) {
      const scene=edgeScene(sample,profile)
      for(const k of ['roll','drop','endRoll','endDrop']) {
        assert.equal(scene.dimensions[k],profile[k])
        scene.dimensions[k]=original.dimensions[k]
      }
      assert.deepEqual(scene,original)
    }
    const {unit,dimensions:{aspect,thickness},tiles}=original
    let n=0
    for(const row of sample.rows) {
      let last
      for(const name of row.split(' ')) {
        const t=tiles[n++], dx=t.angle%180?unit*aspect:unit,dy=t.angle%180?unit:unit*aspect
        assert.equal(t.z,unit*thickness/2)
        const side=Math.abs(sample.angle)===90
        const start=side?t.y-dy/2:t.x-dx/2
        if(last!==undefined)assert.ok(Math.abs(start-last)<1e-8)
        last=start+(side?dy:dx)
        const [x,y]=project(t.x,t.y)
        assert.ok(x>=0&&x<1024&&y>=0&&y<768)
      }
    }
  }
})

test('end sweep keeps the footprint fixed through 14% and retains the earlier cross sections',()=>{
  assert.equal(edgeGrid(false),profiles)
  assert.equal(edgeGrid(true)[0].id,pilot)
  assert.equal(new Set(endSweep.map(p=>p.id)).size,54)
  for(const side of [.06,.075]) {
    const group=endSweep.filter(p=>p.roll===side)
    assert.equal(group.length,27)
    const base=edgeScene(samples[0],group[0])
    assert.equal(base.insetSections,true)
    assert.equal(base.dimensions.corner,.112)
    assert.equal(group.at(-1).endRoll,.14)
    assert.ok(group.at(-1).endRoll>base.dimensions.corner)
    for(const [i,p] of group.entries()) {
      assert.equal(p.endRoll,(75+2.5*i)/1000)
      assert.equal(p.endDrop,(90+3*i)/1000)
      const scene=edgeScene(samples[0],p)
      const old=profiles.find(q=>q.id===p.id)
      if(old)assert.deepEqual(scene.dimensions,edgeScene(samples[0],old).dimensions)
      assert.ok(p.endRoll+scene.dimensions.corner-side<scene.dimensions.aspect/2)
      scene.dimensions.endRoll=base.dimensions.endRoll
      scene.dimensions.endDrop=base.dimensions.endDrop
      assert.deepEqual(scene,base)
    }
  }
})

test('probe strips follow turned tiles and ignore ink in a fixed pilot',()=>{
  const sample=samples.find(s=>s.id==='chi')
  const scene=edgeScene(sample,profiles[0])
  const image=Buffer.alloc(scene.width*scene.height*3,222)
  const a=measureStrips(sample,scene,image,image,image)
  assert.equal(a.strips.filter(s=>s.kind==='join').length,5)
  assert.deepEqual(a.strips.filter(s=>s.kind==='front').map(s=>s.axis),
    ['end','end','side','end','end','side'])
  const marked=Buffer.from(image), j=a.strips[0].px[4]
  marked.fill(40,3*j,3*j+3)
  assert.ok(errors(a,luma(marked)).all>0)
  const b=measureStrips(sample,scene,image,marked,image)
  assert.equal(errors(b,luma(marked)).all,0)
  assert.throws(()=>measureStrips(sample,scene,Buffer.alloc(5),image,image))
})

test('the holdout never selects a profile, even on a tie in the fit group',()=>{
  const grid=profiles.slice(0,sections.length+2)
  const group=(name,nums)=>({group:name,errors:Object.fromEntries(grid.map((p,i)=>[p.id,nums[i]]))})
  const fit=group('fit',[1,3,2,2,5,6,7,2,4])
  for(const check of [[2,1,4,0,3,8,4,8,0],[0,4,1,5,7,3,8,4,2]]) {
    const result=rank(grid,[fit,group('test',check)])
    assert.equal(result.control,grid[0].id)
    assert.equal(result.best,grid[2].id)
    assert.equal(result.reverse,grid[7].id)
  }
})

test('luma crossings are interpolated on the original pixel grid',()=>{
  const sample=samples.find(s=>s.id==='chi')
  const [x,y,w,h]=sample.rect
  const gradient=Float64Array.from({length:w*h},(_,i)=>{
    const u=x+i%w,v=y+Math.floor(i/w)
    const edge=(u<=202||u>=293&&u<=306)?53:46
    return 230-31*(v-edge)
  })
  assert.deepEqual(shoulders(gradient,sample.rect),[2,2,2,2])
  assert.throws(()=>shoulders(gradient.fill(220),sample.rect))
})

test('width matching weights individual highlight dips and shoulders equally',()=>{
  const {rect}=samples.find(s=>s.id==='near')
  const [x,y,w,h]=rect
  const image=new Float64Array(w*h).fill(240)
  for(const u of [435,474,512,550]) {
    const j=(440-y)*w+u-x
    image[j]=140
    image[j-1]=image[j+1]=190
  }
  const measured=highlights(image,rect)
  assert.deepEqual(measured,[2,2,2,2])
  const seam={reference:[1,3,2,2],model:measured}
  const shoulder={reference:[1,1,1,1],model:[1,1,1,1]}
  assert.equal(widthError('model',shoulder,seam),.25)
})
