// Switch the level on a live decision. The test server serves author modules
// as separate requests, so removing already painted layers cannot pass.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';

function inspect({game,level,split}) {
  const failures = [];
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const style = el => getComputedStyle(el);
  const rect = el => el.getBoundingClientRect();
  function visible(el) {
    const b = rect(el);
    return style(el).visibility === 'visible' && b.width>0 && b.height>0 &&
      b.left>=-1 && b.top>=-1 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1;
  }
  function hit(el) {
    const b = rect(el);
    if (!visible(el) || !el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)))
      failures.push('hidden or covered '+el.className+' '+el.textContent.trim());
  }
  function separate(a,b) {
    const p = rect(a), q = rect(b);
    if (p.right>q.left && q.right>p.left && p.bottom>q.top && q.bottom>p.top)
      failures.push('overlap '+a.className+' / '+b.className);
  }
  const slate = game==='slate';
  const table = $('#table');
  if (table.dataset.skin!==(slate?'glass':'bevel')) failures.push('frame');
  if (level===1 && $('[data-extension]')) failures.push('unexpected extension');
  for (const [selector,part] of [
    ['.compass-ring','hub'], ...slate ? [['#table','texture']] : [['#rack','rack'],['.nameplate.seat-2','seat']],
  ]) {
    const src = table.style.getPropertyValue('--table-skin-image-'+part);
    if (!src.includes('/games/'+game+'/') || !style($(selector)).backgroundImage.includes(src))
      failures.push('missing image '+part);
  }
  const scores = all('.center-seat');
  if (scores.length!==4) failures.push('scores');
  for (const button of scores) {
    hit(button);
    const score = button.querySelector('.table-score');
    if (!visible(score) || parseFloat(style(score).fontSize)<11 || !/\d,\d{3}/.test(score.textContent))
      failures.push('unreadable score');
  }
  for (const button of all('#game-rail button')) if (rect(button).width>0 && style(button).visibility==='visible') hit(button);
  const choices = all('.call-actions button');
  if (choices.map(el=>el.textContent).join(' ')!=='ポン 見送り') failures.push('decision labels');
  for (const button of choices) {
    hit(button);
    const image = button.querySelector('img.ready');
    if (!image || !image.naturalWidth || !visible(image) || style(button.querySelector('span')).opacity!=='0' ||
        rect(image).width<68 || rect(image).height<36)
      failures.push('decision image '+button.textContent);
  }
  separate(...choices);
  const rail = $('#game-rail');
  if (slate) {
    const next = $('.tiles-wall [data-next]');
    if (!next || getComputedStyle(next,'::after').content!=='none') failures.push('next marker');
    if (rect(rail).top<rect($('#felt')).bottom) failures.push('bottom controls');
    if (!visible($('.table-summary'))) failures.push('round information');
    for (const b of choices) separate(b,$('.tiles-wall [data-indicator] .wall-cap'));
  } else {
    const left = $('.rail-prefs'), right = $('.rail-tools'), card = $('.nameplate.seat-2'), dora = $('.dora');
    const hud = $('.voltage-hud');
    hit(card);
    if (split!==(style(rail).pointerEvents==='none' && rect($('#felt')).top<1)) failures.push('corner toolbar mode');
    if (split && (rect(left).right>=innerWidth/3 || rect(right).left<=innerWidth*2/3)) failures.push('outside lanes');
    if (!split && rect($('#felt')).top<rect(rail).bottom) failures.push('missing toolbar reserve');
    if (level===2 && (!hud || !visible(hud))) failures.push('commentary');
    const controls = [left,right,card,dora,...(hud?[hud]:[])];
    for (const [i,el] of controls.entries()) {
      if (!visible(el)) failures.push('hidden '+el.className);
      for (const other of controls.slice(i+1)) separate(el,other);
      for (const body of all('.opponent-hand.seat-2 .tile-solid')) separate(el,body);
    }
  }
  return failures;
}

async function trial(browser,url,game) {
  const slate = game==='slate';
  const viewport = slate ? {width:1024,height:768} : {width:1144,height:582};
  const page = await browser.newPage({viewport});
  page.setDefaultTimeout(18000);
  const errors = [], modules = new Set();
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{
    const {pathname} = new URL(request.url());
    if (/^\/tests\/games\/.*\.(js|mjs|css)$/.test(pathname)) modules.add(pathname);
  });
  try {
    await page.goto(url+'tests/level2.html?scene=pon&manual=1&level=1&game='+game);
    for (const level of [1,2]) {
      if (level===2) await page.selectOption('#level','2',{force:true});
      const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
      assert.equal(await page.inputValue('#level'),String(level));
      await f.locator('.call-actions img.ready').nth(1).waitFor();
      if (level===2) await f.locator(slate?'[data-extension=slate-scores] button':'.voltage-hud').waitFor();
      // Break each constraint in isolation, then restore the original size.
      const sizes = slate ? [[1024,768,false]] : [
        [1144,582,true], [959,560,false], [1144,539,false], [960,582,false], [960,576,true], [1144,582,true],
      ];
      for (const [width,height,split] of sizes) {
        await page.setViewportSize({width,height});
        await f.waitForFunction(([w,h])=>innerWidth===w && innerHeight===h,[width,height]);
        await f.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const errors = await f.evaluate(inspect,{game,level,split});
        assert.deepEqual(errors,[],game+' L'+level+' '+width+'×'+height+' '+errors.join(', '));
      }
      await f.getByRole('button',{name:'ポン',exact:true}).click();
      await f.locator('#rack .hand-tile[data-action]').first().waitFor();
      if (level===1) assert.deepEqual([...modules],[]);
      else assert(modules.has('/tests/games/'+game+'/'+(slate?'scores.js':'stage.js')));
    }
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),game,'static skin, action artwork, controls and author module isolation passed');
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try { for (const game of ['slate','voltage']) await trial(browser,url,game); }
    finally { await browser.close(); }
  }
});
