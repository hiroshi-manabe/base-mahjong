// Exercise the actual game bootstrap (not the measurement viewer). Use
// screen coordinates for input so a misplaced or double transform fails.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';
import { readGames } from '../scripts/game-files.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { mount, checkGeometry } from './table-layout.mjs';

const portrait = [390, 844];
const landscape = [1024, 768];
const registry = readGames(true);
// Exercise both portrait-only and responsive works without adding more
// entries to the catalogue. Production games retain their own defaults.
registry.games['plain-table'].table = { orientation:'portrait', projection:'perspective' };
registry.games['plain-plus'].table = { resolution:{ portrait, landscape }, projection:'parallel', rendering:{ handView:'face' } };

async function check(browser, url, id, touch) {
  const { table, prefix } = registry.games[id];
  const phone = [375, 502], wide = [910, 470];
  const page = await browser.newPage({ hasTouch:touch, isMobile:touch, reducedMotion:'reduce',
    viewport:{width:phone[0],height:phone[1]} });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const cast = { names:['あなた','二','三','四'], lineup:['a','b','c','d'] };
  const save = { ...presentationCheckpoint(), ...cast, gameId:id, version:2, decisions:[] };
  await page.addInitScript(({prefix,save}) => {
    if (window !== top) return;
    localStorage.setItem(prefix+'checkpoint', JSON.stringify(save));
    localStorage.setItem(prefix+'prefs', JSON.stringify({muted:true,music:false,confirm:true}));
    window.locks = [];
    Element.prototype.requestFullscreen = async () => { throw Error('denied'); };
    Object.defineProperty(screen, 'orientation', { value: {
      async lock(value) { locks.push(value); throw Error('denied'); }, unlock() {},
    } });
  }, {prefix,save});
  try {
    await page.goto(url+'?game='+id);
    const game = await touchViewport(page);
    const perspective = table.projection === 'perspective';
    let angle, width, height;
    async function size([w,h]) {
      const wide = table.orientation ? table.orientation === 'landscape' : w > h;
      const swap = wide !== (w > h);
      angle = touch && swap ? (wide ? 90 : -90) : 0;
      [width,height] = table.resolution?.[wide ? 'landscape':'portrait'] ?? (swap ? [h,w] : [w,h]);
      await page.setViewportSize({width:w,height:h});
      await page.waitForFunction(([width,height,angle]) => {
        const el = document.querySelector('#play-viewport');
        const r = el.getBoundingClientRect(), area = el.parentElement.getBoundingClientRect();
        const m = new DOMMatrix(getComputedStyle(el).transform);
        return el.contentWindow.innerWidth === width && el.contentWindow.innerHeight === height &&
          Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI) === angle &&
          Math.abs(m.a - m.d) < .001 && Math.abs(m.b + m.c) < .001 &&
          Math.abs(r.left + r.right - area.left - area.right) < 1 &&
          Math.abs(r.top + r.bottom - area.top - area.bottom) < 1 &&
          r.width <= area.width + 1 && r.height <= area.height + 1 &&
          (Math.abs(area.width-r.width)<1 || Math.abs(area.height-r.height)<1);
      }, [width,height,angle]);
    }
    async function press(target) {
      const node = typeof target === 'string' ? game.locator(target) : target;
      await node.waitFor();
      const [x,y] = await node.evaluate(el => {
        const r = el.getBoundingClientRect();
        return [(r.left + r.width/2)/innerWidth, (r.top + r.height/2)/innerHeight];
      });
      const box = await page.locator('#play-viewport').boundingBox();
      const [u,v] = angle === 90 ? [1-y,x] : angle === -90 ? [y,1-x] : [x,y];
      const position = [box.x + box.width*u, box.y + box.height*v];
      if (touch) await page.touchscreen.tap(...position);
      else await page.mouse.click(...position);
    }
    await size(phone);
    if (id === 'slate' || id === 'voltage') {
      // The study viewer hides the work switcher. Check the real catalog,
      // including links outside the initially visible portion of its strip.
      await game.locator('body[data-ui-ready] .work-switch').waitFor();
      const labels = await game.locator('.work-switch a').evaluateAll(links => links.map(a =>
        a.querySelector('bm-word[data-ui-art] bm-source')?.textContent));
      assert.deepEqual(labels, Object.values(registry.games).map(work => work.label));
      if (touch) {
        const mute = game.locator('#foyer [data-cmd=mute]');
        const settings = game.locator('#foyer [data-cmd=settings]');
        const measureTools = async () => {
          const box = await page.locator('#play-viewport').boundingBox();
          const scale = (angle ? box.height : box.width) / width;
          const [sound,gear] = await game.locator('#foyer :is([data-cmd=mute],[data-cmd=settings])')
            .evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().toJSON()));
          assert(sound.right <= gear.left && gear.right <= width && sound.top >= 0, id + ' toolbar bounds');
          for (const r of [sound,gear]) assert(Math.min(r.width,r.height)*scale >= 39.9, id + ' tool size');
        };
        await measureTools();
        await press(mute);
        assert.equal(await mute.getAttribute('aria-pressed'), 'false');
        await press(mute);
        await press(settings);
        await game.locator('dialog[open] .settings-list').waitFor();
        await press('dialog [data-cmd=close]');
        await game.locator('dialog[open]').waitFor({state:'hidden'});
        await press('#foyer [data-cmd=choose]');
        await game.locator('#foyer [data-cmd=sit]').waitFor();
        await measureTools();
        await press('#foyer [data-cmd=title]');
        await game.locator('#foyer [data-cmd=resume]').waitFor();
        await size(wide);
        await measureTools();
        await size(phone);
      }
    }
    await press('[data-cmd=resume]');
    await game.locator('.hand-tile.drawn:enabled').waitFor();
    if (table.orientation) assert.equal(await game.locator('[data-cmd=orient]').count(), 0);
    const snapshot = () => page.evaluate(key => localStorage.getItem(key),prefix+'checkpoint');
    const initial = await snapshot();
    const tiles = game.locator('.hand-tile[data-hand]');
    assert.equal(await game.locator('#table[data-face-hand]').count(), id === 'plain-plus' ? 1 : 0);
    if (id === 'plain-plus') {
      const sizes = await tiles.first().evaluate(button => {
        const shell = button.querySelector('.mj-tile');
        const ink = shell.querySelector('.mj-tile__face');
        const rect = e => e.getBoundingClientRect();
        return [getComputedStyle(shell).backgroundImage, rect(ink).height / rect(ink).width,
          rect(ink).top + rect(ink).bottom - rect(shell).top - rect(shell).bottom];
      });
      assert.equal(sizes[0], 'none');
      assert(Math.abs(sizes[1] - 1.34) < .04);
      assert(Math.abs(sizes[2]) < .1);
    }
    const first = await tiles.first().getAttribute('data-hand');
    await press(tiles.first());
    const selected = game.locator('.hand-tile.selected');
    await selected.waitFor();
    for (const viewport of [phone,wide,phone]) {
      await size(viewport);
      await game.waitForFunction(expected => document.querySelector('#felt').hasAttribute('data-perspective') === expected, perspective);
      assert.equal(await selected.getAttribute('data-hand'), first);
      if (table.wall === 'tiles') {
        assert.equal(await game.locator('.tiles-wall [data-run]').count(), 4);
        assert.equal(await game.locator('.tiles-wall i:visible').count(), 83);
      }
      for (let seat = 0; seat < 4; seat++) {
        await press('.center-seat[data-river-owner="'+seat+'"] .table-score');
        await game.locator('dialog[open] [data-seat="'+seat+'"][aria-pressed=true]').waitFor();
        await press('dialog [data-cmd=close]');
        await game.locator('dialog[open]').waitFor({ state:'hidden' });
      }
    }
    if (id === 'slate') {
      // Hit the bottom rail in the physical portrait viewport, after
      // rotating and scaling. Inspection must preserve a pending discard.
      const toggle = game.locator('.rail-inspect [data-cmd=labels]');
      await press(toggle);
      await game.locator('#felt .dora-inspect').waitFor();
      assert.equal(await game.locator('.nameplate:visible').count(), 4);
      await press(toggle);
      await game.locator('.table-summary').waitFor();
      assert.equal(await game.locator('.nameplate:visible').count(), 0);
      await press('.rail-inspect [data-cmd=dora]');
      await game.locator('dialog[open] .dora-guide').waitFor();
      await press('dialog [data-cmd=close]');
      await game.locator('dialog[open]').waitFor({state:'hidden'});
      assert.equal(await selected.getAttribute('data-hand'), first);
    }
    if (touch && table.orientation) {
      await press('[data-cmd=expand]');
      await page.waitForFunction(expected => window.locks[0] === expected, table.orientation);
      await press('[data-cmd=expand]');
    }
    await press(tiles.last());
    await game.locator('.hand-tile.selected.drawn').waitFor();
    assert.equal(await snapshot(), initial);
    if (id === 'slate') {
      // The shortened action row must keep a full-size touch target. The
      // status and wait preview must leave the near indicator readable.
      await game.locator('#wait-preview').waitFor();
      const shelf = () => game.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const stacks = [...document.querySelectorAll('[data-run="0"] > div')].map(el => el.getBoundingClientRect());
        const button = rect('#rack .call-btn'), dora = rect('[data-indicator] .wall-cap');
        const edge = Math.max(...stacks.map(r => r.bottom));
        return {
          felt: rect('#felt').height, hand: Math.round(rect('.hand-tile .mj-tile').top),
          button: button.height, overlaps: button.top < edge && button.top > dora.bottom,
          badgeClear: rect('#rack .nameplate').right < Math.min(...stacks.map(r => r.left)),
          statusClear: ['.hand-state','.turn-message'].every(s => rect('#rack '+s).top >= edge),
          previewClear: rect('#wait-preview').right < dora.left,
        };
      });
      const expected = { felt:625, hand:647, button:44, overlaps:true, badgeClear:true, statusClear:true, previewClear:true };
      assert.deepEqual(await shelf(), expected);
      await press('#rack [data-cmd=riichi]');
      await game.locator('#rack [data-cmd=cancel-riichi]').waitFor();
      assert.deepEqual(await shelf(), expected);
      await press('#rack [data-cmd=cancel-riichi]');
      await game.locator('#rack [data-cmd=riichi]').waitFor();
      await press('[aria-controls=slate-score-differences]');
      await game.locator('#slate-score-differences').waitFor();
      await press('[aria-controls=slate-score-differences]');
      await game.locator('#slate-score-differences').waitFor({ state:'hidden' });
      assert.equal(await snapshot(), initial);
    }
    if (id === 'plain-table') {
      await game.evaluate(mount,cast);
      for (const viewport of [portrait,[820,1180]]) {
        await size(viewport);
        await game.evaluate(() => window.showTable(27,1,3));
        assert.deepEqual(await game.evaluate(checkGeometry),[]);
        assert.equal(await game.locator('#felt[data-perspective]').count(),1);
      }
    }
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), id, touch?'touch':'desktop', 'work viewport passed');
  } finally { await page.close(); }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try {
      for (const id of ['slate','voltage','plain-table','plain-plus']) await check(browser,url,id,true);
      await check(browser,url,'slate',false);
      await check(browser,url,'plain-table',false);
    } finally { await browser.close(); }
  }
}, () => registry);
