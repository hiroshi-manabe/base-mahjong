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
