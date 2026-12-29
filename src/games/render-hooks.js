import { runExtension } from './extension-host.js';

// Startup may await imported artwork. Once a flight has started the table
// owns the clock. An async factory or paint must never delay a new frame.
function synchronous(value) {
  if (typeof value?.then === 'function') {
    Promise.resolve(value).catch(() => {});
    throw Error('Frame hooks must be synchronous');
  }
  return value;
}

// The overlay is a separate, non-interactive canvas. Keep an author's
// unbalanced save/restore from leaking a transform or clip into later frames.
// This is cleanup for trusted modules, not a sandbox.
function paintFrame(ctx, paint, frame) {
  let depth = 0;
  const { proxy, revoke } = Proxy.revocable(ctx, {
    get(target, key) {
      if (key === 'save') return () => { target.save(); depth++; };
      if (key === 'restore') return () => { if (depth) { target.restore(); depth--; } };
      const value = target[key];
      return typeof value === 'function' ? value.bind(target) : value;
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  ctx.save();
  try {
    ctx.beginPath();
    synchronous(paint(proxy, frame));
  } finally {
    revoke();
    while (depth-- > 0) ctx.restore();
    ctx.restore();
    ctx.beginPath();
  }
}

function controller({ ease, paint }, signal, fail) {
  if ((ease !== undefined && typeof ease !== 'function') ||
      (paint !== undefined && typeof paint !== 'function') || !(ease || paint))
    throw Error('Invalid frame hooks');
  return {
    ease(progress) {
      if (!ease || signal.aborted || progress === 0 || progress === 1) return progress;
      try {
        const t = synchronous(ease(progress));
        if (Number.isFinite(t) && t >= 0 && t <= 1) return t;
      } catch { /* fall back to the original path */ }
      fail();
      return progress;
    },
    paint(ctx, { progress, x, y, width, height }) {
      if (!paint || signal.aborted) return false;
      try {
        paintFrame(ctx, paint, Object.freeze({ progress, x, y, width, height }));
        return true;
      } catch {
        // Erase a partially drawn overlay without touching any tile pixels.
        ctx.save();
        ctx.resetTransform();
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.restore();
        fail();
        return false;
      }
    },
  };
}

// Select the factory once per discard. Finishing an import cannot change the
// trajectory halfway through a flight or replay an earlier discard.
function registerRenderer([entry], owner, settings, select, wrap) {
  let start;
  if (entry) runExtension(entry, owner, (signal, fail) => {
    let factory;
    function register(callback) {
      if (signal.aborted) return;
      if (factory || typeof callback !== 'function') return fail();
      factory = callback;
    }
    signal.addEventListener('abort', () => { start = undefined; }, { once: true });
    return {
      context: { settings: settings(), register },
      commit() {
        if (!factory) return fail();
        start = data => {
          try {
            const hooks = synchronous(factory(Object.freeze(select(data))));
            if (hooks != null) return wrap(hooks, signal, fail);
          } catch { fail(); }
        };
      },
    };
  });
  return data => start?.(data);
}

export function createRenderHooks(entries, owner, settings) {
  return registerRenderer(entries, owner, settings,
    ({seq, player, tile, riichi, durationMs}) => ({seq, player, tile, riichi, durationMs}), controller);
}

// Keep the physical renderer's API unchanged. Hands have a separate canvas,
// work on either renderer, and never control the path or the clock.
export function createHandHooks(entries, owner, settings) {
  return registerRenderer(entries, owner, settings,
    ({seq, player, tile, riichi, seat, characterId, tsumogiri, action, kind}) => action
      ? {seq, player, seat, characterId, action, kind}
      : {seq, player, tile, riichi, seat, characterId, tsumogiri},
    ({paint}, signal, fail) => {
      if (typeof paint !== 'function') throw Error('Missing hand painter');
      return (ctx, frame) => {
        if (signal.aborted) return false;
        try {
          paintFrame(ctx, paint, frame);
          return true;
        } catch {
          fail();
          return false;
        }
      };
    });
}
