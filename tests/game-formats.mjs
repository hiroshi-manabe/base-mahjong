// A two-opponent roster and a custom policy usable only on three-player tables.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { withGames, finishHand, humanDealer } from './framework-server.mjs';
import { readGames } from '../scripts/game-files.mjs';
import { fixedWall } from './sanma-fixture.js';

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
    const free = await read('checkpoint');
    assert.deepEqual(free.rules,{sanma:true,level:'strong',length:'single'});
    assert(!free.scenario);
    assert.equal(await read('sanmaLength'),'south');
    await page.reload();
    await click('[data-mode-id=trial]');
    await click('[data-challenge-id=first]');
    assert.match(await $('.challenge-subtitle').innerText(),/三人打ち/);
    assert.match(await $('.challenge-scenario').innerText(),/初局の配牌を指定/);
    await click('[data-challenge-play]');
    await $('#felt[data-sanma] .center-seat').first().waitFor();
    await ready();
    await command('scenario');
    assert.equal(await $('.scenario-conditions').innerText(),'初局の配牌を指定');
    assert.equal(await $('.scenario-tiles').count(),0);
    await close();
    await $('.round-display [aria-label="残り 54 枚"]').waitFor();
    await page.getByRole('button',{name:'北抜き',exact:true}).click();
    const replaced = async ()=>{
      await $('.nuki-row.seat-0[data-north="1"]').waitFor();
      await $('.round-display [aria-label="残り 53 枚"]').waitFor();
      await ready();
    };
    await replaced();
    const mode = await read('mode.trial');
    assert.equal(mode.active.lineup.length,3);
    assert.equal(mode.active.checkpoint.modeId,'trial');
    assert.deepEqual(mode.active.checkpoint.scenario,mode.active.scenario);
    await page.reload();
    await replaced();
    const resumed = await read('mode.trial');
    assert.equal(resumed.active.attemptId,mode.active.attemptId);
    assert.deepEqual(resumed.active.checkpoint,mode.active.checkpoint);
    await finishHand(page.mainFrame());
    await click('.score-primary[data-cmd=title]');
    await $('[data-challenge-result]').waitFor();
    const saved = await read('mode.trial');
    assert.equal(saved.recent.rules.sanma,true);
    assert.equal(saved.recent.standings.length,3);
    assert.equal(saved.recent.modeId,'trial');
    assert(!saved.recent.scenario);
    assert.deepEqual(await read('checkpoint'),free);
    assert.equal(await page.evaluate(async ()=>{
      const { records } = await import('/src/statistics/view.js');
      return (await records.read()).matches.length;
    }),0);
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

// The same 108-tile hand in both projections. Two Norths, a concealed
// kan, then one more North all draw from the same end of the wall.
async function checkWall(browser, url, gameId, projection) {
  const prefix = 'base-mahjong.'+gameId+'.v1.';
  const wall = fixedWall({ hands:['p111122344567z4'], draws:'s9', back:'z4s5z4z2', indicators:'z13' });
  const checkpoint = {
    version:3, gameId, firstDealer:0, rules:{sanma:true,length:'single'},
    names:['あなた','下家','上家'], lineup:['a','b','c'], decisions:[],
    round:{zhuangfeng:0,jushu:0,changbang:0,lizhibang:0,sequence:0,defen:[35000,35000,35000],wall},
    record:{id:crypto.randomUUID(),partial:false,hands:[]},
  };
  const page = await browser.newPage({viewport:{width:1366,height:820},reducedMotion:'reduce',
    storageState:{cookies:[],origins:[{origin:new URL(url).origin,localStorage:[
      {name:prefix+'checkpoint',value:JSON.stringify(checkpoint)},
      {name:prefix+'prefs',value:JSON.stringify({speed:2,muted:true,concise:true})},
    ]}]}});
  page.setDefaultTimeout(12000);
  const resume = () => page.locator('[data-cmd=resume]:visible').first().click();
  const check = async n => {
    await page.locator(`.round-display [aria-label="残り ${54-n} 枚"]`).waitFor();
    await page.locator('.hand-tile[data-action]').first().waitFor();
    const state = await page.locator('.tiles-wall').evaluate(layer => {
      const [near,right,far,left] = [...layer.querySelectorAll('[data-run]')].map(run=>[...run.children]);
      const pairs = [...near,...right.reverse(),...far.reverse(),...left];
      return {
        projected:layer.hasAttribute('data-projected'),
        counts:pairs.map(p=>p.querySelectorAll('i:not([hidden])').length),
        next:pairs.findIndex(p=>p.hasAttribute('data-next')),
        indicators:pairs.flatMap((p,i)=>p.lastChild.dataset.indicator ?
          [[i,p.lastChild.querySelector('use').getAttribute('href')]] : []),
      };
    });
    assert.equal(state.projected,projection==='perspective');
    assert.equal(state.next,33);
    const firstTwo = [[2,2],[1,2],[0,2],[0,1],[0,0]][n];
    assert.deepEqual(state.counts,[...firstTwo,...Array(32).fill(2),...Array(34).fill(0)]);
    assert.deepEqual(state.indicators,n<3 ? [[4,'#z1']] : [[4,'#z1'],[5,'#z3']]);
  };
  try {
    await page.goto(url+'?game='+gameId);
    await resume();
    await check(0);
    const summary = page.locator('.table-summary');
    assert.deepEqual(await summary.locator('span').allTextContents(),['喰いタンあり','赤ドラあり']);
    await summary.click();
    const details = await page.locator('.rule-table').innerText();
    assert.match(details,/喰いタンあり/);
    assert.match(details,/赤五筒・赤五索が各1枚/);
    await page.keyboard.press('Escape');
    for (let n=1; n<=4; n++) {
      await page.locator('#rack .call-btn').filter({hasText:n===3 ? 'カン' : '北抜き'}).click();
      await check(n);
      if (n===1 || n===3) {
        await page.reload();
        await resume();
        await check(n);
      }
    }
  } finally { await page.close(); }
}

// Returning to the title removes the wall but keeps the same felt. A reload
// or resize would discard the cached projection and mask a failed remount.
async function checkWallResume(browser, url, players, width, height) {
  const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{ if (/Physical table unavailable|Missing physical wall/.test(m.text())) errors.push(m.text()); });
  const command = name=>page.locator('[data-cmd="'+name+'"]:visible').first().click();
  async function snapshot() {
    await page.locator('.hand-tile[data-action]:enabled').first().waitFor();
    assert.deepEqual(errors,[]);
    assert.equal(await page.locator('#felt[data-perspective] .ground[data-physical] canvas.physical-river').count(),1);
    assert.equal(await page.locator('.center-seat').count(),players);
    const stacks = page.locator('.tiles-wall[data-projected] [data-run] > div');
    assert.equal(await stacks.count(),68);
    return stacks.evaluateAll(nodes=>nodes.map(node=>{
      const {x,y,width,height} = node.getBoundingClientRect();
      return [x,y,width,height,node.firstChild.hidden,node.lastChild.hidden,node.lastChild.dataset.indicator];
    }));
  }
  try {
    await humanDealer(page);
    await page.goto(url+'?game=plain-plus');
    await command('choose');
    await page.locator('[name=players][value="'+players+'"]').click();
    await command('sit');
    const before = await snapshot();
    await command('table-menu');
    await page.locator('dialog [data-cmd=title]').click();
    await command('resume');
    assert.deepEqual(await snapshot(),before);
  } finally { await page.close(); }
}

// The single-seat view applies to the study screen and its subscriber,
// including when the panel seeks directly to a hidden opponent draw.
async function checkReplayPanel(browser, url) {
  const page = await browser.newPage({reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  const room = page.locator('.bm-room');
  const cmd = name=>room.locator('[data-r="'+name+'"]');
  const panel = room.locator('[data-extension="study"][data-target="replay.panel"]');
  const snapshot = ()=>page.evaluate(()=>window.replayPanels.at(-1).frames.at(-1));
  try {
    await page.goto(url+'?game=triad');
    await page.locator('#foyer [data-cmd=choose]').first().waitFor();
    assert.equal(await page.locator('#foyer [data-cmd=replay]').count(),0);
    // A work with replay enabled and no disclosure still renders its
    // physical stacks. Check both table sizes, even on a second mount.
    await page.goto(url+'?game=plain-plus');
    await page.locator('#foyer [data-cmd=replay]').click();
    for (const n of [4,3]) {
      await room.locator('[data-r=example][data-count="'+n+'"]').click();
      assert.equal(await cmd('wall').count(),0);
      await cmd('board').click();
      await page.locator('.ground[data-physical] .physical-river').waitFor();
      const layer = page.locator('.tiles-wall[data-projected]');
      assert.equal(await layer.locator('[data-run] i:not([hidden])').count(),n===4?83:68);
      assert.equal(await layer.locator('[data-indicator]').count(),1);
      assert.equal(await page.locator('.bm-review-bar [data-r=wall]').count(),0);
      await page.locator('.bm-review-bar [data-r=study]').click();
      assert.equal(await page.locator('.tiles-wall,.physical-river').count(),0);
      await cmd('list').click();
    }
    await page.goto(url+'?game=plain-table');
    await page.locator('#foyer [data-cmd=replay]').click();
    await cmd('example').waitFor();
    assert.equal(await cmd('example').getAttribute('data-count'),'3');
    assert.equal(await room.locator('[data-r=new],[data-r=import],input[type=file]').count(),0);
    await cmd('example').click();
    await panel.locator('output').waitFor();
    assert.equal(await room.locator('[data-r=reveal],[data-r=branch],[data-r=edit],[data-r=download],.bm-write,.bm-task').count(),0);
    assert.deepEqual(await room.locator('[data-speed] option').allTextContents(),['0.25倍','3倍']);
    assert.equal(await room.locator('.bm-position ~ .bm-tools').count(),1);
    const start = await snapshot();
    assert.deepEqual(Object.keys(start).sort(),['all','event','hand','hands','round','scores','seat','title']);
    assert.deepEqual([start.hand,start.event,start.seat,start.all],[0,1,0,false]);
    assert.deepEqual(start.hands.map(row=>row?.length ?? null),[14,null,null]);
    assert.deepEqual(start.scores,[35000,35000,35000]);
    assert(await page.evaluate(()=>{
      const f = window.replayPanels[0].frames[0];
      return [f,f.scores,f.hands,f.hands[0]].every(Object.isFrozen);
    }));
    // Disclosure is independent of revealing hands. The wall already
    // occupies its normal projection before a user opens the inspector.
    await cmd('board').click();
    const stack=page.locator('.tiles-wall [data-next]');
    await stack.waitFor();
    const box=await stack.boundingBox();
    await page.locator('.bm-review-bar [data-r=wall]').click();
    const inspector=page.locator('.bm-wall[data-split]');
    const next=inspector.locator('[data-part=live] [data-next]');
    await next.hover();
    assert.equal(await next.getAttribute('data-stack'),'33');
    await page.locator('.tiles-wall [data-next][data-inspecting]').waitFor();
    await inspector.locator('[data-target="replay.panel"] output').waitFor();
    const revealed = await snapshot();
    assert.deepEqual(revealed.hands,start.hands);
    assert.equal(revealed.wall.live[1].tile,'z1');
    assert.equal(revealed.wall.live[1].recorded,1);
    assert.equal(revealed.wall.remaining,54);
    assert(await page.evaluate(()=>Object.isFrozen(window.replayPanels[0].frames.at(-1).wall.live[1])));
    await inspector.locator('[data-w=close]').click();
    assert.equal(await page.locator('.tiles-wall [data-inspecting]').count(),0);
    assert.deepEqual(await stack.boundingBox(),box);
    assert.deepEqual(await snapshot(),start);
    await page.locator('.bm-review-bar [data-r=study]').click();
    assert.equal(await page.locator('.tiles-wall').count(),0);
    await panel.getByText('下家のツモへ').click();
    assert.equal(await room.locator('[data-step]').inputValue(),'3');
    const hidden = await snapshot();
    assert.deepEqual(hidden.hands.map(row=>row?.length ?? null),[13,null,null]);
    assert.equal(hidden.title,'3 / 5　南家　ツモ');
    await room.locator('select[data-seat]').selectOption('1');
    const shown = await snapshot();
    assert.deepEqual(shown.hands.map(row=>row?.length ?? null),[null,14,null]);
    assert.equal(shown.hands[1].at(-1),'z1');
    assert.equal(shown.title,'3 / 5　南家　ツモ 東');
    await room.locator('[data-speed]').selectOption({label:'3倍'});
    await page.evaluate(()=>window.replayPanels[0].play(1));
    assert.equal(await cmd('play').textContent(),'再生');
    await panel.getByText('ゆっくり見る').click();
    assert.equal(await room.locator('[data-speed] option:checked').textContent(),'0.25倍');
    assert.equal(await cmd('play').textContent(),'停止');
    await panel.getByText('一時停止').click();
    assert.equal(await cmd('play').textContent(),'再生');
    await cmd('list').click();
    const previous = await page.evaluate(()=>{
      const {signal,layer,frames} = window.replayPanels[0];
      return {aborted:signal.aborted,connected:layer.isConnected,updates:frames.length};
    });
    assert(previous.aborted && !previous.connected);
    await cmd('example').click();
    await panel.locator('output').waitFor();
    await page.evaluate(()=>window.replayPanels[0].seek(0,4));
    assert.deepEqual(await snapshot(),start);
    assert.equal(await room.locator('[data-step]').inputValue(),'1');
    await cmd('next').click();
    assert.equal((await snapshot()).event,2);
    await cmd('close').click();
    assert.equal(await page.evaluate(()=>window.replayPanels[0].frames.length),previous.updates);
    assert(await page.evaluate(()=>window.replayPanels[1].signal.aborted));
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

const walls = { 'plain-table':'parallel', 'plain-plus':'perspective' };
await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try {
      for (const [id,projection] of Object.entries(walls)) await checkWall(browser,url,id,projection);
      await checkWallResume(browser,url,3,1209,656);
      await checkWallResume(browser,url,4,1259,617);
      await checkReplayPanel(browser,url);
      console.log(name+' restricted replay controls, panel subscription, seat visibility and cleanup passed');
      console.log(name+' sanma rule labels, both ends of the wall and same-size physical wall resume passed');
    } finally { await browser.close(); }
  }
},()=>{
  const registry = readGames(true);
  for (const [id,projection] of Object.entries(walls)) {
    const game = registry.games[id];
    game.formats = {sanma:{}};
    game.table = {projection, wall:'tiles', wallOptions:{start:0}, layout:{labels:'hub',scores:'seat',hub:[202,142]}};
  }
  const physical = registry.games['plain-plus'];
  physical.formats.yonma = {};
  physical.table.rendering = {mode:'physical'};
  physical.replay = {enabled:true, wall:false};
  const study = registry.games['plain-table'];
  study.replay = {enabled:true, wall:true, wallLayout:'split', defaultView:'all', reveal:false, takeover:false, editor:false,
    exchange:false, speeds:[.25,3], position:'bottom'};
  study.extensions = [{id:'study',apiVersion:1,target:'replay.panel',mode:'augment',module:'./replay-panel.js'}];
  return registry;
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
