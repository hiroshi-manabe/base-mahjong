// Measurements use the original pixel grid. Rounding never changes the
// comparison strips. Coordinates are acquired from the unrounded boxes.
import {project} from './edge-scene.mjs'

export function mean(values) {
  if (!values.length || values.some(v=>!Number.isFinite(v))) throw Error('Missing edge measurement')
  return values.reduce((a,b)=>a+b,0)/values.length
}

export function luma(rgb) {
  return Float64Array.from({length:rgb.length/3},(_,i)=>
    .299*rgb[3*i]+.587*rgb[3*i+1]+.114*rgb[3*i+2])
}

function edges(scene) {
  const {unit,dimensions:{aspect}}=scene
  const boxes=scene.tiles.map(({x,y,angle})=>{
    const turn=!!(angle%180)
    const w=unit*(turn?aspect:1),h=unit*(turn?1:aspect)
    return {x,y,turn,l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2}
  })
  const result=[]
  for(const a of boxes) {
    // Each join is measured once. Use only the shared length at a
    // sideways call. At the perimeter, include the visible front wall.
    let exposed=true
    for(const b of boxes) {
      const y1=Math.max(a.t,b.t), y2=Math.min(a.b,b.b)
      const x1=Math.max(a.l,b.l), x2=Math.min(a.r,b.r)
      if (Math.abs(a.r-b.l)<1e-5 && y2-y1>1) {
        result.push({line:[project(a.r,y1),project(a.r,y2)],kind:'join',axis:a.turn?'end':'side',vertical:true})
      }
      if (Math.abs(a.b-b.t)<1e-5 && x2-x1>1) {
        result.push({line:[project(x1,a.b),project(x2,a.b)],kind:'join',axis:a.turn?'side':'end'})
        exposed=false
      }
    }
    if(exposed) result.push({line:[project(a.l,a.b),project(a.r,a.b)],kind:'front',axis:a.turn?'side':'end'})
    // At the outer racks, the inward-facing wall is also wide enough
    // to sample the change of plane. Avoid the lower edge of that wall.
    if(Math.abs(scene.tiles[0].angle)===90&&Math.abs(a.x)>300) {
      const x=a.x>0?a.l:a.r
      result.push({line:[project(x,a.t),project(x,a.b)],kind:'inward',
        axis:a.turn?'end':'side',vertical:true})
    }
  }
  return result
}

// Exclude printed ink using one fixed marked/unmarked pair and a chroma
// and darkness mask on the reference. A candidate never gets its own mask.
export function measureStrips(sample,scene,reference,pilot,blank) {
  const [x0,y0,w,h]=sample.rect
  if ([reference,pilot,blank].some(rgb=>rgb.length!==w*h*3)) throw Error('Unexpected image size')
  const target=luma(reference), a=luma(pilot), b=luma(blank)
  const strips=[]
  for(const {line:[[x1,y1],[x2,y2]],kind,axis,vertical} of edges(scene)) {
    const px=[]
    const span=vertical?y2-y1:x2-x1
    const length=Math.floor(span)
    for(let i=0;i<length;i++) {
      const t=(i+.5)/span
      if(t<.19||t>.81)continue
      const x=Math.floor(x1+(x2-x1)*t)-x0, y=Math.floor(y1+(y2-y1)*t)-y0
      const radius=kind==='inward'?1:2
      for(let d=-radius;d<=radius;d++) {
        const u=x+(vertical?d:0),v=y+(vertical?0:d)
        if(u<1||v<1||u>=w-1||v>=h-1)continue
        const j=v*w+u, [r,g,blue]=reference.subarray(j*3,j*3+3)
        if(Math.abs(a[j]-b[j])>4||target[j]<105||Math.max(r,g,blue)-Math.min(r,g,blue)>40) continue
        px.push(j)
      }
    }
    if(px.length>=20)strips.push({kind,axis,px})
  }
  if(!strips.length)throw Error('No usable edges')
  return {target,strips,w}
}

// Give each straight section and each crop equal weight. Report front
// edges and contacts separately as a check on the combined result.
export function errors({target,strips,w},pixels,dx=0,dy=0) {
  const values=strips.map(({px})=>mean(px.map(j=>{
    const observed=target[j]+Math.abs(dx)*(target[j+Math.sign(dx)]-target[j])
      +Math.abs(dy)*(target[j+Math.sign(dy)*w]-target[j])
    return Math.abs(observed-pixels[j])
  })))
  const byKind=kind=>values.filter((_,i)=>strips[i].kind===kind)
  const byGroup=Object.fromEntries(['join','front','inward'].map(kind=>{
    const data=byKind(kind)
    return [kind,data.length?mean(data):null]
  }))
  return {all:mean(values),...byGroup}
}

export function rank(profiles,samples) {
  const score=(p,group)=>mean(samples.filter(s=>s.group===group).map(s=>s.errors[p.id]))
  const table=profiles.map(p=>({...p,fit:score(p,'fit'),test:score(p,'test')})).sort((a,b)=>a.fit-b.fit)
  return {profiles:table,control:table.find(p=>p.roll===p.endRoll).id,
    best:table.find(p=>p.roll<p.endRoll).id,reverse:table.find(p=>p.roll>p.endRoll)?.id}
}

// Diagnostic from the previous still-image study. Measure the interval
// between two absolute luma levels using subpixel crossing times.
export function shoulders(luminance,[x,y,w]) {
  return [[182,202,53],[220,243,46],[293,306,53],[326,349,46]].map(([left,right,start])=>{
    const widths=[]
    for(let u=left;u<=right;u++) {
      function cross(level) {
        for(let i=0;i<9;i++) {
          const j=(start-y+i)*w+u-x, a=Math.round(luminance[j]), b=Math.round(luminance[j+w])
          if(a>=level&&b<level)return i+(a-level)/(a-b)
        }
        return NaN
      }
      const width=cross(153)-cross(215)
      if(Number.isFinite(width)&&width>0)widths.push(width)
    }
    if(widths.length<(right-left+1)*.8)throw Error('Cannot measure a shoulder')
    widths.sort((a,b)=>a-b)
    return (widths[Math.floor(widths.length/2)]+widths[Math.floor((widths.length-1)/2)])/2
  })
}

// Width of the dip across the highlight. Use the four locations in the
// first row of the near river, as in the separate far-call measurement.
export function highlights(pixels,[x0,y0,w]) {
  return [435,474,512,550].map(x=>{
    const at=d=>Math.round(pixels[(440-y0)*w+x-x0+d])
    const side=sign=>{
      const a=[6,7,8,9].map(i=>at(sign*i)).sort((a,b)=>a-b)
      return (a[1]+a[2])/2
    }
    const center=[-3,-2,-1,0,1,2,3].sort((a,b)=>at(a)-at(b))[0]
    const level=(side(1)+side(-1)+2*at(center))/4
    function cross(step) {
      let i=center
      while(at(i)<=level&&Math.abs(i)<10)i+=step
      if(!(at(i)>level))throw Error('Missing highlight')
      return i-step*(at(i)-level)/(at(i)-at(i-step))
    }
    return cross(1)-cross(-1)
  })
}

export function widthError(id,widths,seams) {
  return mean([widths,seams].flatMap(q=>q[id].map((v,i)=>Math.abs(v-q.reference[i]))))
}
