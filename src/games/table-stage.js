import { publicAbilities, publicDiscard, runExtension, snapshots } from './extension-host.js';
import { tileName } from '../tiles.js';

function locationIn(layer, node) {
  if (!node?.isConnected) return null;
  const r = node.getBoundingClientRect(), b = layer.getBoundingClientRect();
  const x = r.left + r.width / 2 - b.left, y = r.top + r.height / 2 - b.top;
  if (!r.width || !r.height || x < 0 || y < 0 || x > b.width || y > b.height) return null;
  return Object.freeze({ x, y, width: r.width, height: r.height });
}

export function mountStage(entries, owner, region, settings, drawWall, session) {
  const feed = snapshots();
  let light, source, stopOverlay, replacements = 0;
  for (const entry of entries) {
    runExtension(entry, owner, (signal, fail) => {
      const layer = region(entry, signal);
      layer.setAttribute('aria-hidden','true');
      layer.style.cssText = 'position:absolute;inset:0;z-index:7;overflow:hidden;pointer-events:none';
      const surface = document.querySelector('.table-surface');
      surface.append(layer);
      function locate(part, seat) {
        if (signal.aborted || !Number.isInteger(seat) || seat < 0 || seat > 3) return null;
        if (part === 'win') return source ?? null;
        // The public ID of the left opponent is 2 in sanma and 3 in yonma.
        const selector = part === 'discard' ? '.river-anchor[data-player="'+seat+'"] .latest-tile .mj-tile__face'
          : part === 'seat' ? '.nameplate[data-river-owner="'+seat+'"]' : null;
        return selector && locationIn(layer, surface.querySelector(selector));
      }
      function claimWinLight() {
        if (!light || light.claimant || signal.aborted || !(source || light.overlay === signal)) return false;
        light.claimant = signal;
        return true;
      }
      function winOverlay() {
        // The player's rack is below the felt. Permit a full-table overlay
        // only for the lifetime of this confirmed win's contact light.
        if (!light || signal.aborted || light.claimant || light.overlay) return null;
        const table = surface.closest('#table');
        const target = locationIn(table, light.target);
        if (!target) return null;
        const overlay = document.createElement('div');
        overlay.inert = true;
        overlay.setAttribute('aria-hidden', 'true');
        overlay.style.cssText = 'position:absolute;inset:0;z-index:15;overflow:hidden;pointer-events:none';
        table.append(overlay);
        const contact = light.signal;
        const stop = () => {
          overlay.remove();
          clearTimeout(timer);
          window.removeEventListener('resize', stop);
          document.removeEventListener('visibilitychange', stop);
          signal.removeEventListener('abort', stop);
          contact.removeEventListener('abort', stop);
          stopOverlay = null;
        };
        // A browser can finish the source animation before its wall-clock
        // duration elapses. Clear the layer on that same frame, also on skip.
        const timer = setTimeout(stop, light.duration);
        contact.addEventListener('abort', stop, { once: true });
        window.addEventListener('resize', stop);
        document.addEventListener('visibilitychange', stop);
        signal.addEventListener('abort', stop);
        stopOverlay = stop;
        light.overlay = signal;
        return Object.freeze({ layer: overlay, target });
      }
      return { context: { layer, match:session.match, hud:session.notice.connect(signal,fail), settings: settings(), subscribe: feed.connect(signal, fail),
        tileName, locate, claimWinLight, winOverlay } };
    });
  }

  return (state, players, resume, concise) => {
    const { remaining, dora, event, phase, roundWind, handNumber, honba } = state;
    const { seq, type, player } = event;
    // Sanma reports completed kan and North draws together, even between
    // the announcement and the draw. Only yonma needs meld reconstruction.
    if (state.replacements != null) replacements = state.replacements;
    else if (type === 'deal') replacements = 0;
    else if (type === 'draw' || resume) {
      const kans = state.players.reduce((n, seat) => n + seat.melds.filter(m => m.kind === 'kan').length, 0);
      const pending = type === 'kan' || state.result?.yaku?.some(y => y.name === '槍槓');
      replacements = Math.max(0, kans - (pending ? 1 : 0));
    }
    const discard = publicDiscard(event);
    const resumed = Boolean(resume || document.hidden);
    const snapshot = {
      ...(state.scenario && {abilities:publicAbilities(state, resumed)}),
      remaining, replacements, dora: Object.freeze([...dora]), phase, roundWind, handNumber, honba, players,
      event: Object.freeze({ seq, type, player, ...(discard && { tile: discard.tile }) }),
      resume: resumed,
      reducedMotion: Boolean(concise || matchMedia('(prefers-reduced-motion: reduce)').matches),
    };
    drawWall?.(snapshot);
    stopOverlay?.();
    source = null;
    if (!snapshot.resume && (type === 'ron' || type === 'tsumo')) {
      const { winner, loser } = state.result;
      // Resolve the exact same target and time as the standard light,
      // including a robbed kan. Only a synchronous drawing can replace it.
      return ({target, tier, duration, brief, signal}) => {
        const win = Object.freeze({ kind: type, winner, loser: loser ?? null, tier, durationMs: duration });
        source = locationIn(document.querySelector('.table-surface'), target);
        light = brief ? null : { target, duration, signal };
        feed.update(Object.freeze({ ...snapshot, win }));
        const claimed = Boolean(light?.claimant && !light.claimant.aborted);
        if (!claimed || light.claimant !== light.overlay) stopOverlay?.();
        light = source = null;
        return claimed;
      };
    }
    feed.update(Object.freeze({ ...snapshot, win: null }));
  };
}
