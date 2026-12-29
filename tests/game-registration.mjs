// Use the production worker and URL rewriting, with trial games built only
// into a temporary directory. The main game selector never lists these.
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { build, preview } from 'vite';
import { touchViewport } from './touch-viewport.mjs';

import { finishHand, humanDealer } from './framework-server.mjs';

async function check(browser,url,id,phone=false) {
  const page = await browser.newPage({ viewport:phone?{width:375,height:515}:{width:1200,height:740},
    hasTouch:phone, isMobile:phone, reducedMotion:'reduce' });
  page.setDefaultTimeout(16000);
  const errors = [], requests = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',res=>{ if (res.status()>=400) errors.push(res.url()); });
  page.on('request',req=>requests.push(new URL(req.url()).pathname));
  const key = 'base-mahjong.'+id+'.v1.';
  if (id === 'plain-table') await humanDealer(page);
  await page.addInitScript(key=>{
    if(window===top) localStorage.setItem(key+'prefs',JSON.stringify({
      speed:2,voice:true,muted:!key.includes('.plain-table.'),confirm:false,noCalls:true,autoWin:!key.includes('.plain-table.'),
    }));
  },key);
  async function open(query,expected) {
    await page.goto(url+query);
    const f = phone ? await touchViewport(page) : page.mainFrame();
    await f.locator(`body[data-game="${expected}"] #foyer button`).first().waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('base-mahjong.game')),expected);
    return f;
  }
  try {
    let f = await open('?game='+id,id);
    const click = selector => f.locator(selector).first().click();
    const alias = 'かもめ𠮷';
    await click('#foyer [data-cmd=settings]');
    await click('#dialog [data-edit-player-name]');
    await f.locator('.name-editor input').fill(alias);
    await click('.name-editor [type=submit]');
    await f.locator('dialog.name-editor').waitFor({state:'detached'});
    await click('#dialog [data-cmd=close]');
    await click('#foyer [data-cmd=choose]');
    assert.equal(await f.locator('[data-pick="0"] .player-alias').textContent(),alias);
    await click('input[value=single]');
    await click('[data-shuffle]');
    if (id === 'plain-table') {
      await click('[data-pick="1"]');
      await click('[data-candidate=a]');
      await click('[data-confirm-pick]');
    }
    await click('[data-cmd=sit]');
    await f.locator('.opponent-hand').first().waitFor();
    await page.waitForFunction(([k,name])=>JSON.parse(localStorage.getItem(k))?.names[0]===name,
      [key+'checkpoint',alias]);
    if (id === 'plain-table') {
      await f.locator('.hand-tile:enabled[data-action]').first().waitFor();
      const saved = await page.evaluate(key=>JSON.parse(localStorage.getItem(key+'checkpoint')),key);
      assert.equal(saved.gameId,id);
      assert.equal(saved.firstDealer,0);
      assert.deepEqual(saved.lineup.slice(0,2),['a','a']);
      assert.equal(new Set(saved.lineup.slice(1)).size,3);
      assert(saved.lineup.every(id=>['a','b','c','d'].includes(id)));
      const tiles = () => f.locator('.hand-tile [data-face]').evaluateAll(nodes=>nodes.map(n=>n.dataset.face));
      const before = await tiles();
      assert(before.length >= 13);
      f = await open('',id);
      await click('[data-cmd=resume]');
      await f.locator('.hand-tile:enabled[data-action]').first().waitFor();
      assert.deepEqual(await tiles(),before);
    }
    await finishHand(f);
    assert.equal(await f.locator('dialog .standing').count(),4);
    if (id==='journey') {
      await click('.score-final [data-cmd=mode]');
      await f.locator('[data-journey=play]').waitFor();
      await click('[data-mode-back]');
      await f.locator('.score-final [data-cmd=mode]').waitFor();
      assert.equal(await f.evaluate(()=>document.activeElement.dataset.modeId),'story');
      assert.equal(await f.locator('dialog .standing').count(),4);
    }
    await click('dialog [data-cmd=title]');
    async function stats(count) {
      await click('#foyer [data-cmd=stats]');
      await f.locator('.stat-body p').filter({hasText:new RegExp('全'+count+'戦')}).first().waitFor();
    }
    await stats(1);
    if (id === 'plain-table') {
      assert.deepEqual(requests.filter(path=>/\/(?:games\/(?:base|tsukikage)|art\/(?:tsukikage|base|duel-|player-|moon-|fox-)|audio\/)/.test(path)),[]);
      await f.locator('.stats .stat-help summary').last().click();
      const download = page.waitForEvent('download');
      await click('[data-export]');
      const backup = JSON.parse(await readFile(await (await download).path(),'utf8'));
      assert.equal(backup.game,id);
      assert.equal(backup.matches[0].names[0],alias);
      assert.deepEqual(backup.matches.map(m=>m.gameId),[id]);
      const load = async (value, message) => {
        await f.locator('input[type=file]').setInputFiles({name:'stats.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
        await f.locator('.stats [role=status]').filter({hasText:message}).waitFor();
      };
      await load(backup,/^0戦を追加/);
      // Sumire deliberately has the exact same four person IDs.
      f=await open('?game=sumire','sumire');
      await stats(0);
      await f.locator('.stats .stat-help summary').last().click();
      await load(backup,/読み込めません/);
      await load({...backup,game:'sumire'},/読み込めません/);
      f=await open('','sumire');
      await stats(0);
      f=await open('?game='+id,id);
      await stats(1);
      await f.locator('[data-cmd=last-result]').waitFor();
      const finalKey=key+'final';
      const final=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),finalKey);
      for (const record of [
        {...final.record,id:'misplaced',gameId:'sumire'},
        {...final.record,id:'retired',lineup:['a','b','c','removed']},
      ]) {
        const stale=JSON.stringify({...final,record});
        await page.evaluate(([key,text])=>localStorage.setItem(key,text),[finalKey,stale]);
        f=await open('',id);
        await stats(1);
        assert.equal(await f.locator('[data-cmd=last-result]').count(),0);
        assert.equal(await page.evaluate(key=>localStorage.getItem(key),finalKey),stale);
      }
      await open('?game=made-up','base');
    }
    assert.deepEqual(errors,[]);
    console.log(id,phone?'touch':'desktop','new game, worker, standings and statistics passed');
  } finally {await page.close();}
}

// Game-local textures need the deployed base path even inside the fixed
// viewport. Exercise the production asset manifest, not the lab URL.
async function checkMaterials(browser, url) {
  const page = await browser.newPage({viewport:{width:1024,height:768},reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const files = new Set();
  page.on('response', res => {
    const root = url + 'games/slate/tiles/';
    if (res.ok() && res.url().startsWith(root)) files.add(res.url().slice(root.length));
  });
  try {
    await page.addInitScript(() => {
      localStorage.setItem('base-mahjong.slate.v1.prefs', JSON.stringify({theme:'shell',muted:true}));
    });
    await page.goto(url+'?game=slate');
    const f = await touchViewport(page);
    await f.locator('body[data-tile-face][data-tile-back] #tile-atlas #p1 image[href^="blob:"]').waitFor({state:'attached'});
    await f.locator('body[data-ui-ready][data-font-message] .title-wordmark [data-ui-art=label]').waitFor();
    assert(await f.locator('#foyer bm-word[data-ui-art=sprite]').count() > 0);
    const settings = f.locator('#foyer button[data-cmd=settings]');
    assert.equal(await settings.evaluate(b => getComputedStyle(b).backgroundImage),
      'url("' + url + 'games/slate/icons/settings-button.svg")');
    assert.deepEqual([...files].sort(), ['p0.svg','p1.svg','pearl.svg','tide.svg']);
    await f.locator('#foyer [data-cmd=quick]').first().click();
    await f.locator('.physical-river').waitFor();
    console.log(browser.browserType().name(), 'production tile material paths passed');
  } finally { await page.close(); }
}

// The mode and titleStatus must share the registry URL, even for a picture
// small enough that a second Vite import would normally inline a data URL.
async function checkArt(browser,url) {
  const page = await browser.newPage();
  try {
    await page.goto(url+'?game=port');
    await page.locator('[data-mode-id=trip]').click();
    const img = page.locator('.port-trip img');
    assert.equal(await img.evaluate(async img=>{ await img.decode(); return img.src; }),url+'games/port/beacon.svg');
  } finally { await page.close(); }
}

const outDir = await mkdtemp(join(tmpdir(),'mahjong-registration-'));
let server;
try {
  const config = { mode:'framework', build:{outDir}, logLevel:'error' };
  await build(config);
  const beacon = await readFile('tests/games/port/beacon.svg');
  assert.deepEqual(await readFile(join(outDir,'games/port/beacon.svg')),beacon);
  for (const file of await readdir(join(outDir,'assets'))) {
    if (file.endsWith('.svg')) assert(!(await readFile(join(outDir,'assets',file))).equals(beacon),file);
  }
  server = await preview({...config,base:'/base-mahjong/',preview:{host:'127.0.0.1',port:0}});
  const url = server.resolvedUrls.local[0];
  for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser=await ({chromium,webkit})[engine].launch();
    try {
      await checkMaterials(browser,url);
      await checkArt(browser,url);
      await check(browser,url,'plain-table',engine==='webkit');
      if (engine==='chromium') {
        const queue=['journey','senpu','hanakari','yako','kyokuten','sumire'];
        async function player(){ while(queue.length) await check(browser,url,queue.shift()); }
        await Promise.all([player(),player()]);
      }
    } finally { await browser.close(); }
  }
} finally {
  await server?.close();
  await rm(outDir,{recursive:true,force:true});
}
