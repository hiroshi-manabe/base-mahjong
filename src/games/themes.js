import { t } from '../i18n/index.js';
import { sheets } from '../tile-surfaces.js';
import { prepareMaterial, installMaterial } from './tile-material.js';
import { resolveMaterial } from './render-options.js';
import { game } from './catalog.js';

const finishes = game.finishes || {bamboo:[t('竹色'),'#cc8a39']};
const rendering = game.table?.rendering;
const defaultBack = id => (rendering?.mode === 'physical' && rendering.material?.back) || finishes[id][1];
const themes = (game.themes || [['plain',t('標準'),'bamboo','#0e4941']]).map(([id,label,back,cloth,path])=>{
  if (path) {
    const url = new URL(import.meta.env.BASE_URL + path,document.baseURI);
    cloth = "url('" + url.href + "') center/100% 100% no-repeat " + cloth;
  }
  return [id,label,back,cloth];
});
const current = prefs => themes.find(t => t[0] === prefs.theme) || themes[0];

export function themeButtons(prefs, settings = false) {
  if (!game.themes) return '';
  const options = themes.map(([key, name, back, cloth]) =>
    `<button data-theme="${key}" aria-pressed="${current(prefs)[0] === key}"><i style="--cloth:${cloth};--sample:${defaultBack(back)}"></i>${name}</button>`).join('');
  const backs = Object.entries(finishes).map(([id,[label]]) =>
    `<option value="${id}" ${prefs.back === id ? 'selected' : ''}>${label}</option>`).join('');
  return `<div class="theme-row" role="group" aria-label="${t('卓のテーマ')}">${options}</div>` +
    (settings ? `<label class="music-choice">${t('牌の背面')}<select data-back><option value="">${t('テーマに合わせる')}</option>${backs}</select></label>` : '');
}

export function applyTheme(prefs) {
  const [key,, back, cloth] = current(prefs);
  document.body.dataset.cloth = key;
  const options = game.themeOptions?.[key];
  if (options?.accent) document.body.style.setProperty('--game-accent',options.accent);
  else document.body.style.removeProperty('--game-accent');
  document.body.style.setProperty('--cloth', cloth);
  // A preferred finish overrides the game default on every surface.
  const override = Object.hasOwn(finishes, prefs.back);
  const material = resolveMaterial(rendering?.material, options?.material);
  return paintBacks(override ? prefs.back : back, override ? finishes[prefs.back][1] : defaultBack(back),
    material, override && !!material.backTexture);
}

// Only the blank body sheets contain the ochre laminate. Remap chroma
// before compositing ink, highlights, shadow and animation (same UVs).
const pending = new Map();
let requested;
async function tint(source, color) {
  const img = new Image();
  img.src = source;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0,0,img.width,img.height);
  const rgb = color.slice(1).match(/../g).map(c => parseInt(c,16));
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const chroma = data[i] - data[i + 2];
    if (chroma <= 30) continue;
    const weight = Math.min(1,(chroma - 30) / 42);
    const light = chroma / 147;
    const shine = data[i + 2] - light * 57;
    for (let k = 0; k < 3; k++) data[i+k] += weight * (light * rgb[k] + shine - data[i+k]);
  }
  ctx.putImageData(pixels,0,0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve));
  if (!blob) throw Error('Cannot create tile surface');
  img.src = URL.createObjectURL(blob);
  await img.decode();
  return img.src;
}
async function paintBacks(finish, color, material, plainBack) {
  const request = requested = { finish, color };
  if (color.toLowerCase() !== '#cc8a39' && !pending.has(color))
    pending.set(color, Promise.all(sheets.map(([,src]) => tint(src, color))));
  // Commit the sheets, atlas and physical material in a single frame.
  const [result, surface] = await Promise.all([
    pending.get(color)?.catch(() => { pending.delete(color); }),
    prepareMaterial(material),
  ]);
  if (requested !== request) {
    surface?.dispose();
    return;
  }
  installMaterial(surface, plainBack);
  sheets.forEach(([name], i) => {
    const prop = '--skin-' + name;
    if (result) document.body.style.setProperty(prop, 'url("' + result[i] + '")');
    else document.body.style.removeProperty(prop);
  });
  document.body.style.setProperty('--skin-backing', result ? color : '#cc8a39');
  document.body.dataset.finish = result || color.toLowerCase() === '#cc8a39' ? finish : 'bamboo';
}
