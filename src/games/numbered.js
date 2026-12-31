// Keep the same type and palette as the original neutral avatar. The arms
// and head carry the expression even in the 26px payment rows.
function sparkle(x, y, scale) {
  return `<path fill="#ffdd82" stroke="#56616b" stroke-width="5.1" paint-order="stroke" stroke-linejoin="round"
    transform="translate(${x} ${y}) scale(${scale})" d="M0-12C1-4 3-2 10 0C3 2 1 4 0 12C-1 4-3 2-10 0C-3-2-1-4 0-12Z"/>`;
}

const faces = {
  normal: {
    baseline: 44.58, tilt: 0,
    body: 'M3 106C4 60 96 60 97 106Z',
    slim: 'M12 106C13 86 21 83 35 78Q42 76 43 70H57Q58 76 65 78C79 83 87 86 88 106Z',
    head: '<circle cx="50" cy="39" r="34"/>',
  },
  happy: {
    baseline: 45.08, tilt: -8,
    body: 'M19 102V92Q19 88 16 84L3.4 59.4A7.4 7.4 0 0 1 16.6 52.6L25 67Q28 72 36 71Q50 69 64 71Q72 72 75 67L83.4 52.6A7.4 7.4 0 0 1 96.6 59.4L84 84Q81 88 81 92V102Z',
    slim: 'M26 102V94Q26 88 21 83L5 58A5.5 5.5 0 0 1 15 52L28 70Q32 75 39 74Q43 73 43 68H57Q57 73 61 74Q68 75 72 70L85 52A5.5 5.5 0 0 1 95 58L79 83Q74 88 74 94V102Z',
    head: `<circle cx="50" cy="39.5" r="31.8"/>${sparkle(15, 26, .66)}${sparkle(79, 21, .83)}`,
  },
  sad: {
    baseline: 64, tilt: 9,
    body: 'M6 104Q6 83 17 73Q26 65 50 65Q74 65 83 73Q94 83 94 104Z',
    slim: 'M13 104Q14 84 24 77Q31 72 50 72Q69 72 76 77Q86 84 87 104Z',
    head: `<circle cx="50" cy="54" r="34" stroke="#56616b" stroke-width="4" paint-order="stroke"/>
      <path d="M10 9V22M18 6V31M26 8V21" stroke="#abd6f8" stroke-linecap="round" stroke-width="4.6"/>`,
  },
};

function numberedAvatar(id, cls = 'portrait', mood = 'normal', silhouette) {
  const { body, slim, head, baseline, tilt } = Object.hasOwn(faces, mood) ? faces[mood] : faces.normal;
  return `<svg viewBox="0 0 100 100" class="${cls} numbered" aria-hidden="true" focusable="false">
    <path fill="#56616b" d="M0 0H100V100H0Z"/>
    <g fill="#e6e9ec"><path d="${silhouette === 'slim' ? slim : body}"/>${head}</g>
    <text x="50" y="${baseline}" transform="rotate(${tilt} 50 ${baseline - 7})" text-anchor="middle" fill="#232a30" style="font:bold 31px Arial,sans-serif;letter-spacing:0;text-shadow:none">${id}</text>
  </svg>`;
}

function numberedScene(scenes, id, sceneClass, variant, seat, group) {
  const pose = variant || (sceneClass === 'call-art' ? 'call' : 'win');
  const scene = group?.poses[pose] ?? scenes[pose];
  if (!scene) return '';
  const [url, w, h, x, y, size, tilt] = scene;
  const art = sceneClass === 'opening-art' ? numberedAvatar(id, 'opening-avatar', 'normal', group?.silhouette) :
    `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <image width="${w}" height="${h}" href="${url}"/>
      <text transform="translate(${x} ${y}) rotate(${tilt})" text-anchor="middle" stroke="black" stroke-width="9"
        style="font:900 ${size}px Arial,sans-serif;letter-spacing:0;text-shadow:none">${id}</text>
    </svg>`;
  return `<span class="duel-art ${sceneClass} base-art" data-portrait="${seat}" data-character="${id}" data-pose="${pose}" aria-hidden="true">${art}</span>`;
}

// A character keeps the same artwork in the book, at the table and in results.
export function numberedArt({ numbered, numberedVariants }) {
  const groups = new Map();
  for (const group of Object.values(numberedVariants ?? {}))
    for (const id of group.players) groups.set(id, group);
  return {
    avatar: (id, cls, mood) => numberedAvatar(id, cls, mood, groups.get(id)?.silhouette),
    scene: (id, cls, pose, seat) => numberedScene(numbered, id, cls, pose, seat, groups.get(id)),
  };
}
