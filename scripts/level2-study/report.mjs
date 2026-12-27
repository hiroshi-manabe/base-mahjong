// Build an offline comparison using measured geometry and project captures only.
import { createServer } from 'node:http'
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
if (process.argv[serve+1]) throw Error('The viewer only serves the anonymous report and project captures.')
const response = page()
const host = '127.0.0.1'
const port = Number(process.env.PORT || 5185)
createServer((req,res) => {
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-store')
  const path = req.url.split('?')[0]
  if (path==='/' || path==='/index.html') {
    res.setHeader('Content-Type','text/html; charset=utf-8')
    return res.end(response)
  }
  if (!files.has(path)) {
    res.writeHead(404)
    return res.end()
  }
  res.setHeader('Content-Type','image/jpeg')
  res.end(readFileSync(files.get(path).file))
}).listen(port,host,()=>console.log('http://'+host+':'+port+'/'))
