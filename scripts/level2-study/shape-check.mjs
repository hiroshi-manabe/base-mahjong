// Check the offline study. No third-party files are required or fetched.
import assert from 'node:assert/strict'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { chromium,webkit } from 'playwright'
import { angles, detail, shapes, seams } from './shape-models.mjs'

const [, ,out='test-results/shape',file='shapes.html'] = process.argv
const read = name=>execFileSync('magick',[join(out,name+'.png'),'-depth','8','rgb:-'],{maxBuffer:4e6})
const pixel = (x,y)=>3*(1024*y+x)
const luma = (data,i)=>Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2])

// Adjacent far-seat tiles expose the short and long edges toward the same
// light. Measure the screen-space transition without using any glyph pixels.
function transition(data,x0,x1,y) {
  const widths = []
  for (let x=x0;x<=x1;x++) {
    function cross(level) {
      for (let i=0;i<9;i++) {
        const a=luma(data,pixel(x,y+i)), b=luma(data,pixel(x,y+i+1))
        if (a>=level && b<level) return i+(a-level)/(a-b)
      }
      throw new Error('Missing side at x='+x)
    }
    widths.push(cross(153)-cross(215))
  }
  widths.sort((a,b)=>a-b)
  return (widths[Math.floor(widths.length/2)]+widths[Math.floor((widths.length-1)/2)])/2
}
for (const kind of ['table','pseudo']) {
  const rows = seams.map(({id})=>{
    const data=read(id+'-'+kind)
    return [transition(data,294,310,52),transition(data,327,350,45)]
  })
  const [wide,tight,ends,subtle] = rows
  console.log(kind,'end and side transitions (px)',rows.map(pair=>pair.map(x=>x.toFixed(2))))
  assert(Math.abs(ends[0]-wide[0])<.05 && Math.abs(ends[1]-tight[1])<.05)
  assert(ends[0]>tight[0]+.1 && ends[1]<wide[1]-.1)
  assert(subtle[0]>tight[0] && subtle[0]<ends[0] && Math.abs(subtle[1]-tight[1])<.05)
}

// Cross the light strip along each row. Both crossings are interpolated at
// half the dip from the local shoulders to the trough, not half of white.
function seamWidth(data,x,y) {
  const at = d=>luma(data,pixel(x+d,y))
  function shoulder(sign) {
    const a = [6,7,8,9].map(i=>at(sign*i)).sort((a,b)=>a-b)
    return (a[1]+a[2])/2
  }
  const mid = [-3,-2,-1,0,1,2,3].sort((a,b)=>at(a)-at(b))[0]
  const baseline = (shoulder(-1)+shoulder(1))/2
  assert(baseline-at(mid)>50,'Lost seam contrast')
  const level = (baseline+at(mid))/2
  function cross(step) {
    let i = mid
    while (at(i)<=level && Math.abs(i)<10) i+=step
    assert(at(i)>level,'Cannot isolate a seam')
    return i-step*(at(i)-level)/(at(i)-at(i-step))
  }
  return cross(1)-cross(-1)
}

for (const kind of ['table','pseudo']) {
  const widths = seams.map(s=>{
    const data = read(s.id+'-'+kind)
    return [430,468,506,544].map(x=>seamWidth(data,x,429))
  })
  console.log(kind,'face seams (px)',widths.map(row=>row.map(n=>n.toFixed(2))))
  widths[1].forEach((n,i)=>assert(n>2 && n<3.3 && widths[0][i]-n>.5))
}
// Keep the same scan line through the face highlight for all filters.
for (const [key,lo,hi] of [['blur',3.7,4.3],['sharp',3,3.5],['contrast',2.5,3.3]]) {
  const data = read(key)
  const widths = [430,468,506,544].map(x=>seamWidth(data,x,429))
  console.log(key,'seam widths (px)',widths.map(n=>n.toFixed(2)))
  assert(widths.every(n=>n>lo && n<hi))
}
const covered = read('covered-table')
const backs = [641,683,724].map(x=>seamWidth(covered,x,583))
assert(backs.every(n=>n>5.5 && n<7.5))
console.log('back seams (px)',backs.map(n=>n.toFixed(2)))
function stripe(data) {
  const at = x=>luma(data,pixel(x,583))
  const centre = Array.from({length:8},(_,i)=>at(701+i)).sort((a,b)=>a-b)
  const threshold = (centre[3]+centre[4])/4
  let left = 704, right = 704
  while (left>660 && at(left-1)>=threshold) left--
  while (right<750 && at(right+1)>=threshold) right++
  return right-left+1
}
const backWidth = stripe(covered), faceWidth = stripe(read('soft-table'))
console.log('symmetric tile, stripe width (px)',{backWidth,faceWidth})
assert(backWidth>=34 && backWidth<=37 && faceWidth>=40 && faceWidth<=42)

const [x0,y0,w,h] = detail
for (const {id} of shapes.concat(seams)) {
  const a = read(id+'-table'), b = read(id+'-pseudo')
  let sum = 0,bright = 0
  for (let y=y0;y<y0+h;y++) for (let x=x0;x<x0+w;x++) {
    const i = pixel(x,y)
    if (luma(a,i)>170) bright++
    for (let c=0;c<3;c++) sum+=Math.abs(a[i+c]-b[i+c])
  }
  const error = sum/(w*h*3)
  console.log(id,'two-pin kan mean absolute RGB error',error.toFixed(2))
  assert(bright>w*h*.20 && error<7)
}

for (const engine of [chromium,webkit]) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url())})
    const path = pathToFileURL(resolve(out,file)).href
    await page.goto(path)
    const check = async ()=>{
      const state = await page.evaluate(async ()=>{
        const images = [...document.querySelectorAll('section img')]
        await Promise.all(images.map(img=>img.decode()))
        return images.length>0 && images.every(img=>img.clientWidth>0) &&
          document.documentElement.scrollWidth<=innerWidth+1
      })
      assert(state,page.url())
    }
    for (const [width,height] of [[1280,900],[375,667]]) {
      await page.setViewportSize({width,height})
      for (const tab of ['corners','seams','filter','compare','hand','gloss']) {
        await page.click('a[href="#'+tab+'"]')
        await page.waitForSelector('a[aria-current][href="#'+tab+'"]')
        await check()
        if (tab==='hand') for (const angle of angles) {
          await page.click('[data-angles="'+angle+'"]')
          await page.waitForSelector('[data-source="hand-pseudo-'+angle+'"]')
          await check()
        }
        if (tab==='compare') for (const {id} of seams) {
          await page.selectOption('#profile',id)
          await check()
        }
        if (tab==='gloss') {
          await page.click('#indigo')
          await check()
        }
        for (const mode of await page.locator('[data-view]').evaluateAll(els=>els.map(el=>el.dataset.view))) {
          await page.click('[data-view="'+mode+'"]')
          await check()
        }
        if (await page.locator('section .open').count()) {
          await page.locator('section .open').first().click()
          await page.waitForSelector('dialog[open] img')
          await page.click('dialog button')
        }
      }
    }
    assert.deepEqual(errors,[])
    console.log(engine.name(),'desktop and mobile viewer passed')
  } finally { await browser.close() }
}
