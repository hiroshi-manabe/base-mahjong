// Build first. Run tsukikage-media.mjs separately to decode all guest media.
// SMOKE_URL may also point to a deployed /base-mahjong/ directory.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { preview } from 'vite';
import { games } from '../src/games/catalog.js';
import { speechFor } from '../src/games/speech.js';
const { lineClip } = speechFor(games.tsukikage);
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import { checkpoint } from './fixtures/pacing.mjs';
import { fixedWall } from './sanma-fixture.js';
import { touchViewport } from './touch-viewport.mjs';

const prefix = games.tsukikage.prefix;
const lineup = ['ayano', 'traveler', 'crane', 'kotone'];
const fixture = { ...presentationCheckpoint(true), gameId: 'tsukikage', lineup };

// Observe real audio sources, including canceled previews. Do not mock time,
// responses, the audio context, AI choices, or the presentation barrier.
function listen() {
  const files = new WeakMap();
  const read = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function() {
    const result = await read.call(this);
    if (this.url.includes('/audio/')) files.set(result, this.url.split('/audio/').pop().split('.mp3')[0]);
    return result;
  };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  const start = AudioBufferSourceNode.prototype.start;
  window.heard = [];
  window.readySpeakers = [];
  BaseAudioContext.prototype.decodeAudioData = async function(data, ...args) {
    const result = await decode.call(this, data, ...args);
    files.set(result, files.get(data));
    window.readySpeakers.push(files.get(data));
    return result;
  };
  AudioBufferSourceNode.prototype.start = function(time, offset, duration) {
    const file = files.get(this.buffer);
    if (file?.startsWith('tsukikage/voice/')) {
      const caption = document.querySelector(this.group === 'preview' ? '.moon-quote q' :
        '.table-dialogue .dialogue-content span, .score-nameplate q')?.textContent;
      const info = { file, group: this.group, offset, duration, caption, ended: false };
      this.addEventListener('ended', () => { info.ended = true; }, { once: true });
      window.heard.push(info);
    }
    return start.apply(this, arguments);
  };
}

function assertPlayback(info, id, event, caption = info.caption) {
  const clip = lineClip(id, event, caption);
  assert(clip, 'Caption belongs to this character and event: ' + JSON.stringify(info));
  assert.equal(info.file, clip.file);
  assert.equal(info.offset, clip.offset);
  if (clip.duration) assert.equal(info.duration, clip.duration);
}

// Follow a discarded three of circles from South to West (then a fourth
// copy drawn by West), or let the human take the very same discard.
function ponSave(human) {
  const caller = 'm123p3367s118z222', other = 'm123456789p14s22';
  const save = checkpoint([human ? caller : other, 'm24568p2679s468z3', human ? other : caller,
    'm13479p467s1358z4'], ['z4', 'p3', 'z4', 'z5', 'z1', 'p3']);
  const wall = save.round.wall;
  const indicator = wall.indexOf('p2');
  [wall[4], wall[indicator]] = [wall[indicator], wall[4]];
  return { ...save, version: 3, cpu: [null, null, null],
    cpuLog: [['p3_', 'z1_'], human ? [] : ['p333-', 'z2', 'p333-3'], ['z4_']] };
}

function threePlayerSave(tiles) {
  return {
    version: 3, firstDealer: 0, rules: { sanma: true, length: 'single' },
    names: ['私', '01', '02'], decisions: [], record: { id: 'speech', partial: false, hands: [] },
    round: { zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0, sequence: 0,
      defen: [35000, 35000, 35000], wall: fixedWall(tiles) },
  };
}

// Capture each insertion. A snapshot after the call misses a discard line
// that appeared briefly and was immediately cleared by the declaration.
function watchReactions() {
  const trace = window.reactions = [];
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.matches?.('.call-scene')) trace.push({
        call: node.classList.contains('riichi-sweep') ? 'リーチ' : node.querySelector('.call-stroke').textContent,
        seat: Number(node.dataset.seat),
      });
      if (node.matches?.('.table-dialogue')) trace.push({
        trigger: node.dataset.trigger, name: node.querySelector('.dialogue-speaker b').textContent,
        caption: node.querySelector('.dialogue-content span').textContent,
      });
    }
  }).observe(document, { childList: true, subtree: true });
}

async function reactions(browser, url, gameId, save, turns) {
  const game = games[gameId];
  const voiced = gameId === 'tsukikage';
  const cast = (voiced ? ['ayano', 'raven', 'crane', 'owl'] : ['00', '01', '02', '03']).slice(0, save.names.length);
  const prefs = { effects: false, music: false, speed: 2, confirm: false, noCalls: !turns.some(t => t.seat === 0) };
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(listen);
    await page.addInitScript(watchReactions);
    await page.addInitScript(({ prefix, save, prefs }) => {
      // Keep incidental chatter out of the expected sequence. The CPU runs in a separate worker.
      Math.random = () => .5;
      localStorage.setItem(prefix + 'checkpoint', JSON.stringify(save));
      localStorage.setItem(prefix + 'prefs', JSON.stringify(prefs));
    }, { prefix: game.prefix, save: { ...save, gameId, lineup: cast }, prefs });
    await page.goto(url + '?game=' + gameId);
    await page.locator('[data-cmd=resume]:visible').click();
    const expected = [];
    for (const { call, seat, trigger, speaker = seat } of turns) {
      const id = cast[speaker];
      if (voiced) {
        const files = [id + '-dialogue'];
        if (call) files.push(cast[seat]);
        await page.waitForFunction(files => files.every(file =>
          window.readySpeakers.includes('tsukikage/voice/' + file)), files);
      }
      const tile = page.locator('.drawn[data-action]');
      await tile.waitFor();
      // Exercise the occasional locked discard response on this turn.
      if (trigger === 'lockedDora') await page.evaluate(() => {
        const random = Math.random;
        Math.random = () => window.reactions.at(-1)?.trigger === 'riichi' ? 0 : random();
      });
      await tile.click();
      if (seat === 0) {
        const pon = page.getByRole('button', { name: 'ポン', exact: true });
        await pon.waitFor();
        assert.deepEqual(await page.evaluate(() => window.reactions), [], 'No reaction before accepting a pon');
        await pon.click();
      }
      if (call) expected.push({ call, seat });
      expected.push({ trigger, name: game.players.find(p => p.id === id).name });
      await page.waitForFunction(n => window.reactions.length >= n, expected.length);
      const trace = await page.evaluate(() => window.reactions);
      assert.deepEqual(trace.map(({ caption, ...event }) => event), expected);
      const { caption } = trace.at(-1);
      assert(game.dialogue.lines[id][trigger].includes(caption), JSON.stringify(trace));
      if (voiced) {
        await page.waitForFunction(n => window.heard.length >= n, expected.length);
        const heard = await page.evaluate(() => window.heard);
        assert.deepEqual(heard.map(e => e.group), expected.map(e => e.call ? 'voice' : 'line'));
        if (call) assertPlayback(heard.at(-2), cast[seat], 'formal', call);
        assert.equal(heard.at(-1).caption, caption);
        assertPlayback(heard.at(-1), id, trigger);
      }
    }
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(gameId, turns, errors, await page.evaluate(() => [window.reactions, window.heard]));
    throw error;
  } finally { await page.close(); }
}

async function checkReactions(browser, url) {
  for (const gameId of ['base', 'tsukikage']) {
    await reactions(browser, url, gameId, ponSave(false), [
      { call: 'ポン', seat: 2, trigger: 'doraPon' }, { call: 'カン', seat: 2, trigger: 'kakan' },
    ]);
    await reactions(browser, url, gameId, ponSave(true), [
      { call: 'ポン', seat: 0, speaker: 1, trigger: 'doraTaken' },
    ]);
    // Human supplies White, the dora shown by a Red dragon indicator.
    await reactions(browser, url, gameId, threePlayerSave({
      hands: ['m19p123457s135z12', 'p123456s123z1255', 'm19p012478s33678'],
      draws: 'z56', indicators: 'z7',
    }), [{ call: 'ポン', seat: 1, trigger: 'doraPon' }]);
    // After riichi, South draws the six of bamboo, then the fourth East.
    await reactions(browser, url, gameId, threePlayerSave({
      hands: ['m19p25789s1379z23', 'p123456s23z11166', 'm19p13479s2578z23'],
      draws: 'z57m19s6z571', indicators: 's5p7', back: 'z3',
    }), [
      { call: 'リーチ', seat: 1, trigger: 'riichi' }, { speaker: 1, trigger: 'lockedDora' },
      { call: 'カン', seat: 1, trigger: 'ankan' },
    ]);
  }
  console.log('Base and Tsukikage dora pon, added kan and post-riichi dialogue and playback passed');
}

// A wrong path can still return 200 and the app's HTML in the preview
// server. Check the URL the stylesheet used and decode that exact response.
async function checkCloth(page, selector, expected) {
  const source = await page.locator(selector).evaluate(el => {
    const image = getComputedStyle(el).backgroundImage;
    return image.match(/url\("([^"]+)"\)/)?.[1] ?? image;
  });
  assert.equal(source, expected, 'Cloth URL for ' + selector);
  await page.evaluate(async src => {
    const img = new Image();
    img.src = src;
    await img.decode();
  }, source);
}

async function checkPlates(host, page) {
  for (const [width, height] of [[568,285], [900,630], [1280,800]]) {
    await host.setViewportSize({ width, height });
    await page.waitForFunction(width => innerWidth === width, width);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const overflow = await page.locator('#felt .nameplate:is(.seat-1,.seat-3)').evaluateAll(plates => {
      if (plates.length !== 2) return ['missing seat'];
      return plates.flatMap(plate => {
        const box = plate.getBoundingClientRect();
        return Array.from(plate.querySelectorAll('.seat-text > span')).filter(span => {
          const r = span.getBoundingClientRect();
          return r.width && (r.right > box.right + 1 || r.left < box.left - 1 ||
            r.top < box.top - 1 || r.bottom > box.bottom + 1);
        }).map(span => span.textContent);
      });
    });
    assert.deepEqual(overflow, [], 'Side portrait at ' + width + 'px');
  }
}

async function check(name, url) {
  const browser = await ({ chromium, webkit, firefox })[name].launch();
  const touch = name !== 'firefox';
  const baseSave = presentationCheckpoint();
  const initial = [
    [games.base.prefix + 'checkpoint', baseSave],
    [games.base.prefix + 'prefs', { music: false, theme: 'ink' }],
    [prefix + 'prefs', { effects: false, music: false, noCalls: true, confirm: false, speed: 1 }],
  ];
  const host = await browser.newPage({
    viewport: { width: 375, height: 502 }, hasTouch: touch, reducedMotion: 'reduce',
    storageState: { cookies: [], origins: [{ origin: new URL(url).origin,
      localStorage: initial.map(([name, item]) => ({ name, value: JSON.stringify(item) })) }] },
  });
  const errors = [], requests = [];
  host.on('pageerror', err => errors.push(err.message));
  host.on('request', req => { if (req.url().includes('/tsukikage/')) requests.push(req.url()); });
  host.on('response', res => { if (res.status() >= 400) errors.push([res.status(), res.url()]); });
  await host.addInitScript(listen);
  const get = key => host.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const game = async () => touch ? touchViewport(host) : host;
  let page;
  const click = selector => page.locator(selector).click();
  const command = cmd => click(`[data-cmd="${cmd}"]:visible`);
  const switchTo = async id => {
    await Promise.all([
      host.waitForURL(new URL('?game=' + id, url).href),
      click(`.work-switch a[href$="?game=${id}"]`),
    ]);
    page = await game();
    await page.locator(`body[data-game="${id}"]`).waitFor();
  };
  try {
    await host.goto(url);
    page = await game();
    await page.locator('.work-switch a[href$="?game=tsukikage"]').waitFor();
    assert.equal(requests.length, 0, 'Base loaded the other title’s media');
    await switchTo('tsukikage');
    assert.match(await host.title(), /月影麻雀/);
    assert.equal(await page.locator('[data-cmd=resume]').count(), 0);
    const lake = new URL('art/brocade-table.webp', url).href;
    for (const [cloth, finish, file] of [
      ['autumn','vermilion','tsukikage/momiji'], ['vine','purple','tsukikage/fuji'],
      ['snow','ice','tsukikage/yuki'], ['lake','bamboo','brocade-table'],
    ]) {
      await click(`[data-theme="${cloth}"]`);
      await page.locator(`body[data-cloth="${cloth}"][data-finish="${finish}"]`).waitFor();
      await checkCloth(page, `[data-theme="${cloth}"] i`, new URL('art/' + file + '.webp', url).href);
    }
    await command('settings');
    assert.deepEqual(await page.locator('[data-music-track] option').allTextContents(), ['Oboro', 'Shizima', 'Sakuya3']);
    await page.selectOption('[data-music-track]', 'shizima');
    await click('.scene-choices summary');
    await page.selectOption('[data-scene-track=riichi]', 'sakuya');
    await command('close');
    await click('[data-guest-book]');
    assert.equal(await page.locator('.guest-list button').count(), 16);
    assert.equal(await page.locator('.guest-stats dd').count(), 5);
    await click('[data-voice-line]');
    await page.waitForFunction(() => window.heard.length);
    assertPlayback(await page.evaluate(() => window.heard[0]), 'fox', 'greeting');
    await click('[data-candidate=crane]');
    assert.equal(await page.locator('.guest-head small:visible').innerText(), 'ダマテン');
    await page.waitForFunction(() => window.heard[0].ended);
    assert.equal(await page.locator('[data-guest-pose=standing]').getAttribute('aria-pressed'), 'true');
    const faces = await page.locator('.portrait-faces img').evaluateAll(images =>
      Promise.all(images.map(async img => { await img.decode(); return img.src.split('/').pop(); })));
    assert.deepEqual(faces, ['crane-face.webp', 'crane-happy.webp', 'crane-sad.webp']);
    await click('.standing-open');
    const full = page.locator('.standing-view .standing-art');
    assert((await full.getAttribute('src')).endsWith('crane-standing.webp'));
    await full.evaluate(img => img.decode());
    await full.click();
    await full.waitFor({ state: 'detached' });
    assert(await page.locator('.standing-open').evaluate(el => el === document.activeElement));
    for (const pose of ['call', 'riichi', 'win', 'yakuman', 'rest']) {
      await click(`[data-guest-pose="${pose}"]`);
      const art = page.locator('.guest-picture img');
      assert((await art.getAttribute('src')).endsWith('crane-' + pose + '.webp'));
      await art.evaluate(img => img.decode());
    }
    await page.selectOption('[data-quote]', { label: 'ノーテン' });
    await click('[data-voice-line]');
    await page.waitForFunction(() => window.heard.length === 2);
    assertPlayback(await page.evaluate(() => window.heard[1]), 'crane', 'formal');
    await click('[data-guest-pose=yakuman]');
    await page.selectOption('[data-quote]', { index: 3 });
    await click('[data-voice-line]');
    await page.waitForFunction(() => window.heard.length === 3);
    assertPlayback(await page.evaluate(() => window.heard[2]), 'crane', 'yakuman');
    await command('close');
    await command('choose');
    assert((await page.locator('[data-pick="0"] img').getAttribute('src')).endsWith('wayfarer-face.webp'));
    await click('[data-pick="0"]');
    assert.equal(await page.locator('.personal-avatars [aria-pressed=true]').getAttribute('data-candidate'),'wayfarer');
    assert.equal(await page.locator('.guest-list button').count(),16);
    assert.equal(await page.locator('.guest-detail dl,[data-opponent]').count(),0);
    for (const pose of ['call','riichi','win','yakuman','rest']) {
      await click('[data-guest-pose="'+pose+'"]');
      const picture = page.locator('.guest-picture img');
      assert((await picture.getAttribute('src')).endsWith('wayfarer-'+pose+'.webp'));
      await picture.evaluate(img=>img.decode());
      assert.equal(await page.locator('[data-quote] option:not([data-kind=formal])').count(),0);
    }
    await click('[data-confirm-pick]');
    const sit = await page.locator('[data-cmd=sit]').boundingBox();
    assert(sit.y + sit.height <= 503, 'Start control below short portrait screen');
    await page.getByLabel('CPUの強さ').selectOption('easy');
    await click('[data-shuffle]');
    const shuffled = await get(prefix + 'tsukikage.seats');
    assert.equal(shuffled[0], 'wayfarer');
    assert(!shuffled.slice(1).includes('wayfarer'));
    assert.equal(new Set(shuffled.slice(1)).size, 3);
    await click('[data-randomize]');
    for (const [seat, id] of lineup.entries()) {
      await click(`[data-pick="${seat}"]`);
      assert.equal(await page.locator('[data-candidate="wayfarer"]').count(),seat === 0 ? 1 : 0);
      await click(`[data-candidate="${id}"]`);
      await click('[data-confirm-pick]');
    }
    assert.deepEqual(await get(prefix + 'tsukikage.seats'), lineup);
    await host.setViewportSize({ width: 667, height: 375 });
    await command('sit');
    await page.locator('.hand-tile:enabled, .call-btn:enabled').first().waitFor();
    await checkPlates(host, page);
    const save = await get(prefix + 'checkpoint');
    assert.equal(save.gameId, 'tsukikage');
    assert.equal(save.rules.level, 'easy');
    assert.deepEqual(save.lineup, lineup);
    assert.deepEqual(await get(games.base.prefix + 'checkpoint'), baseSave);
    await host.reload();
    page = await game();
    await page.locator('[data-cmd=resume]').waitFor();
    await switchTo('base');
    assert.equal(await page.locator('body').getAttribute('data-cloth'), 'ink');
    assert.deepEqual(await get(prefix + 'checkpoint'), save);

    // Replace only this disposable browser's Tsukikage save. Follow the
    // guest from a real riichi through a win, then inspect all four ranks.
    await host.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [prefix + 'checkpoint', fixture]);
    await host.setViewportSize({ width: 375, height: 502 });
    await switchTo('tsukikage');
    assert.equal((await get(prefix + 'prefs')).sceneTracks.riichi, 'sakuya');
    await command('resume');
    const tile = page.locator('.hand-tile.drawn[data-action]:enabled');
    await tile.waitFor();
    await checkCloth(page, '#felt', lake);
    await checkCloth(page, '#rack', lake);
    for (const [seat, id] of lineup.entries()) {
      const img = page.locator(`.nameplate.seat-${seat} .guest-face`);
      assert((await img.getAttribute('src')).endsWith(id + '-face.webp'));
    }
    await page.waitForFunction(() => window.readySpeakers.includes('tsukikage/voice/traveler-dialogue'));
    await tile.click();
    await page.waitForFunction(() => window.heard.some(e => e.group === 'line'));
    const first = await page.evaluate(() => window.heard);
    assert(first.some(e => e.group === 'voice' && e.file.endsWith('/traveler') && e.offset === 3));
    assertPlayback(first.find(e => e.group === 'line'), 'traveler', 'riichi');
    await page.locator('.bet-anchor.seat-1 .bet').waitFor();
    await tile.click();
    await page.locator('dialog[open] .score-win[data-show=settled]').waitFor();
    await page.waitForFunction(() => window.heard.some(e => e.group === 'line' && e.caption ===
      document.querySelector('.score-nameplate q')?.textContent));
    const log = await page.evaluate(() => window.heard);
    assert(log.some(e => e.group === 'voice' && e.file.endsWith('/traveler') && e.offset === 5));
    assertPlayback(log.at(-1), 'traveler', 'win');
    assert(!log.some(e => e.file.endsWith('/ayano-dialogue')));
    await page.getByRole('button', { name: '次へ', exact: true }).click();
    await page.locator('.standings').waitFor();
    assert.equal(await page.locator('.standing').count(), 4);
    assert(await page.evaluate(() => document.querySelector('.standing:last-child').getBoundingClientRect().bottom <=
      document.querySelector('.score-controls').getBoundingClientRect().top + 1));
    // Keep text and formal declarations when only spoken dialogue is off.
    await host.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [prefix + 'checkpoint', fixture]);
    await host.reload();
    page = await game();
    await command('settings');
    await click('[data-pref=dialogueVoice]');
    await command('close');
    assert.equal((await get(prefix + 'prefs')).dialogueVoice, false);
    requests.length = 0;
    await command('resume');
    await page.waitForFunction(() => window.readySpeakers.includes('tsukikage/voice/traveler'));
    await click('.hand-tile.drawn[data-action]:enabled');
    await page.locator('.table-dialogue[data-trigger=riichi]').waitFor();
    assert(await page.evaluate(() => window.heard.some(e => e.group === 'voice' && e.offset === 3)));
    assert(!requests.some(req => req.includes('-dialogue.mp3')));
    assert.deepEqual(errors, []);
    if (name === 'chromium') await checkReactions(browser, url);
    console.log(name + ': game switch, guest book, voice cues, style, save separation, CPU riichi, win and rankings passed');
  } catch (error) {
    console.error(name, host.url(), errors, await page?.evaluate(() => [window.heard, document.body.innerText.slice(-320)]).catch(() => null));
    throw error;
  } finally { await browser.close(); }
}

let server;
try {
  if (!process.env.SMOKE_URL)
    server = await preview({ base: '/base-mahjong/', preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const url = process.env.SMOKE_URL || server.resolvedUrls.local[0];
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) await check(name.trim(), url);
} finally { await server?.close(); }
