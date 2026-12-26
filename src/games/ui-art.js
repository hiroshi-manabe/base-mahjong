import './ui-art.css';
import { installIcons } from './ui-icons.js';
import { installFonts } from './ui-fonts.js';
import { createAlphabet } from './ui-options.js';
import { textRole } from './ui-roles.js';

const cssURL = path => 'url("' + new URL(import.meta.env.BASE_URL + path, document.baseURI).href + '")';
const node = name => document.createElement('bm-' + name);

// Do not hide the source for invalid assets, including a transparent
// cell in an otherwise valid sprite sheet.
async function decode(file, sheet, mask = false) {
  const image = new Image();
  image.src = import.meta.env.BASE_URL + file;
  let timer;
  try {
    await Promise.race([image.decode(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('UI image timed out')), 5000);
    })]);
  } finally { clearTimeout(timer); }
  const { naturalWidth: w, naturalHeight: h } = image;
  const { columns = 1, rows = 1 } = sheet ?? {};
  if (!w || !h || (sheet && (w % columns || h % rows || w / columns !== h / rows)))
    throw Error('Invalid dimensions');
  const canvas = document.createElement('canvas');
  canvas.width = 16 * columns;
  canvas.height = 16 * rows;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  function painted(index) {
    const start = 16 * ((index % columns) + Math.floor(index / columns) * canvas.width);
    let visible = false, clear = false;
    for (let y = 0; y < 16; ++y) for (let x = 0; x < 16; ++x) {
      const alpha = data[4 * (start + y * canvas.width + x) + 3];
      if (alpha > 0) visible = true;
      if (alpha < 255) clear = true;
    }
    // A fully opaque glyph mask would show a solid block. A full-colour
    // label, by contrast, may legitimately include its own background.
    return visible && (!(sheet || mask) || clear);
  }
  if (sheet) {
    let i = 0;
    for (const ch of sheet.alphabet.keys()) if (!painted(i++)) sheet.alphabet.delete(ch);
  } else if (!painted(0)) throw Error('Empty artwork');
  return cssURL(file);
}

// One template per character. The containing run uses the original
// label's line metrics. No image dimensions enter the hit-test layout.
function cellsFor({ alphabet }) {
  const cells = new Map();
  for (const [ch, {width, position}] of alphabet) {
    const cell = node('g');
    cell.style.setProperty('--advance', width);
    cell.style.setProperty('--offset', position);
    cells.set(ch, cell);
  }
  for (const space of [' ', '　', '\u00a0']) {
    const blank = node('space');
    blank.style.setProperty('--advance', space === '　' ? 1 : .32);
    cells.set(space, blank);
  }
  return cells;
}

function picture(text, art, cells, selected = false) {
  if (!text || (!art && (!cells || ![...text].every(ch => cells.has(ch))))) return;
  const word = node('word');
  word.dataset.uiArt = art ? 'label' : 'sprite';
  const source = node('source');
  source.textContent = text;
  const ink = node('ink');
  ink.setAttribute('aria-hidden', 'true');
  if (art) ink.style.backgroundImage = art;
  else {
    let width = 0;
    for (const ch of text) {
      const glyph = cells.get(ch);
      if (selected) width += Number(glyph.style.getPropertyValue('--advance'));
      ink.append(glyph.cloneNode());
    }
    if (selected) word.style.setProperty('--selection-width', width + 'em');
  }
  // The select already owns its text, so its graphical copy has no source.
  if (!selected) word.append(source);
  word.append(ink);
  return word;
}

function renderer(ui, labels, buttons, cells) {
  const mode = ui.mode ?? (ui.sprites ? 'sprites' : 'text');
  const names = ui.names ?? 'text';
  const imageFor = (text, selected = false) => picture(text, labels.get(text),
    mode === 'sprites' || (mode === 'numbers' && /^[+\-−±0-9.,% ]+$/.test(text)) ? cells : null, selected);
  function paint(textNode) {
    const role = textRole(textNode);
    if ((role !== 'ui' && role !== 'name') || textNode.parentElement instanceof SVGElement) return;
    const value = textNode.data;
    const text = value.trim();
    // Never interpret an author's strings as HTML or selectors.
    const button = buttons.size && textNode.parentElement.closest('button');
    const label = (button ? buttons.get(text) : undefined) ?? labels.get(text);
    const full = role === 'name' ? names === 'sprites' : mode === 'sprites';
    const numbers = role === 'ui' && mode === 'numbers';
    if (!label && !full && !numbers) return;
    let changed = false;
    const result = document.createDocumentFragment();
    const start = value.indexOf(text);
    result.append(value.slice(0, start));
    // Preserve spaces within a label as one flex item, including amounts
    // and their units. Preserve explicit line breaks in the rules summary.
    const parts = label ? [text] : full ? text.split(/([\n\r\t]+)/) : text.split(/([+\-−±]?\d[\d,.]*%?)/u);
    for (const part of parts) {
      if (!part) continue;
      const art = label || full || /\d/.test(part) ? picture(part, label, cells) : null;
      if (art) changed = true;
      result.append(art ?? part);
    }
    result.append(value.slice(start + text.length));
    if (changed) textNode.replaceWith(result);
  }

  function updatePicker(select) {
    if (select.multiple || select.size > 1 || select.closest('[data-quote],[data-font=message],[data-font=prose]')) return;
    const word = imageFor(select.selectedOptions[0]?.label ?? '', true);
    let host = select.parentElement;
    if (host.localName !== 'bm-picker') {
      if (!word) return;
      host = node('picker');
      select.replaceWith(host);
      host.append(select);
    }
    host.querySelector('bm-word')?.remove();
    select.toggleAttribute('data-ui-picker', !!word);
    if (word) {
      word.setAttribute('aria-hidden','true');
      host.append(word);
    }
  }
  // Keep the SVG geometry and its accessible description. Position any
  // available HTML glyphs using the same axes as the original tick labels.
  function chart(svg) {
    if (svg.parentElement.localName === 'bm-plot') return;
    const { width, height } = svg.viewBox.baseVal;
    const plot = node('plot');
    for (const label of svg.querySelectorAll('text')) {
      const word = imageFor(label.textContent);
      if (!word) continue;
      const x = Number(label.getAttribute('x')), y = Number(label.getAttribute('y'));
      word.style.left = (100 * x / width) + '%';
      word.style.top = (100 * (y - 5) / height) + '%';
      word.setAttribute('aria-hidden','true');
      plot.append(word);
      label.setAttribute('data-ui-axis','');
    }
    if (!plot.childElementCount) return;
    plot.style.setProperty('--axis-width',width);
    svg.replaceWith(plot);
    plot.prepend(svg);
  }
  return {paint, updatePicker, chart};
}

function observe({ paint, updatePicker, chart }) {
  const skip = 'bm-word,bm-picker,#tile-atlas,svg,style,script,.mj-tile,canvas,select,textarea';
  function render(root) {
    if (root.parentElement?.closest('[data-mode-content]') || root.matches?.('[data-mode-content]')) return;
    if (root.nodeType === Node.TEXT_NODE) return paint(root);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    if (root.localName === 'select') return updatePicker(root);
    if (root.matches('svg.style-chart, svg.trend')) return chart(root);
    if (root.matches(skip)) return;
    for (const child of [...root.childNodes]) render(child);
  }
  function refreshed({target}) {
    if (target.localName !== 'select') return;
    // A scoring preset may also change sibling selects without events.
    queueMicrotask(() => {
      if (!target.isConnected) return;
      if (target.form) target.form.querySelectorAll('select').forEach(updatePicker);
      else updatePicker(target);
    });
  }
  document.addEventListener('change', refreshed, true);
  const options = {childList:true, subtree:true, characterData:true};
  const observer = new MutationObserver(records => {
    // Mutations introduced by painting must never cause a second paint.
    observer.disconnect();
    try {
      for (const record of records) {
        if (!record.target.isConnected || record.target instanceof SVGElement) continue;
        const parent = record.target.parentElement;
        if (record.type === 'characterData' && parent?.localName === 'bm-source') {
          const word = parent.parentElement;
          const source = record.target;
          word.replaceWith(source);
          paint(source);
        } else if (record.type === 'characterData') paint(record.target);
        else if (record.target.closest('select')) updatePicker(record.target.closest('select'));
        else for (const item of record.addedNodes) if (item.isConnected) render(item);
      }
    } finally { observer.observe(document.body, options); }
  });
  render(document.body);
  observer.observe(document.body, options);
}

export async function installUI(ui) {
  if (ui.fonts) installFonts(ui.fonts);
  await Promise.all([installLettering(ui), installIcons(ui.icons, decode)]);
  document.body.toggleAttribute('data-ui-ready', true);
}

async function installLettering(ui) {
  const labels = new Map(), buttons = new Map();
  const sheet = ui.sprites && createAlphabet(ui.sprites);
  const pending = [];
  for (const [files, map] of [[ui.labels,labels],[ui.buttons,buttons]]) {
    for (const [text, file] of Object.entries(files ?? {}))
      pending.push(decode(file).then(image => map.set(text,image)));
  }
  let cells;
  if (sheet && CSS.supports('mask-image','url("mask")')) {
    pending.push(decode(ui.sprites.image, sheet).then(url => {
      document.body.style.setProperty('--ui-sheet',url);
      document.body.style.setProperty('--ui-grid',sheet.columns * 100 + '% ' + sheet.rows * 100 + '%');
      cells = cellsFor(sheet);
      if (ui.mode === 'sprites' || !ui.mode) {
        document.body.toggleAttribute('data-ui-sprites',true);
        for (const [id,ch] of [['dealer','親'],['even','±'],['plus','＋'],['minus','−']]) {
          if (!sheet.alphabet.has(ch)) continue;
          document.body.style.setProperty('--ui-' + id, sheet.alphabet.get(ch).position);
          document.body.toggleAttribute('data-ui-' + id,true);
        }
      }
    }));
  }
  const done = await Promise.allSettled(pending);
  if (done.some(job => job.status === 'rejected'))
    console.warn('One or more UI images are unavailable. Using fallback labels.');
  if (cells || labels.size || buttons.size) observe(renderer(ui, labels, buttons, cells));
}
