import sheet from './art/reveal.webp?inline';
import { cell, pose, settle, steps, views } from './reveal-geometry.js';

// Decode before any seat is announced. Reuse the same unmarked bodies
// for all hand lengths and every face in the installed set.
const atlas = new Image();
atlas.src = sheet;
atlas.decode().catch(() => {});

function placement(row, seat, view, down, width) {
  const first = pose(view, down, 0);
  const sign = down ? -1 : 1;
  const end = sign * (first.length / 2 - first.radius);
  if (!seat) return { start: 0, hinge: 0, end: 0 };
  const offset = (first.length - first.depth) / 2;
  const standing = view === 'desktopFar' ? -offset : view === 'desktopSide' ? 0 : offset;
  const start = standing - sign * (first.depth / 2 - first.radius);
  // Measure the free strip on the side the row falls towards. Leave
  // rivers and the outer rail alone, without changing any meld slot.
  const box = row.getBoundingClientRect();
  const felt = document.querySelector('#felt');
  const edge = felt.getBoundingClientRect();
  const far = seat === 2;
  const right = seat === 1;
  const extent = r => far ? [-r.bottom, -r.top] : right ? [r.left, r.right] : [-r.right, -r.left];
  const [inner, outer] = extent(box);
  const unit = far ? (outer - inner) / first.length : width;
  const origin = (inner + outer) / 2;
  let room = extent(edge)[1] - outer - 5;
  if (!down) {
    room = Infinity;
    for (const tile of felt.querySelectorAll('.river .mj-tile')) {
      const r = tile.getBoundingClientRect();
      if (far ? r.right < box.left || r.left > box.right : r.bottom < box.top || r.top > box.bottom) continue;
      if (extent(r)[0] < origin) room = Math.min(room, inner - extent(r)[1] - 5);
    }
  } else if (far) {
    for (const badge of felt.querySelectorAll('.nameplate, .dora')) {
      const r = badge.getBoundingClientRect();
      if (r.right > box.left && r.left < box.right && r.bottom <= box.top)
        room = Math.min(room, box.top - r.bottom - 3);
    }
  }
  const travel = Math.max(0, room / unit);
  const hinge = down ? Math.min(start, end + travel) : Math.max(start, end - travel);
  return { start, hinge, end };
}

export function layDownHand(standing, laid, seat = 0) {
  if (!standing || !laid?.firstElementChild || document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches || !atlas.naturalWidth) return;
  const down = laid.firstElementChild.classList.contains('face-down');
  const desktop = document.querySelector('#felt').hasAttribute('data-perspective');
  const view = views[(desktop ? 3 : 0) + (seat === 0 ? 0 : seat === 2 ? 1 : 2)];
  const mirror = seat === 3 ? -1 : 1;
  const width = laid.firstElementChild.offsetWidth;
  const placementPlan = placement(laid, seat, view, down, width);
  // Keep both actual endpoint renderers. The sprite and its moving ink
  // are only needed between them. Never invent a face for a hidden hand.
  const layers = [];
  for (const [i, slot] of Array.from(laid.children).entries()) {
    const upright = document.createElement('span');
    upright.append(standing.children[i].cloneNode(true));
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
  const { hinge, end } = placementPlan;
  const start = placementPlan.start + delta / width;
  laid.style.setProperty('--standing-drop', delta + 'px');
  const last = seat ? steps + settle : steps;
  const px = n => (n * width).toFixed(3) + 'px';
  const prepare = Math.abs(start - hinge) > .025 ? 105 : 0;
  const rotation = seat ? 335 : 440;
  const duration = prepare + rotation + (seat ? 105 : 0);
  const frames = [];
  function frame(i, pivot, ms) {
    const p = pose(view, down, i);
    frames.push({
      offset: ms / duration,
      '--standing-layer': ms === 0 ? 'visible' : 'hidden',
      '--motion-layer': ms > 0 && i < last ? 'visible' : 'hidden',
      '--rest-layer': i === last ? 'visible' : 'hidden',
      '--row-filter': i === last ? 'none' : ms === 0 ? 'drop-shadow(0 3px 2px #010c1399)' : 'drop-shadow(0 2px 1px #010c1366)',
      '--body-x': px(mirror * p.cz * p.lift),
      '--body-y': px(pivot + p.center),
      '--body-column': i * 100 / (steps + settle) + '%',
      '--ink-x': px(mirror * p.dx),
      '--ink-y': px(pivot + p.face),
      '--ink-plane': `matrix(1,0,${mirror * p.skew},${Math.max(0, p.scale)},0,0)`,
    });
  }
  if (prepare) for (let i = 0; i < 7; i++) {
    frame(0, start + (hinge - start) * i / 7, prepare * i / 7);
  }
  for (let i = 0; i <= steps; i++) {
    // Inverse of the 3D study's angular progress, .27t + .73t².
    const t = (Math.sqrt(.27 ** 2 + 2.92 * i / steps) - .27) / 1.46;
    frame(i, hinge, prepare + rotation * t);
  }
  for (let i = 1; i <= last - steps; i++) {
    const t = i / settle;
    frame(steps + i, hinge + (end - hinge) * t, prepare + rotation + 105 * t);
  }
  laid.style.setProperty('--body-image', `url("${sheet}")`);
  laid.style.setProperty('--body-size', px(cell));
  laid.style.setProperty('--body-grid', `${100 * (steps + settle + 1)}% ${200 * views.length}%`);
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
