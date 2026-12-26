// node scripts/level2-study/fixed-check.mjs
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { readGames } from '../game-files.mjs'
import { withGames } from '../../tests/framework-server.mjs'

const { games } = readGames(true)
async function check(browser, url, game) {
  const { table } = games[game]
  const [width, height] = table.resolution.landscape
  const page = await browser.newPage({ viewport: { width: 1366, height: 960 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(25000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const open = async () => {
    await page.goto(url + 'tests/level2-fixed.html?game=' + game)
    const viewer = await (await page.waitForSelector('#trial')).contentFrame()
    const f = await (await viewer.waitForSelector('#game:not([inert])')).contentFrame()
    assert.equal(await f.locator('body').getAttribute('data-game'), game)
    assert.equal(await page.locator('[data-orientation][aria-pressed=true]').getAttribute('data-orientation'), table.orientation)
    assert.equal(await page.locator('[data-mode=fixed]').getAttribute('aria-pressed'), 'true')
    return f
  }
  try {
    let f = await open()
    const getHand = () => f.locator('.hand-tile[data-action]').evaluateAll(nodes => nodes.map(n => n.dataset.action))
    const hand = await getHand()
    assert.equal(hand.length, 14)

    // Compute physical touch positions independently of Playwright's
    // transformed-frame locators, including the letterbox and quarter turn.
    async function view(w, h, angle = 0) {
      await f.waitForFunction(([x,y]) => innerWidth === x && innerHeight === y, [w,h])
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      assert.deepEqual(await getHand(), hand)
      // Both trials request perspective. The small portrait overrides
      // cannot fit SLATE's four walls beside the angled racks.
      const fallback = table.wall === 'tiles' && w < h
      const perspective = table.projection === 'perspective' && !fallback
      assert.equal(await f.locator('#felt[data-perspective]').count(), Number(perspective), game+' '+w+'×'+h)
      assert.equal(await page.locator('#hint').textContent(), perspective ? '遠近' : fallback ? '平行（退避）' : '平行')
      if (fallback) {
        const overlap = await f.evaluate(() => {
          const rects = css => [...document.querySelectorAll(css)].map(el => el.getBoundingClientRect()).filter(r => r.width)
          const hands = rects('.opponent-hand .tile-solid')
          const wall = rects('.tiles-wall i')
          return hands.some(a => wall.some(b => Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1 &&
            Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1))
        })
        assert.equal(overlap, false, 'parallel fallback must keep the wall clear of all three hands')
      }
      const stage = await page.locator('main').boundingBox()
      const box = await page.locator('#trial').boundingBox()
      const [a,b] = angle ? [h,w] : [w,h]
      const k = Math.min(stage.width / a, stage.height / b)
      const left = stage.x + (stage.width - a * k) / 2, top = stage.y + (stage.height - b * k) / 2
      assert.ok(Math.abs(left - box.x) < 1 && Math.abs(top - box.y) < 1 &&
        Math.abs(box.width - a * k) < 1 && Math.abs(box.height - b * k) < 1, 'centre and fit entire game')
      return async target => {
        const [x,y] = await target.evaluate(el => {
          const r = el.getBoundingClientRect()
          return [r.x + r.width / 2, r.y + r.height / 2]
        })
        const [u,v] = angle === 90 ? [h-y,x] : angle === -90 ? [y,w-x] : [x,y]
        await page.touchscreen.tap(left + u * k, top + v * k)
      }
    }
    async function scores(tap) {
      for (let seat = 0; seat < 4; seat++) {
        await tap(f.locator('.center-seat.seat-' + seat + ' .table-score'))
        await f.locator('#dialog[open] .river-tabs [data-seat="' + seat + '"][aria-pressed=true]').waitFor()
        await tap(f.locator('#dialog [data-cmd=close]'))
        await f.locator('#dialog[open]').waitFor({ state: 'hidden' })
      }
    }
    async function discard(tap, index) {
      const button = f.locator('.hand-tile[data-action]').nth(index)
      const face = await button.locator('.mj-tile').getAttribute('data-face')
      const river = f.locator('.river-anchor.seat-0 .mj-tile')
      const next = await river.count()
      await tap(button)
      await river.nth(next).waitFor()
      assert.equal(await river.nth(next).getAttribute('data-face'), face)
    }

    await view(width, height)
    await page.setViewportSize({ width: 320, height: 568 })
    await scores(await view(width, height))
    await page.locator('#turn').tap()
    await scores(await view(width, height, 90))
    await page.locator('[data-orientation=auto]').tap()
    await view(390, 844)
    await page.locator('[data-mode=responsive]').tap()
    const stage = await page.locator('main').boundingBox()
    await view(320, stage.height)
    await page.locator('[data-orientation=landscape]').tap()
    await view(stage.height, 320)
    await page.locator('[data-mode=fixed]').tap()
    await discard(await view(width, height), 0)

    f = await open()
    await page.locator('[data-orientation=portrait]').tap()
    await page.setViewportSize({ width: 844, height: 390 })
    await scores(await view(390, 844))
    await page.locator('#turn').tap()
    const rotated = await view(390, 844, -90)
    await scores(rotated)
    await discard(rotated, -1)
    assert.deepEqual(errors, [])
    console.log(browser.browserType().name(), game, 'size, orientation, physical score and tile taps passed')
  } finally { await page.close() }
}

await withGames(async url => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      await check(browser, url, 'slate')
      await check(browser, url, 'voltage')
    } finally { await browser.close() }
  }
})

// Separate the projection choice from the host size. Keep VOLTAGE's art,
// fixture and controls, changing only its declared projection in this run.
await withGames(async url => {
  const browser = await chromium.launch()
  try {
    const p = await browser.newPage()
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.goto(url+'tests/level2-fixed.html?game=voltage&mode=responsive&orientation=landscape')
    const viewer = await (await p.waitForSelector('#trial')).contentFrame()
    const f = await (await viewer.waitForSelector('#game:not([inert])')).contentFrame()
    for (const [width,height] of [[1350,810],[780,440],[390,844]]) {
      await p.setViewportSize({width,height})
      const stage = await p.locator('main').boundingBox()
      await f.waitForFunction(w => innerWidth === w,Math.max(stage.width,stage.height))
      await f.locator('#rack .hand-tile[data-action]').first().waitFor()
      assert.equal(await f.locator('#felt[data-perspective]').count(),0)
      assert.equal(await f.locator('.compass .center-seat').count(),4)
    }
    assert.deepEqual(errors,[])
    console.log('chromium voltage, independent parallel camera across responsive sizes passed')
  } finally { await browser.close() }
}, () => {
  const source = readGames(true)
  source.games.voltage.table = { ...source.games.voltage.table, projection:'parallel' }
  return source
})
