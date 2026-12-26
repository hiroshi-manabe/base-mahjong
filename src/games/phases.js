import { registrations, region, settings } from './extensions.js';
import { runExtension } from './extension-host.js';
import { revealTime, steps } from '../reveal-geometry.js';

// The table and its layers share the document's logical coordinate system;
// rotation and scaling of the outer game viewport apply to both.
function point(layer, el) {
  if (!el?.isConnected) return null;
  const b = layer.getBoundingClientRect();
  let r = el.getBoundingClientRect();
  if (el.matches('[data-physical-rack] .concealed')) {
    // The logical flex row is horizontal even for a side rack. Its tile
    // bodies already carry the current projected position and size.
    const pieces = Array.from(el.children,slot=>slot.querySelector(':scope > .tile-solid').getBoundingClientRect());
    if (!pieces.length) return null;
    const left = Math.min(...pieces.map(p=>p.left)), top = Math.min(...pieces.map(p=>p.top));
    r = { left, top, width:Math.max(...pieces.map(p=>p.right))-left, height:Math.max(...pieces.map(p=>p.bottom))-top };
  }
  if (!r.width || !r.height) return null;
  return Object.freeze({ x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top,
    width: r.width, height: r.height });
}

// One ephemeral, non-interactive layer per phase. Always publish from the
// actual visual beat. In particular the drawGame snapshot has all four
// outcomes, but they may be announced only one seat at a time.
export function tablePhase(phase, kind, player, target, owner, durationMs) {
  if (!owner || owner.aborted || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const entry of registrations('table.phase')) {
    const cancel = runExtension(entry, owner, signal => {
      const layer = region(entry, signal);
      layer.setAttribute('aria-hidden', 'true');
      layer.dataset.phase = phase;
      const dialog = document.getElementById('dialog');
      const parent = phase === 'result' ? dialog : document.getElementById('table');
      parent.append(layer);
      const actor = Number.isInteger(player) ? document.querySelector(`.nameplate[data-river-owner="${player}"]`) : null;
      const data = Object.freeze({ phase, kind, player, seat: point(layer, actor), target: point(layer, target) });
      // Cancel a pending import as well as already painted artwork.
      const stop = () => cancel();
      window.addEventListener('resize', stop, { signal });
      document.addEventListener('visibilitychange', stop, { signal });
      if (phase === 'result' || phase === 'reveal') {
        dialog.addEventListener('close', stop, { signal });
        dialog.addEventListener('click', stop, { signal });
      }
      return { context: { layer, data, settings: settings() } };
    }, { durationMs });
  }
}

export function revealPhase(state, seat, owner, concise) {
  if (concise) return;
  const tenpai = state.result.revealed.some(p => p.id === seat);
  const row = seat === 0 ? '#rack .laid-hand' : `.opponent-hand[data-inspect-seat="${seat}"] .laid-hand`;
  const target = document.querySelector(row);
  // After replacement the projection observer runs before this microtask.
  queueMicrotask(() => {
    if (target?.isConnected) tablePhase('reveal', tenpai ? 'tenpai' : 'noten', seat, target, owner, revealTime(steps));
  });
}

export function resultPhase(state, owner, concise) {
  if (concise) return;
  const kind = state.standings ? 'final' : state.result.kind;
  tablePhase('result', kind, null, null, owner, 260);
}
