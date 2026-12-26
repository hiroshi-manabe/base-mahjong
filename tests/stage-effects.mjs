import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';

async function check(engine, url, viewport) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({viewport, reducedMotion:'no-preference'});
    const errors = [];
    page.on('pageerror', err=>errors.push(err.message));
    page.setDefaultTimeout(20000);
    await page.goto(url+'?game=atelier');
    for (const selector of ['#foyer [data-cmd=choose]', 'input[value=single]', '[data-shuffle]', '[data-cmd=sit]'])
      await page.locator(selector).first().click();
    await page.locator('.stage-indicator .stage-dora-gold').waitFor();
    // A legal call may be offered before the first self draw.
    await page.locator('.hand-tile:enabled[data-action], .call-btn[data-action]').first().waitFor();
    await page.locator('#table[data-stick-image]').waitFor();
    const observed = await page.evaluate(async () => {
      const fx = await import('/src/table-effects.js');
      const $ = q=>document.querySelector(q);
      const players = ['a','b','c','d'].map((characterId,id)=>({id,characterId,name:characterId,wind:'東南西北'[id]}));
      const events = [];
      async function portrait(promise) {
        const layer = $('.stage-cutin');
        const box = layer?.querySelector('.stage-picture').getBoundingClientRect();
        events.push([layer?.dataset.layout,layer?.dataset.pose,layer?.dataset.seat,
          layer ? box.width>0 && box.height>0 && layer.inert : false, $('.seat-announcement')?.textContent]);
        fx.clearEffects();
        await promise;
        if ($('.stage-cutin, .seat-announcement')) throw Error('incomplete beat cleanup');
      }
      await portrait(fx.playTableEvent({event:{type:'pon',player:1},players}));
      await portrait(fx.playTableEvent({event:{type:'riichi',player:2},players}));
      for (const han of [1,5,13])
        await portrait(fx.showWinSource({players,result:{winner:0,han,fu:30,yaku:[],hand:['m1']}}));
      await portrait(fx.playTableEvent({event:{type:'pon',player:3},players},null,165,true));
      const indicator = $('#felt .dora-line .mj-tile');
      const second = indicator.cloneNode(true);
      indicator.after(second);
      const before = second.getBoundingClientRect();
      const pending = fx.playTableEvent({event:{type:'dora'},dora:['m1','m1']});
      const dora = [
        $('#felt .stage-dora-gold') === second,
        $('.stage-indicator .stage-dora-gold').getBoundingClientRect().width > before.width,
        second.getBoundingClientRect().width === before.width,
      ];
      fx.clearEffects();
      await pending;
      dora.push(!$('.stage-indicator, .stage-dora-gold'));
      second.remove();
      const anchor = document.createElement('div');
      anchor.className = 'bet-anchor seat-2';
      anchor.innerHTML = '<i class="stick bet"></i>';
      $('.compass-face').prepend(anchor);
      const payment = fx.confirmStick(2,false);
      const stick = anchor.firstChild;
      const skin = [getComputedStyle(stick,'::before').backgroundImage.includes('stick.svg'),
        !!stick.getAnimations().length,getComputedStyle(stick).boxShadow.includes('233, 200, 101')];
      fx.clearEffects();
      await payment;
      anchor.remove();
      return {events,dora,skin};
    });
    assert.deepEqual(observed.events, [
      ['seat','call','1',true,'ポン'], ['banner','riichi','2',true,'立直'],
      [undefined,undefined,undefined,false,undefined], ['banner','win','0',true,undefined],
      ['full','yakuman','0',true,undefined], [undefined,undefined,undefined,false,'ポン'],
    ]);
    assert.deepEqual(observed.dora,[true,true,true,true]);
    assert.deepEqual(observed.skin,[true,true,true]);
    assert.deepEqual(errors,[]);
    console.log(engine.name()+' '+viewport.width+'px: stage portraits, stick and dora OK');
  } finally { await browser.close(); }
}

await withGames(async url=>{
  const engines = (process.env.BROWSERS || 'chromium,webkit').split(',');
  if (engines.includes('chromium')) await check(chromium,url,{width:1260,height:740});
  if (engines.includes('webkit')) await check(webkit,url,{width:375,height:520});
});
