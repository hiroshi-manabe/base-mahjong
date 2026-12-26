// Private viewer with locally supplied 1024×768 reference frames. A separate
// command generates the solids without accessing any of these frames.
import { execFileSync } from 'node:child_process'
import { readFileSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { samples,edgeGrid,edgeScene,pilot } from './edge-scene.mjs'
import { highlights,errors,luma,measureStrips,mean,rank,shoulders,widthError } from './edge-measure.mjs'

const [dir,media]=process.argv.slice(2)
if(!dir||!media)throw Error('Usage: node scripts/level2-study/edge-fit.mjs output-dir reference-dir')
const ends=process.argv.includes('--ends')
const trace=(sample,id)=>join(dir,ends?'end-traces':'traces',sample.id+'-'+id+'.png')
const image=(args,input)=>execFileSync('magick',args,{input,maxBuffer:16e6})
const png=data=>'data:image/png;base64,'+data.toString('base64')
const url='https://cdn.tenhou.net/img/'
const sources={'shot2f.jpg':['Windows still',url+'shot2f.jpg'],
  'demo-45.png':['Demo 0:45',url+'demo1024x768.mp4#t=45'],
  'demo-125.74.png':['Demo 2:05.74',url+'demo1024x768.mp4#t=125.74']}
const profiles=edgeGrid(ends)
const stem=ends?'edge-ends':'edge-fit'
const shifts=[[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25]]
const widths={},seams={}
const versions=new Set()
function checkedTrace(sample,p,blank=false) {
  const file=trace(sample,p.id+(blank?'-blank':''))
  const {version,...saved}=JSON.parse(readFileSync(file.replace(/\.png$/,'.json'),'utf8'))
  versions.add(version)
  const expected=edgeScene(sample,p)
  if(blank)for(const tile of expected.tiles)tile.code='z5'
  if(!version||versions.size>1||JSON.stringify(saved)!==JSON.stringify(expected))
    throw Error('Rerun edge-trace.mjs before measuring '+file)
  return file
}
const comparisons=samples.map(sample=>{
  const {rect:[x,y,width,height],file,group,id,label}=sample
  const frame=resolve(media,file)
  if(image(['identify','-ping','-format','%wx%h',frame]).toString()!=='1024x768')
    throw Error('Expected original resolution for '+file)
  const size=width+'x'+height
  const ref=image([frame,'-crop',size+'+'+x+'+'+y,'+repage','-depth','8','-strip','PNG24:-'])
  const reference=image(['png:-','-depth','8','rgb:-'],ref)
  const control=profiles.findIndex(p=>p.id===pilot)
  const all=image([...profiles.map(p=>checkedTrace(sample,p)),checkedTrace(sample,profiles[control],true),
    '-background','#243658','-alpha','remove','-append','-depth','8','rgb:-'])
  const bytes=width*height*3
  if(all.length!==bytes*(profiles.length+1))throw Error('Wrong dimensions in '+id)
  const unpack=i=>all.subarray(i*bytes,(i+1)*bytes)
  const probe=measureStrips(sample,edgeScene(sample,profiles[control]),reference,unpack(control),unpack(profiles.length))
  const mask=Buffer.alloc(width*height*4)
  for(const {kind,px} of probe.strips)
    for(const j of px)mask.writeUInt32BE(kind==='join'?0x008eccaa:0xe94d18aa,4*j)
  const tint=png(image(['-size',size,'-depth','8','rgba:-','-strip','png:-'],mask))
  const values={}
  if(id==='chi')widths.reference=shoulders(probe.target,sample.rect)
  if(id==='near')seams.reference=highlights(probe.target,sample.rect)
  for(const [i,p] of profiles.entries()) {
    const rendered=luma(unpack(i))
    values[p.id]=shifts.map(([dx,dy])=>errors(probe,rendered,dx,dy))
    if(id==='chi')widths[p.id]=shoulders(rendered,sample.rect)
    if(id==='near')seams[p.id]=highlights(rendered,sample.rect)
  }
  const [stamp,source]=sources[file]
  const note=stamp+' · '+sample.note
  return {id,label,group,values,source,note,width,height,tint,ref:png(ref),count:probe.strips.length}
})

function results(i=0) {
  const data=comparisons.map(({id,group,values})=>({
    id,group,errors:Object.fromEntries(profiles.map(p=>[p.id,values[p.id][i].all]))
  }))
  return rank(profiles,data)
}
const {profiles:table,best,control,reverse}=results()
const summary=shifts.map(([dx,dy],i)=>{
  const r=results(i)
  const get=id=>r.profiles.find(p=>p.id===id)
  return {dx,dy,refitBest:r.best,refitControl:r.control,refitReverse:r.reverse,
    fixedFitDelta:get(best).fit-get(control).fit,fixedTestDelta:get(best).test-get(control).test}
})
const aggregates=table.map(p=>{
  const groupScores={}
  for(const group of ['fit','test'])for(const kind of ['join','front','inward']) {
    const values=comparisons.filter(s=>s.group===group).map(s=>s.values[p.id][0][kind]).filter(v=>v!==null)
    groupScores[group+'-'+kind]=mean(values)
  }
  return {...p,widthError:widthError(p.id,widths,seams),...groupScores}
})
const closest=aggregates.toSorted((a,b)=>a.widthError-b.widthError)[0].id
const report={best,control,reverse,closest,widths,seams,summary,profiles:aggregates,
  samples:comparisons.map(({id,group,count,values})=>({id,group,count,
    scores:Object.fromEntries(profiles.map(p=>[p.id,values[p.id][0]]))}))}
writeFileSync(join(dir,ends?'end-metrics.json':'metrics.json'),JSON.stringify(report,null,2)+'\n')
console.table(aggregates.filter(p=>[best,control,reverse,closest].includes(p.id)))
console.table(summary)
const viewer={profiles:aggregates,best,control,reverse,closest,widths,seams,samples:comparisons.map(({values,...sample})=>({
  ...sample,
  images:Object.fromEntries(table.map(p=>[p.id,png(readFileSync(trace(sample,p.id)))])),
  errors:Object.fromEntries(table.map(p=>[p.id,values[p.id][0].all])),
}))}
const template=readFileSync(new URL(ends?'edge-ends.html':'edge-viewer.html',import.meta.url),'utf8')
const compiled=template.replace('/*EDGE_DATA*/{}',()=>JSON.stringify(viewer))
writeFileSync(join(dir,stem+'.html'),compiled)
