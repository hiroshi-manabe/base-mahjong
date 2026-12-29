import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { finishHand, withGames } from './framework-server.mjs';

const key = 'base-mahjong.journey.v1.';

async function exercise(browser,url,stage,touch) {
  const page = await browser.newPage({ viewport:touch ? {width:375,height:560} : {width:1120,height:740},
    reducedMotion:'reduce',isMobile:touch,hasTouch:touch });
  const errors = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', e=>errors.push(e.message));
  const read = name=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key+name);
  const saved = ()=>read('mode.stations');
  let frame;
  async function load(first) {
    if (first) await page.goto(url+'?game=journey');
    else await page.reload();
    frame = touch ? await (await page.waitForSelector('#play-viewport')).contentFrame() : page.mainFrame();
  }
  const click = selector=>frame.locator(selector).first()[touch?'tap':'click']();
  const ready = ()=>frame.locator('.hand-tile[data-action]:enabled').first().waitFor();
  const shot = async name=>{
    if (process.env.MODE_SHOTS) await page.screenshot({path:process.env.MODE_SHOTS+'/'+name+'.png'});
  };
  const open = async ()=>{
    await ready();
    await click('#game-rail [data-cmd=scenario]');
    await frame.locator('.scenario-panel').waitFor();
    assert(await frame.locator('.dialog-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  };
  async function finishCrossing() {
    await click('.hand-tile.drawn[data-action]');
    await click('.call-btn.win');
    await frame.locator('#dialog[open] .score-primary[data-action]').waitFor();
    // A slow worker must not leave the old, now consumed Next action in
    // reach. Keep its message in flight while checking the rack.
    await frame.evaluate(()=>{
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function(message,...args) {
        if (message.method !== 'act') return send.call(this,message,...args);
        Worker.prototype.postMessage = send;
        window.releaseNext = ()=>send.call(this,message,...args);
      };
    });
    await click('#dialog .score-primary[data-action]');
    await frame.waitForFunction(()=>window.releaseNext && !document.querySelector('#dialog[open]'));
    assert.equal(await frame.locator('#rack [data-cmd=result]:enabled').count(),0);
    await frame.evaluate(()=>window.releaseNext());
    await frame.locator('.score-final .standings').waitFor();
  }
  async function receipt(status,earned,total) {
    const reward = frame.locator('[data-challenge-result='+status+'] .challenge-reward');
    const text = await reward.textContent();
    assert(text.endsWith('今回 '+(earned ? '＋'+earned : '0')+' pt　累計 '+total+' pt'),text);
    assert.doesNotMatch(text,/初クリア時|再クリア時/);
    const progress = (await saved()).progress;
    assert.equal(progress.recent.earned ?? 0,earned);
    assert.equal(progress.points ?? 0,total);
  }
  async function abandonRetry() {
    if (touch) {
      await click('[data-challenge-list]');
      assert(await frame.locator('[data-challenge-id=express]').isEnabled());
      await click('[data-challenge-id=crossing]');
      await click('[data-challenge-play]');
    } else await click('[data-challenge-retry]');
    await ready();
    await click('[data-cmd=table-menu]');
    const objectives = await frame.locator('.match-notices').innerText();
    assert.match(objectives,/三つの路線[\s\S]*三色同順[\s\S]*2巡以内[\s\S]*ドラ/);
    await click('.table-exit');
    await frame.locator('[data-challenge-resume]').waitFor();
    const suspended = await saved();
    assert(suspended.active.checkpoint);
    assert.equal(suspended.progress.pending,'crossing');
    assert(suspended.roster.grants.rin.playable);
    const ask = async()=>{
      await click('[data-challenge-abandon]');
      await frame.locator('dialog.challenge-abandon[open]').waitFor();
      assert(await frame.locator('[data-challenge-confirm-abandon]').isVisible());
    };
    await ask();
    await shot(touch?'phone-abandon':'abandon');
    if (touch) await click('[data-challenge-cancel]');
    else await page.keyboard.press('Escape');
    await frame.locator('dialog.challenge-abandon[open]').waitFor({state:'hidden'});
    assert.deepEqual(await saved(),suspended);
    await click('[data-challenge-resume]');
    await ready();
    assert.equal((await saved()).active.attemptId,suspended.active.attemptId);
    await click('[data-cmd=table-menu]');
    await click('.table-exit');
    await ask();
    const before = await saved();
    // No intermediate write may lose stars or a still-resumable hand.
    await frame.evaluate(k=>{
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function(name,value) {
        if (name === k) {
          Storage.prototype.setItem = save;
          throw new DOMException('Full','QuotaExceededError');
        }
        return save.call(this,name,value);
      };
    },key+'mode.stations');
    await click('[data-challenge-confirm-abandon]');
    await frame.locator('[data-mode-content] [role=alert]').waitFor();
    assert.deepEqual(await saved(),before);
    await click('[data-mode-content] button');
    await ask();
    await click('[data-challenge-confirm-abandon]');
    await frame.locator('[data-challenge-id=signal]').waitFor();
    const expected = {...before,active:null,progress:{records:before.progress.records,points:12}};
    assert.deepEqual(await saved(),expected);
    assert(await frame.locator('[data-challenge-id=express]').isEnabled());
    await click('[data-challenge-id=signal]');
    await click('[data-challenge-play]');
    await ready();
    assert.equal((await saved()).progress.pending,'signal');
    assert.deepEqual((await saved()).progress.records,expected.progress.records);
  }
  try {
    await page.addInitScript(k=>localStorage.setItem(k+'prefs',JSON.stringify({
      speed:2,muted:true,music:false,autoWin:false,noCalls:true,confirm:false,concise:true,
    })),key);
    await load(true);
    await click('[data-mode-id=stations]');
    assert(await frame.locator('[data-challenge-id=express]').isDisabled());
    assert.equal(await frame.locator('[data-challenge-id]').count(),5);
    await shot(touch?'phone-menu':'menu');
    await click('[data-challenge-id='+stage+']');
    await frame.locator('.challenge-scenario').waitFor();
    if (stage!=='transfer') assert.match(await frame.locator('.challenge-reward').innerText(),/初クリア時 10 pt/);
    await shot(stage+'-overview');
    await click('[data-challenge-play]');
    await open();
    await shot(stage);
    const panel = ()=>frame.locator('.scenario-panel');
    const faces = ()=>panel().locator('.scenario-tiles').evaluateAll(rows=>
      rows.map(row=>Array.from(row.querySelectorAll('[data-face]'),el=>el.dataset.face)));
    if (stage==='crossing') {
      assert.deepEqual(await faces(),[]);
      await click('#dialog [data-cmd=close]');
      await finishCrossing();
      assert.equal((await saved()).active.final.record.standings.find(p=>p.id===0).rank,1);
      await load();
      await click('.score-final [data-cmd=title]');
      await receipt('clear',10,10);
      const result = (await saved()).progress.records.crossing;
      assert.deepEqual(result,{attempts:1,clear:true,stars:[true,true,true]});
      await shot('clear');
      await click('[data-challenge-retry]');
      await ready();
      await finishCrossing();
      await click('.score-final [data-cmd=title]');
      await receipt('clear',2,12);
      await abandonRetry();
      await click('[data-cmd=table-menu]');
      await click('.table-exit');
      await click('[data-mode-home]');
      assert.equal(await frame.locator('#game-rail [data-cmd=scenario]').count(),0);
    } else if (stage==='signal') {
      const [hand,waits,next] = await faces();
      assert.equal(hand.length,13);
      assert.deepEqual(waits,['m2','m5','m8']);
      assert.equal(next.length,3);
      await click('#dialog [data-cmd=close]');
      await click('#game-rail [data-cmd=table-menu]');
      await click('#dialog [data-cmd=rules]');
      for (const label of ['入門','強い','majiang-ai']) assert((await frame.locator('.dialog-body').innerText()).includes(label));
      await click('#dialog [data-cmd=close]');
      assert.equal(await frame.locator('.hand-tile.drawn [data-face]').getAttribute('data-face'),'m8');
      await click('.hand-tile.drawn[data-action]');
      await finishHand(frame);
      const {hands} = (await saved()).active.final.record;
      assert(hands[0].wins.some(win=>win.winner===2 && win.loser===0));
      await click('.score-final [data-cmd=title]');
      await receipt('miss',0,0);
    } else {
      assert.equal((await faces())[0][0],'z6');
      await click('[data-exchange=z3]');
      await open();
      assert.equal((await faces())[0][0],'z3');
      assert.equal(await panel().locator('[data-exchange]').count(),0);
      assert((await panel().innerText()).includes('残り1回'));
      const forecast = await faces();
      await load();
      await open();
      assert.deepEqual(await faces(),forecast);
      assert.equal(await panel().locator('[data-exchange]').count(),0);
      await click('.scenario-panel summary');
      await click('[data-redeal]');
      await open();
      assert.equal(await panel().locator('[data-redeal]').count(),0);
      assert((await panel().innerText()).includes('使用済み'));
      await load();
      await open();
      assert((await panel().innerText()).includes('使用済み'));
    }
    for (const field of ['checkpoint','log','final']) assert.equal(await read(field),null);
    assert.deepEqual(errors,[]);
  } catch (err) {
    console.error(stage,errors,await frame?.locator('body').innerText({timeout:1200}).catch(()=>''));
    await shot('failed-'+stage);
    throw err;
  } finally { await page.close(); }
}

// A script can request a special deal without using the challenge UI. The host
// must still disclose it before dealing, including after leaving the prompt.
async function scriptNotice(browser,url) {
  const page = await browser.newPage({reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  try {
    await page.addInitScript(k=>localStorage.setItem(k+'prefs',JSON.stringify({
      speed:2,muted:true,music:false,confirm:false,concise:true,
    })),key);
    await page.route('**/tests/games/journey/journey.story*',route=>route.fulfill({
      contentType:'text/javascript',
      body:`export default ({matches})=> {
        if (matches.suspended) return matches.resume();
        return matches.play({format:'single',firstDealer:3,statistics:'none',
          cpu:Array(3).fill({engine:'practice'}),scenario:{
          hands:{0:'m1 m2 m3 m4 m5 m6 m7 m8 m9 p3 p4 s2 s2'.split(' '),
            3:'m1 m2 m3 p4 p6 p7 p8 s3 s4 s6 s7 s9 z2'.split(' ')},
          abilities:{0:{capacity:4,exchange:2,recharge:1},3:{capacity:1,exchange:1}},
          draws:['z1','p0','z3'],reveal:{next:3},favor:{player:1,tiles:['m1','m2'],uses:2,chance:0.6}
        }},{chapter:2});
      }`
    }));
    const saved = ()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).active,key+'mode.story');
    await page.goto(url+'?game=journey');
    const start = page.locator('[data-mode-id=story]').first();
    await start.click();
    await page.locator('[data-special-back]').waitFor();
    assert((await page.locator('.mode-special').innerText()).includes('下家のツモ優遇'));
    const planned = await saved();
    assert.equal(planned.checkpoint,null);
    await page.locator('[data-special-back]').click();
    await start.click();
    await page.locator('[data-special-play]').click();
    await page.waitForFunction(()=>document.querySelector('#table-fx .actor-3 .call-stroke')?.textContent === '交換');
    const forecast = async ()=>{
      await page.locator('.hand-tile[data-action]:enabled').first().waitFor();
      await page.locator('#game-rail [data-cmd=scenario]').click();
      await page.locator('.scenario-tiles').waitFor();
      return page.locator('.scenario-tiles [data-face]').evaluateAll(a=>a.map(el=>el.dataset.face));
    };
    const first = await forecast();
    assert.equal(first.length,3);
    assert.equal(first[0],'z3');
    const panel = page.locator('.scenario-panel');
    assert((await panel.innerText()).includes('能力残量 4 / 4'));
    assert((await panel.innerText()).includes('能力残量 0 / 1'));
    await panel.locator('[data-exchange=m1]').click();
    const after = await forecast();
    assert.equal(after[0],'m1');
    assert((await panel.innerText()).includes('能力残量 2 / 4'));
    assert.equal(await panel.locator('[data-exchange]').count(),0);
    const dealt = await saved();
    assert.equal(dealt.attemptId,planned.attemptId);
    assert.equal(dealt.checkpoint.round.favorPlan.length,70);
    await page.reload();
    assert.deepEqual(await forecast(),after);
    assert((await panel.innerText()).includes('能力残量 2 / 4'));
    assert.equal(await panel.locator('[data-exchange]').count(),0);
    assert.deepEqual((await saved()).checkpoint.round,dealt.checkpoint.round);
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const type of [chromium,webkit]) {
    const browser = await type.launch();
    try {
      await scriptNotice(browser,url);
      for (const stage of ['crossing','signal','transfer']) await exercise(browser,url,stage,stage!=='crossing' || type===webkit);
      console.log(type.name()+': challenge completion, abandonment, ron, disclosures, exchange and redeal passed');
    } finally { await browser.close(); }
  }
},()=>{
  // Isolate the reward checks from the published demo's progress data.
  const registry = readGames(true);
  const stages = registry.games.journey.modes.find(m=>m.id==='stations').challenges;
  for (const s of stages.filter(s=>['crossing','signal'].includes(s.id))) {
    s.reward = {...s.reward,points:10};
    s.repeatReward = {points:2};
  }
  return registry;
});
