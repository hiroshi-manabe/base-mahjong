import assert from 'node:assert/strict'
import { games } from '../../src/games/catalog.js'
import { frames, readRecord } from '../../src/replay/records.js'

// Compare what the worker actually dealt and played. Portrait IDs belong
// to the host's cast and the event sequence restarts on a new worker.
function position({ event, players, hand, drawn, dora, remaining, riichiSticks, result }) {
  const { type, player, tile } = event
  return { type, player, tile, players: players.map(({ characterId, ...p }) => p),
    hand, drawn, dora, remaining, riichiSticks, result }
}

async function finish(page) {
  await page.waitForFunction(() => {
    if (document.querySelector('dialog[open] .standings')) return true
    const buttons = document.querySelector('dialog[open]')
      ? ['[data-score=skip]', '.score-primary[data-action]']
      : ['.call-btn.win', '.hand-tile.drawn[data-action]', '.hand-tile[data-action]', '.call-btn[data-action]']
    for (const selector of buttons) {
      const button = document.querySelector(selector)
      if (button?.getClientRects().length && !button.disabled && !button.closest('[inert]')) {
        button.click()
        break
      }
    }
    return false
  }, null, { polling: 60, timeout: 90000 })
}

async function play(browser, url, gameId, count) {
  const { prefix } = games[gameId]
  const prefs = { speed: 2, muted: true, music: false, concise: true, confirm: false, noCalls: true, autoWin: true }
  const localStorage = Object.entries({ prefs, players: count })
    .map(([key, value]) => ({ name: prefix + key, value: JSON.stringify(value) }))
  const page = await browser.newPage({
    reducedMotion: 'reduce', viewport: { width: 1140, height: 780 },
    storageState: { cookies: [], origins: [{ origin: new URL(url).origin, localStorage }] },
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(15000)
  const cmd = name => page.locator('[data-cmd="' + name + '"]:visible').first().click()
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), prefix + key)
  const draw = page.locator('#rack .hand-tile.drawn[data-action]:enabled')
  const room = page.locator('.bm-room')
  try {
    // Start with the CPU on our right. Keep the real shuffle, all CPU
    // choices and presentation acknowledgements, skipping only CPU dwell.
    await page.addInitScript(() => {
      const send = Worker.prototype.postMessage
      Worker.prototype.postMessage = function (message, ...args) {
        if (message?.method === 'start') {
          const states = window.liveStates = []
          this.addEventListener('message', ({ data }) => {
            const { state } = data
            if (state && states.at(-1)?.event.seq !== state.event.seq) states.push(state)
            if (data.replay) window.liveReplay = data.replay
          })
          const options = { ...message.options, speedMs: 0 }
          if (!options.resume) options.firstDealer = 1
          message = { ...message, options }
        }
        return send.call(this, message, ...args)
      }
    })
    await page.goto(url + '?game=' + gameId)
    for (let attempt = 0; ; attempt++) {
      await cmd('choose')
      await page.locator('[name=length][value=single]').evaluate(input => input.click())
      await cmd('sit')
      // A rare opening win or abort can end a random deal before our turn.
      await draw.or(page.locator('dialog[open] .score-primary')).first().waitFor()
      if (await draw.isVisible()) break
      assert(attempt < 2, 'No human draw in three deals')
      await finish(page)
      await cmd('title')
    }
    await cmd('table-menu')
    await cmd('snapshot')
    await page.getByText('牌譜に保存済み', { exact: true }).waitFor()
    const seen = await page.evaluate(() => window.liveStates)
    const tile = seen.at(-1).drawn
    assert(seen.some(s => s.event.player > 0 && ['discard', 'riichi'].includes(s.event.type)))
    await page.locator('#dialog .table-exit').click()
    await page.locator('#foyer [data-cmd=resume]').first().waitFor()
    const saved = await read('checkpoint')
    assert.deepEqual(saved.replayHands, [])
    assert.equal(saved.lineup.length, count)
    await page.reload()
    await cmd('replay')
    await room.locator('[data-r=open]').first().click()
    assert.equal(await room.locator('[data-step]').inputValue(), String(seen.length - 1))
    await room.locator('.bm-seat[data-player="0"] .bm-draw [data-face="' + tile + '"]').waitFor()
    await room.locator('[data-r=close]').click()
    assert.deepEqual(await read('checkpoint'), saved)
    await cmd('resume')
    await draw.waitFor()
    assert.deepEqual(position(await page.evaluate(() => window.liveStates[0])), position(seen.at(-1)))

    await finish(page)
    const { states, replay } = await page.evaluate(() => ({ states: window.liveStates, replay: window.liveReplay }))
    const steps = frames(readRecord(replay), 0)
    const live = [...seen, ...states.slice(1, -1)]
    assert.equal(steps.length, live.length)
    for (const [i, state] of live.entries()) {
      assert.deepEqual(position(steps[i].table), position(state), 'Replay event ' + i)
      assert(!('wall' in state || 'racks' in state || 'author' in state || 'replayHands' in state))
    }
    assert.equal(await read('checkpoint'), null)
    await page.locator('#dialog [data-cmd=replay]').click()
    await room.locator('select[data-event]').waitFor()
    assert.equal(await room.locator('[data-event] option').count(), steps.length)
    await room.locator('[data-step]').press('End')
    assert((await room.locator('.bm-outcome').innerText()).includes(steps.at(-1).table.result.title))
    assert.deepEqual(errors, [])
  } catch (error) {
    console.error(gameId, errors, (await page.locator('body').innerText()).slice(-600))
    throw error
  } finally { await page.close() }
}

export async function checkLive(browser, url) {
  await Promise.all([play(browser, url, 'base', 4), play(browser, url, 'tsukikage', 3)])
}
