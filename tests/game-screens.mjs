// A third title can supply all of the artwork and keep the standard input
// handlers. Verify both transparent controls and painted button variants.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

const { title } = JSON.parse(readFileSync(new URL('./games/artwork/screens.json', import.meta.url)));

async function check(browser, url, touch) {
  const host = await browser.newPage({ viewport: {width:1200,height:740}, hasTouch: touch, reducedMotion: 'reduce' });
  const errors = [];
  const requests = [];
  host.on('pageerror', e => errors.push(e.message));
  host.on('request', req => requests.push(req.url()));
  const entry = url + '?game=artwork';
  await host.goto(entry);
  const frame = () => touch ? touchViewport(host) : host;
  let f = await frame();
  const ready = () => f.locator('.art-ready:not(.art-small) .art-canvas').waitFor();
  const button = cmd => f.locator('#foyer [data-cmd="' + cmd + '"]');
  const press = target => touch ? target.tap() : target.click();
  const act = async (x,y) => touch ? host.touchscreen.tap(x,y) : host.mouse.click(x,y);

  for (const [width,height] of [[1200,740], [375,515], [502,375]]) {
    await host.setViewportSize({width,height});
    await f.waitForFunction(w => innerWidth === w, width);
    const key = width < height ? 'portrait' : 'landscape';
    const spec = title[key];
    await f.locator(`.art-background[src$="/${key}.svg"]`).waitFor();
    await ready();
    const box = await f.locator('.art-background').boundingBox();
    const scale = box.width / spec.canvas[0];
    assert(Math.abs(box.height - spec.canvas[1] * scale) < 1);
    assert(await button('resume').isDisabled());
    assert(await button('resume').locator('[data-state=disabled]').isVisible());
    for (const {command,rect} of spec.controls) {
      const btn = await button(command).boundingBox();
      assert(Math.abs(btn.x - (box.x + rect[0]*scale)) < 1, command + ' x');
      assert(Math.abs(btn.y - (box.y + rect[1]*scale)) < 1, command + ' y');
      assert(Math.abs(btn.width - rect[2]*scale) < 1, command + ' width');
      assert(Math.abs(btn.height - rect[3]*scale) < 1, command + ' height');
      assert(btn.x >= 0 && btn.x+btn.width <= width && btn.y >= 0 && btn.y+btn.height <= height);
      // Browsers can redirect a near miss on touch to a nearby button.
      // Check the exact edge separately, then tap clear background below.
      assert(await button(command).evaluate(el => {
        const {left, top, height} = el.getBoundingClientRect();
        const hit = dx => document.elementFromPoint(left + dx, top + height/2)?.closest('button');
        return !hit(-1) && hit(1) === el;
      }), command + ' left edge');
    }
    const {x,y,width:w,height:h} = await button('choose').boundingBox();
    await act(x - (touch ? 24 : 5), y+h/2);
    assert(await button('choose').isVisible(), 'Background input should do nothing at ' + width + 'x' + height);
    if (!touch) {
      await host.mouse.move(x+w/2,y+h/2);
      await host.mouse.down();
      assert(await button('choose').locator('[data-state=pressed]').isVisible());
      await host.mouse.move(x-10, y-10);
      await host.mouse.up();
    }
    await press(button('stats')); // A transparent target drawn into the background
    await f.locator('#dialog .stats').waitFor();
    await press(f.locator('#dialog [data-cmd=close]'));
    await act(x+w-3,y+h-3);
    await f.locator('.moon-room [data-cmd=sit]').waitFor();
    assert.equal(await f.locator('#foyer input[name=players]').count(), 0, 'Third-party setups remain four-player');
    await press(f.locator('[data-pick="0"]'));
    assert.equal(await f.locator('.guest-list [data-candidate]').count(), 4);
    assert.equal(await f.locator('.guest-book :is([data-voice-line],[data-guest-pose],img,[data-quote])').count(), 0);
    await press(f.locator('[data-confirm-pick]'));
    await press(button('title'));
    await ready();
  }
  assert(!requests.some(path => path.includes('fox-host') || path.includes('art/tsukikage/')));
  // Keep all commands when the painting would make the hit areas too small.
  await host.setViewportSize({width:340,height:235});
  await f.locator('.art-ready.art-small').waitFor();
  assert((await button('choose').boundingBox()).height >= 32);
  await button('choose').focus();
  await host.keyboard.press('Enter');
  await f.locator('.moon-room').waitFor();
  await host.setViewportSize({width:502,height:375});
  await host.keyboard.press('Escape');
  await ready();
  assert(await button('choose').evaluate(el => document.activeElement === el));

  // A single broken label must leave the menu usable. The dialog and
  // dismissal actions should still be the standard ones.
  await host.route('**/artwork/start.svg', route => route.abort());
  await host.evaluate(save => localStorage.setItem('base-mahjong.artwork.v1.checkpoint', JSON.stringify(save)), {
    ...presentationCheckpoint(true), gameId:'artwork', lineup:['a','b','c','d'],
  });
  await host.reload();
  f = await frame();
  await f.waitForFunction(() => {
    const img = document.querySelector('.art-stage [data-state=normal]');
    return img && img.complete && !img.naturalWidth;
  });
  assert.equal(await f.locator('.art-ready').count(),0);
  assert.equal(await button('choose').innerText(), 'フリー対局');
  assert(await button('resume').isEnabled());
  await press(button('settings'));
  await press(f.locator('#dialog [data-cmd=close]'));
  await press(button('resume'));
  await f.locator('.hand-tile:enabled').first().waitFor();
  assert.deepEqual(errors, []);
  await host.close();
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,firefox,webkit})[name].launch();
    try {
      await check(browser, url, name === 'webkit');
      console.log(name + ': title hit areas, input, rotation, optional media and image fallback passed');
    } finally {
      await browser.close();
    }
  }
});

// The optional frame and page model use ordinary game actions. Check the
// painted area, the extra input margin, keyboard return and the live menu.
const {readGames} = await import('../scripts/game-files.mjs');
const registry = readGames(true);
const screens = registry.games.artwork.screens;
delete screens.title.portrait;
const root = screens.title.landscape;
const pick = root.controls[0];
root.tools = [15,15,50,50];
root.pages = [{id:'lobby',background:root.background,tools:[975,40,40,50],
  layers:[{image:pick.images.normal,rect:[-120,130,320,94],bleed:true}],controls:[pick,
  {command:'page',target:'home',label:'戻る',rect:[80,420,180,70]}]}];
root.controls = [{command:'page',target:'lobby',label:'入室',rect:[650,128,360,128],
  paint:pick.rect,images:pick.images,enter:{ms:195,from:[80,0]}}];
screens.menu = {canvas:[1080,560],rect:[550,10,500,540],columns:3};
await withGames(async url=>{
  for (const engine of (process.env.BROWSERS||'chromium,webkit').split(',')) {
    const b = await ({chromium,webkit,firefox})[engine].launch();
    try {
      const page = await b.newPage({viewport:{width:1080,height:560},reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(9000);
      await page.goto(url+'?game=artwork');
      const home=page.locator('.art-ready [data-view=home]');
      await home.waitFor();
      const target=home.locator('[data-page=lobby]');
      const hit=await target.boundingBox();
      assert(Math.abs(hit.x-650)<.1 && Math.abs(hit.y-128)<.1 && Math.abs(hit.width-360)<.1 && Math.abs(hit.height-128)<.1);
      const normal=await target.locator('[data-state=normal]').boundingBox();
      assert(Math.abs(normal.x-670)<.1 && Math.abs(normal.y-146)<.1);
      assert(await target.evaluate(el=>el.getAnimations().length===0));
      await page.mouse.click(658,135);
      const lobby=page.locator('.art-ready [data-view=lobby]');
      await lobby.waitFor();
      const menu = lobby.locator('[data-fold]');
      const box = await menu.boundingBox();
      assert(Math.abs(box.x-975)<.1 && Math.abs(box.y-40)<.1);
      // Only the lobby's smaller menu button drops below 32 CSS pixels.
      await page.setViewportSize({width:810,height:420});
      await page.locator('.art-small [data-view=lobby]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('.art-ready:not(.art-small) [data-view=home]').waitFor();
      await page.setViewportSize({width:1080,height:560});
      await target.press('Enter');
      await lobby.locator('[data-fold]').click();
      await page.locator('.art-drawer [data-cmd=settings]').click();
      await page.locator('#dialog [data-cmd=close]').click();
      await page.keyboard.press('Escape');
      await lobby.locator('[data-fold][aria-expanded=false]').waitFor();
      await page.keyboard.press('Escape');
      await home.waitFor();
      await target.press('Enter');
      await lobby.locator('[data-cmd=choose]').click();
      await page.locator('[data-cmd=sit]').click();
      await page.locator('#game-rail [data-cmd=table-menu]').click();
      const rect = await page.locator('#dialog:has(.salon-menu)').boundingBox();
      assert(Math.abs(rect.x-550)<1 && Math.abs(rect.width-500)<1 && rect.height===540,JSON.stringify(rect));
      const exit=page.locator('.table-exit');
      const before=await exit.boundingBox();
      const blocked = await page.locator('.menu-scroll').evaluate(list => {
        const missed = [];
        for (const control of list.querySelectorAll('button:enabled')) {
          if (!control.getClientRects().length) continue;
          control.scrollIntoView({block:'center',behavior:'instant'});
          const {x,y,width,height}=control.getBoundingClientRect();
          if (!control.contains(document.elementFromPoint(x+width/2,y+height/2)))
            missed.push(control.textContent.trim());
        }
        list.scrollTop=list.scrollHeight;
        return missed;
      });
      assert.deepEqual(blocked,[]);
      assert.deepEqual(await exit.boundingBox(),before);
      await exit.click();
      await home.waitFor();
      await home.locator('[data-fold]').click();
      assert(await page.locator('.art-drawer [data-cmd=resume]').isVisible());
      assert.deepEqual(errors,[]);
      console.log(engine+': title sections, paint offsets, common tools, table menu and return passed');
    } finally {await b.close();}
  }
},()=>registry);

// The full-screen drawer already clips its canvas. Also exercise an ordinary
// title with exposed margins and a menu button on just the second page.
delete root.tools;
root.layers = root.pages[0].layers;
await withGames(async url=>{
  for (const engine of (process.env.BROWSERS||'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit,firefox})[engine].launch();
    try {
      const page = await browser.newPage({viewport:{width:1600,height:720},reducedMotion:'reduce'});
      page.setDefaultTimeout(9000);
      await page.goto(url+'?game=artwork');
      const home = page.locator('.art-ready:not(.art-small) [data-view=home]');
      await home.waitFor();
      const layer = home.locator('.art-layer');
      const {x} = await home.boundingBox();
      const box = await layer.boundingBox();
      assert(box.x < x-40 && box.x > 0);
      const sample = dx => page.screenshot({clip:{
        x:Math.round(x)+dx,y:Math.round(box.y+box.height/2)-10,width:24,height:20,
      }});
      const outside = await sample(-32), inside = await sample(8);
      await layer.evaluate(el=>el.style.visibility='hidden');
      assert.deepEqual(await sample(-32),outside);
      assert.notDeepEqual(await sample(8),inside);
      await layer.evaluate(el=>el.style.removeProperty('visibility'));
      const settings = page.locator('.moon-bar [data-cmd=settings]');
      assert(await settings.isVisible());
      await home.locator('[data-page=lobby]').click();
      await page.locator('.art-ready [data-view=lobby]').waitFor();
      assert(!await settings.isVisible());
      await page.locator('.art-canvas [data-fold]').click();
      await settings.waitFor();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await home.waitFor();
      assert(await settings.isVisible());
      console.log(engine+': artwork clipping and page-only menu passed');
    } finally {await browser.close();}
  }
},()=>registry);
