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
  if (!seat) {
    const start = -first.center;
    // A face-down turn needs room on the player's side of the hinge.
    return { start, hinge: down ? .36 : start, end: end * Math.sin(52 * Math.PI / 180) };
  }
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
  const { start, hinge, end } = placement(laid, seat, view, down, width);
  const old = [];
  if (!seat && down) {
    // Only our own noten hand has visible ink before it turns over.
    standing.querySelectorAll('.mj-tile').forEach((tile, i) => {
      tile.setAttribute('aria-hidden', 'true');
      tile.removeAttribute('data-face');
      laid.children[i].append(tile);
      old.push(tile);
    });
  }

  const last = steps + settle;
  const px = n => (n * width).toFixed(3) + 'px';
  const prepare = Math.abs(start - hinge) > .025 ? 105 : 0;
  const duration = prepare + 335 + 105;
  const frames = [];
  function frame(i, pivot, ms) {
    const p = pose(view, down, i);
    frames.push({
      offset: ms / duration,
      '--body-x': px(mirror * p.cz * p.lift),
      '--body-y': px(pivot + p.center),
      '--body-column': i * 100 / last + '%',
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
    frame(i, hinge, prepare + 335 * t);
  }
  for (let i = 1; i <= settle; i++) {
    const t = i / settle;
    frame(steps + i, hinge + (end - hinge) * t, prepare + 335 + 105 * t);
  }
  laid.style.setProperty('--body-image', `url("${sheet}")`);
  laid.style.setProperty('--body-size', px(cell));
  laid.style.setProperty('--body-grid', `${100 * (last + 1)}% ${200 * views.length}%`);
  laid.style.setProperty('--body-row', (2 * views.indexOf(view) + Number(down)) * 100 / (2 * views.length - 1) + '%');
  laid.style.setProperty('--body-mirror', mirror);
  laid.classList.add('turning');
  const animation = laid.animate(frames, { duration, fill: 'both' });
  animation.onfinish = animation.oncancel = () => {
    animation.onfinish = animation.oncancel = null;
    animation.cancel();
    old.forEach(tile => tile.remove());
    laid.classList.remove('turning');
    for (const key of ['image', 'size', 'grid', 'row', 'mirror']) laid.style.removeProperty('--body-' + key);
  };
  return animation;
}
