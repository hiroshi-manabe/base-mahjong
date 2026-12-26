// Count visible label runs and icon placements. Keep the comparison toolbar,
// closed dialogs and accessible copies of image labels out of the denominator.
import { chromium, webkit, firefox } from 'playwright';
import { parseArgs } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { withGames } from '../../tests/framework-server.mjs';
import { readGames } from '../game-files.mjs';

const games = { slate: [1024,768], voltage: [1144,582] };
const scenes = ['title','settings','roster','stats','help','yaku','credits','setup','rules','table','menu','rivers','dora','riichi','pon',
  'kan','ron','tsumo','win','draw','final'];
const labelTypes = ['sprite','label','artwork','message','prose','name','native','missing','generated'];
const iconTypes = ['iconMask','iconColor','iconButton','iconDefault','iconFallback'];
const types = [...labelTypes,...iconTypes];

// Executed inside the game, while the player is waiting for input. CSS
// transforms on the lab iframe don't change its logical viewport.
export async function inspect() {
  const { textRole } = await import('/src/games/ui-roles.js');
  const root = document.querySelector('dialog[open]') || document.body;
  const icons = document.body.dataset.game && (await import('/src/games/catalog.js')).game.ui?.icons;
  const entries = [];
  const style = el => getComputedStyle(el);
  const clear = color => color === 'transparent' || /^rgba\(.*?, 0\)$|\/ 0\)$/.test(color);
  function visible(el, rects = el.getClientRects()) {
    if (style(el).visibility !== 'visible') return false;
    let left = 0, top = 0, right = innerWidth, bottom = innerHeight;
    for (let p = el; p; p = p.parentElement) {
      const s = style(p);
      if (+s.opacity === 0 || s.display === 'none' || s.clipPath === 'inset(50%)' ||
          s.clip === 'rect(0px, 0px, 0px, 0px)') return false;
      if (s.display === 'contents' || (s.overflowX === 'visible' && s.overflowY === 'visible')) continue;
      const r = p.getBoundingClientRect();
      if (s.overflowX !== 'visible') { left = Math.max(left,r.left); right = Math.min(right,r.right); }
      if (s.overflowY !== 'visible') { top = Math.max(top,r.top); bottom = Math.min(bottom,r.bottom); }
    }
    return [...rects].some(r => Math.min(r.right,right)-Math.max(r.left,left)>1 &&
      Math.min(r.bottom,bottom)-Math.max(r.top,top)>1);
  }
  function record(type, el, text, pseudo = '') {
    const value = text?.trim().replace(/\s+/g,' ');
    if (!value) return;
    // A short, unambiguous CSS location is more useful than the text alone.
    const path = [];
    for (let p = el; p; p = p.parentElement) {
      if (p.id) { path.unshift('#'+CSS.escape(p.id)); break; }
      if (!p.parentElement) { path.unshift(p.localName); break; }
      const index = [...p.parentElement.children].indexOf(p) + 1;
      path.unshift(p.localName + (p.classList.length ? '.'+CSS.escape(p.classList[0]) : '') + ':nth-child('+index+')');
    }
    entries.push({ type, text:value, selector:path.join(' > ')+pseudo });
  }
  function visibleInk(s) {
    return parseFloat(s.fontSize)>0 && !clear(s.webkitTextFillColor || s.color);
  }
  // A scrollport can show only the top border of a select. Test the
  // displayed line, including native fields without a bm-word.
  function selectedLine(select) {
    const r = select.getBoundingClientRect();
    const half = Math.min(r.height,parseFloat(style(select).fontSize)) / 2;
    const y = (r.top+r.bottom)/2;
    return visible(select,[{left:r.left,right:r.right,top:y-half,bottom:y+half}]);
  }
  function painted(word) {
    const ink = word.querySelector('bm-ink');
    if (!ink || !visible(ink)) return false;
    if (word.dataset.uiArt === 'label') return style(ink).backgroundImage !== 'none';
    const letters = [...ink.querySelectorAll('bm-g')];
    return letters.length > 0 && letters.every(letter => {
      const s = getComputedStyle(letter,'::before');
      return s.maskImage !== 'none' && s.content !== 'none' && s.display !== 'none' &&
        +s.opacity > 0 && s.visibility === 'visible' && !clear(s.backgroundColor);
    });
  }
  function iconFile(art, host, button) {
    if (typeof art === 'string') return art;
    const active = selector => button ? host.matches(selector) : host.closest(selector);
    if (art.disabled && active(':disabled, [aria-disabled="true"]')) return art.disabled;
    if (art.pressed && active('button:active, label:active')) return art.pressed;
    if (art.selected && active('[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"], label:has(input:checked)'))
      return art.selected;
    return art.normal;
  }
  function inspectIcon(el) {
    if (!visible(el)) return;
    const id = el.dataset.icon;
    const spec = icons?.[id];
    const host = el.parentElement;
    const button = host.matches('button[data-icon-button]') && !!spec?.button;
    const art = button ? spec.button : spec;
    const svg = el.querySelector('svg');
    const standard = svg && visible(svg);
    // Button-only artwork deliberately leaves the inline symbol unchanged.
    if (typeof art !== 'string' && !art?.normal) {
      record(standard ? 'iconDefault' : 'iconFallback', el, id);
      return;
    }
    const kind = button ? 'iconButton' : art.mode === 'mask' ? 'iconMask' : 'iconColor';
    const ink = getComputedStyle(el,'::before');
    const pseudo = ink.content !== 'none' && ink.display !== 'none' && ink.visibility === 'visible' && +ink.opacity > 0;
    let image = '';
    if (button && !pseudo) image = style(host).backgroundImage;
    else if (pseudo && kind === 'iconColor') image = ink.backgroundImage;
    else if (pseudo && kind === 'iconMask' && !clear(ink.backgroundColor)) image = ink.maskImage;
    // Ignore stock backgrounds and gradients. Match the actual asset
    // path, including the game folder, at any deployment base path.
    const file = iconFile(art, host, button);
    const expected = [...image.matchAll(/url\(["']?([^"')]+)["']?\)/g)].some(([,url]) =>
      url.endsWith('/'+file));
    record(!standard && expected ? kind : 'iconFallback', el, id);
  }
  for (const el of [root,...root.querySelectorAll('*')]) {
    if (el.closest('script,style,noscript,#tile-atlas,option,svg:not(:has(text))')) continue;
    if (el.matches('.icon[data-icon]')) inspectIcon(el);
    if (el.dataset.uiArt) {
      const picker = el.closest('bm-picker')?.querySelector('select');
      const text = picker?.selectedOptions[0]?.label ?? el.textContent;
      const source = el.querySelector('bm-source');
      if (painted(el)) record(el.dataset.uiArt, el, text);
      else if (picker ? selectedLine(picker) && !visibleInk(style(picker)) :
          visible(el) && !(source && visible(source) && visibleInk(style(source))))
        record('missing', el, text);
    }
    if (el.matches('.score-word.is-ready img, img.action-image.ready') && el.naturalWidth && visible(el))
      record('artwork', el, el.parentElement.textContent);
    if (el.matches('.art-stage.art-ready:not(.art-small) .art-canvas button') && visible(el))
      record('artwork', el, el.getAttribute('aria-label'));
    if (el.matches('select') && selectedLine(el) && visibleInk(style(el)))
      record('native', el, el.selectedOptions[0]?.label);
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.data.trim() || !visibleInk(style(el))) continue;
      const range = new Range();
      range.selectNodeContents(node);
      if (!visible(el,range.getClientRects())) continue;
      const role = el.localName === 'bm-source' ? 'ui' : textRole(node);
      if (role !== 'ignore') record(role === 'ui' ? 'missing' : role, el, node.data);
    }
    for (const pseudo of ['::before','::after']) {
      const s = getComputedStyle(el,pseudo);
      const literal = /^"(.*)"$/.exec(s.content)?.[1];
      if (!literal?.trim() || s.display === 'none' || s.visibility !== 'visible' ||
          +s.opacity === 0 || !visibleInk(s) || !visible(el)) continue;
      record('generated', el, literal, pseudo);
    }
  }
  return entries;
}

async function audit(page, url, game, level, requested, shots) {
  const results = [];
  const wants = (...names) => names.some(name => requested.includes(name));
  async function visit(scene) {
    const params = new URLSearchParams({game, level, scene, manual:1});
    await page.goto(url+'tests/level2.html?'+params,{waitUntil:'domcontentloaded'});
    const frame = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
    if (await frame.locator('body').getAttribute('data-game') !== game) throw Error('Wrong game for '+params);
    if (await frame.evaluate(async () => !!(await import('/src/games/catalog.js')).game.ui))
      await frame.locator('body[data-ui-ready]').waitFor({state:'attached'});
    return frame;
  }
  async function sample(f, scene) {
    if (!wants(scene)) return;
    await f.locator('.game-transition').first().waitFor({state:'detached'});
    await f.evaluate(async () => {
      await document.fonts.ready;
      const root = document.querySelector('dialog[open]') || document.body;
      await Promise.allSettled([...root.querySelectorAll('img')].filter(i=>i.getClientRects().length).map(i=>i.decode()));
      const finite = root.getAnimations({subtree:true}).filter(a=>a.playState==='running' &&
        a.effect.getComputedTiming().endTime <= 1500);
      await Promise.allSettled(finite.map(a=>a.finished));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    const entries = await f.evaluate(inspect);
    if (!entries.some(e=>labelTypes.includes(e.type))) throw Error('No labels sampled in '+game+' L'+level+' '+scene);
    const counts = Object.fromEntries(types.map(type=>[type,entries.filter(e=>e.type===type).length]));
    const key = game+'-L'+level+'-'+scene;
    if (shots) await page.screenshot({path:join(shots,key+'.png')});
    const expectNames = await f.evaluate(async () => (await import('/src/games/catalog.js')).game.ui?.names === 'sprites');
    const issues = entries.filter(e=>['missing','generated','native','iconFallback'].includes(e.type) || e.type === 'name' && expectNames);
    results.push({game,level,scene,viewport:page.viewportSize(),counts,entries,issues:issues.length});
    console.log(key.padEnd(23), labelTypes.map(k=>String(counts[k]).padStart(k.length)).join(' '));
    if (issues.length) console.log('  '+[...new Set(issues.map(e=>e.text))].join(' / '));
  }
  async function popup(f, selector, scene, ready) {
    if (!wants(scene)) return;
    await f.locator(selector).first().click();
    await f.locator('#dialog[open] '+ready).first().waitFor();
    await sample(f,scene);
    await f.locator('#dialog [data-cmd=close]').click();
    await f.locator('#dialog[open]').waitFor({state:'detached'});
  }
  if (wants('title','settings','roster','stats','help','yaku','credits','setup','rules')) {
    const f = await visit('title');
    await f.locator('#foyer [data-cmd=choose]').first().waitFor();
    await sample(f,'title');
    await popup(f,'#foyer [data-cmd=settings]','settings','.settings-list');
    await popup(f,'#foyer [data-guest-book]','roster','.choices');
    await popup(f,'#foyer [data-cmd=help]','help','.guide-help');
    await popup(f,'#foyer [data-cmd=yaku]','yaku','.guide-yaku');
    await popup(f,'#foyer [data-cmd=credits]','credits','.credit-links');
    await popup(f,'#foyer [data-cmd=stats]','stats','.stat-body');
    if (wants('setup','rules')) {
      await f.locator('#foyer [data-cmd=choose]').first().click();
      await f.locator('[data-cmd=sit]').first().waitFor();
      await sample(f,'setup');
      await popup(f,'#foyer [data-cmd=custom-rules]','rules','#rule-editor');
    }
  }
  if (wants('table','menu','rivers','dora')) {
    const f = await visit('table');
    await sample(f,'table');
    await popup(f,'#game-rail [data-cmd=rivers]','rivers','.record-river');
    await popup(f,'[data-cmd=dora]:visible','dora','.dora-guide');
    await popup(f,'#game-rail [data-cmd=table-menu]','menu','.table-exit');
  }
  for (const scene of ['riichi','pon','kan','tsumo']) {
    if (!wants(scene)) continue;
    const f = await visit(scene === 'tsumo' ? 'win' : scene);
    await sample(f,scene);
  }
  for (const draw of [false,true]) {
    if (!(draw ? wants('draw') : wants('ron','win','final'))) continue;
    const f = await visit(draw ? 'draw':'ron');
    if (!draw) {
      await sample(f,'ron');
      if (!wants('win','final')) continue;
    }
    await f.locator(draw ? '#rack .drawn[data-action]' : '#rack .call-btn.win').first().click();
    const dialog = f.locator('#dialog[open]');
    await dialog.locator('[data-score=skip]').click();
    await dialog.locator('.score-controls:not([inert])').waitFor();
    if (level === '2') await dialog.locator('[data-target="result.'+(draw?'settlement':'win')+'"]').waitFor({state:'attached'});
    await sample(f,draw?'draw':'win');
    if (!draw && wants('final')) {
      await dialog.locator('.score-primary').click();
      await dialog.locator('.standings').waitFor();
      if (level==='2') await dialog.locator('[data-target="result.final"]').waitFor({state:'attached'});
      await sample(f,'final');
    }
  }
  return results;
}

function selected(value, choices) {
  if (!value) return choices;
  const values = new Set(value.split(','));
  for (const key of values) if (!choices.includes(key)) throw Error('Unknown option '+key+', expected '+choices);
  return [...values];
}

async function main() {
  const {values} = parseArgs({ options:{
    games:{type:'string'}, levels:{type:'string'}, scenes:{type:'string'}, browser:{type:'string',default:'chromium'},
    strict:{type:'boolean'}, json:{type:'string'}, shots:{type:'string'}, url:{type:'string'}, baseline:{type:'boolean'},
  }});
  const chosen = selected(values.games,Object.keys(games));
  const levels = selected(values.levels,['1','2']);
  const requested = selected(values.scenes,scenes);
  const engine = {chromium,webkit,firefox}[values.browser];
  if (!engine?.launch) throw Error('Expected chromium, webkit or firefox');
  if (values.shots) await mkdir(values.shots,{recursive:true});
  const results = [];
  const run = async url => {
    const browser = await engine.launch();
    try {
      console.log('Sample'.padEnd(23),labelTypes.join(' '));
      for (const game of chosen) for (const level of levels) {
        const [width,height] = games[game];
        const page = await browser.newPage({viewport:{width,height}});
        page.setDefaultTimeout(15000);
        const errors = [];
        page.on('pageerror',e=>errors.push(e.message));
        try {
          results.push(...await audit(page,url,game,level,requested,values.shots));
          if (errors.length) throw Error(errors.join('\n'));
        } finally { await page.close(); }
      }
    } finally { await browser.close(); }
  };
  if (values.baseline) {
    if (values.url) throw Error('--baseline requires the local framework server');
    const registry = readGames(true);
    for (const game of chosen) delete registry.games[game].ui;
    await withGames(run, () => registry);
  } else if (values.url) await run(new URL('/',values.url).href);
  else await withGames(run);
  const totals = Object.fromEntries(types.map(type=>[type,results.reduce((n,r)=>n+r.counts[type],0)]));
  console.log('Total'.padEnd(23), labelTypes.map(k=>String(totals[k]).padStart(k.length)).join(' '));
  console.log();
  console.log('Icons'.padEnd(23), iconTypes.join(' '));
  for (const key of [...chosen.flatMap(id=>levels.map(level=>id+'-L'+level)), 'Total']) {
    const rows = results.filter(r=>key==='Total' || r.game+'-L'+r.level===key);
    console.log(key.padEnd(23),iconTypes.map(k=>String(rows.reduce((n,r)=>n+r.counts[k],0)).padStart(k.length)).join(' '));
  }
  if (values.json) {
    await mkdir(dirname(values.json),{recursive:true});
    await writeFile(values.json,JSON.stringify({
      browser:values.browser,baseline:!!values.baseline,totals,results,
    },null,2)+'\n');
  }
  if (values.strict && results.some(result=>result.issues)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
