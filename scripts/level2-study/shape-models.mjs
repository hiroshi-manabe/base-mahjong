// Offline models for a fixed camera. The enlarged view traces new rays through
// the same frustum. Changing world size would also change the lighting.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeScene, meldScene, scenes } from './scene-data.mjs'
import { solidScene } from './solid-scene.mjs'

export const shapes = [
  {id:'old', label:'Previous', corner:.083, roll:.066, drop:.066},
  {id:'soft', label:'Balanced', corner:.112, roll:.075, drop:.090},
  {id:'round', label:'Round', corner:.148, roll:.102, drop:.125},
]
export const angles = [0,20,30,38,45,60,90]
// Keep the same outer plan, backing and camera while isolating the gap
// between bodies from the cross section of the printed edge.
export const seams = [
  {...shapes[1],id:'touch',label:'Touching'},
  {id:'tight',label:'Tight face',corner:.112,roll:.050,drop:.056,backRoll:.075,backDrop:.090},
  {id:'ends',label:'Round ends',corner:.112,roll:.050,drop:.056,endRoll:.075,endDrop:.090,backRoll:.075,backDrop:.090},
  {id:'subtle',label:'Subtle ends',corner:.112,roll:.050,drop:.056,endRoll:.060,endDrop:.066,backRoll:.075,backDrop:.090},
]
export const detail = [16,410,114,188]
export const handRect = [160,613,704,116]
export const sideRect = [812,121,212,135]

export function cameraRegion(scene, [x,y,w,h], scale) {
  const {camera} = scene
  return {...scene, width:w*scale, height:h*scale, sampleScale:scale,
    camera:{...camera,cx:camera.cx-x,cy:camera.cy-y}}
}

export function renderModels(out, customAngle) {
  mkdirSync(out,{recursive:true})
  const path = file=>join(out,file)
  const tracer = fileURLToPath(new URL('./solid-reference.mjs',import.meta.url))
  function render(key,scene,{atlas=false,side=false}={}) {
    const model = path(key+'.json')
    writeFileSync(model,JSON.stringify(scene)+'\n')
    console.log(key)
    execFileSync(process.execPath,[tracer,model,path(key+'.png'),...(side?[path(key+'-side.png')]:[])])
    if (atlas) execFileSync(process.execPath,[tracer,model,path(key+'-atlas.png'),'--atlas'])
  }
  const hand = makeScene(scenes[0]).state
  const pose = playerHandTilt=>{
    const scene = solidScene(hand,{tileShape:shapes[1],polish:1,playerHandTilt})
    return {...scene,sideBounds:[-13.25*scene.unit,11.3*scene.unit]}
  }
  if (customAngle !== undefined) {
    render('custom',pose(customAngle),{side:true,atlas:true})
    return
  }
  const meld = makeScene(meldScene).state
  for (const tileShape of seams) {
    const model = solidScene(meld,{tileShape,touching:true,playerHandTilt:38,polish:1})
    render(tileShape.id,model,{atlas:true})
  }
  // Turn over the same indicator in a diagnostic control image.
  const back = solidScene(meld,{tileShape:shapes[1],playerHandTilt:38,polish:1})
  for (const tile of back.tiles) if (tile.kind==='wall' && tile.pose==='up') {
    tile.code = '_'
    tile.pose = 'down'
  }
  render('covered',back)
  for (const tileShape of shapes) {
    const model = solidScene(meld,{tileShape,playerHandTilt:38,polish:1})
    render(tileShape.id,model,{atlas:true})
    render(tileShape.id+'-detail',cameraRegion(model,detail,4))
    if (tileShape.id==='soft') {
      render('gloss-before',{...model,polish:0})
      render('indigo',{...model,finish:'#01012b'})
    }
  }
  for (const angle of angles) render('angle-'+angle,pose(angle),{side:true,atlas:true})
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [, ,out='test-results/shape',option] = process.argv
  if (option && !/^--playerHandTilt=(?:\d+\.?\d*|\.\d+)$/.test(option))
    throw new Error('Expected --playerHandTilt=degrees')
  renderModels(out,option && Number(option.split('=')[1]))
}
