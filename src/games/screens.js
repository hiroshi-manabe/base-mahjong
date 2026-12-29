import { assertSetupLayouts } from './setup-layout.js';

// Checked in the build and by author-facing tests. Keep the rule set finite:
// commands invoke existing handlers, never source code from the manifest.
const titleCommands = new Set(['choose', 'quick', 'resume', 'book', 'stats', 'replay', 'help', 'yaku', 'credits', 'theme', 'mode', 'page']);
const states = ['normal', 'pressed', 'disabled', 'selected'];
const templates = ['classic', 'illustrated'];
const properties = {
  title: ['template', 'quick', 'subtitle', 'seal', 'background', 'preview', 'featured', 'bookSubtitle', 'emblem', 'landscape', 'portrait'],
  setup: ['template', 'caption', 'background', 'seatBackground', 'images', 'layout'],
  menu: ['canvas','rect','columns','tint','accent','portrait'],
  book: ['template', 'caption', 'heading', 'layout'],
};
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const isText = value => typeof value === 'string' && value.trim();
export const isImage = path => isText(path) && /^(?:\.\/)?(?:[\w-]+\/)*[\w.-]+\.(?:svg|webp|png|jpe?g|avif)$/i.test(path);
const numbers = (array, length) => Array.isArray(array) && array.length === length && array.every(Number.isFinite);
const overlap = ([x,y,w,h], [u,v,a,b]) => x < u+a && u < x+w && y < v+b && v < y+h;

export function assertScreens(game) {
  const { screens = {} } = game;
  function check(condition, name) {
    if (!condition) throw new Error(`${game.id}.screens${name} が正しくありません`);
  }
  function fields(value, loc, keys) {
    for (const key of Object.keys(value)) check(keys.includes(key), loc + '.' + key);
  }
  check(isObject(screens), '');
  assertSetupLayouts(game);
  for (const [key, screen] of Object.entries(screens)) {
    check(Object.hasOwn(properties, key) && isObject(screen), '.' + key);
    fields(screen, '.' + key, properties[key]);
    check(screen.template === undefined || templates.includes(screen.template) ||
      key === 'title' && screen.template === 'artwork', '.' + key + '.template');
    if (screen.caption !== undefined) check(['name','style'].includes(screen.caption), '.' + key + '.caption');
  }

  if (screens.menu) {
    const {menu} = screens;
    function checkMenu(spec, key) {
      const {canvas,rect,columns=2} = spec;
      check(numbers(canvas,2) && canvas.every(n=>n>0),key+'.canvas');
      check(numbers(rect,4) && rect[0]>=0 && rect[1]>=0 && rect[2]>=280 && rect[3]>=260 &&
        rect[0]+rect[2]<=canvas[0] && rect[1]+rect[3]<=canvas[1],key+'.rect');
      check(Number.isInteger(columns) && columns>=1 && columns<=4 && columns*120<=rect[2],key+'.columns');
    }
    checkMenu(menu,'.menu');
    for (const key of ['tint','accent']) if (key in menu)
      check(typeof menu[key]==='string' && /^#[a-f0-9]{6}$/i.test(menu[key]),'.menu.'+key);
    if ('portrait' in menu) {
      check(isObject(menu.portrait),'.menu.portrait');
      fields(menu.portrait,'.menu.portrait',['canvas','rect','columns']);
      checkMenu(menu.portrait,'.menu.portrait');
    }
  }

  const { title = {}, setup = {}, book = {} } = screens;
  const checkProps = (value, prefix, names, valid) => {
    for (const key of names) if (value[key] !== undefined) check(valid(value[key]), prefix + '.' + key);
  };
  checkProps(title, '.title', ['subtitle','seal','bookSubtitle'], isText);
  checkProps(title, '.title', ['preview','background'], isImage);
  checkProps(setup, '.setup', ['background','seatBackground'], isImage);
  checkProps(book, '.book', ['heading'], isText);
  if (setup.images !== undefined) {
    check(isObject(setup.images), '.setup.images');
    for (const [key,path] of Object.entries(setup.images))
      check(['single','east','south'].includes(key) && isImage(path), '.setup.images.' + key);
  }
  if (title.emblem !== undefined) check(Array.isArray(title.emblem) && title.emblem.length === 3 &&
    title.emblem.every(code => isText(code) && /^(?:[mps]\d|z[1-7])$/.test(code)), '.title.emblem');
  if (title.featured !== undefined) check(Array.isArray(title.featured) && title.featured.length <= 4 &&
    title.featured.every(id => game.players.some(p => p.id === id)), '.title.featured');
  if ('quick' in title)
    check(title.template !== 'artwork' && ['single','east','south'].includes(title.quick), '.title.quick');
  if (title.template !== 'artwork') {
    check(!('portrait' in title || 'landscape' in title), '.title.template');
    return;
  }

  for (const orientation of ['landscape', 'portrait']) {
    const spec = title[orientation];
    const loc = '.title.' + orientation;
    if (orientation === 'portrait' && spec === undefined) continue;
    check(isObject(spec) && numbers(spec.canvas, 2) && spec.canvas.every(n => n > 0), loc + '.canvas');
    fields(spec, loc, ['canvas', 'background', 'controls', 'tools', 'layers', 'pages']);
    const { canvas, pages = [] } = spec;
    const fits = r => numbers(r,4) && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 &&
      r[0]+r[2] <= canvas[0] && r[1]+r[3] <= canvas[1];
    check(Array.isArray(pages), loc + '.pages');
    const views = new Map([['home', spec]]);
    for (const page of pages) {
      check(isObject(page) && typeof page.id === 'string' && /^[a-z][a-z0-9-]*$/.test(page.id) &&
        !views.has(page.id), loc + '.pages.id');
      fields(page, loc + '.pages.' + page.id, ['id','background','controls','layers','tools']);
      views.set(page.id, page);
    }
    function checkMotion(item, at) {
      if ('enter' in item) {
        const m = item.enter;
        check(isObject(m) && numbers(m.from,2) && m.from.every((v,i)=>Math.abs(v)<=canvas[i]) &&
          Number.isInteger(m.ms) && m.ms >= 1 && m.ms <= 1500 &&
          (m.delay === undefined || Number.isInteger(m.delay) && m.delay >= 0 && m.delay <= 600), at+'.enter');
        fields(m,at+'.enter',['from','ms','delay']);
      }
    }
    function checkPage(view, loc, key) {
      const {tools = spec.tools} = view;
      if (tools !== undefined) check(fits(tools), loc + '.tools');
      check(isImage(view.background), loc + '.background');
      check(Array.isArray(view.controls), loc + '.controls');
      check(!('layers' in view) || Array.isArray(view.layers), loc + '.layers');
      for (const layer of view.layers ?? []) {
        check(isObject(layer) && isImage(layer.image) &&
          (layer.angle === undefined || Number.isFinite(layer.angle) && Math.abs(layer.angle)<=360), loc+'.layers');
        fields(layer,loc+'.layers',['image','rect','angle','enter','bleed']);
        if ('bleed' in layer) check(typeof layer.bleed === 'boolean',loc+'.layers.bleed');
        // An uncropped portrait can extend past the canvas. Interactive
        // regions always use the stricter in-bounds test below.
        const r = layer.rect;
        check(layer.bleed ? numbers(r,4) && r[2]>0 && r[3]>0 && overlap(r,[0,0,...canvas]) : fits(r),
          loc+'.layers.rect');
        checkMotion(layer,loc+'.layers');
      }
      const seen = new Set();
      view.controls.forEach((control, i) => {
        const at = loc + '.controls[' + i + ']';
        check(isObject(control) && titleCommands.has(control.command), at + '.command');
        if (control.command==='replay') check(game.replay?.enabled,at+'.command');
        fields(control, at, ['command','rect','label','theme','images','format','modeId','entry','target','paint','enter']);
        checkMotion(control,at);
        const { command, theme, rect, label, images = {}, modeId, entry } = control;
        check(command === 'quick' ? ['single','east','south'].includes(control.format) : !('format' in control), at + '.format');
        if (command === 'theme') check(isText(theme) && game.themes?.some(t => t[0] === theme), at + '.theme');
        if (command === 'mode') {
          const mode = game.modes?.find(m => m.id === modeId);
          check(mode, at + '.modeId');
          check(mode.entries.includes(entry), at + '.entry');
        } else check(!('modeId' in control || 'entry' in control), at + '.command');
        if (command === 'page') check(views.has(control.target) && control.target !== key, at+'.target');
        else check(!('target' in control), at+'.target');
        const id = command === 'page' ? 'page:'+control.target : command === 'mode' ? 'mode:' + modeId + ':' + entry : command === 'theme' ? 'theme:' + theme : command;
        check(!seen.has(id), at + '.command');
        seen.add(id);
        check(isText(label), at + '.label');
        check(numbers(rect, 4), at + '.rect');
        if ('paint' in control) check(fits(control.paint) && overlap(rect,control.paint) && images?.normal, at+'.paint');
        check(fits(rect) && (!tools || !overlap(tools,rect)) &&
          !view.controls.slice(0,i).some(c => overlap(c.rect, rect)), at + '.rect');
        check(isObject(images) && Object.entries(images).every(([s,p]) => states.includes(s) && isImage(p)), at + '.images');
      });
    }
    for (const [key,view] of views)
      checkPage(view, key === 'home' ? loc : loc+'.pages.'+key, key);
    // A menu must be reachable without a save or an installed script. The
    // home action and the way back must both work in each orientation.
    function reach(reverse) {
      const seen = new Set(['home']);
      for (const active of seen) {
        for (const [key,view] of views) for (const {command,target} of view.controls)
          if (command === 'page' && active === (reverse ? target : key)) seen.add(reverse ? key : target);
      }
      return seen.size === views.size;
    }
    if (![...views.values()].some(v=>v.controls.some(c=>c.command==='choose')))
      throw Error(`${game.id}.screens${loc}.controls.choose: この向きのタイトルまたはそのページに、フリー対局の対局準備（command: "choose"）が1か所以上必要です`);
    check(reach(false) && reach(true), loc + '.pages');
    for (const [key,view] of views)
      check(view.controls.some(c=>c.command!=='resume' && c.command!=='mode'),
        (key === 'home' ? loc : loc+'.pages.'+key) + '.controls');
  }
}
