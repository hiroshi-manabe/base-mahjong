import './tile-material.css';
import { enableTileCoating, setWhiteMark } from '../tiles.js';
import { setWallTextures } from './tile-overlays.js';

// Use one rasterization of each asset for both views. In particular, do
// not embed author SVG markup into the game or sample animated SVGs live.
async function raster(path, retry) {
  const response = await fetch(import.meta.env.BASE_URL + path, {
    signal: AbortSignal.timeout(6000), cache: retry ? 'reload' : 'default',
  });
  if (!response.ok) throw Error('Tile image unavailable');
  const source = new Image();
  source.src = URL.createObjectURL(await response.blob());
  try {
    await source.decode();
  } finally {
    URL.revokeObjectURL(source.src);
  }
  const sheet = document.createElement('canvas');
  sheet.width = 240;
  sheet.height = 320;
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, 240, 320);
  const pixels = ctx.getImageData(0, 0, 240, 320);
  if (!pixels.data.some((value, i) => i % 4 === 3 && value)) throw Error('Empty tile artwork');
  const blob = await new Promise(resolve => sheet.toBlob(resolve));
  sheet.width = 0;
  if (!blob) throw Error('Tile image unavailable');
  return { url: URL.createObjectURL(blob), pixels };
}

async function marking(url) {
  const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
  image.setAttribute('width', '120');
  image.setAttribute('height', '160');
  image.setAttribute('href', url);
  await image.decode();
  return image;
}

const defaults = new Map();
let installed;
export let tileSurface;

export async function prepareMaterial(material) {
  const key = JSON.stringify(material);
  // Unchanged artwork needs no network access, even when the finish changes.
  const retry = installed?.key === key;
  if (retry && installed.complete) return;
  let complete = true;
  const textures = {}, urls = {}, marks = new Map(), loaded = new Map();
  const assets = [];
  async function read(path, apply) {
    try {
      if (!loaded.has(path)) loaded.set(path, raster(path, retry).then(asset => {
        assets.push(asset.url);
        return asset;
      }));
      await apply(await loaded.get(path));
    } catch {
      // One broken image must never blank an engraving or block the hand.
      complete = false;
      console.warn('Using the default tile artwork for', path);
    }
  }
  const tasks = [];
  for (const side of ['face', 'back']) {
    const path = material[side + 'Texture'];
    if (path) tasks.push(read(path, async ({ url, pixels }) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      textures[side] = pixels;
      urls[side] = url;
    }));
  }
  for (const [code, path] of Object.entries(material.markings ?? {}))
    tasks.push(read(path, async ({ url }) => marks.set(code, await marking(url))));
  await Promise.all(tasks);
  // Keep raw pixels only for the two material maps. The atlas now owns
  // the engravings, so release the per-file promises and their pixel data.
  loaded.clear();
  return { key, complete, material, textures, urls, marks, dispose: () => assets.forEach(url => URL.revokeObjectURL(url)) };
}

function installMarks(marks) {
  // Retain the decoded, bundled image nodes for per-code resets. Updating
  // symbols also updates existing <use> references in results and indicators.
  for (const code of new Set([...(tileSurface?.marks.keys() ?? []), ...marks.keys()])) {
    const symbol = document.getElementById('tile-atlas').querySelector('#' + code);
    if (!defaults.has(code)) defaults.set(code, [...symbol.childNodes]);
    if (marks.has(code)) symbol.replaceChildren(marks.get(code));
    else symbol.replaceChildren(...defaults.get(code));
  }
  setWhiteMark(marks.has('z5'));
}

// An explicit finish hides the back print, even if it is opaque. Keep
// the decoded set for returning to the theme without a second download.
export function installMaterial(surface, plainBack) {
  if (!surface && tileSurface?.plainBack === plainBack) return;
  const old = installed;
  if (surface) {
    installMarks(surface.marks);
    installed = surface;
  }
  const { material, marks } = installed;
  const textures = plainBack ? { face: installed.textures.face } : installed.textures;
  const urls = plainBack ? { face: installed.urls.face } : installed.urls;
  const body = document.body;
  for (const side of ['face', 'back']) {
    const gloss = material[side + 'Gloss'];
    const url = urls[side];
    if (url || gloss != null) enableTileCoating();
    body.toggleAttribute('data-tile-' + side, !!url || gloss != null);
    body.style.setProperty('--tile-' + side + '-texture', url ? 'url("' + url + '")' : 'none');
    body.style.setProperty('--tile-' + side + '-gloss', gloss ?? material.gloss);
  }
  setWallTextures(urls);
  tileSurface = { material, textures, marks, plainBack };
  if (surface) old?.dispose();
}
