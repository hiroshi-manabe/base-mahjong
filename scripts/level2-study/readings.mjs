// node scripts/level2-study/readings.mjs
// Record each win at the trial's own resolution. Match cues
// by their ordinal, not elapsed time or the position of a yaku on the sheet.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { chromium } from 'playwright'
import { withGames } from '../../tests/framework-server.mjs'
import { games, local, out, titles } from './plan.mjs'
import { observeTrial } from './watch.mjs'
import { resultScene } from './results.mjs'

const manifest = out('readings.json')

// Ordinary comparison captures are still usable without this extra pass.
export function readingPairs() {
  if (!existsSync(manifest)) return []
  return JSON.parse(readFileSync(manifest, 'utf8')).filter(row =>
    row.steps.length > 1 && row.steps.every(({files}) =>
      files.length === 2 && files.every(({file}) => existsSync(out(file)))))
}

async function capture(browser, url, dir, {game, fixture, id, width, height}, level) {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.setDefaultTimeout(13000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const steps = []
  try {
    await page.goto(url+'tests/level2.html?manual=1&game='+game+'&scene='+fixture+'&level='+level)
    const frame = await (await page.waitForSelector('#game:not([inert])')).contentFrame()
    assert.deepEqual(await frame.evaluate(()=>[innerWidth,innerHeight]), [width,height])
    await frame.evaluate(observeTrial)
    await frame.evaluate(()=>document.fonts.ready)
    // A short caption may finish while the browser is encoding the JPEG.
    // Step only the host clock for this still atlas. Real-time transition
    // measurements use the live viewer, never these capture timestamps.
    const epoch = Date.now()
    await page.clock.install({time:epoch})
    await page.clock.pauseAt(epoch+3000)
    async function advance(selector, index) {
      for (let i=0; i<120; i++) {
        const ready = await frame.evaluate(([selector,index]) => {
          const node = document.querySelector(selector)
          return !!node && (!index || node.textContent.trim().startsWith('成立役　'+index+' '))
        }, [selector,index])
        if (ready) return
        await page.clock.runFor(60)
        await page.waitForTimeout(12)
      }
      throw Error('Missing cue '+id+' '+selector+' '+index)
    }
    await frame.getByRole('button',{name:fixture==='ron'?'ロン':'ツモ',exact:true}).click()
    const panel = frame.locator('#dialog[open] .score-win')
    const shot = async (label, boxes) => {
      const file = dir+'/'+id+'-'+level+'-'+steps.length+'.jpg'
      await page.screenshot({path:out(file),quality:94})
      steps.push({label,file,boxes})
    }
    for (let index=1; ; index++) {
      await advance('.score-win[data-show=reading] .score-ordinal',index)
      const current = await frame.waitForFunction(([i,level]) => {
        const scene = document.querySelector('#dialog[open] .score-win[data-show=reading]:not([data-opening])')
        const ordinal = scene?.querySelector('.score-ordinal').textContent
        const match = ordinal?.match(/^成立役\s*(\d+)\s*／\s*(\d+)$/)
        if (!match || Number(match[1])!==i) return false
        const stage = scene.querySelector('.score-performance')
        // Wait for the actual image, extension content, and entrance of
        // the lettering, hand and backdrop. The light glints run longer.
        if (!stage.querySelector('[data-ink] .score-word.is-ready img') ||
            !!scene.querySelector('[data-target="win.yaku"] > *')!==(level===2) ||
            scene.getAnimations({subtree:true}).some(a=>a.playState==='running' &&
              a.effect.getComputedTiming().endTime<=450 && a.currentTime<300)) return false
        const name = stage.querySelector('[data-ink]').textContent.trim()
        const value = stage.querySelector('[data-ink-value]').textContent.replace(/\s/g,'')
        return {ordinal,label:name+' '+value,count:Number(match[2]),boxes:window.study.geometry()}
      }, [index,level])
      const {ordinal, label, count, boxes} = await current.jsonValue()
      assert(boxes.reading && boxes.winningHand, id+' '+label)
      await shot(label, boxes)
      // A slow capture must not silently substitute the next cue.
      assert.equal(await panel.getAttribute('data-show'), 'reading')
      assert.equal(await panel.locator('.score-ordinal').textContent(), ordinal)
      if (index===count) break
    }
    await advance('.score-win[data-total]')
    const total = await frame.waitForFunction(() => {
      const scene = document.querySelector('.score-win[data-total]')
      if (!scene?.querySelector('[data-ink] .score-word.is-ready img') ||
          scene.querySelector('.score-performance').getAnimations().some(a=>a.currentTime<300)) return false
      const limit = scene.querySelector('[data-ink]').textContent.trim()
      const points = scene.querySelector('[data-ink-value]').textContent.replace(/\s/g,'')
      return {label:'合計 '+limit+' '+points,boxes:window.study.geometry()}
    })
    const complete = await total.jsonValue()
    await shot(complete.label,complete.boxes)
    assert.equal(await panel.getAttribute('data-total'),'')
    await page.clock.resume()
    await frame.locator('.score-win[data-show=settled]').waitFor()
    await resultScene(frame,'score',async boxes => {
      await panel.locator('[data-limit] .score-word.is-ready img').waitFor()
      const rows = panel.locator('.yaku-lines dt')
      // A single spoken double wind can occupy two score-sheet rows.
      assert.equal(await rows.locator('.score-word.is-ready img').count(),await rows.count())
      const award = await panel.locator('.score-award').textContent()
      await shot('精算 '+award.trim().replace(/\s*点$/,'点'),boxes)
    },level===1)
    assert.deepEqual(errors,[])
    return steps
  } finally { await page.close() }
}

if (import.meta.main) await withGames(async url=>{
  await mkdir(out(''),{recursive:true})
  // A failed run must leave the previous comparison intact.
  const dir = basename(await mkdtemp(out('readings-')))
  const browser = await chromium.launch()
  const pairs = []
  try {
    for (const game of Object.values(games)) {
      const { table } = JSON.parse(readFileSync(local('../../tests/games/'+game+'/game.json'),'utf8'))
      const [width,height] = table.resolution.landscape
      for (const fixture of ['ron','win','yakuman']) {
        const row = {id:game+'-reading-'+fixture,game,scene:fixture,fixture,kind:'reading',
          title:'役読み・'+titles[fixture],width,height}
        const [a,b] = await Promise.all([1,2].map(level=>capture(browser,url,dir,row,level)))
        assert.deepEqual(a.map(s=>s.label),b.map(s=>s.label),row.id)
        row.steps = a.map(({label},i)=>({label,files:[a[i],b[i]].map(({file,boxes})=>({file,boxes}))}))
        pairs.push(row)
        console.log(row.id,a.map(s=>s.label).join(' → '))
      }
    }
    await writeFile(manifest,JSON.stringify(pairs))
  } finally { await browser.close() }
})
