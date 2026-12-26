// Build first. Exercise a real saved deal in both games on the same origin.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { preview } from 'vite';
import { games } from '../src/games/catalog.js';
import { humanDealer } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';

async function check(engine, url) {
  const browser = await engine.launch();
  const touch = engine === webkit;
  try {
    const page = await browser.newPage({viewport:touch ? {width:375,height:502} : {width:1200,height:710},
      hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(14000);
    await humanDealer(page);
    await page.addInitScript(prefixes=>{
      for (const prefix of prefixes) if (!localStorage.getItem(prefix+'prefs')) localStorage.setItem(prefix+'prefs',JSON.stringify({
        speed:2, muted:true, music:false, noCalls:true, concise:true,
      }));
    },[games.base.prefix,games.tsukikage.prefix]);
    let frame;
    const click = selector=>frame.locator(selector).first().click();
    const read = (game,field)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),games[game].prefix+field);
    const open = async game=>{
      await page.goto(url+'?game='+game);
      frame = touch ? await touchViewport(page) : page.mainFrame();
      await frame.locator('#foyer [data-cmd=settings]').waitFor();
    };
    const input = ()=>frame.locator('#player-name');
    const board = ()=>frame.locator('.name-editor');
    const gridName = ()=>frame.locator('.name-cells').evaluate(el=>el.textContent.trim());
    const tap = selector => touch ? frame.locator(selector).tap() : click(selector);
    const fit = async ()=>{
      const box = await board().evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
      assert(box.every(diff=>diff<=1),'keyboard exceeds dialog by '+box.join('×'));
    };
    const edit = async ()=>{
      await click('#dialog [data-edit-player-name]');
      await frame.locator('[data-name-key="あ"]').waitFor();
      assert.equal(await board().locator('input').count(),0);
      assert.equal(await board().locator('.portrait').count(),1);
      await fit();
    };
    const toggle = async ()=>{
      await tap('[data-name-toggle]');
      await input().waitFor();
      assert(await input().evaluate(el=>el===document.activeElement && el.closest('dialog').scrollWidth<=el.closest('dialog').clientWidth+1));
    };
    const people = [['base','07','<b>猫</b>'], ['tsukikage','ayano','雀士かもめ🀄️👩🏽‍💻猫']];
    for (const [game,id,name] of people) {
      const person = games[game].players.find(p=>p.id===id);
      const option = '[data-candidate="'+id+'"]';
      await open(game);
      await click('#foyer [data-cmd=settings]');
      assert.equal(await frame.locator('.name-setting bdi').textContent(),'あなた');
      await edit();
      assert.equal(await gridName(),'');
      if (touch && game==='base') {
        for (const [width,height] of [[502,375],[667,285],[375,502]]) {
          await page.setViewportSize({width,height});
          await frame.waitForFunction(w=>window.innerWidth===w,width);
          await fit();
        }
      }
      const chooseKey = char=>tap('[data-name-key="'+char+'"]');
      const script = id=>tap('[data-name-page='+id+']');
      if (!touch) {
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
      } else await chooseKey('か');
      await tap('[data-name-modifier=voice]');
      await script('kata');
      await chooseKey('ヒ');
      await tap('[data-name-modifier=semi]');
      await chooseKey('ユ');
      await tap('[data-name-modifier=small]');
      await script('upper');
      await chooseKey('Q');
      await script('lower');
      await chooseKey('a');
      await script('symbols');
      await chooseKey('7');
      await script('kanji');
      const kanji = game==='base' ? '麻' : '旅';
      await chooseKey(kanji);
      await chooseKey('雀');
      assert.equal(await gridName(),'がピュQa7'+kanji+'雀');
      assert.equal(await frame.locator('.name-keys').getAttribute('aria-disabled'),'true');
      if (touch) await tap('[data-name-erase]');
      else await page.keyboard.press('Backspace');
      await toggle();
      assert.equal(await input().inputValue(),'がピュQa7'+kanji);
      await input().fill('星👩🏽‍💻');
      await tap('[data-name-toggle]');
      assert.equal(await gridName(),'星👩🏽‍💻');
      await tap('[data-name-erase]');
      assert.equal(await gridName(),'星');
      await tap('[data-name-clear]');
      await toggle();
      assert.equal(await input().inputValue(),'');
      await input().evaluate(el=>{
        el.dispatchEvent(new CompositionEvent('compositionstart'));
        el.value = 'いちにちいちぜんです';
        el.dispatchEvent(new InputEvent('input',{isComposing:true}));
        el.form.requestSubmit();
      });
      assert.equal(await frame.locator('#name-warning').textContent(),'');
      await input().evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend')));
      assert(await frame.locator('.name-editor [type=submit]').isDisabled());
      assert.match(await frame.locator('#name-warning').textContent(),/8文字/);
      await input().fill('仮の名前');
      await input().press('Escape');
      await input().waitFor({state:'detached'});
      assert.equal(await frame.locator('.name-setting bdi').textContent(),'あなた');
      await click('#dialog [data-cmd=close]');
      await click('#foyer [data-cmd=choose]');
      await click('[data-pick="1"]');
      assert.equal(await frame.locator('[data-edit-player-name]').count(),0);
      await click(option);
      assert((await frame.locator('#dialog').innerText()).includes(person.style));
      assert.equal(await frame.locator('.base-profile dd').count(),5);
      await click('[data-confirm-pick]');
      await click('[data-pick="0"]');
      await click(option);
      const picker = frame.locator('#dialog [data-avatar]');
      assert.equal(await picker.locator('[data-opponent],dl,[data-quote] option:not([data-kind=formal])').count(),0);
      assert(!(await picker.innerText()).includes(person.style));
      assert(!(await picker.locator(option).getAttribute('aria-label')).includes(person.style));
      assert.doesNotMatch(await picker.locator('[data-confirm-pick]').innerText(),/入れ替え/);
      await click('[data-guest-pose=win]');
      assert.equal(await picker.locator('dl,[data-opponent],[data-quote] option:not([data-kind=formal])').count(),0);
      await edit();
      await toggle();
      await input().fill('　'+name+'　');
      assert.equal(await frame.locator('.name-editor output').textContent(),'8 / 8');
      await input().press('Enter');
      await click('[data-confirm-pick]');
      assert.equal(await frame.locator('[data-pick="0"] .player-alias').textContent(),name);
      assert(!(await frame.locator('[data-pick="0"]').innerText()).includes(person.style));
      assert.equal((await read(game,'prefs')).playerName,name);
      await click('[data-cmd=sit]');
      await frame.locator('.hand-tile[data-action]:enabled,.call-btn[data-action]:enabled').first().waitFor();
      const saved = await read(game,'checkpoint');
      assert.equal(saved.names[0],name);
      assert.deepEqual(saved.lineup.slice(0,2),[id,id]);
      assert.equal(new Set(saved.lineup.slice(1)).size,3);
      assert.equal(saved.names[1],person.name);
      assert.equal(await frame.locator('.center-seat.seat-0 .seat-label').textContent(),name);
      await click('[data-cmd=table-menu]');
      await click('.table-exit');
      await frame.locator('#foyer [data-cmd=resume]').waitFor();
    }
    for (const [game,id,name] of people) {
      await open(game);
      await click('#foyer [data-cmd=settings]');
      assert.equal(await frame.locator('.name-setting bdi').textContent(),name);
      await edit();
      assert.equal(await gridName(),name);
      await click('[data-name-clear]');
      await click('[data-name-cancel]');
      assert.equal((await read(game,'prefs')).playerName,name);
      await edit();
      assert.equal(await gridName(),name);
      await click('[data-name-clear]');
      await tap('[data-name-key=そ]');
      await tap('[data-name-key=ら]');
      await click('.name-editor [type=submit]');
      assert.equal((await read(game,'prefs')).playerName,'そら');
      await edit();
      await toggle();
      assert.equal(await input().inputValue(),'そら');
      await click('[data-name-clear]');
      await click('.name-editor [type=submit]');
      assert.equal((await read(game,'prefs')).playerName,'');
      assert.equal(await frame.locator('.name-setting bdi').textContent(),'あなた');
      await click('#dialog [data-cmd=close]');
      await click('#foyer [data-cmd=resume]');
      await frame.locator('.hand-tile[data-action]:enabled,.call-btn[data-action]:enabled').first().waitFor();
      assert.equal(await frame.locator('.center-seat.seat-0 .seat-label').textContent(),name);
      assert.deepEqual((await read(game,'checkpoint')).lineup.slice(0,2),[id,id]);
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name()+': player name editor, saved seats and independent profiles passed');
  } finally { await browser.close(); }
}

const server = process.env.SMOKE_URL ? null : await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}});
try {
  for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(','))
    await check({chromium,firefox,webkit}[engine],process.env.SMOKE_URL || server.resolvedUrls.local[0]);
} finally { await server?.close(); }
