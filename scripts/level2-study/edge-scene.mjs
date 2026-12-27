// Independent 3D crop study. The camera was fitted once to tile pitches, row
// lengths and exposed wall heights in the 1024×768 frames. All registrations
// below are corners on the plane of the flat face, before rounding.
export const lens = { cx:512, cy:357, pitch:40.084, f:1891.3 }
const s = Math.cos(lens.pitch*Math.PI/180), c = Math.sin(lens.pitch*Math.PI/180)
const unit=36.1786, aspect=1.31656, thickness=.74114, top=unit*thickness

export function project(x,y,z=top) {
  const k=lens.f/(lens.f-c*y-s*z)
  return [lens.cx+x*k,lens.cy+(s*y-c*z)*k]
}

function onFace(x,y) {
  const v=y-lens.cy, k=(s+c*v/lens.f)/(s-top/lens.f)
  return [(x-lens.cx)/k,(v/k+c*top)/s]
}

// Each entry specifies inset on the face and depth on the wall, in
// thousandths of the short dimension. Use identical options for both axes.
export const sections=[[30,34],[40,45],[50,56],[60,66],[75,90],[90,108],[105,126]]
function profile([a,b],[e,f]) {
  return {
    id:'s'+a+'e'+e, label:(a===e?'Uniform':e>a?'Rounder ends':'Rounder sides')+' · '+a/10+' / '+e/10+'%',
    roll:a/1000,drop:b/1000,endRoll:e/1000,endDrop:f/1000,
  }
}
export const profiles=sections.flatMap(side=>sections.map(end=>profile(side,end)))

// Isolate the end fillet. Keep the two side sections used in the previous
// comparison unchanged. The end depth follows the same 1.2:1 cross section.
export const endSweep=[[60,66],[75,90]].flatMap(side=>
  Array.from({length:27},(_,i)=>({...profile(side,[75+2.5*i,90+3*i]),insetSections:true})))
export const pilot='s60e60'
export function edgeGrid(ends) {
  return ends ? [profiles.find(p=>p.id===pilot),...endSweep] : profiles
}

const shot='S151.jpg', early='S172-45.png', late='S172-125.74.png'
export const samples=[
  {id:'chi',label:'Far seat · two calls',file:shot,group:'fit',rect:[137,20,230,59],
    origin:[358.95,27.67],offset:-4-2*aspect,angle:180,rows:['p5 p4 p6* m4 m3 m2*'],
    note:'Two turned tiles expose their long edges beside the short ends of the upright tiles.'},
  {id:'east',label:'Right seat · East pon',file:shot,group:'fit',rect:[839,38,78,80],
    origin:[892,45.03],angle:-90,rows:['z1 z1 z1*'],
    note:'Rotating the call swaps the local sides and ends. The outside edges line up on the right.'},
  {id:'near',label:'Near river · first row',file:early,group:'fit',rect:[390,396,209,71],
    origin:[512.35,403.3],offset:-3,angle:0,rows:['p3 m8 z7 s6 z6'],
    note:'The four joins expose the sides. The five front edges are the ends.'},
  {id:'far',label:'Far river · first row',file:early,group:'test',rect:[400,199,224,68],
    origin:[512.18,207.05],offset:-3,angle:180,rows:['s9 p3 m1 m2 s4 s8'],
    note:'A horizontal row further from the camera, at the original resolution.'},
  {id:'left',label:'Left river',file:early,group:'test',rect:[341,234,75,164],
    origin:[360.3,240.1],angle:90,rows:['m1 p7 z1 p8 m4'],
    note:'The four horizontal joins are between long sides. The short ends face the centre of the table.'},
  {id:'right',label:'Right river',file:early,group:'test',rect:[608,258,77,168],
    origin:[665.8,265.72],angle:-90,rows:['m9 m9 p8 s2 p4'],
    note:'The opposite viewing direction checks the same geometry with the light coming from the other side.'},
  {id:'bamboo',label:'Left rack · bamboo',file:shot,group:'test',rect:[35,361,95,173],
    origin:[70,359.64],angle:90,rows:['s2 s2 s3 s4 s0'],
    note:'The shallow side wall is visible along the right edge of the exposed hand.'},
  {id:'dots',label:'Right rack · dots and characters',file:shot,group:'test',rect:[883,299,108,235],
    origin:[943,305],angle:-90,rows:['p1 p1 m6 m5 m4 m3 m3'],
    note:'A seven-tile run at a stronger viewing angle.'},
  {id:'rows',label:'Near river · rows two and three',file:late,group:'test',rect:[386,434,249,117],
    origin:[512.35,403.3],offset:-3,angle:0,rows:['p3 m8 z7 s6 z6 m1','m1 p9 p9 p6 p1 z5','z6 z5 z3 m6 m8'],
    note:'The two visible rows include both end-to-end and side-to-side contacts.'},
]

export function edgeScene(sample,profile) {
  const [x0,y0,width,height]=sample.rect
  const {roll,drop,endRoll,endDrop}=profile
  const [ox,oy]=onFace(...sample.origin)
  const vertical=Math.abs(sample.angle)===90
  const tiles=[]
  for (const [i,row] of sample.rows.entries()) {
    let pos=(sample.offset||0)*unit
    for (const name of row.split(' ')) {
      const turned=name.endsWith('*')
      const angle=sample.angle-(turned?90:0)
      const dx=unit*(angle%180?aspect:1), dy=unit*(angle%180?1:aspect)
      const x=ox+(vertical?(sample.angle===90?0:-dx):pos)
      const y=oy+(vertical?pos:i*unit*aspect)
      tiles.push({x:x+dx/2,y:y+dy/2,z:top/2,angle,pose:'up',code:name.slice(0,2)})
      pos+=vertical?dy:dx
    }
  }
  return {width,height, camera:{...lens,cx:lens.cx-x0,cy:lens.cy-y0},unit,
    ...(profile.insetSections?{insetSections:true}:{}),
    dimensions:{aspect,thickness,corner:.112,roll,drop,endRoll,endDrop,backRoll:.075,backDrop:.09},
    finish:'#01012b',polish:1,tiles}
}

// Show the registered face footprints at the original crop scale. The
// luminance fit is still computed on the private input, never on these lines.
export function edgeDiagram(sample) {
  const [x0,y0,width,height] = sample.rect
  const scene = edgeScene(sample,profiles[0])
  const outlines = scene.tiles.map(({x,y,angle})=>{
    const w=unit*(angle%180 ? aspect : 1)/2, h=unit*(angle%180 ? 1 : aspect)/2
    const points=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([dx,dy])=>{
      const [cx,cy]=project(x+dx,y+dy)
      return (cx-x0).toFixed(2)+','+(cy-y0).toFixed(2)
    })
    return '<polygon points="'+points.join(' ')+'"/>'
  })
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'">'+
    '<rect width="100%" height="100%" fill="#112731"/><g fill="#b1dfd3" stroke="#186c63" stroke-width=".85">'+
    outlines.join('')+'</g></svg>'
  return 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')
}
