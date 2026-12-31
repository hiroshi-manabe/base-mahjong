// Build first, or set SMOKE_URL to a running table. CAPTURES saves riichi, win opening and yaku shots.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium, devices, firefox, webkit } from 'playwright';
import { preview } from 'vite';
import { touchViewport } from './touch-viewport.mjs';
import { yakuClip } from '../src/yaku-voice.js';
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import { withGames } from './framework-server.mjs';

const engines = { chromium, firefox, webkit };
const names = (process.env.BROWSERS || 'chromium,firefox,webkit').split(',').map(s => s.trim());
const captureEngine = names.includes('chromium') ? 'chromium' : names[0];
const yaku = [
  ['立直', 1], ['一発', 1], ['門前清自摸和', 1], ['平和', 1], ['一気通貫', 2], ['ドラ', 1], ['裏ドラ', 2],
];
const scene = 'dialog[open] .score-scene';
const prefix = 'tsukikage.v1.';

function storage(url, opponent) {
  const values = {
    checkpoint: presentationCheckpoint(opponent),
    prefs: { voice: !opponent, effects: true, noCalls: true, autoWin: false, speed: 1 },
  };
  return { cookies: [], origins: [{ origin: new URL(url).origin, localStorage:
    Object.entries(values).map(([key, value]) => ({ name: prefix + key, value: JSON.stringify(value) })) }] };
}

// Observe the real decoded buffers at the browser's audio output, including scheduled stops.
// The observer also records each visible inscription without taking control of animation timing.
function watchPerformance(tracePan = false) {
  const played = [], readings = [], accents = [], decoded = [], tiles = [], music = [];
  window.performanceLog = { played, readings, accents, decoded, tiles, music, pitches: [] };
  const files = new WeakMap();
  const outputs = new WeakMap();
  if (tracePan) {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(destination, ...args) {
      outputs.set(this, destination);
      return connect.call(this, destination, ...args);
    };
  }
  const read = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function() {
    const bytes = await read.call(this);
    if (this.url.includes('/audio/')) files.set(bytes, this.url.split('/audio/').pop());
    if (this.url.startsWith('data:audio/') || this.url.endsWith('/table-tiles.wav')) files.set(bytes, 'table-tiles.wav');
    return bytes;
  };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = async function(bytes, ...args) {
    const buffer = await decode.call(this, bytes, ...args);
    files.set(buffer, files.get(bytes));
    decoded.push(files.get(bytes));
    return buffer;
  };
  const original = AudioBufferSourceNode.prototype.start;
  const attachMedia = AudioContext.prototype.createMediaElementSource;
  AudioContext.prototype.createMediaElementSource = function(media) {
    window.tableRecording = media;
    media.addEventListener('playing', () => {
      music.push({ file: media.currentSrc, loop: media.loop });
    });
    return attachMedia.call(this, media);
  };
  AudioBufferSourceNode.prototype.start = function(time, offset, duration) {
    if (this.group === 'effect' && files.get(this.buffer) === 'table-tiles.wav') {
      tiles.push(Math.round(offset / duration));
    }
    if (this.group === 'effect' && this.buffer?.duration > 1) accents.push(this.buffer.duration);
    if (this.group === 'voice') {
      const file = files.get(this.buffer);
      const cue = { time, offset, duration, file, narrator: file?.startsWith('yaku'), ended: false, stopped: false };
      if (tracePan) {
        let node = this;
        while (node && !(node instanceof StereoPannerNode)) node = outputs.get(node);
        cue.pan = Math.sign(node?.pan.value);
      }
      played.push(cue);
      const stop = this.stop.bind(this);
      this.stop = (...args) => { cue.stopped = true; return stop(...args); };
      this.addEventListener('ended', () => { cue.ended = true; }, { once: true });
      if (cue.narrator) queueMicrotask(() => window.dispatchEvent(new Event('test-narration-start')));
    }
    return original.apply(this, arguments);
  };
  // A short cut-in can finish before Playwright regains control after the discard.
  // Capture it at render time, including its actual geometry and motion setting.
  const observer = new MutationObserver(() => {
    const cutIn = document.querySelector('#table-fx .riichi-sweep');
    if (cutIn && !window.performanceLog.riichi) {
      const rect = cutIn.getBoundingClientRect();
      window.performanceLog.riichi = {
        seat: cutIn.dataset.seat, text: cutIn.innerText,
        scene: document.querySelector('#table').dataset.scene,
        art: cutIn.querySelector('img').getAttribute('src'),
        visible: rect.width > 0 && rect.height > 0 && getComputedStyle(cutIn).visibility === 'visible',
        animation: getComputedStyle(cutIn).animationName,
      };
    }
    const source = document.querySelector('.winning-source');
    if (source) window.performanceLog.source = {
      drawn: !!source.closest('.drawn'), face: source.dataset.face,
      kind: document.querySelector('.source-light')?.dataset.kind,
    };
    const ink = document.querySelector('dialog[open] [data-show="reading"] [data-ink]')?.textContent;
    if (ink && readings.at(-1) !== ink) {
      readings.push(ink);
      const hand = document.querySelector('dialog[open] .score-win[data-show="reading"] .win-hand');
      if (hand) {
        const matrix = new DOMMatrix(getComputedStyle(hand).transform);
        window.performanceLog.pitches.push(Math.atan2(matrix.m23, matrix.m22) * 180 / Math.PI);
      }
    }
  });
  observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-show'] });
}

// Schedule real declarations on the same audio graph after swapping opponents.
// The character chooses the recording. The physical edge determines the pan.
async function checkCharacterVoices(browser) {
  await withGames(async url => {
    const page = await browser.newPage();
    try {
      await page.addInitScript(watchPerformance, true);
      await page.goto(url + '?game=base');
      await page.locator('body[data-screen="title"]').waitFor();
      await page.evaluate(async () => {
        const { sound } = await import('/src/sound.js');
        sound.configure({ voice: true, effects: false, music: false });
        sound.setLineup(['12', '12', '08', '03']);
        await sound.unlock();
      });
      await page.waitForFunction(() => ['female-1', 'male-1', 'female-2'].every(id =>
        window.performanceLog.decoded.includes('calls/' + id + '.mp3')));
      const calls = await page.evaluate(async () => {
        const { sound } = await import('/src/sound.js');
        await sound.declare('riichi', 0);
        await sound.declare('riichi', 1);
        await sound.declare('riichi', 2);
        sound.clear();
        sound.setLineup(['12', '08', '12', '03']);
        await sound.declare('pon', 1);
        await sound.declare('pon', 2);
        sound.clear();
        sound.setLineup(['12', '08', '12']);
        await sound.drawDeclaration(1, true);
        await sound.drawDeclaration(2, false);
        return window.performanceLog.played.map(({ file, offset, pan }) => [file, offset, pan]);
      });
      assert.deepEqual(calls, [
        ['calls/female-1.mp3', 3, 0], ['calls/female-1.mp3', 3, 1], ['calls/male-1.mp3', 3, 0],
        ['calls/male-1.mp3', 1, 1], ['calls/female-1.mp3', 1, 0],
        ['calls/male-1.mp3', 6, 1], ['calls/female-1.mp3', 7, -1],
      ]);
    } finally { await page.close(); }
  });
}

async function discardDraw(page, touch = false) {
  const tile = page.locator('.hand-tile.drawn[data-action]:enabled');
  const action = await tile.getAttribute('data-action');
  if (touch) await tile.tap();
  else await tile.click();
  const confirm = page.locator(`.hand-tile.selected[data-action="${action}"]`);
  if (await confirm.count()) {
    if (touch) await confirm.tap();
    else await confirm.click();
  }
}

async function capture(page, directory, filename) {
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: path.join(directory, filename) });
}

async function resume(page, url, touch = false) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  if (touch) page = await touchViewport(page);
  await page.locator('[data-cmd="resume"]:visible').click();
  await page.locator('body[data-screen="table"]').waitFor();
  return page;
}

async function interruptReplay(page, selector) {
  // A short yaku can finish between two Playwright calls on a loaded CI runner.
  // Press the real dialog control on the first audio frame of the new reading.
  await page.evaluate(selector => {
    window.addEventListener('test-narration-start', () => document.querySelector(selector).click(), { once: true });
  }, selector);
  await page.locator('[data-score="replay"]:visible').click();
}

async function delayFirstReading(page) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const pattern = /\/audio\/(?:yaku-ja|yaku\/riichi)\.mp3$/;
  await page.route(pattern, async route => { await gate; await route.continue(); });
  return async () => {
    const replay = page.locator('[data-score="replay"]:visible');
    const skip = page.locator('[data-score="skip"]:visible');
    const fetching = page.waitForRequest(request => request.url().endsWith('/yaku/riichi.mp3'));
    try {
      await replay.click();
      await fetching;
      await page.getByText('役の音声を読み込み中…', { exact: true }).waitFor();
      await page.waitForTimeout(3200);
      assert.equal(await page.locator('[data-ink]').innerText(), '立直', 'A pending replay advanced without its first recording');
      await skip.click();
      await page.locator(scene + '[data-show="settled"]').waitFor({ timeout: 1500 });
      release();
      await page.waitForFunction(() => ['yaku-ja.mp3', 'yaku/riichi.mp3'].every(f => window.performanceLog.decoded.includes(f)));
      assert.equal(await page.evaluate(() => window.performanceLog.played.filter(c => c.narrator).length), 0,
        'A cancelled replay spoke after its recording arrived');
    } finally {
      release();
      await page.unroute(pattern);
    }
  };
}

async function skipColdOpening(page, url) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const pattern = /\/audio\/(?:calls\/female-1|yaku-ja|yaku\/[^/]+)\.mp3$/;
  await page.route(pattern, async route => { await gate; await route.continue(); });
  try {
    await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
      [prefix + 'checkpoint', presentationCheckpoint()]);
    await resume(page, url);
    await page.locator('[data-cmd="riichi"]').click();
    await discardDraw(page);
    await page.getByRole('button', { name: 'ツモ', exact: true }).click();
    await page.locator('[data-opening] [data-ink]').filter({ hasText: 'ツモ' }).waitFor();
    await page.getByText('役の音声を読み込み中…', { exact: true }).waitFor();
    await page.locator('[data-score="skip"]:visible').click();
    await page.locator(scene + '[data-show="settled"]').waitFor({ timeout: 1500 });
    release();
    await page.waitForFunction(() => ['calls/female-1.mp3', 'yaku/riichi.mp3'].every(f => window.performanceLog.decoded.includes(f)));
    assert.deepEqual(await page.evaluate(() => window.performanceLog.readings), ['ツモ']);
    assert.equal(await page.evaluate(() => window.performanceLog.played.some(c => c.file === 'calls/female-1.mp3')), false,
      'A delayed declaration played after skipping to the totals');
    assert.equal(await page.evaluate(() => window.performanceLog.played.filter(c => c.narrator).length), 0);
  } finally {
    release();
    await page.unroute(pattern);
  }
}

async function unavailableReading(page, url, expectedFailures) {
  const pattern = /\/audio\/(?:yaku-ja|yaku\/menzen-tsumo)\.mp3$/;
  await page.route(pattern, route => {
    expectedFailures.add(route.request().url());
    return route.fulfill({ status: 503, contentType: 'audio/mpeg', body: '' });
  });
  try {
    await resume(page, url);
    await page.locator('[data-score="replay"]:visible').click();
    const sheet = page.locator(scene + '[data-show="settled"]');
    await sheet.waitFor();
    const log = await page.evaluate(() => window.performanceLog);
    assert.deepEqual(log.readings, yaku.map(([name]) => name));
    const available = yaku.filter(([name]) => name !== '門前清自摸和');
    assert.deepEqual(log.played.filter(cue => cue.narrator).map(cue => cue.file),
      available.map(([name, han]) => `yaku/${yakuClip({ name, han })[2]}.mp3`));
    assert.equal(expectedFailures.size, 2);
  } finally { await page.unroute(pattern); }
}

async function desktop(page, url, directory, delayedSprite, expectedFailures) {
  const requests = new Set();
  page.on('request', request => requests.add(new URL(request.url()).pathname.split('/').pop()));
  let spriteStarts = 0, releaseSprite, startedAt;
  if (delayedSprite) {
    const gate = new Promise(resolve => { releaseSprite = resolve; });
    // Simulate the initial award requests queued behind art on a 32 KiB/s cold connection.
    await page.route('**/audio/yaku/*.mp3', async route => {
      const response = await route.fetch();
      const bytes = await response.body();
      const filename = route.request().url().split('/').pop();
      const initialQueue = { 'riichi.mp3': 13000, 'ippatsu.mp3': 13000, 'menzen-tsumo.mp3': 21000 }[filename] || 0;
      await new Promise(resolve => setTimeout(resolve, initialQueue + 200 + bytes.length / 32.768));
      await route.fulfill({ response, body: bytes });
    });
    await page.route('**/audio/yaku-ja.mp3', async route => {
      spriteStarts++;
      startedAt ??= Date.now();
      await gate;
      await route.continue();
    });
  }
  await resume(page, url);
  const discard = page.locator('.drawn[data-preview]');
  await discard.waitFor();
  // A pointer in the bottom strip must still hit the button after the tile rises.
  const box = await discard.boundingBox();
  const edge = { x: box.x + box.width / 2, y: box.y + box.height - 2 };
  await page.mouse.move(edge.x, edge.y);
  const preview = page.locator('.wait-preview');
  await preview.waitFor();
  assert(await discard.evaluate(async (button, { x, y }) => {
    const lift = button.getAnimations({ subtree: true }).filter(a => a instanceof CSSTransition);
    await Promise.all(lift.map(a => a.finished));
    return button.contains(document.elementFromPoint(x, y));
  }, edge), 'The lifted tile moved its hit area off a stationary pointer');
  assert(await preview.isVisible());
  // A preview behind the opaque felt still has a visible bounding box. Enable
  // hit testing just for this synchronous check of the layers at each entry.
  assert(await preview.evaluate(panel => {
    const previous = panel.style.pointerEvents;
    panel.style.pointerEvents = 'auto';
    try {
      return [...panel.querySelectorAll('.wait-title, .wait-face, td')].every(entry => {
        const r = entry.getBoundingClientRect();
        return panel.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
    } finally { panel.style.pointerEvents = previous; }
  }), 'The table covered the wait preview');
  assert.deepEqual(await preview.locator('[data-face]').evaluateAll(nodes => nodes.map(n => n.dataset.face)), ['p2','p5','p0']);
  assert.deepEqual(await preview.locator('.wait-face').allTextContents(), ['残り4枚','残り3枚','残り1枚']);
  const ron = preview.locator('.wait-ron td');
  const tsumoValues = preview.locator('.wait-tsumo td');
  assert.deepEqual(await ron.allTextContents(), ['11,600', '11,600', '12,000']);
  assert.deepEqual(await tsumoValues.allTextContents(), ['4,000オール', '4,000オール', '6,000オール']);
  await page.mouse.move(1, 1);
  assert(await preview.isHidden(), 'An unselected discard kept its preview after pointer exit');

  const riichi = page.locator('[data-cmd="riichi"]');
  await riichi.waitFor();
  // Make the test exercise a real, audible transition even on a slow audio
  // device. After riichi the normal track can already have been replaced.
  await page.waitForFunction(() => window.performanceLog.music.some(cue =>
    cue.loop && cue.file.startsWith('blob:')));
  if (delayedSprite) assert.equal(spriteStarts, 1, 'A cold resumed hand must preload its narrator on entry');
  assert.equal(await page.locator('.river .mj-tile').count(), 20);
  await riichi.click();
  await discard.focus();
  assert.deepEqual(await ron.allTextContents(), ['12,000', '12,000', '18,000']);
  assert.deepEqual(await tsumoValues.allTextContents(), Array(3).fill('6,000オール'));
  await page.locator('[data-cmd="cancel-riichi"]').click();
  await discard.focus();
  assert.deepEqual(await ron.allTextContents(), ['11,600', '11,600', '12,000']);
  await riichi.click();
  assert.equal(await page.locator('.hand-tile.drawn[data-action] [data-face]').getAttribute('data-face'), 'z1');
  await discardDraw(page);
  const effect = await (await page.waitForFunction(() => window.performanceLog.riichi)).jsonValue();
  assert.equal(effect.seat, '0');
  assert.equal(effect.scene, 'table', 'A pending declaration must not change the scene');
  assert(effect.visible);
  assert.notEqual(effect.animation, 'none');
  assert.match(effect.text, /東家.*あなた/);
  assert.match(effect.art, /fox-riichi\.webp$/);
  if (directory) {
    const cutIn = page.locator('#table-fx .riichi-sweep.actor-0');
    await cutIn.locator('img').evaluate(img => img.decode());
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.riichi-sweep')).opacity) > 0.98);
    await capture(page, directory, 'riichi.png');
  }

  const tsumo = page.getByRole('button', { name: 'ツモ', exact: true });
  await tsumo.waitFor();
  assert.equal(await page.locator('.hand-tile.drawn [data-face]').getAttribute('data-face'), 'p2');
  const stick = page.locator('.bet-anchor.seat-0 .bet');
  assert(await stick.isVisible());
  assert((await stick.boundingBox()).height >= 5);
  assert.equal(await page.locator('#rack .riichi-pin').innerText(), '立直');
  assert.equal(await page.locator('#table').getAttribute('data-scene'), 'riichi');
  await tsumo.click();
  const reading = page.locator(scene + '[data-show="reading"]');
  await reading.waitFor();
  assert.equal(await page.locator('#table').getAttribute('data-scene'), 'result');
  assert.deepEqual(await page.evaluate(() => window.performanceLog.source), { drawn: true, face: 'p2', kind: 'tsumo' });
  assert.equal(await page.locator('.source-light, .winning-source').count(), 0);
  assert(await page.evaluate(() => window.tableRecording?.paused), 'Table music continued into the winning hand');
  assert.match(await reading.locator('[data-ink]').innerText(), /ツモ/);
  // Check the animated hand in the production bundle, before the sheet
  // replaces the perspective transform with the flat review layout.
  const faces = await reading.locator('.win-hand .mj-tile').evaluateAll(tiles =>
    tiles.map(tile => {
      const r = tile.getBoundingClientRect();
      return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
    }));
  assert.equal(faces.length, 14);
  assert(faces.every(Boolean), 'The win animation clipped a tile');
  if (directory) {
    await reading.locator('.win-hand').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    await capture(page, directory, 'win-opening.png');
  }
  if (delayedSprite) {
    const waiting = reading.locator('.score-ordinal[data-loading]');
    await waiting.waitFor();
    assert.equal(await reading.locator('[data-ink]').innerText(), 'ツモ');
    await reading.locator('[data-ink]').filter({ hasText: '門前清自摸和' }).waitFor({ timeout: 35000 });
    await waiting.waitFor();
    assert.equal(await reading.locator('[data-ink]').innerText(), '門前清自摸和');
  }
  if (directory) {
    await reading.locator('[data-ink]').filter({ hasText: '一気通貫' }).waitFor();
    await reading.locator('.score-performance').evaluate(async el => {
      await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {})));
    });
    await capture(page, directory, 'win.png');
  }
  const sheet = page.locator(scene + '[data-show="settled"]');
  await sheet.waitFor();
  assert.deepEqual(await sheet.locator('.yaku-lines dt').allTextContents(), yaku.map(([name]) => name));
  assert.equal(await sheet.locator('.delta').count(), 4);
  assert.equal(await sheet.locator('.win-hand .mj-tile').count(), 14);
  const log = await page.evaluate(() => window.performanceLog);
  assert.deepEqual(log.readings, ['ツモ', ...yaku.map(([name]) => name)]);
  assert.equal(log.pitches.length, log.readings.length);
  assert(log.pitches.every(angle => Math.abs(angle - 20) < .01), 'Win angle changed during narration');
  const clips = log.played.filter(cue => cue.narrator);
  assert.equal(clips.length, yaku.length);
  for (const [index, [name, han]] of yaku.entries()) {
    const [start, , file] = yakuClip({ name, han });
    const clip = clips[index];
    if (clip.file === 'yaku-ja.mp3') assert.equal(Math.round(clip.offset * 1000), start);
    else assert.equal(clip.file, `yaku/${file}.mp3`);
  }
  if (delayedSprite) {
    assert(clips.every(cue => cue.file.startsWith('yaku/')));
    assert(Date.now() - startedAt > 21000);
    assert.equal(spriteStarts, 1, 'A pending sprite must be shared across the seven readings');
    const completed = page.waitForResponse(response => response.url().endsWith('/audio/yaku-ja.mp3') && response.ok());
    releaseSprite();
    await completed;
    await page.unroute('**/audio/yaku/*.mp3');
    await page.unroute('**/audio/yaku-ja.mp3');
  }
  assert(clips.every(cue => cue.ended && !cue.stopped));
  assert(log.accents.some(duration => duration >= 1.25 && duration <= 1.37));
  const strikes = log.tiles.filter(slot => slot < 3);
  assert(strikes.length >= 2 && strikes.slice(1).every((slot, i) => slot !== strikes[i]),
    'Discards and the riichi declaration should use distinct recorded tile strikes');
  assert(log.tiles.includes(3), 'Drawing a tile should use the softer contact');
  // A legacy Base checkpoint has no character IDs and uses the default avatar's voice.
  for (const slot of [3, 5]) assert(log.played.some(cue => cue.file === 'calls/female-1.mp3' && cue.offset === slot));
  for (const file of ['female-1.mp3', 'yaku-ja.mp3', 'table.mp3']) assert(requests.has(file), 'Missing audio response: ' + file);

  await interruptReplay(page, 'dialog[open] [data-score="skip"]');
  await page.waitForFunction(count => window.performanceLog.played.filter(c => c.narrator).length > count, clips.length);
  await sheet.waitFor();
  assert(await page.evaluate(() => window.performanceLog.played.filter(c => c.narrator).at(-1).stopped));
  const replayAngles = await page.evaluate(() => window.performanceLog.pitches);
  assert(replayAngles.length > log.pitches.length && Math.abs(replayAngles.at(-1) - 20) < .01,
    'Replay should use the same angle as the initial win');

  // A reopened result is a static score sheet. An explicit replay remains available.
  const checkColdReplay = delayedSprite ? await delayFirstReading(page) : null;
  await resume(page, url);
  await sheet.waitFor();
  await page.waitForFunction(() => performance.now() > 1400);
  assert.deepEqual(await page.evaluate(() => window.performanceLog.readings), []);
  assert.equal(await page.evaluate(() => window.performanceLog.played.filter(c => c.narrator).length), 0);
  if (checkColdReplay) await checkColdReplay();
  if (delayedSprite) await unavailableReading(page, url, expectedFailures);
  await interruptReplay(page, 'dialog[open] [data-score="skip"]');
  await page.locator('dialog[open] .score-controls [data-action]:visible').click();
  await page.locator('dialog[open] .standings').waitFor();
  assert(await page.evaluate(() => window.performanceLog.played.filter(c => c.narrator).at(-1).stopped));
  if (delayedSprite) await skipColdOpening(page, url);
}

async function reducedMotion(host, url, touch) {
  const page = await resume(host, url, touch);
  await discardDraw(page, touch);
  const cutIn = await (await page.waitForFunction(() => window.performanceLog.riichi)).jsonValue();
  assert.equal(cutIn.seat, '1');
  assert(cutIn.visible);
  assert.match(cutIn.text, /南家.*旅人/);
  assert.match(cutIn.art, /duel-0\.webp$/);
  assert.equal(cutIn.animation, 'none');
  await page.locator('.bet-anchor.seat-1 .bet').waitFor();
  assert.equal(await page.locator('.nameplate.seat-1 .riichi-pin').innerText(), '立直');
  await discardDraw(page, touch);
  const sheet = page.locator(scene + '[data-show="settled"]');
  await sheet.waitFor();
  assert.match(await sheet.locator('.score-nameplate').innerText(), /旅人/);
  assert.match(await sheet.locator('.yaku-lines').innerText(), /ダブル立直/);
  const next = page.getByRole('button', { name: '次へ', exact: true });
  await next.click({ trial: true });
  assert(await next.evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.x >= 0 && r.y >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
  }), 'Score navigation outside viewport');
  const log = await page.evaluate(() => window.performanceLog);
  assert.deepEqual(log.readings, []);
  assert.equal(log.played.filter(c => c.narrator).length, 0);
  assert.equal(log.played.length, 0, 'The voice preference must silence declarations and narration');
  assert(log.accents.some(duration => duration >= 1.25 && duration <= 1.37), 'The riichi cue survives a muted voice');
}

async function run(name, url) {
  assert(Object.hasOwn(engines, name), 'Unknown browser ' + name);
  const browser = await engines[name].launch();
  try {
    if (name === 'chromium' && !process.env.SMOKE_URL) await checkCharacterVoices(browser);
    for (const opponent of [false, true]) {
      const touch = opponent && name !== 'firefox';
      const viewport = opponent ? { width: 390, height: 844 } : { width: 1440, height: 900 };
      const context = await browser.newContext({
        ...(touch ? devices['iPhone 13'] : {}), viewport,
        reducedMotion: opponent ? 'reduce' : 'no-preference', storageState: storage(url, opponent),
      });
      await context.addInitScript(watchPerformance);
      const page = await context.newPage();
      const errors = [];
      const expectedFailures = new Set();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() !== 'error') return;
        if (expectedFailures.has(message.location().url) && /503/.test(message.text())) return;
        errors.push(message.text());
      });
      page.setDefaultTimeout(process.env.SMOKE_URL ? 60000 : 18000);
      try {
        if (opponent) await reducedMotion(page, url, touch);
        else await desktop(page, url, name === captureEngine ? process.env.CAPTURES : null,
          name === 'chromium' && (!process.env.SMOKE_URL || process.env.SLOW_NARRATOR === '1'), expectedFailures);
        assert.deepEqual(errors, []);
      } catch (error) {
        await mkdir('test-results', { recursive: true });
        await page.screenshot({ path: `test-results/${name}-presentation-${opponent ? 'mobile' : 'desktop'}.png` }).catch(() => {});
        throw new Error(name + ': ' + [error.message, ...errors].join('\n'), { cause: error });
      } finally { await context.close(); }
    }
    console.log(name + ': player and opponent riichi, yaku sequence and audio, replay/skip, restore and reduced motion passed');
  } finally { await browser.close(); }
}

let server;
try {
  let url = process.env.SMOKE_URL;
  if (!url) {
    server = await preview({ base: '/mahjong/', preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    url = `http://127.0.0.1:${server.httpServer.address().port}/mahjong/`;
  }
  const outcomes = await Promise.allSettled(names.map(name => run(name, url)));
  const failures = outcomes.filter(outcome => outcome.status === 'rejected').map(outcome => outcome.reason);
  if (failures.length) throw new AggregateError(failures, 'Presentation test failed');
} finally { if (server) await server.close(); }
