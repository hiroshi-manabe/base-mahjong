// node tests/free-play.mjs
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';
import { games } from '../src/games/catalog.js';
import { touchViewport } from './touch-viewport.mjs';

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await server.listen();
const engines = { chromium, firefox, webkit };
const initialIds = Array.from({ length: 16 }, (_, i) => String(i + 1).padStart(2, '0'));
const candidateIds = locator => locator.evaluateAll(nodes => nodes.map(n => n.dataset.candidate));

async function checkBookLines(book, id, pose) {
  const kinds = {
    standing: ['idle', 'stall', 'repeat', 'dora', 'drawnDora', 'lockedDora', 'kanDora'],
    call: ['call', 'doraPon', 'doraTaken', 'redPon', 'daiminkan', 'ankan', 'kakan', 'north'],
    riichi: ['riichi', 'chase', 'chased'],
    win: ['win'],
    yakuman: ['yakuman'],
  };
  const lines = games.base.dialogue.lines[id];
  const expected = kinds[pose].flatMap(kind => lines[kind].map(text => [kind, text]));
  const calls = { standing: ['テンパイ','ノーテン'], call: ['チー','ポン','カン'], riichi: ['リーチ'], win: ['ロン','ツモ'] };
  for (const text of calls[pose] || []) expected.push(['formal', text]);
  const options = await book.locator('[data-quote] option').evaluateAll(nodes =>
    nodes.map(node => [node.dataset.kind, node.textContent]));
  assert.deepEqual(options, expected, 'Base character ' + id + ' in ' + pose);
  const preview = book.locator('[data-voice-line]');
  assert.equal(await preview.isVisible(), false, 'Base has text-only conversation');
  if (calls[pose]) {
    await book.locator('[data-quote]').selectOption({ label: calls[pose][0] });
    assert(await preview.isVisible(), 'Formal calls have a preview');
    await book.locator('[data-quote]').selectOption({ index: 0 });
    assert.equal(await preview.isVisible(), false);
  }
}

async function sanmaSetup(browser, gameId, touch) {
  const { prefix } = games[gameId];
  const url = server.resolvedUrls.local[0] + '?game=' + gameId;
  const base = gameId === 'base';
  const [avatar, first, second] = base ? ['00','01','02'] : ['wayfarer','fox','crane'];
  const original = [avatar, first, second, base ? '03' : 'owl'];
  const seatKey = gameId + '.seats';
  const rules = { length: 'single', level: 'strong', redFives: false };
  const saved = { [seatKey]: original, rules, prefs: { muted: true, music: false, concise: true } };
  const host = await browser.newPage({ hasTouch: touch, reducedMotion: 'reduce', viewport: {width:375,height:502},
    storageState: { cookies: [], origins: [{ origin:new URL(url).origin, localStorage: Object.entries(saved)
      .map(([key, item]) => ({ name:prefix + key, value:JSON.stringify(item) })) }] },
  });
  const errors = [];
  host.on('pageerror', err => errors.push(err.message));
  const storage = key => host.evaluate(k => JSON.parse(localStorage.getItem(k)), prefix + key);
  const game = () => touch ? touchViewport(host) : host;
  try {
    await host.goto(url);
    let page = await game();
    const press = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
    const cmd = name => press('[data-cmd="' + name + '"]:visible');
    const length = () => page.locator('[name=length]:checked').inputValue();
    await cmd('help');
    await press('[data-guide-format=sanma]');
    await press('[data-group=sanma]');
    assert.match(await page.locator('.guide-help').innerText(), /北抜きへのロン/);
    await cmd('close');
    // The title gallery advertises the CPU only for the selected format.
    // Changing the gallery's format must not switch the free-play table.
    await press('[data-guest-book]');
    const dialog = page.locator('#dialog');
    const candidate = dialog.locator('[data-candidate="' + second + '"]');
    const style = base ? /鳴き速攻/ : /ダマテン/;
    assert.match(await dialog.locator('.book-formats').innerText(), /三人打ちは全員共通/);
    await press('[data-candidate="' + second + '"]');
    assert.match(await candidate.getAttribute('aria-label'), style);
    assert.equal(await dialog.locator('dl[data-profile-format="yonma"] dd').count(), 5);
    await press('[data-guest-pose=call]');
    await press('[data-book-format=sanma]');
    assert.equal(await candidate.getAttribute('aria-pressed'), 'true');
    assert.equal(await dialog.locator('[data-guest-pose=call]').getAttribute('aria-pressed'), 'true');
    await press('[data-guest-pose=standing]');
    assert.doesNotMatch(await candidate.getAttribute('aria-label'), style);
    assert.doesNotMatch(await dialog.innerText(), style);
    assert.equal(await dialog.locator('dl').count(), 0);
    await press('[data-candidate="' + first + '"]');
    assert.equal(await dialog.locator('dl').count(), 0);
    assert.equal(await dialog.locator('.portrait-faces').count(), 1);
    await press('[data-book-format=yonma]');
    assert.equal(await dialog.locator('dl dd').count(), 5);
    await press('[data-book-format=sanma]');
    await press('[data-opponent="' + first + '"]');
    assert.equal(await page.locator('[data-filter=players]').inputValue(), '3');
    await cmd('close');
    await cmd('choose');
    assert.equal(await page.locator('[name=players]:checked').inputValue(), '4');
    assert.equal(await length(), 'single');
    await press('[name=players][value="3"]');
    assert.equal(await length(), 'east');
    assert.equal(await page.locator('[name=level]').count(), 0);
    assert.deepEqual(await page.locator('[name=length] ~ small').allTextContents(), ['一局限り','基本三局','基本六局']);
    assert.deepEqual(await page.locator('[data-pick] > span').allTextContents(), ['あなた','下家','上家']);
    for (const [width,height] of [[375,502],[667,375],[1024,670]]) {
      await host.setViewportSize({width,height});
      await page.waitForFunction(w => innerWidth === w, width);
      const sit = await page.locator('[data-cmd=sit]').boundingBox();
      assert(sit.y + sit.height <= height + 1, gameId + ' start button clipped at ' + width);
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    }
    await host.setViewportSize({width:375,height:502});
    for (const [key, ending] of [['east', /南入/], ['single', /和了・流局で終了/], ['south', /西入/]]) {
      await press('label:has([name=length][value=' + key + '])');
      await cmd('custom-rules');
      assert.equal(await page.locator('#rule-editor').count(), 0);
      const table = await page.locator('.rule-table').innerText();
      for (const pattern of [ending,/北抜き/,/赤五筒・赤五索/,/ツモ損/,/35,000点 \/ 40,000点/]) assert.match(table, pattern);
      await cmd('close');
    }
    await press('[data-shuffle]');
    const shuffled = await storage(seatKey + '.3');
    assert.equal(shuffled[0], avatar);
    assert.equal(new Set(shuffled.slice(1)).size, 2);
    await press('[data-randomize]');
    assert.deepEqual(await storage(seatKey + '.3'), [avatar, null, null]);
    for (const [seat, id] of [[0,first],[1,first],[2,second],[1,second]]) {
      await press('[data-pick="' + seat + '"]');
      if (seat === 2) assert.match(await page.locator('.dialog-body').innerText(), /上家/);
      await press('[data-candidate="' + id + '"]');
      assert.equal(await page.locator('.dialog-body dl').count(), 0, 'No four-player CPU tendencies');
      await press('[data-confirm-pick]');
    }
    const lineup = [first, second, first];
    assert.deepEqual(await storage(seatKey + '.3'), lineup);
    await press('[data-pick="2"]');
    await press('[data-opponent="' + first + '"]');
    assert.equal(await page.locator('[data-filter=players]').inputValue(), '3');
    await cmd('close');
    await press('[name=players][value="4"]');
    assert.equal(await page.locator('[name=level]').inputValue(), 'strong');
    assert.equal(await length(), 'single');
    await press('[name=players][value="3"]');
    assert.equal(await length(), 'south');
    await cmd('sit');
    await host.waitForFunction(key => localStorage.getItem(key), prefix + 'checkpoint');
    const checkpoint = await storage('checkpoint');
    assert.deepEqual(checkpoint.rules, {sanma:true,length:'south'});
    assert.deepEqual(checkpoint.lineup, lineup);
    assert.deepEqual(await storage(seatKey), original);
    assert.deepEqual(await storage('rules'), rules);
    await host.reload();
    page = await game();
    await page.locator('[data-cmd=resume]').waitFor();
    assert.match(await page.locator('#foyer').innerText(), /三人打ち・半荘戦/);
    await cmd('choose');
    assert.equal(await length(), 'south');
    assert.equal(await page.locator('[data-pick]').count(), 3);
    assert.deepEqual(errors, []);
  } finally { await host.close(); }
}

async function check(name) {
  const browser = await engines[name].launch();
  try {
    for (const game of ['base','tsukikage']) await sanmaSetup(browser, game, name !== 'firefox');
    const page = await browser.newPage({ viewport: { width: 375, height: 502 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const click = selector => page.locator(selector).click();
    const command = cmd => click('[data-cmd="' + cmd + '"]:visible');
    const storage = key => page.evaluate(k => JSON.parse(localStorage.getItem('tsukikage.v1.' + k)), key);
    await page.goto(server.resolvedUrls.local[0]);
    const savedSeats = await storage('base.seats');
    for (const [width, height] of [[1000,670],[502,375],[375,502]]) {
      await page.setViewportSize({width,height});
      await click('[data-guest-book]');
      const book = page.getByRole('dialog', {name:'雀士一覧'});
      assert.deepEqual(await candidateIds(book.locator('[data-candidate]')), initialIds);
      assert.equal(await book.locator('[data-silhouette]').count(), 2);
      assert.equal(await book.locator('[data-confirm-pick],[data-candidate=""],.choices small').count(), 0);
      const id = width === 1000 ? '08' : width === 502 ? '16' : '12';
      await click('[data-candidate="' + id + '"]');
      assert.equal(await book.locator('.base-profile dd').count(), 5);
      await checkBookLines(book, id, 'standing');
      const poses = id === '12' ? games.base.art.numberedVariants.slim.poses : games.base.art.numbered;
      const nav = book.locator('nav');
      const start = await nav.boundingBox();
      for (const scene of ['call','riichi','win','yakuman']) {
        await click('[data-guest-pose="' + scene + '"]');
        const art = book.locator('[data-pose="' + scene + '"] svg');
        assert.equal(await art.locator('text').textContent(), id);
        assert(await art.locator('image').getAttribute('href') === poses[scene][0], id+' '+scene);
        await checkBookLines(book, id, scene);
        assert.deepEqual(await nav.boundingBox(), start);
        assert(await art.evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.width > 100 && r.top >= 0 && r.bottom <= innerHeight;
        }));
      }
      await click('[data-guest-pose="standing"]');
      assert(await book.locator('.standing-open').isVisible());
      await click('[data-opponent="' + id + '"]');
      assert.equal(await page.locator('[data-filter=opponent]').inputValue(), id);
      await page.keyboard.press('Escape');
      await page.locator('#dialog').waitFor({state:'hidden'});
    }
    assert.deepEqual(await storage('base.seats'), savedSeats);
    await command('mute');
    assert.equal(await page.locator('.theme-row [data-theme]').count(), 4);
    for (const [theme, finish] of [['ink','jade'], ['violet','plum'], ['green','bamboo'], ['blue','sky']]) {
      await click('[data-theme="' + theme + '"]');
      await page.waitForSelector('body[data-finish="' + finish + '"]');
      assert.equal(await page.evaluate(() => document.body.dataset.cloth), theme);
    }
    await command('settings');
    await page.selectOption('[data-back]', 'jade');
    await page.waitForSelector('body[data-finish="jade"]');
    await page.keyboard.press('Escape');
    await command('choose');
    assert.equal(await page.locator('[data-pick="0"] .numbered text').textContent(),'00');
    const sit = await page.locator('[data-cmd="sit"]').boundingBox();
    assert(sit.y + sit.height <= 502, 'SE start button below the fold');
    const pick = async (seat, id, eligible = initialIds) => {
      await click('[data-pick="' + seat + '"]');
      assert.equal(await page.locator('[data-candidate="00"]').count(),seat === 0 ? 1 : 0);
      assert.equal(await page.locator('.choices [data-unavailable]').count(),0);
      assert.deepEqual(await candidateIds(page.locator('.choices button')), eligible);
      assert(await page.locator('.choices button small').evaluateAll(badges => badges.every(badge => {
        const label = badge.parentElement.querySelector('span').getBoundingClientRect();
        return badge.getBoundingClientRect().bottom <= label.top + 1;
      })), 'Seat badge overlaps a style label');
      await click('[data-candidate="' + id + '"]');
      if (id) {
        const stats = page.locator('.base-profile dd');
        assert.equal(await stats.count(), seat === 0 ? 0 : 5);
        const detail = seat === 0 ? page.locator('.portrait-faces') : stats.last();
        assert(await detail.evaluate(el => {
          const chart = el.getBoundingClientRect();
          const confirm = document.querySelector('[data-confirm-pick]').getBoundingClientRect();
          return chart.bottom < innerHeight && (chart.bottom <= confirm.top || chart.right <= confirm.left)
            && confirm.bottom <= el.closest('.dialog-body').getBoundingClientRect().bottom + 1;
        }), 'Portrait, style or confirm button outside the visible picker');
        assert.deepEqual(await page.locator('.portrait-faces text').allTextContents(), [id, id, id]);
        const art = page.locator('.standing-open .standing-art');
        assert((await art.getAttribute('src')).endsWith(id + '-standing.webp'));
        if (id === '16') {
          assert.deepEqual(await page.locator('.portrait-faces figcaption').allTextContents(), ['通常', 'うれしい', '悲しい']);
          const small = await art.boundingBox();
          await click('.standing-open .icon');
          const full = page.locator('.standing-view .standing-art');
          await full.evaluate(img => img.decode());
          assert.equal(await full.getAttribute('src'), await art.getAttribute('src'));
          const large = await full.boundingBox();
          assert(large.height > small.height && large.y >= 0 && large.y + large.height <= 502);
          await page.keyboard.press('Escape');
          await full.waitFor({ state: 'detached' });
          assert(await page.locator('.standing-open').evaluate(el => el === document.activeElement));
        }
      }
      await click('[data-confirm-pick]');
    };
    await pick(0, '00');
    await pick(0, '');
    await click('[data-shuffle]');
    const shuffled = await storage('base.seats');
    assert.equal(shuffled[0], null);
    assert.equal(new Set(shuffled.slice(1)).size, 3);
    assert(shuffled.slice(1).every(id => initialIds.includes(id)));
    await click('[data-randomize]');
    assert.deepEqual(await storage('base.seats'), [null, null, null, null]);
    await pick(0, '16');
    await pick(1, '04');
    await pick(2, '16');
    assert.deepEqual(await storage('base.seats'), ['16', '04', '16', null]);
    await pick(1, '16');
    assert.deepEqual(await storage('base.seats'), ['16', '16', '04', null]);
    await pick(0, '04');
    assert.deepEqual(await storage('base.seats'), ['04', '16', '04', null]);
    await pick(1, '');
    await pick(3, '02');
    assert.deepEqual(await storage('base.seats'), ['04', null, '04', '02']);
    await page.reload();
    await command('choose');
    assert.match(await page.locator('[data-pick="3"]').innerText(), /鳴き速攻/);
    assert.equal((await storage('prefs')).back, 'jade');
    const level = page.getByLabel('CPUの強さ');
    assert.equal(await level.inputValue(), 'normal');
    await level.selectOption('strong');
    const field = name => page.locator('#rule-editor select[name="' + name + '"]');
    await command('custom-rules');
    await field('preset').selectOption({ label: '最高位戦式' });
    assert.equal(await field('points').inputValue(), '30/30');
    assert.match(await page.locator('#rule-editor output').innerText(), /オカ 0.*\+30.*\+10.*-10.*-30/);
    await field('uma').selectOption('5-10');
    assert.equal(await field('preset').inputValue(), '-1');
    await field('target').selectOption('35000');
    await command('apply-rules');
    assert.match(await page.locator('#rule-summary').innerText(), /3万持ち 3万返し/);
    await click('label:has(input[value=south])');
    await command('custom-rules');
    assert.equal(await field('points').inputValue(), '25/30');
    assert.equal(await field('target').inputValue(), '30000');
    await page.keyboard.press('Escape');
    await click('label:has(input[value=east])');
    assert.equal(await level.inputValue(), 'strong');
    const configured = await page.locator('[data-cmd="sit"]').boundingBox();
    assert(configured.y + configured.height <= 502, 'Configured SE start button below the fold');
    await command('sit');
    const hand = page.locator('.hand-tile:enabled, .call-btn:enabled').first();
    await hand.waitFor();
    const { lineup, rules } = await storage('checkpoint');
    assert.deepEqual([rules.level, rules.points, rules.uma, rules.target], ['strong','30/30','5-10',35000]);
    assert.equal(new Set(lineup.slice(1)).size, 3);
    assert(initialIds.includes(lineup[1]));
    assert.deepEqual([lineup[0], ...lineup.slice(2)], ['04','04','02']);
    const verifySeats = async (first = 0) => {
      assert.deepEqual(await page.evaluate(start => [0,1,2,3].slice(start).map(seat => {
        const portrait = document.querySelector('.nameplate.seat-' + seat + ' .numbered');
        const bounds = portrait.getBoundingClientRect();
        if (getComputedStyle(portrait).transform !== 'none' || !bounds.width || !bounds.height) return null;
        return portrait.textContent.trim();
      }), first), lineup.slice(first));
    };
    // On portrait screens an opening call replaces the player's badge.
    // Decline it before measuring the four portraits at a regular turn.
    const offered = await page.locator('#rack .call-btn:not([data-cmd=riichi])').count();
    await verifySeats(offered ? 1 : 0);
    const pass = page.locator('#rack .call-btn.pass');
    while (await pass.isVisible()) {
      // A click posts to the worker. The old button can still satisfy
      // hand.waitFor() until the reply arrives, even across two offers.
      const id = await pass.getAttribute('data-action');
      await pass.click();
      await page.locator(`#rack [data-action="${id}"]`).waitFor({ state: 'detached' });
      await hand.waitFor();
    }
    if (offered && !await page.locator('#rack .call-btn:not([data-cmd=riichi])').count()) await verifySeats();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForSelector('#felt[data-perspective]');
    await verifySeats();
    await click('.nameplate.seat-2');
    assert.match(await page.locator('.base-profile').innerText(), /堅守/);
    await page.keyboard.press('Escape');
    await page.reload();
    await command('resume');
    await hand.waitFor();
    await verifySeats();
    assert.deepEqual((await storage('checkpoint')).lineup, lineup);
    assert.equal((await storage('checkpoint')).rules.level, 'strong');
    await command('rules');
    const table = await page.locator('.rule-table').innerText();
    assert.match(table, /強い/);
    assert.match(table, /30,000点 \/ 30,000点/);
    assert.match(table, /35,000点/);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(async () => {
      const { illustration, standing, roster } = await import('/src/games/content.js');
      const holder = document.createElement('div');
      const portraits = new Set();
      for (const { id } of roster) {
        holder.innerHTML = standing(id);
        const img = holder.querySelector('img');
        await img.decode();
        if (img.naturalWidth !== 400 || img.naturalHeight !== 800) return 0;
        portraits.add(img.src);
      }
      if (portraits.size !== roster.length) return 0;
      const poses = new Map();
      for (const variant of ['riichi','call','win','yakuman']) {
        const images = new Set();
        for (const { id } of roster) {
          holder.innerHTML = illustration(id, 'score-art', variant, 1);
          if (holder.querySelector('text').textContent !== id) return 0;
          const { href, width, height } = holder.querySelector('image');
          images.add(href.baseVal);
          poses.set(href.baseVal, [width.baseVal.value, height.baseVal.value]);
        }
        if (images.size !== 2) throw Error(variant+' should use two shared drawings');
      }
      await Promise.all([...poses].map(async ([src,[w,h]]) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        if (image.naturalWidth !== w || image.naturalHeight !== h) throw Error('Numbered art dimensions changed');
      }));
      return poses.size;
    }), 8);
    // Unlocking both roles widens the roster without changing a saved table.
    const checkpoint = await storage('checkpoint');
    await page.evaluate(async () => {
      const { game } = await import('/src/games/catalog.js');
      const { modeSession } = await import('/src/games/mode-session.js');
      const session = modeSession(game, game.modes.find(m => m.id === 'story'), localStorage);
      session.roster.unlock('17');
      session.roster.unlock('18');
      session.save(session.read());
    });
    await page.setViewportSize({ width: 375, height: 502 });
    await page.reload();
    await command('choose');
    const unlocked = [...initialIds, '17', '18'];
    await pick(0, '17', unlocked);
    await pick(1, '17', unlocked);
    assert.deepEqual(await storage('base.seats'), ['17', '17', '04', '02']);
    await pick(1, '18', unlocked);
    assert.deepEqual(await storage('base.seats'), ['17', '18', '04', '02']);
    assert.deepEqual(await storage('checkpoint'), checkpoint);
    assert.deepEqual(errors, []);
    console.log(name + ': styles, artwork, themes, manual and random seats, swap, layout and replay passed');
  } finally { await browser.close(); }
}
try {
  for (const name of (process.env.BROWSERS || 'chromium,webkit,firefox').split(',')) await check(name);
} finally { await server.close(); }
