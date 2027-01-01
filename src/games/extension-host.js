import { i18n } from '../i18n/index.js';
// A component owns its time budget, input and state. Optional code never
// fulfills a worker acknowledgement or holds up a transition.
export function runExtension(entry, owner, setup, { durationMs, onFailure, startupMs = 2500 } = {}) {
  if (owner.aborted || durationMs <= 0) return;
  const local = new AbortController();
  const { signal } = local;
  const stop = () => local.abort();
  owner.addEventListener('abort', stop, { once: true });
  let stage = 'setup';
  function expire() {
    if (durationMs != null) return stop();
    stage = 'startup timeout';
    fail();
  }
  const deadline = performance.now() + (durationMs ?? startupMs);
  const timer = setTimeout(expire, durationMs ?? startupMs);
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    owner.removeEventListener('abort', stop);
  }, { once: true });

  function fail() {
    if (signal.aborted) return;
    stop();
    // Do not include exception details, save data or arbitrary module URLs.
    if (onFailure) onFailure(entry, stage);
    else console.warn('Presentation extension unavailable', entry.gameId, entry.id, entry.target, stage);
  }
  // Load and invocation failures are isolated, including a rejected promise
  // after skip. Even a module that never resolves cannot hold its host open.
  // Reserve drawing order synchronously, even when imports finish out of order.
  let mounted;
  try { mounted = setup(signal, fail); } catch { fail(); return; }
  stage = 'load';
  Promise.resolve().then(() => signal.aborted ? null : entry.load()).then(async module => {
    if (signal.aborted) return;
    const remaining = Math.ceil(deadline - performance.now());
    if (remaining <= 0) return expire();
    const { context, commit } = mounted;
    stage = 'render';
    await module.default(Object.freeze({ art:entry.art, i18n, ...context, signal, durationMs: durationMs == null ? undefined : remaining }));
    if (signal.aborted) return;
    if (performance.now() >= deadline) return expire();
    // Persistent screens have a startup deadline only. The completed screen
    // belongs to the dialog or match and is removed with that owner.
    if (durationMs == null) clearTimeout(timer);
    stage = 'mount';
    commit?.();
    stage = 'update';
  }).catch(fail);
  return stop;
}

// Only a lasting switch is public. Reporting one bad answer, even without
// its content, could reveal that an opponent had a chance to call.
const cpuFallback = (cpu, id) => id > 0 && Boolean(cpu?.[id - 1]?.fallback);

// Deliver only the current public fields. Never retain an engine snapshot in
// a callback, forward a draw, or expose a discard candidate list.
export function publicDiscard({ type, player, tile, seq }, cpu) {
  if (type !== 'discard' && type !== 'riichi') return;
  return Object.freeze({ seq, player, tile, riichi: type === 'riichi', cpuFallback: cpuFallback(cpu, player) });
}

// Derive eligibility from the same referee commands as the inspector, but
// leave the tile choices, wall forecast and revealed hands in that dialog.
export function publicAbilities({scenario,event,actions = []}, resume = false) {
  if (!scenario) return;
  const {exchange,redeal} = scenario;
  const available = Object.freeze({
    exchange:actions.some(a => a.type === 'exchange'),
    redeal:actions.some(a => a.type === 'redeal'),
  });
  const confirmed = event.type === 'scenario' || (event.type === 'draw' && event.player > 0);
  const used = !resume && confirmed && ['exchange','redeal'].includes(event.intervention)
    ? event.intervention : null;
  const data = {exchange,redeal,available,used};
  if (scenario.charges) {
    const charges = {};
    for (const [id,{balance,capacity,exchange,redeal}] of Object.entries(scenario.charges)) {
      charges[id] = Object.freeze({balance,capacity,...(exchange && {exchange}),...(redeal && {redeal})});
    }
    data.charges = Object.freeze(charges);
    data.spent = used ? event.spent ?? 0 : 0;
    data.refilled = !resume && event.type === 'draw' ? event.refilled ?? 0 : 0;
  }
  return Object.freeze(data);
}

export function publicScores(players, cpu) {
  return Object.freeze(players.map(({ id, name, wind, score }) =>
    Object.freeze({ id, name, wind, score, cpuFallback: cpuFallback(cpu, id) })));
}

export function openingData({ kind, winner, yakuman, han }) {
  if (!yakuman && !(han >= 13)) return;
  return Object.freeze({ kind, winner, yakuman: yakuman || 1, counted: !yakuman });
}

export function readingData({ kind, winner }, { name, label, han, yakuman, rows }, index, total, limit, value) {
  return Object.freeze({ kind, winner, name, label, han: han || 0, yakuman: yakuman || 0,
    rows: Object.freeze([...rows]), index, total, limit, value });
}

// The screen supplies snapshots, not a history of every update that happened
// while the module was loading. A failed subscriber only unmounts its owner.
export function snapshots() {
  let current;
  const listeners = new Set();
  return {
    update(value) {
      current = value;
      for (const listener of listeners) listener(value);
    },
    connect(signal, fail) {
      return callback => {
        if (signal.aborted) return;
        function listener(value) {
          try { Promise.resolve(callback(value)).catch(fail); } catch { fail(); }
        }
        const remove = () => listeners.delete(listener);
        listeners.add(listener);
        signal.addEventListener('abort', remove, { once: true });
        if (current !== undefined) listener(current);
        return remove;
      };
    },
  };
}
