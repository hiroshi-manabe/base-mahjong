// Compare two recordings of the same original trial, with no external art.
// An optional third set of stills comes from an earlier local capture.
import { readFileSync, existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { join, resolve, relative } from 'node:path'
import { all, local, out, titles } from './plan.mjs'
import { readingPairs } from './readings.mjs'

const prior = process.argv[2] && resolve(process.argv[2])
const read = path => JSON.parse(readFileSync(path,'utf8'))
const scenes = []
const label = {choice:'選択',after:'直後',two:'二槓',four:'四槓',paidWin:'ロン',limit:'和了精算'}
const rows = new Map(all.map(a=>[a.id,a]))
for (const [id,{game,scene,kind,fixture,width,height,source}] of rows) {
  const title = titles[scene] + (label[kind] ? '・'+label[kind] : '')
  const files = ['level1','framework'].map(set => {
    const {file,frames,at,boxes,durationMs} = read(out(id+'-'+set+'.json'))
    if (!existsSync(out(file))) throw Error(file)
    // Source comparisons may run well past the opening. The paired player
    // should hold the same readable pose at both ends, even when the browser
    // supplied no intermediate compositor frames during a static interval.
    let clip = frames
    if (kind === 'ron' || kind === 'win') {
      const last = frames.findIndex(f=>f.pose==='yaku' && f.boxes.reading && f.boxes.winningHand)
      if (last<1 || !frames.some(f=>f.file===file && f.pose==='announcement' && f.boxes.effect))
        throw Error('Recapture announcement and first yaku: '+id+'-'+set)
      clip = frames.slice(0,last+1)
    }
    return {file,frames:clip?.map(({at,file})=>({at,file})),at,boxes,durationMs}
  })
  const old = prior && join(prior,id+'-framework.json')
  if (old && existsSync(old)) {
    const {file} = read(old)
    const from = resolve(prior,file)
    if (relative(prior,from).startsWith('..') || !file.endsWith('.jpg')) throw Error(file)
    mkdirSync(out('previous'),{recursive:true})
    copyFileSync(from,out('previous/'+id+'.jpg'))
    files.push({file:'previous/'+id+'.jpg'})
  }
  const data = {id,game,scene,kind,fixture,title,width,height,files}
  if (kind === 'table') {
    const ratio = width / source.width
    data.targets = Object.fromEntries(['hub','discard','tile'].map(k=>[k,source.boxes[k].map(v=>v*ratio)]))
  }
  scenes.push(data)
}
scenes.push(...readingPairs())
const template = readFileSync(local('layers.html'),'utf8')
const json = JSON.stringify(scenes).replaceAll('<','\\u003c')
writeFileSync(out('layers.html'),template.replace('/* recordings */',()=>json))
console.log(scenes.length,'paired recordings in',out('layers.html'))

// Review every label at both headline and row sizes without relying on a
// checkpoint for each hand. Resolve paths relative to the local output.
const packs = ['slate','voltage'].map(game => {
  const base = '../../tests/games/'+game+'/'
  const art = read(local(base+'score-art.json'))
  const words = {}
  for (const group of ['yaku','limits','dora']) {
    words[group] = Object.fromEntries(Object.entries(art[group]).flatMap(([name,value]) =>
      group==='dora' ? Object.entries(value).map(([n,file])=>[name+' '+n,base+file])
        : [[name,base+value]]))
  }
  return words
})
const groups = {}
for (const [group,words] of Object.entries(packs[0])) {
  groups[group] = Object.keys(words).map(name => [name,...packs.map(pack=>pack[group][name])])
}
const review = readFileSync(local('score-art.html'),'utf8')
writeFileSync(out('score-art.html'),review.replace('/* words */',()=>JSON.stringify(groups).replaceAll('<','\\u003c')))
