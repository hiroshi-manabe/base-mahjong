import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { humanDealer, withGames } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

const registry = readGames(true);
const crowded = registry.games['plain-plus'];
crowded.extensions = [{id:'commands',target:'table.tools',mode:'augment',apiVersion:1,module:'../../fixtures/hand-commands.js'}];
crowded.table = {
  assists:{manualSort:true,autoTsumogiri:true,autoplay:true},
  controlLayout:{slots:{left:['manualSort','autoTsumogiri','autoplay','suspend'],topRight:['menu']}},
};
registry.games.triad.credits = [
  {label:'作画', text:'A & B', url:'https://example.org/art?one=1&two=2'},
  {label:'詳細', text:'音声の出典', url:'third_party/audio.md'},
];
const work = registry.games['plain-table'];
work.table = {
  layout: {surface:'continuous'}, skin: {panel:'#072838'},
  assists: {autoTsumogiri:true,manualSort:true,safeTiles:true},
  waitPanel: {compact:true,gap:6,anchors:['discard','center'],portrait:{anchors:['left']}},
  controlLayout: {
    slots: { topRight:['settings','menu'], topLeft:{buttons:['rules','yaku','autoWin'],axis:'y',y:66},
      right:{buttons:['noCalls'],y:175}, bottomRight:['autoTsumogiri','manualSort'],
      bottomLeft:['suspend','safeTiles','readyTiles'],menu:['dora'] },
    size:44, inset:10, single:{align:'stagger',x:-73,y:-22}, multiple:'center',
    portrait:{slots:{topRight:['menu'],bottomLeft:{buttons:['noCalls'],x:30}},single:'rack'},
  },
};
// Use the same original hand for each author's wait-display policy.
const variants = {
  disabled: {when:'off'},
  marks: {preview:false,current:false},
  counts: {defaultScores:false},
  custom: {when:'riichi',markers:false,remaining:false,scores:false},
  points: {remaining:false,markers:false},
};
for (const [id,waitPanel] of Object.entries(variants)) {
  registry.files[id] = registry.files[work.id];
  registry.games[id] = {...work,id,prefix:'wait.'+id+'.',table:{...work.table,waitPanel},
    extensions:id === 'counts' ? [] : [{id:'detail',target:'table.waitPreview',mode:'replace',apiVersion:1,module:'./wait.js'}]};
}

const save = {...presentationCheckpoint(),gameId:work.id,version:2,decisions:[],
  names:['あなた','二','三','四'],lineup:['a','b','c','d']};

// The former hand-control example put suspend and autoplay on the same
// point as the left opponent's river button at different viewport sizes.
async function checkCrowded(browser,url,touch) {
  const sizes = touch ? [[375,502],[390,844],[375,502]] : [[1024,768],[1280,720],[1024,768]];
  const page = await browser.newPage({hasTouch:touch,reducedMotion:'reduce',
    viewport:{width:sizes[0][0],height:sizes[0][1]}});
  page.setDefaultTimeout(8000);
  try {
    await page.addInitScript(([key,save])=>{
      localStorage.setItem(key+'checkpoint',JSON.stringify(save));
      localStorage.setItem(key+'prefs',JSON.stringify({muted:true,music:false}));
    },[crowded.prefix,{...save,gameId:crowded.id}]);
    await page.goto(url+'?game='+crowded.id);
    const game = touch ? await touchViewport(page) : page;
    const press = selector => touch ? game.locator(selector).tap() : game.locator(selector).click();
    await press('#foyer [data-cmd=resume]');
    await game.locator('#rack [data-cmd=riichi]').waitFor();
    for (const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      await game.waitForFunction(([w,h])=>innerWidth===w && innerHeight===h,[width,height]);
      await game.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      const blocked = await game.locator('#game-rail [data-control]:visible button').evaluateAll(buttons=>{
        const targets = document.querySelectorAll('.nameplate,.opponent-hand .tile-solid,.table-counters');
        return buttons.filter(button=>{
          const a = button.getBoundingClientRect();
          return [...targets].some(target=>{
            const b = target.getBoundingClientRect();
            return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          });
        }).map(button=>button.parentElement.dataset.control);
      });
      assert.deepEqual(blocked,[],width+'x'+height);
      const plate = await game.locator('.nameplate.seat-3').boundingBox();
      const x = plate.x + plate.width/2, y = plate.y + plate.height/2;
      if (touch) await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
      await game.locator('dialog[open] .river-tabs [data-seat="3"][aria-pressed=true]').waitFor();
      await press('dialog [data-cmd=close]');
      assert.equal(await game.locator('#game-rail [data-cmd=autoplay]').getAttribute('aria-checked'),'false');
    }
    assert(!await game.locator('#game-rail [data-cmd=autoplay]').isVisible());
    // A work's own toolbar still reaches the same action even when folded.
    assert.deepEqual(await game.evaluate(()=>{
      const tools = window.tableCommands[0];
      return [tools.autoplay(),tools.status().autoplay,tools.autoplay(),tools.status().autoplay];
    }),[true,true,true,false]);
    await press('#game-rail [data-cmd=table-menu]');
    for (const cmd of ['manualSort','autoTsumogiri','autoplay','title'])
      assert(await game.locator('dialog[open] [data-cmd="'+cmd+'"]').isVisible(),cmd);
    await press('dialog[open] [data-cmd=manualSort]');
    await game.locator('#rack [data-arrange="0"]').waitFor();
  } finally { await page.close(); }
}

async function checkRail(browser,url,id) {
  const page = await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:375,height:502}});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await humanDealer(page);
  await page.addInitScript(prefix=>{
    localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false,concise:true}));
  },registry.games[id].prefix);
  await page.goto(url+'?game='+id,{timeout:60000});
  const game = await touchViewport(page);
  const tap = cmd=>game.locator('[data-cmd="'+cmd+'"]:visible').first().tap();
  if (id === 'triad') {
    await tap('credits');
    const dialog = game.locator('dialog[open]');
    assert.match(await dialog.innerText(),/VOICEVOX Nemo/);
    assert.doesNotMatch(await dialog.innerText(),/Mortal-S42|ImageGen/);
    assert.equal(await dialog.getByText('A & B').getAttribute('href'),registry.games.triad.credits[0].url);
    assert.equal(await dialog.getByText('音声の出典').getAttribute('href'),'third_party/audio.md');
    await tap('close');
  }
  await tap('choose');
  await tap('sit');
  const ready = () => game.locator('.hand-tile[data-action]:enabled').first().waitFor();
  await ready();
  const menu = game.locator('#game-rail [data-cmd=table-menu]');
  for (const width of [320,359,360,364,365,375,390,391,392,393,400,412,430,365]) {
    await page.setViewportSize({width,height:502});
    await game.waitForFunction(w=>innerWidth===w,width);
    await game.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    // Inspect before Playwright can scroll a clipped control into view.
    const r = await menu.boundingBox();
    assert(r && r.width>=44 && r.x>=0 && r.x+r.width<=width+.5, JSON.stringify({id,width,r}));
    if (width===430) assert(await game.locator('.table-type').isVisible());
    if (![365,375].includes(width)) continue;
    await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
    await game.locator('dialog[open] [data-cmd=title]').waitFor();
    if (width===375) {
      const live = game.locator('#announce');
      const turn = await live.textContent();
      assert(turn);
      await game.locator('dialog [data-cmd=title]').tap();
      await game.locator('body[data-screen=title] [data-cmd=resume]').waitFor();
      assert.equal(await live.textContent(),'');
      assert(!(await game.locator('body').ariaSnapshot()).includes(turn));
      await tap('resume');
      await ready();
      await game.waitForFunction(text=>document.querySelector('#announce').textContent===text,turn);
    } else await tap('close');
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

async function check(browser,url) {
  const page = await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:1200,height:720}});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(([prefix, save])=>{
    localStorage.setItem(prefix+'checkpoint',JSON.stringify(save));
    localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false,confirm:true}));
  },[work.prefix,save]);
  await page.goto(url+'?game='+work.id);
  const game = await touchViewport(page);
  const key = cmd => game.locator('#game-rail [data-control="'+cmd+'"] button');
  const close = () => game.locator('dialog [data-cmd=close]').tap();
  const riichi = game.locator('#rack [data-cmd=riichi]');
  const rect = async selector=>game.locator(selector).evaluate(el=>el.getBoundingClientRect().toJSON());
  await game.locator('#foyer [data-cmd=resume]').tap();
  await riichi.waitFor();
  assert.equal(await game.locator('#game-rail [data-control]:visible').count(),11);
  assert.equal((await rect('[data-control="menu"] button')).right,1190);
  assert.equal((await rect('[data-control="suspend"] button')).left,10);
  assert.equal((await rect('[data-control="noCalls"] button')).height,44);
  assert.equal(await game.locator('#game-rail').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
  assert.equal(await key('autoWin').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(7, 40, 56)');
  await key('noCalls').tap();
  assert.equal(await key('noCalls').getAttribute('aria-checked'),'true');
  const mark = () => game.locator('.hand-tile[data-preview]').first().evaluate(el=>getComputedStyle(el,'::before').display);
  assert.notEqual(await mark(),'none');
  await key('readyTiles').tap();
  assert.equal(await mark(),'none');
  await key('safeTiles').tap();
  assert.equal(await key('safeTiles').getAttribute('aria-checked'),'false');
  const opening = await rect('.hand-tile:first-child');
  const first = await rect('#rack .call-btn');
  const rack = await rect('#rack');
  assert(Math.abs(first.bottom-rack.top+30)<3,JSON.stringify({first,rack}));
  // Select a destination once, while the panel is open. Re-querying the
  // action to click it would silently follow a button that moved on exit.
  const draw = game.locator('.drawn[data-preview]');
  await draw.hover();
  await game.locator('#wait-preview:not([hidden])').waitFor();
  assert.deepEqual(await rect('#rack .call-btn'),first);
  const box = await riichi.boundingBox();
  const x = box.x+box.width/2, y = box.y+box.height/2;
  await page.mouse.move(x,y,{steps:15});
  assert.deepEqual(await rect('#rack .call-btn'),first);
  await page.mouse.click(x,y);
  await game.locator('[data-cmd=cancel-riichi]').waitFor();
  assert.deepEqual(await rect('.hand-tile:first-child'),opening);
  const candidate = game.locator('#rack .hand-tile[data-preview]').last();
  await candidate.focus();
  await game.locator('#wait-preview[data-compact]').waitFor();
  const preview = await rect('#wait-preview');
  assert.equal(await game.locator('#wait-preview').getAttribute('data-wait-target'),await candidate.getAttribute('data-hand'));
  assert(preview.top>0 && Math.abs(rack.top-preview.bottom-6)<1,JSON.stringify({preview,rack}));
  const collisions = await game.locator('.nameplate:visible, .call-btn:visible, #game-rail button:visible, .hand-tile:visible')
    .evaluateAll((items,box)=>items.filter(el=>{
      const r=el.getBoundingClientRect();
      return r.left<box.right && r.right>box.left && r.top<box.bottom && r.bottom>box.top;
    }).map(el=>el.className),preview);
  assert.deepEqual(collisions,[]);
  await game.locator('[data-cmd=cancel-riichi]').tap();
  await page.setViewportSize({width:375,height:574});
  await game.waitForFunction(()=>innerWidth===375 && document.querySelectorAll('[data-control]:not([hidden])').length===2);
  assert.equal(await key('noCalls').getAttribute('aria-checked'),'true');
  await key('menu').tap();
  await game.locator('dialog[open] .salon-menu').waitFor();
  const inside = game.locator('dialog [data-pref=noCalls]');
  assert.equal(await inside.getAttribute('aria-checked'),'true');
  await game.locator('dialog [data-marker=readyTiles]').tap();
  assert.notEqual(await mark(),'none');
  await inside.tap();
  assert.equal(await key('noCalls').getAttribute('aria-checked'),'false');
  for (const cmd of ['manualSort','autoTsumogiri','rules','journal','dora','expand'])
    assert(await game.locator('dialog [data-cmd="'+cmd+'"]').isVisible(),cmd);
  const expand = game.locator('dialog [data-cmd=expand]');
  await expand.tap();
  assert.equal(await expand.getAttribute('aria-pressed'),'true');
  assert.equal((await expand.textContent()).trim(),'拡大表示を終了');
  await expand.tap();
  assert.equal(await expand.getAttribute('aria-pressed'),'false');
  assert.equal((await expand.textContent()).trim(),'卓を拡大');
  await close();
  await riichi.tap();
  await page.setViewportSize({width:667,height:375});
  await game.waitForFunction(()=>innerWidth===667 && document.querySelector('[data-control="readyTiles"]:not([hidden])'));
  assert.equal((await rect('#rack')).width,667);
  assert.equal((await rect('#game-rail')).width,667);
  assert.equal((await rect('[data-control="menu"] button')).right,657);
  await page.setViewportSize({width:1200,height:720});
  await key('suspend').waitFor();
  await game.locator('#rack [data-cmd=cancel-riichi]').tap();
  await riichi.waitFor();
  assert.equal(await game.locator('#rack .call-actions').getAttribute('data-placement'),'stagger');
  const choices = await game.evaluate(async () => {
    const {rackHTML} = await import('/src/table.js');
    const players = [...'東南西北'].map((wind,id)=>({
      id,name:wind,wind,characterId:'abcd'[id],melds:[],score:25000,discards:[],
    }));
    const state={phase:'playing',players,turn:1,hand:['p3','p4','p5'],dora:[]};
    const view = async (names,picker) => {
      const actions=names.map((type,i)=>({type,id:'act'+i,label:type,tiles:['p3','p4']}));
      document.querySelector('#rack').innerHTML = rackHTML({...state,actions},{showHints:true,picker});
      await new Promise(r=>requestAnimationFrame(r));
      const group=document.querySelector('.call-actions');
      return {placement:group.dataset.placement??null,buttons:[...group.children].map(el=>{
        const r=el.getBoundingClientRect();
        return {x:r.left,y:r.top,hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
      })};
    };
    return [await view(['chi','pass']),await view(['pon','chi','pass']),await view(['chi','chi','pass'],'chi')];
  });
  assert.deepEqual(choices.map(item=>item.placement),['stagger','center',null]);
  assert(choices[0].buttons[1].y>choices[0].buttons[0].y+40);
  assert(choices.every(item=>item.buttons.every(button=>button.hit)),JSON.stringify(choices));
  assert.deepEqual(errors,[]);
  await page.close();
}

async function checkWaitPolicy(browser, url, id) {
  const page = await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:1200,height:720}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  try {
    await page.addInitScript(([prefix,save])=>{
      localStorage.setItem(prefix+'checkpoint', JSON.stringify(save));
      localStorage.setItem(prefix+'prefs', JSON.stringify({muted:true,music:false}));
    },[registry.games[id].prefix,{...save,gameId:id}]);
    await page.goto(url+'?game='+id);
    const frame = await touchViewport(page);
    await frame.locator('#foyer [data-cmd=resume]').click();
    const draw = frame.locator('#rack .drawn[data-hand]');
    const panel = frame.locator('#wait-preview');
    const layer = panel.locator('[data-target="table.waitPreview"]');
    const ready = frame.locator('[data-control=readyTiles]');
    await draw.waitFor();
    const body = frame.locator('body');
    const action = value => body.evaluate((el,v)=>{el.dataset.previewAction=v;},value);
    const preview = async () => {
      await draw.focus();
      await panel.waitFor();
    };
    const hide = async () => {
      await draw.blur();
      await panel.waitFor({state:'hidden'});
      assert.equal(await layer.count(),0);
    };
    assert.equal(await ready.isVisible(),id==='marks'||id==='counts');
    assert.equal(await draw.evaluate(el=>el.hasAttribute('data-ready')),id==='marks'||id==='counts');
    if (id==='points') {
      await action('decorate');
      await preview();
      await layer.locator('.wait-values').waitFor();
      assert(!/残り|枚|undefined/.test(await panel.innerText()));
      assert.equal(await panel.locator('.exhausted').count(),0);
      const data = JSON.parse(await layer.getAttribute('data-wait'));
      assert.deepEqual(data.scores.map(s=>s.tile),['p2','p5','p0']);
      assert(data.scores.every(s=>!('remaining' in s)));
      assert.equal(data.riichi,0);
      await hide();
      await frame.locator('[data-control=settings] button').click();
      await frame.locator('dialog [data-pref=showHints]').click();
      await frame.locator('dialog [data-cmd=close]').click();
      await draw.focus();
      assert.equal(await draw.getAttribute('data-preview'),null);
      assert.equal(await layer.count(),0);
      assert.deepEqual(errors,[]);
      return;
    }
    if (id==='counts') {
      await preview();
      assert.match(await panel.innerText(),/残り/);
      assert.equal(await panel.locator('table').count(),0);
      await hide();
    } else {
      await draw.focus();
      assert.equal(await draw.getAttribute('data-preview'),null);
      assert.equal(await body.getAttribute('data-preview-calls'),null);
      assert(!await panel.isVisible());
    }
    await frame.locator('[data-control=settings] button').click();
    assert.equal(await frame.locator('dialog [data-pref=showWaitScores]').count(), id==='counts'?1:0);
    if (id==='counts') await frame.locator('dialog [data-pref=showWaitScores]').click();
    await frame.locator('dialog [data-cmd=close]').click();
    await frame.locator('#rack [data-cmd=riichi]').click();
    await frame.locator('[data-cmd=cancel-riichi]').waitFor();
    if (id==='counts') {
      await preview();
      await panel.locator('.wait-values').waitFor();
    } else if (id==='custom') {
      assert.equal(await draw.getAttribute('data-ready'),null);
      await action('late');
      await preview();
      await frame.waitForFunction(()=>!!window.finishWait);
      assert(!/残り|枚|undefined/.test(await panel.innerText()));
      await hide();
      await action('decorate');
      await preview();
      await layer.locator('.wait-title').waitFor();
      await frame.evaluate(()=>window.finishWait());
      const data = JSON.parse(await layer.getAttribute('data-wait'));
      assert.equal(data.discard,'s9');
      assert.equal(data.riichi,2);
      assert.equal(data.declaring,true);
      assert.deepEqual(data.waits.map(w=>w.tile),['p2','p5']);
      assert(!('scores' in data) && data.waits.every(w=>!('remaining' in w)));
      assert.equal(await layer.count(),1);
      assert(await layer.evaluate(el=>el.inert));
      await hide();
      for (const variant of ['empty','throw']) {
        await action(variant);
        await preview();
        await frame.waitForFunction(()=>document.body.dataset.previewCalls===document.body.dataset.previewStops);
        assert.equal(await layer.count(),0);
        assert.match(await panel.innerText(),/ダブル立直/);
        await hide();
      }
      await action('custom');
      await preview();
      await layer.waitFor();
      assert.equal(await panel.locator('.wait-title').count(),0);
      await frame.locator('[data-cmd=cancel-riichi]').click();
      await panel.waitFor({state:'hidden'});
      assert.equal(await body.getAttribute('data-preview-calls'),await body.getAttribute('data-preview-stops'));
      // Follow the same hand past the declaration. The current wait has
      // no candidate and must use the already declared scoring branch.
      await frame.locator('#rack [data-cmd=riichi]').click();
      await frame.locator('[data-cmd=cancel-riichi]').waitFor();
      // Each CPU event replaces the rack. Keep the first real wait button
      // mounted for the physical click, then let the same worker continue.
      await frame.evaluate(()=>{
        const send=Worker.prototype.postMessage;
        Worker.prototype.postMessage=function(message,...args) {
          if (message?.method==='presented' && document.querySelector('#rack button[data-cmd=waits]')) {
            Worker.prototype.postMessage=send;
            window.resumeAfterWaitCheck=()=>send.call(this,message,...args);
            return;
          }
          return send.call(this,message,...args);
        };
      });
      await draw.click();
      if (await frame.locator('#rack .drawn.selected[data-action]').count()) await draw.click();
      const current = frame.locator('#rack button[data-cmd=waits]');
      await frame.waitForFunction(()=>!!window.resumeAfterWaitCheck);
      await current.waitFor();
      await current.click();
      await layer.waitFor();
      const after = JSON.parse(await layer.getAttribute('data-wait'));
      assert.equal(after.discard,null);
      assert.equal(after.declaring,false);
      assert.equal(after.riichi,2);
      assert.match(await panel.getAttribute('aria-label'),/二筒/);
      await page.keyboard.press('Escape');
      await panel.waitFor({state:'hidden'});
      await frame.evaluate(()=>window.resumeAfterWaitCheck());
    } else {
      await draw.focus();
      assert.equal(await frame.locator('[data-preview]').count(),0);
      assert.equal(await body.getAttribute('data-preview-calls'),null);
    }
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS||'chromium,webkit').split(',')) {
    const browser=await ({chromium,webkit})[name].launch();
    try {
      for (const id of ['triad','base']) await checkRail(browser,url,id);
      for (const touch of [true,false]) await checkCrowded(browser,url,touch);
      await check(browser,url);
      for (const id of Object.keys(variants)) await checkWaitPolicy(browser,url,id);
      console.log(name,'control layout and wait previews passed');
    }
    finally { await browser.close(); }
  }
},()=>registry);
