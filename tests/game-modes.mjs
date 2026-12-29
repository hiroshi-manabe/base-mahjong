import assert from 'node:assert/strict';
import { readGames } from '../scripts/game-files.mjs';
import { chromium, webkit, firefox } from 'playwright';
import { withGames, finishHand, humanDealer } from './framework-server.mjs';
import { checkJourneyScenes } from './journey-scenes.mjs';

const key = 'base-mahjong.journey.v1.';

async function openingSeats(page) {
  await humanDealer(page);
  // Story modes choose the dealer before launching the worker. Provide
  // that option in the story's own setup so saves agree with the table.
  await page.route('**/tests/games/journey/ticket.js',route=>route.fulfill({
    contentType:'text/javascript',
    body:`import ticket from './ticket.js?original';
      const matches = Object.fromEntries(Object.entries(ticket.matches).map(([id,plan])=>
        [id,ctx=>({...plan(ctx),firstDealer:0})]));
      export default {...ticket,matches};`,
  }));
}

// A broken game module still has usable host controls. Its delayed work
// must lose access to both the new screen and the saved match.
async function checkFailure(browser,url) {
  const page = await browser.newPage();
  try {
    await page.route('**/tests/games/journey/journey.story*', route => route.fulfill({
      contentType:'text/javascript',
      body:`await new Promise(resolve=>window.releaseImport = resolve);
        let previous;
        export default function story(ctx) {
          if (!previous) {
            previous = ctx;
            throw Error('failed to render');
          }
          if (!previous.signal.aborted || previous.progress.save({wrong:true}) ||
              previous.navigation.close() || previous.matches.play({}) ||
              ctx.navigation.canOpen('story','start') || ctx.navigation.canOpen('missing','start') ||
              !ctx.navigation.canOpen('notebook','start') ||
              ctx.navigation.open('story','start') || ctx.navigation.open('missing','start'))
            throw Error('inactive or invalid action accepted');
          ctx.layer.textContent = 'Recovered';
        }`,
    }));
    await page.goto(url+'?game=journey');
    await page.locator('[data-cmd=mode]').first().click();
    const layer = page.locator('[data-mode-content]');
    const loading = page.locator('.mode-shell > [role=status]');
    await page.waitForFunction(()=>!!window.releaseImport);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert(await loading.isVisible());
    assert.equal(await layer.getAttribute('aria-busy'),'true');
    await page.evaluate(()=>window.releaseImport());
    await layer.locator('[role=alert]').waitFor();
    assert.equal(await loading.count(),0);
    assert.equal(await layer.getAttribute('aria-busy'),null);
    await layer.locator('button').click();
    await layer.getByText('Recovered').waitFor();
    assert.equal(await loading.count(),0);
    assert.equal(await layer.getAttribute('aria-busy'),null);
    await page.locator('[data-mode-home]').click();
    await page.locator('#foyer [data-cmd=choose]').waitFor();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key+'mode.story'),null);
  } finally { await page.close(); }
}

async function exercise(browser, url, touch) {
  const page = await browser.newPage({viewport:touch ? {width:375,height:515} : {width:1152,height:720},
    hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  const read = field=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key+field);
  const story = ()=>read('mode.story');
  const frame = async ()=>{
    if (!touch) return page.mainFrame();
    return (await page.waitForSelector('#play-viewport')).contentFrame();
  };
  let f;
  const click = sel=>f.locator(sel).first().click();
  const ready = ()=>f.locator('.hand-tile[data-action]:enabled').first().waitFor();
  const reload = async ()=>{ await page.reload(); f = await frame(); };
  const shot = async name=>{
    if (process.env.MODE_SHOTS) await page.screenshot({path:process.env.MODE_SHOTS+'/'+(touch?'phone':'desktop')+'-'+name+'.png'});
  };
  try {
    await openingSeats(page);
    await page.addInitScript(key=>{
      if (!localStorage.getItem(key+'prefs')) localStorage.setItem(key+'prefs',JSON.stringify({
        speed:2,muted:true,music:false,autoWin:false,noCalls:true,confirm:false,concise:true,
      }));
    },key);
    await page.goto(url+'?game=journey');
    f = await frame();
    if (!touch) await checkJourneyScenes(page);
    await click('#foyer [data-cmd=choose]');
    await click('input[value=south]');
    await click('[data-cmd=sit]');
    await ready();
    await click('[data-cmd=table-menu]');
    await click('.table-exit');
    await f.locator('[data-cmd=resume]').waitFor();
    const free = await Promise.all(['checkpoint','rules','log'].map(read));
    assert.equal(free[0].rules.length,'south');
    assert.equal(free[0].firstDealer,0);
    await click('[data-cmd=mode]');
    await f.locator('[data-journey=play]').waitFor();
    assert(await f.evaluate(()=>{
      const form = document.createElement('form');
      form.id = 'rule-editor';
      document.querySelector('[data-mode-content]').append(form);
      const ignored = form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
      form.remove();
      return ignored;
    }));
    await shot('story');
    await click('[data-journey=talk]');
    await f.locator('[data-scene=talk]').waitFor();
    await click('[data-journey=continue]');
    await f.locator('.j-page p').filter({hasText:'星の透かし'}).waitFor();
    const conversation = await story();
    await reload();
    await f.locator('.j-page p').filter({hasText:'星の透かし'}).waitFor();
    assert.deepEqual(await story(),conversation);
    await shot('conversation');
    await click('[data-journey=continue]');
    await f.locator('[data-journey=play]').waitFor();
    await click('[data-journey=notebook]');
    await f.locator('[data-scene=notebook]').waitFor();
    await reload();
    await click('[data-journey=back]');
    await f.locator('[data-journey=play]').waitFor();
    await click('[data-mode-back]');
    await click('[data-guest-book]');
    await click('[data-candidate=hotaru]');
    await click('[data-entry=challenge]');
    const oldButton = await f.waitForSelector('[data-mode-home]');
    await f.locator('[data-journey=play]').evaluate(b=>{b.click();b.click();});
    await ready();
    await oldButton.evaluate(b=>b.click());
    assert.equal(await f.locator('body').getAttribute('data-screen'),'table');
    const started = (await story()).active;
    assert.equal(started.lineup[2],'hotaru');
    assert.equal(started.firstDealer,0);
    assert.equal(started.checkpoint.rules.length,'single');
    const before = started.checkpoint;
    await reload();
    await ready();
    const resumed = (await story()).active;
    assert.equal(resumed.attemptId,started.attemptId);
    assert.deepEqual(resumed.checkpoint,before);
    await click('[data-cmd=table-menu]');
    const notice = await f.locator('#announce').textContent();
    assert(notice);
    await click('.table-exit');
    await f.locator('[data-journey=resume]').waitFor();
    assert.equal(await f.locator('#announce').textContent(),'');
    await click('[data-journey=resume]');
    await ready();
    assert.equal((await story()).active.checkpoint.record.id,before.record.id);
    assert.equal(await f.locator('#announce').textContent(),notice);
    await finishHand(f);
    const result = (await story()).active.final.record;
    assert.equal(result.id,before.record.id);
    assert.equal(await read('final'),null);
    await reload();
    await f.locator('.score-final .standing').first().waitFor();
    assert.equal(await f.locator('.score-final .standing').count(),4);
    await shot('standings');
    // Fail the scene commit only, after confirmation was safely recorded.
    // A retry must not start a second match or lose the original standings.
    await f.evaluate(key=>{
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,value) {
        if (k===key && JSON.parse(value).receipt) {
          Storage.prototype.setItem = save;
          throw new DOMException('Full','QuotaExceededError');
        }
        return save.call(this,k,value);
      };
    },key+'mode.story');
    await click('.score-final [data-cmd=title]');
    await f.locator('[data-mode-content] [role=alert]').waitFor();
    const pending = await story();
    assert.equal(pending.active.confirmed,true);
    assert.equal(pending.active.final.record.id,result.id);
    assert.equal(pending.receipt,undefined);
    await click('[data-mode-content] button');
    await f.locator('[data-journey=back]').waitFor();
    const settled = await story();
    assert.equal(settled.receipt.matchId,result.id);
    assert.equal(settled.active,null);
    const player = result.standings.find(p=>p.id===0);
    assert.deepEqual(settled.progress.challenges.hotaru,{
      rank:player.rank,score:player.score,rivalRank:result.standings.find(p=>p.id===2).rank
    });
    assert.equal(settled.progress.chapter,1);
    assert.equal(settled.progress.scene,undefined);
    await reload();
    await f.locator('[data-journey=back]').waitFor();
    assert.deepEqual(await story(),settled);
    await shot('outcome');
    await click('[data-mode-stats]');
    await f.locator('.stat-body p').filter({hasText:'全1戦'}).first().waitFor();
    await click('#dialog [data-cmd=close]');
    await click('[data-mode-back]');
    await f.locator('[data-entry=challenge]').waitFor();
    assert.equal(await f.evaluate(()=>document.activeElement.dataset.characterId),'hotaru');
    await click('#dialog [data-cmd=close]');
    await click('#foyer [data-cmd=stats]');
    await f.locator('.stat-body p').filter({hasText:'全0戦'}).first().waitFor();
    await click('#dialog [data-cmd=close]');
    assert.deepEqual(await Promise.all(['checkpoint','rules','log'].map(read)),free);
    await click('[data-cmd=resume]');
    await ready();
    assert.deepEqual(await read('checkpoint'),free[0]);
    await click('[data-cmd=table-menu]');
    await click('.table-exit');
    await click('[data-cmd=mode]');
    await click('[data-journey=play]');
    await ready();
    const chapter = (await story()).active;
    assert.notEqual(chapter.attemptId,started.attemptId);
    assert.deepEqual(chapter.lineup,['minato','mio','saku','hotaru']);
    await finishHand(f);
    await click('.score-final [data-cmd=title]');
    await f.locator('[data-scene=cleared],[data-scene=retry]').waitFor();
    assert.equal(await f.locator('#announce').textContent(),'');
    const ended = await story();
    assert.equal(ended.receipt.matchId,chapter.checkpoint.record.id);
    assert.equal(ended.progress.scene,ended.recent.standings[0].id===0?'cleared':'retry');
    assert.deepEqual(ended.progress.challenges,settled.progress.challenges);
    assert.deepEqual(await read('checkpoint'),free[0]);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),'nested modes, story settlement, reload, roster return and free play passed');
  } catch(e) {
    console.log(errors,(await f?.locator('body').innerText({timeout:1500}).catch(()=>''))?.slice(-350));
    await shot('failed');
    throw e;
  } finally { await page.close(); }
}

// Register the no-JavaScript example in this test catalogue only.
async function checkSimpleStory(browser,url) {
  const page = await browser.newPage({viewport:{width:375,height:515}});
  page.setDefaultTimeout(9000);
  try {
    await page.goto(url+'?game=journey');
    await page.locator('[data-mode-id=short]').click();
    const right = page.locator('[data-story-choice="1"]');
    await right.waitFor();
    assert.equal(await page.locator('[data-story-speaker]').textContent(),'澪');
    assert.equal(await page.locator('[data-story-actor=mio]').getAttribute('data-position'),'left');
    assert.equal(await page.locator('[data-story-actor=mio]').textContent(),'澪');
    assert.equal(await page.locator('.story-heading').count(),0);
    if (process.env.MODE_SHOTS) await page.screenshot({path:process.env.MODE_SHOTS+'/simple.png'});
    await right.click();
    await page.locator('[data-story-actor=mio][data-face=happy]').waitFor();
    await page.reload();
    await page.locator('[data-story-actor=mio][data-face=happy]').waitFor();
    const bg = page.locator('.story-scenery > img');
    await bg.evaluate(img=>img.decode());
    assert.equal(await bg.getAttribute('src'),'/games/journey/star.svg');
    for (const viewport of [{width:375,height:515},{width:1152,height:720}]) {
      await page.setViewportSize(viewport);
      assert(await page.locator('.story-stage').evaluate(stage=>{
        const heading = stage.querySelector('.story-heading');
        const title = getComputedStyle(heading.querySelector('h2'));
        const circle = getComputedStyle(stage.querySelector('.story-scenery'),'::before');
        return title.color === 'rgb(243, 247, 255)' && getComputedStyle(heading).backgroundColor.startsWith('rgba(16, 31, 53,') &&
          circle.content === 'none' && heading.scrollWidth <= heading.clientWidth + 1 &&
          stage.querySelector('.story-choices button').getBoundingClientRect().bottom <= innerHeight;
      }), 'dark chapter, heading panel, hidden circle and visible action');
    }
    await page.setViewportSize({width:502,height:375});
    const first = page.locator('[data-story-choice="0"]');
    await first.focus();
    await page.keyboard.press('Enter');
    await page.locator('.story-window p').filter({hasText:'ホームに'}).waitFor();
    assert.equal(await page.locator('[data-story-actor]').count(),0);
    await first.click();
    await page.locator('#foyer [data-cmd=choose]').waitFor();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key+'mode.story'),null);
  } finally { await page.close(); }
}

async function checkPortraits(browser,url) {
  const page = await browser.newPage();
  try {
    await page.goto(url+'?game=yako');
    await page.locator('#foyer [data-cmd=choose]').first().waitFor();
    const result = await page.evaluate(async()=>{
      const {art} = await import('/src/games/content.js');
      const {renderStory} = await import('/src/games/story-view.js');
      const layer = document.createElement('div');
      document.body.append(layer);
      const view = {actors:{a:{face:'happy'}}};
      const ctx = {view,layer,players:[{id:'a',name:'杏'}],signal:new AbortController().signal};
      const frame = {text:'杏「出発します」',choices:[]};
      const actor = () => layer.querySelector('[data-story-actor]');
      renderStory(ctx,frame);
      const name = actor().textContent;
      view.chapter = {number:'第一章',title:'夜行',goal:''};
      renderStory(ctx,frame);
      const image = actor().querySelector('img');
      await image.decode();
      const defaults = getComputedStyle(layer.querySelector('.story-scenery'),'::before').content !== 'none' &&
        getComputedStyle(layer.querySelector('.story-heading')).backgroundColor === 'rgba(0, 0, 0, 0)';
      const standing = image.getAttribute('src');
      const reaction = layer.querySelector('.story-avatar').getAttribute('src');
      image.dispatchEvent(new Event('error'));
      const fallback = actor().textContent;
      document.body.dataset.cloth = 'vine';
      const themed = art.standing('a');
      const portraits = {a:{normal:art.portrait('a')}};
      renderStory({...ctx,assets:{portraits}},frame);
      const custom = actor().querySelector('img').getAttribute('src');
      view.actors = {a:{position:'left'},b:{position:'right'}};
      renderStory({...ctx,chapterStyle:{headingPanel:true}},frame);
      const clear = [375,640,1280].every(width=>{
        layer.style.cssText = 'width:'+width+'px;height:450px';
        const intro = layer.querySelector('.story-heading').getBoundingClientRect();
        const actors = [...layer.querySelectorAll('[data-story-actor] img')];
        return actors.length===2 && actors.every(img=>img.getBoundingClientRect().left >= intro.right);
      });
      return {name,defaults,standing,reaction,fallback,themed,custom,clear,
        missing:[art.portrait('a','../face'),art.standing('missing'),art.image('./../port/beacon.svg'),art.result]};
    });
    assert.deepEqual(result,{name:'杏',defaults:true,standing:'/art/tsukikage/fox-standing.webp',
      reaction:'/art/tsukikage/fox-happy.webp',fallback:'杏',themed:'/art/tsukikage/fox-rest.webp',
      custom:'/art/tsukikage/fox-face.webp',clear:true,missing:[null,null,null,null]});
  } finally { await page.close(); }
}

// Use an isolated browser profile with an older chapter-one clear. Play as
// the recruited guest and supply a deterministic first place after suspension,
// so the unlock and restart path does not depend on the randomly dealt tiles.
async function checkUnlocks(browser,url,touch) {
  const page = await browser.newPage({viewport:touch ? {width:375,height:515} : {width:1152,height:720},
    isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  const screen = async()=>touch ? (await page.waitForSelector('#play-viewport')).contentFrame() : page.mainFrame();
  let f;
  const click = s=>f.locator(s).first().click();
  const count = async(s,n)=>assert.equal(await f.locator(s).count(),n,s);
  const shot = async name=>{
    if (process.env.MODE_SHOTS) await page.screenshot({path:process.env.MODE_SHOTS+'/'+(touch?'phone':'desktop')+'-'+name+'.png'});
  };
  const read = field=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key+field);
  try {
    await openingSeats(page);
    await page.addInitScript(key=>{
      if (window !== top || localStorage.getItem(key+'mode.story')) return;
      localStorage.setItem(key+'prefs',JSON.stringify({speed:2,muted:true,concise:true}));
      localStorage.setItem(key+'journey.seats',JSON.stringify(['rin','gaku','mio','saku']));
      localStorage.setItem(key+'mode.story',JSON.stringify({version:1,active:null,
        progress:{chapter:1,scene:'cleared',rank:1,score:32000}}));
    },key);
    await page.goto(url+'?game=journey');
    f = await screen();
    await click('[data-guest-book]');
    await count('[data-candidate]',4);
    await count('[data-silhouette]',1);
    assert.doesNotMatch(await f.locator('#dialog').innerText(),/凛|岳/);
    await shot('silhouette');
    await click('#dialog [data-cmd=close]');
    await click('#foyer [data-cmd=stats]');
    await f.locator('[data-filter=opponent]').waitFor();
    await count('[data-filter=opponent] option',5);
    await click('#dialog [data-cmd=close]');
    await click('[data-mode-id=story]');
    await click('[data-journey=next]');
    await click('[data-journey=talk]');
    await click('[data-journey=swap]');
    await f.locator('[data-player=rin]').waitFor();
    await shot('guest');
    await click('[data-mode-home]');
    await click('[data-guest-book]');
    await click('[data-candidate=gaku]');
    await count('[data-restriction]',1);
    await count('[data-entry=challenge]',0);
    assert.equal(await f.locator('[data-candidate=gaku]').innerText(),'岳');
    await shot('revealed');
    await click('#dialog [data-cmd=close]');
    await click('#foyer [data-cmd=choose]');
    await click('[data-shuffle]');
    assert.doesNotMatch(await f.locator('[data-lineup]').innerText(),/凛|岳/);
    await click('[data-pick="0"]');
    await count('[data-unavailable]',2);
    await count('[data-candidate=rin]',0);
    await click('#dialog [data-cmd=close]');
    await reload();
    await click('[data-mode-id=story]');
    await f.locator('[data-player=rin]').waitFor();
    await click('[data-journey=play]');
    await f.locator('.hand-tile[data-action]:enabled').first().waitFor();
    await click('[data-cmd=table-menu]');
    await click('.table-exit');
    await f.locator('[data-journey=resume]').waitFor();
    const {active,roster} = await read('mode.story');
    assert.equal(active.firstDealer,0);
    assert.deepEqual(active.lineup,['rin','minato','gaku','mio']);
    assert.deepEqual(roster.party,['rin']);
    await f.evaluate(async()=>{
      const {game} = await import('/src/games/catalog.js');
      const {modeSession} = await import('/src/games/mode-session.js');
      const session = modeSession(game,game.modes.find(m=>m.id==='story'),localStorage);
      const {checkpoint:{gameId,lineup,names,rules,record}} = session.active;
      const standings = [37000,24000,21000,18000].map((score,id)=>({id,score,rank:id+1,points:[47,4,-19,-32][id]}));
      if (!session.finish({phase:'finished',standings,record:{...record,gameId,lineup,names,rules,standings,
        date:Date.now(),legacy:false,partial:false}})) throw Error('Unable to prepare story result');
      session.confirm();
    });
    await reload();
    await f.locator('[data-journey=restart]').waitFor();
    assert.match(await f.locator('.journey-ticket').innerText(),/フリー対局.*凛.*岳/);
    await shot('unlocked');
    await click('[data-journey=restart]');
    await f.locator('[data-player=minato]').waitFor();
    assert.deepEqual((await read('mode.story')).roster.party,[]);
    await click('[data-mode-home]');
    await reload();
    await click('[data-guest-book]');
    await count('[data-candidate]',6);
    await click('[data-candidate=gaku]');
    await count('[data-entry=challenge]',1);
    await count('[data-restriction]',0);
    await click('#dialog [data-cmd=close]');
    await click('#foyer [data-cmd=choose]');
    for (const [seat,id] of ['rin','gaku'].entries()) {
      await click('[data-pick="'+seat+'"]');
      await click('[data-candidate='+id+']');
      await click('[data-confirm-pick]');
    }
    assert.deepEqual((await read('journey.seats')).slice(0,2),['rin','gaku']);
    await shot('free-seats');
    await click('[data-cmd=sit]');
    await f.locator('.hand-tile[data-action]:enabled').first().waitFor();
    assert.deepEqual((await read('checkpoint')).lineup.slice(0,2),['rin','gaku']);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),'hidden, guest, unlocked, restarted and new free-play seats passed');
  } finally {await page.close();}
  async function reload() { await page.reload(); f = await screen(); }
}

// Hold the real worker request across paint boundaries, then fail just
// the exit write. The work's HUD and menu must survive until retry succeeds.
async function delayedExit(f,click) {
  await f.evaluate(()=>{
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message,...args) {
      if (message?.method !== 'suspend') return send.call(this,message,...args);
      Worker.prototype.postMessage = send;
      window.releaseSave = ()=>send.call(this,message,...args);
    };
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k,value) {
      if (k==='base-mahjong.port.v1.mode.trip') {
        Storage.prototype.setItem = save;
        throw new DOMException('Full','QuotaExceededError');
      }
      return save.call(this,k,value);
    };
  });
  await click(f.locator('.table-exit'));
  await f.waitForFunction(()=>!!window.releaseSave);
  const kept = await f.evaluate(async()=>{
    document.querySelector('.match-notices button')?.click();
    for (let i=0;i<3;i++) {
      await new Promise(requestAnimationFrame);
      if (!document.querySelector('#dialog[open] .match-notices')?.getClientRects().length ||
          !document.querySelector('.rail-notice')) return false;
    }
    return true;
  });
  assert(kept,'the original menu and stage must remain intact and locked during suspension');
  await f.evaluate(()=>window.releaseSave());
  await f.locator('.mode-write-error[open]').waitFor();
  assert.equal(await f.locator('#dialog[open] .match-notices').count(),1);
  await click(f.getByRole('button',{name:'保存を再試行'}));
}

// The copyable author example exercises real module loading and a physical reload.
async function checkPort(browser,url,touch) {
  const page = await browser.newPage({viewport:touch?{width:375,height:502}:{width:1366,height:820},
    hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  let f;
  async function ready() {
    f = touch ? await (await page.waitForSelector('#play-viewport')).contentFrame() : page.mainFrame();
    await f.locator('button:visible').first().waitFor();
  }
  const button = name=>f.getByRole('button',{name,exact:true});
  const click = el=>touch ? el.tap() : el.click();
  const menu = ()=>click(f.locator('.rail-tools [data-cmd=table-menu]'));
  try {
    await page.addInitScript(()=>{
      if (top === window) localStorage.setItem('base-mahjong.port.v1.prefs',
        JSON.stringify({speed:2,noCalls:true,muted:true,concise:true}));
    });
    await page.route('**/tests/games/port/log.js',route=>route.fulfill({
      contentType:'text/javascript',
      body:`import log from './log.js?original';
        export default ctx=>{
          const {art} = ctx;
          if (!Object.isFrozen(art) || art.image('./beacon.svg') !== '/games/port/beacon.svg' ||
            art.image('./unknown.svg') || art.image('/games/journey/star.svg') || art.image('./trip.js'))
            throw Error('unexpected table artwork');
          log(ctx);
        }`,
    }));
    await page.goto(url+'?game=port');
    await ready();
    await click(button('一局の旅に出る'));
    await button('出航する').waitFor();
    // Author buttons may use the same attributes as the shell, even when
    // the original subtree disappears before the click reaches document.
    await f.evaluate(()=>{
      const layer = document.querySelector('[data-mode-content]');
      const child = document.createElement('button');
      child.dataset.cmd = 'rules';
      child.onclick = ()=>child.remove();
      layer.append(child);
      child.click();
    });
    assert(!await f.locator('#dialog[open]').count());
    await click(button('出航する'));
    for (const resume of [false,true]) {
      if (resume) { await page.reload(); await ready(); }
      await f.locator('.hand-tile[data-action]:enabled').first().waitFor();
      const badge = f.locator('#game-rail .rail-notice');
      await f.locator('.rail-notice').filter({hasText:'灯台まであと一局'}).waitFor({state:'attached'});
      if (touch) {
        assert(!await badge.isVisible());
        await menu();
      } else {
        await badge.waitFor();
        assert(await badge.evaluate(el=>{
          const r = el.getBoundingClientRect();
          return [...el.parentNode.children].every(n=>{
            const b = n.getBoundingClientRect();
            return n===el || !b.width || r.right<=b.left || b.right<=r.left || r.bottom<=b.top || b.bottom<=r.top;
          });
        }));
        await click(badge);
      }
      const detail = f.locator('.match-notices');
      assert.match(await detail.innerText(),/第1航海.*25000点/);
      await click(button('首位を表示'));
      await f.locator('#dialog[open]').waitFor({state:'hidden'});
      if (resume) {
        await menu();
        await detail.getByText(/^首位　/).waitFor();
        await delayedExit(f,click);
      }
    }
    await button('航海を破棄').waitFor();
    page.once('dialog',d=>d.dismiss());
    await click(button('航海を破棄'));
    assert(await button('航海を再開').isVisible());
    page.once('dialog',d=>d.accept());
    await click(button('航海を破棄'));
    await click(button('出航する'));
    await finishHand(f);
    await click(button('船旅に戻る'));
    await f.getByText(/1 航海　前回/).waitFor();
    await click(f.locator('[data-mode-back]'));
    const status = f.locator('[data-mode-id=trip] .mode-status');
    await status.waitFor();
    assert.equal(await status.innerText(),'到着済み');
    if (!touch) await f.locator('[data-mode-id=trip]:focus').waitFor();
    await status.locator('img').evaluate(img=>img.decode());
    await click(status);
    await f.getByText('灯台の港').waitFor();
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),'mode display, HUD, delegation, cancel, reload and progress passed');
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit,firefox})[name].launch();
    try {
      await checkPort(browser,url,name==='webkit');
      if (name==='chromium') await checkFailure(browser,url);
      await checkUnlocks(browser,url,name==='webkit');
      await checkSimpleStory(browser,url);
      await checkPortraits(browser,url);
      await exercise(browser,url,name==='webkit');
    }
    finally { await browser.close(); }
  }
},()=>{
  const registry=readGames(true);
  registry.games.journey.modes.push({id:'short',label:'小話',apiVersion:1,module:'./short.story',
    chapterStyle:{tone:'dark',headingPanel:true,circle:false},backgrounds:{station:'games/journey/star.svg'},
    entries:['start'],links:[{screen:'title',entry:'start'}]});
  return registry;
});
