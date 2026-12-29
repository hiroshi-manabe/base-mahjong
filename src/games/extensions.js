import './extensions.css';
import './wall.css';
import './table-layout.css';
import './table-skin.css';
import { mountReadouts } from './table-readouts.js';
import { tableNotice } from './table-notice.js';
import { mountStage } from './table-stage.js';
import { mountWall } from './wall.js';
import { configureTable } from './table-layout.js';
import { prepareStageArt } from './stage-effects.js';
import { game } from './catalog.js';
import { handEffectKeys } from './discard-hand-options.js';
import { tableSeat } from './seating.js';
import { art } from './content.js';
import { cpuFor, profileFor } from './formats.js';
import { tileName } from '../tiles.js';
import { openingData, publicDiscard, publicScores, runExtension, snapshots } from './extension-host.js';

const extensions = (game.extensions ?? []).map(entry => ({ ...entry, gameId: game.id, art }));
export const registrations = target => extensions.filter(entry => entry.target === target);
export const settings = () => Object.freeze({
  title: game.title, design: game.design,
  theme: document.body.dataset.cloth, finish: document.body.dataset.finish,
  accent: game.themeOptions?.[document.body.dataset.cloth]?.accent,
});

export function region(entry, signal, interactive = false) {
  const layer = document.createElement('div');
  layer.dataset.extension = entry.id;
  layer.dataset.target = entry.target;
  layer.inert = !interactive;
  signal.addEventListener('abort', () => layer.remove(), { once: true });
  return layer;
}

export function augmentOpening(hero, result, owner, durationMs) {
  const data = openingData(result);
  if (!data) return;
  for (const entry of registrations('win.yakuman.opening')) {
    runExtension(entry, owner, signal => {
      const layer = region(entry, signal);
      hero.append(layer);
      return { context: { layer, data, settings: settings() } };
    }, { durationMs });
  }
}

// End with the real cue (including a long voice clip), without a second
// timer or a dependency on the completion of any presentation module.
export function augmentReading(hero, data, owner) {
  const stops = registrations('win.yaku').map(entry =>
    runExtension(entry, owner, signal => {
      const layer = region(entry, signal);
      hero.append(layer);
      return { context: { layer, data, settings: settings() } };
    }));
  return () => stops.forEach(stop => stop?.());
}

// Prepare the replacement out of view. The original remains usable during
// loading and if drawing fails. Mount the actual shared controls, never copies
// with missing event handlers. The marker cannot invoke another replacement.
function replace(entry, owner, original, props, durationMs) {
  return runExtension(entry, owner, (signal, fail) => {
    const layer = region(entry, signal, entry.target === 'stats.screen' || entry.target === 'profile.chart' || entry.target.startsWith('result.'));
    const marker = document.createElement('div');
    const parent = original.parentNode;
    const next = original.nextSibling;
    let active = false;
    signal.addEventListener('abort', () => {
      if (active) parent.insertBefore(original, next?.parentNode === parent ? next : null);
    }, { once: true });
    return {
      context: { layer, settings: settings(), renderDefault: () => marker, ...props(signal, fail) },
      commit() {
        if (!layer.hasChildNodes() || !original.isConnected) return fail();
        // A slow stats replacement must never steal an in-progress selection.
        if (original.contains(document.activeElement)) return fail();
        original.replaceWith(layer);
        if (layer.contains(marker)) marker.replaceWith(original);
        active = true;
      },
    };
  }, { durationMs });
}

// A direct handoff has no transfer interval to hide an import. Fetch the
// module during narration, but give it no data or layer until settlement.
export function resultEntry(target, preload) {
  const [entry] = registrations(target);
  if (!entry || !preload || document.hidden) return entry;
  const ready = Promise.resolve().then(() => entry.load());
  ready.catch(() => {}); // The host handles failure on mount, even after a replay.
  return { ...entry, load: () => ready };
}

export function replaceResult(entry, original, owner, data) {
  if (!entry) return;
  const mount = () => replace(entry, owner, original, () => ({ data }));
  if (!document.hidden) return mount();

  // Leaving a page settles an active narration too. WebKit cancels imports
  // during teardown. Keep the default result until that tab is visible again.
  let stop;
  function resume() {
    if (document.hidden) return;
    document.removeEventListener('visibilitychange', resume);
    stop = mount();
  }
  document.addEventListener('visibilitychange', resume, { signal: owner });
  return () => {
    document.removeEventListener('visibilitychange', resume);
    stop?.();
  };
}

// The rack owns input and the live region. Only replace its visual content.
export function replaceWaitPreview(output, data, owner) {
  const [entry] = registrations('table.waitPreview');
  if (!entry || !owner || owner.aborted) return;
  const original = document.createElement('div');
  original.append(...output.childNodes);
  output.append(original);
  const names = (data.scores ?? data.waits).map(w => tileName(w.tile)).join('、');
  output.setAttribute('aria-label', '待ち牌 ' + names + '　' + original.textContent);
  return replace(entry, owner, original, () => ({ data, tileName }));
}

export function replaceRiichi(band, { id, wind, name }, compact, durationMs, owner) {
  const [entry] = registrations('table.riichi');
  if (!entry || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const data = Object.freeze({ player: id, wind, name, compact });
  replace(entry, owner, band, () => ({ data }), durationMs);
}

// A profile can change within the same open dialog (seat, pose or format).
// Keep the default chart until the replacement is ready. Observe only games
// that request a chart renderer, and dispose it with that specific card.
export function installProfileChart(dialog) {
  const [entry] = registrations('profile.chart');
  if (!entry) return;
  let session, root;
  function stop() {
    session?.abort();
    session = root = undefined;
  }
  function update() {
    if (root && (!root.isConnected || !dialog.open)) stop();
    if (session || !dialog.open) return;
    const chart = dialog.querySelector('[data-profile-chart]');
    if (!chart) return;
    const {profileChart:id,profileFormat:format} = chart.dataset;
    const sanma = format === 'sanma';
    const person = profileFor(game,game.players.find(p=>p.id===id),sanma);
    if (!person?.stats) return;
    const data = Object.freeze({id,format,style:person.style,
      stats:Object.freeze([...person.stats]),axes:Object.freeze([...cpuFor(game,sanma).axes])});
    session = new AbortController();
    root = chart.parentElement;
    replace(entry,session.signal,chart,()=>({data}));
  }
  new MutationObserver(update).observe(dialog,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
}

let statsSession;
export function stopStatsExtension() {
  statsSession?.abort();
  statsSession = undefined;
}

export function startStatsExtension(host, operations) {
  stopStatsExtension();
  const [entry] = registrations('stats.screen');
  if (!entry) return;
  statsSession = new AbortController();
  const updates = snapshots();
  replace(entry, statsSession.signal, host, (signal, fail) => ({
    subscribe: updates.connect(signal, fail),
    actions: Object.freeze(Object.fromEntries(Object.entries(operations).map(([key, action]) =>
      [key, (...args) => !signal.aborted && action(...args)]))),
  }));
  return updates.update;
}

const tables = new WeakMap();
export function showTableNotices(signal,menu) {
  tables.get(signal)?.notice.menu(menu);
}

function prepareTableLayout(table, signal) {
  configureTable(table, game.table, signal);
  prepareStageArt(table, signal);
  // Styling is available before any optional extension is imported.
  const skin = game.table?.skin;
  if (skin) {
    table.dataset.skin = skin.frame ?? 'glass';
    for (const [name,value] of Object.entries(skin)) {
      if (name === 'frame') continue;
      if (name === 'images') {
        for (const [part,src] of Object.entries(value)) {
          const image = new URL(import.meta.env.BASE_URL + src,document.baseURI);
          table.style.setProperty('--table-skin-image-'+part, 'url("' + image.href + '")');
        }
      } else table.style.setProperty('--table-skin-'+name,value);
    }
  }
  if (game.table?.actionImages || game.table?.announcementImages) {
    // Warm the cache without delaying the deal. A missing image must
    // leave the native label visible after every rack replacement.
    table.addEventListener('load', ({target}) => {
      if (target.matches('img.action-image')) target.decode().then(() => {
        target.classList.add('ready');
      }).catch(() => {});
    }, { capture:true, signal });
    for (const set of [game.table.actionImages, game.table.announcementImages])
      for (const path of Object.values(set || {})) new Image().src = import.meta.env.BASE_URL + path;
  }
  return game.table?.wall === 'tiles'
    ? mountWall(table.querySelector('.table-surface'), game.table.wallOptions, signal) : null;
}

// Share the sizing, wall mask and optional physical renderer with play.
// Seeking a replay must never dispatch live table events or install tools.
export function prepareReviewStage(signal) {
  const table = document.querySelector('#table');
  const drawWall = prepareTableLayout(table, signal);
  const readouts = mountReadouts(table, game.table?.readouts, null, signal);
  if (game.table?.rendering?.mode === 'physical') void preparePhysical(table, signal, {});
  return view => {
    drawWall?.(view);
    readouts?.(view);
  };
}

export function prepareTableStage(signal, match, display, closeMenu, commands = {}) {
  const table = document.querySelector('#table');
  const drawWall = prepareTableLayout(table, signal);
  const entries = registrations('table.stage');
  const hands = handEffectKeys.flatMap(key => {
    const config = game.table?.effects?.[key];
    const painters = registrations('table.' + key);
    return config || painters.length ? [{ key, config, painters }] : [];
  });
  if (extensions.length || drawWall || display?.label || game.table?.readouts || hands.length) {
    const session = startTable(signal, match, display, closeMenu, commands);
    // Never load optional art or hand rendering code in an unconfigured game.
    if (hands.length) {
      import('./discard-hand.js').then(({mountTableHands}) => {
        if (!signal.aborted) session.hands = mountTableHands(table, hands, settings, signal);
      }).catch(() => {
        if (!signal.aborted) console.warn('Table hands unavailable', game.id);
      });
    }
    if (entries.length || drawWall)
      session.stage = mountStage(entries, signal, region, settings, drawWall, session);
  }
  if (game.table?.rendering?.mode === 'physical') {
    const session = tables.get(signal) ?? startTable(signal, match, display, closeMenu, commands);
    // The optional drawing path can time out without delaying play further.
    // A late download cannot replace the renderer in the middle of a discard.
    return preparePhysical(table, signal, session);
  }
}

function preparePhysical(table, signal, session) {
  let deadline;
  const timeout = new Promise((_, reject) => { deadline = setTimeout(reject, 2500); });
  const planner = registrations('table.geometry')[0];
  const modules = Promise.all([import('../physical/river-view.js'), import('./render-hooks.js'),
    planner && Promise.resolve().then(()=>planner.load()).catch(()=>null)]);
  return Promise.race([modules, timeout])
    .then(([{mountPhysicalTable}, {createRenderHooks}, geometry]) => {
      if (signal.aborted) return;
      const hooks = createRenderHooks(registrations('table.renderer'), signal, settings);
      session.discard = mountPhysicalTable(table.querySelector('#felt'), game.table.rendering, hooks, signal, geometry?.default);
    }).catch(() => {
      if (!signal.aborted) console.warn('Physical table unavailable. Using the standard tiles.');
    }).finally(() => clearTimeout(deadline));
}

export function discardHand(signal, state, origin, dwell) {
  const {event,players} = state;
  return tables.get(signal)?.hands?.discardHand?.({
    ...publicDiscard(event, state.cpu), seat:origin.seat, tsumogiri:origin.drawn,
    characterId:players[event.player].characterId,
  }, origin, dwell);
}

// Hand painters see the actor only at the public beat. In particular a
// draw contains no tile code and a draw-game declaration describes one seat.
export function actionHand(signal, state, player, action, concise) {
  const start = tables.get(signal)?.hands?.[action + 'Hand'];
  if (!start || signal.aborted || concise || document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;
  const { players, event } = state;
  const kind = action === 'tenpai' || action === 'noten' ? action : event.type;
  return start({ seq:event.seq, player, seat:tableSeat(players,player),
    characterId:players[player].characterId, action, kind }, state);
}

export function physicalDiscard(signal, event, dwell, seat, offer, origin, hand) {
  return tables.get(signal)?.discard?.(event, dwell, seat, offer, origin, hand);
}

export function settlePhysicalDiscard(signal, seq) {
  return tables.get(signal)?.discard?.settle(seq);
}

function startTable(signal, match, display, closeMenu, commands) {
  const notice = tableNotice(signal, display, closeMenu);
  const scores = snapshots();
  for (const entry of registrations('table.tools')) {
    runExtension(entry, signal, (local, fail) => {
      const layer = region(entry, local, true);
      document.querySelector('#game-rail .rail-prefs').before(layer);
      const actions = Object.freeze(Object.fromEntries(Object.entries(commands).map(([key, action]) =>
        [key, (...args) => !local.aborted && action(...args)])));
      return { context: { layer, match, actions, hud: notice.connect(local, fail), settings: settings(), subscribe: scores.connect(local, fail) } };
    });
  }
  const readouts = game.table?.readouts && mountReadouts(document.querySelector('#table'),game.table.readouts,match,signal);
  const table = { scores, match, notice, readouts, stopComments: [] };
  tables.set(signal, table);
  const dismiss = () => {
    for (const stop of table.stopComments) stop?.();
    table.stopComments.length = 0;
  };
  table.dismiss = dismiss;
  document.addEventListener('visibilitychange', () => { if (document.hidden) dismiss(); }, { signal });
  return table;
}

function observeDiscard(entry, owner, data, surface) {
  return runExtension(entry, owner, signal => {
    const layer = region(entry, signal);
    layer.setAttribute('role', 'status');
    surface.append(layer);
    return { context: { data, match: tables.get(owner)?.match, settings: settings(), tileName, caption(text) {
      if (!signal.aborted && typeof text === 'string' && !data.riichi) layer.textContent = text;
    } } };
  }, { durationMs: 1450 });
}

export function presentTableExtensions(state, signal, resume, concise) {
  const table = tables.get(signal);
  if (signal.aborted || !table) return;
  const scores = publicScores(state.players, state.cpu);
  table.scores.update(scores);
  table.readouts?.(state);
  const onWinSource = table.stage?.(state, scores, resume, concise);
  const { event } = state;
  if (event.seq === table.seq) return; // includes the confirmed riichi deposit
  table.seq = event.seq;
  if (event.type !== 'draw') table.dismiss();
  if (resume || document.hidden) return;
  const data = publicDiscard(event, state.cpu);
  if (!data) return onWinSource;
  for (const entry of registrations('table.discard')) {
    table.stopComments.push(observeDiscard(entry, signal, data, document.querySelector('.table-surface')));
  }
}
