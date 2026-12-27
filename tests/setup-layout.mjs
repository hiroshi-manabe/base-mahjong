// Draw the actual setup, preserve a selection through reorientation, and
// start the real match worker with the chosen opponent. No study assets.
import assert from 'node:assert/strict';
import { chromium, webkit, firefox } from 'playwright';
import { withGames, humanDealer } from './framework-server.mjs';
import { readGames } from '../scripts/game-files.mjs';
import { screens } from './fixtures/setup-layout.js';

const registry = readGames(true);
const game = registry.games['plain-table'];
game.formats = {yonma:{},sanma:{}};
game.screens = screens;
for (let i=1;i<=4;i++) game.players.push({id:'guest'+i,name:'雀士'+i});
game.players.push({id:'private',name:'個人用',avatarOnly:true});
game.players.push({id:'secret',name:'隠し',availability:{visibility:'hidden'}});

// The icon box can measure correctly even if the old, full-width plate
// still paints behind it. Compare pixels on both sides and at the icon.
async function checkBackPaint(page) {
  const samples = () => Promise.all([35,79,164].map(x=>
    page.screenshot({clip:{x:x-12,y:514,width:24,height:42}})));
  const visible = await samples();
  const hide = await page.addStyleTag({content:'[data-setup-part=back]{visibility:hidden}'});
  const hidden = await samples();
  await hide.evaluate(e=>e.remove());
  assert.deepEqual(visible.map((png,i)=>png.equals(hidden[i])),[true,false,true]);
}

async function check(browser,url) {
  const page = await browser.newPage({viewport:{width:1144,height:582},reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const find = selector=>page.locator(selector);
  const press = async selector=>{
    const button = find(selector);
    await button.waitFor();
    const {x,y,width,height}=await button.boundingBox();
    const cx=x+width/2, cy=y+height/2;
    await page.mouse.move(cx,cy,{steps:4});
    assert(await button.evaluate((e,[x,y])=>e.contains(document.elementFromPoint(x,y)),[cx,cy]),selector);
    await page.mouse.click(cx,cy);
  };
  const at = async (selector,rect)=>{
    const {x,y,width,height} = await find(selector).boundingBox();
    for (const [i,n] of [x,y,width,height].entries())
      assert(Math.abs(n-rect[i]) < .5,selector+' '+JSON.stringify([x,y,width,height]));
  };
  try {
    await humanDealer(page);
    await page.goto(url+'?game=plain-table');
    await press('#foyer [data-cmd=choose]');
    await find('.seat-scene[data-step=conditions]').waitFor();
    assert.equal(await find('[data-pick]').count(),0);
    const back = '[data-setup-part=back] button';
    await at(back,[20,508,188,55]);
    await at('[data-back-paint]',[54,510,50,52]);
    assert(await find('[data-back-paint] .icon[data-icon=exit] svg').isVisible());
    assert(!await find('[data-back-label]').isVisible());
    await checkBackPaint(page);
    await page.getByRole('button',{name:'タイトルへ',exact:true}).press('Enter');
    await press('#foyer [data-cmd=choose]');
    await at('[data-cmd=seating]',[490,470,164,58]);
    await press('[name=players][value="3"]');
    await press('[name=length][value=single]');
    await find('[name=length]:checked').press('Enter');
    await find('[data-step=seats]').waitFor();
    assert.equal(await find('[data-pick]').count(),3);
    assert.equal(await find('[name=length]:checked').inputValue(),'single');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.pick),'0');
    assert.equal(await find(back).getAttribute('aria-label'),'条件に戻る');
    await page.keyboard.press('Escape');
    await find('[data-step=conditions]').waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.cmd),'seating');
    await press('[name=players][value="4"]');
    await press('[name=length][value=single]');
    await press('[data-cmd=seating]');
    await find('[data-step=seats]').waitFor();
    await at('[data-lineup]',[539,94,578,398]);
    await at('[data-cmd=sit]',[884,508,233,55]);
    assert.equal(await find('[data-roster-id]').count(),8);
    await press('[name=players][value="3"]');
    assert.equal(await find('[data-pick]').count(),3);
    await press('[name=players][value="4"]');
    assert.equal(await find('[data-pick]').count(),4);
    await press('[name=length][value=single]');
    await press('[data-roster-id=a]');
    await find('.cast-scene').waitFor();
    assert.equal(await find('[data-candidate=a]').getAttribute('aria-pressed'),'true');
    await at('[data-confirm-pick]',[856,511,258,55]);
    const grid = find('.cast-scene .setup-grid');
    await grid.evaluate(e=>e.scrollTop=e.scrollHeight);
    await press('[data-candidate=guest4]');
    assert(await grid.evaluate(e=>e.scrollTop>0));
    await page.setViewportSize({width:506,height:900});
    await at('[data-confirm-pick]',[186,800,304,67]);
    assert.equal(await find('[data-candidate=guest4]').getAttribute('aria-pressed'),'true');
    await press('[data-confirm-pick]');
    assert.match(await find('[data-pick="1"]').innerText(),/雀士4/);
    await at('[data-lineup]',[22,273,462,224]);
    await at(back,[22,819,155,59]);
    assert(!await find('[data-back-paint]').isVisible());
    assert.equal(await find('[data-back-label]').innerText(),'条件に戻る');
    assert(await find('[data-back-label]').isVisible());
    await press('[data-cmd=conditions]');
    await at('[data-cmd=seating]',[180,632,146,60]);
    await press('[name=length][value=east]');
    await press('[name=length][value=single]');
    await press('[data-cmd=seating]');
    assert.match(await find('[data-pick="1"]').innerText(),/雀士4/);
    await page.setViewportSize({width:1144,height:582});
    await press('[data-pick="0"]');
    await press('[data-candidate=private]');
    await press('[data-confirm-pick]');
    await press('[data-cmd=sit]');
    await find('.hand-tile[data-action]').first().waitFor();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('base-mahjong.plain-table.v1.checkpoint')));
    assert.equal(saved.rules.length,'single');
    assert.deepEqual(saved.lineup.slice(0,2),['private','guest4']);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

async function touchBack(browser,url) {
  const page = await browser.newPage({viewport:{width:900,height:506},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  try {
    await page.goto(url+'?game=plain-table');
    const frame = page.frameLocator('#play-viewport');
    const choose = frame.locator('#foyer [data-cmd=choose]');
    await choose.tap();
    const button = frame.getByRole('button',{name:'タイトルへ',exact:true});
    const hit = await button.boundingBox();
    const plate = await button.locator('[data-back-paint]').boundingBox();
    // Use physical coordinates in the scaled touch frame, outside the ink.
    const x = hit.x + hit.width - 8;
    assert(x > plate.x + plate.width);
    await page.touchscreen.tap(x,hit.y + hit.height / 2);
    await choose.waitFor();
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit,firefox})[name].launch();
    try {
      await check(browser,url);
      await touchBack(browser,url);
      console.log(name+' authored setup, seat picker, rotation and real match passed');
    } finally { await browser.close(); }
  }
},()=>registry);
