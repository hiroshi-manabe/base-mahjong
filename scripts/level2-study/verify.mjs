// Both file and loopback views must show an anonymous diagram beside our own capture.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright'
import { existsSync, readFileSync } from 'node:fs'
import { all, out, titles } from './plan.mjs'

const offline = pathToFileURL(out('index.html')).href
const url = process.argv[2] || offline
const read = id => JSON.parse(readFileSync(out(id+'.json')))
const motion = []
for (const game of ['slate','voltage']) {
  assert.deepEqual(new Set(all.filter(a=>a.game===game).map(a=>a.scene)),new Set(Object.keys(titles)))
}
for (const {source,id,kind} of all) {
  assert.match(source.source,/^S[0-9]{3,}$/)
  assert(!/https?:|data:image|"image":|[.]mp4/.test(JSON.stringify(source)))
  const run = read(id+'-framework')
  assert.equal(source.width*run.height,source.height*run.width,id)
  const records = [source,run]
  if (existsSync(out(id+'.json'))) records.push(read(id))
  for (const record of records) {
    let last = -Infinity
    for (const item of [record,...record.frames || []]) {
      if (item !== record) {
        assert(item.at >= last, id+' timeline')
        last = item.at
      }
      for (const [key,box] of Object.entries(item.boxes)) {
        assert.equal(box.length,4)
        const [x,y,w,h]=box
        assert(w>0 && h>0 && x>=0 && y>=0 && x+w <= record.width+.1 && y+h <= record.height+.1,id+' '+key)
      }
    }
  }
  if (source.frames) {
    motion.push(id)
    assert.equal(source.frames[0].at,0)
    for (const f of source.frames) {
      const nearest = Math.min(...run.frames.filter(x=>x.at>=0).map(x=>Math.abs(x.at-f.at)))
      assert(nearest < 150, id+' missing trial frame near '+f.at)
      if (kind==='pon' && f.at > run.durationMs) {
        assert(!run.frames.find(x=>Math.abs(x.at-f.at)===nearest).boxes.effect,'held call after it ended')
      }
    }
  }
}
assert.equal(motion.length,5)

for (const engine of [chromium,webkit]) {
  const browser = await engine.launch()
  const full = engine===chromium
  const page = await browser.newPage({ viewport:full ? {width:1270,height:850} : {width:375,height:740} })
  page.setDefaultTimeout(7500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url())})
  const waitPictures = () => page.waitForFunction(count =>
    [...document.querySelectorAll('.stage img')].filter(i=>i.complete && i.naturalWidth).length===count,
    1)
  try {
    await page.goto(url)
    let visits=0, frames=0
    for (const ref of ['refA','refC']) {
      await page.locator('#games [value='+ref+']').click()
      for (const scene of Object.keys(titles)) {
        await page.locator('#scenes [value='+scene+']').click()
        const count=await page.locator('#sample option').count()
        for (let i=0;i<count;i++) {
          if(i) await page.selectOption('#sample',String(i))
          await waitPictures()
          assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true)
          assert.equal(await page.locator('#a img').count(),0)
          assert.equal(await page.locator('#a svg').count(),1)
          assert.match(await page.locator('#link').textContent(),/^資料 S[0-9]+$/)
          const label = await page.locator('#heading').textContent()
          assert(all.some(e=>e.ref===ref && e.scene===scene && e.source.label===label),label)
          if(await page.isVisible('#variant')) {
            await page.locator('#variant [value=trial]').click()
            await waitPictures()
            await page.locator('#variant [value=framework]').click()
            await waitPictures()
          }
          if(await page.isVisible('#transport')) {
            const n=Number(await page.locator('#time').getAttribute('max'))
            for(let j=0;j<=n;j++) {
              await page.locator('#next').click()
              await waitPictures()
              frames++
            }
            if(await page.isVisible('#contact')) {
              await page.locator('#contact').click()
              await waitPictures()
              assert.match(await page.locator('#timeB').textContent(),/^-/)
            }
            await page.locator('#reset').click()
          }
          assert.equal(await page.isVisible('#motionLink'), scene==='table')
          if(scene==='table'){
            const preview = new URL(await page.locator('#motionLink').getAttribute('href'))
            assert.equal(preview.searchParams.get('game'),ref==='refA'?'slate':'voltage')
            assert.equal(preview.searchParams.get('scene'),'discard')
          }
          visits++
        }
      }
      await page.locator('#scenes [value=table]').click()
      await page.locator('#mode [value=blocks]').click()
      assert.equal(await page.locator('.stage svg').count(),2)
      await page.locator('#mode [value=stack]').click()
      await page.locator('tr[data-part=hub] button').click()
      assert.equal(await page.locator('#b rect').count(),2)
      await page.locator('#return').click()
      await page.locator('#mode [value=shots]').click()
    }
    assert.equal(visits,all.length)
    assert.deepEqual(errors,[])
    console.log(engine.name(),visits,'comparisons,',frames,'time samples, overlays and variants passed')
  } finally { await browser.close() }
}
