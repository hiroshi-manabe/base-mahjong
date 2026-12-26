// node scripts/level2-study/tilt-check.mjs [output directory] [reference renderer]
// Offline diagnostic. Run from the repository root with C++17 and ImageMagick 7.
// Compare the same unmarked shell in the independent 3D tracer and in the
// browser painter. Radius inputs are fractions of the short edge U.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createPainter } from '../../src/physical/painter.js'
import { turnPose } from '../../src/physical/rack.js'
import { revealTime, steps } from '../../src/reveal-geometry.js'

const output = process.argv[2] ?? 'test-results/physical/reference'
const renderer = process.argv[3] ?? 'scripts/level2-study/solid-reference.mjs'
mkdirSync(output, {recursive:true})
const U = 36.1786, A = 1.34, T = .76, S = 3
const material = {sideRound:.06, endRound:.08, back:'#123348'}
const shape = {aspect:A, thickness:T, corner:.112, roll:.06, drop:.066, endRoll:.08,
  endDrop:.096, backRoll:.075, backDrop:.09}
const model = {W:1024, H:768, U, A, T, S, material}

// Independently evaluate the support of the elliptical shoulder in contact
// with the cloth. On a noten reveal the supporting shoulder changes at -90°.
function contact(tip) {
  const t = tip * Math.PI / 180
  const v = Math.abs(Math.sin(t)), w = Math.abs(Math.cos(t))
  const r = tip < -90 ? shape.endRoll : shape.backRoll
  const d = tip < -90 ? shape.endDrop : shape.backDrop
  return U * ((A/2-r)*v + (T/2-d)*w + Math.hypot(r*v,d*w))
}

function reveal(lean, down, step) {
  const tip = (lean-90)*(1-step/steps) - (down ? 180 : 0)*step/steps
  return {tip, z:contact(tip)}
}

function cases(side) {
  const rows = []
  for (let seat=0; seat<4; seat++) {
    if (side && (seat===1 || seat===3)) continue
    const lean = seat ? 0 : 38
    const angle = side ? 90 : -90*seat
    const x = side ? 0 : [0,350,0,-350][seat]
    const y = side ? 0 : [250,0,-250,0][seat]
    for (const down of [false,true]) {
      for (let step=0;step<=steps;step++)
        rows.push({x,y,angle,seat,down,step,lean,...reveal(lean,down,step)})
    }
    if (!side) {
      for (const tip of [0,180]) for (const layer of [0,1]) {
        const kind = tip ? 'wall' : layer ? 'indicator' : 'meld'
        rows.push({x,y,angle,seat,tip,z:U*T*(layer+.5),kind})
      }
      rows.push({x,y,angle:angle-90,seat,tip:0,z:U*T/2,kind:'meld'})
    }
  }
  return rows
}

function trace(name, tiles, camera) {
  const path = join(output,name)
  const scene = {width:model.W,height:model.H,unit:U,finish:material.back,polish:1,camera,
    dimensions:shape,insetSections:true,tiles:tiles.map(({x,y,z,angle,tip})=>
      ({x,y,z,angle,code:'_',...(tip===0 ? {pose:'up'} : Math.abs(tip)===180 ? {pose:'down'} :
        {pose:'standing',lean:tip+90})}))}
  writeFileSync(path+'.json',JSON.stringify(scene))
  execFileSync(process.execPath,[renderer,path+'.json',path+'-ref.png','--atlas'],
    {env:{...process.env,DRAFT:'0'}})
  const atlas = JSON.parse(readFileSync(path+'-ref.json'))
  atlas.data = execFileSync('magick',[path+'-ref.png','-depth','8','rgba:-'],{maxBuffer:32<<20})
  return atlas
}

// Compare subpixel coverage at each projected pixel. Include pixels outside
// either silhouette. Track color separately on the common opaque interior.
function compare(sprite,atlas,cell,image) {
  const {colors, left, start, w, h} = sprite
  const rgba = new Uint8Array(colors.buffer)
  let coverage=0, mass=0, error=0, count=0
  const x0=Math.min(cell.x,Math.floor(left/S)), x1=Math.max(cell.x+cell.w,Math.ceil((left+w)/S))
  const y0=Math.min(cell.y,Math.floor(start/S)), y1=Math.max(cell.y+cell.h,Math.ceil((start+h)/S))
  for (let y=y0;y<y1;y++) for (let x=x0;x<x1;x++) {
    const a = 4*((cell.sy+y-cell.y)*atlas.width+cell.sx+x-cell.x)
    const alpha = x<cell.x||y<cell.y||x>=cell.x+cell.w||y>=cell.y+cell.h ? 0 : atlas.data[a+3]
    const color = [0,0,0]
    let hits=0
    for (let j=0;j<S;j++) for (let i=0;i<S;i++) {
      const u=x*S-left+i, v=y*S-start+j
      if(u<0||v<0||u>=w||v>=h) continue
      const p=4*(v*w+u)
      if (!rgba[p+3]) continue
      hits++
      for(let k=0;k<3;k++) color[k]+=rgba[p+k]
    }
    const opacity = Math.round(255*hits/(S*S))
    mass+=alpha
    coverage+=Math.abs(alpha-opacity)
    if (hits===S*S && alpha===255) {
      for(let k=0;k<3;k++) error+=Math.abs(atlas.data[a+k]-color[k]/hits)
      count+=3
    }
    if (x>=cell.x && y>=cell.y && x<cell.x+cell.w && y<cell.y+cell.h && hits) {
      for(let k=0;k<3;k++) image[a+k]=Math.round(color[k]/hits)
      image[a+3]=opacity
    }
  }
  return {maskError:coverage/mass,rgbError:error/count}
}

for (const name of ['play','side']) {
  // A near-orthographic diagnostic camera observes the short axis. The
  // tabletop is at row 500. Keep a positive downward ray for both tracers.
  const side = name==='side'
  const camera = side ? {cx:512,cy:500,f:1e6,pitch:89.99} : {cx:512,cy:365,f:1800,pitch:27}
  const tiles = cases(side), atlas = trace(name,tiles,camera)
  const paint = createPainter({...model,camera},new Uint8Array(),[])
  const image = Buffer.alloc(atlas.data.length)
  const measures = tiles.map((tile,i)=>{
    const {step,down,lean} = tile
    if (step!==undefined) {
      const pose = turnPose(model,down,step,lean)
      assert.ok(Math.abs(tile.tip-pose.tip)<1e-6 && Math.abs(tile.z-pose.z)<1e-6,JSON.stringify({tile,pose}))
      tile.ms=revealTime(step)
    }
    const sprite = paint({...tile,code:'_'})
    return {...tile,...compare(sprite,atlas,atlas.tiles[i],image)}
  })
  const out = join(output,name)
  execFileSync('magick',['-size',atlas.width+'x'+atlas.height,'-depth','8','rgba:-','PNG32:'+out+'-browser.png'],{input:image})
  writeFileSync(out+'-check.json',JSON.stringify(measures,null,2)+'\n')
  const worst = Math.max(...measures.map(m=>m.maskError))
  console.log(name,tiles.length,'poses, maximum relative mask error',worst)
  // A few subpixel contour samples can differ on the ring-based flat
  // painter. Fail for a larger geometric discrepancy or a blank image.
  assert.ok(worst < .001 && measures.every(m=>Number.isFinite(m.rgbError)))
}
