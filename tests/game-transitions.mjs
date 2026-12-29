// Drive game buttons in a real worker. Observe every step in the frame:
// polling from Playwright alone can miss a 1-tile group on a busy machine.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { humanDealer, withGames } from './framework-server.mjs';
import { dealSteps } from '../src/games/transition-options.js';

function observe() {
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const log = window.transitionLog = { routes:[], phases:[], groups:[], wall:[], art:[], errors:[] };
  let phase, last;
  new MutationObserver(changes => {
    for (const change of changes) for (const node of change.addedNodes) {
      if (node.classList?.contains('game-transition'))
        log.routes.push(node.dataset.transition+'.'+node.dataset.part);
      if (node.classList?.contains('transition-bridge'))
        (log.joins ??= []).push(log.routes.at(-1));
      if (node.dataset?.target==='screen.transition') {
        log.art.push(node.dataset.extension);
        if (!node.inert) log.errors.push('interactive art');
      }
    }
    const intro = $('#round-intro');
    const step = intro?.dataset.step;
    if (step !== phase) {
      phase = step;
      if (step) log.phases.push(step);
      if (step==='round' && $('.deal-round')) {
        // A finished fade on the shared intro can leave a perfectly sized
        // banner completely transparent. Check after the first paint.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const title = $('.deal-round strong');
          if (!title || getComputedStyle(intro).opacity < .95 || !title.getBoundingClientRect().height)
            log.errors.push('invisible round title');
          else log.banner = title.textContent;
        }));
      }
    }
    if (!step) return;
    const tiles = all('.tiles-wall i:not([hidden])').length;
    if (step === 'seats' && $('.deal-card')) {
      // The Playwright clock controls timers, but CSS runs on the document timeline.
      if ($('.deal-continue')) for (const animation of intro.getAnimations()) animation.pause();
      log.background = intro.style.getPropertyValue('--scene-image');
      const cards = all('.deal-card');
      log.dealer = +cards.find(n => n.querySelector('b').textContent==='東').dataset.player;
      log.seats = cards.map(n=>+n.dataset.player);
      for (const el of [...cards, $('.opening-skip'), ...all('.deal-continue')]) {
        const rect = el.getBoundingClientRect();
        if (rect.top<0 || rect.left<0 || rect.right>innerWidth+1 || rect.bottom>innerHeight+1)
          log.errors.push('outside viewport '+el.className);
      }
    }
    if (step==='round' && tiles && tiles!==log.wall.at(-1)) log.wall.push(tiles);
    if (step==='deal') {
      const counts = ['#rack .hand', ...[1,2,3].map(id=>'.opponent-hand.seat-'+id+' .concealed')]
        .map(s => all(s+' > :not([data-deal-hidden])').length);
      if (counts.join()===last) return;
      last = counts.join();
      log.groups.push(counts);
      if (tiles && tiles+counts.reduce((a,b)=>a+b,0)!==136) log.errors.push('wall and hands disagree');
      if (window.skipAt && log.groups.length===window.skipAt) $('.opening-skip').click();
    }
    if ($('#rack [data-action]') || $('.river .mj-tile') || !$('#rack').inert) log.errors.push('play during deal');
  }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-step','data-dealt','data-dealing']});
}

async function check(browser,url) {
  const page = await browser.newPage({viewport:{width:1024,height:768}});
  // Observe the end of the deal before a CPU can end the hand or offer a call.
  await humanDealer(page);
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (/unavailable|invalid keyframe/i.test(m.text())) errors.push(m.text());});
  // Attach to the game document itself. Firefox can inject an init script
  // into the iframe's initial about:blank and then replace that document.
  await page.route('**/tests/level2-viewer.frame.js', async route => {
    const response = await route.fetch();
    await route.fulfill({response, body: (await response.text()) + '\n;(' + observe.toString() + ')();'});
  });
  async function visit(game,scene,flags='') {
    await page.goto(url+'tests/level2.html?manual=1&game='+game+'&scene='+scene+flags);
    return (await page.waitForSelector('#game:not([inert])')).contentFrame();
  }
  async function settled(f) {
    await f.waitForSelector('#rack [data-action]');
    assert.equal(await f.locator('[data-deal-hidden],#rack[inert],#table[data-dealt],.transition-bridge,[data-target="screen.transition"]').count(),0);
    const log=await f.evaluate(()=>window.transitionLog);
    assert.deepEqual(log.errors,[]);
    return log;
  }
  try {
    const slate = await visit('slate','title');
    await slate.evaluate(()=>{
      const choose = document.querySelector('[data-cmd=choose]');
      choose.click();
      choose.click();
    });
    // Hold automatic advancement during the real pointer click. WebKit can
    // otherwise lose the button while waiting for a stable layout.
    await slate.waitForSelector('[data-cmd=sit]');
    const epoch = Date.now();
    await page.clock.install({time:new Date(epoch)});
    await page.clock.pauseAt(new Date(epoch+3000));
    await slate.locator('[data-cmd=sit]').click();
    await slate.waitForSelector('[data-step=seats] [data-target="screen.transition"] svg');
    await slate.locator('.deal-continue').click();
    assert.equal(await slate.locator('.deal-continue').count(),0,'Continue must advance the deal immediately');
    await page.clock.resume();
    const full = await settled(slate);
    assert.equal(full.dealer,0);
    assert.match(full.background,/^url\("https?:\/\/[^"]+\/slate\/tide\.svg"\)$/);
    assert.deepEqual(full.phases,['seats','round','deal']);
    assert.deepEqual(full.seats,[0,1,2,3]);
    assert.deepEqual(full.wall,[18,34,52,68,86,102,120,136]);
    assert.deepEqual(full.groups,dealSteps(full.dealer,'turns'));
    assert.deepEqual(full.routes,['title.in','setup.out','setup.in','start.out','start.in']);
    assert.deepEqual(full.joins,['start.out']);
    assert(full.art.includes('slate-transition'));
    const voltage = await visit('voltage','title','&level=1');
    await voltage.evaluate(()=>{window.skipAt=2;});
    await voltage.locator('[data-cmd=choose]:visible').first().click();
    await voltage.locator('[data-cmd=sit]').click();
    const skipped = await settled(voltage);
    assert.deepEqual(skipped.phases,['seats','round','deal']);
    assert.deepEqual(skipped.groups,[[4,4,4,4],[8,8,8,8]]);
    assert.deepEqual(skipped.art,[]);
    assert.match(skipped.banner,/東一局/);
    const quick = await visit('voltage','title');
    const direct = quick.locator('#foyer [data-cmd=quick]');
    await direct.click();
    await quick.waitForSelector('#round-intro[data-step=seats]');
    assert.equal(await quick.locator('.deal-heading small').textContent(),'一局戦');
    await quick.locator('.opening-skip').click();
    const started = await settled(quick);
    assert.deepEqual(started.routes,['title.in','start.out','start.in']);
    const rack = () => quick.locator('#rack .hand-tile').evaluateAll(tiles => tiles.map(t => t.getAttribute('aria-label')));
    const before = await rack();
    await quick.locator('#game-rail [data-cmd=table-menu]').click();
    await quick.locator('#dialog [data-cmd=title]').click();
    await direct.click();
    await quick.waitForSelector('#dialog[open] [data-cmd=replace]');
    await quick.getByRole('button',{name:'タイトルに戻る',exact:true}).click();
    await quick.locator('#foyer [data-cmd=resume]:enabled').click();
    await quick.waitForSelector('#rack [data-action]');
    await quick.waitForSelector('.game-transition',{state:'detached'});
    const restored = await settled(quick);
    assert.deepEqual(restored.phases,['seats']);
    assert.equal(restored.routes.at(-1),'resume.in');
    assert.equal(before.length,14);
    assert.deepEqual(await rack(),before);
    const next = await visit('voltage','win','&next=1');
    await next.locator('.call-btn.win').click();
    await next.locator('[data-score=skip]').click();
    await next.locator('#dialog .score-primary').click();
    await next.waitForSelector('[data-step=round] [data-target="screen.transition"] i');
    const second = await settled(next);
    assert.deepEqual(second.phases,['round','deal']);
    assert.deepEqual(second.groups,dealSteps(0,'together'));
    assert.deepEqual(second.routes,['title.in','resume.in','win.in','advance.out','next.in']);
    const final = await visit('slate','ron');
    await final.locator('.call-btn.win').click();
    await final.locator('[data-score=skip]').click();
    await final.locator('#dialog .score-primary').click();
    await final.locator('.score-final [data-cmd=choose]').click();
    await final.waitForSelector('#foyer [data-cmd=sit]');
    await page.keyboard.press('Escape');
    await final.waitForSelector('#foyer [data-cmd=choose]');
    const end = await final.evaluate(()=>window.transitionLog);
    assert.deepEqual(end.phases,[]);
    assert.deepEqual(end.routes,['title.in','resume.in','win.in','advance.out','final.in','reselect.out','reselect.in','back.out','back.in']);
    await page.emulateMedia({reducedMotion:'reduce'});
    const reduced = await visit('slate','play');
    const short = await settled(reduced);
    assert.deepEqual([short.phases,short.routes,short.art],[[],[],[]]);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),'navigation, first deal, 136 tiles, skip, next hand, final, reduced motion passed');
  } finally { await page.close(); }
}

async function checkViewer(browser,url) {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  // Both viewers should stop at the first human decision after the deal.
  // Random intervening CPU turns can otherwise leave the two panes out of sync.
  await humanDealer(page);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    // Hold the game scripts while tapping the parent loading surface.
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route('**/src/bootstrap.js*',async route => { await gate; await route.continue(); });
    await page.goto(url+'tests/transitions.html?game=voltage&scene=quick',{waitUntil:'domcontentloaded'});
    const stage = page.locator('.stage').first();
    const preview = page.frameLocator('.stage iframe').first();
    await preview.locator('#game[inert]').waitFor({state:'attached'});
    await stage.tap({position:{x:50,y:50}});
    release();
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='手動操作');
    await preview.locator('#game:not([inert])').waitFor({state:'attached'});
    assert.equal(await page.locator('[data-scene]').count(),9);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('#auto').check();
    // The viewer has its own 20 s deadline for each of load and quick start.
    // Report its actual failure state and both histories if either step stops.
    await page.waitForFunction(()=>document.querySelector('#status').textContent!=='自動操作中',
      null,{timeout:45000});
    const histories = await page.locator('#comparison ol').allTextContents();
    assert.match(await page.locator('#status').textContent(),/自動操作完了/,JSON.stringify({histories,errors}));
    assert.equal(histories.length,2);
    for (const text of histories) {
      assert.match(text,/対局開始.*対局者.*局名.*配牌.*対局/);
      assert.doesNotMatch(text,/卓選択/);
    }
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[]);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),'mobile viewer, touch takeover and two autonomous games passed');
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,firefox,webkit})[name].launch();
    try {
      await check(browser,url);
      if (name !== 'firefox') await checkViewer(browser,url);
    }
    finally { await browser.close(); }
  }
});
