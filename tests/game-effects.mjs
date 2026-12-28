// Test-only game definitions use the normal engine, browser worker and assets.
// The same wall is played with no extension, a working one and broken code.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright'
import { checkpoint } from './fixtures/pacing.mjs'
import { scenario } from './fixtures/game-scenes.mjs'
import { readGames, validateGame } from '../scripts/game-files.mjs'
import { withGames } from './framework-server.mjs'

function saved(gameId, scene) {
  const yakuman = scene==='yakuman'
  const first = yakuman ? 'm119p19s19z123456' : 'm123456789p34s22'
  const hand = scene==='win' ? scenario('base','win') : checkpoint(
    [first,'m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4'],[yakuman?'z7':'z1'])
  return { ...hand, version:2, gameId, lineup:['a','b','c','d'] }
}

function prepare({save,prefs}) {
  const key = 'base-mahjong.'+save.gameId+'.v1.'
  localStorage.setItem(key+'checkpoint',JSON.stringify(save))
  localStorage.setItem(key+'prefs',JSON.stringify(prefs))
  // Observe mounts in the renderer without injecting any game events.
  window.seen = []
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.dataset?.extension) window.seen.push(node.dataset.extension)
    }
  }).observe(document,{childList:true,subtree:true})
}

async function visit(browser, url, gameId, check, {scene, mobile=false, fail, reduced=false, theme, removed=false} = {}) {
  const viewport = mobile ? {width:375,height:515} : {width:1200,height:740}
  const page = await browser.newPage({ viewport, hasTouch:mobile, reducedMotion:reduced?'reduce':'no-preference' })
  page.setDefaultTimeout(8000)
  const errors = [], requests = []
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',request=>requests.push(request.url()))
  if (fail) await page.route('**/tests/games/plain-plus/*.js*',route=>route.fulfill({
    contentType:'text/javascript', body:'export default function plugin(){ '+fail+' }',
  }))
  try {
    const prefs = { muted:true, speed:2, noCalls:true, confirm:false, theme }
    await page.addInitScript(prepare,{save:saved(gameId,scene),prefs})
    await page.goto(url+'?game='+gameId)
    if (mobile) await page.locator('#play-viewport').waitFor()
    const game = mobile ? page.frames().find(f=>f!==page.mainFrame()) : page
    await game.locator('[data-cmd="resume"]:visible').click()
    await game.locator('#rack .drawn[data-action]').waitFor()
    await check(game,page)
    assert.deepEqual(errors,[])
    if (removed || gameId==='plain-table' || scene==='win') assert(!requests.some(path=>path.includes('halo.js')))
  } finally { await page.close() }
}

async function victory(game,expectEffect,replay,score=121000) {
  await game.getByRole('button',{name:'ツモ',exact:true}).click()
  const dialog = game.locator('#dialog[data-score-view=win]')
  await dialog.waitFor()
  const halo = game.locator('[data-extension=halo]')
  if (expectEffect) {
    await game.waitForFunction(()=>document.querySelector('[data-extension=halo]')?.getAnimations().length)
    assert(await halo.evaluate(el=>el.inert && getComputedStyle(el).pointerEvents==='none'))
  }
  const skip = dialog.locator('[data-score=skip]')
  if (await skip.isVisible()) await skip.click()
  await halo.waitFor({state:'detached'})
  if (replay) {
    await dialog.locator('[data-score=replay]').click()
    await skip.click()
    assert.deepEqual(await game.evaluate(()=>window.seen),['halo'])
  }
  await dialog.locator('.score-primary').click()
  await game.locator('#dialog[data-score-view=final]').waitFor()
  assert.equal(await halo.count(),0)
  const record = await game.evaluate(()=>{
    const key='base-mahjong.'+document.body.dataset.game+'.v1.final'
    const {standings,record} = JSON.parse(localStorage.getItem(key))
    return { standings, hands:record.hands }
  })
  assert.equal(record.hands.length,1)
  assert.equal(record.standings[0].score,score)
  return record
}

async function tools(game,page,mobile,target) {
  const layer = game.locator('[data-target="table.tools"]')
  const button = layer.locator(':scope > button')
  const panel = layer.locator('aside').first()
  const sizes = mobile ? [[375,515],[320,540],[502,375],[667,320]] : [[1200,740],[1061,750],[1024,768],[768,560]]
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    await game.waitForFunction(width=>width===innerWidth,width)
    await button.click()
    await panel.waitFor()
    const unreachable = await game.locator('#game-rail button:visible,#game-rail aside:visible,.nameplate.seat-2').evaluateAll(nodes=>nodes.flatMap(node=>{
      const { left, top, width, height } = node.getBoundingClientRect()
      const hit = document.elementFromPoint(left+width/2,top+height/2)
      return node.contains(hit) ? [] : [node.textContent.trim()+' under '+hit?.className]
    }))
    assert.deepEqual(unreachable,[],target+' '+width+': '+unreachable.join(', '))
    if (target==='scores') {
      assert.equal((await panel.innerText()).split('\n').length,4)
      await button.click()
    } else {
      await panel.locator('button').nth(1).click()
      assert.match(await layer.getByRole('status').innerText(),/お見事/)
      await game.locator('.drawn[data-action]').waitFor()
    }
  }
  await game.locator('[data-cmd="table-menu"]:visible').click()
  await game.locator('#dialog [data-cmd="title"]').click()
  // The table stays mounted until the worker finishes saving the hand.
  await game.locator('body[data-screen="title"] #foyer [data-cmd="resume"]:visible').waitFor()
  assert.equal(await layer.count(),0)
}

async function statistics(game,page,expected) {
  await game.locator('[data-cmd="table-menu"]:visible').click()
  await game.locator('#dialog [data-cmd="title"]').click()
  await game.locator('[data-cmd="stats"]:visible').click()
  const stats = game.locator('.stats')
  await stats.locator('[data-stat="0"]').waitFor()
  if (expected) {
    await stats.getByRole('button',{name:'直近10戦の推移'}).click()
    assert.equal(await stats.locator('[data-filter=recent]').inputValue(),'10')
    assert.equal(await stats.locator('[data-stat="2"]').getAttribute('aria-pressed'),'true')
    assert.match(await stats.locator('[data-extension=stats] > strong').innerText(),/成績推移/)
  }
  await stats.locator('[data-stat="1"]').click()
  assert.equal(await stats.locator('[data-stat="1"]').getAttribute('aria-pressed'),'true')
  await stats.locator('summary').filter({hasText:'保存・復元'}).click()
  assert(await stats.locator('[data-export]').isVisible())
  if (expected) {
    const download = page.waitForEvent('download')
    await stats.locator('[data-export]').click()
    const backup = JSON.parse(await readFile(await (await download).path(),'utf8'))
    assert.deepEqual(backup,{version:1,game:'plain-plus',matches:[]})
  }
  await game.locator('#dialog [data-cmd=close]').click()
  assert.equal(await stats.locator('[data-extension=stats]').count(),0)
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const engine = ({ chromium, firefox, webkit })[name.trim()]
    const mobile = engine===webkit
    const browser = await engine.launch()
    try {
      let baseline
      for (const [gameId,fail,reduced] of [
        ['plain-table'], ['plain-plus'], ['plain-plus',null,true],
        ...mobile?[]:[['plain-plus','throw Error()'],['plain-plus','return new Promise(()=>{})']],
      ]) {
        const expected = gameId==='plain-plus' && !fail && !reduced
        await visit(browser,url,gameId,async game=>{
          const result=await victory(game,expected,expected)
          baseline ??= result
          assert.deepEqual(result,baseline)
          if (!expected && !fail) assert.deepEqual(await game.evaluate(()=>window.seen),[])
          console.log(engine.name(),gameId,'yakuman',fail?'failure':reduced?'reduced':'normal')
        },{scene:'yakuman',mobile,fail,reduced})
      }
      await visit(browser,url,'plain-plus',async game=>{
        await victory(game,false,false,38000) // 12,000 tsumo plus one riichi stick
        assert.deepEqual(await game.evaluate(()=>window.seen),[])
      },{scene:'win',mobile})
      for (const fail of mobile ? [null] : [null,'throw Error()','return new Promise(()=>{})']) {
        await visit(browser,url,'plain-plus',(game,page)=>statistics(game,page,!fail),{mobile,fail})
      }
      for (const [id,target] of [['senpu','scores'],['hanakari','stickers']]) {
        await visit(browser,url,id,(game,page)=>tools(game,page,mobile,target),{mobile})
      }
      await visit(browser,url,'kyokuten',async game=>{
        assert.deepEqual(await game.evaluate(()=>window.seen),[])
        await game.locator('.drawn[data-action]').click()
        await game.locator('[data-extension=commentary]').filter({hasText:'あなた、東を切りました'}).waitFor()
        await game.locator('.drawn[data-action]').waitFor()
        assert.equal(await game.evaluate(()=>window.seen.length),4)
      },{mobile})
      const colors=[]
      for(const theme of ['vine','ice']) await visit(browser,url,'yako',async game=>{
        await game.locator('[data-cmd=riichi]').click()
        await game.locator('.drawn[data-action]').click()
        const band=game.locator('[data-extension=riichi]')
        await band.waitFor()
        colors.push(await band.locator('strong').evaluate(el=>getComputedStyle(el).color))
        await game.locator('.bet-anchor').first().waitFor({state:'attached'})
        assert.equal(await band.count(),0)
      },{mobile,theme})
      assert.notEqual(colors[0],colors[1])
      console.log(engine.name(),'stats, tools, commentary and riichi passed')
    } finally { await browser.close() }
  }
})

// Rebuild the same game ID with exactly one registration added, then removed.
// Keep the module on disk in all three runs. No page script changes or stubs.
if (!process.env.BROWSERS || process.env.BROWSERS.split(',').includes('chromium')) {
  const browser=await chromium.launch()
  let initial
  try {
    for (const enabled of [false,true,false]) {
      await withGames(async url => {
        await visit(browser,url,'plain-plus',async game=>{
          const result=await victory(game,enabled,false)
          initial ??= result
          assert.deepEqual(result,initial)
          assert.deepEqual(await game.evaluate(()=>window.seen),enabled?['halo']:[])
        },{scene:'yakuman',removed:!enabled})
      }, () => {
        const registry=readGames(true)
        const game=registry.games['plain-plus']
        if (enabled) game.extensions=game.extensions.filter(e=>e.id==='halo')
        else delete game.extensions
        const {prefix, ...manifest}=game
        validateGame(manifest)
        return registry
      })
    }
    console.log('Same saved hand and result before adding the halo, with it, and after removal')
  } finally { await browser.close() }
}
