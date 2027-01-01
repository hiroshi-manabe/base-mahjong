import { t } from '../i18n/index.js';
import { defaultNotation } from './notation.js';
import { escape } from '../html.js';
import { controlObstacles } from './table-display.js';

// Named buttons keep their original command handlers, preference state and
// accessibility text. A layout may move them, never create a game action.
const edges = ['topLeft','top','topRight','left','right','bottomLeft','bottom','bottomRight'];
const commands = ['menu','rivers','rules','yaku','settings','journal','help','mute','orientation',
  'expand','labels','dora','autoWin','noCalls','suspend','manualSort','autoTsumogiri','autoplay','tenpaiAuto','safeTiles','readyTiles'];
const directions = ['rack','left','center','right','stagger'];
const ranges = { size:[30,96], width:[30,160], gap:[0,32], inset:[0,100], x:[-4096,4096], y:[-4096,4096] };

export function validateControls(value, fail) {
  function check(obj, path, keys) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) fail(path);
    for (const [key, n] of Object.entries(obj)) {
      if (!keys.includes(key)) fail(path + '.' + key);
      if (Object.hasOwn(ranges, key)) {
        const [min,max] = ranges[key];
        if (!Number.isInteger(n) || n < min || n > max) fail(path + '.' + key);
      }
    }
  }
  const keys = ['slots','size','width','gap','inset','bottom','single','multiple'];
  function validate(config, path, root) {
    check(config, path, root ? [...keys, 'portrait'] : keys);
    if ('bottom' in config && !['table','rack'].includes(config.bottom)) fail(path + '.bottom');
    for (const name of ['single','multiple']) {
      if (!(name in config)) continue;
      const choice = config[name];
      if (typeof choice !== 'string') check(choice, path+'.'+name, ['align','x','y']);
      if (!directions.includes(choice?.align ?? choice)) fail(path+'.'+name);
    }
    if ('slots' in config) {
      const used = new Set();
      check(config.slots, path+'.slots', [...edges,'menu']);
      for (const [key, item] of Object.entries(config.slots)) {
        const location = path+'.slots.'+key;
        if (!Array.isArray(item)) {
          if (key === 'menu') fail(location);
          check(item, location, ['buttons','axis','size','width','gap','x','y']);
          if ('axis' in item && !['x','y'].includes(item.axis)) fail(location+'.axis');
        }
        const buttons = Array.isArray(item) ? item : item.buttons;
        if (!Array.isArray(buttons)) fail(location+'.buttons');
        for (const name of buttons) {
          if (!commands.includes(name) || used.has(name) || (key === 'menu' && name === 'menu')) fail(location);
          used.add(name);
        }
      }
    }
  }
  validate(value, 'table.controlLayout', true);
  if ('portrait' in value) validate(value.portrait, 'table.controlLayout.portrait', false);
}

export function controlsFor(config, portrait) {
  return portrait && config?.portrait ? {...config, ...config.portrait} : config;
}

const markerNames = { safeTiles: t('現物'), readyTiles: t('聴牌候補') };
export function markerControls(table, menu = false, notation = defaultNotation) {
  const layout = table?.controlLayout;
  if (!layout) return '';
  const slots = [layout.slots, layout.portrait?.slots].flatMap(item=>Object.values(item ?? {}));
  let html = '';
  for (const [key,name] of Object.entries(markerNames)) {
    if (key === 'safeTiles' && !table.assists?.safeTiles) continue;
    if (key === 'readyTiles' && (table.waitPanel?.markers === false || table.waitPanel?.when === 'off')) continue;
    if (!slots.some(group=>(group.buttons ?? group).includes(key))) continue;
    const label = escape(notation.text(name));
    const active = !document.querySelector('#table')?.classList.contains('hide-'+key);
    html += `<button type="button" role="switch" data-marker="${key}" aria-label="${label}${t('の印')}" aria-checked="${active}"` +
      (menu ? ` class="switch-row"><span>${label}${t('の印')}</span><i class="toggle"></i></button>`
        : ` title="${label}${t('の印')}"><span>${label}</span></button>`);
  }
  return html;
}

function intersects({x,y,w,h}, r) {
  return x < r.right && x+w > r.left && y < r.bottom && y+h > r.top;
}

// All shortcuts have a second entrance. The menu itself must stay reachable.
// If blocked, slide it to the nearest clear position on the same edge first.
function rescueMenu(menu, width, bottom, obstacles) {
  if (!obstacles.some(r=>intersects(menu,r))) return;
  const {x,y,w,h} = menu;
  const vertical = /left|right/i.test(menu.edge);
  const xs = new Set([x]);
  const ys = new Set([y]);
  for (const r of obstacles) {
    xs.add(Math.floor(r.left-w-2)).add(Math.ceil(r.right+2));
    ys.add(Math.floor(r.top-h-2)).add(Math.ceil(r.bottom+2));
  }
  const candidates = (values,origin,max) => [...values].filter(n=>n>=0 && n<=max)
    .sort((a,b)=>Math.abs(a-origin)-Math.abs(b-origin));
  const across = candidates(xs,x,width-w), down = candidates(ys,y,bottom-h);
  for (const a of vertical ? across : down) {
    const strip = obstacles.filter(r=>vertical ? a<r.right && a+w>r.left : a<r.bottom && a+h>r.top);
    for (const b of vertical ? down : across) {
      const point = vertical ? {x:a,y:b,w,h} : {x:b,y:a,w,h};
      if (!strip.some(r=>intersects(point,r))) return Object.assign(menu,point);
    }
  }
}

// Positions are logical table pixels, independent of the containing frame's scale.
// Only controls which really exist take up space. Keep the menu accessible in
// cramped viewports, folding any colliding or offscreen shortcuts into it.
export function controlPositions(config, available, width, height, rack, hit = 0, obstacles = []) {
  const {slots, inset = 8} = config;
  const list = [];
  const bottom = config.bottom === 'table' ? height : height - rack;
  for (const edge of edges) {
    const item = slots[edge] ?? [];
    const vertical = (item.axis ?? (['left','right'].includes(edge) ? 'y' : 'x')) === 'y';
    const names = (item.buttons ?? item).filter(name => available.has(name));
    if (edge === 'topRight' && !edges.some(k => (slots[k]?.buttons ?? slots[k])?.includes('menu'))) names.push('menu');
    const h = Math.max(hit,item.size ?? config.size ?? 44);
    const w = Math.max(hit,item.width ?? config.width ?? h);
    const gap = item.gap ?? config.gap ?? 4;
    const groupWidth = w + (vertical ? 0 : (names.length - 1) * (w + gap));
    const groupHeight = h + (vertical ? (names.length - 1) * (h + gap) : 0);
    const x = (/left/i.test(edge) ? inset : /right/i.test(edge) ? width-inset-groupWidth : (width-groupWidth)/2) + (item.x ?? 0);
    const y = (/top/i.test(edge) ? inset : /bottom/i.test(edge) ? bottom-inset-groupHeight : (bottom-groupHeight)/2) + (item.y ?? 0);
    names.forEach((name,i) => list.push({ name, edge, w, h,
      x:x+(vertical ? 0 : i*(w+gap)), y:y+(vertical ? i*(h+gap) : 0) }));
  }
  const menu = list.find(item => item.name === 'menu');
  const accepted = [menu];
  menu.x = Math.max(0,Math.min(width-menu.w,menu.x));
  menu.y = Math.max(0,Math.min(bottom-menu.h,menu.y));
  rescueMenu(menu,width,bottom,obstacles);
  for (const item of list) {
    const {x,y,w,h} = item;
    if (x<0 || y<0 || x+w>width || y+h>bottom) continue;
    if (obstacles.some(r=>intersects(item,r))) continue;
    if (!accepted.some(b => x<b.x+b.w && x+w>b.x && y<b.y+b.h && y+h>b.y)) accepted.push(item);
  }
  return accepted;
}

const aliases = { 'table-menu':'menu', orient:'orientation' };
function wrapButtons(rail, wall) {
  const items = new Map();
  for (const button of rail.querySelectorAll('button')) {
    const id = button.dataset.pref ?? button.dataset.cmd ?? button.dataset.marker;
    const key = aliases[id] ?? id;
    if (!commands.includes(key)) continue;
    const slot = document.createElement('div');
    slot.dataset.control = key;
    if (['manualSort','autoTsumogiri','mute','autoplay','tenpaiAuto','safeTiles','readyTiles','help','journal','settings','suspend'].includes(key) ||
        key === 'dora' && wall !== 'tiles') slot.toggleAttribute('data-slot-only', true);
    button.replaceWith(slot);
    slot.append(button);
    if (button.querySelector('.icon')) button.setAttribute('data-icon-button','');
    items.set(key, slot);
  }
  return items;
}

function placeDecision(rack, config, available, controls) {
  const choices = rack.querySelector('.call-actions');
  if (!choices || !choices.childElementCount) return;
  delete choices.dataset.placement;
  if (choices.querySelector('.variant,[data-confirm-discard],[data-cmd="result"],[data-cmd="cancel-riichi"],[data-cmd="manualSort"]')) return;
  const multi = choices.querySelectorAll('button:not(.pass)').length > 1;
  const mode = multi ? config.multiple : config.single;
  const align = mode?.align ?? mode;
  if (!align || align === 'rack') return;
  choices.dataset.placement = multi && align === 'stagger' ? 'right' : align;
  const w = choices.offsetWidth;
  const x = (align === 'left' ? 8 : align === 'center' ? (rack.clientWidth-w)/2 : rack.clientWidth-w-8) + (mode.x ?? 0);
  const gap = 8 - (mode.y ?? 0);
  // Keep the whole decision together. A pass button must never end up
  // underneath the permanently mounted shortcuts at either bottom corner.
  const top = available - gap - choices.offsetHeight;
  const blockers = controls.filter(b => b.y+b.h+6 > top && b.y < available-gap+6);
  const alternatives = [x,...blockers.flatMap(b => [b.x-w-6,b.x+b.w+6])];
  const target = alternatives.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))
    .find(left=>left >= 0 && left+w <= rack.clientWidth &&
      !blockers.some(b => left < b.x+b.w+6 && left+w+6 > b.x));
  if (target === undefined || x < 0 || x+w > rack.clientWidth || gap < 0 || top < 0) {
    delete choices.dataset.placement;
    return;
  }
  choices.style.setProperty('--decision-x', target+'px');
  choices.style.setProperty('--decision-gap', gap+'px');
}

// The header is built once per game. Observe the logical table inside its
// iframe. Rotating a phone or switching the fixed resolution keeps the
// original buttons, the selected tile and every pending combination.
export function layoutControls(rail, {controlLayout: config, wall}) {
  if (!config) return;
  const table = rail.closest('#table');
  const rack = table.querySelector('#rack');
  const buttons = config.slots || config.portrait?.slots ? wrapButtons(rail,wall) : null;
  const available = new Set(buttons?.keys());
  if (buttons && rail.querySelector('[data-marker]')) {
    document.addEventListener('click', event => {
      const key = event.target.closest('button[data-marker]')?.dataset.marker;
      if (!Object.hasOwn(markerNames,key)) return;
      const hidden = table.classList.toggle('hide-'+key);
      for (const item of document.querySelectorAll('[data-marker="'+key+'"]')) {
        item.setAttribute('aria-checked', String(!hidden));
      }
    });
  }
  table.toggleAttribute('data-control-slots', !!controlsFor(config, innerHeight >= innerWidth).slots);
  let active, positions = [];
  const decision = () => active && placeDecision(rack, active, table.clientHeight-rack.offsetHeight, positions);
  function update() {
    const width = table.clientWidth, height = table.clientHeight;
    if (!width || !height) return;
    active = controlsFor(config, height >= width);
    table.toggleAttribute('data-control-slots', !!active.slots);
    positions = [];
    if (active.slots) {
      const hit = parseFloat(getComputedStyle(table).getPropertyValue('--touch-tool')) || 0;
      positions = controlPositions(active, available, width, height, rack.offsetHeight, hit, controlObstacles(table));
      for (const [key,slot] of buttons) {
        const pos = positions.find(item => item.name === key);
        slot.toggleAttribute('hidden', !pos);
        if (pos) {
          slot.dataset.edge = pos.edge;
          slot.style.cssText = 'left:'+pos.x+'px;top:'+pos.y+'px;width:'+pos.w+'px;height:'+pos.h+'px';
        }
      }
    } else if (buttons) {
      for (const slot of buttons.values()) slot.hidden = false;
    }
    decision();
  }
  const size = new ResizeObserver(update);
  size.observe(table);
  size.observe(rack);
  if (buttons) {
    const changes = new MutationObserver(update);
    changes.observe(document.documentElement, {attributeFilter:['data-scaled-touch','style']});
    changes.observe(table, {attributeFilter:['data-show-seats']});
    changes.observe(table.querySelector('#felt'), {subtree:true, childList:true,
      attributeFilter:['data-badge-placement','data-rack-layout','data-side-seats','data-seat-strip','data-docked']});
  }
  // A hover preview must follow the current decision, never reposition it.
  new MutationObserver(buttons ? update : decision).observe(rack, {childList:true});
  update();
}
