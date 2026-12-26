// A two-opponent roster and a custom policy usable only on three-player tables.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { withGames, finishHand, humanDealer } from './framework-server.mjs';
import { readGames } from '../scripts/game-files.mjs';

const prefix = 'base-mahjong.triad.v1.';
async function check(browser, url) {
  const page = await browser.newPage({ reducedMotion:'reduce',viewport:{width:1024,height:710} });
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  const $ = s=>page.locator(s);
  const click = s=>$(s).first().click();
  const command = name=>click('[data-cmd="'+name+'"]:visible');
  const close = ()=>command('close');
  const read = key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),prefix+key);
  const ready = ()=>$('.hand-tile[data-action]:enabled').first().waitFor();
  try {
    await humanDealer(page);
    await page.addInitScript(key=>{
      if (window !== top) return;
      localStorage.setItem(key+'prefs',JSON.stringify({ speed:2, muted:true, concise:true, noCalls:true, autoWin:true }));
      localStorage.setItem(key+'players','4');
    },prefix);
    await page.goto(url+'?game=triad');
    await command('help');
    assert.match(await $('.guide-help').innerText(),/北抜きへのロン/);
    assert.doesNotMatch(await $('.guide-help').innerText(),/共通|「三人打ち」を選び/);
    assert.equal(await $('[data-guide-format]').count(),0);
    await close();
    await command('yaku');
    await click('[data-group=two]');
    assert.doesNotMatch(await $('.guide-yaku').innerText(),/三色同順/);
    await click('[data-group=bonus]');
    assert.match(await $('.guide-yaku').innerText(),/抜きドラ/);
    await close();
    await click('[data-guest-book]');
    assert.equal(await $('[data-book-format]').count(),0);
    const gauges = $('[data-extension=gauge] meter');
    await gauges.first().waitFor();
    assert.deepEqual(await gauges.evaluateAll(nodes=>nodes.map(n=>n.value)),[5,1]);
    await click('[data-candidate=west]');
    await gauges.first().waitFor();
    assert.deepEqual(await gauges.evaluateAll(nodes=>nodes.map(n=>n.value)),[1,5]);
    await click('[data-opponent=west]');
    await $('[data-sanma-note]').waitFor();
    assert.equal(await $('[data-filter=players]').count(),0);
    assert(await $('[data-filter=strength]').isVisible());
    await close();
    await command('choose');
    assert.equal(await $('[name=players]').count(),0);
    assert.equal(await $('[data-pick]').count(),3);
    await click('[data-shuffle]');
    assert.match(await $('[data-lineup]').innerText(),/北抜き型/);
    await $('[name=level]').selectOption('strong');
    await click('[name=length][value=south]');
    await command('sit');
    await ready();
    const checkpoint = await read('checkpoint');
    assert.deepEqual(checkpoint.rules,{length:'south',sanma:true,level:'strong'});
    assert.equal(checkpoint.lineup.length,3);
    assert(checkpoint.cpu.every(c=>c.engine==='north' && c.strength==='strong'));
    await command('rules');
    const labels = await $('.rule-table').innerText();
    assert.match(labels,/下家のCPU/);
    assert.match(labels,/上家のCPU/);
    assert.doesNotMatch(labels,/対面のCPU/);
    assert.equal(labels.match(/作品専用・強い/g)?.length,2);
    await close();
    await page.reload();
    await command('quick');
    await click('[data-cmd=replace]');
    await ready();
    assert.deepEqual((await read('checkpoint')).rules,{sanma:true,level:'strong',length:'single'});
    assert.equal(await read('sanmaLength'),'south');
    await page.reload();
    await click('[data-mode-id=trial]');
    await click('[data-challenge-id=first]');
    assert.match(await $('.challenge-subtitle').innerText(),/三人打ち/);
    await click('[data-challenge-play]');
    await $('#felt[data-sanma] .center-seat').first().waitFor();
    const mode = await read('mode.trial');
    assert.equal(mode.active.lineup.length,3);
    assert.equal(mode.active.checkpoint.modeId,'trial');
    await page.reload();
    await $('#felt[data-sanma] .center-seat').first().waitFor();
    assert.equal((await read('mode.trial')).active.attemptId,mode.active.attemptId);
    await finishHand(page.mainFrame());
    await click('.score-primary[data-cmd=title]');
    await $('[data-challenge-result]').waitFor();
    const saved = await read('mode.trial');
    assert.equal(saved.recent.rules.sanma,true);
    assert.equal(saved.recent.standings.length,3);
    assert.equal(saved.recent.modeId,'trial');
    assert.equal(saved.active,null);
    await click('[data-mode-stats]');
    await $('[data-sanma-note]').waitFor();
    assert.match(await $('.stat-body').innerText(),/1戦/);
    assert.equal(await $('[data-filter=players]').count(),0);
    assert.deepEqual(errors,[]);
  } catch (error) {
    console.error(errors, (await page.locator('body').innerText()).slice(-600));
    throw error;
  } finally { await page.close(); }
}
await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try { await check(browser,url); console.log(name+' sanma-only game, custom profiles, match and challenge replay passed'); }
    finally { await browser.close(); }
  }
});

// Reverse the two published games' choices. Check that neither the game
// ID, the seat count nor old free-play settings override the declaration.
await withGames(async url=>{
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    const $ = s=>page.locator(s);
    await humanDealer(page);
    await page.addInitScript(key=>{
      localStorage.setItem(key+'prefs', JSON.stringify({muted:true,concise:true}));
      localStorage.setItem(key+'rules', JSON.stringify({level:'strong'}));
    },prefix);
    await page.goto(url+'?game=triad');
    await $('[data-guest-book]').click();
    assert.match(await $('.book-formats').innerText(),/四人打ちは全員共通/);
    assert.equal(await $('[data-profile-chart]').count(),0);
    await $('[data-book-format=sanma]').click();
    await $('[data-extension=gauge] meter').first().waitFor();
    await $('[data-cmd=close]:visible').click();
    await $('[data-cmd=choose]').click();
    assert.equal(await $('[name=players]:checked').inputValue(),'4');
    assert.equal(await $('[name=level]').count(),0);
    await $('[name=players][value="3"]').click();
    assert.equal(await $('[name=level]').inputValue(),'normal');
    await $('[name=players][value="4"]').click();
    await $('[data-cmd=sit]').click();
    await $('.hand-tile[data-action]:enabled').first().waitFor();
    const saved = await page.evaluate(key=>JSON.parse(localStorage.getItem(key+'checkpoint')),prefix);
    assert.equal(saved.rules.level,'easy');
    assert.equal(await $('.seat-style').count(),0);
    console.log('Reversed format capabilities, fixed strength and neutral seats passed');
  } finally { await browser.close(); }
},()=>{
  const registry = readGames(true);
  const game = registry.games.triad;
  game.formats.yonma = {cpu:{characterStyles:false,strengthSelection:false,strength:'easy'}};
  game.players.push({id:'third',name:'三'});
  for (const player of game.players) player.style = '非表示';
  return registry;
});
