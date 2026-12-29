// Check a creator's single production game without touching dist/ or player data.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, firefox, webkit } from 'playwright';
import { build, preview } from 'vite';
import { configFor } from '../vite.config.js';
import { formatsFor, policyIds } from '../src/games/formats.js';
import { modeKey } from '../src/games/roster.js';
import { readDeployment } from './game-deployment.mjs';
import { root } from './game-files.mjs';
import { registeredStories } from './story-compiler.mjs';

export async function checkSource(registry) {
  const scripts = registeredStories(registry,root);
  for (const script of scripts.values()) await script.compile();
  return scripts.size;
}

async function start({frame,format}) {
  const choose = frame.locator('#foyer [data-cmd=choose]:visible').first();
  if (!await choose.count()) {
    const quick = frame.locator('#foyer [data-cmd=quick]:visible').first();
    if (!await quick.count()) throw Error('No free-play control on the title. Supply --entry <file.mjs>.');
    return quick.click();
  }
  await choose.click();
  const sit = frame.locator('#foyer [data-cmd=sit]');
  await sit.waitFor();
  const players = frame.locator('input[name=players]');
  if (await players.count()) {
    const value = format === 'sanma' ? 3 : 4;
    await frame.locator('input[name=players][value="'+value+'"]').check();
  }
  await sit.click();
}

export async function resume({frame}) {
  const home = frame.locator('#foyer');
  await home.locator('button:visible').first().waitFor();
  const direct = home.locator('[data-cmd=resume]:enabled:visible').first();
  if (await direct.count()) return direct.click();
  const toggle = home.locator('[aria-controls=art-drawer][aria-expanded=false]:visible');
  const nested = home.locator('#art-drawer [data-cmd=resume]:enabled');
  if (await nested.count() && await toggle.count()) {
    await toggle.click();
    return nested.click();
  }
  throw Error('No enabled resume control on the title or in its menu. Supply a resume function with --entry <file.mjs>.');
}

// Request diagnostics only in the isolated browser. Do not copy hands,
// checkpoints or legal choices into the report. Each worker starts a new
// set of counters, so keep the last snapshot on each side of the reload.
function inspectCPU() {
  const send = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function(message,...args) {
    if (message?.method === 'start' && message.options) {
      message = {...message,options:{...message.options,inspectCPU:true}};
      this.addEventListener('message',({data})=>{
        if (data?.state?.cpuDiagnostics) window.checkGameCPU = data.state.cpuDiagnostics;
      });
    }
    return send.call(this,message,...args);
  };
}

export function checkPolicies(ids,rows) {
  const reasons = {
    load:'could not load the module', export:'expected a decide or default function export',
    exception:'policy threw an exception', worker:'worker communication failed', timeout:'timed out',
  };
  const errors = new Set(), seats = new Map(), unused = new Set(ids);
  for (const {player,engine,calls,invalid,failure} of rows) {
    const seat = 'CPU '+engine+' (player '+player+')';
    unused.delete(engine);
    seats.set(seat,calls>0 || seats.get(seat));
    if (failure) errors.add(seat+' fell back: '+(reasons[failure] ?? failure));
    if (invalid) errors.add(seat+' used a fallback action: expected a legal action ID');
  }
  if (errors.size) throw Error([...errors].join('\n'));
  return [
    ...Array.from(seats,([seat,called])=>seat+(called ? ' checked' : ' unverified (no decisions)')),
    ...Array.from(unused,id=>'CPU '+id+' unverified (not seated)'),
  ];
}

const draw = '.hand-tile.drawn[data-action]:enabled';
const river = '.river-anchor.seat-0 [data-face]';

async function turn(frame,keys) {
  // A player can be offered calls before either draw. Do not take one and
  // turn this into a 10-tile hand, or inspect the previous discard button.
  const pass = frame.locator('.call-btn.pass');
  const drawn = frame.locator(draw);
  const result = frame.locator('#rack [data-cmd=result],dialog[open] .score-primary');
  for (;;) {
    await drawn.or(pass).or(result).first().waitFor();
    if (await drawn.isVisible()) break;
    if (await result.first().isVisible()) return null;
    // The worker consumes a pass asynchronously. Wait for this specific
    // button to leave, even if the next player's tile also offers a call.
    const button = await pass.elementHandle();
    await pass.click();
    await button.waitForElementState('hidden');
  }
  return frame.evaluate(({keys,river})=>{
    const read = k=>JSON.parse(localStorage.getItem(k));
    const save = read(keys[0]) ?? keys.slice(1).map(k=>read(k)?.active?.checkpoint).find(Boolean);
    if (!save) throw Error('No checkpoint saved for this game');
    const faces = selector=>Array.from(document.querySelectorAll(selector), el=>el.dataset.face);
    return {
      game:save.gameId, rules:save.rules, lineup:save.lineup, decisions:save.decisions.length,
      sanma:!!document.querySelector('#felt[data-sanma]'),
      names:Array.from(document.querySelectorAll('.nameplate .seat-name'),el=>el.textContent),
      hand:faces('.hand-tile [data-face]'), river:faces(river),
    };
  },{keys,river});
}

async function play(browser,url,game,format,{start:enter=start,resume:reload=resume},audit) {
  const keys = [game.prefix+'checkpoint',...(game.modes ?? []).map(mode=>modeKey(game,mode.id))];
  // Keep a called discard visible in its original river. Never supply a
  // checkpoint, roster, deck, player count or discard confirmation policy.
  const prefs = {muted:true,concise:true,speed:2,noCalls:true,showCalledDiscards:true};
  const page = await browser.newPage({
    viewport:{width:1280,height:720}, reducedMotion:'reduce',
    storageState:{cookies:[],origins:[{origin:new URL(url).origin,
      localStorage:[{name:game.prefix+'prefs',value:JSON.stringify(prefs)}]}]},
  });
  page.setDefaultNavigationTimeout(60000);
  if (audit) await page.addInitScript(inspectCPU);
  async function readCPU(frame) {
    if (audit) audit.rows.push(...await frame.evaluate(()=>window.checkGameCPU ?? []));
  }
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',res=>{if (res.status()>=400) errors.push(res.status()+' '+res.url());});
  async function documentFrame() {
    const viewport = page.locator('#play-viewport');
    const frame = await viewport.count() ? await (await viewport.elementHandle()).contentFrame() : page.mainFrame();
    await frame.locator('body[data-game="'+game.id+'"]').waitFor({state:'attached'});
    return frame;
  }
  try {
    await page.goto(url);
    let frame = await documentFrame();
    await frame.locator('#foyer button:visible').first().waitFor();
    assert.equal(await frame.locator('.work-switch').count(),0);
    await enter({page,frame,format});
    const first = await turn(frame,keys);
    await readCPU(frame);
    if (!first) return false;
    assert.equal(first.game,game.id);
    assert.equal(first.sanma,format==='sanma');
    assert.equal(!!first.rules.sanma,first.sanma);
    assert.equal(first.lineup.length,first.sanma ? 3 : 4);
    assert.equal(first.hand.length,14);
    assert.deepEqual(first.river,[]);

    const drawn = frame.locator(draw);
    await drawn.click();
    if (await frame.locator(draw+'.selected').count()) {
      const confirm = frame.locator('[data-confirm-discard]:enabled');
      await (await confirm.count() ? confirm : drawn).click();
    }
    await frame.locator(river).first().waitFor({state:'attached'});
    const next = await turn(frame,keys);
    await readCPU(frame);
    if (!next) return false;
    assert.deepEqual(next.river,[first.hand.at(-1)]);
    assert(next.decisions > first.decisions,'The first discard was not saved');
    await page.reload();
    frame = await documentFrame();
    await reload({page,frame,format});
    const restored = await turn(frame,keys);
    await readCPU(frame);
    assert.deepEqual(restored,next,'Reload changed the saved turn');
    return true;
  } finally {
    await page.close();
    // A failed module request can also produce a generic HTTP error.
    // Prefer the engine and player diagnosis if both are available.
    if (audit) audit.report = checkPolicies(audit.ids,audit.rows);
    assert.deepEqual(errors,[],'Browser errors or missing assets: '+errors.join(', '));
  }
}

export async function checkTurn(browser,url,game,format,entry={}) {
  // An actual win or abortive draw can end a random hand before our second
  // draw. Retry only that case. Never retry a browser or assertion failure.
  const policies = policyIds(game,format==='sanma');
  const audit = policies.length ? {ids:policies,rows:[]} : null;
  for (let i=0;i<3;i++) {
    if (await play(browser,url,game,format,entry,audit)) {
      for (const line of audit?.report ?? []) console.log('  '+line);
      return;
    }
  }
  throw Error('Three hands ended before the second draw');
}

async function checkGame(id,{source,entry,format}) {
  const registry = readDeployment({games:[id]});
  const game = registry.games[id];
  const scripts = await checkSource(registry);
  console.log(id+' registered, declared assets checked, '+scripts+' .story file(s) compiled');
  if (source) {
    if (game.cpuPolicies?.length) console.log('CPU modules were not run. Omit --source to check policies during play.');
    return;
  }
  if (format && !formatsFor(game).includes(format)) throw Error('Unsupported format '+format);
  const route = entry ? await import(pathToFileURL(resolve(entry))) : {};
  if (entry && typeof route.start !== 'function') throw Error('Expected an exported start function in '+entry);
  const outDir = await mkdtemp(join(tmpdir(),'mahjong-check-'));
  let server;
  try {
    const config = {configFile:false,...configFor(()=>registry),logLevel:'error',build:{outDir,copyPublicDir:false}};
    await build(config);
    server = await preview({...config,base:'/play/',preview:{host:'127.0.0.1',port:0}});
    console.log(id+' standalone build passed');
    for (const name of (process.env.BROWSERS ?? 'chromium').split(',').map(s=>s.trim())) {
      const engine = {chromium,firefox,webkit}[name];
      if (!engine?.launch) throw Error('Unknown browser '+name);
      const browser = await engine.launch();
      try {
        for (const table of format ? [format] : formatsFor(game)) {
          console.log(id+' '+name+' '+table);
          await checkTurn(browser,server.resolvedUrls.local[0],game,table,route);
          console.log('  start, discard, save and resume passed');
        }
      } finally { await browser.close(); }
    }
  } finally {
    await server?.close();
    await rm(outDir,{recursive:true,force:true});
  }
}

if (import.meta.main) {
  try {
    const {values,positionals} = parseArgs({allowPositionals:true,options:{
      source:{type:'boolean'},entry:{type:'string'},format:{type:'string'},
    }});
    if (positionals.length!==1 || values.source && (values.format || values.entry))
      throw Error('Usage: npm run check-game -- <id> [--source | [--entry <file.mjs>] [--format sanma|yonma]]');
    await checkGame(positionals[0],values);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
