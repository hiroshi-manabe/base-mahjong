// Exercise both builds on the same origin, including the GitHub Pages subpath.
// Test the staged Pages bundle when present. A main-only local build
// can also run this suite without changing its release directory.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { chromium, webkit } from 'playwright';
import { buildGallery } from '../scripts/build-gallery.mjs';
import { root, readGames, readGallery } from '../scripts/game-files.mjs';
import { entries } from '../gallery/entries.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import pkg from '../package.json' with { type:'json' };

const ids = ['journey','slate','voltage','atelier','artwork'];
const walkthrough = 'https://github.com/hiroshi-manabe/base-mahjong/blob/v'+pkg.version+'/docs/first-game.md';
const {games} = readGallery(ids);
const main = readGames().games;
const draft = readGames(true).games;
const prefix = 'base-mahjong.demo.';
function save(game) {
  const cast = game.players.slice(0,4);
  return {...presentationCheckpoint(),version:2,gameId:game.id,decisions:[],
    lineup:cast.map(p=>p.id),names:cast.map((p,i)=>i?p.name:'あなた')};
}

async function check(browser,url,touch) {
  const gallery = url+'demo/';
  const page = await browser.newPage({viewport:touch ? {width:375,height:502} : {width:1220,height:714},
    reducedMotion:'reduce',isMobile:touch,hasTouch:touch});
  const faults=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{ console.error(e.message); faults.push(e.message); });
  page.on('response',r=>{if (r.status()>=400) { console.error(r.status(),r.url()); faults.push([r.status(),r.url()]); }});
  const press = loc=>touch ? loc.tap() : loc.click();
  const publicSaves = Object.fromEntries([...Object.values(main),draft.journey]
    .map(g=>[g.prefix+'checkpoint',JSON.stringify(save(g))]));
  const gameFrame = async id => {
    const f = touch || games[id]?.table.resolution ? await touchViewport(page) : page.mainFrame();
    await f.locator('body[data-game="'+id+'"] #foyer button').first().waitFor();
    return f;
  };
  const fits = async () => assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // Exercise real taps without making the build depend on GitHub or a tag
  // which is published only after these checks pass.
  await page.route(walkthrough,route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  const create = scope=>scope.getByRole('link',{name:'麻雀ゲームを作る',exact:true});
  async function openWalkthrough(scope) {
    const link = create(scope);
    assert.equal(await link.getAttribute('href'),walkthrough);
    assert((await link.boundingBox()).height>=44);
    await press(link);
    await page.waitForURL(walkthrough);
  }
  await page.goto(gallery+'guide.html#journey');
  await fits();
  await openWalkthrough(page.locator('.note:target'));
  await page.goto(gallery);
  await openWalkthrough(page.locator('header'));
  await page.unroute(walkthrough);
  await page.goto(gallery);
  await page.evaluate(({publicSaves,prefix,ids})=>{
    Object.assign(localStorage,publicSaves);
    localStorage.setItem('base-mahjong.game','tsukikage');
    for(const id of ids) localStorage.setItem(prefix+id+'.v1.prefs',JSON.stringify({
      muted:true,confirm:false,speed:2,concise:true,music:false,noCalls:true,
    }));
  },{publicSaves,prefix,ids});
  await fits();
  await page.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
  assert.equal(await page.locator('main a[href^="./play/"]').count(),ids.length);
  await press(page.locator('header .nav-link'));
  await page.locator('.guide').waitFor();
  assert.equal(await page.locator('details').count(),ids.length);
  for (const id of ids) {
    const note = page.locator('.note#'+id);
    assert.equal(await create(note).getAttribute('href'),walkthrough);
    assert.equal(await note.locator('a.board').getAttribute('href'),'./play/?game='+id);
    assert.equal(await note.getByRole('link',{name:'デモ一覧へ'}).getAttribute('href'),'./#'+id);
  }
  await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));
  await fits();
  await press(page.locator('header .nav-link'));
  for (const id of ids) {
    await press(page.locator('#'+id+' a[href^="./play/"]'));
    let f = await gameFrame(id);
    assert.equal(await f.locator('.work-switch a').count(),1);
    if (games[id].table.resolution) {
      const text = f.locator('body[data-ui-ready] .work-switch a bm-word[data-ui-art] bm-source');
      assert.equal(await text.textContent(),'デモ一覧');
    }
    assert.equal(await f.locator('#foyer [data-cmd=resume]:enabled').count(),0,id+' read a different save');
    // Demos inherit direct entry. Custom title and text artwork must still
    // allow editing, and the player's portrait can match a CPU opponent.
    const alias = '名人' + (ids.indexOf(id)+1) + 'あいうえお';
    await press(f.locator('#foyer [data-cmd=choose]').first());
    await press(f.locator('[data-pick="0"]'));
    await press(f.locator('#dialog [data-edit-player-name]'));
    const editor = f.locator('dialog.name-editor');
    assert.equal(await editor.locator('input').inputValue(),'');
    await editor.locator('input').fill(alias);
    await press(editor.locator('[type=submit]'));
    await editor.waitFor({state:'detached'});
    assert.equal(await f.locator('[data-pick="0"] .player-alias').textContent(),alias);
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).playerName,games[id].prefix+'prefs'),alias);
    const key = games[id].prefix+'checkpoint';
    const checkpoint = save(games[id]);
    checkpoint.names[0] = '前局の名前その一';
    checkpoint.lineup[0] = checkpoint.lineup[1];
    await page.evaluate(([key,save])=>localStorage.setItem(key,JSON.stringify(save)),[key,checkpoint]);
    await page.reload();
    f = await gameFrame(id);
    await press(f.locator('#foyer [data-cmd=resume]'));
    const drawn = f.locator('.hand-tile.drawn[data-action]:enabled');
    await drawn.waitFor();
    if (id === 'slate') {
      const button = f.locator('[aria-controls=slate-score-differences]');
      await press(button);
      const seat = f.locator('#slate-score-differences div').first().locator('span').first();
      assert((await seat.textContent()).includes(checkpoint.names[0]));
      assert(await seat.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await press(button);
    }
    await press(drawn);
    await f.locator('.river-anchor.seat-0 [data-face]').first().waitFor();
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).decisions.length>0,key);
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).names[0],key),checkpoint.names[0]);
    await page.reload();
    f = await gameFrame(id);
    await press(f.locator('.work-switch a'));
    await page.waitForURL(gallery+'#'+id);
    await fits();
  }
  // A real mode writes session and progress data alongside free play.
  await page.goto(gallery+'play/?game=journey');
  const f = await gameFrame('journey');
  await press(f.locator('[data-mode-id=stations]'));
  await press(f.locator('[data-challenge-id=crossing]'));
  await press(f.locator('[data-challenge-play]'));
  await f.locator('.hand-tile.drawn[data-action]:enabled').waitFor();
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.active,prefix+'journey.v1.mode.stations');
  assert(await page.evaluate(k=>!!sessionStorage.getItem(k),prefix+'journey.v1.modeRoute'));
  await page.goto(gallery+'play/?game=base');
  await page.waitForURL(gallery);
  await page.goto(gallery+'play/?game=atelier');
  const stats = await gameFrame('atelier');
  await press(stats.locator('#foyer [data-cmd=stats]'));
  await stats.locator('.stat-body').waitFor();
  await page.waitForFunction(async key=>(await indexedDB.databases()).some(d=>d.name===key),prefix+'stats.atelier');
  assert(await page.evaluate(async k=>(await indexedDB.databases()).every(db=>db.name.startsWith(k)),prefix));
  assert.deepEqual(await page.evaluate(k=>Object.fromEntries(Object.entries(localStorage)
    .filter(([name])=>!name.startsWith(k))),prefix),{...publicSaves,'base-mahjong.game':'tsukikage'});
  await page.goto(url);
  const returned = await gameFrame('tsukikage');
  assert.equal(await returned.locator('.work-switch a').count(),2);
  assert(await returned.locator('[data-cmd=resume]').isEnabled());
  // A missing image can return the preview server's HTML fallback with HTTP 200.
  // Check the URLs consumed by the built stylesheet and decode each resource.
  async function backgrounds(selector, paths) {
    const urls = await returned.locator(selector).first().evaluate(el =>
      [...getComputedStyle(el).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map(m=>m[1]));
    assert.deepEqual(urls,paths.map(path=>new URL(path,url).href),selector);
    await returned.evaluate(urls=>Promise.all(urls.map(src=>{
      const image = new Image();
      image.src = src;
      return image.decode();
    })),urls);
  }
  await backgrounds('.moon-landscape',['art/fox-host.webp','games/tsukikage/preview.webp']);
  await press(returned.locator('#foyer [data-cmd=choose]'));
  await backgrounds('.moon-room',['art/moon-lake.webp']);
  await press(returned.locator('[data-randomize]'));
  await backgrounds('.moon-seats button > i',['art/brocade-table.webp']);
  assert.deepEqual(faults,[]);
  console.log(browser.browserType().name(), 'gallery links, five playable tables, challenge, save isolation and return passed');
  await page.close();
}

const site = mkdtempSync(join(tmpdir(),'bm-gallery-'));
let server;
try {
  assert.deepEqual(Object.keys(entries),ids);
  cpSync(join(root,'dist'),site,{recursive:true,filter:path=>path.split('/').at(-1)!=='conversations'});
  if (!existsSync(join(site,'demo'))) {
    assert(!process.env.GITHUB_ACTIONS, 'The Pages build must include the demo gallery');
    await buildGallery(site);
  }
  const demo = join(site,'demo');
  for (const file of ['LICENSE','third_party/SourceHan-OFL.txt','third_party/mahjong-tiles-LICENSE.txt',
    'third_party/notices.md','index.html','guide.html'])
    assert(existsSync(join(demo,file)),file);
  assert(!existsSync(join(demo,'play/tests')));
  assert.deepEqual(readdirSync(join(demo,'play/games')).sort(),[...ids].sort());
  assert.deepEqual(readdirSync(join(demo,'play/audio/calls')).sort(),
    ['female-1.mp3','female-2.mp3','male-1.mp3','male-2.mp3']);
  server = await preview({base:'/base-mahjong/',build:{outDir:site},preview:{host:'127.0.0.1',port:0},logLevel:'error'});
  for (const name of (process.env.BROWSERS||'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try { await check(browser,server.resolvedUrls.local[0],name==='webkit'); }
    finally { await browser.close(); }
  }
} finally {
  await server?.close();
  rmSync(site,{recursive:true,force:true});
}
