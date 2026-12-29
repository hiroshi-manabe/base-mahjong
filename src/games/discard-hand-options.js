import { isImage } from './screens.js';

export const handEffectKeys = Object.freeze([
  'discardHand', 'drawHand', 'meldHand', 'winHand', 'tenpaiHand', 'notenHand',
]);
export const handEffectTargets = Object.freeze(handEffectKeys.map(key => 'table.' + key));

const seats = ['self', 'right', 'across', 'left'];
const poses = ['reach', 'grip', 'release'];
const defaults = { grip:[.5,.16], width:5, angle:0, opacity:1, shadow:true };
const inRange = (x,min,max) => Number.isFinite(x) && x >= min && x <= max;
const localImage = path => isImage(path) && path.startsWith('./') && !/\/\.|\.\./.test(path);

export function validateDiscardHand(config, fields, fail, people, key = 'discardHand') {
  const root = 'table.effects.' + key;
  let hasImage = false;
  function check(value, path, level) {
    if (value === false) return;
    const spec = typeof value === 'string' ? { image:value } : value;
    const keys = ['image', 'poses', ...Object.keys(defaults)];
    if (level !== 'seat') keys.push('seats');
    if (level === 'root') keys.push('characters');
    fields(spec,path,keys);
    if ('image' in spec) {
      if (!localImage(spec.image)) fail(path+'.image');
      hasImage = true;
    }
    if ('grip' in spec && (!Array.isArray(spec.grip) || spec.grip.length !== 2 ||
        !spec.grip.every(n=>inRange(n,0,1)))) fail(path+'.grip');
    if ('width' in spec && !inRange(spec.width,.25,20)) fail(path+'.width');
    if ('angle' in spec && !inRange(spec.angle,-360,360)) fail(path+'.angle');
    if ('opacity' in spec && !inRange(spec.opacity,0,1)) fail(path+'.opacity');
    if ('shadow' in spec && typeof spec.shadow !== 'boolean') fail(path+'.shadow');
    if ('poses' in spec) {
      fields(spec.poses,path+'.poses',poses);
      for (const [name,image] of Object.entries(spec.poses))
        if (!localImage(image)) fail(path+'.poses.'+name);
    }
    if ('seats' in spec) {
      fields(spec.seats,path+'.seats',seats);
      for (const [seat,entry] of Object.entries(spec.seats)) check(entry,path+'.seats.'+seat,'seat');
    }
    if ('characters' in spec) {
      fields(spec.characters,path+'.characters',[...people]);
      for (const [id,entry] of Object.entries(spec.characters)) check(entry,path+'.characters.'+id,'character');
    }
  }
  check(config,root,'root');
  if (config !== false && !hasImage) fail(root+'.image');
}

// All paths have already been resolved against the game at build time.
// A seat override can adjust the grip without replacing the character art.
// Replacing the image also drops any poses drawn for a different hand.
export function resolveDiscardHand(config, seat, characterId) {
  const name = seats[seat];
  if (!config || !name) return;
  const character = config.characters?.[characterId];
  const result = { ...defaults };
  let images = {};
  for (const layer of [config, character, config.seats?.[name], character?.seats?.[name]]) {
    if (layer === false) return;
    if (!layer) continue;
    const spec = typeof layer === 'string' ? { image:layer } : layer;
    if (spec.image) {
      result.image = spec.image;
      images = {};
    }
    Object.assign(images,spec.poses);
    for (const key of Object.keys(defaults)) if (key in spec) result[key] = spec[key];
  }
  if (!result.image) return;
  result.grip = Object.freeze([...result.grip]);
  for (const pose of poses) images[pose] ??= result.image;
  result.poses = Object.freeze(images);
  return Object.freeze(result);
}

export function discardHandImages(config) {
  const images = new Set();
  function visit(spec) {
    if (!spec) return;
    if (typeof spec === 'string') return images.add(spec);
    if (spec.image) images.add(spec.image);
    for (const image of Object.values(spec.poses ?? {})) images.add(image);
    for (const entry of Object.values(spec.seats ?? {})) visit(entry);
    for (const entry of Object.values(spec.characters ?? {})) visit(entry);
  }
  visit(config);
  return images;
}
