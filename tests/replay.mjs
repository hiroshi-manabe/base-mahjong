import { checkLive } from './fixtures/replay-live.mjs'
// Exercise the shipped room, renderer and worker without replacing a
// suspended match. Only the initial free-play checkpoint is seeded.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright'
import { preview } from 'vite'
import { games } from '../src/games/catalog.js'
import { playersFor } from '../src/games/players.js'
import { rulesForMatch } from '../src/engine/rules.js'
import { presentationCheckpoint } from './fixtures/presentation.mjs'

const desktop = { width: 1140, height: 780 }
const phone = { width: 375, height: 680 }

async function check(browser, url, gameId, count) {
  const cast = playersFor(gameId).slice(0, 4)
  const saved = {
    version: 2, gameId, rules: rulesForMatch({ length: 'single' }),
    lineup: cast.map(p => p.id), names: cast.map(p => p.name),
    firstDealer: 0, round: presentationCheckpoint().round, decisions: [],
  }
  const log = [{ round: '東一局', text: '0本場　配牌' }]
  const { prefix } = games[gameId]
  const prefs = { speed: 2, muted: true, music: false, concise: true, confirm: false }
  const localStorage = Object.entries({ checkpoint: saved, log, prefs })
    .map(([key, data]) => ({ name: prefix + key, value: JSON.stringify(data) }))
  const touch = gameId === 'tsukikage' && browser.browserType().name() !== 'firefox'
  const page = await browser.newPage({
    isMobile: touch, hasTouch: touch,
    reducedMotion: 'reduce', viewport: desktop,
    storageState: { cookies: [], origins: [{ origin: new URL(url).origin, localStorage }] },
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(12000)
  const screen = touch ? page.frameLocator('#play-viewport') : page
  const $ = selector => screen.locator(selector)
  const room = $('.bm-room')
  const press = locator => touch ? locator.tap() : locator.click()
  const cmd = name => press($('[data-r="' + name + '"]:visible'))
  const wall = $('.bm-wall')
  const inspect = name => wall.locator('[data-w="'+name+'"]')
  const clickWall = name => press(inspect(name))
  const live = wall.locator('[data-part=live]')
  const total = count===3 ? 55 : 70
  const stock = () => wall.locator('[data-total]').evaluateAll(list=>list.reduce((n,el)=>n+Number(el.dataset.total),0))
  async function wallFits() {
    assert.deepEqual(await wall.evaluate(el => [el,el.querySelector('.bm-wall-content')].filter(box =>
      box.scrollWidth > box.clientWidth+1 || box.getBoundingClientRect().bottom > innerHeight+1).map(box=>box.className)),[])
  }
  const launcher = $('#foyer [data-cmd="replay"]:visible')
  const resume = $('#foyer [data-cmd="resume"]:visible').first()
  async function shot(name) {
    if (process.env.REPLAY_SHOTS) await page.screenshot({
      path: [process.env.REPLAY_SHOTS, browser.browserType().name() + '-' + gameId + '-' + name + '.png'].join('/'),
    })
  }
  const unchanged = async () => {
    const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), prefix + key)
    assert.deepEqual(await read('checkpoint'), saved)
    assert.deepEqual(await read('log'), log)
    assert.equal(await read('final'), null)
  }
  async function fits() {
    const overflow = await room.evaluate(box => [...box.querySelectorAll('#bm-compose, .bm-hand, .bm-rack, .bm-draws'), box]
      .filter(el => el.scrollWidth > el.clientWidth + 1)
      .map(el => [el.className || el.id, el.clientWidth, el.scrollWidth]))
    assert.deepEqual(overflow, [], 'Replay overflows at ' + page.viewportSize().width + 'px: ' + JSON.stringify(overflow))
  }
  try {
    await page.goto(new URL('?game=' + gameId, url).href)
    await resume.waitFor()
    await press(launcher)
    await cmd('new')
    const edit = room.locator('.bm-editor')
    const field = name => edit.locator('[name="' + name + '"]')
    await field('count').selectOption('3')
    assert.equal(await edit.locator('[data-tile=m5]').count(), 0)
    await press(edit.locator('[data-tile=m9]'))
    assert.equal(await field('yaku').locator('option[value="三色同順"]').count(), 0)
    await field('count').selectOption('4')
    assert.equal(await edit.locator('[data-tile=m5]').count(), 1)
    assert.equal(await field('yaku').locator('option[value="三色同順"]').count(), 1)
    assert.equal(await edit.locator('[data-slot=hand0] [data-face]').count(), 0)
    await field('count').selectOption(String(count))
    if (count === 3) await edit.locator('[data-slot=hand0] [data-face=m9]').waitFor()
    await fits()
    await shot('editor')
    await page.setViewportSize(phone)
    await fits()
    await press(edit.locator('[data-slot=hand0]'))
    await press(edit.locator('[data-tile=p0]'))
    assert(await edit.locator('[data-tile=p0]').isDisabled())
    await press(edit.locator('[data-slot=draw0]'))
    await press(edit.locator('[data-tile=s0]'))
    await press(edit.locator('[data-slot=indicator]'))
    await press(edit.locator('[data-tile=z7]'))
    await shot('phone')
    await field('title').fill('配牌テスト')
    await field('goal').selectOption('yaku')
    await field('yaku').selectOption('平和')
    await field('lizhibang').fill('1')
    await press(edit.locator('[type=submit]'))
    assert.match(await edit.locator('[role=alert]').innerText(), /供託/)
    await press(edit.locator('[data-balance]'))
    await press(edit.locator('[type=submit]'))
    await room.locator('.bm-seat[data-player="0"] .bm-hand [data-face=p0]').waitFor()
    await room.locator('.bm-facts [data-face=z7]').waitFor()
    assert.equal(await room.locator('.bm-seat').count(), count)
    await fits()
    await shot('study')
    await cmd('wall')
    await live.locator('[data-status=drawn] [data-face=s0]').waitFor()
    await wall.locator('[data-part=dora] [data-revealed] [data-face=z7]').waitFor()
    await wallFits()
    await shot('wall-mobile')
    await clickWall('counts')
    assert.equal(await stock(),total-1)
    await wallFits()
    await clickWall('close')
    await cmd('save')
    await cmd('list')
    await room.getByText('配牌テスト', { exact: false }).first().waitFor()
    await unchanged()

    await page.setViewportSize(desktop)
    await page.reload()
    await press(launcher)
    await room.getByText('配牌テスト', { exact: false }).first().waitFor()
    await press(room.locator('[data-r=example][data-count="' + count + '"]'))
    const slider = room.locator('[data-step]')
    const draw = room.locator('.bm-seat[data-player="0"] .bm-draw [data-face=z5]')
    await draw.waitFor()
    assert.equal(await slider.inputValue(), '1')

    assert.equal(await wall.count(),0)
    await cmd('wall')
    assert.equal(await live.locator('.bm-slot').count(), total)
    await live.locator('[data-next] [data-face=z1]').waitFor()
    await inspect('seat').selectOption('1')
    await live.locator('[data-next][data-own] [data-face=z1]').waitFor()
    await wallFits()
    await shot('wall')
    await inspect('mode').selectOption({index:1})
    assert.equal(await live.locator('[data-own]').count(),1)
    await clickWall('next')
    await clickWall('next')
    assert.equal(await live.locator('[data-status=drawn]').count(),2)
    await clickWall('prev')
    await inspect('seek').press('Home')
    assert.equal(await live.locator('[data-status=drawn]').count(),0)
    await clickWall('counts')
    assert.equal(await stock(),total)
    await shot('counts')
    await clickWall('next')
    assert.equal(await stock(),total-1)
    await inspect('seat').selectOption('0')
    await clickWall('close')
    assert.equal(await slider.inputValue(),'1')
    assert.equal(await room.locator('[data-r=reveal]').getAttribute('aria-pressed'),'false')

    // Export with the default privacy setting. Reopen a copy from another
    // game with markup in its name, then edit its original deal.
    await press(room.locator('summary').filter({ hasText: '書き出し' }))
    const downloading = page.waitForEvent('download')
    await cmd('download')
    const file = await downloading
    const copy = JSON.parse(await readFile(await file.path(), 'utf8'))
    assert.deepEqual(copy.names, Array.from({ length: count }, (_, i) => '席' + (i + 1)))
    assert(!copy.lineup)
    copy.gameId = gameId === 'base' ? 'tsukikage' : 'base'
    copy.names[0] = '<i>名前</i>'
    await cmd('list')
    const load = data => room.locator('input[type=file]').setInputFiles({
      name: 'position.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
    })
    await load({})
    await room.getByText('読み込めません', { exact: false }).waitFor()
    await load({...copy,estimated:true})
    await cmd('wall')
    assert.equal(await live.locator('[data-face]').count(),0)
    assert.equal(await live.locator('.bm-unknown').count(),total)
    await clickWall('counts')
    assert.equal(await stock(),0)
    assert.match(await wall.innerText(),/不明/)
    await clickWall('close')
    await cmd('list')
    await load(copy)
    await draw.waitFor()
    assert.match(await room.locator('[data-seat-view="0"]').textContent(), /<i>名前<\/i>/)
    await cmd('edit')
    assert.equal(await edit.locator('.bm-seats i').count(), 0)
    await edit.locator('[data-slot=draw0] [data-face=z5]').waitFor()
    await field('count').selectOption(count === 3 ? '4' : '3')
    await field('count').selectOption(String(count))
    await edit.locator('[data-slot=draw0] [data-face=z5]').waitFor()
    await press(edit.locator('[type=submit]'))
    await draw.waitFor()
    assert.equal(await slider.getAttribute('max'), '1')
    await press(room.locator('summary').filter({ hasText: '手順を編集' }))
    await cmd('add')
    assert.equal(await slider.inputValue(), '2')
    await press(room.locator('summary').filter({ hasText: '練習問題を作る' }))
    const task=room.locator('.bm-task')
    await task.locator('[name=goal]').selectOption('2')
    await task.locator('[name=points]').fill('16000')
    await press(task.locator('[type=submit]'))
    assert.equal(await slider.inputValue(), '2')
    assert.match(await room.locator('.bm-practice').innerText(), /16,000点以上/)
    await cmd('list')
    await press(room.locator('[data-r=example][data-count="' + count + '"]'))
    await draw.waitFor()
    const opponent = room.locator('.bm-seat[data-player="1"] .bm-hand [data-face]')
    const before = await opponent.count()
    await cmd('reveal')
    assert.deepEqual([before, await opponent.count()].sort((a, b) => a - b), [0, 13])
    await cmd('next')
    await room.locator('.bm-river [data-face=z2]').waitFor()
    await cmd('prev')
    await draw.waitFor()
    await slider.press('End')
    await room.locator('.bm-outcome').waitFor()
    await slider.press('Home')
    await room.locator('[data-speed]').selectOption({ label: '4倍' })
    await cmd('wall')
    await clickWall('play')
    await room.locator('.bm-outcome').waitFor()
    assert.equal(await live.locator('[data-next]').count(),0)
    await clickWall('close')
    await slider.press('Home')
    await cmd('next')
    await draw.waitFor()
    await fits()
    await cmd('board')
    await $('#table[data-review] #rack .drawn [data-face=z5]').waitFor()
    assert(await $('#rack').evaluate(el => el.inert))
    await shot('board')
    const geometry=()=>$('#table').evaluate(el=>[...el.querySelectorAll('.hand-tile,.rack-anchor,.compass,.river-anchor')].map(t=>{
      const {x,y,width,height}=t.getBoundingClientRect()
      return [x,y,width,height]
    }))
    for (const viewport of [desktop,{width:667,height:375},{width:375,height:515}]) {
      await page.setViewportSize(viewport)
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const original=await geometry()
      await cmd('wall')
      assert.equal(await inspect('seek').inputValue(),'1')
      await wallFits()
      await clickWall('split')
      await wallFits()
      await shot('split-'+viewport.width)
      if (touch) await clickWall('close')
      else await page.keyboard.press('Escape')
      await wall.waitFor({state:'detached'})
      assert.deepEqual(await geometry(),original)
      const covered = await $('#table').evaluate(table => {
        const buttons=[...table.querySelectorAll('.bm-review-bar > *')].map(el=>el.getBoundingClientRect())
        return [...document.querySelectorAll('#felt .nameplate, #felt .dora')].some(el=>{
          const b=el.getBoundingClientRect()
          return buttons.some(a=>a.top<b.bottom && a.bottom>b.top && a.left<b.right && a.right>b.left)
        })
      })
      assert(!covered, 'Replay controls cover the far seat or indicator at '+viewport.width)
    }
    await page.setViewportSize(desktop)
    await cmd('study')
    await draw.waitFor()
    await cmd('branch')
    await $('#rack .drawn[data-action]:enabled [data-face=z5]').waitFor()
    assert.equal(await $('#table[data-review]').count(), 0)
    assert.equal(await $('#felt[data-sanma]').count(), count === 3 ? 1 : 0)
    await unchanged()
    await press($('#game-rail [data-cmd=table-menu]'))
    await press($('#dialog [data-cmd=practice-wall]'))
    await live.locator('[data-next] [data-face=z1]').waitFor()
    assert.equal(await live.locator('[data-status=drawn]').count(),1)
    assert.equal(await inspect('play').count(),0)
    await clickWall('counts')
    assert.equal(await stock(),total-1)
    await clickWall('close')
    await $('#rack .drawn[data-action]:enabled [data-face=z5]').waitFor()
    const exit = $('#dialog .table-exit')
    assert.match(await exit.innerText(), /牌譜/)
    await press(exit)
    await draw.waitFor()
    await unchanged()

    // Take over at the ron decision as well. Settle and return to the
    // selected step, without overwriting any real match or its journal.
    await slider.press('End')
    await room.locator('.bm-outcome').waitFor()
    await cmd('prev')
    await cmd('branch')
    await press($('#rack .call-btn.win'))
    await press($('#dialog .score-primary[data-action]'))
    await $('#dialog .score-final').waitFor()
    assert.match(await $('#dialog .score-controls').innerText(), /^達成.*和了/)
    await press($('#dialog .score-controls [data-cmd=title]'))
    await room.locator('.bm-river [data-face=z1]').waitFor()
    await unchanged()
    await page.reload()
    await press(resume)
    await $('#rack .drawn[data-action]:enabled [data-face=s9]').waitFor()
    await press($('#game-rail [data-cmd=table-menu]'))
    assert.equal(await $('#dialog [data-cmd=practice-wall],.bm-wall').count(),0)
    assert.deepEqual(errors, [])
  } catch (error) {
    await shot('failure')
    console.error(gameId, errors, (await $('body').innerText()).slice(-700))
    throw error
  } finally { await page.close() }
}

let server
try {
  if (!process.env.SMOKE_URL)
    server = await preview({ base: '/base-mahjong/', preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
  const url = process.env.SMOKE_URL || server.resolvedUrls.local[0]
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',').map(s => s.trim())) {
    const browser = await ({ chromium, firefox, webkit })[name].launch()
    try {
      await checkLive(browser, url)
      await check(browser, url, 'base', 4)
      await check(browser, url, 'tsukikage', 3)
      console.log(name + ' replay editor, study, playback, table, takeover and isolated saves passed')
    } finally { await browser.close() }
  }
} finally { await server?.close() }
