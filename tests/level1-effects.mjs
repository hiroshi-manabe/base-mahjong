import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';

function observe() {
  if (window === top) return;
  const log = window.trial = { lights: [], offers: [], waits: [], counts: [], cutins: [] };
  const find = q => document.querySelector(q);
  new MutationObserver(records => {
    for (const record of records) for (const el of record.addedNodes) {
      if (el.matches?.('.source-light')) log.lights.push([el.dataset.kind,el.dataset.effect]);
      if (el.matches?.('.stage-cutin')) log.cutins.push(el.dataset.layout);
      if (el.matches?.('.public-waits') && el.closest('.score-draw-title'))
        log.waits.push([el.textContent, find('.nameplate .speaking')?.dataset.declaration]);
    }
    const offer = find('#rack .offer-glow');
    if (offer && find('.offer-spot')) log.offers.push(offer.textContent);
    const balances = [...document.querySelectorAll('.score-scene[data-counting] .payment-balance small [aria-hidden]')];
    if (balances.length === 4) log.counts.push(balances.map(el => Number(el.textContent.replaceAll(',',''))));
  }).observe(document, { childList:true, subtree:true });
}

async function run(url, engine) {
  const browser = await engine.launch();
  try {
    const compact = engine === webkit;
    const page = await browser.newPage({viewport:compact ? {width:375,height:590} : {width:1220,height:768}});
    page.setDefaultTimeout(17000);
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    await page.addInitScript(observe);
    async function visit(name, options='&level=1') {
      await page.goto(url+'tests/level2.html?game=atelier&scene='+name+options);
      const frame = await (await page.waitForSelector('#game')).contentFrame();
      await frame.waitForFunction(()=>document.querySelector('#rack [data-action]'));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      return frame;
    }
    let f = await visit('chankan');
    await f.waitForFunction(()=>window.trial.counts.length && !document.querySelector('[data-counting]'));
    const log = await f.evaluate(()=>window.trial);
    assert.deepEqual(log.lights,[['chankan','beam']]);
    assert(log.offers.includes('ロン'));
    assert.deepEqual(log.cutins,['banner']);
    for (const ns of log.counts) {
      assert.equal(ns.reduce((a,b)=>a+b),100000);
      assert(ns.every(n=>n%100===0));
    }
    assert.equal(await f.locator('.payment-route').textContent(),'北 → 東');
    assert.match(await f.locator('.delta[data-seat="0"] small').textContent(),/37,000/);
    await f.locator('[data-score=replay]').click();
    await f.locator('[data-score=skip]').click();
    await f.locator('.score-scene[data-show=settled]').waitFor();
    assert.equal(await f.locator('[data-counting], .offer-glow, .offer-spot, .stage-cutin').count(),0);
    assert.equal(await f.locator('.payment-route').count(),1);

    f = await visit('declaration','&level=1&playback=listen');
    await f.locator('.listen-preview').click();
    await f.waitForFunction(()=>window.trial.lights.length);
    assert.deepEqual(await f.evaluate(()=>window.trial.lights),[['ron','lightning']]);
    assert.equal(await f.locator('.bet-anchor .stick').count(),0);
    f = await visit('smallTsumo','&preset=halo');
    assert.equal(await page.locator('#level').inputValue(),'1');
    await f.waitForFunction(()=>window.trial.lights.length);
    assert.deepEqual(await f.evaluate(()=>window.trial.lights),[['tsumo','halo']]);
    f = await visit('yakumanRon','&level=1&playback=brief');
    await f.locator('.score-scene[data-show=settled]').waitFor();
    const brief = await f.evaluate(()=>window.trial);
    assert.deepEqual([brief.lights,brief.offers,brief.counts,brief.cutins],[[],[],[],[]]);

    f = await visit('draw');
    await f.locator('.score-scene[data-show=settled]').waitFor();
    assert.deepEqual(await f.evaluate(()=>window.trial.waits),[['待ち 五索','tenpai']]);
    assert.equal(await f.locator('.draw-account .public-waits').count(),1);
    assert.equal(await f.locator('.draw-reason .payment-route').textContent(),'東・南・西 → 北');
    await f.locator('[data-score=replay]').click();
    await f.locator('.score-scene[data-show=reading]').waitFor();
    assert.equal(await f.locator('.draw-account .public-waits').count(),0);
    await f.locator('[data-score=skip]').click();
    assert.equal(await f.locator('.draw-account .public-waits').count(),1);

    const dialogue = await f.evaluate(async () => {
      const {dialogueTrigger} = await import('/src/games/dialogue.js');
      const trigger = (player,tiles,riichi=false,characterId='a') => dialogueTrigger({
        players:[player,player].map(()=>({characterId,riichi,
          discards:tiles.map(tile=>({tile,tsumogiri:true}))})),
        dora:[],event:{type:'discard',player,tile:tiles.at(-1)},
      },()=>1) ?? null;
      return [trigger(1,['p0','p5','p5']),trigger(1,['z1','z1','z1','z1']),trigger(1,['z1','z2','z1']),
        trigger(1,['p5','p5','p0']),trigger(0,['z1','z1','z1']),trigger(1,['z1','z1','z1'],true),
        // B supplies only repeat. A missing dora cue must not fall through to repeat.
        trigger(1,['z1','z2','z1'],false,'b'),trigger(1,['p5','p5','p0'],false,'b')];
    });
    assert.deepEqual(dialogue,['repeat',null,'stall','dora',null,null,null,null]);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'Level 1 previews, payment counts, disclosure and repeat cue passed');
  } finally { await browser.close(); }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) await run(url,{chromium,webkit}[name]);
});
