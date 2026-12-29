import { games, loadGame } from './registry.js';
import { handEffectTargets } from './discard-hand-options.js';
export { games };

const gallery = import.meta.env?.MODE === 'gallery';

const host = typeof window === 'undefined' ? null : window.frameElement?.id === 'play-viewport' ? parent : window;
// index.html resolves direct links and the last game before first paint.
const selection = host?.document.documentElement.dataset.game;
const switcher = host?.document.documentElement.dataset.switcher !== 'off';
export const gameId = Object.hasOwn(games, selection) ? selection : games.base ? 'base' : Object.keys(games)[0];
const definition = await loadGame(gameId);
// Only the isolated development viewer compares against standard drawing.
const study = host && import.meta.env.MODE === 'framework' && host.frameElement?.level2Storage
  ? new URLSearchParams(host.location.search) : null;
// Remove registrations before any loader or optional CSS can run. Keep
// the legacy "stock" probe distinct: it switches only the board layout.
const selected = study?.get('level') === '1' ? { ...definition, extensions: [], modes: definition.modes?.filter(m=>m.challenges) }
  : study?.get('stock') === '1' ? { ...definition, table: { projection: definition.table?.projection },
    extensions: definition.extensions?.filter(e => !['table.stage','table.phase','table.renderer','table.geometry',...handEffectTargets].includes(e.target)) }
    : definition;

// Only a local comparison frame may force a preset over the work's
// threshold. Neither a normal launch URL nor a saved game can override it.
const preset = study?.get('level') === '1' && study.get('preset');
const effects = selected.table?.effects;
export const game = ['outline','halo','lightning','beam','none'].includes(preset)
  ? { ...selected, table: { ...selected.table, effects: { ...effects,
      win: { ...effects?.win, large:undefined, yakuman:undefined, threshold:'always', audience:'all', ron:preset, tsumo:preset, chankan:preset } } } }
  : selected;

export function activateGame() {
  document.body.dataset.game = gameId;
  document.body.dataset.design = game.design;
  const logo = host.document.documentElement.dataset.loadingLogo;
  document.querySelector('#table-loading .loading-logo')?.style.setProperty('background-image', 'url("./'+logo+'")');
  if (host !== window) {
    document.title = host.document.title;
    window.frameElement.title = game.title;
  }
  if (!gallery && switcher) {
    try { host.localStorage.setItem('base-mahjong.game', gameId); } catch { /* Browser storage may be blocked. */ }
  }
}

export function gameLinks() {
  if (gallery) return '<nav class="work-switch" aria-label="作品"><a target="_top" href="../#'+gameId+'"><img alt="" src="./base.svg">デモ一覧</a></nav>';
  if (!switcher) return '';
  return '<nav class="work-switch" aria-label="作品"><span>作品</span>' +
    Object.entries(games).map(([id, {label, mark}]) => {
      const current = gameId === id;
      const target = current ? 'aria-current="page"' : 'href="./?game=' + id + '" target="_top"';
      return `<a ${target}><img alt="" src="${import.meta.env.BASE_URL}${mark}.svg">${label}</a>`;
    }).join('') + '</nav>';
}
