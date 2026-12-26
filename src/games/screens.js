// Checked in the build and by author-facing tests. Keep the rule set finite:
// commands invoke existing handlers, never source code from the manifest.
const titleCommands = new Set(['choose', 'quick', 'resume', 'book', 'stats', 'help', 'yaku', 'credits', 'theme', 'mode']);
const states = ['normal', 'pressed', 'disabled', 'selected'];
const templates = ['classic', 'illustrated'];
const properties = {
  title: ['template', 'quick', 'subtitle', 'seal', 'background', 'preview', 'featured', 'bookSubtitle', 'emblem', 'landscape', 'portrait'],
  setup: ['template', 'caption', 'background', 'seatBackground', 'images'],
  book: ['template', 'caption', 'heading'],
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
  for (const [key, screen] of Object.entries(screens)) {
    check(Object.hasOwn(properties, key) && isObject(screen), '.' + key);
    fields(screen, '.' + key, properties[key]);
    check(screen.template === undefined || templates.includes(screen.template) ||
      key === 'title' && screen.template === 'artwork', '.' + key + '.template');
    if (screen.caption !== undefined) check(['name','style'].includes(screen.caption), '.' + key + '.caption');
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
    fields(spec, loc, ['canvas', 'background', 'controls']);
    check(isImage(spec.background), loc + '.background');
    check(Array.isArray(spec.controls), loc + '.controls');
    const seen = new Set();
    spec.controls.forEach((control, i) => {
      const at = loc + '.controls[' + i + ']';
      check(isObject(control) && titleCommands.has(control.command), at + '.command');
      fields(control, at, ['command','rect','label','theme','images','format','modeId','entry']);
      const { command, theme, rect, label, images = {}, modeId, entry } = control;
      check(command === 'quick' ? ['single','east','south'].includes(control.format) : !('format' in control), at + '.format');
      if (command === 'theme') check(isText(theme) && game.themes?.some(t => t[0] === theme), at + '.theme');
      if (command === 'mode') {
        const mode = game.modes?.find(m => m.id === modeId);
        check(mode, at + '.modeId');
        check(mode.entries.includes(entry), at + '.entry');
      } else check(!('modeId' in control || 'entry' in control), at + '.command');
      const id = command === 'mode' ? 'mode:' + modeId + ':' + entry : command === 'theme' ? 'theme:' + theme : command;
      check(!seen.has(id), at + '.command');
      seen.add(id);
      check(isText(label), at + '.label');
      check(numbers(rect, 4), at + '.rect');
      const [x,y,w,h] = rect;
      check(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= spec.canvas[0] && y+h <= spec.canvas[1] &&
        !spec.controls.slice(0,i).some(c => overlap(c.rect, rect)), at + '.rect');
      check(isObject(images) && Object.entries(images).every(([s,p]) => states.includes(s) && isImage(p)), at + '.images');
    });
    check(seen.has('choose'), loc + '.controls.choose');
  }
}
