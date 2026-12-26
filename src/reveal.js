import sheet from './art/reveal.webp?inline';
import { cell, pose, revealTime, steps, views } from './reveal-geometry.js';

// Decode before any seat is announced. Reuse the same unmarked bodies
// for all hand lengths and every face in the installed set.
const atlas = new Image();
atlas.src = sheet;
atlas.decode().catch(() => {});

export function layDownHand(standing, laid, seat = 0) {
  if (!standing || !laid?.firstElementChild || document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches || !atlas.naturalWidth) return;
  const down = laid.firstElementChild.classList.contains('face-down');
  const desktop = document.querySelector('#felt').hasAttribute('data-perspective');
  const view = views[(desktop ? 3 : 0) + (seat === 0 ? 0 : seat === 2 ? 1 : 2)];
  const mirror = seat === 3 ? -1 : 1;
  const width = laid.firstElementChild.offsetWidth;
  // Keep both actual endpoint renderers. The sprite and its moving ink
  // are only needed between them. Never invent a face for a hidden hand.
  const layers = [];
  for (const [i, slot] of Array.from(laid.children).entries()) {
    const upright = document.createElement('span');
    upright.append(standing.children[i].cloneNode(true));
    // Cloning a canvas produces an empty bitmap. Keep only the classic
    // fallback here. The physical painter samples the animation itself.
    upright.querySelector('.physical-piece')?.remove();
    const ink = seat && down ? null : (seat ? slot : upright).querySelector('.mj-tile').cloneNode(true);
    ink?.classList.add('turn-ink');
    upright.classList.add('turn-start');
    for (const layer of [upright, ink]) {
      if (!layer) continue;
      layer.inert = true;
      layer.setAttribute('aria-hidden', 'true');
      layer.removeAttribute('data-face');
      layer.querySelector('[data-face]')?.removeAttribute('data-face');
      slot.append(layer);
      layers.push(layer);
    }
  }

  laid.classList.add('turning');
  // A portrait touch target can be taller than its tile. A centered
  // hand sits lower inside it, while a hand beside melds is bottom aligned.
  const delta = !seat && !laid.nextElementSibling?.childElementCount
    ? Math.max(0, layers[0].firstChild.offsetHeight - laid.getBoundingClientRect().height) / 2 : 0;
  laid.style.setProperty('--standing-drop', delta + 'px');
  const px = n => (n * width).toFixed(3) + 'px';
  const duration = revealTime(steps);
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const p = pose(view, down, i, delta / width);
    // Match the bamboo of the static backs as the broad side comes into view.
    const shade = down ? Math.min(1, Math.max(0, (i - 13) / 10)) : 0;
    frames.push({
      offset: revealTime(i) / duration,
      // Discrete layers usually switch halfway between poses. Show the
      // settled renderer only at the instant of contact.
      easing: i === steps - 1 ? 'step-end' : 'linear',
      '--standing-layer': i === 0 ? 'visible' : 'hidden',
      '--motion-layer': i > 0 && i < steps ? 'visible' : 'hidden',
      '--rest-layer': i === steps ? 'visible' : 'hidden',
      '--row-filter': i === steps ? 'none' : i === 0 ? 'drop-shadow(0 3px 2px #010c1399)' : 'drop-shadow(0 2px 1px #010c1366)',
      '--back-filter': shade ? `brightness(${1 - .235 * shade}) saturate(${1 + .55 * shade})` : 'none',
      '--body-x': px(mirror * p.cz * p.lift),
      '--body-y': px(p.center),
      '--body-column': i * 100 / steps + '%',
      '--ink-x': px(mirror * p.dx),
      '--ink-y': px(p.face),
      '--ink-plane': `matrix(1,0,${mirror * p.skew},${Math.max(0, p.scale)},0,0)`,
      // Opposite half-thickness, reversed long axis. Like the ink, the
      // backing pattern disappears exactly when facing away from the eye.
      '--reverse-plane': `translate(${px(mirror * p.lift * (p.cz - p.s * p.depth / 2))},${px(2 * p.center - p.face)}) matrix(1,0,${-mirror * p.skew},${Math.max(0,-p.scale)},0,0)`,
    });
  }
  laid.style.setProperty('--body-image', "var(--skin-reveal)");
  laid.style.setProperty('--body-size', px(cell));
  laid.style.setProperty('--body-grid', `${100 * (steps + 1)}% ${200 * views.length}%`);
  laid.style.setProperty('--body-row', (2 * views.indexOf(view) + Number(down)) * 100 / (2 * views.length - 1) + '%');
  laid.style.setProperty('--body-mirror', mirror);
  const animation = laid.animate(frames, { duration, fill: 'both' });
  animation.onfinish = animation.oncancel = () => {
    animation.onfinish = animation.oncancel = null;
    animation.cancel();
    laid.style.removeProperty('--standing-drop');
    layers.forEach(layer => layer.remove());
    laid.classList.remove('turning');
    for (const key of ['image', 'size', 'grid', 'row', 'mirror']) laid.style.removeProperty('--body-' + key);
  };
  return animation;
}
