// node scripts/level2-study/probe-check.mjs
import assert from 'node:assert/strict'
import { mount, checkGeometry } from '../../tests/table-layout.mjs'
import { chromium } from 'playwright'
import { withGames } from '../../tests/framework-server.mjs'
import { all } from './plan.mjs'
import { observeTrial } from './watch.mjs'

// A slot includes two vertical faces below its top. Those faces can be
// occluded where the runs join. The top surfaces must never intersect.
function wallClearance() {
  const stacks = [...document.querySelectorAll('.tiles-wall [data-run] > div')]
  if (stacks.length !== 68) return ['missing wall slots']
  const pieces = [...document.querySelectorAll('.river-shadow,.opponent-hand :is(i,.mj-tile:not(.mj-tile--back)),.nameplate,.compass,.dora,.table-summary')]
  const obstacles = pieces.map(el => [el.className, el.getBoundingClientRect()]).filter(([,r])=>r.width && r.height)
  const errors = []
  // In the deepest rack the first and last tiles can reach the dora
  // panel or the player's permanent badge without hitting the wall.
  const panels = [...document.querySelectorAll('.nameplate,.dora,.table-summary')].map(el => el.getBoundingClientRect())
  for (const tile of pieces.filter(el => el.closest('.opponent-hand'))) {
    const r = tile.getBoundingClientRect()
    for (const panel of panels) {
      if (Math.min(panel.right,r.right) - Math.max(panel.left,r.left) > .1 &&
          Math.min(panel.bottom,r.bottom) - Math.max(panel.top,r.top) > .1)
        errors.push(['opponent rack / panel',r.x,r.y])
    }
  }
  const felt = document.querySelector('#felt').getBoundingClientRect()
  const hidden = stacks.map(s => s.lastElementChild).filter(el => el.hidden)
  for (const el of hidden) el.hidden = false
  const caps = stacks.map(s => {
    const cap = s.lastElementChild.querySelector('.wall-cap')
    if (!cap) return null
    const matrix = cap.getScreenCTM(), step = cap.getTotalLength() / 20
    return Array.from({length:20}, (_,i) => cap.getPointAtLength(i*step).matrixTransform(matrix))
  })
  for (const el of hidden) el.hidden = true
  if (document.querySelector('#felt[data-perspective]') && caps.some(p=>!p)) errors.push('missing projected face')
  function separated(a,b) {
    return a.some((p,i) => {
      const q = a[(i+1)%a.length]
      const dx = q.x-p.x, dy = q.y-p.y
      const along = r => ((r.x-p.x)*dy - (r.y-p.y)*dx)/Math.hypot(dx,dy)
      return Math.max(...a.map(along)) <= Math.min(...b.map(along)) + .1
    })
  }
  for (const [i, stack] of stacks.entries()) {
    const r = stack.getBoundingClientRect()
    if (!r.width || !r.height || r.top < felt.top || r.bottom > felt.bottom ||
        r.left < felt.left || r.right > felt.right) errors.push([i,'outside felt'])
    for (const [name, other] of obstacles) {
      if (typeof name === 'number' && Math.floor(name/17) === Math.floor(i/17)) continue
      const dx = Math.min(other.right,r.right)-Math.max(other.left,r.left)
      const dy = Math.min(other.bottom,r.bottom)-Math.max(other.top,r.top)
      if (dx<=.1 || dy<=.1) continue
      if (caps[i] && caps[name] && (separated(caps[i],caps[name]) || separated(caps[name],caps[i]))) continue
      errors.push([i,name,dx.toFixed(1),dy.toFixed(1)])
    }
    obstacles.push([i,r])
  }
  return errors
}

function checkSpace(game, boxes, hubLabels = false) {
  const labels = hubLabels ? ['rules'] : ['dora', 'name0', 'name1', 'name2', 'name3']
  const parts = ['own', 'right', 'far', 'left', 'hub', ...labels,
    'river0', 'river1', 'river2', 'river3']
  for (const [i, key] of parts.entries()) {
    assert.ok(boxes[key], game + ' missing ' + key)
    const [x, y, w, h] = boxes[key]
    for (const other of parts.slice(0, i)) {
      const [a, b, u, v] = boxes[other]
      assert.ok(x + w <= a || a + u <= x || y + h <= b || b + v <= y, game + ' overlap ' + key + ' / ' + other)
    }
  }
}

async function checkInspection(f) {
  const toggle = f.locator('.rail-inspect [data-cmd=labels]')
  const physical = () => f.evaluate(() => [...document.querySelectorAll(
    '.tiles-wall [data-run] > div,.compass-face,.center-seat,.opponent-hand .tile-solid,.river-shadow,.hand-tile'
  )].map(el => {
    const {x,y,width,height} = el.getBoundingClientRect()
    return [x,y,width,height]
  }))
  const before = await physical()
  async function inspect(opener, content) {
    await f.locator(opener).click()
    await f.locator('#dialog[open] ' + content).waitFor()
    await f.locator('#dialog [data-cmd=close]').click()
    await f.locator('#dialog[open]').waitFor({state:'hidden'})
    assert(await f.locator(opener).evaluate(el => document.activeElement === el), opener + ' focus restored')
  }
  const seats = f.locator('.center-seat .seat-label:visible')
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
  assert.equal(await f.locator('.nameplate:visible,.dora:visible,.call-muted').count(), 0)
  assert.equal(await seats.count(), 4)
  assert.equal(await f.locator('.hub-counters [aria-label]:visible').count(), 2)
  assert.match(await f.locator('.table-summary').innerText(), /一局戦[\s\S]+喰いタンあり[\s\S]+赤ドラあり/)
  await inspect('.table-summary', '.rule-table')
  await inspect('.rail-inspect [data-cmd=dora]', '.dora-guide')

  await toggle.press('Space')
  await settle(f)
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  assert.equal(await f.locator('.table-summary:visible').count(), 0)
  assert.equal(await f.locator('.nameplate:visible').count(), 4)
  assert.deepEqual(await seats.allTextContents(), await f.locator('.nameplate .seat-name').evaluateAll(nodes =>
    nodes.sort((a,b) => a.closest('button').dataset.riverOwner - b.closest('button').dataset.riverOwner)
      .map(el => el.textContent)))
  checkSpace('slate expanded', await f.evaluate(() => window.study.geometry()))
  assert.deepEqual(await f.evaluate(wallClearance), [], 'slate expanded')
  assert.deepEqual(await physical(), before, 'showing labels shifted the table')
  await inspect('.dora-inspect', '.dora-guide')
  await inspect('.nameplate.seat-3', '.river-tabs [data-seat="3"][aria-pressed=true]')
  await toggle.click()
  await settle(f)
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
  assert.equal(await f.locator('.nameplate:visible,.dora:visible').count(), 0)
  assert(await f.locator('.table-summary').isVisible())
  assert.deepEqual(await physical(), before, 'hiding labels shifted the table')
}

async function checkPon(page, url) {
  // A live response to East. Only the pair in hand can be used to pon.
  await page.goto(url + 'tests/level2.html?game=slate&scene=pon&manual=1')
  const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame()
  const hand = f.locator('#rack .hand-tile')
  assert.equal(await hand.count(), 13)
  assert.deepEqual(await hand.evaluateAll(nodes => nodes.filter(el => !el.classList.contains('call-muted'))
    .map(el => el.querySelector('.mj-tile').dataset.face)), ['z1','z1'])
  assert(await f.locator('#rack .call-muted').evaluateAll(nodes => nodes.every(el => getComputedStyle(el).filter !== 'none')))
  await f.locator('#rack .call-btn.pass').click({trial:true})
  await f.getByRole('button',{name:'ポン',exact:true}).click()
  await f.locator('#rack .hand-tile[data-action]').first().waitFor()
  assert.equal(await hand.count(), 11)
  assert.equal(await f.locator('#rack .call-muted').count(), 0)
}

async function settle(f) {
  // Let ResizeObserver apply the new river plan before measuring its tiles.
  await f.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
}

async function check(browser, url, game, width, height, time, discardWidth) {
  const { source } = all.find(r => r.game === game && r.kind === 'table' && r.source.time === time)
  const page = await browser.newPage({ viewport: { width, height } })
  try {
    await page.goto(url + 'tests/level2.html?game=' + game + '&scene=table&manual=1')
    let f = await (await page.waitForSelector('#game:not([inert])')).contentFrame()
    assert.deepEqual(await f.evaluate(() => [innerWidth, innerHeight]), [width, height])
    await f.evaluate(observeTrial)
    await settle(f)
    const boxes = await f.evaluate(() => window.study.geometry())
    checkSpace(game, boxes, game === 'slate')
    if (game === 'slate') {
      assert.deepEqual(await f.evaluate(wallClearance), [], game)
      await checkInspection(f)
    }
    for (const key of ['hub', 'tile']) {
      for (const [axis, scale] of [[2, width / source.width], [3, height / source.height]]) {
        const target = source.boxes[key][axis] * scale
        assert.ok(Math.abs(boxes[key][axis] - target) <= 2, game + ' ' + key + ' near ' + target)
      }
    }
    assert.equal(Math.round(boxes.discard[2]), discardWidth, game + ' discard width')

    for (let seat = 0; seat < 4; seat++) {
      await f.locator('.center-seat.seat-' + seat + ' .table-score').click()
      await f.locator('#dialog[open] .river-tabs [data-seat="' + seat + '"][aria-pressed=true]').waitFor()
      await f.locator('#dialog [data-cmd=close]').click()
    }
    const river = f.locator('.river-anchor.seat-0 .mj-tile')
    const count = await river.count()
    await f.locator('#rack .hand-tile[data-action]').first().click({ trial: true })
    await f.locator('#rack .drawn[data-action]').click()
    await river.nth(count).waitFor()
    // Restore a paused human decision so the CPU cannot redraw the
    // synthetic 27-discard board while the test is reading its geometry.
    await page.reload()
    f = await (await page.waitForSelector('#game:not([inert])')).contentFrame()
    await f.evaluate(mount, {names:['あなた','二','三','四'],lineup:['a','b','c','d']})
    for (const seat of [0,1,2,3]) {
      await f.evaluate(id => window.showTable(27,id,3), seat)
      await settle(f)
      assert.deepEqual(await f.evaluate(checkGeometry), [], game + ' 27 discards / seat ' + seat)
      if (game === 'slate') assert.deepEqual(await f.evaluate(wallClearance), [], game + ' wall / seat ' + seat)
    }
    if (game === 'slate') {
      // The 8 px reduction forces a second kan tier before the rack tiles
      // shrink. It previously switched to parallel and covered the left meld.
      for (const [width, height, pair] of [[1024,768,false], [1024,760,true], [942,707,true], [1024,768,false]]) {
        await page.setViewportSize({ width, height })
        await f.waitForFunction(([w,h]) => innerWidth === w && innerHeight === h, [width,height])
        await settle(f)
        const label = 'SLATE ' + width + '×' + height
        assert.equal(await f.locator('#felt[data-deep-wall][data-perspective]').count(), 1, label)
        assert.equal(await f.locator('#felt[data-pair-kans-sides]').count(), Number(pair), label)
        assert.deepEqual(await f.evaluate(checkGeometry), [], label)
        assert.deepEqual(await f.evaluate(wallClearance), [], label)
        await f.evaluate(() => window.checkTurnSizes())
        assert.deepEqual(await f.evaluate(wallClearance), [], label + ' four direct kans')
        await f.evaluate(() => window.showTable(27,3,3))
      }
      await f.evaluate(() => window.showTable(18,3,0,'draw'))
      assert.equal(await f.locator('.seat-declaration:visible').count(), 4)
      await checkPon(page, url)
    }
    console.log(game, width + '×' + height, 'layout, input and 27 discards passed, discard width', discardWidth, 'px')
  } finally { await page.close() }
}

await withGames(async url => {
  const browser = await chromium.launch()
  try {
    await check(browser, url, 'slate', 1024, 768, '00:45.000', 37)
    await check(browser, url, 'voltage', 1144, 582, undefined, 29)
  } finally { await browser.close() }
})
