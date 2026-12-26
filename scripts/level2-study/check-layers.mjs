// Serve the captured gallery through the same Vite server as the live trials.
import { strict as assert } from 'node:assert'
import { chromium, webkit } from 'playwright'
import { withGames } from '../../tests/framework-server.mjs'
import { readFileSync } from 'node:fs'
import { all, out } from './plan.mjs'
import { readingPairs } from './readings.mjs'

const readings=readingPairs()

// A valid JPEG and a visible DOM rectangle can both describe an empty
// transition. Inspect the actual declaration, lettering and tile pixels.
async function checkWin(page,id,end) {
  const pair=['level1','framework'].map(s=>{
    const {frames}=JSON.parse(readFileSync(out(id+'-'+s+'.json'),'utf8'))
    const frame=frames.find(f=>f.pose===(end?'yaku':'announcement'))
    assert(frame,id+' '+s)
    return {file:frame.file,at:frame.at,regions:end?[frame.boxes.reading,frame.boxes.winningHand]:[frame.boxes.effect]}
  })
  if(!end) assert(Math.abs(pair[0].at-pair[1].at)<125,id+' mismatched posters')
  await checkPixels(page,id,pair)
}

async function checkPixels(page,id,pair){
  const coverage=await page.locator('figure img').evaluateAll(async (images,expected)=>{
    return Promise.all(images.map(async (image,i)=>{
      await image.decode()
      if(!image.src.endsWith('/'+expected[i].file)) throw Error('Unexpected frame '+image.src)
      const canvas=document.createElement('canvas')
      canvas.width=image.naturalWidth
      canvas.height=image.naturalHeight
      const ctx=canvas.getContext('2d')
      ctx.drawImage(image,0,0)
      return expected[i].regions.map(([x,y,w,h])=>{
        const {data}=ctx.getImageData(x,y,w,h)
        let pixels=0
        for(let k=0;k<data.length;k+=4) if(data[k]>180 && data[k+1]>158 && data[k+2]>90) pixels++
        return 4*pixels/data.length
      })
    }))
  },pair)
  for(const [text,hand] of coverage){
    assert(text>.025,id+' missing lettering '+text)
    if(hand!==undefined) assert(hand>.15,id+' missing winning hand '+hand)
  }
}

async function checkReading(page, row){
  const {id,fixture,steps}=row
  const buttons=page.locator('#cues button')
  assert.equal(await buttons.count(),steps.length)
  assert.equal(await page.isVisible('#play'),false)
  assert.equal(await page.isVisible('#mode'),false)
  const expected={
    ron:['平和 1翻','一気通貫 2翻','ドラ 1翻','合計 和了 11,600点','精算 和了 11,600点'],
    win:['門前清自摸和 1翻','平和 1翻','一気通貫 2翻','ドラ 1翻','合計 満貫 12,000点','精算 満貫 12,000点'],
    yakuman:['国士無双 役満','合計 役満 48,000点','精算 役満 48,000点']
  }
  assert.deepEqual(steps.map(s=>s.label),expected[fixture])
  for (const [i,{label,files}] of steps.entries()){
    const button=buttons.nth(i)
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    assert.equal(await page.locator('#cues [aria-pressed=true]').count(),1)
    assert((await button.textContent()).endsWith(label))
    assert(page.url().endsWith('#'+id+'_'+(i+1)))
    await checkPixels(page,id+' '+label,files.map(({file,boxes})=>({
      file,regions:[boxes.reading||boxes.effect,boxes.winningHand]
    })))
  }
  for (const level of [1,2]){
    const link=new URL(await page.locator('figure a').nth(level-1).getAttribute('href'),page.url())
    assert.equal(link.searchParams.get('scene'),fixture)
    assert.equal(link.searchParams.get('level'),String(level))
  }
}

await withGames(async url=>{
  for (const engine of [chromium,webkit]) {
    const browser=await engine.launch()
    try {
      const page=await browser.newPage({viewport:engine===chromium?{width:1340,height:880}:{width:375,height:710}})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url())})
      await page.goto(url+'output/level2-study/layers.html')
      const loaded = () => page.waitForFunction(()=>[...document.querySelectorAll('figure img')].filter(i=>i.complete && i.naturalWidth).length===2)
      const seen=new Set()
      for(const game of ['slate','voltage']) {
        await page.click('[data-id='+game+']')
        const options=await page.locator('#scene option').evaluateAll(nodes=>nodes.map(o=>o.value))
        for(const id of options){
          await page.selectOption('#scene',id)
          await loaded()
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id)
          const sizes = await page.locator('figure img').evaluateAll(els=>els.map(i=>[i.naturalWidth,i.naturalHeight]))
          assert.deepEqual(sizes[0],sizes[1])
          const reading=readings.find(r=>r.id===id)
          if(reading)await checkReading(page,reading)
          if(await page.isVisible('#play')){
            const win = /-(ron-ron|win-win)-/.test(id)
            if(win) await checkWin(page,id,false)
            if(id==='slate-ron-ron-1024-768'){
              await page.click('#play')
              await page.waitForFunction(()=>document.querySelector('#time').textContent.includes('最初の役'))
            }else{
              await page.locator('input').evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input'))})
            }
            await loaded()
            if(win) await checkWin(page,id,true)
          }
          seen.add(id)
        }
      }
      assert.deepEqual(seen,new Set([...all,...readings].map(s=>s.id)))
      if(['slate','voltage'].every(game=>seen.has(game+'-reading-ron'))){
        await page.selectOption('#scene','voltage-ron-ron-960-600')
        await page.click('#toCues')
        await page.locator('#cues button').nth(1).press('Enter')
        await page.click('[data-id=slate]')
        assert(page.url().endsWith('#slate-reading-ron_2'))
        await page.reload()
        await loaded()
        assert((await page.locator('#cues [aria-pressed=true]').textContent()).includes('一気通貫'))
        await page.goto(url+'output/level2-study/layers.html#voltage-reading-win_4')
        await page.locator('button[data-id="voltage"][aria-pressed=true]').waitFor()
        assert((await page.locator('#cues [aria-pressed=true]').textContent()).includes('ドラ 1翻'))
        await page.click('[data-id=voltage]')
      }
      await page.selectOption('#scene','voltage-table-table-1144-582')
      const link=await page.locator('figure a').first().getAttribute('href')
      await page.goto(new URL(link,page.url()).href)
      const frame=await (await page.waitForSelector('#game:not([inert])')).contentFrame()
      assert.deepEqual(await frame.evaluate(()=>[innerWidth,innerHeight]),[1144,582])
      assert.equal(await frame.locator('[data-extension]').count(),0)
      const turn = await frame.locator('#rack .drawn').first().elementHandle()
      for (const [width,height] of [[1340,880],[1140,700],[667,320],[375,720],[320,560]]) {
        await page.setViewportSize({width,height})
        await page.waitForFunction(()=>{
          const box=document.querySelector('iframe').getBoundingClientRect()
          return box.x>=-1 && box.y>=-1 && box.right<=innerWidth+1 && box.bottom<=innerHeight+1
        })
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
      }
      await page.click('#fit')
      await frame.waitForFunction(()=>innerWidth===320)
      assert(await turn.evaluate(n=>n.isConnected))
      await page.goto(url+'output/level2-study/score-art.html')
      for (const [key,count] of [['yaku',55],['limits',15],['dora',43]]) {
        await page.click('button[data-key='+key+']')
        const images=page.locator('td img')
        assert.equal(await images.count(),count*2)
        await images.evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())))
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      }
      await page.locator('input').press('Home')
      assert.equal(await page.locator('output').textContent(),'14 px')
      assert.deepEqual(errors,[])
      console.log(engine.name(),seen.size,'pairs, stills, motion, live link, all 226 labels and 5 viewport sizes passed')
    } finally {await browser.close()}
  }
})
