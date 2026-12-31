import { game } from './catalog.js';
import { seating } from './players.js';
import { freeRoster } from './roster.js';
import { numberedArt } from './numbered.js';

export const roster = game.players;
// The book, opponent filters and title count refer to the cast. Personal
// avatars still have stable IDs for portraits, voices and saved games.
export const cast = roster.filter(person => !person.avatarOnly);
export const personalAvatars = roster.filter(person => person.avatarOnly);
const gated = roster.some(p => p.availability);
let access;
export function refreshRoster() {
  if (!gated && access) return;
  let storage;
  try { if (gated) storage = localStorage; } catch { /* Use the initial cast. */ }
  access = freeRoster(game,storage);
}
refreshRoster();
if (gated && typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (!event.key || event.key.startsWith(game.prefix+'mode.')) refreshRoster();
});
export const availability = id => access(id);
export const { validSeats, drawSeats, canPick, pickSeat } = seating(roster,availability);
export const character = id => roster.find(p => p.id === id);
export const poses = { rest: '通常', riichi: '立直', call: '鳴き', win: '和了', yakuman: '役満' };
const { standing: stand, portraits } = game.art || {};
const numbered = game.art?.numbered && numberedArt(game.art);
const image = (path,id,pose) => import.meta.env.BASE_URL + path.replace('{id}',game.art?.ids?.[id] || id).replace('{pose}',pose);

// Share the exact same ID aliases, active theme and deployment base as the
// built-in views. Only files selected by this game's registry are addressable.
const localImages = new Set(game.localImages);
const portraitPoses = new Set(['face','happy','sad',...Object.keys(poses)]);
export const art = Object.freeze({
  image(path) {
    return localImages.has(path) ? import.meta.env.BASE_URL+'games/'+game.id+'/'+path.slice(2) : null;
  },
  standing(id) {
    const path = game.themeOptions?.[document.body.dataset.cloth]?.standing || stand;
    return path && character(id) ? image(path,id,'standing') : null;
  },
  portrait(id,pose = 'face') {
    return portraits && character(id) && portraitPoses.has(pose) ? image(portraits,id,pose) : null;
  },
  get result() { return game.art?.result ? import.meta.env.BASE_URL+game.art.result : null; },
});

export function avatar(id, cls = 'portrait', mood = 'normal') {
  if (!character(id)) return '';
  if (numbered) return numbered.avatar(id,cls,mood);
  if (!portraits) return '';
  const face = mood === 'happy' || mood === 'sad' ? mood : 'face';
  return `<img class="${cls} guest-face" src="${image(portraits,id,face)}" width="216" height="${face === 'face' ? 144 : 216}" draggable="false" alt="">`;
}
export function standing(id) {
  const src = art.standing(id);
  if (!src) return '';
  return `<img class="standing-art" src="${src}" width="400" height="800" draggable="false" alt="">`;
}
export function illustration(id, sceneClass, variant, seat) {
  if (!character(id)) return '';
  if (numbered) return numbered.scene(id,sceneClass,variant,seat);
  const pose = variant || (sceneClass === 'call-art' ? 'call' : 'rest');
  if (!portraits || !Object.hasOwn(poses, pose)) return '';
  return `<span class="duel-art ${sceneClass} guest-art" data-portrait="${id}" data-character="${id}" data-pose="${pose}" aria-hidden="true" style="background-image:url('${image(portraits,id,'face')}')"><img src="${image(portraits,id,pose)}" draggable="false" alt=""></span>`;
}

// Keep the current seats warm, starting with the always-visible portraits.
let seated = [];
export function prepareArt(ids) {
  seated = [];
  if (!portraits) return;
  const cast = new Set(ids);
  for (const pose of ['face', ...Object.keys(poses), 'happy', 'sad']) {
    for (const id of cast) {
      if (!character(id)) continue;
      const img = new Image();
      if (!['face','rest'].includes(pose)) img.fetchPriority = 'low';
      img.src = image(portraits,id,pose);
      seated.push(img);
    }
  }
}
