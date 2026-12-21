import { roster } from './roster.js';

const root = import.meta.env.BASE_URL + 'art/tsukikage/';
export const poses = { rest: '通常', riichi: '立直', call: '鳴き', win: '和了', yakuman: '役満' };
export const character = id => roster.find(person => person.id === id);
const src = (id, pose) => root + id + '-' + pose + '.webp';

export function avatar(id, cls = 'portrait') {
  if (!character(id)) return '';
  return `<img class="${cls} guest-face" src="${src(id, 'face')}" width="216" height="144" draggable="false" alt="">`;
}

export function illustration(id, sceneClass, variant, seat) {
  const pose = variant || (sceneClass === 'call-art' ? 'call' : 'rest');
  if (!character(id) || !Object.hasOwn(poses, pose)) return '';
  return `<span class="duel-art ${sceneClass} guest-art" data-portrait="${id}" data-character="${id}" data-pose="${pose}" aria-hidden="true" style="background-image:url('${src(id, 'face')}')"><img src="${src(id, pose)}" draggable="false" alt=""></span>`;
}

// Keep a small, already visible portrait as the fallback. Warm the four
// people actually seated, with opening images ahead of rare cut-ins.
let seated = [];
export function prepareArt(ids) {
  seated = [];
  for (const pose of ['face', ...Object.keys(poses)]) {
    for (const id of ids || []) {
      if (!character(id)) continue;
      const image = new Image();
      if (!['face', 'rest'].includes(pose)) image.fetchPriority = 'low';
      image.src = src(id, pose);
      seated.push(image);
    }
  }
}
