import assert from 'node:assert/strict';
import { chromium, webkit, firefox } from 'playwright';
import { withGames } from './framework-server.mjs';
import { readGames } from '../scripts/game-files.mjs';
import { inspect } from '../scripts/level2-study/ui-coverage.mjs';

const { games } = readGames(true);
const problems = entries => entries.filter(e => ['missing','generated','native','name','iconFallback','iconDefault'].includes(e.type));
async function title(browser, url, game) {
  const [width,height] = games[game].table.resolution.landscape;
  const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url + 'tests/level2.html?game='+game+'&scene=title&level=1&manual=1',{waitUntil:'domcontentloaded'});
  const frame = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
  await frame.locator('body[data-ui-ready][data-font-message] #foyer [data-cmd=stats]').first().waitFor();
  assert.deepEqual(problems(await frame.evaluate(inspect)), []);
  // Include orientation, fullscreen and other roles absent in this viewport.
  const symbols = await frame.evaluate(async () => {
    const { iconRoles } = await import('/src/games/icon-roles.js');
    const { icon } = await import('/src/icons.js');
    const sample = document.createElement('aside');
    sample.innerHTML = Object.keys(iconRoles).map(icon).join('');
    document.body.append(sample);
    const result = [...sample.children].map(el=>{
      const ink = getComputedStyle(el,'::before');
      return [el.dataset.icon, ink.maskImage, ink.backgroundImage, getComputedStyle(el.querySelector('svg')).display];
    });
    sample.remove();
    return result;
  });
  assert.equal(new Set(symbols.map(([id])=>id)).size,22);
  for (const [id,mask,color,stock] of symbols) {
    assert((game === 'slate' ? mask : color).includes('/games/'+game+'/icons/'+id+'.svg'),id);
    assert.equal(stock,'none');
  }
  const mute = frame.locator('#foyer button[data-cmd=mute]');
  const settings = frame.getByRole('button',{name:'環境設定',exact:true});
  const checkButton = async (el,file) => {
    const image = await el.evaluate(b=>getComputedStyle(b).backgroundImage);
    assert(image.includes('/games/'+game+'/icons/'+file+'.svg'),file+' missing in '+image);
    assert(!await el.locator('svg').isVisible());
  };
  const initial = await mute.getAttribute('aria-pressed');
  for (const muted of [initial === 'true', initial !== 'true']) {
    await checkButton(mute,muted ? 'soundOff-button' : 'soundOn-button');
    await mute.click();
  }
  assert.equal(await mute.getAttribute('aria-pressed'),initial);
  await checkButton(settings,'settings-button');
  await settings.hover();
  await page.mouse.down();
  await checkButton(settings,'settings-pressed');
  await page.mouse.up();
  const close = frame.locator('#dialog button[data-cmd=close]');
  await close.waitFor();
  const painted = await close.locator('.icon').evaluate((el,game)=>{
    const style = getComputedStyle(el,'::before');
    return game === 'slate' ? style.maskImage : style.backgroundImage;
  },game);
  assert(painted.includes('/games/'+game+'/icons/close.svg'));
  await close.focus();
  await page.keyboard.press('Enter');
  await close.waitFor({state:'hidden'});
  const stats = frame.getByRole('button',{name:'成績',exact:true}).first();
  await stats.focus();
  await page.keyboard.press('Enter');
  await frame.locator('.stat-filters select').first().waitFor();
  assert.deepEqual(problems(await frame.evaluate(inspect)), []);
  const filters = await frame.locator('.stat-filters bm-picker').evaluateAll(pickers => {
    function light(color) {
      const linear = color.match(/[\d.]+/g).map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
      return linear[0]*.2126 + linear[1]*.7152 + linear[2]*.0722;
    }
    return pickers.map(el => {
      const glyph = el.querySelector('bm-g');
      const {width,height} = glyph.getBoundingClientRect();
      const a = light(getComputedStyle(glyph,'::before').backgroundColor);
      const b = light(getComputedStyle(el.querySelector('select')).backgroundColor);
      return {width,height, contrast: (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
    });
  });
  assert.equal(filters.length,4);
  for (const {width,height,contrast} of filters) {
    assert(width > 9 && width <= height * 1.15, 'selected glyph '+width+' by '+height);
    assert(contrast > 4.5, 'selected contrast '+contrast);
  }
  // Empty local statistics do not exercise the SVG labels. Test the
  // same charts used for a populated record without writing a match.
  await frame.locator('.stat-body').evaluate(async el=>{
    const { trend, styleChart } = await import('/src/statistics/charts.js');
    el.innerHTML = styleChart({wins:[{}], avgWin:7800, avgTurn:8, lossRate:.1, winRate:.2, calls:[], hands:[{}]})
      + trend([1,2,4],true) + trend([-15.8,28,12.2],false);
  });
  const plots = frame.locator('.stats bm-plot');
  assert.equal(await plots.count(),3);
  assert.equal(await plots.locator('bm-word').count(),16);
  for (const plot of await plots.all()) {
    await plot.scrollIntoViewIfNeeded();
    const aligned = await plot.evaluate(el=>{
      const svg = el.querySelector('svg');
      return [...el.querySelectorAll('bm-word')].every((word,i)=>{
        const label = svg.querySelectorAll('text')[i];
        const a = label.getBoundingClientRect(), b = word.getBoundingClientRect();
        return getComputedStyle(label).opacity === '0' && word.textContent === label.textContent &&
          b.width > 5 && b.height > 5 && Math.abs(a.x+a.width/2-b.x-b.width/2) < 1 &&
          Math.abs(a.y+a.height/2-b.y-b.height/2) < 4;
      });
    });
    assert(aligned, 'axis labels follow their SVG coordinates');
  }
  await frame.locator('#dialog [data-cmd=close]').click();
  await frame.locator('#foyer [data-cmd=choose]').first().click();
  await frame.locator('[data-cmd=sit]').first().waitFor();
  assert.deepEqual(problems(await frame.evaluate(inspect)), []);
  const level = frame.getByRole('combobox',{name:'CPUの強さ'});
  await level.selectOption('strong');
  assert.equal(await level.inputValue(), 'strong');
  await frame.locator('#foyer [data-cmd=custom-rules]').click();
  await frame.locator('#rule-editor select[name=preset]').selectOption('1');
  // With one change event the other fields also change programmatically.
  const values = await frame.locator('#rule-editor .score-options select').evaluateAll(fields=>fields.map(select=>{
    const parent = select.closest('bm-picker');
    return [select.value, parent?.querySelectorAll('bm-g').length, parent?.querySelector('bm-word')?.getAttribute('aria-hidden')];
  }));
  assert.deepEqual(values, [['1',6,'true'],['25/25',15,'true'],['5-15',4,'true'],['30000',7,'true']]);
  assert.deepEqual(errors,[]);
  await page.close();
}

// Include partial alphabets, live value updates and damaged artwork.
async function fixture(browser, root, mode, broken = false) {
  const page = await browser.newPage();
  const path = root+'labels.html';
  const ui = { ...games.slate.ui, icons:undefined, mode, names: 'text' };
  await page.route(path, route => route.fulfill({contentType:'text/html', body:
    '<!doctype html><meta charset="utf-8"><button>対局開始</button><b>増減 +12,600点</b>' +
    '<i data-font="name">岬</i><p data-font="message">対局開始</p><strong>役🪐</strong><output>0</output>'}));
  if (broken) await page.route('**/slate/ui/*', route => route.abort());
  await page.goto(path);
  await page.evaluate(async ui => (await import('/src/games/ui-art.js')).installUI(ui),ui);
  assert.equal(await page.getByRole('button',{name:'対局開始'}).count(),1);
  assert.equal(await page.locator('i bm-word, p bm-word, strong bm-word').count(),0);
  assert.equal(await page.locator('b').textContent(),'増減 +12,600点');
  if (broken) {
    assert.equal(await page.locator('bm-word').count(),0);
    assert((await page.evaluate(inspect)).some(e=>e.type==='missing' && e.text==='対局開始'));
  } else {
    assert.equal(await page.locator('button [data-ui-art=label]').count(),1);
    assert.equal(await page.locator('b bm-source').textContent(),mode==='numbers'?'+12,600':'増減 +12,600点');
    const text = page.locator('output bm-source');
    const digit = await page.locator('output bm-g').boundingBox();
    assert(Math.abs(digit.width - (await text.boundingBox()).width) < .1, 'single 0 fills the allotted width');
    await text.evaluate(el=>{ el.firstChild.data = '−2,000'; });
    assert.equal(await text.textContent(),'−2,000');
    assert.equal(await page.locator('output bm-g').count(),6);
    assert((await page.evaluate(inspect)).some(e=>e.type==='missing' && e.text==='役🪐'));
    if (browser.browserType().name()==='chromium') {
      await page.emulateMedia({forcedColors:'active'});
      assert.equal(await text.evaluate(el=>getComputedStyle(el).opacity),'1');
      assert.equal(await page.locator('button bm-ink').isVisible(),false);
    }
  }
  await page.close();
}

// State art is independent for the same symbol inline and on an
// icon-only control. Errors and forced colors must expose usable SVGs.
async function iconFixture(browser, root) {
  const page = await browser.newPage();
  const path = root+'icons.html';
  await page.route(path, route => route.fulfill({contentType:'text/html',
    body:'<!doctype html><style>button {width:150px;height:48px} .icon {display:inline-flex;width:20px;height:20px}</style><main></main>'}));
  await page.route(root+'bad.svg', route => route.abort());
  await page.route(root+'solid.svg', route => route.fulfill({contentType:'image/svg+xml',
    body:'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24"/></svg>'}));
  await page.goto(path);
  await page.evaluate(async () => {
    const { installUI } = await import('/src/games/ui-art.js');
    const { icon } = await import('/src/icons.js');
    const file = id => 'games/slate/icons/' + id + '.svg';
    const art = (normal,selected,pressed,disabled) => ({
      normal:file(normal), selected:file(selected), pressed:file(pressed), disabled:file(disabled),
    });
    await installUI({icons:{
      soundOn:{ ...art('soundOn','check','help','soundOff'), mode:'mask',
        button:art('soundOn-button','settings-button','settings-pressed','soundOff-button') },
      settings:{ normal:file('settings'), button:'bad.svg', pressed:'bad.svg' },
      close:{ normal:'solid.svg', mode:'mask' }, shuffle:'bad.svg', play:{ button:file('soundOn-button') },
    }});
    // A late insertion, without lettering or a text observer.
    document.querySelector('main').innerHTML =
      '<button data-icon-button aria-label="音声">' + icon('volume-2') + '</button>' +
      '<button>' + icon('volume-2') + '試聴</button>' +
      '<button data-icon-button aria-label="設定">' + icon('settings') + '</button>' +
      icon('x') + icon('shuffle') + icon('users') + icon('circle-play');
  });
  const full = page.getByRole('button',{name:'音声'});
  const inline = page.getByRole('button',{name:'試聴'});
  const settings = page.getByRole('button',{name:'設定'});
  for (const [control,files] of [[inline,['soundOn','check','help','soundOff']],
    [full,['soundOn-button','settings-button','settings-pressed','soundOff-button']]]) {
    const check = async index => {
      const image = await control.evaluate(el=>el.hasAttribute('data-icon-button') ? getComputedStyle(el).backgroundImage :
        getComputedStyle(el.querySelector('.icon'),'::before').maskImage);
      assert(image.includes('/icons/'+files[index]+'.svg'),files[index]+' missing in '+image);
    };
    const box = await control.boundingBox();
    await check(0);
    await control.evaluate(el=>el.setAttribute('aria-pressed','true'));
    await check(1);
    await control.hover();
    await page.mouse.down();
    await check(2);
    await page.mouse.up();
    await control.evaluate(el=>{el.disabled = true;});
    await check(3);
    assert.deepEqual(await control.boundingBox(),box);
  }
  await settings.hover();
  await page.mouse.down();
  assert((await settings.locator('.icon').evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).includes('/settings.svg'));
  await page.mouse.up();
  for (const id of ['close','shuffle','players','play'])
    assert(await page.locator('[data-icon='+id+'] svg').isVisible(), 'default SVG for '+id);
  if (browser.browserType().name()==='chromium') {
    await page.emulateMedia({forcedColors:'active'});
    assert(!((await full.evaluate(el=>getComputedStyle(el).backgroundImage)).includes('/icons/')));
    for (const el of [full,inline,settings]) assert(await el.locator('svg').isVisible());
  }
  await page.close();
}

// A valid file can contain a missing cell. One bad glyph should not
// blank an amount or disable the other glyphs on the sheet.
async function partialSheet(browser, root) {
  const page = await browser.newPage();
  await page.route(root+'digits.html', route => route.fulfill({contentType:'text/html',
    body:'<!doctype html><span>10</span><b>11</b><output>12</output>'}));
  await page.route(root+'test.svg', route => route.fulfill({contentType:'image/svg+xml',
    body:'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="16"><rect x="20" width="8" height="16"/><rect x="32" width="16" height="16"/></svg>'}));
  await page.goto(root+'digits.html');
  await page.evaluate(async () => (await import('/src/games/ui-art.js')).installUI({
    sprites: { image:'test.svg', columns:3, characters:'012' },
  }));
  assert.equal(await page.locator('span bm-word, output bm-word').count(),0);
  assert.equal(await page.locator('b bm-g').count(),2);
  assert.equal(await page.locator('output').textContent(),'12');
  await page.close();
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit,firefox})[name].launch();
    try {
      for (const game of ['slate','voltage']) await title(browser,url,game);
      await fixture(browser,url,'numbers');
      await fixture(browser,url,'sprites');
      await fixture(browser,url,'sprites',true);
      await partialSheet(browser,url);
      await iconFixture(browser,url);
      console.log(name,'icons, graphical labels, score settings, keyboard input and fallbacks passed');
    } finally { await browser.close(); }
  }
});
