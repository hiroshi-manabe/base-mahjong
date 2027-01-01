import { t, i18n } from '../i18n/index.js';
import { notation } from './current-notation.js';
import { formatsFor } from './formats.js';
import { art } from './content.js';
import './mode-host.css';
import { scenarioDescription } from './scenario-info.js';
import { runExtension } from './extension-host.js';
import { copyData, modeSession } from './mode-session.js';
import { modeStatistics, recordsFor } from '../statistics/view.js';

// Only navigation belongs to the tab. The mode save (including a pending
// result) must also be recoverable from its entry in a fresh tab.
export function createModeHost(game, { screen, restore, table, stats, preferences }) {
  const key = game.prefix + 'modeRoute';
  const players = Object.freeze(game.players.map(({id,name})=>Object.freeze({id,name})));
  const definition = id => game.modes.find(mode=>mode.id===id);
  const valid = route => definition(route?.id)?.entries.includes(route.entry);
  let stack = [], origin, owner;
  function remember(inMatch = false) {
    try {
      if (stack.length) sessionStorage.setItem(key, JSON.stringify({stack,origin,inMatch}));
      else sessionStorage.removeItem(key);
    } catch { /* A blocked tab store cannot prevent a manual return. */ }
  }

  function end(target) {
    owner?.abort();
    owner = null;
    stack = [];
    remember();
    restore(target);
  }
  function pop() {
    stack.pop();
    if (!stack.length) return end(origin);
    mount();
  }
  function canOpen(id,entry) {
    return valid({id,entry}) && !stack.some(item=>item.id===id);
  }
  function push(id,entry,params = {}) {
    if (!canOpen(id,entry)) return false;
    const route = {id,entry,params:copyData(params)};
    const parent = stack.at(-1);
    if (parent) parent.focus = [...document.querySelectorAll('[data-mode-content] :is(button,a,input,select,textarea)')]
      .indexOf(document.activeElement);
    stack.push(route);
    mount();
    return true;
  }

  function mount(inMatch = false, interruption = null) {
    owner?.abort();
    owner = new AbortController();
    const {signal} = owner;
    const route = stack.at(-1);
    const mode = definition(route.id);
    const root = screen(mode.label);
    root.innerHTML = `<div class="mode-shell"><header><button type="button" data-mode-back>${t('‹ 戻る')}</button>` +
      `<strong></strong><button type="button" data-mode-stats>${t('成績')}</button>` +
      `<button type="button" data-mode-home>${t('タイトルへ')}</button></header>` +
      '<div data-mode-content tabindex="-1" aria-busy="true"></div>' +
      `<div class="mode-loading" role="status">${t('読み込み中…')}</div></div>`;
    root.querySelector('strong').textContent = mode.label;
    const layer = root.querySelector('[data-mode-content]');
    // Keep the author's layer empty and measurable while its module loads.
    const loading = root.querySelector('.mode-loading');
    function ready() {
      layer.removeAttribute('aria-busy');
      loading.remove();
    }
    root.querySelector('[data-mode-home]').addEventListener('click',()=>end(),{signal});
    root.querySelector('[data-mode-back]').addEventListener('click',pop,{signal});
    root.querySelector('[data-mode-stats]').addEventListener('click',()=>stats(mode.id),{signal});
    function failed(message) {
      ready();
      // Discard the extension's element too. A stale render or timer can
      // still hold a reference to it after the extension has been aborted.
      const fallback = layer.cloneNode(false);
      layer.replaceWith(fallback);
      const notice = document.createElement('p');
      notice.setAttribute('role','alert');
      notice.textContent = message;
      const retry = document.createElement('button');
      retry.className = 'btn';
      retry.textContent = t('再試行');
      retry.addEventListener('click',()=>mount(inMatch),{signal});
      fallback.append(notice,retry);
      retry.focus();
    }
    let session;
    try { session = modeSession(game,mode,localStorage); }
    catch {
      failed(t('保存データを読み込めませんでした。ブラウザの保存設定と作品のバージョンをご確認ください。'));
      return;
    }
    const active = session.active;
    // Reopening a challenge from a different character must not change
    // its original participants or the continuation receiving its result.
    if (active) Object.assign(route,{entry:active.entry,params:active.params});
    function launch() {
      const begin = () => {
        remember(true);
        owner.abort();
        table(session,mode.label);
      };
      // A declarative challenge already shows the same notice before play.
      // For custom scripts replace the author's layer with a host-owned prompt.
      const {scenario,checkpoint,final} = session.active;
      if (!scenario || mode.challenges || checkpoint || final) return begin();
      owner.abort();
      owner = new AbortController();
      const prompt = document.createElement('section');
      prompt.className = 'mode-special';
      prompt.innerHTML = `<h2>${t('特殊対局')}</h2><p></p><button class="btn" data-special-play>${t('対局開始')}</button>` +
        `<button class="btn" data-special-back>${t('タイトルへ')}</button>`;
      prompt.querySelector('p').textContent = notation.text(scenarioDescription(scenario));
      const options = {signal:owner.signal};
      prompt.querySelector('[data-special-play]').addEventListener('click',begin,options);
      // Leave the pending attempt resumable even when the author has already
      // stored the continuation for it.
      prompt.querySelector('[data-special-back]').addEventListener('click',()=>end(),options);
      root.replaceChildren(prompt);
      prompt.querySelector('button').focus();
    }
    if (active && !active.confirmed && (inMatch || active.final)) return launch();
    remember();

    let failure = t('モードの読み込みに失敗しました。');
    runExtension(mode,signal,(local,fail)=>{
      const guard = action => (...args) => {
        if (local.aborted) return false;
        return action(...args);
      };
      const write = action => guard((...args)=>{
        try { return action(...args) ?? true; }
        catch {
          // A failed commit keeps both the previous scene and any result.
          failure = t('対局条件または保存内容を確認してください。空き容量の不足や別のタブでの変更でも保存に失敗します。');
          fail();
          return false;
        }
      });
      const navigation = Object.freeze({canOpen:guard(canOpen), open:guard(push), close:guard(pop)});
      const progress = Object.freeze({
        read:session.read, save:write(session.save), applyResult:write(session.applyResult),
      });
      const matches = Object.freeze({
        result:session.result(),
        ...(mode.matches && {definitions:copyData(mode.matches)}),
        get suspended() { return !!session.active && !session.active.final; },
        // The author owns the continuation and must explicitly opt in.
        ...((mode.challenges || mode.allowAbandon) && {abandon:write(session.cancel)}),
        interruption,
        play:guard((spec,nextProgress)=>{
          if (session.active || !write(session.begin)(route,spec,nextProgress)) return false;
          launch();
          return true;
        }),
        resume:guard(()=>{
          if (!session.active || session.active.final) return false;
          launch();
          return true;
        }),
      });
      const context = {layer,i18n,formats:Object.freeze([...formatsFor(game,mode.id)]),entry:route.entry,params:copyData(route.params),players,roster:session.roster,
        art, chapterStyle:mode.chapterStyle && Object.freeze({...mode.chapterStyle}),
        backgrounds:mode.backgrounds && Object.freeze(Object.fromEntries(Object.entries(mode.backgrounds)
          .map(([id,path])=>[id,import.meta.env.BASE_URL+path]))),
        prefs:Object.freeze(preferences?.() ?? {}), navigation,progress,matches,statistics:modeStatistics(mode.id,local),
        onError:guard(error=>{
          if (import.meta.env.DEV) console.error(error);
          failure = t('物語を続けられませんでした。前回の保存から再試行できます。');
          fail();
        })};
      return {context,commit() {
        ready();
        if (Number.isInteger(route.focus) && route.focus >= 0) {
          layer.querySelectorAll('button,a,input,select,textarea')[route.focus]?.focus({preventScroll:true});
          delete route.focus;
        }
        if (!root.contains(document.activeElement)) layer.focus({preventScroll:true});
      }};
    }, { onFailure:()=>failed(failure) });
  }

  // A retry always writes the latest checkpoint, never an earlier log
  // over a final result. The worker can still send a newer state meanwhile.
  let warning;
  function retrySave(action) {
    if (!warning) {
      warning = document.createElement('dialog');
      warning.className = 'mode-write-error';
      warning.innerHTML = `<p>${t('対局を保存できません。空き容量や別のタブでの変更をご確認ください。')}</p>` +
        `<button class="btn">${t('保存を再試行')}</button> <button class="btn">${t('前回の保存から再読込')}</button>`;
      document.body.append(warning);
      warning.oncancel = e=>e.preventDefault();
      warning.lastElementChild.onclick = ()=>location.reload();
    }
    warning.querySelector('button').onclick = () => {
      warning.close();
      action();
    };
    if (!warning.open) warning.showModal();
  }
  function persist(action) {
    try { action(); warning?.close(); }
    catch { retrySave(()=>persist(action)); }
  }

  return {
    persist, retrySave,
    open(source) {
      origin = source;
      return push(source.id,source.routeEntry ?? source.entry,source.characterId ? {characterId:source.characterId} : {});
    },
    fromTable(interruption) { mount(false,interruption); },
    back() { pop(); },
    boot() {
      // Replay a potentially interrupted IndexedDB write only in its own archive.
      for (const mode of game.modes) {
        try {
          const record = modeSession(game,mode,localStorage).recent;
          if (record?.gameId===game.id && record.modeId===mode.id) recordsFor(mode.id).save(record);
        } catch { /* Keep the main menu usable even with an unreadable save. */ }
      }
      let saved;
      try { saved = JSON.parse(sessionStorage.getItem(key)); } catch { return false; }
      if (!Array.isArray(saved?.stack) || !saved.stack.length ||
          !saved.stack.every(r=>valid(r) && r.params && typeof r.params==='object' && !Array.isArray(r.params)) ||
          new Set(saved.stack.map(r=>r.id)).size !== saved.stack.length ||
          !valid(saved.origin) || saved.origin.id!==saved.stack[0].id ||
          !['title','book','final'].includes(saved.origin.screen) ||
          saved.origin.screen==='book' && !players.some(p=>p.id===saved.origin.characterId)) return false;
      stack = saved.stack;
      origin = saved.origin;
      mount(saved.inMatch);
      return true;
    },
  };
}
