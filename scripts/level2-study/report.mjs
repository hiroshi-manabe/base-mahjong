// node scripts/level2-study/report.mjs [--serve [private evidence parent]]
// The offline report never reads third-party material. The loopback viewer
// can also show the selected source frames from a separate research cache.
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { basename, extname, join } from 'node:path'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { all, local, out, titles } from './plan.mjs'

const read = path => readFileSync(path,'utf8')
const json = path => JSON.parse(read(path))
const files = new Map()
const items = all.map(({source,ref,scene,id,kind,game}) => {
  const run = suffix => {
    const record = json(out(id+suffix+'.json'))
    for (const {file} of [record,...(record.frames || [])]) {
      if (!file.startsWith(id+suffix+'/') || !/^[\w-]+\/\d+\.jpg$/.test(file) || !existsSync(out(file))) throw Error(file)
      files.set('/'+file,{file:out(file)})
    }
    return record
  }
  return {source,ref,scene,game,kind,trial:existsSync(out(id+'.json')) ? run('') : null,framework:run('-framework')}
})
const html = read(local('index.html')).replace('/*styles*/',read(local('report.css')))
  .replace('/*viewer*/',()=>read(local('report.js')))
const page = () => html.replace('/*study*/',()=>JSON.stringify({items,titles}).replaceAll('<','\\u003c'))
writeFileSync(out('index.html'),page())
console.log('Offline report',out('index.html'),items.length,'comparisons')

const serve = process.argv.indexOf('--serve')
if (serve < 0) process.exit()
const root = process.argv[serve+1]
if (root) {
  for (const [i,{ref,source}] of items.entries()) {
    const dir = join(root,'bm-'+ref+'-study')
    const index = join(dir,'media.json')
    const entry = existsSync(index) && json(index)[source.label]
    if (!entry) continue
    function observation(at) {
      const file = entry.frames?.find(f=>f.at === at)?.file ?? entry.file
      if (file !== basename(file) || !/\.(png|jpe?g|webp|mp4)$/.test(file)) throw Error('Unknown local source type')
      const path = '/observation/'+i+'/'+(at ?? 'still')
      const time = at == null ? (entry.time ?? entry.start) : entry.start + at/1000
      files.set(path,{file:join(dir,file),time})
      return {path,x:entry.x,y:entry.y}
    }
    source.image = observation()
    for (const frame of source.frames || []) frame.image = observation(frame.at)
  }
}
const port = Number(process.env.PORT || 5185)
const host = '127.0.0.1'
const response = page()
const execute = promisify(execFile)
const cache = new Map()
const types = {'.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.mp4':'image/png'}
async function still({file,time}) {
  if (extname(file) !== '.mp4') return readFileSync(file)
  // Pick the frame nearest the sample on these 27.67, 30 and 60 fps clips.
  // Decode a single frame, including the original margins. No game reads it.
  const rate = Number((await execute('ffprobe',['-v','error','-select_streams','v:0',
    '-show_entries','stream=avg_frame_rate','-of','csv=p=0',file])).stdout.trim()
    .split('/').map(Number).reduce((n,d)=>n/d))
  const seek = Math.max(0,time-0.5/rate)
  const {stdout} = await execute('ffmpeg',['-v','error','-ss',String(seek),'-i',file,
    '-frames:v','1','-f','image2pipe','-c:v','png','-'],{encoding:'buffer',maxBuffer:10_000_000})
  if (!stdout.length) throw Error('Missing source frame')
  return stdout
}
createServer(async (req,res) => {
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control',req.url === '/' ? 'no-store' : 'private, max-age=600')
  if (req.method !== 'GET' || req.headers.host !== host+':'+port) return res.writeHead(403).end()
  const path = req.url.split('?')[0]
  if (path === '/') return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(response)
  const source = files.get(path)
  if (!source) return res.writeHead(404).end()
  try {
    if (!cache.has(path)) cache.set(path,still(source))
    const data = await cache.get(path)
    res.writeHead(200,{'Content-Type':types[extname(source.file)]}).end(data)
  } catch (error) {
    cache.delete(path)
    console.error(path,error.message)
    res.writeHead(500).end()
  }
}).listen(port,host,()=>console.log('Local study at http://'+host+':'+port+'/'))
