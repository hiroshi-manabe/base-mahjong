// Offline, geometry only. No reference media needed to generate the renders.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync,mkdirSync,readFileSync,renameSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { samples,edgeGrid,edgeScene,pilot } from './edge-scene.mjs'

const output=resolve(process.argv[2] || 'test-results/edge-fit')
const tracer=fileURLToPath(new URL('solid-reference.mjs',import.meta.url))
const hash=createHash('sha256')
for(const name of ['solid-reference.cpp','solid-reference.mjs','../rack-study/trace.cpp',
    '../rack-study/light.h','../../public/tiles/faces.svg'])
  hash.update(readFileSync(new URL(name,import.meta.url)))
const version=hash.digest('hex')
const args=process.argv.slice(3)
const ends=args.includes('--ends')
const dir=join(output,ends?'end-traces':'traces')
mkdirSync(dir,{recursive:true})
const chosen=args.filter(a=>a!=='--ends')
const grid=edgeGrid(ends).filter(p=>!chosen.length||chosen.includes(p.id))
if (!grid.length) throw Error('Unknown edge profile')
for(const p of grid.sort((a,b)=>Number(b.id===pilot)-Number(a.id===pilot))){
  for(const sample of samples) {
    const base=join(dir,sample.id+'-'+p.id)
    const trace=(suffix,scene)=>{
      const src=base+suffix+'.json', dest=base+suffix+'.png'
      const body=JSON.stringify({...scene,version})+'\n'
      if(existsSync(dest)&&existsSync(src)&&readFileSync(src,'utf8')===body) return
      writeFileSync(src+'.tmp',body)
      execFileSync(process.execPath,[tracer,src+'.tmp',dest+'.tmp.png'],{env:{...process.env,DRAFT:'0'}})
      renameSync(dest+'.tmp.png',dest)
      renameSync(src+'.tmp',src)
    }
    const scene=edgeScene(sample,p)
    trace('',scene)
    if(p.id===pilot)trace('-blank',{...scene,tiles:scene.tiles.map(t=>({...t,code:'z5'}))})
  }
  console.log(p.id)
}
