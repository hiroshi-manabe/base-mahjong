import { tracks, defaultTrack } from './games/music.js';
import { game, gameId, activateGame } from './games/catalog.js';
import { prepareArt } from './games/content.js';
import './base.css';
import { installDisplay, reloadGame, setDisplay, syncDisplay, toggleOrientation } from './display.js';
import './board.css';
import './seats.css';
import './dialogs.css';
import './match-shell.css';
import './decisions.css';
import './kogyoku.css';
import { mountScoreShow, stopScoreShow, yakuCues } from './win-show.js';
import { clearEffects, confirmStick, discardOrigin, playOpening, playTableEvent, showWinSource, installInspection } from './table-effects.js';
import { layDownHand } from './reveal.js';
import { menuTitles, menuHTML, railHTML, updateRail } from './match-menu.js';
import { callChoices } from './call-controls.js';
import { selectionHTML, titleHTML, ruleSummary, pickerHTML, lineupHTML, validSeats, drawSeats,
  applyTheme, installBook, installMusicSettings, clearDialogue, resetDialogue, showDialogue, showWinDialogue } from './games/current.js';
import { createMatch, DEFAULT_RULES, rulesForMatch } from './engine/index.js';
import { showTableLoading, engineReady, tableLoadFailed, hideTableLoading } from './loading.js';
import { playingMusicScene, prepareTableMusic } from './music.js';
import { sound } from './sound.js';
import { bonusTile } from './dora.js';
import { tileName } from './tiles.js';
import { waitPreviewHTML } from './wait-preview.js';
import { icon } from './icons.js';
import { renderFelt, lengths, names, openingNote, openingTitle, openingHTML, rackHTML, roundName } from './table.js';
import { records, mountStats } from './statistics/view.js';
import { dialogBody, dialogTitles, readRules, syncScoring } from './dialogs.js';

const $ = (selector) => document.querySelector(selector);
activateGame();
// Base retains the historical prefix used before the project was renamed.
const prefix = game.prefix;
const seatKey = gameId + '.seats';
const unsaved = new Map();
const store = {
  read(key) {
    if (unsaved.has(key)) return unsaved.get(key);
    try {
      return JSON.parse(localStorage.getItem(prefix + key));
    } catch {
      return null;
    }
  },
  write(key, data) {
    try {
      if (data == null) localStorage.removeItem(prefix + key);
      else localStorage.setItem(prefix + key, JSON.stringify(data));
      unsaved.delete(key);
    } catch {
      unsaved.set(key, data);
    }
  },
};

const prefs = {
  theme: '',
  back: '',
  dialogue: true,
  dialogueVoice: true,
  autoWin: false,
  noCalls: false,
  valueCallsOnly: false,
  confirm: matchMedia('(pointer: coarse)').matches,
  showHints: true,
  showWaitScores: true,
  shadeDiscards: false,
  showCalledDiscards: false,
  speed: 1,
  muted: false,
  voice: true,
  effects: true,
  concise: false,
  music: true,
  sceneMusic: true,
  musicTrack: defaultTrack,
  musicVolume: 0.36,
  volume: 0.74,
  ...store.read('prefs'),
};
if (!Object.hasOwn(tracks, prefs.musicTrack)) prefs.musicTrack = defaultTrack;
let seats = validSeats(store.read(seatKey));
let picking, candidate, lineup;
let themeReady = applyTheme(prefs);
let tableSession;
function syncScene() {
  const table = document.body.dataset.screen === 'table';
  const score = dialogName === 'result' || dialogName === 'final';
  const scene = !table ? 'title' : !state ? 'silent' : state.phase !== 'playing' ? 'result'
    : playingMusicScene(state, openingNote(state) === 'オーラス');
  if ($('#table').dataset.scene !== scene) $('#table').dataset.scene = scene;
  sound.setScene(scene, table, leaving || ($('#dialog').open && !(table && score)));
}
const speedMs = [380, 195, 55];
const declarations = { chi: 'チー', pon: 'ポン', kan: 'カン', riichi: 'リーチ', ron: 'ロン', tsumo: 'ツモ' };
let rules = rulesForMatch();
let match;
let state;
// Retry a write interrupted by a reload during IDB commit.
const recent = completedMatch()?.record;
if (recent?.gameId === gameId) records.save(recent);
let journal = store.read('log');
if (!Array.isArray(journal)) journal = [];
let scoreTab = 'scores';
let selected = null;
let announcedSeats = 0;
let drawSettled = false;
let drawSpeaker = null;
let riichi = false;
let inspectingWaits = false;
let callPicker = null;
let lastDiscard = null;
let riverSeat = 0;
const intro = $('#round-intro');
let autoTimer;
let dialogName = '';
let dialogOpener = null;
let group;
let restoring = false;
let draftRules;
let draftRounds;
let leaving = false;

function completedMatch() {
  const final = store.read('final');
  return final?.phase === 'finished' && final.players?.length === 4 && final.standings?.length === 4
    ? final
    : null;
}

function setScreen(screen) {
  document.body.dataset.screen = screen;
  syncScene();
  $('#foyer').hidden = screen === 'table';
  $('#match-screen').hidden = screen !== 'table';
  window.scrollTo(0, 0);
}

function showTitle(focus = true) {
  setScreen('title');
  const checkpoint = store.read('checkpoint');
  $('#foyer').setAttribute('aria-label', 'タイトル');
  $('#foyer').innerHTML = titleHTML(checkpoint, Boolean(completedMatch()), prefs);
  updateMute();
  syncDisplay();
  if (focus) $('#foyer .salon-gold').focus({ preventScroll: true });
}

// Only the selected format's round rules belong in the match and its checkpoint.
function selectedRules() {
  return rulesForMatch({ ...draftRules, ...draftRounds[draftRules.length] });
}

function chooseTable() {
  closeDialog();
  const { rounds = {}, ...shared } = store.read('rules') || {};
  draftRules = { ...DEFAULT_RULES, ...shared };
  draftRounds = rounds;
  setScreen('select');
  $('#foyer').setAttribute('aria-label', '卓を選ぶ');
  $('#foyer').innerHTML = selectionHTML(selectedRules(), seats);
  updateMute();
  syncDisplay();
  $('#foyer input:checked')?.focus({ preventScroll: true });
  sound.menu('select');
}

async function leaveTable(destination = 'title') {
  if (leaving) return;
  leaving = true;
  resetDialogue();
  tableSession?.abort();
  syncScene();
  closeDialog();
  clearTimeout(autoTimer);
  clearEffects();
  setDisplay('auto');
  // Flush a just-clicked discard before stopping the worker and reading its save.
  if (state) await match?.suspend();
  match?.dispose();
  hideTableLoading();
  match = null;
  state = null;
  sound.clear();
  sound.setLineup(null);
  leaving = false;
  if (destination === 'select') chooseTable();
  else {
    showTitle();
    sound.menu('back');
  }
}

function sitDown() {
  rules = selectedRules();
  closeDialog();
  lineup = drawSeats(seats);
  start(null);
}

function header() {
  $('#game-rail').innerHTML = railHTML();
  updateRail(prefs);
  updateMute();
}

function updateMute() {
  const label = prefs.muted ? 'サウンドをオン' : 'サウンドをミュート';
  for (const b of document.querySelectorAll('[data-cmd="mute"]')) {
    b.innerHTML = icon(prefs.muted ? 'volume-x' : 'volume-2');
    b.title = label;
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(prefs.muted));
  }
  sound.configure(prefs);
}

// Maintain one sweep phase across the two independently rebuilt racks.
function syncDoraLight(root) {
  const clock = document.timeline.currentTime ?? performance.now();
  root.style.setProperty('--dora-delay', -(clock % 3600) + 'ms');
}

function renderRack() {
  if (state) {
    const { manual, automatic } = callChoices(state, prefs);
    const restoreFocus = document.activeElement?.dataset.cmd === 'waits';
    syncDoraLight($('#rack'));
    $('#rack').innerHTML = rackHTML({ ...state, actions: manual }, {
      automatic,
      picker: callPicker,
      riichi,
      selected,
      confirm: prefs.confirm,
      showHints: prefs.showHints, announced: announcedSeats, drawSettled, drawSpeaker,
    });
    if (selected !== null || (inspectingWaits && state.waitPreview)) previewDiscard();
    if (restoreFocus) $('#rack [data-cmd="waits"]')?.focus({ preventScroll: true });
  }
}

function renderTable() {
  if (!state) return;
  $('.table-type').textContent = lengths[rules.length];
  $('#felt').classList.toggle('shade-discards', prefs.shadeDiscards);
  syncDoraLight($('#felt'));
  renderFelt($('#felt'), state, lastDiscard, {
    announced: announcedSeats, drawSettled, drawSpeaker, showCalledDiscards: prefs.showCalledDiscards,
  });
  if (['draw', 'tsumo'].includes(state.event.type) && state.event.player !== 0) {
    $(`.rack-anchor.seat-${state.event.player} .concealed`)?.classList.add('draw-pending');
  }
  renderRack();
  if (['journal', 'rivers', 'dora'].includes(dialogName) && $('#dialog').open) {
    const focused = document.activeElement?.dataset;
    $('.dialog-body').innerHTML = menuHTML(dialogName, state, prefs, journal, scoreTab, riverSeat, announcedSeats);
    if (focused?.seat || focused?.tab) {
      $('#dialog')
        .querySelector(focused.seat ? `[data-seat="${focused.seat}"]` : `[data-tab="${focused.tab}"]`)
        ?.focus({ preventScroll: true });
    }
  }
}

function showDialog(name, selectedGroup, opener, autoplay = !opener) {
  if (!state && ['journal', 'rivers', 'dora'].includes(name)) return;
  const dialogState = name === 'final' ? completedMatch() || state : state;
  if ((name === 'result' || name === 'final') && !dialogState) return;
  dialogName = name;
  group = selectedGroup;
  const dialog = $('#dialog');
  if (!dialog.open) dialogOpener = opener || document.activeElement;
  const label = name === 'stats' ? '成績' : name === 'picker' && picking === null ? game.rosterTitle : menuTitles[name] || dialogTitles[name];
  stopScoreShow();
  dialog.setAttribute('aria-label', label);
  $('.dialog-title').innerHTML =
    `<h2>${label}</h2><button class="icon-btn" data-cmd="close" aria-label="閉じる">${icon('x')}</button>`;
  $('.dialog-body').innerHTML = name === 'stats' ? '<div class="stats"></div>' : name === 'picker' ? pickerHTML(picking, seats, candidate) : menuTitles[name]
    ? menuHTML(name, state, prefs, journal, scoreTab, riverSeat, announcedSeats)
    : dialogBody(name, {
        state: dialogState,
        rules: name === 'custom-rules' ? selectedRules() : rules,
        prefs,
        group,
      });
  if (name === 'stats') void mountStats(dialog.querySelector('.stats'), opener?.dataset.opponent, !!completedMatch());
  if (name === 'settings' || name === 'table-menu') syncDisplay();
  $('.dialog-body').scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  syncScene();
  const quote = name === 'result' && showWinDialogue(dialog, dialogState, prefs);
  mountScoreShow(dialog, name, dialogState, { autoplay, prefs, onCue: (kind, s) => {
    scoreCue(kind, s);
    if (kind === 'win') void sound.speakLine(quote, s.result.winner);
  }, onSeats: (count, settled = false, speaker = null) => {
    const row = speaker ? `.opponent-hand.seat-${speaker} .concealed` : '#rack .hand';
    const standing = !settled && speaker != null && $(row + ':not(.laid-hand)');
    drawSettled = settled;
    announcedSeats = count;
    drawSpeaker = speaker;
    renderTable();
    if (standing) layDownHand(standing, $(row + '.laid-hand'), speaker);
  } });
  if (group) dialog.querySelector(`[data-group="${CSS.escape(group)}"]`)?.focus({ preventScroll: true });
}

function closeDialog() {
  sound.stopLine();
  stopScoreShow();
  if ($('#dialog').open) {
    $('#dialog').close();
    // The native close event runs later. A queued focus change can steal
    // Enter after a player has already tabbed to the next control.
    restoreDialogFocus();
  }
  dialogName = '';
}

function autoAction() {
  clearTimeout(autoTimer);
  if (
    leaving || document.hidden ||
    document.body.dataset.screen !== 'table' ||
    !state ||
    state.phase !== 'playing' ||
    $('#dialog').open
  )
    return;
  const { automatic: choice } = callChoices(state, prefs);
  if (choice)
    autoTimer = setTimeout(() => {
      if (!document.hidden && !$('#dialog').open && !leaving) match?.act(choice.id);
    }, 70);
}

function reportEvent(s, resume, note) {
  const e = s.event;
  const player = s.players[e.player]?.name;
  let text = '';
  if (e.type === 'deal') {
    text = s.honba + '本場　配牌';
    lastDiscard = null;
    if (!resume) {
      intro.innerHTML = openingHTML(s, note);
      intro.hidden = false;
      $('#announce').textContent = [note, openingTitle(s)].filter(Boolean).join('　');
    }
  } else if (!intro.hidden) {
    intro.hidden = true;
    intro.replaceChildren();
  }
  if (e.type === 'discard' || e.type === 'riichi') {
    lastDiscard = { player: e.player };
    text = player + (e.type === 'riichi' ? '　立直　' : '　打 ') + tileName(e.tile);
  }
  if (declarations[e.type]) {
    if (e.type !== 'riichi') text = player + '　' + declarations[e.type];
    if (!resume) sound.declare(e.type, e.player);
  }
  if (e.type === 'drawGame') text = s.result.title;
  if (e.type === 'dora') text = `槓ドラ　${tileName(bonusTile(e.tile))}（表示牌 ${tileName(e.tile)}）`;
  if (e.type === 'end') text = '対局終了';
  if (text && !resume) {
    journal.push({ round: roundName(s), text });
    journal = journal.slice(-160);
    store.write('log', journal);
  }
  if (!resume) {
    const effect = {
      deal: 'deal',
      draw: 'draw',
      riichi: 'riichi',
      chi: 'meld',
      pon: 'meld',
      kan: 'meld',
      dora: 'draw',
      tsumo: 'tsumo',
      ron: 'ron',
    }[e.type];
    if (effect) sound.effect(effect, s.result?.loser ?? e.player);
  }
}

// Keep dora notifications in the same order as callback-bearing events.
// A new match gets its own queue and abort signal, even on a loading retry.
function tableReceiver(signal) {
  let tail = Promise.resolve();
  return next => {
    // The worker retires the checkpoint as soon as it hands us the standings.
    if (next.phase === 'finished') {
      store.write('final', next);
      if (next.record) records.save(next.record);
    }
    tail = tail.then(() => receive(next, signal)).catch(error => {
      if (signal.aborted) return;
      console.error(error);
      showDialog('error');
    });
  };
}

function waitForTable(signal) {
  if (signal.aborted || (!document.hidden && !$('#dialog').open)) return;
  return new Promise(resolve => {
    function resume() {
      if (!signal.aborted && (document.hidden || $('#dialog').open)) return;
      signal.removeEventListener('abort', resume);
      document.removeEventListener('visibilitychange', resume);
      $('#dialog').removeEventListener('close', resume);
      resolve();
    }
    signal.addEventListener('abort', resume);
    document.addEventListener('visibilitychange', resume);
    $('#dialog').addEventListener('close', resume);
  });
}

function announceChoices(next, live) {
  const { manual } = callChoices(next, prefs);
  if (!manual.length) return;
  const win = manual.find(a => a.type === 'ron' || a.type === 'tsumo');
  if (live && win) sound.effect('offer');
  $('#announce').textContent = win ? win.label + 'できます'
    : manual.some(a => a.type === 'discard') ? 'あなたの手番です'
    : [...new Set(manual.map(a => a.label))].join('、');
}

function scoreCue(kind, s) {
  if (kind === 'transfer') {
    sound.effect(s.result.deltas.some(Boolean) ? 'transfer' : 'even');
    return;
  }
  const own = [s.result, ...(s.result.previousWins || [])].find(win => win.winner === 0);
  const limit = s.players[0].wind === '東' ? 12000 : 8000;
  sound.cue(!own ? 'lose' : own.points >= limit ? 'limit' : 'win');
}

async function receive(next, signal) {
  const owner = match;
  const { type, player, seq } = next.event;
  if (signal.aborted) return;
  if (state?.event.seq === seq) {
    // Consuming a decision republishes it with empty actions. Keep our visible
    // state, including any still-unconfirmed riichi, until the engine responds.
    state = { ...state, actions: [] };
    renderRack();
    return;
  }
  await waitForTable(signal);
  if (signal.aborted) return;
  if (!state) hideTableLoading();
  const resume = restoring && !next.awaitingPresentation;
  restoring = false;
  const previous = state?.event;
  const concise = prefs.concise || matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(autoTimer);

  if (previous?.type === 'riichi') {
    const id = previous.player;
    if (next.riichiSticks === state.riichiSticks + 1 &&
        next.players[id].score === state.players[id].score - 1000) {
      // Only show the confirmed debit. Do not leak the next draw, river or
      // meld into the pause for the stick, even if a call takes the tile.
      state = { ...state, riichiSticks: next.riichiSticks, presenting: '立直成立',
        players: state.players.map(p => p.id !== id ? p : { ...p, score: next.players[id].score, riichi: true }) };
      syncScene();
      renderTable();
      sound.effect('stick', id);
      await confirmStick(id, concise);
      await waitForTable(signal);
      if (signal.aborted) return;
    }
  }
  rules = next.rules || rules;
  if (next.phase !== 'playing' || next.actions.length || (!next.waitPreview && !next.players[0].riichi))
    inspectingWaits = false;
  selected = null;
  riichi = false;
  callPicker = null;
  announcedSeats = 0;
  drawSettled = false;
  drawSpeaker = null;
  const win = type === 'ron' || type === 'tsumo';
  const note = type === 'deal' ? openingNote(next, state) : '';
  const wait = next.awaitingPresentation || (!resume && win);
  const presenting = declarations[type] || (type === 'deal' ? '配牌' : next.turn === 0 ? '自分の手番' : '他家の手番');
  const origin = resume ? null : discardOrigin(next);
  state = wait ? { ...next, actions: [], presenting } : next;
  syncScene();
  if (!resume && win) sound.prepareYaku(yakuCues(next.result.yaku));
  reportEvent(next, resume, note);
  renderTable();
  if (!resume) {
    if (declarations[type] || type === 'deal' || next.phase !== 'playing') {
      clearDialogue();
      sound.stopLine();
    }
    if (type === 'deal') {
      await playOpening(intro, prefs.concise);
    } else if (win) {
      await showWinSource(next, previous, concise);
    } else if (next.phase === 'playing') {
      await playTableEvent(next, origin, speedMs[prefs.speed], concise, kind => sound.effect(kind, player), signal);
    }
    await waitForTable(signal);
    if (signal.aborted) return;
    // Give the declaration and the discard impact the stage first.
    // A reply can be made while the speaker's bubble is still visible.
    if (next.phase === 'playing') {
      const clip = showDialogue(next, prefs);
      if (clip) void sound.speakLine(clip, player);
    }
  }
  if (next.awaitingPresentation) owner.presented(seq);
  if (wait) {
    state = next;
    if (next.actions.length || state.turn === 0 || declarations[type]) renderRack();
  }
  if (next.phase === 'playing') {
    announceChoices(next, !resume);
    autoAction();
  } else {
    showDialog(next.phase === 'finished' ? 'final' : 'result', undefined, undefined, !resume);
    if (resume) return;
    if (type === 'drawGame') {
      if (next.result.title === '流局') sound.cue('draw');
      else if (next.result.title === '流し満貫') sound.cue(next.result.deltas[0] > 0 ? 'limit' : 'lose');
      else sound.effect('even');
    }
    if (type === 'end') sound.cue(next.standings[0].id === 0 ? 'first' : 'end');
  }
}

async function start(resume) {
  resetDialogue();
  tableSession?.abort();
  const request = tableSession = new AbortController();
  setScreen('table');
  void document.fonts.load("32px 'Tsukikage Ink'", '立直').catch(() => {});
  const cast = resume ? resume.lineup : lineup;
  prepareArt?.(cast);
  // Legacy games use seat-based illustrations and have no character IDs.
  if (resume && !resume.lineup) for (const asset of ['duel-0', 'duel-1', 'duel-2', 'duel-3', 'fox-riichi']) {
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = import.meta.env.BASE_URL + 'art/' + asset + '.webp';
  }
  $('#foyer').replaceChildren();
  match?.dispose();
  clearEffects();
  clearTimeout(autoTimer);
  sound.clear();
  sound.setLineup(cast);
  state = null;
  lastDiscard = null;
  riverSeat = 0;
  selected = null;
  riichi = false;
  restoring = !!resume;
  // Keep a prior game recoverable until the replacement worker has dealt a hand.
  let awaitingNewDeal = !resume;
  intro.hidden = true;
  intro.replaceChildren();
  $('.table-type').textContent = lengths[(resume?.rules || rules).length];
  $('#felt').replaceChildren();
  showTableLoading(!!resume, () => start(resume), () => {
    if (prefs.music) changePref('music');
    start(resume);
  });
  $('#rack').innerHTML = '';
  match = createMatch(
    { gameId, rules, names, lineup: cast, speedMs: speedMs[prefs.speed], presentation: true, resume },
    tableReceiver(request.signal),
    (save) => {
      if (awaitingNewDeal && save) {
        awaitingNewDeal = false;
        journal = [];
        store.write('log', null);
        store.write('rules', { ...draftRules, rounds: draftRounds });
      }
      store.write('checkpoint', save);
    },
    () => {
      if (state) showDialog('error');
      else tableLoadFailed();
    },
    () => engineReady(!!resume),
  );
  $('#table').focus({ preventScroll: true });
  try {
    while (prefs.music && !prefs.muted && prefs.volume > 0 && prefs.musicVolume > 0) {
      const selection = prefs.musicTrack;
      const progress = percent => {
        if (!request.signal.aborted) $('#table-loading [data-loading-detail]').textContent = '対局BGMを準備中… ' + percent + '%';
      };
      progress(0);
      await prepareTableMusic(selection, request, progress, prefs.sceneMusic, prefs.sceneTracks);
      if (request.signal.aborted) return;
      if (prefs.musicTrack === selection) break;
    }
  } catch {
    if (!request.signal.aborted) tableLoadFailed('対局BGMを読み込めませんでした。');
    return;
  }
  if (request.signal.aborted) return;
  await themeReady;
  if (request.signal.aborted) return;
  $('#table-loading [data-loading-silent]').hidden = true;
  $('#table-loading [data-loading-detail]').textContent = '対局エンジンを読み込み中…';
  match.start();
  sound.menu('enter');
}

function changePref(key) {
  if (!(key in prefs) || typeof prefs[key] !== 'boolean') return;
  prefs[key] = !prefs[key];
  if (!prefs.dialogue) resetDialogue();
  if (!prefs.showHints) inspectingWaits = false;
  callPicker = null;
  store.write('prefs', prefs);
  selected = null;
  updateMute();
  updateRail(prefs);
  if (dialogName === 'settings' || dialogName === 'table-menu') {
    showDialog(dialogName);
    $('#dialog').querySelector(`[data-pref="${key}"]`)?.focus();
  }
  if (key === 'showCalledDiscards' || key === 'shadeDiscards') renderTable();
  else renderRack();
  autoAction();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearEffects();
  autoAction();
});
document.addEventListener('pointerup', () => sound.unlock(), { passive: true });
document.addEventListener('keydown', (e) => {
  sound.unlock();
  if (!$('#dialog').open && !e.altKey && !e.ctrlKey && !e.metaKey) {
    const screen = document.body.dataset.screen;
    if (
      screen === 'title' &&
      e.key === 'Enter' &&
      (e.target === document.body || e.target === document.documentElement)
    ) {
      e.preventDefault();
      $('#foyer .salon-gold').click();
      return;
    }
    if (screen === 'title' && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
      const items = [...document.querySelectorAll('#foyer button')];
      const index = items.indexOf(document.activeElement);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      e.preventDefault();
      items[index < 0 ? 0 : (index + step + items.length) % items.length].focus();
      return;
    }
    if (screen === 'select' && e.key === 'Enter' && e.target.matches('input[name="length"]')) {
      e.preventDefault();
      $('#foyer [data-cmd="sit"]').click();
      return;
    }
  }
  if (e.key === 'Escape' && !$('#dialog').open && document.body.dataset.screen === 'select') {
    e.preventDefault();
    void leaveTable();
    return;
  }
  if (e.key === 'Escape' && !$('#dialog').open && $('#rack [data-call-picker=""]')) {
    e.preventDefault();
    $('#rack [data-call-picker=""]').click();
    return;
  }
  if (e.key === 'Escape' && !$('#dialog').open && inspectingWaits) {
    inspectingWaits = false;
    previewDiscard();
    return;
  }
  if (e.key === 'Escape' && !$('#dialog').open && document.body.classList.contains('table-expanded')) {
    setDisplay('auto');
    return;
  }
  if ($('#dialog').open || !e.target.closest('.hand-tile')) return;
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const items = [...document.querySelectorAll('.hand-tile:not(:disabled)')];
  const current = items.indexOf(e.target.closest('button'));
  const index =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? items.length - 1
        : (current + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
  items[index]?.focus();
});
function previewDiscard(button) {
  const output = $('#wait-preview');
  if (!output) return;
  // Hover and keyboard focus can preview another discard temporarily. A pending
  // confirmation survives focus moving to the felt, menus or rotation controls.
  let code = button?.dataset.preview;
  if (!code && selected !== null) code = $('#rack .hand-tile.selected')?.dataset.preview;
  // Avoid re-announcing the same live region on focus changes within this rack.
  if (code && output.dataset.discard === code) return;
  output.dataset.discard = code ?? '';
  const hint = code ? state?.previews?.[code] : inspectingWaits && state?.waitPreview;
  const toggle = $('#rack [data-cmd="waits"]');
  toggle?.setAttribute('aria-expanded', String(inspectingWaits));
  output.hidden = !hint;
  output.innerHTML = hint ? waitPreviewHTML(hint, {
    code, riichi, self: state.players[0], bonuses: state.dora.map(bonusTile), showScores: prefs.showWaitScores,
  }) : '';
}
for (const type of ['pointerover', 'focusin', 'pointerout', 'focusout']) {
  document.addEventListener(type, event => {
    const entering = type === 'pointerover' || type === 'focusin';
    const button = event.target.closest?.('[data-hand]');
    if (button && !(event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) previewDiscard(entering ? button : null);
  });
}
// With single-tap discards, holding a touch opens the preview without committing.
let holdTimer, heldButton;
document.addEventListener('pointerdown', event => {
  clearTimeout(holdTimer);
  heldButton = null;
  const button = event.target.closest('[data-preview]');
  if (event.pointerType === 'touch' && button && !prefs.confirm) {
    holdTimer = setTimeout(() => {
      heldButton = button;
      previewDiscard(button);
    }, 350);
  }
});
for (const type of ['pointerup', 'pointercancel']) {
  document.addEventListener(type, () => clearTimeout(holdTimer));
}
function inspectSeat(target) {
  riverSeat = Number(target.dataset.inspectSeat ?? target.dataset.riverOwner);
  const source = target.matches('button') ? target : $(`.center-seat[data-river-owner="${riverSeat}"]`);
  showDialog('rivers', undefined, source);
}

document.addEventListener('click', (e) => {
  if (leaving) return;
  if (inspectingWaits && !e.target.closest('[data-cmd="waits"]')) {
    inspectingWaits = false;
    previewDiscard();
  }
  const seatArea = e.target.closest('[data-inspect-seat], [data-river-owner]');
  if (seatArea) return inspectSeat(seatArea);
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.theme) {
    prefs.theme = b.dataset.theme;
    prefs.back = '';
    store.write('prefs', prefs);
    themeReady = applyTheme(prefs);
    for (const button of document.querySelectorAll('[data-theme]'))
      button.setAttribute('aria-pressed', String(button.dataset.theme === prefs.theme));
    if ($('[data-back]')) $('[data-back]').value = '';
    return;
  }
  if ('guestBook' in b.dataset) {
    picking = null;
    candidate = seats[0] || validSeats(null)[0];
    showDialog('picker', undefined, b);
    return;
  }
  if ('pick' in b.dataset) {
    picking = +b.dataset.pick;
    candidate = seats[picking];
    showDialog('picker', undefined, b);
    return;
  }
  if ('candidate' in b.dataset) {
    candidate = b.dataset.candidate || null;
    const body = $('.dialog-body');
    const scroll = body.scrollTop;
    body.innerHTML = pickerHTML(picking, seats, candidate);
    body.scrollTop = scroll;
    body.querySelector('[data-candidate][aria-pressed=true]').focus({ preventScroll: true });
    return;
  }
  if ('confirmPick' in b.dataset || 'shuffle' in b.dataset || 'randomize' in b.dataset) {
    if ('randomize' in b.dataset) {
      seats = [seats[0], null, null, null];
    } else if ('shuffle' in b.dataset) {
      seats = [seats[0], ...drawSeats([seats[0], null, null, null]).slice(1)];
    } else {
      const previous = seats.indexOf(candidate);
      if (candidate && previous >= 0) seats[previous] = seats[picking];
      seats[picking] = candidate;
      closeDialog();
    }
    store.write(seatKey, seats);
    $('[data-lineup]').innerHTML = lineupHTML(seats);
    if ('confirmPick' in b.dataset) $(`[data-pick="${picking}"]`).focus();
    sound.menu('select');
    return;
  }
  if (b === heldButton) {
    heldButton = null;
    previewDiscard(b);
    return;
  }
  if ('callPicker' in b.dataset) {
    const previous = callPicker;
    callPicker = b.dataset.callPicker || null;
    renderRack();
    const focus = callPicker ? '.call-btn.variant' : `[data-call-picker="${previous}"]`;
    $('#rack').querySelector(focus)?.focus({ preventScroll: true });
    return;
  }
  if (b.dataset.action) {
    if (document.hidden || state?.presenting) return;
    if ('hand' in b.dataset && prefs.confirm && selected !== +b.dataset.hand) {
      selected = +b.dataset.hand;
      renderRack();
      document.querySelector(`[data-hand="${selected}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (match?.act(b.dataset.action)) {
      selected = null;
      riichi = false;
      if (dialogName === 'result') closeDialog();
    }
    return;
  }
  if (b.dataset.display) {
    setDisplay(b.dataset.display);
    return;
  }
  if (b.dataset.cmd) {
    const cmd = b.dataset.cmd;
    if (cmd === 'close' || cmd === 'table') {
      closeDialog();
      if (cmd === 'table') $('#table').focus();
    } else if (cmd === 'choose') {
      if (document.body.dataset.screen === 'table') void leaveTable('select');
      else chooseTable();
    } else if (cmd === 'title') void leaveTable();
    else if (cmd === 'resume') {
      const checkpoint = store.read('checkpoint');
      if (checkpoint) start(checkpoint);
      else showTitle();
    } else if (cmd === 'sit') {
      if (store.read('checkpoint')) showDialog('replace', undefined, b);
      else sitDown();
    } else if (cmd === 'replace') sitDown();
    else if (cmd === 'stats') showDialog('stats', undefined, b);
    else if (cmd === 'last-result') showDialog('final', undefined, b);
    else if (cmd === 'mute') changePref('muted');
    else if (cmd === 'expand') setDisplay('expand');
    else if (cmd === 'orient') toggleOrientation();
    else if (cmd === 'reload') reloadGame();
    else if (cmd === 'waits') {
      inspectingWaits = !inspectingWaits;
      previewDiscard();
    } else if (cmd === 'riichi' || cmd === 'cancel-riichi') {
      riichi = cmd === 'riichi';
      selected = null;
      renderRack();
    } else if (cmd === 'result') showDialog(state.phase === 'finished' ? 'final' : 'result', undefined, b);
    else if (menuTitles[cmd] || dialogTitles[cmd]) {
      if (cmd === 'rivers') riverSeat = lastDiscard?.player ?? state?.turn ?? 0;
      showDialog(cmd, undefined, b);
    }
    return;
  }
  if (b.dataset.pref) changePref(b.dataset.pref);
  if (b.dataset.group) showDialog(dialogName, b.dataset.group);
  if ('seat' in b.dataset) {
    riverSeat = +b.dataset.seat;
    showDialog('rivers');
    $('#dialog').querySelector(`[data-seat="${riverSeat}"]`)?.focus({ preventScroll: true });
  }
  if (b.dataset.tab) {
    scoreTab = b.dataset.tab;
    showDialog('journal');
    $('#dialog').querySelector(`[data-tab="${scoreTab}"]`)?.focus({ preventScroll: true });
  }
  if ('speed' in b.dataset) {
    prefs.speed = +b.dataset.speed;
    store.write('prefs', prefs);
    match?.setSpeed(speedMs[prefs.speed]);
    showDialog('table-menu');
    $('#dialog').querySelector(`[data-speed="${prefs.speed}"]`)?.focus({ preventScroll: true });
  }
});
$('#dialog').addEventListener('close', () => {
  if ($('#dialog').open) return;
  if ($('#dialog').hasAttribute('data-board-draw') && state?.result?.title === '流局') {
    announcedSeats = 4;
    drawSettled = true;
    drawSpeaker = null;
    renderTable();
  }
  sound.stopLine();
  stopScoreShow();
  dialogName = '';
  syncScene();
  if (dialogOpener) restoreDialogFocus(); // native Escape
  autoAction();
});

function restoreDialogFocus() {
  // Safari does not always focus a button clicked with a pointer.
  const owner = dialogOpener?.dataset.riverOwner;
  const seatControl = dialogOpener?.classList.contains('center-seat') ? '.center-seat' : '.nameplate';
  const source = dialogOpener?.dataset.cmd === 'dora' ? $('.dora-inspect')
    : owner != null ? $(`${seatControl}[data-river-owner="${owner}"]`) : dialogOpener;
  dialogOpener = null;
  if (
    source?.isConnected &&
    source !== document.body &&
    source.getClientRects().length &&
    !source.closest('[inert]')
  ) {
    source.focus({ preventScroll: true });
  } else if (!document.activeElement?.getClientRects().length || document.activeElement === document.body) {
    const target = { title: '#foyer .salon-gold', select: '#foyer input:checked', table: '#table' }[
      document.body.dataset.screen
    ];
    $(target)?.focus({ preventScroll: true });
  }
}
$('#dialog').addEventListener('click', (e) => {
  const dialog = $('#dialog');
  if (e.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom) return;
  const inspectDraw = drawSettled && dialog.hasAttribute('data-board-draw') && !dialog.hasAttribute('data-draw-details');
  closeDialog();
  if (inspectDraw) {
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-inspect-seat], [data-river-owner]');
    if (target) inspectSeat(target);
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'rule-editor') return;
  e.preventDefault();
  const { tenpaiRenchan, extension, points, uma, target, ...shared } = readRules(e.target);
  Object.assign(draftRules, shared);
  draftRounds[draftRules.length] = { tenpaiRenchan, extension, points, uma, target };
  $('#rule-summary').textContent = ruleSummary(selectedRules());
  closeDialog();
  sound.menu('select');
});
document.addEventListener('change', (e) => {
  if (e.target.matches('#foyer select[name="level"]')) {
    draftRules.level = e.target.value;
    sound.menu('select');
    return;
  }
  if (e.target.matches('#rule-editor select')) {
    syncScoring(e.target.form, e.target.name === 'preset');
    return;
  }
  if (e.target.matches('[data-back]')) {
    prefs.back = e.target.value;
    store.write('prefs', prefs);
    themeReady = applyTheme(prefs);
    return;
  }
  if (e.target.matches('[data-music-track], [data-scene-track]')) {
    if (e.target.dataset.sceneTrack) prefs.sceneTracks = { ...prefs.sceneTracks, [e.target.dataset.sceneTrack]: e.target.value };
    else prefs.musicTrack = e.target.value;
    sound.configure(prefs);
    store.write('prefs', prefs);
    return;
  }
  if (!e.target.matches('#foyer input[name="length"]')) return;
  draftRules.length = e.target.value;
  $('#rule-summary').textContent = ruleSummary(selectedRules());
  sound.menu('select');
});
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-volume], [data-music-volume]')) return;
  const key = e.target.hasAttribute('data-music-volume') ? 'musicVolume' : 'volume';
  prefs[key] = +e.target.value / 100;
  sound.configure(prefs);
  e.target.nextElementSibling.textContent = e.target.value + '%';
  store.write('prefs', prefs);
});
installMusicSettings($('#dialog'));
installBook?.($('#dialog'), sound);
header();
installInspection($('#table'));
installDisplay();
showTitle(false);
