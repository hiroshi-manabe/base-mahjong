// Build the self-contained comparison after shape-models and wall-scenes --stage.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'
import { spritePlan,paintSprites } from './shape-pseudo.mjs'
import { angles, shapes, seams, detail, handRect, sideRect } from './shape-models.mjs'

const [, ,out='test-results/shape',...options] = process.argv
const file = key => join(out,key+'.png')
const read = key => JSON.parse(readFileSync(join(out,key+'.json'),'utf8'))
const png = path => 'data:image/png;base64,'+readFileSync(path).toString('base64')
const save = (key,src) => writeFileSync(file(key),Buffer.from(src.split(',')[1],'base64'))
const svg = readFileSync(new URL('../../public/tiles/faces.svg',import.meta.url),'utf8')
const faces = Object.fromEntries([...svg.matchAll(/<symbol id="([mpsz]\d)"[^>]*>([\s\S]*?)<\/symbol>/g)]
  .map(([,code,body])=>[code,body.match(/data:image\/webp;base64,[^"]+/)?.[0]]))

const browser = await (process.env.ENGINE==='webkit' ? webkit : chromium).launch()
try {
  const page = await browser.newPage()
  const images = {}
  const stage = png(file('stage'))
  async function compose(key,render,{area=[0,0,1024,768],scale=1,transparent=false,alias=key}={}) {
    const data = await page.evaluate(async ({render,stage,area:[x,y,w,h],scale})=>{
      const canvas = document.createElement('canvas')
      canvas.width = w*scale
      canvas.height = h*scale
      const ctx = canvas.getContext('2d')
      const load = async src=>{
        const img = new Image()
        img.src = src
        await img.decode()
        return img
      }
      if (stage) ctx.drawImage(await load(stage),x,y,w,h,0,0,w*scale,h*scale)
      const layer = await load(render)
      if (layer.width===canvas.width && layer.height===canvas.height) ctx.drawImage(layer,0,0)
      else ctx.drawImage(layer,-x,-y)
      return canvas.toDataURL()
    },{render,stage:transparent?null:stage,area,scale})
    save(key,data)
    images[alias] = data
  }
  async function pseudo(id) {
    const model = read(id)
    const plan = spritePlan(model,read(id+'-atlas'))
    const marks = Object.fromEntries(plan.map(t=>t.code).filter(c=>faces[c]).map(c=>[c,faces[c]]))
    return page.evaluate(paintSprites,{plan,atlas:png(file(id+'-atlas')),marks,
      width:model.width,height:model.height})
  }
  for (const {id} of (options.includes('--custom') ? [{id:'custom'}] : shapes.concat(seams))) {
    await compose(id+'-pseudo',await pseudo(id))
    await compose(id+'-table',png(file(id)))
    if (shapes.some(s=>s.id===id)) await compose(id+'-zoom',png(file(id+'-detail')),{area:detail,scale:4,alias:id+'-detail'})
  }
  if (!options.includes('--custom')) {
    await compose('gloss-before-table',png(file('gloss-before')),{alias:'gloss-before'})
    await compose('indigo-table',png(file('indigo')))
    await compose('covered-table',png(file('covered')))
    // Filter the identical symmetric render before cropping. The transforms
    // are controls for the measurement, never part of the game renderer.
    const sharpen = ['-unsharp','0x1.1+1+0']
    for (const [key,args] of [['blur',['-blur','0x0.7']],['sharp',sharpen],
      ['contrast',[...sharpen,'-level','0%,94%']]]) {
      const input = file('touch-table')
      execFileSync('magick',[input,...args,file(key)])
      const image = png(file(key))
      await compose('crop-'+key,image,{area:[391,382,205,66],transparent:true})
      await compose('strip-'+key,image,{area:[644,526,132,95],transparent:true})
    }
    for (const angle of angles) {
      await compose('hand-'+angle,png(file('angle-'+angle)),{area:handRect})
      await compose('hand-pseudo-'+angle,await pseudo('angle-'+angle),{area:handRect})
      await compose('side-'+angle,png(file('angle-'+angle+'-side')),{area:sideRect,transparent:true})
    }
    const template = readFileSync(new URL('./shape-viewer.html',import.meta.url),'utf8')
    const build = name => {
      const compiled = template.replace('/*SHAPE_DATA*/{}',()=>JSON.stringify({shapes,seams,angles,images}))
      writeFileSync(join(out,name+'.html'),compiled)
    }
    build('shapes')
    // Supplied by the researcher, outside the project. No external requests.
    const local = options.find(s=>s.startsWith('--reference='))
    const still = options.find(s=>s.startsWith('--still='))
    if (local) images.demo = png(local.slice('--reference='.length))
    if (still) images.still = 'data:image/jpeg;base64,'+readFileSync(still.slice('--still='.length)).toString('base64')
    if (local || still) build('private-comparison')
  }
} finally { await browser.close() }
