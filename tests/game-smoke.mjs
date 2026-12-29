// Quick built-site check. Seed only this browser context's storage, then use
// the shipped worker and the same controls and save/replay path as a player.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { preview } from 'vite';
import { games } from '../src/games/catalog.js';
import { playersFor } from '../src/games/players.js';
import { rulesForMatch } from '../src/engine/rules.js';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

function opening(gameId) {
  // Reuse the fixed wall, not the legacy version 1 CPU or its decisions.
  const cast = playersFor(gameId).slice(0, 4);
  return {
    version: 2, gameId, rules: rulesForMatch({ length: 'single', level: 'strong' }),
    lineup: cast.map(p => p.id), names: cast.map((p, seat) => seat ? p.name : 'あなた'),
    firstDealer: 0, round: presentationCheckpoint().round, decisions: [],
  };
}

function table() {
  const faces = selector => Array.from(document.querySelectorAll(selector + ' [data-face]'), tile => tile.dataset.face);
  return {
    rivers: [0, 1, 2, 3].map(seat => faces('.river-anchor.seat-' + seat)),
    names: [0, 1, 2, 3].map(seat => document.querySelector('.nameplate.seat-' + seat + ' .seat-name').textContent),
    hand: faces('.hand-tile'),
    actions: Array.from(document.querySelectorAll('#rack [data-action]:enabled'), el => el.dataset.action),
  };
}

async function check(browser, url) {
  // This fixture checks the two shipped games' Strong yonma compatibility.
  // A creator's own formats and entry screens are covered by check-game.
  const ids = ['base', 'tsukikage'];
  const saves = new Map(ids.map(id => [id, opening(id)]));
  const prefs = { muted: true, music: false, speed: 2, confirm: false, noCalls: true };
  const localStorage = ids.flatMap(id => [
    { name: games[id].prefix + 'checkpoint', value: JSON.stringify(saves.get(id)) },
    { name: games[id].prefix + 'prefs', value: JSON.stringify(prefs) },
  ]);
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    storageState: { cookies: [], origins: [{ origin: new URL(url).origin, localStorage }] },
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', res => { if (res.status() >= 400) errors.push([res.status(), res.url()]); });
  const saved = id => page.evaluate(key => JSON.parse(localStorage.getItem(key)), games[id].prefix + 'checkpoint');
  const resume = id => page.locator(`body[data-game="${id}"] [data-cmd="resume"]`);
  const drawn = page.locator('.hand-tile.drawn[data-action]:enabled');

  await page.goto(url);
  for (const id of ids) {
    if (id !== ids[0]) await page.locator(`.work-switch a[href$="?game=${id}"]`).click();
    await resume(id).waitFor();
    assert((await page.title()).includes(games[id].title));
    await resume(id).click();
    await drawn.click();
    // Wait for an actual lap, not a still-enabled button from the first draw.
    await page.locator('.river-anchor.seat-3 [data-face]').first().waitFor();
    await drawn.waitFor();
    const next = await page.evaluate(table);
    assert.deepEqual(next.names, saves.get(id).names);
    assert.deepEqual(next.rivers[0], ['s9']);
    assert(next.rivers.every(tiles => tiles.length === 1));
    assert.equal(next.hand.length, 14);
    const checkpoint = await saved(id);
    assert(checkpoint.decisions.length > 0);
    assert.deepEqual(checkpoint, { ...saves.get(id), decisions: checkpoint.decisions });
    saves.set(id, checkpoint);

    await page.reload();
    await resume(id).click();
    await drawn.waitFor();
    assert.deepEqual(await page.evaluate(table), next, id + ' replay changed the turn');
    for (const other of ids) assert.deepEqual(await saved(other), saves.get(other), other + ' save changed');
    await page.reload();
  }
  await page.locator(`.work-switch a[href$="?game=${ids[0]}"]`).click();
  await resume(ids[0]).waitFor();
  assert.deepEqual(errors, []);
}

let server;
try {
  if (!process.env.SMOKE_URL)
    server = await preview({ base: '/base-mahjong/', preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const url = process.env.SMOKE_URL || server.resolvedUrls.local[0];
  for (const name of (process.env.BROWSERS || 'chromium').split(',').map(s => s.trim())) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      await check(browser, url);
      console.log(name + ': game switching, Strong turn and isolated v2 checkpoint replay passed');
    } finally { await browser.close(); }
  }
} finally { await server?.close(); }
