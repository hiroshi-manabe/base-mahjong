import { sheets } from '../../tile-surfaces.js';

// Each preset owns the cloth and default tile finish. The back
// can also be chosen independently, without changing any face artwork.
const finishes = {
  bamboo: ['竹色', '#cc8a39'],
  sky: ['空色', '#458cc9'],
  jade: ['翡翠', '#2caa86'],
  plum: ['紅梅', '#cf5b75'],
};
const themes = [
  ['green', '若竹', 'bamboo', 'radial-gradient(ellipse at center,#196453,#09372f)'],
  ['blue', '青海', 'sky', 'repeating-radial-gradient(ellipse at bottom,#c7e3ff0b 0 1px,transparent 2px 12px) 0 0/66px 33px,radial-gradient(ellipse,#205582,#102c4a)'],
  ['ink', '墨', 'jade', 'repeating-linear-gradient(45deg,#ffffff06 0 1px,transparent 1px 6px),radial-gradient(ellipse,#394550,#171e27)'],
  ['violet', '紫苑', 'plum', 'repeating-linear-gradient(60deg,#ffe2ff0a 0 1px,transparent 1px 28px),repeating-linear-gradient(-60deg,#ffe2ff0a 0 1px,transparent 1px 28px),radial-gradient(ellipse,#634569,#311e41)'],
];
const current = prefs => themes.find(t => t[0] === prefs.theme) || themes[0];

export function themeButtons(prefs, settings = false) {
  const options = themes.map(([key, name, back, cloth]) =>
    `<button data-theme="${key}" aria-pressed="${current(prefs)[0] === key}"><i style="--cloth:${cloth};--sample:${finishes[back][1]}"></i>${name}</button>`).join('');
  const backs = Object.entries(finishes).map(([id,[label]]) =>
    `<option value="${id}" ${prefs.back === id ? 'selected' : ''}>${label}</option>`).join('');
  return `<div class="theme-row" role="group" aria-label="卓のテーマ">${options}</div>` +
    (settings ? `<label class="music-choice">牌の背面<select data-back><option value="">テーマに合わせる</option>${backs}</select></label>` : '');
}

export function applyTheme(prefs) {
  const [key,, back, cloth] = current(prefs);
  document.body.dataset.cloth = key;
  document.body.style.setProperty('--cloth', cloth);
  const finish = Object.hasOwn(finishes, prefs.back) ? prefs.back : back;
  return paintBacks(finish);
}

// Only the blank body sheets contain the ochre laminate. Remap chroma
// before compositing ink, highlights, shadow and animation (same UVs).
const pending = new Map();
let requested;
async function tint(source, finish) {
  const img = new Image();
  img.src = source;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0,0,img.width,img.height);
  const rgb = finishes[finish][1].slice(1).match(/../g).map(c => parseInt(c,16));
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
async function paintBacks(finish) {
  requested = finish;
  if (finish !== 'bamboo' && !pending.has(finish))
    pending.set(finish, Promise.all(sheets.map(([,src]) => tint(src, finish))));
  let result;
  try { result = await pending.get(finish); }
  catch { pending.delete(finish); } // Use the original set if the device cannot render a sheet.
  if (requested !== finish) return;
  sheets.forEach(([name], i) => {
    const prop = '--skin-' + name;
    if (result) document.body.style.setProperty(prop, 'url("' + result[i] + '")');
    else document.body.style.removeProperty(prop);
  });
  document.body.dataset.finish = result ? finish : 'bamboo';
}
