import './ui-fonts.css';

// A game document has one active definition. Share a single decoded face
// if the author uses the same file for several roles or repeats installation.
const faces = new Map();
async function loadFace(source, family) {
  const url = source.startsWith('https://') ? source : import.meta.env.BASE_URL + source;
  const response = await fetch(url, {
    credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors', redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error('Font unavailable');
  const face = new FontFace(family, await response.arrayBuffer());
  await face.load();
  document.fonts.add(face);
  return family;
}

// The caller does not wait for this before showing the game. Leave the
// original typography intact until each role has a usable face.
export function installFonts(fonts = {}) {
  return Promise.all(Object.entries(fonts).map(async ([role, source]) => {
    if (!faces.has(source)) {
      faces.set(source, loadFace(source, 'MahjongReading' + faces.size).catch(() => {
        console.warn('Game font unavailable. Keeping default type for', role);
      }));
    }
    const family = await faces.get(source);
    if (!family) return;
    const body = document.body;
    body.style.setProperty('--font-' + role, family);
    if (role === 'ui') {
      const defaults = getComputedStyle(document.documentElement);
      for (const key of ['--sans', '--serif']) {
        body.style.setProperty(key, family + ', ' + defaults.getPropertyValue(key));
      }
    }
    body.toggleAttribute('data-font-' + role, true);
  }));
}
