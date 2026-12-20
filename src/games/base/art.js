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

// Original C, with a high-contrast number even at 25 CSS pixels.
export function avatar(id, cls = 'portrait') {
  return `<svg viewBox="0 0 100 100" class="${cls} numbered" aria-hidden="true" focusable="false">
    <path fill="#56616b" d="M0 0H100V100H0Z"/>
    <g fill="#e6e9ec"><path d="M3 106C4 60 96 60 97 106Z"/><circle cx="50" cy="39" r="34"/></g>
    <text x="50" y="44.58" text-anchor="middle" fill="#232a30" style="font:bold 31px Arial,sans-serif;letter-spacing:0;text-shadow:none">${character(id)?.id || ''}</text>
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
