// Exercise the actual title, story renderer, chapter tables and guest book.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames, finishHand } from './framework-server.mjs';

const {prefix} = readGames().games.base;

async function exercise(browser,url,touch) {
  const page = await browser.newPage({viewport:touch ? {width:375,height:502} : {width:1200,height:710},
    hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  const read = field=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),prefix+field);
  const story = ()=>read('mode.story');
  let frame;
  async function open(reload=false) {
    if (reload) await page.reload();
    else await page.goto(url+'?game=base');
    frame = touch ? await (await page.waitForSelector('#play-viewport')).contentFrame() : page.mainFrame();
  }
  const click = selector=>frame.locator(selector).first().click();
  const choose = text=>frame.locator('.story-choices button').filter({hasText:text}).click();
  const home = ()=>click('[data-mode-home]');
  const enter = ()=>click('#foyer [data-mode-id=story]');
  const shot = async name=>{
    if (process.env.STORY_SHOTS) await page.screenshot({path:process.env.STORY_SHOTS+'/'+(touch?'phone':'desktop')+'-'+name+'.png'});
  };
  async function scene(title,id,face='normal') {
    await frame.locator('.story-heading h2').filter({hasText:title}).waitFor();
    const actor = frame.locator('[data-story-actor="'+id+'"][data-face="'+face+'"] img');
    await actor.waitFor();
    await actor.evaluate(img=>img.decode());
    assert(await frame.locator('.story-scroll').evaluate(el=>el.scrollHeight <= el.clientHeight+1 &&
      el.scrollWidth <= el.clientWidth+1 && el.querySelector('.story-choices button').getBoundingClientRect().bottom <= innerHeight));
  }
  async function book(unlocked) {
    const footer = frame.locator('#foyer [data-guest-book]');
    await footer.waitFor();
    assert(await footer.evaluate(button=>button.getBoundingClientRect().bottom<=innerHeight),
      'the story button must leave the roster link in view');
    await click('[data-guest-book]');
    const dlg = frame.getByRole('dialog',{name:'雀士一覧'});
    assert.equal(await dlg.locator('[data-candidate]').count(),16+unlocked);
    assert.equal(await dlg.locator('[data-silhouette]').count(),2-unlocked);
    if (unlocked) {
      await dlg.locator('[data-candidate="'+(16+unlocked)+'"]').click();
      assert.match(await dlg.innerText(),unlocked===1 ? /速攻特化/ : /逆転志向/);
    }
    const controls = dlg.locator('nav[aria-label="場面"]');
    assert(await controls.evaluate(el=>{
      const r = el.getBoundingClientRect();
      return r.width>0 && r.top>=0 && r.bottom<=innerHeight &&
        el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }), 'portrait controls must fit inside the guest book');
    await shot('book-'+unlocked);
    await click('#dialog [data-cmd=close]');
  }
  const resume = async (lineup,format)=>{
    await frame.locator('.hand-tile[data-action]:enabled,.call-btn[data-action]:enabled').first().waitFor();
    const {active} = await story();
    assert.deepEqual(active.lineup,lineup);
    assert.equal(active.checkpoint.names[0],'七星');
    assert.equal(active.rules.length,format);
    assert.equal(active.statistics,'separate');
    await click('[data-cmd=table-menu]');
    await click('.table-exit');
    await frame.locator('[data-story-resume]').waitFor();
    return active.attemptId;
  };
  // Start each actual table. Supply controlled final standings at the session
  // boundary so that both sides of the two rank cutoffs are deterministic.
  async function result(rank) {
    await frame.evaluate(async rank=>{
      const {game} = await import('/src/games/catalog.js');
      const {modeSession} = await import('/src/games/mode-session.js');
      const session = modeSession(game,game.modes.find(m=>m.id==='story'),localStorage);
      const {checkpoint:{gameId,lineup,names,rules,record}} = session.active;
      const ids = [1,2,3];
      ids.splice(rank-1,0,0);
      const standings = ids.map((id,i)=>({id,score:[37000,24000,21000,18000][i],rank:i+1,points:[47,4,-19,-32][i]}));
      if (!session.finish({phase:'finished',standings,record:{...record,gameId,lineup,names,rules,standings,
        date:Date.now(),legacy:false,partial:false}})) throw Error('Unable to prepare story result');
      session.confirm();
    },rank);
    await open(true);
    await frame.locator('.story-stage:not([data-story-resume])').waitFor();
    assert.equal((await story()).active,null);
  }
  try {
    await page.addInitScript(key=>{
      if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
        speed:2,muted:true,music:false,autoWin:true,noCalls:true,confirm:false,concise:true,playerName:'七星',
      }));
    },prefix+'prefs');
    await open();
    await book(0);
    await enter();
    await scene('いつもの卓','02');
    await shot('first');
    await choose('次へ');
    const saved = await story();
    await open(true);
    await scene('いつもの卓','02');
    assert.deepEqual(await story(),saved);
    await choose('次へ');
    await choose('一局打つ');
    const first = await resume(['01','02','03','04'],'single');
    await choose('対局を再開');
    await finishHand(frame);
    assert.equal((await story()).active.attemptId,first);
    await click('.score-final [data-cmd=title]');
    await scene('いつもの卓','17');
    assert.equal((await story()).progress.met17,true);
    await choose('次へ');
    await choose('第二章へ');
    await scene('挑戦者','17');
    await shot('second');
    await choose('一局打つ');
    const round2 = ()=>resume(['01','17','04','02'],'single');
    const failed = await round2();
    await result(3);
    await scene('挑戦者','17','happy');
    assert.deepEqual((await story()).roster.grants,{});
    await choose('もう一度打つ');
    assert.notEqual(await round2(),failed);
    await result(2);
    await scene('挑戦者','17','sad');
    assert.match(await frame.locator('.story-heading').innerText(),/17がフリー対局に参加/);
    await shot('unlocked');
    const won = await story();
    assert.equal(won.progress.cleared2,true);
    assert.deepEqual(won.roster.grants,{'17':{visible:true,playable:true,opponent:true}});
    await open(true);
    await scene('挑戦者','17','sad');
    assert.deepEqual(await story(),won);
    await home();
    await book(1);
    await enter();
    await choose('次へ');
    await choose('次へ');
    await choose('章を選ぶ');
    await choose('第三章');
    await scene('最後の一席','18');
    await shot('third');
    await choose('次へ');
    await choose('東風戦を打つ');
    const round3 = ()=>resume(['01','17','18','05'],'east');
    await round3();
    await result(2);
    assert.deepEqual((await story()).roster.grants,won.roster.grants);
    await choose('もう一度打つ');
    await round3();
    await result(1);
    await scene('最後の一席','18','sad');
    assert.equal((await story()).progress.cleared3,true);
    assert.match(await frame.locator('.story-heading').innerText(),/18がフリー対局に参加/);
    await choose('次へ');
    await choose('次へ');
    await choose('次へ');
    await choose('タイトルへ');
    await book(2);
    await open(true);
    await enter();
    await scene('17番目の雀士','18');
    assert.equal(await frame.locator('.story-choices button').count(),3);
    await shot('cleared');
    await choose('第一章');
    await scene('いつもの卓','02');
    assert.equal(await frame.locator('[data-story-actor]').count(),1);
    await home();
    await book(2);
    assert.equal(await read('checkpoint'),null);
    assert.equal(await read('final'),null);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),'Base story, rank thresholds, unlocks, resume and replay passed');
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit,firefox})[name].launch();
    try { await exercise(browser,url,name==='webkit'); }
    finally { await browser.close(); }
  }
});
