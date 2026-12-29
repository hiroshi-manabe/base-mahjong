// Verify full-file playback with a real incomplete HTTP body, a slow download and an offline loop.
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';
import { playingMusicScene } from '../src/music.js';
import { suiteBytes } from '../src/scene-music.js';
import { clips, loops, musicCache, sceneChoice, trackForScene, tracks } from '../src/games/music.js';

for (const { preview } of Object.values(tracks)) {
  assert.equal((await readFile(new URL('../public/audio/' + preview.file, import.meta.url))).length, preview.bytes);
}

for (const name of [...Object.keys(loops), ...Object.keys(clips)]) {
  assert.equal(sceneChoice(name), name);
  for (const stale of ['__proto__', 'constructor', 'missing', 'https://example.org/audio', ['draw']]) {
    assert.equal(sceneChoice(name, { [name]: stale }), name);
  }
}
assert.equal(trackForScene('title', 'lounge', false), 'off');
assert.equal(trackForScene('chase', 'lounge', true, {chase: 'table'}), 'lounge');
assert.equal(trackForScene('lastHand', 'japanese', false, {lastHand: 'off'}), 'japanese');
assert.equal(sceneChoice('win', { win: 'title' }), 'win');
assert.equal(sceneChoice('title', { title: 'win' }), 'title');

const songs = Object.fromEntries(await Promise.all(['table.mp3', 'lounge.mp3'].map(async file =>
  [file, await readFile(new URL('../public/audio/music/' + file, import.meta.url))])));
const suiteFile = 'suite-v2.mp3';
assert.equal((await readFile(new URL('../public/audio/scenes/' + suiteFile, import.meta.url))).length, suiteBytes);

// A declaration on the latest discard stays pending until the engine
// marks its player. Neither a double riichi nor carried sticks make a chase.
const players = [0, 1, 2, 3].map(() => ({ riichi: false }));
const state = { players, riichiSticks: 2, event: { type: 'riichi' } };
assert.equal(playingMusicScene(state, false), 'table');
assert.equal(playingMusicScene(state, true), 'lastHand');
players[2].riichi = 2;
assert.equal(playingMusicScene(state, true), 'riichi');
for (const seat of [0, 3, 1]) {
  players[seat].riichi = true;
  assert.equal(playingMusicScene(state, false), 'chase');
  assert.equal(playingMusicScene(state, true), 'chase');
}
const engines = { chromium, firefox, webkit };
let serveSong;
const server = await createServer({
  mode: 'framework', cacheDir: 'node_modules/.vite-music-' + process.pid,
  server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error',
  plugins: [{
    name: 'interrupt-music-downloads',
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url, 'http://test');
        if (pathname === '/music-test.html') {
          res.setHeader('Content-Type', 'text/html');
          res.end('<button>Listen</button>');
        } else if (pathname.startsWith('/audio/music/')) serveSong(pathname.split('/').pop(), res);
        else next();
      });
    },
  }],
});

async function prepare(page, url, withScenes = false) {
  await page.goto(url);
  await page.evaluate(async withScenes => {
    const { createTableMusic, prepareTableMusic } = await import('/src/music.js');
    const ctx = new AudioContext();
    const meter = ctx.createAnalyser();
    meter.connect(ctx.destination);
    const attach = ctx.createMediaElementSource.bind(ctx);
    ctx.createMediaElementSource = media => {
      window.song = media;
      const source = attach(media);
      const connect = source.connect.bind(source);
      source.connect = output => { window.mix = output; return connect(output); };
      return source;
    };
    const player = createTableMusic(ctx, meter);
    const samples = new Float32Array(meter.fftSize);
    window.audible = () => {
      meter.getFloatTimeDomainData(samples);
      return samples.some(sample => Math.abs(sample) > 0.0001);
    };
    window.update = (active, selection = 'japanese', volume = 0.36, atTable = true) =>
      player.update(active, volume, atTable, selection, 'table', false);
    window.duck = value => player.duck(value);
    if (withScenes) {
      const start = AudioBufferSourceNode.prototype.start;
      window.cues = [];
      AudioBufferSourceNode.prototype.start = function(time, offset, ...args) {
        const started = ctx.currentTime;
        const first = Math.round(offset * this.buffer.sampleRate);
        const frames = Math.round((args[0] ?? 1) * this.buffer.sampleRate);
        const samples = this.buffer.getChannelData(0).subarray(first, first + frames);
        const entry = {
          loop: this.loop, start: this.loopStart, end: this.loopEnd, offset, ended: false,
          hasAudio: samples.some(value => Math.abs(value) > 0.01),
          get elapsed() { return ctx.currentTime - started; },
        };
        window.cues.push(entry);
        this.addEventListener('ended', () => { entry.ended = true; });
        return start.call(this, time, offset, ...args);
      };
      window.scene = (name, active = true, linked = true, choices) =>
        player.update(active, 0.36, name !== 'title', 'japanese', name, linked, choices);
      window.cue = name => player.cue(name);
      window.loadMusic = choices => prepareTableMusic('japanese', new AbortController(), undefined, true, choices);
    }
    document.querySelector('button').onclick = () => {
      ctx.resume();
      if (withScenes) window.scene('title');
      else window.update(true);
    };
  }, withScenes);
  await page.getByRole('button', { name: 'Listen' }).click();
}

async function checkOptionalAudio(context, url) {
  const page = await context.newPage();
  try {
    for (const [id, title] of Object.entries({
      base: 'ベース麻雀（Base）', tsukikage: '月影麻雀（Tsukikage）', yako: '夜行零時', 'plain-table': '白卓',
    })) {
      await page.goto(url);
      const info = await page.evaluate(async id => {
        document.documentElement.dataset.game = id;
        const { dialogBody } = await import('/src/dialogs.js');
        const { musicCache, legacyMusicCache } = await import('/src/games/music.js');
        return { settings: dialogBody('settings', {prefs:{}}), credits: dialogBody('credits', {}),
          musicCache, legacyMusicCache };
      }, id);
      const speech = id === 'base' || id === 'tsukikage';
      assert(info.credits.includes('作品　' + title));
      assert(info.credits.includes('麻雀牌 SVG / Hiroshi Manabe（MIT）'));
      assert(info.credits.includes('VOICEVOX Nemo'));
      assert.equal(info.credits.includes('ImageGen'), speech);
      assert.equal(info.settings.includes('日本語の発声'), speech);
      assert.equal(info.settings.includes('セリフの音声'), id === 'tsukikage');
      assert.equal(info.settings.includes('対局BGM'), id !== 'plain-table');
      assert.equal(info.credits.includes('Airport Lounge'), id === 'base' || id === 'yako');
      assert.equal(info.credits.includes('Sakuya3'), id === 'tsukikage');
      assert.equal(info.credits.includes('CC BY 4.0'), id !== 'plain-table');
      assert.equal(info.musicCache, 'base-mahjong-' + id + '-music-v1');
      assert.equal(info.legacyMusicCache, id === 'base' ? 'tsukikage-music-v1' : null);
    }

    // The plain fixture has neither speech nor BGM. Simulate a stale preference
    // and two additional files, one successfully loaded and one unreachable.
    const requests = [];
    const sample = await readFile(new URL('../src/audio/table-tiles.wav', import.meta.url));
    await page.route('**/audio/**', route => {
      const path = new URL(route.request().url()).pathname;
      requests.push(path);
      return path === '/audio/games/plain-table/dora.wav'
        ? route.fulfill({ contentType: 'audio/wav', body: sample }) : route.fulfill({ status: 503 });
    });
    await page.evaluate(async () => {
      const { game } = await import('/src/games/catalog.js');
      game.sounds = { discard:'games/plain-table/missing.wav', dora:'games/plain-table/dora.wav' };
      const { sound } = await import('/src/sound.js');
      sound.configure({voice:true, volume:.05});
      window.sound = sound;
      const start = AudioBufferSourceNode.prototype.start;
      window.strikes = [];
      AudioBufferSourceNode.prototype.start = function(time, offset, duration) {
        if (this.group === 'effect') strikes.push(duration);
        return start.call(this, time, offset, duration);
      };
      document.querySelector('button').onclick = () => sound.unlock();
    });
    await page.getByRole('button').click();
    await page.evaluate(async () => {
      const yaku = {name:'立直'};
      const signal = new AbortController().signal;
      await sound.menu('enter');
      sound.effect('deal');
      await sound.declare('ron',1);
      sound.prepareYaku([yaku],signal);
      await sound.waitForOpeningYaku(yaku,signal);
      await sound.narrateYaku(yaku,{signal});
      await sound.drawDeclaration(2,true,signal);
    });
    await page.waitForFunction(() => {
      if (strikes.some(duration => Math.abs(duration - .36) < .001)) return true;
      sound.effect('doraDiscard');
      return false;
    }, null, {polling:100, timeout:5000});
    await page.evaluate(() => {
      strikes.length = 0;
      sound.effect('discard');
      sound.effect('doraDiscard');
    });
    await page.waitForFunction(() => strikes.length >= 2);
    assert.deepEqual(await page.evaluate(() => strikes.map(s => Math.round(s * 1000)).sort((a,b) => a-b)), [90,360]);
    assert.deepEqual(requests.sort(), ['/audio/games/plain-table/dora.wav','/audio/games/plain-table/missing.wav']);
  } finally { await page.close(); }
}

async function checkDiscards(context, url) {
  const page = await context.newPage();
  try {
    await page.goto(url);
    await page.evaluate(async () => {
      const { sound } = await import('/src/sound.js');
      sound.configure({ effects: true, voice: false, music: false, muted: false, volume: .05 });
      const start = AudioBufferSourceNode.prototype.start;
      window.strikes = [];
      AudioBufferSourceNode.prototype.start = function(time, offset, duration) {
        strikes.push([this.buffer.duration, offset, duration, this.playbackRate.value]);
        return start.call(this, time, offset, duration);
      };
      document.querySelector('button').onclick = () => sound.unlock();
      window.hit = (kind, seat) => sound.effect(kind, seat);
      window.disable = () => sound.configure({ effects: false });
    });
    await page.getByRole('button').click();
    // A cold decode may miss the first contact deadline. Wait for both assets.
    for (const kind of ['discard', 'doraDiscard']) {
      await page.evaluate(() => { strikes.length = 0; });
      await page.waitForFunction(kind => {
        if (strikes.length) return true;
        hit(kind, 0);
        return false;
      }, kind, { polling: 160, timeout: 5000 });
    }
    await page.evaluate(() => {
      strikes.length = 0;
      hit('discard', 0);
      for (let seat = 0; seat < 4; seat++) hit('doraDiscard', seat);
    });
    await page.waitForFunction(() => strikes.length >= 5);
    const hits = await page.evaluate(async () => {
      disable();
      hit('doraDiscard', 1);
      await Promise.resolve();
      return strikes;
    });
    assert.equal(hits.length, 5);
    assert.equal(hits.filter(([length]) => Math.abs(length - .36) < .001).length, 1);
    assert.equal(hits.filter(([length, offset, duration, rate]) =>
      Math.abs(length - .2) < .001 && offset === 0 && duration === length && rate === 1).length, 4);
  } finally { await page.close(); }
}

async function checkScenes(context, url) {
  const page = await context.newPage();
  // The preceding table test cached both selectable tracks. Its server now
  // refuses all further attempts to fetch those tracks.
  try {
    await prepare(page, url, true);
    await page.waitForFunction(() => cues[0]?.loop && cues[0].end > 46 && audible());
    await page.evaluate(() => scene('silent', false));
    await page.waitForFunction(() => cues[0].ended);
    const suiteURL = '**/audio/scenes/' + suiteFile;
    await page.route(suiteURL, route => route.fulfill({ status: 503 }));
    await page.evaluate(() => loadMusic());
    await page.evaluate(() => { scene('lastHand'); scene('riichi'); scene('chase'); });
    await page.waitForFunction(() => window.song?.currentTime > 0.1);
    assert.equal(await page.evaluate(() => cues.length), 1, 'A missing scene pack interrupted table playback');
    await page.evaluate(() => scene('silent', false));
    await page.unroute(suiteURL);
    await page.evaluate(() => loadMusic());
    await context.setOffline(true);
    await page.evaluate(() => {
      for (const name of ['lastHand', 'riichi', 'chase']) scene(name, true, false);
    });
    await page.waitForFunction(() => !song.paused);
    assert.equal(await page.evaluate(() => cues.length), 1, 'Fixed music switched during play');
    await page.evaluate(() => { scene('table'); scene('riichi'); scene('riichi'); });
    // The meter also hears the outgoing table track. Let the riichi loop's
    // audio clock advance past its 380 ms fade before opening the menu.
    await page.waitForFunction(() => song.paused && cues[1]?.end === 30 && cues[1].elapsed >= 0.4 && audible());
    assert.equal(await page.evaluate(() => cues.length), 2, 'Repeated updates restarted the music');
    const pausedAt = await page.evaluate(() => {
      const position = cues[1].elapsed;
      scene('riichi', false);
      return position;
    });
    await page.waitForFunction(() => cues[1].ended);
    await page.evaluate(() => scene('riichi'));
    const resumedAt = await page.evaluate(() => cues[2].offset);
    assert(Math.abs(resumedAt - pausedAt) < 0.1, `Riichi paused at ${pausedAt}s but resumed at ${resumedAt}s`);
    const phaseError = await page.evaluate(() => {
      const previous = cues[2].offset + cues[2].elapsed;
      scene('chase');
      scene('chase');
      scene('chase');
      return cues[3].offset - cues[3].start - previous;
    });
    assert(Math.abs(phaseError) < 0.1, `Chase shifted the musical beat by ${phaseError}s`);
    assert.equal(await page.evaluate(() => cues.length), 4, 'Later declarations restarted chase music');
    await page.waitForFunction(() => cues[2].ended && cues[3].start === 30 && cues[3].end === 60 && audible());
    const chaseAt = await page.evaluate(() => {
      const position = cues[3].offset + cues[3].elapsed;
      scene('chase', false);
      return position;
    });
    await page.waitForFunction(() => cues[3].ended);
    await page.evaluate(() => scene('chase'));
    assert(Math.abs(await page.evaluate(() => cues[4].offset) - chaseAt) < 0.1, 'Chase resumed at the wrong beat');
    await page.evaluate(() => { scene('result'); cue('draw'); });
    await page.waitForFunction(() => cues[4].ended && cues[5].ended);
    await page.evaluate(() => {
      for (const name of ['win', 'lose', 'limit', 'first', 'end']) cue(name);
      scene('result', false);
      cue('draw');
    });
    await page.waitForFunction(() => cues.every(item => item.ended));
    const shots = await page.evaluate(() => cues.filter(item => !item.loop).map(item => item.offset));
    assert.deepEqual(shots, [121.40, 105.60, 108.60, 113.61, 111.60, 117.20]);
    await page.evaluate(() => { scene('lastHand'); cue('first'); });
    await page.waitForFunction(() => cues.at(-1).loop && cues.at(-1).elapsed > 0.4 && song.paused && audible());
    const last = await page.evaluate(() => cues.at(-1));
    assert.equal(last.start, 60.20);
    assert(Math.abs(last.end - last.start - 64 * 60 / 85) < 0.001);
    assert(Math.abs(last.offset - last.start - 20.58) < 0.001, 'Missing last-hand pickup');
    await page.evaluate(() => scene('riichi'));
    await page.waitForFunction(() => cues.at(-2).ended && cues.at(-1).offset === 0 && audible());
    assert(await page.evaluate(() => cues.every(item => item.hasAudio)), 'A cue pointed to silent audio');
    await page.evaluate(() => scene('result'));
    await page.waitForFunction(() => cues.every(item => item.ended));
    await page.evaluate(() => scene('table'));
    await page.waitForFunction(() => !song.paused);
    await page.evaluate(() => { scene('riichi'); scene('result'); });
    assert(await page.evaluate(() => song.paused), 'A fast win left the old table crossfade running');

    // Only already prepared or cached recordings are accessible here.
    await page.evaluate(async () => {
      window.custom = { riichi: 'lastHand', chase: 'lastHand', lastHand: 'lounge',
        title: 'riichi', win: 'first', draw: 'off' };
      await loadMusic(custom);
      window.chooseScene = name => scene(name, true, true, custom);
      chooseScene('lastHand');
    });
    await page.waitForFunction(() => song.duration > 290 && !song.paused && audible());
    await page.evaluate(() => chooseScene('riichi'));
    await page.waitForFunction(() => cues.at(-1).start === 60.2 && song.paused);
    const count = await page.evaluate(() => cues.length);
    await page.evaluate(() => chooseScene('chase'));
    assert.equal(await page.evaluate(() => cues.length), count, 'Same track restarted on chase');
    await page.evaluate(() => { chooseScene('result'); cue('draw'); });
    assert.equal(await page.evaluate(() => cues.length), count, 'Muted draw still played');
    await page.evaluate(() => cue('win'));
    assert.equal(await page.evaluate(() => cues.at(-1).offset), 111.60);
    await page.evaluate(() => chooseScene('title'));
    assert.equal(await page.evaluate(() => cues.at(-1).end), 30);
    await page.evaluate(() => scene('silent', false));
  } finally {
    await context.setOffline(false);
    await page.close();
  }
}

async function checkAudition(context, url) {
  const page = await context.newPage();
  const downloads = [];
  page.on('request', req => {
    const path = new URL(req.url()).pathname;
    if (/^\/audio\/(base|music)\//.test(path)) downloads.push(path);
  });
  try {
    await page.goto(url);
    await page.evaluate(async () => {
      const { installMusicSettings, musicChoices } = await import('/src/games/music-settings.js');
      const { sound } = await import('/src/sound.js');
      sound.configure({ volume: .1, effects: false, voice: false });
      sound.setScene('title', false, true);
      // A second media element may be blocked after an asynchronous fetch.
      HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('Blocked', 'NotAllowedError'));
      const start = AudioBufferSourceNode.prototype.start;
      window.samples = [];
      AudioBufferSourceNode.prototype.start = function(time, offset, duration) {
        const sample = { offset, duration, ended: false,
          audible: this.buffer.getChannelData(0).some(value => Math.abs(value) > .01) };
        samples.push(sample);
        this.addEventListener('ended', () => { sample.ended = true; });
        return start.call(this, time, offset, duration);
      };
      const dialog = document.createElement('dialog');
      dialog.innerHTML = musicChoices({ sceneMusic: true, musicTrack: 'lounge', sceneTracks: { riichi: 'chase' } });
      document.body.append(dialog);
      installMusicSettings(dialog);
      dialog.showModal();
    });
    assert.equal(await page.locator('#bgm-riichi').inputValue(), 'chase');
    assert.equal(await page.locator('#bgm-draw').inputValue(), 'draw');
    await page.locator('summary').click();
    const sample = name => page.locator(`[data-sample="${name}"]`);
    await sample('riichi').click();
    await page.waitForFunction(() => document.querySelector('[data-sample="riichi"]').textContent === '停止');
    await sample('table').click();
    assert.equal(await sample('riichi').textContent(), '試聴');
    await page.waitForFunction(() => document.querySelector('[data-sample="table"]').textContent === '停止');
    await page.waitForFunction(() => samples[0].ended);
    await page.locator('#bgm-table').selectOption('japanese');
    await sample('table').click();
    await page.waitForFunction(() => samples.length === 3 && samples[1].ended);
    assert.deepEqual(downloads, ['/audio/base/lounge-preview.mp3', '/audio/base/table-preview.mp3']);
    assert.deepEqual(await page.evaluate(() => samples.map(s => [s.offset, s.duration, s.audible])),
      [[30, 8, true], [0, 8, true], [0, 8, true]]);
    await page.evaluate(() => document.querySelector('dialog').close());
    await page.waitForFunction(() => document.querySelector('[data-sample="table"]').textContent === '試聴' &&
      samples.every(s => s.ended));
    await page.evaluate(() => document.querySelector('dialog').showModal());
    await page.locator('#bgm-table').selectOption('lounge');
    await page.locator('#bgm-lastHand').selectOption('off');
    assert(await sample('lastHand').isDisabled());
    await page.locator('[data-music-reset]').click();
    assert.equal(await page.locator('#bgm-riichi').inputValue(), 'riichi');
    assert.equal(await page.locator('#bgm-lastHand').inputValue(), 'lastHand');
    assert.equal(await page.locator('#bgm-table').inputValue(), 'lounge');
    assert(await sample('lastHand').isEnabled());
  } finally { await page.close(); }
}

async function checkPlaylist(context, url) {
  const page = await context.newPage();
  const downloaded = [];
  try {
    await page.goto(url);
    // Migrate one complete recording, forcing the second track to come
    // from the server even though it is only selected for special hands.
    await page.evaluate(async key => {
      const old = await caches.open('tsukikage-music-v1');
      const fresh = await caches.open(key);
      await old.put('/audio/music/table.mp3', await fresh.match('/audio/music/table.mp3'));
      await caches.delete(key);
    }, musicCache);
    serveSong = (name, res) => { downloaded.push(name); response(res, songs[name]); };
    const result = await page.evaluate(async key => {
      const { prepareTableMusic } = await import('/src/music.js');
      const progress = [];
      await prepareTableMusic('japanese', new AbortController(), pct => progress.push(pct), true,
        { riichi: 'lounge', chase: 'lounge', lastHand: 'title' });
      return { progress, count: (await (await caches.open(key)).keys()).length };
    }, musicCache);
    assert.deepEqual(downloaded, ['lounge.mp3'], 'Each unique track must load once');
    assert.equal(result.count, 4, 'Missing full recording, title or cue pack');
    assert.equal(result.progress.at(-1), 100);
    assert.deepEqual(result.progress, [...result.progress].sort((a, b) => a - b));
  } finally { await page.close(); }
}

function response(res, data) {
  res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
  res.end(data);
}

async function check(context, url) {
  const page = await context.newPage();
  const network = [];
  let release;
  const slow = Promise.withResolvers();
  const switched = Promise.withResolvers();
  serveSong = (name, res) => {
    network.push(name);
    if (network.length === 1) return response(res, songs[name].subarray(0, 16000));
    if (network.length === 2 || network.length === 3) {
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': songs[name].length, 'Cache-Control': 'no-store' });
      res.write(songs[name].subarray(0, 16000));
      release = () => res.end(songs[name].subarray(16000));
      (network.length === 2 ? slow : switched).resolve();
    } else response(res, songs[name]);
  };
  try {
    await prepare(page, url);
    assert(await Promise.race([slow.promise.then(() => true), delay(15000, false, { ref: false })]),
      'A truncated MP3 was not retried');
    assert.equal(await page.evaluate(() => !!window.song?.currentSrc), false, 'Music started on a partial file');
    await page.evaluate(() => update(false)); // Do not start asynchronously while muted.
    release();
    await page.waitForFunction(async key => !!await (await caches.open(key)).match('/audio/music/table.mp3'), musicCache);
    assert.equal(await page.evaluate(() => !!window.song?.currentSrc), false);
    await page.evaluate(() => update(true));
    await page.waitForFunction(() => window.song?.currentTime > 0.2 && song.currentSrc.startsWith('blob:'));
    assert.equal(await page.evaluate(() => song.loop), true);
    await page.evaluate(() => { song.currentTime = 12; });
    await page.waitForFunction(() => audible());

    await context.setOffline(true);
    await page.evaluate(() => { song.currentTime = 15; });
    await page.waitForFunction(() => audible());
    const pausedAt = await page.evaluate(() => {
      const position = song.currentTime;
      update(false);
      return position;
    });
    assert.equal(await page.evaluate(() => song.paused), true);
    await page.evaluate(() => update(true));
    await page.waitForFunction(offset => song.currentTime > offset + 0.08, pausedAt);
    await page.evaluate(() => duck(true));
    await page.waitForFunction(() => Math.abs(mix.gain.value - 0.36 * 0.30 * 0.32) < 0.001);
    await page.evaluate(() => { duck(false); update(true, 'japanese', 0.5); });
    await page.waitForFunction(() => Math.abs(mix.gain.value - 0.15) < 0.001);
    await page.evaluate(() => { song.currentTime = song.duration - 0.3; });
    await page.waitForFunction(() => !song.paused && song.currentTime > 0.1 && song.currentTime < 3);
    assert.deepEqual(network, ['table.mp3', 'table.mp3']);

    await context.setOffline(false);
    await page.evaluate(() => update(true, 'lounge'));
    assert(await Promise.race([switched.promise.then(() => true), delay(15000, false, { ref: false })]),
      'Switching to the lounge track did not start its download');
    await page.evaluate(() => update(true, 'japanese'));
    release(); // A slow obsolete choice must never replace the current track.
    await page.waitForFunction(() => !song.paused && song.duration < 150 && song.currentTime > 0.1);
    await page.evaluate(() => update(true, 'lounge'));
    await page.waitForFunction(() => !song.paused && song.duration > 290 && song.currentTime > 0.1);
    await page.evaluate(() => { song.currentTime = 12; });
    await page.waitForFunction(() => audible());
    assert.deepEqual(network, ['table.mp3', 'table.mp3', 'lounge.mp3', 'lounge.mp3']);

    // Open a fresh player in the same browser profile; the server now refuses every music request.
    serveSong = (name, res) => { network.push(name); res.writeHead(503).end(); };
    await prepare(page, url);
    await page.waitForFunction(() => window.song?.currentTime > 0.15);
    await page.evaluate(() => update(true, 'lounge'));
    await page.waitForFunction(() => song.duration > 290 && song.currentTime > 0.15);
    await page.evaluate(() => update(false, 'lounge', 0.36, false));
    await page.waitForFunction(() => song.paused);
    await page.evaluate(() => update(true, 'lounge'));
    await page.waitForFunction(() => !song.paused && song.currentTime > 0 && song.currentTime < 2);
    assert.equal(network.length, 4);
  } catch (error) {
    console.error('Music state', await page.evaluate(() => ({
      clock: window.mix?.context.currentTime, context: window.mix?.context.state,
      gain: window.mix?.gain.value, position: window.song?.currentTime, paused: window.song?.paused,
      seeking: window.song?.seeking, ready: window.song?.readyState, error: window.song?.error?.message,
      online: navigator.onLine,
    })));
    throw error;
  } finally { await page.close(); }
}

await server.listen();
try {
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const profile = await mkdtemp(join(tmpdir(), 'tsukikage-music-'));
    const context = await engines[name].launchPersistentContext(profile);
    try {
      const url = new URL('music-test.html', server.resolvedUrls.local[0]).href;
      await checkOptionalAudio(context, url);
      await checkDiscards(context, url);
      await check(context, url);
      await checkScenes(context, url);
      await checkAudition(context, url);
      await checkPlaylist(context, url);
      console.log(name + ' verified complete local music, retry, offline looping, cached tracks, scene changes and result cues');
    } finally {
      await context.close();
      await rm(profile, { recursive: true, force: true });
    }
  }
} finally { await server.close(); }
