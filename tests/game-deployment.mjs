// Real standalone build under a subdirectory, then switcher policy checks
// against the two production games. Do not replace a prepared release.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { readDeployment } from '../scripts/game-deployment.mjs';
import { readDefinitions, root } from '../scripts/game-files.mjs';
import { checkTurn, resume } from '../scripts/check-game.mjs';
import { withGames } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';

const key = 'base-mahjong.game';

async function creator(browser,dir) {
  // Neither game has a count selector or a work switcher. Exercise both
  // documents and both confirmation steps with actual Playwright clicks.
  for (const format of ['sanma','yonma']) {
    const sanma = format==='sanma';
    const id = 'only-'+format;
    const game = {
      id,formatVersion:1,title:'試作',formats:{[format]:{}},
      players:(sanma ? ['a','b'] : ['a','b','c']).map(id=>({id,name:id})),
      screens:{title:{quick:'single'}},
      table:sanma ? {assists:{discard:'button'},resolution:{landscape:[1280,720]},orientation:'landscape'}
        : {assists:{discard:'repeat'}},
    };
    await mkdir(join(dir,id));
    if (sanma) {
      // Resume is supplied by the common toolbar inside a closed drawer.
      game.screens.title = {template:'artwork',landscape:{
        canvas:[1280,720],background:'./title.svg',tools:[1150,20,80,80],
        controls:[{command:'choose',label:'対局準備',rect:[640,320,320,90]}],
      }};
      await writeFile(join(dir,id,'title.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"/>');
    }
    await writeFile(join(dir,id,'game.json'),JSON.stringify(game));
    const registry = readDefinitions([relative(root,dir)],{ids:[id]});
    const entry = sanma ? {} : {
      async start({frame}) { await frame.locator('#foyer [data-cmd=quick]').click(); },
    };
    await withGames(url=>checkTurn(browser,url,registry.games[id],format,entry),()=>registry);
  }
}

async function authorDiagnostics(browser) {
  const page = await browser.newPage();
  try {
    await page.setContent('<div id="foyer"><button data-cmd="choose">準備</button></div>');
    await assert.rejects(resume({frame:page.mainFrame()}),/No enabled resume control.*--entry/);
  } finally { await page.close(); }

  const registry = readDefinitions(['tests/games'],{ids:['journey']});
  const game = registry.games.journey;
  game.formats = {yonma:{cpu:{engine:'practice'}}};
  await withGames(async url=>{
    const entry = {
      async start({page,frame}) {
        await page.route('**/tests/games/journey/practice.js*',route=>route.fulfill({
          contentType:'text/javascript',body:'export function choose(c) { return c.defaultAction }',
        }));
        await frame.locator('#foyer [data-cmd=choose]').click();
        await frame.locator('#foyer [data-cmd=sit]').click();
      },
    };
    await assert.rejects(checkTurn(browser,url,game,'yonma',entry),/CPU practice \(player [1-3]\) fell back: expected a decide/);
    await checkTurn(browser,url,game,'yonma');
  },()=>registry);
}

async function standalone(browser,dir) {
  const outDir = join(dir,'play');
  const config = {build:{outDir},logLevel:'error'};
  const file = join(dir,'deployment.json');
  const site = {title:'湖畔の卓',shortName:'湖畔',description:'月影だけの卓',loadingTitle:'湖の宿',
    loadingMessage:'準備中…',icon:'moon.svg',loadingLogo:'art/room-single.webp'};
  await writeFile(file,JSON.stringify({games:['tsukikage'],site}));
  const savedEnv = process.env.BM_DEPLOYMENT;
  process.env.BM_DEPLOYMENT = file;
  try { await build(config); }
  finally {
    if (savedEnv == null) delete process.env.BM_DEPLOYMENT;
    else process.env.BM_DEPLOYMENT = savedEnv;
  }
  const paths = await readdir(outDir,{recursive:true});
  assert(!paths.some(path=>/^(?:base\.svg|art\/base|audio\/music\/lounge|games\/base|assets\/base-|assets\/number-17|demo\/|conversations\/)/.test(path)));
  assert(paths.includes('audio/yaku-ja.mp3'));
  assert(paths.includes('audio/tsukikage/voice/fox.mp3'));
  assert(!paths.some(path=>path.startsWith('audio/calls/')));
  assert(paths.some(path=>path.startsWith('audio/yaku/') && path.endsWith('.mp3')));
  const html = await readFile(join(outDir,'index.html'),'utf8');
  assert(!html.includes('ベースと月影'));
  assert(html.includes('準備中…') && html.includes('湖の宿'));
  const server = await preview({...config,base:'/play/',preview:{host:'127.0.0.1',port:0}});
  const page = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:375,height:502},reducedMotion:'reduce'});
  const errors = [];
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{ if (r.status()>=400) errors.push(r.url()); });
  try {
    await page.addInitScript(key=>{
      if (window !== top) return;
      localStorage.setItem(key,'base');
      localStorage.setItem('base-mahjong.tsukikage.v1.prefs',JSON.stringify({muted:true,speed:2,concise:true}));
    },key);
    await page.goto(server.resolvedUrls.local[0]+'?game=base');
    const f = await touchViewport(page);
    assert.equal(await page.title(),site.title);
    assert.equal(await f.title(),site.title);
    assert.equal(await page.locator('meta[name=description]').getAttribute('content'),site.description);
    assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),'./moon.svg');
    assert.equal(await f.locator('.work-switch').count(),0);
    assert.equal(await f.locator('#foyer h1').innerText(),'月影麻雀');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'base');
    assert.match(await f.locator('#table-loading .loading-logo').getAttribute('style'),/room-single\.webp/);
    const manifest = await page.evaluate(async()=>await (await fetch('./manifest.webmanifest')).json());
    assert.equal(manifest.short_name,site.shortName);
    await f.locator('#foyer [data-cmd=credits]').click();
    const credits = await f.locator('dialog[open]').innerText();
    assert.match(credits,/VOICEVOX Nemo/);
    assert.match(credits,/月影麻雀（Tsukikage）[\s\S]*ImageGen[\s\S]*共通基盤/);
    await f.locator('dialog [data-cmd=close]').click();
    await f.locator('#foyer [data-cmd=choose]').click();
    await f.locator('#foyer [data-cmd=sit]').click();
    await f.locator('.opponent-hand').first().waitFor();
    assert.deepEqual(errors,[]);
  } finally {
    await page.close();
    await server.close();
  }
}

async function collection(browser,switcher) {
  const registry = readDeployment({games:['base','tsukikage'],defaultGame:'tsukikage',switcher});
  if (switcher) registry.games.base.switcher = false;
  await withGames(async url=>{
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    try {
      async function check(query,id,links) {
        await page.goto(url+query);
        await page.locator('body[data-game="'+id+'"] #foyer h1').waitFor();
        assert.equal(await page.locator('.work-switch a').count(),links);
      }
      await check('','tsukikage',switcher ? 2 : 0);
      await check('?game=base','base',0);
      await check('','tsukikage',switcher ? 2 : 0);
      await check('?game=unknown','tsukikage',switcher ? 2 : 0);
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),switcher?'tsukikage':null);
    } finally { await page.close(); }
  },()=>registry);
}

const dir = await mkdtemp(join(tmpdir(),'mahjong-deployment-'));
const browser = await chromium.launch();
try {
  await standalone(browser,dir);
  await creator(browser,dir);
  await authorDiagnostics(browser);
  for (const enabled of [false,true]) await collection(browser,enabled);
  console.log('Standalone title, installed icons, mobile gameplay and collection navigation passed');
} finally {
  await browser.close();
  await rm(dir,{recursive:true,force:true});
}
