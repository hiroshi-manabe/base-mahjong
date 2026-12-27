// Exercise author timing against live checkpoint replays. Observe DOM
// transitions instead of racing the test driver against a 265 ms reveal.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { withGames } from './framework-server.mjs'
import { readGames } from '../scripts/game-files.mjs'

function observePhases() {
  const $ = selector => document.querySelector(selector)
  const log = window.phaseLog = { phases:[], reveals:[] }
  const positions = new WeakMap()
  new MutationObserver(changes => {
    for (const record of changes) for (const el of record.addedNodes) {
      if (el.dataset?.target === 'table.phase') {
        const phase = el.dataset.phase
        log.phases.push(phase)
        if (!el.inert || getComputedStyle(el).pointerEvents !== 'none') log.interactive = true
        if (phase === 'reveal') {
          const seat = $('.seat-declaration.speaking')?.closest('.nameplate').dataset.riverOwner
          log.reveals.push(seat)
          // Record the actual painted row at the instant of announcement,
          // before the asynchronous effect loads and the hand tilts.
          if (seat === '0') {
            positions.set(el,$('#rack .laid-hand').getBoundingClientRect())
          } else {
            const row = $('[data-physical-rack] .opponent-hand.seat-'+seat+' .laid-hand')
            const tiles = [...row.querySelectorAll(':scope > .meld-piece > .tile-solid')]
              .map(t => t.getBoundingClientRect())
            const left = Math.min(...tiles.map(t=>t.left)), right = Math.max(...tiles.map(t=>t.right))
            const top = Math.min(...tiles.map(t=>t.top)), bottom = Math.max(...tiles.map(t=>t.bottom))
            positions.set(el,{left,top,right,bottom})
          }
        }
      }
      if (el.classList?.contains('voltage-reveal') && positions.has(record.target)) {
        // Measure the actual swept edge and the transformed row that
        // anchors it, not a copy of the extension's input coordinates.
        const actual = el.getBoundingClientRect()
        const expected = positions.get(record.target)
        const delta = Math.max(...['left','right','top','bottom'].map(k=>Math.abs(expected[k]-actual[k])))
        const track = el.querySelector('.voltage-track')
        const r = track.getBoundingClientRect()
        const gap = Math.max(actual.top-r.bottom, r.top-actual.bottom, actual.left-r.right, r.left-actual.right)
        const durations = track.getAnimations({subtree:true}).map(a=>a.effect.getTiming().duration)
        const reverse = getComputedStyle(track).transform !== 'none'
        log.sweeps ??= []
        log.sweeps.push({kind:el.dataset.kind,delta,gap,durations,reverse})
      }
      if (el.classList?.contains('seat-announcement')) {
        const fx = $('#table-fx').getBoundingClientRect()
        const r = el.getBoundingClientRect()
        log.near = r.top > fx.top + fx.height / 2 && r.bottom <= fx.bottom + 1
        log.held = !$('#rack [data-action]')
        log.budget = el.style.getPropertyValue('--call-duration')
        log.contact = !!$('.winning-source') && !$('#dialog[open]')
        const shrink = el.querySelector('.call-stroke')?.getAnimations().find(a=>a.animationName==='shrink-call')
        if (shrink) log.shrink = shrink.effect.getKeyframes().map(k=>Number(k.scale))
      }
      if (el.dataset?.target === 'table.riichi') {
        const tile = $('.river-anchor.seat-0 .latest-tile').getBoundingClientRect()
        const r = el.getBoundingClientRect()
        log.clear = tile.bottom <= r.top || tile.top >= r.bottom || tile.right <= r.left || tile.left >= r.right
      }
    }
  }).observe(document, {subtree:true,childList:true})
}

async function checkPhases(browser, url) {
  const page = await browser.newPage({viewport:{width:1144,height:582}})
  const errors = []
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (/extension unavailable/.test(m.text())) errors.push(m.text()) })
  await page.addInitScript(observePhases)
  async function visit(game, scene) {
    await page.goto(url+'tests/level2.html?game='+game+'&scene='+scene,{waitUntil:'domcontentloaded'})
    const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame()
    return f
  }
  try {
    let f = await visit('slate','pon')
    await f.waitForFunction(()=>window.phaseLog.shrink)
    const pon = await f.evaluate(()=>window.phaseLog)
    assert(pon.near && pon.held)
    assert.equal(pon.budget,'1450ms')
    assert.deepEqual(pon.shrink,[2.2,1])
    await f.locator('#rack [data-action]').first().waitFor()
    assert.equal(await f.locator('.seat-announcement').count(),0)
    f = await visit('voltage','riichi')
    await f.waitForFunction(()=>window.phaseLog.clear !== undefined)
    const riichi = await f.evaluate(()=>window.phaseLog)
    assert(riichi.near && riichi.clear && riichi.held)
    assert.deepEqual(riichi.phases,['announce'])
    f = await visit('voltage','ron')
    await f.locator('#dialog[data-score-view=win]').waitFor()
    const ron = await f.evaluate(()=>window.phaseLog)
    assert(ron.near && ron.contact && !ron.interactive, JSON.stringify(ron))
    assert.equal(ron.budget,'770ms')
    assert.deepEqual(ron.phases,['contact','result'])
    assert.equal(await f.locator('.table-win,.winning-source').count(),0)
    f = await visit('voltage','draw')
    await f.waitForFunction(()=>window.phaseLog.reveals.length===4)
    assert.deepEqual((await f.evaluate(()=>window.phaseLog.reveals)).sort(),['0','1','2','3'])
    await f.locator('[data-target="table.phase"]').waitFor({state:'detached'})
    const { sweeps, interactive } = await f.evaluate(()=>window.phaseLog)
    assert(!interactive && sweeps?.length === 4, JSON.stringify(sweeps))
    assert.deepEqual(new Set(sweeps.map(s=>s.kind)), new Set(['tenpai','noten']))
    for (const sweep of sweeps) {
      assert(sweep.delta<=1 && sweep.gap>=5 && sweep.gap<=7,JSON.stringify(sweep))
      assert(sweep.durations.length===3 && sweep.durations.every(d=>d>0 && d<=265),JSON.stringify(sweep))
      assert.equal(sweep.reverse,sweep.kind==='noten')
    }
    assert.equal(await f.locator('.voltage-track').count(),0)
    await f.locator('[data-target="result.settlement"]').waitFor({state:'attached'})
    await page.emulateMedia({reducedMotion:'reduce'})
    f = await visit('voltage','draw')
    await f.locator('[data-target="result.settlement"]').waitFor({state:'attached'})
    assert.deepEqual(await f.evaluate(()=>window.phaseLog), {phases:[],reveals:[]})
    f = await visit('voltage','win')
    await f.locator('#dialog[data-score-view=win]').waitFor()
    assert.deepEqual(await f.evaluate(()=>window.phaseLog), {phases:[],reveals:[]})
    assert.deepEqual(errors,[])
    console.log(browser.browserType().name(),'seat anchors, shrinking pon, win contact, four reveal phases and reduced motion passed')
  } finally { await page.close() }
}

// Start one action before the riichi-ron fixture. Both decisions, the
// sideways discard and the unsettled stick come from the real worker.
async function checkOrder(browser,url) {
  const page=await browser.newPage({viewport:{width:1024,height:768}})
  page.setDefaultTimeout(16000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const send=Worker.prototype.postMessage
    Worker.prototype.postMessage=function(message,...args){
      if(message?.method==='start' && message.options?.resume) message.options.resume.decisions=[]
      return send.call(this,message,...args)
    }
  })
  try {
    for (const reduce of [false,true]) {
      await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'})
      await page.goto(url+'tests/level2.html?game=slate&scene=declaration&manual=1')
      const f=await (await page.waitForSelector('#game:not([inert])')).contentFrame()
      await f.locator('#rack .drawn[data-action]').click()
      const side='.river-anchor.seat-1'
      if(!reduce) {
        await f.locator('.riichi-sweep').waitFor()
        assert.equal(await f.locator(side+' .latest-tile,#rack [data-action],.bet-anchor .stick').count(),0)
      }
      const ron=f.locator('#rack .call-btn.win')
      await ron.waitFor()
      assert.equal(await f.locator('.riichi-sweep,.bet-anchor .stick').count(),0)
      assert.equal(await f.locator(side+' .mj-tile--sideways').count(),1)
      const tile=f.locator(side+' .latest-tile')
      const before=await tile.boundingBox()
      assert.equal(await f.locator('[data-call-pause]').count(),reduce?0:1)
      await ron.click()
      await f.locator('#dialog[data-score-view=win]').waitFor()
      assert.equal(await f.locator('[data-call-pause],[data-flight],.bet-anchor .stick').count(),0)
      const after=await tile.boundingBox()
      assert(reduce ? Math.abs(before.x-after.x)<.5 : before.x-after.x>2)
    }
    assert.deepEqual(errors,[])
    console.log(browser.browserType().name(),'pre-discard riichi, pending ron, rejected stick and reduced motion passed')
  } finally { await page.close() }
}

const registry = readGames(true)
registry.games.slate.table.announcements.riichi.order='beforeDiscard'
registry.games.slate.table.rendering.motion={callPause:true}
await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch()
    try { await checkOrder(browser,url); await checkPhases(browser,url) }
    finally { await browser.close() }
  }
},()=>registry)
