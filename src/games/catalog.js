import { localizeGame, t, locale } from '../i18n/index.js';
import { loadMessages } from '../i18n/packs.js';
import { escape } from '../html.js';
import { games, loadGame } from './registry.js';
import { handEffectTargets } from './discard-hand-options.js';
export { games };

const gallery = import.meta.env?.MODE === 'gallery';

const host = typeof window === 'undefined' ? null : window.frameElement?.id === 'play-viewport' ? parent : window;
// index.html resolves direct links and the last game before first paint.
const selection = host?.document.documentElement.dataset.game;
const switcher = host?.document.documentElement.dataset.switcher !== 'off';
export const gameId = Object.hasOwn(games, selection) ? selection : games.base ? 'base' : Object.keys(games)[0];
const tag = host?.document.documentElement.lang || 'ja';
const [original,pack] = await Promise.all([loadGame(gameId,tag),loadMessages(tag)]);
const definition = localizeGame(original,tag,pack);
if (host) document.documentElement.lang = locale;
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
  for (const node of document.querySelectorAll('#table-loading button,.skip-link')) node.textContent = t(node.textContent);
  document.querySelector('#table')?.setAttribute('aria-label',t('麻雀卓'));
  document.addEventListener('change',e=>{
    if (!e.target.matches('[data-language]') || !Object.hasOwn(game.languages.supported,e.target.value)) return;
    const url = new URL(host.location.href);
    url.searchParams.set('lang', e.target.value);
    try { host.localStorage.setItem('base-mahjong.language.'+gameId,e.target.value); } catch { /* URL remains usable. */ }
    host.location.replace(url.href);
  });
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

export function languageMenu() {
  const entries = Object.entries(game.languages?.supported ?? {});
  if (entries.length < 2) return '';
  const options = entries.map(([tag,spec]) => {
    const name = spec.label || new Intl.DisplayNames([tag], {type:'language'}).of(new Intl.Locale(tag).baseName) || tag;
    return `<option lang="${tag}" value="${tag}" ${tag===locale?'selected':''}>${escape(name)}</option>`;
  }).join('');
  return `<label class="language-picker"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/></svg><span>${({'zh-Hans':'简','zh-Hant':'繁'})[locale] ?? locale.split('-')[0].toUpperCase()}⌄</span><select data-language aria-label="${t('言語')}">${options}</select></label>`;
}

export function gameLinks() {
  if (gallery) return `<nav class="work-switch" aria-label="${t('作品')}"><a target="_top" href="../#${gameId}"><img alt="" src="./base.svg">${t('デモ一覧')}</a></nav>`;
  if (!switcher) return '';
  return `<nav class="work-switch" aria-label="${t('作品')}"><span>${t('作品')}</span>` +
    Object.entries(games).map(([id, {label, mark}]) => {
      const current = gameId === id;
      const suffix = games[id].labels?.[locale] && locale !== 'ja' ? '&amp;lang='+locale : '';
      const target = current ? 'aria-current="page"' : 'href="./?game=' + id + suffix + '" target="_top"';
      return `<a ${target}><img alt="" src="${import.meta.env.BASE_URL}${mark}.svg">${escape(games[id].labels?.[locale] ?? label)}</a>`;
    }).join('') + '</nav>';
}
