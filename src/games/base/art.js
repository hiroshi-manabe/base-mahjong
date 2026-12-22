import riichi from './art/riichi.webp?inline';
import call from './art/call.webp?inline';
import win from './art/win.webp?inline';
import yakuman from './art/yakuman.webp?inline';
import { roster } from './roster.js';

// One crop for both the ink and the illustration. Coordinates are in the
// original drawing's coordinate system, independent of viewport and seat.
const scenes = {
  riichi: [riichi, 1983, 793, 1300, 218, 255, -2],
  call: [call, 1536, 1024, 1217, 339, 211, -13],
  win: [win, 1536, 1024, 995, 321, 212, -11],
  yakuman: [yakuman, 1536, 1024, 996, 279, 166, 21],
};
export function character(id) {
  return roster.find(person => person.id === id);
}

export function standing(id) {
  if (!character(id)) return '';
  return `<img class="standing-art" src="${import.meta.env.BASE_URL}art/base/${id}-standing.webp" width="400" height="800" draggable="false" alt="">`;
}

// Keep the same type and palette as the original neutral avatar. The arms
// and head carry the expression even in the 26px payment rows.
function sparkle(x, y, scale) {
  return `<path fill="#ffdd82" stroke="#56616b" stroke-width="5.1" paint-order="stroke" stroke-linejoin="round"
    transform="translate(${x} ${y}) scale(${scale})" d="M0-12C1-4 3-2 10 0C3 2 1 4 0 12C-1 4-3 2-10 0C-3-2-1-4 0-12Z"/>`;
}

const faces = {
  normal: {
    baseline: 44.58, tilt: 0,
    body: '<path d="M3 106C4 60 96 60 97 106Z"/><circle cx="50" cy="39" r="34"/>',
  },
  happy: {
    baseline: 45.08, tilt: -8,
    body: `<path d="M19 102V92Q19 88 16 84L3.4 59.4A7.4 7.4 0 0 1 16.6 52.6L25 67Q28 72 36 71Q50 69 64 71Q72 72 75 67L83.4 52.6A7.4 7.4 0 0 1 96.6 59.4L84 84Q81 88 81 92V102Z"/>
      <circle cx="50" cy="39.5" r="31.8"/>${sparkle(15, 26, .66)}${sparkle(79, 21, .83)}`,
  },
  sad: {
    baseline: 64, tilt: 9,
    body: `<path d="M6 104Q6 83 17 73Q26 65 50 65Q74 65 83 73Q94 83 94 104Z"/>
      <circle cx="50" cy="54" r="34" stroke="#56616b" stroke-width="4" paint-order="stroke"/>
      <path d="M10 9V22M18 6V31M26 8V21" stroke="#abd6f8" stroke-linecap="round" stroke-width="4.6"/>`,
  },
};

export function avatar(id, cls = 'portrait', mood = 'normal') {
  const { body, baseline, tilt } = Object.hasOwn(faces, mood) ? faces[mood] : faces.normal;
  return `<svg viewBox="0 0 100 100" class="${cls} numbered" aria-hidden="true" focusable="false">
    <path fill="#56616b" d="M0 0H100V100H0Z"/>
    <g fill="#e6e9ec">${body}</g>
    <text x="50" y="${baseline}" transform="rotate(${tilt} 50 ${baseline - 7})" text-anchor="middle" fill="#232a30" style="font:bold 31px Arial,sans-serif;letter-spacing:0;text-shadow:none">${character(id)?.id || ''}</text>
  </svg>`;
}

export function illustration(id, sceneClass, variant, seat) {
  const pose = variant || (sceneClass === 'call-art' ? 'call' : 'win');
  const [url, w, h, x, y, size, tilt] = scenes[pose];
  const art = sceneClass === 'opening-art' ? avatar(id, 'opening-avatar') :
    `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <image width="${w}" height="${h}" href="${url}"/>
      <text transform="translate(${x} ${y}) rotate(${tilt})" text-anchor="middle" stroke="black" stroke-width="9"
        style="font:900 ${size}px Arial,sans-serif;letter-spacing:0;text-shadow:none">${id}</text>
    </svg>`;
  return `<span class="duel-art ${sceneClass} base-art" data-portrait="${seat}" data-character="${id}" data-pose="${pose}" aria-hidden="true">${art}</span>`;
}
