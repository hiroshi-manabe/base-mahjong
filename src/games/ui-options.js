import { isImage } from './screens.js';
import { validateFonts } from './ui-font-options.js';
import { iconRoles, iconStates } from './icon-roles.js';

const local = path => isImage(path) && path.startsWith('./') && !/\.\.|\/\./.test(path);
const safeString = text => typeof text === 'string' && text.trim() && !/[\0-\x1f\x7f]/.test(text);
function validateIcons(icons, fields, fail) {
  fields(icons, 'ui.icons', Object.values(iconRoles));
  function validateArt(art, key, button = false) {
    if (typeof art === 'string') {
      if (!local(art)) fail(key);
      return;
    }
    fields(art, key, button ? iconStates : [...iconStates,'mode','button']);
    if ('button' in art) validateArt(art.button, key + '.button', true);
    if ('mode' in art && !['mask','color'].includes(art.mode)) fail(key + '.mode');
    if (!('normal' in art) && !('button' in art && Object.keys(art).length === 1)) fail(key + '.normal');
    for (const state of iconStates)
      if (state in art && !local(art[state])) fail(key + '.' + state);
  }
  for (const [role, art] of Object.entries(icons)) validateArt(art, 'ui.icons.' + role);
}

export function validateUI(ui, fields, fail) {
  fields(ui, 'ui', ['fonts','mode','labels','buttons','sprites','names','icons']);
  if ('icons' in ui) validateIcons(ui.icons, fields, fail);
  if ('fonts' in ui) validateFonts(ui.fonts, fields, fail);
  for (const key of ['labels','buttons']) {
    if (!(key in ui)) continue;
    const labels = ui[key];
    if (!labels || typeof labels !== 'object' || Array.isArray(labels)) fail('ui.' + key);
    for (const [label,path] of Object.entries(labels))
      if (!safeString(label) || label.trim() !== label || !local(path)) fail('ui.' + key + '.' + label);
  }
  if ('mode' in ui && !['text','numbers','sprites'].includes(ui.mode)) fail('ui.mode');
  if ('names' in ui && !['text','sprites'].includes(ui.names)) fail('ui.names');
  if ('sprites' in ui) {
    const sheet = ui.sprites;
    fields(sheet, 'ui.sprites', ['image','characters','columns','widths']);
    if (!local(sheet.image)) fail('ui.sprites.image');
    if (!safeString(sheet.characters) || /\s/u.test(sheet.characters) ||
        new Set(sheet.characters).size !== [...sheet.characters].length) fail('ui.sprites.characters');
    if (!Number.isInteger(sheet.columns) || sheet.columns < 1 || sheet.columns > 256) fail('ui.sprites.columns');
    if ('widths' in sheet) {
      fields(sheet.widths, 'ui.sprites.widths', [...sheet.characters]);
      for (const n of Object.values(sheet.widths))
        if (!Number.isFinite(n) || n < .1 || n > 2) fail('ui.sprites.widths');
    }
  } else if (ui.mode === 'sprites' || ui.mode === 'numbers' || ui.names === 'sprites') fail('ui.sprites');
}

// The logical string remains unchanged even if a replacement is missing.
// Short numbers can be assembled independently in an otherwise text UI.
export function createAlphabet(sheet) {
  const { characters, columns, widths } = sheet;
  const rows = Math.ceil([...characters].length / columns);
  const offset = (n, count) => count > 1 ? (100 * n / (count - 1)) + '%' : '0%';
  const alphabet = new Map();
  for (const [index, char] of [...characters].entries()) {
    const width = widths?.[char] ?? (/[!-~±−]/.test(char) ? .6 : 1);
    alphabet.set(char, { width, position: offset(index % columns, columns) + ' ' + offset(Math.floor(index / columns), rows) });
  }
  return { rows, columns, alphabet };
}
