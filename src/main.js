import { notation } from './games/current-notation.js';
import { standardDwell } from './discard-motion.js';
import { callDelay } from './call-timing.js';
import { tracks, defaultTrack } from './games/music.js';
import { game, gameId, activateGame } from './games/catalog.js';
import { normalizePlayerName } from './player-name.js';
import { editPlayerName, nameButton } from './games/player-name-editor.js';
import { prepareArt, character, canPick, pickSeat, availability, refreshRoster } from './games/content.js';
import { validLineup } from './games/seating.js';
import './base.css';
import { installDisplay, reloadGame, setDisplay, syncDisplay, toggleOrientation } from './display.js';
import './board.css';
import './seats.css';
import './dialogs.css';
import './match-shell.css';
import './decisions.css';
import './kogyoku.css';
import './sanma.css';
import { winKind, meetsThreshold } from './games/win-effect-options.js';
import { limitName, mountScoreShow, stopScoreShow, yakuCues } from './win-show.js';
import { announceBeforeDiscard, clearEffects, confirmStick, discardOrigin, reachForDiscard, playOpening, playTableEvent, revealDora, showWinSource, installInspection } from './table-effects.js';
import { markWinChoice } from './games/win-effects.js';
import { arrive, depart, lockDeparture, openHand } from './games/transitions.js';
import { revealPhase, resultPhase } from './games/phases.js';
import { layDownHand } from './reveal.js';
import { challengeNotice, scenarioHTML, specialShortcut } from './games/scenario-panel.js';
import { menuTitles, menuHTML, railHTML, updateRail, watchRail } from './match-menu.js';
import { callChoices, handAction } from './call-controls.js';
import { handCallOptions } from './games/call-focus.js';
import { discardMode, discardModes } from './games/assist-options.js';
import { placeTableMenu } from './games/menu-frame.js';
import { HandOrder, canSort, handMenu, renderSort, syncHandControls } from './games/hand-controls.js';
import { autoplayAction, canDelegate, canStartTenpaiAuto, TenpaiAuto } from './games/autoplay.js';
import { layoutControls } from './games/control-layout.js';
import { checkpointLabel } from './games/room.js';
import { tableIdentity } from './games/mode-session.js';
import { replaceWaitPreview, installProfileChart, prepareTableStage, prepareReviewStage, actionHand, showTableNotices, presentTableExtensions, settlePhysicalDiscard, stopStatsExtension } from './games/extensions.js';
import { cpuFor, supportsFormat } from './games/formats.js';
import { LEVELS } from './engine/scoring.js';
import { supportsSanma, supportsYonma, installTitle, releaseTitle, selectionHTML, titleHTML, ruleSummary, pickerHTML, lineupHTML, validSeats, drawSeats,
  applyTheme, installBook, installMusicSettings, clearDialogue, resetDialogue, showDialogue, showWinDialogue } from './games/current.js';
import { createMatch, DEFAULT_RULES, rulesForMatch } from './engine/index.js';
import { showTableLoading, engineReady, tableLoadFailed, hideTableLoading } from './loading.js';
import { playingMusicScene, prepareTableMusic } from './music.js';
import { sound } from './sound.js';
import { bonusTile, bonusTiles } from './dora.js';
import { tileName } from './tiles.js';
import { waitData, waitPolicy } from './games/wait-panel.js';
import { renderWaitData } from './wait-preview.js';
import { icon } from './icons.js';
import { escape, tableSeat, renderFelt, lengths, names, openingNote, openingTitle, openingHTML, rackHTML, roundName } from './table.js';
import { modeLinks } from './games/mode-links.js';
import { replayLibrary } from './replay/library.js';
import { records, recordsFor, mountStats } from './statistics/view.js';
import { dialogBody, dialogTitles, readRules, syncScoring } from './dialogs.js';

const $ = (selector) => document.querySelector(selector);
activateGame();
const uiReady = game.ui && import('./games/ui-art.js').then(({ installUI }) => installUI(game.ui)).catch(() => {
  console.warn('Graphical labels unavailable. Using the standard UI.');
});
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
  tenpaiAutoRiichi: false,
  noCalls: false,
  valueCallsOnly: false,
  showHints: true,
  showWaitScores: game.table?.waitPanel?.defaultScores ?? true,
  shadeDiscards: false,
  showCalledDiscards: game.table?.assists?.showCalledDiscards ?? false,
  speed: 1,
  muted: false,
  voice: true,
  effects: true,
  concise: false,
  music: true,
  sceneMusic: true,
  musicTrack: defaultTrack,
  customMusic: false,
  musicVolume: 0.36,
  volume: 0.74,
  ...store.read('prefs'),
};
// An unrelated preference change must not turn the work's default into
// an explicit player override.
const coarse = matchMedia('(pointer: coarse)').matches;
const discardInput = () => discardMode(prefs, game.table?.assists, coarse);
prefs.playerName = normalizePlayerName(prefs.playerName);
if (!Object.hasOwn(tracks, prefs.musicTrack)) prefs.musicTrack = defaultTrack;
if (!defaultTrack) prefs.music = false;
if (!game.speech) prefs.voice = false;
if (!game.dialogue?.lines) prefs.dialogue = false;
function seatStorage(count) { return count === 3 ? seatKey + '.3' : seatKey; }
function roomSeats(count) { return validSeats(store.read(seatStorage(count)), count); }
const yonmaCPU = cpuFor(game);
const sanmaCPU = cpuFor(game,true);
function selectedCount() {
  return !supportsYonma || supportsSanma && store.read('players') === 3 ? 3 : 4;
}
function savedTable() {
  const value = store.read('checkpoint');
  return value && supportsFormat(game,value.rules?.sanma) ? value : null;
}
let seats = roomSeats(selectedCount());
let sanmaLength, sanmaLevel;
let guideSanma;
let picking, candidate, lineup;
function applyPreset() {
  const key = prefs.theme || game.themes?.[0]?.[0];
  if (game.themeOptions && !prefs.customMusic) {
    prefs.musicTrack = game.themeOptions[key]?.music || defaultTrack;
    sound.configure(prefs);
  }
  return applyTheme(prefs);
}
let themeReady = applyPreset();
let tableSession;
let modes, modeTable, modeLabel;
function activeChallenge() {
  const stages = modeTable && game.modes.find(m=>m.id===modeTable.id)?.challenges;
  if (stages) {
    const id = modeTable.read().pending;
    return stages.find(stage=>stage.id===id);
  }
}
let modeLoadFailed = false;
function brief(seat) {
  const detail = game.table?.effects?.detail;
  return prefs.concise || detail === 'reduced' || (detail === 'self' && seat > 0);
}
function syncScene() {
  const table = document.body.dataset.screen === 'table';
  const score = dialogName === 'result' || dialogName === 'final';
  const scene = document.body.dataset.screen === 'mode' ? 'silent' : !table ? 'title' : !state ? 'silent' : state.phase !== 'playing' ? 'result'
    : playingMusicScene(state, openingNote(state) === 'オーラス');
  const visualScene = ['selfRiichi', 'otherRiichi'].includes(scene) ? 'riichi' : scene;
  if ($('#table').dataset.scene !== visualScene) $('#table').dataset.scene = visualScene;
  sound.setScene(scene, table, leaving || ($('#dialog').open && !(table && score)));
}
const speedMs = [380, standardDwell, 55];
const declarations = { chi: 'チー', pon: 'ポン', kan: 'カン', nuki: '北抜き', riichi: 'リーチ', ron: 'ロン', tsumo: 'ツモ' };
let rules = rulesForMatch(game.rules);
const library = game.replay?.enabled && replayLibrary(prefix, game.replay.limit);
let practice;
let recording = false;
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
let winnerOpen = false;
let riichi = false;
let inspectingWaits = false;
let stopWaitPreview;
let callPicker = null;
let lastDiscard = null;
let riverSeat = 0;
const intro = $('#round-intro');
let autoTimer;
const assists = game.table?.assists;
const order = new HandOrder();
let autoTsumogiri = false;
let autoplay = false;
const tenpaiAuto = new TenpaiAuto();
const sortKey = () => 'handOrder.' + (modeTable ? 'mode.' + modeTable.id : 'free');
function choices(s) {
  if (practice && !autoplay && !autoTsumogiri && !tenpaiAuto.active) return { manual:s.actions, automatic:null };
  const automatic = tenpaiAuto.action(s);
  // Keep tiles available to the player during the brief discard countdown.
  if (automatic) return { manual: automatic.type === 'discard' ? s.actions : [], automatic };
  return callChoices(s, prefs, autoTsumogiri);
}
const sortable = () => canSort(state, riichi, callPicker, prefs);
const canAutomate = () => state?.phase === 'playing' && !order.arranging && !riichi && selected === null && !callPicker;
const canTenpaiAuto = () => !!assists?.tenpaiAuto && canAutomate() && canStartTenpaiAuto(state);
const handStatus = () => ({
  autoWin: prefs.autoWin, noCalls: prefs.noCalls, autoTsumogiri, autoplay,
  tenpaiAuto: tenpaiAuto.active, tenpaiAutoPaused: tenpaiAuto.paused, canTenpaiAuto: canTenpaiAuto(),
  manualSort: order.arranging, canSort: !!assists?.manualSort && sortable(),
  canAutomate: !!(assists?.autoplay || assists?.autoTsumogiri) && canAutomate(),
});
let dialogName = '';
let dialogOpener = null;
let group;
let restoring = false;
let draftRules;
let draftRounds;
let leaving = false;

function completedMatch() {
  if (practice) return null;
  const final = modeTable ? modeTable.active?.final : store.read('final');
  const count = final?.rules?.sanma ? 3 : 4;
  if (!supportsFormat(game, count === 3, modeTable?.id)) return null;
  if (final?.phase !== 'finished' || !Array.isArray(final.players) || final.players.length !== count ||
      !Array.isArray(final.standings) || final.standings.length !== count) return null;
  if (final.record && final.record.gameId !== gameId) return null;
  const ids = final.players.map(player => player?.characterId);
  const lineup = final.record?.lineup;
  if (lineup && (!Array.isArray(lineup) || lineup.length && (lineup.length !== count ||
      lineup.some((id,i) => id !== ids[i])))) return null;
  if (gameId === 'base' && ids.every(id => id == null)) return final;
  return validLineup(ids, character, count) ? final : null;
}

function setScreen(screen) {
  document.body.dataset.screen = screen;
  syncScene();
  $('#foyer').hidden = screen === 'table';
  $('#match-screen').hidden = screen !== 'table';
  window.scrollTo(0, 0);
}

function showTitle(focus = true) {
  refreshRoster();
  seats = roomSeats(selectedCount());
  setScreen('title');
  const checkpoint = savedTable();
  $('#foyer').setAttribute('aria-label', 'タイトル');
  $('#foyer').innerHTML = titleHTML(checkpoint ? checkpointLabel(checkpoint) : null, prefs);
  installTitle($('#foyer'), prefs.concise);
  updateMute();
  syncDisplay();
  arrive(focus ? 'back' : 'title', prefs.concise);
  if (focus) $('#foyer .salon-gold').focus({ preventScroll: true });
}

// Only the selected format's round rules belong in the match and its checkpoint.
function selectedRules(shortcut) {
  if (seats.length === 3) return { sanma: true, length: shortcut || sanmaLength,
    ...(sanmaCPU.strengthSelection && { level:sanmaLevel }) };
  const length = shortcut || draftRules.length;
  return rulesForMatch({ ...draftRules, ...draftRounds[length], length });
}

function tableDefaults() {
  const { rounds = {}, ...shared } = store.read('rules') || {};
  sanmaLength = store.read('sanmaLength');
  if (!Object.hasOwn(lengths, sanmaLength)) sanmaLength = 'east';
  const level = store.read('sanmaLevel');
  sanmaLevel = Object.hasOwn(LEVELS,level) ? level : sanmaCPU.strength;
  draftRules = { ...DEFAULT_RULES, ...game.rules, ...shared,
    level: yonmaCPU.strengthSelection && Object.hasOwn(LEVELS,shared.level) ? shared.level : yonmaCPU.strength };
  draftRounds = rounds;
}

function chooseTable(route = 'setup') {
  closeDialog();
  seats = roomSeats(selectedCount());
  tableDefaults();
  setScreen('select');
  renderSetup();
  arrive(route, prefs.concise);
}

// Moving between rules and seats keeps both draft formats and the lineup.
function renderSetup(step, focus = 'input:checked') {
  const foyer = $('#foyer');
  foyer.innerHTML = selectionHTML(selectedRules(), seats, prefs.playerName, step);
  foyer.setAttribute('aria-label', foyer.querySelector('[data-step=conditions]') ? '対局条件' : '卓を選ぶ');
  updateMute();
  syncDisplay();
  foyer.querySelector(focus)?.focus({ preventScroll: true });
  sound.menu('select');
}

async function leaveTable(destination = 'title') {
  if (leaving) return;
  leaving = true;
  syncScene();
  clearTimeout(autoTimer);
  // Flush a just-clicked discard with the work's table and menu still mounted.
  // Tearing down the renderer first exposes the default table for a frame.
  if (state) {
    const lock = new AbortController();
    lockDeparture(lock.signal);
    try { await match?.suspend(); }
    finally { lock.abort(); }
  }
  let interruption;
  if (modeTable) {
    const { final, checkpoint } = modeTable.active;
    interruption = final ? null : modeLoadFailed ? 'failed' : checkpoint ? 'suspended' : 'cancelled';
    try {
      if (final) modeTable.confirm();
      else if (!checkpoint) modeTable.cancel();
      else modeTable.checkpoint(checkpoint,journal);
    } catch {
      leaving = false;
      return modes.retrySave(() => leaveTable(destination));
    }
  }
  resetDialogue();
  tableSession?.abort();
  closeDialog();
  clearEffects();
  setDisplay('auto');
  if (state && !practice && assists?.manualSort)
    store.write(sortKey(), state.phase === 'playing' ? order.tiles : null);
  order.reset();
  tenpaiAuto.reset();
  autoplay = autoTsumogiri = false;
  match?.dispose();
  hideTableLoading();
  match = null;
  state = null;
  sound.clear();
  sound.setLineup(null);
  leaving = false;
  if (practice) {
    const {back} = practice;
    practice = null;
    journal = store.read('log') || [];
    rules = rulesForMatch(game.rules);
    showTitle();
    back();
    return;
  }
  if (modeTable) {
    modeTable = null;
    themeReady = applyPreset();
    journal = store.read('log') || [];
    rules = rulesForMatch(game.rules);
    modes.fromTable(interruption);
  } else if (destination === 'mode') return;
  else if (destination === 'select') chooseTable('reselect');
  else {
    showTitle();
    sound.menu('back');
  }
}

// The caller of a mode and the caller of a match are separate return
// destinations. Recreate a roster profile even if the tab was reloaded.
function restoreOrigin(source) {
  showTitle(!source);
  if (!source) return;
  if (source.screen === 'book') {
    picking = null;
    candidate = source.characterId;
    showDialog('picker', undefined, $('[data-guest-book]'));
  } else if (source.screen === 'final') {
    showDialog('final', undefined, undefined, false);
  }
  const parent = $('#dialog').open ? $('#dialog') : $('#foyer');
  const focus = () => [...parent.querySelectorAll('[data-cmd=mode]')].find(el=>
    el.dataset.modeId === source.id && el.dataset.entry === source.entry && el.getClientRects().length)?.focus();
  focus();
  if (source.screen === 'title') requestAnimationFrame(focus);
}

function openModeTable(session, label) {
  modeTable = session;
  modeLabel = label;
  const active = session.active;
  rules = active.rules;
  lineup = active.lineup;
  journal = [...active.log];
  themeReady = applyTheme({...prefs,theme:active.theme,back:''});
  if (!active.final) return start(active.checkpoint);
  // Reload after settlement. Reopen the same standings without replaying
  // the worker, final hand, payment sounds or extension notifications.
  setScreen('table');
  $('#foyer').replaceChildren();
  state = active.final;
  sound.setLineup(lineup);
  lastDiscard = null;
  renderTable();
  showDialog('final', undefined, undefined, false);
}

// Practice uses the ordinary worker and renderer, with no write path to
// free play, unlocks, mode sessions, statistics, or a suspended table.
async function openLibrary(id) {
  if (!library || practice || modeTable || state && state.phase !== 'finished') return;
  closeDialog();
  if (state) await leaveTable();
  try {
    const { openRoom } = await import('./replay/room.js');
    if (document.body.dataset.screen !== 'title' || document.querySelector('.bm-room')) return;
    openRoom({
      library, id,
      counts:[...(supportsYonma ? [4] : []), ...(supportsSanma ? [3] : [])],
      onPlay(resume, context) {
        practice = context;
        journal = [];
        start(resume);
      },
      onTable: showReviewTable,
    });
  } catch (error) {
    console.error(error);
    showDialog('error');
  }
}

// Reuse the native projected table in read-only mode. Seeking must never
// enqueue a live decision, a sound, a result receipt or a hand animation.
function showReviewTable(controls) {
  const table = $('#table');
  const rail = $('#game-rail');
  const restore = [rail,$('#felt'),$('#rack')].map(el => {
    const inert = el.inert;
    el.inert = true;
    return () => { el.inert = inert; };
  });
  setScreen('table');
  const owner = new AbortController();
  const update = prepareReviewStage(owner.signal);
  table.dataset.review = '';
  table.append(controls);
  controls.focus();
  return {
    draw(view, last, openHands) {
      updateRail(prefs, view.rules.sanma);
      update(view);
      $('.table-type').textContent = (view.rules.sanma ? '三麻 ' : '') + lengths[view.rules.length];
      $('#felt').classList.toggle('shade-discards', prefs.shadeDiscards);
      syncDoraLight($('#felt'));
      renderFelt($('#felt'),view,last,{ announced:0, showCalledDiscards:prefs.showCalledDiscards, openHands });
      $('#rack').innerHTML = rackHTML(view,{showHints:false});
    },
    stop() {
      owner.abort();
      controls.remove();
      delete table.dataset.review;
      restore.forEach(fn=>fn());
      $('#felt').replaceChildren();
      $('#rack').replaceChildren();
      setScreen('title');
    },
  };
}

function sitDown(quickFormat) {
  // A shortcut changes only this match's length.
  if (quickFormat) tableDefaults();
  rules = selectedRules(quickFormat);
  closeDialog();
  lineup = drawSeats(seats);
  start(null);
}

function header() {
  $('#game-rail').innerHTML = railHTML();
  updateRail(prefs, rules.sanma);
  updateMute();
  layoutControls($('#game-rail'), game.table || {});
  watchRail($('#game-rail'));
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
    clearWaitExtension();
    if (order.arranging && !sortable()) order.finish();
    const { manual, automatic } = choices(state);
    const restoreFocus = document.activeElement?.dataset.cmd === 'waits';
    syncDoraLight($('#rack'));
    const view = { ...order.view(state), actions: manual };
    if (order.arranging) {
      view.actions = [];
      view.presenting = order.source === null ? '動かす牌を選択' : '移動先を選択';
    } else if (automatic?.type === 'discard') view.presenting = '自動ツモ切り';
    $('#rack').innerHTML = rackHTML(view, {
      automatic,
      picker: callPicker?.type,
      callFirst: callPicker?.first,
      riichi,
      selected,
      discard: discardInput(),
      showHints: prefs.showHints, announced: announcedSeats, drawSettled, drawSpeaker, winnerOpen,
    });
    if (order.arranging) renderSort($('#rack'), order.source);
    if (autoplay && canDelegate(state))
      $('#rack .turn-message').innerHTML = '<i></i>代走中';
    if (assists?.manualSort || assists?.autoTsumogiri || assists?.autoplay || assists?.tenpaiAuto)
      syncHandControls($('#game-rail'), handStatus(), notation);
    if (game.table?.effects?.available) markWinChoice(state, game.table.effects.available, brief(0), tableSession?.signal);
    if (selected !== null || (inspectingWaits && state.waitPreview)) previewDiscard();
    if (restoreFocus) $('#rack [data-cmd="waits"]')?.focus({ preventScroll: true });
  }
}

function renderTable() {
  if (!state) return;
  const label = (rules.sanma ? '三麻 ' : '') + lengths[rules.length];
  if ($('.table-type').textContent !== label) $('.table-type').textContent = label;
  $('#felt').classList.toggle('shade-discards', prefs.shadeDiscards);
  syncDoraLight($('#felt'));
  renderFelt($('#felt'), state, lastDiscard, {
    announced: announcedSeats, drawSettled, drawSpeaker, winnerOpen, showCalledDiscards: prefs.showCalledDiscards,
  });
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

// Keep the original rack renderer at both endpoints. Wait until the
// reaching hands actually touch the row before replacing its markup.
function turnRow(view, player, update) {
  const seat = tableSeat(view.players,player);
  const row = player ? `.opponent-hand.seat-${seat} .concealed` : '#rack .hand';
  const standing = $(row + ':not(.laid-hand)');
  update();
  const laid = $(row + '.laid-hand');
  if (standing && laid && standing.childElementCount === laid.childElementCount)
    return layDownHand(standing,laid,seat);
}

function showDialog(name, selectedGroup, opener, playEntrance = !opener) {
  if (name === 'scenario' && (!state || !modeTable)) return;
  if (!state && ['journal', 'rivers', 'dora'].includes(name)) return;
  const dialogState = name === 'final' ? completedMatch() || state : state;
  if ((name === 'result' || name === 'final') && !dialogState) return;
  if (name !== dialogName || !$('#dialog').open) guideSanma = seats.length === 3;
  dialogName = name;
  group = selectedGroup;
  const dialog = $('#dialog');
  const entering = !dialog.open;
  if (entering) dialogOpener = opener || document.activeElement;
  const label = name === 'stats' ? '成績'
    : name === 'picker' && picking === null ? game.rosterTitle
    : name === 'picker' && picking === 0 ? 'アバターを選ぶ'
    : menuTitles[name] || dialogTitles[name];
  stopStatsExtension();
  stopScoreShow();
  dialog.setAttribute('aria-label', label);
  $('.dialog-title').innerHTML =
    `<h2>${escape(label)}</h2>${name === 'picker' && picking === 0 ? nameButton(prefs.playerName,true) : ''}<button class="icon-btn" data-icon-button data-cmd="close" aria-label="閉じる">${icon('x')}</button>`;
  $('.dialog-body').innerHTML = name === 'scenario' ? scenarioHTML(state,modeTable.active.scenario,activeChallenge(),game.players)
    : name === 'stats' ? '<div class="stats"></div>' : name === 'picker' ? pickerHTML(picking, seats, candidate) : menuTitles[name]
    ? menuHTML(name, state, prefs, journal, scoreTab, riverSeat, announcedSeats)
    : dialogBody(name, {
        state: dialogState, guideSanma,
        quick: opener?.dataset.cmd === 'quick',
        rules: name === 'custom-rules' ? selectedRules() : rules,
        prefs: { ...prefs, discard: discardInput() },
        group,
      });
  if (name === 'final') {
    const controls = dialog.querySelector('.score-controls');
    if (practice) {
      const back = controls.querySelector('[data-cmd=title]');
      back.textContent = '牌譜に戻る';
      controls.replaceChildren(back);
      const verdict = practice.verdict(dialogState.result);
      if (verdict) {
        const summary = document.createElement('strong');
        summary.textContent = verdict;
        controls.prepend(summary);
      }
    } else if (modeTable) {
      const back = controls.querySelector('[data-cmd=title]');
      back.textContent = modeLabel + 'に戻る';
      back.classList.add('score-primary');
      controls.replaceChildren(back);
    } else {
      controls.insertAdjacentHTML('beforeend',modeLinks('final'));
      if (library && dialogState.record && (state ? recording : dialogState.hasReplay))
        controls.insertAdjacentHTML('beforeend','<button data-cmd="replay">牌譜を見る</button>');
    }
  }
  if (practice && ['table-menu','error'].includes(name)) {
    const back = dialog.querySelector('.table-exit,[data-cmd=choose]');
    if (back) {
      back.dataset.cmd = 'title';
      back.textContent = '練習を終了して牌譜に戻る';
    }
  }
  if (modeTable && ['table-menu','error'].includes(name)) {
    const back = dialog.querySelector('.table-exit,[data-cmd=choose]');
    if (back) {
      back.dataset.cmd = 'title';
      back.textContent = (modeTable.active.final ? '' : '保存して') + modeLabel + 'に戻る';
    }
  }
  if (name === 'stats') void mountStats(dialog.querySelector('.stats'), opener?.dataset.opponent,
    !selectedGroup && !!completedMatch(), selectedGroup,
    opener?.dataset.profileFormat ? opener.dataset.profileFormat === 'sanma' :
      document.body.dataset.screen === 'select' ? seats.length === 3 : undefined);
  if (name === 'table-menu') {
    const menu = dialog.querySelector('.salon-menu');
    handMenu(menu, assists, notation);
    if (practice?.inspect && state.phase === 'playing') {
      const button = document.createElement('button');
      button.className = 'rail-tool';
      button.dataset.cmd = 'practice-wall';
      button.textContent = state.actions.length ? '牌山を見る' : '牌山（選択時のみ）';
      button.disabled = !state.actions.length;
      menu.querySelector('.menu-grid').prepend(button);
    }
    if (recording && !practice && state.phase === 'playing')
      menu.querySelector('.menu-grid').insertAdjacentHTML('beforeend',
        '<button class="rail-tool" data-cmd="snapshot">局面を保存</button>');
    syncHandControls(menu, handStatus(), notation);
    showTableNotices(tableSession?.signal, menu);
    placeTableMenu(menu, game.screens?.menu);
  }
  if (name === 'settings' || name === 'table-menu') syncDisplay();
  $('.dialog-body').scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  if (entering && !['result','final','error'].includes(name)) arrive('menu', prefs.concise);
  const shortResult = brief(dialogState?.result?.winner);
  let entrance;
  if (playEntrance && (name === 'result' || name === 'final')) {
    entrance = arrive(name === 'final' ? 'final' : dialogState.result.kind === 'draw' ? 'draw' : 'win', shortResult);
    resultPhase(dialogState, tableSession?.signal, shortResult);
  }
  syncScene();
  const quote = name === 'result' && showWinDialogue(dialog, dialogState, prefs);
  mountScoreShow(dialog, name, dialogState, { autoplay: playEntrance, entrance, prefs: { ...prefs, concise: shortResult }, onCue: (kind, s) => {
    scoreCue(kind, s);
    if (kind === 'win') void sound.speakLine(quote, s.result.winner);
  }, onSeats: (count, settled = false, speaker = null, sequence) => {
    const update = () => {
      drawSettled = settled;
      announcedSeats = count;
      drawSpeaker = speaker;
      renderTable();
    };
    if (speaker == null || settled) return update();
    const reveal = () => {
      const motion = turnRow(dialogState,speaker,update);
      revealPhase(dialogState, speaker, tableSession?.signal, brief(speaker));
      return motion;
    };
    const ready = dialogState.result.revealed.some(p=>p.id === speaker);
    const hands = actionHand(tableSession?.signal,dialogState,speaker,ready ? 'tenpai' : 'noten',brief(speaker));
    if (hands) return hands.turn(reveal,sequence);
    reveal();
  } });
  if (group && name !== 'stats') dialog.querySelector(`[data-group="${CSS.escape(group)}"]`)?.focus({ preventScroll: true });
}

function closeDialog() {
  sound.stopLine();
  stopStatsExtension();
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
    leaving || document.hidden || order.arranging ||
    document.body.dataset.screen !== 'table' ||
    !state || !match ||
    state.phase !== 'playing' ||
    $('#dialog').open
  )
    return;
  const { automatic: choice } = choices(state);
  const delegated = autoplay && canAutomate() && canDelegate(state);
  if (choice || delegated) {
    const owner = match, pending = state;
    autoTimer = setTimeout(() => {
      if (document.hidden || $('#dialog').open || leaving || owner !== match ||
          pending !== state || order.arranging) return;
      const current = choices(state);
      if (choice && current.automatic === choice) owner.act(choice.id);
      else if (delegated && autoplay && canAutomate()) {
        const action = autoplayAction(state, current.manual);
        if (action && owner.act(action.id) && !action.drawn && ['discard','riichi'].includes(action.type))
          order.discarded = order.view(state).hand.indexOf(action.tile);
      }
    }, !choice ? 650 : choice.type === 'discard' ? 350 : 70);
  }
}

function reportEvent(s, resume, note, previous, announced) {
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
    text = player + (e.type === 'riichi' ? notation.text('　立直　') : '　打 ') + tileName(e.tile);
  }
  if (e.type === 'nuki') lastDiscard = null;
  if (declarations[e.type]) {
    if (e.type !== 'riichi') text = player + '　' + declarations[e.type];
    if (!resume && !announced) sound.declare(e.type, e.player);
  }
  if (e.type === 'drawGame') text = notation.text(s.result.title);
  if (e.type === 'dora') text = `${notation.yaku('槓ドラ')}　${tileName(bonusTile(e.tile, s.rules))}（表示牌 ${tileName(e.tile)}）`;
  if (e.intervention) text = (e.player ? player + '　' : '') + (e.intervention === 'exchange' ? '手牌を1枚交換' : '手牌を配り直し');
  if (e.type === 'end') text = '対局終了';
  if (text && !resume) {
    journal.push({ round: roundName(s), text });
    journal = journal.slice(-160);
    if (!modeTable && !practice) store.write('log', journal);
  }
  if (!resume) {
    if (e.type === 'ron' || e.type === 'tsumo') {
      const grade = meetsThreshold('yakuman', s.result) ? 'yakuman'
        : limitName(s.result, s.rules) ? 'largeWin' : undefined;
      sound.effect(winKind(s.result, previous), s.result.loser ?? e.player, grade);
    } else if (e.type === 'dora') sound.effect('indicator', e.player);
    else if (e.type === 'nuki') sound.effect('pon', e.player);
    else if (!announced && ['deal','draw','riichi','chi','pon','kan'].includes(e.type)) sound.effect(e.type, e.player);
  }
}

// Keep dora notifications in the same order as callback-bearing events.
// A new match gets its own queue and abort signal, even on a loading retry.
function tableReceiver(signal, session) {
  let tail = Promise.resolve();
  return next => {
    // The worker retires the checkpoint as soon as it hands us the standings.
    if (next.phase === 'finished' && !practice) {
      if (session) {
        modes.persist(() => {
          if (session.finish(next,journal) && session.active.statistics === 'separate')
            recordsFor(session.id).save(session.recent);
        });
      } else {
        store.write('final', recording ? { ...next, hasReplay:true } : next);
        if (next.record) records.save(next.record);
      }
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
  const { manual } = choices(next);
  if (!manual.length) return;
  const win = manual.find(a => a.type === 'ron' || a.type === 'tsumo');
  if (live && win) {
    if (!game.sounds?.available) sound.effect('offer');
    else if (!brief(0) && !matchMedia('(prefers-reduced-motion: reduce)').matches) sound.effect('available', 0);
  }
  $('#announce').textContent = win ? win.label + 'できます'
    : manual.some(a => a.type === 'nuki') ? '北抜きができます。手牌から打牌もできます'
    : manual.some(a => a.type === 'discard') ? 'あなたの手番です'
    : [...new Set(manual.map(a => a.label))].join('、');
}

function scoreCue(kind, s) {
  if (kind === 'transfer') {
    sound.effect(s.result.deltas.some(Boolean) ? 'transfer' : 'even');
    return;
  }
  if (game.sounds?.transfer) sound.effect('transfer');
  const own = [s.result, ...(s.result.previousWins || [])].find(win => win.winner === 0);
  const limit = s.players[0].wind === '東' ? 12000 : 8000;
  sound.cue(!own ? 'lose' : (s.rules.sanma ? limitName(own, s.rules) : own.points >= limit) ? 'limit' : 'win');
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
    await settlePhysicalDiscard(signal, seq);
    return;
  }
  await waitForTable(signal);
  if (signal.aborted) return;
  const first = !state;
  const continued = first && restoring;
  if (first) hideTableLoading();
  const resume = restoring && (!next.awaitingPresentation || (type === 'deal' && !!game.transitions?.opening));
  restoring = false;
  const previousTable = state;
  const previous = previousTable?.event;
  const concise = brief(next.result?.winner ?? next.event.player) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(autoTimer);

  let startTenpaiAuto = false;
  if (previous?.type === 'riichi') {
    const id = previous.player;
    if (next.riichiSticks === state.riichiSticks + 1 &&
        next.players[id].score === state.players[id].score - 1000) {
      startTenpaiAuto = id === 0 && assists?.tenpaiAuto && prefs.tenpaiAutoRiichi && !autoplay;
      // Only show the confirmed debit. Do not leak the next draw, river or
      // meld into the pause for the stick, even if a call takes the tile.
      state = { ...state, riichiSticks: next.riichiSticks, presenting: '立直成立',
        players: state.players.map(p => p.id !== id ? p : { ...p, score: next.players[id].score, riichi: true }) };
      syncScene();
      renderTable();
      presentTableExtensions(state, signal, true);
      sound.effect('stick', id);
      await confirmStick(tableSeat(state.players, id), brief(id) || matchMedia('(prefers-reduced-motion: reduce)').matches);
      await waitForTable(signal);
      if (signal.aborted) return;
    }
  }
  // Keep the source tile in the river until the call is heard and shown.
  const delay = callDelay(previous, next.event, speedMs[prefs.speed], concise, lastDiscard?.landedAt, performance.now());
  if (delay) {
    await new Promise(resolve => setTimeout(resolve, delay));
    await waitForTable(signal);
    if (signal.aborted) return;
  }
  rules = next.rules || rules;
  if (startTenpaiAuto) autoTsumogiri = false;
  tenpaiAuto.update(next, startTenpaiAuto);
  if (next.phase !== 'playing') autoplay = false;
  if (next.phase !== 'playing' || next.actions.length || (!next.waitPreview && !next.players[0].riichi))
    inspectingWaits = false;
  selected = null;
  riichi = false;
  callPicker = null;
  announcedSeats = 0;
  drawSettled = false;
  drawSpeaker = null;
  winnerOpen = false;
  const win = type === 'ron' || type === 'tsumo';
  const note = type === 'deal' ? openingNote(next, state) : '';
  const wait = next.awaitingPresentation || (!resume && win);
  const presenting = declarations[type] || (type === 'deal' ? '配牌' : next.turn === 0 ? '自分の手番' : '他家の手番');
  const announced = type === 'riichi' && !concise && !continued && !first &&
    game.table?.announcements?.riichi?.order === 'beforeDiscard';
  if (announced) {
    clearDialogue();
    sound.stopLine();
    sound.declare(type, player);
    sound.effect(type, player);
    await announceBeforeDiscard(next);
    await waitForTable(signal);
    if (signal.aborted) return;
  }
  let origin = resume ? null : discardOrigin(next, order.discarded);
  const reaching = origin && reachForDiscard(next, origin, speedMs[prefs.speed], concise, signal);
  let hand;
  if (reaching) {
    hand = await reaching;
    await waitForTable(signal);
    if (signal.aborted) return;
    // A menu or resize during the reach may have rebuilt the original row.
    if (!hand || hand.stopped || !origin.piece.isConnected) {
      hand?.stop();
      hand = undefined;
      origin = discardOrigin(next, order.discarded);
    }
  }
  // A deferred kan indicator can intervene between the confirmed button
  // and the discard. It republishes the same hand and consumes no slot.
  if (type !== 'dora') {
    if (assists?.manualSort) {
      if (continued && !practice) order.restore(store.read(sortKey()), next.hand);
      order.update(next);
    } else order.discarded = null;
  }
  state = wait ? { ...next, actions: [], presenting } : next;
  syncScene();
  if (!resume && win) sound.prepareYaku(yakuCues(next.result.yaku));
  reportEvent(next, resume, note, previous, announced);
  renderTable();
  const onWinSource = presentTableExtensions(next, signal, resume, concise);
  const entrance = continued ? arrive('resume', concise)
    : type === 'deal' ? arrive(first ? 'start' : 'next', concise) : undefined;
  if (continued && entrance) {
    await entrance;
    if (signal.aborted) return;
  }
  if (!resume) {
    if (declarations[type] || type === 'deal' || next.phase !== 'playing') {
      clearDialogue();
      sound.stopLine();
    }
    if (type === 'deal') {
      const shown = game.transitions?.opening && !concise && !continued
        ? await openHand(intro, next, note, first, signal, entrance)
        : await playOpening(intro, concise);
      if (shown && game.table?.effects?.dora && !concise && !continued && !signal.aborted && !document.hidden)
        await revealDora(next);
    } else if (win) {
      // Let the physical renderer project the new rack before measuring
      // the drawn tile or the fourth tile of a robbed kan.
      if (game.table?.rendering?.mode === 'physical') await Promise.resolve();
      if (signal.aborted) return;
      await showWinSource(next, previous, concise, onWinSource);
      const hands = actionHand(signal,next,next.result.winner,'win',concise || continued);
      if (hands) {
        await hands.turn(() => turnRow(next, next.result.winner, () => {
          winnerOpen = true;
          renderTable();
        }));
      }
    } else if (next.phase === 'playing') {
      const offer = game.table?.rendering?.motion?.callPause && !autoplay &&
        choices(next).manual.some(action => action.type === 'pass');
      await playTableEvent(next, origin, speedMs[prefs.speed], concise, kind => {
        lastDiscard.landedAt = performance.now();
        sound.effect(kind, player);
      }, signal, { announced, offer, hand, continued });
    }
    await waitForTable(signal);
    if (signal.aborted) return;
    // Give the declaration and the discard impact the stage first.
    // A reply can be made while the speaker's bubble is still visible.
    if (next.phase === 'playing') {
      const response = showDialogue(next, prefs, previousTable ?? null);
      if (response?.clip) void sound.speakLine(response.clip, response.speaker);
    }
  }
  if (next.awaitingPresentation) owner.presented(seq);
  if (wait) {
    state = next;
    if (next.actions.length || state.turn === 0 || declarations[type]) renderRack();
    else if (assists?.tenpaiAuto) syncHandControls($('#game-rail'), handStatus(), notation);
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
  releaseTitle();
  resetDialogue();
  tableSession?.abort();
  const request = tableSession = new AbortController();
  // The live region lives outside the table and survives screen changes.
  request.signal.addEventListener('abort', () => { $('#announce').textContent = ''; }, {once:true});
  setScreen('table');
  void document.fonts.load("32px 'Tsukikage Ink'", '立直').catch(() => {});
  const session = modeTable;
  const exercise = practice;
  recording = !!library && !session && (!resume || !!exercise || Array.isArray(resume.replayHands));
  const challenge = activeChallenge();
  if (session?.active.scenario || challenge)
    specialShortcut($('#game-rail'), !!session.active.scenario, request.signal);
  modeLoadFailed = false;
  rules = resume?.rules || rules;
  updateRail(prefs, rules.sanma);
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
  order.reset();
  tenpaiAuto.reset();
  autoplay = autoTsumogiri = false;
  if (assists?.manualSort && !resume) store.write(sortKey(), null);
  sound.clear();
  // Base checkpoints from before character selection have no roster IDs.
  // Use the same default avatar for every missing speaker, without altering the save.
  sound.setLineup(!cast?.length && gameId === 'base' ? Array(rules.sanma ? 3 : 4).fill('00') : cast);
  state = null;
  lastDiscard = null;
  riverSeat = 0;
  selected = null;
  callPicker = null;
  riichi = false;
  restoring = !!resume;
  // Keep a prior game recoverable until the replacement worker has dealt a hand.
  let awaitingNewDeal = !resume;
  intro.hidden = true;
  intro.replaceChildren();
  $('.table-type').textContent = (rules.sanma ? '三麻 ' : '') + lengths[rules.length];
  $('#felt').replaceChildren();
  const display = challengeNotice(challenge, game.players, rules.sanma, session?.active.display);
  const stageReady = prepareTableStage(request.signal, tableIdentity(game.id,cast,rules.sanma,session),
    display, closeDialog, tableCommands());
  const retry = () => start(session?.active.checkpoint || resume);
  $('#table-loading [data-cmd=title]').textContent = exercise ? '牌譜に戻る' : session ? modeLabel + 'に戻る' : 'タイトルに戻る';
  showTableLoading(!!resume, retry, () => {
    if (prefs.music) changePref('music');
    retry();
  });
  $('#rack').innerHTML = '';
  match = createMatch(
    { gameId, rules, recordReplay:recording, opponentTedashi: game.table?.opponentTedashi, names: rules.sanma ? [names[0], names[1], names[3]] : names, playerName: prefs.playerName, lineup: cast, speedMs: speedMs[prefs.speed], presentation: true, resume,
      ...(session && {firstDealer:session.active.firstDealer, requireResume:true,
        modeId:session.id, cpu:session.active.cpu, scenario:session.active.scenario}) },
    tableReceiver(request.signal, session),
    (save) => {
      if (exercise) return;
      if (session) {
        if (save) modes.persist(() => session.checkpoint(save,journal));
        return;
      }
      if (awaitingNewDeal && save) {
        awaitingNewDeal = false;
        journal = [];
        store.write('log', null);
        if (supportsSanma) store.write('players', rules.sanma ? 3 : 4);
        if (rules.sanma) {
          store.write('sanmaLength', sanmaLength);
          if (sanmaCPU.strengthSelection) store.write('sanmaLevel', sanmaLevel);
        }
        else store.write('rules', { ...draftRules, rounds: draftRounds });
      }
      store.write('checkpoint', save);
    },
    () => {
      modeLoadFailed = true;
      if (state) showDialog('error');
      else tableLoadFailed();
    },
    () => engineReady(!!resume),
    (record, meta) => {
      if (!recording || session || request.signal.aborted) return;
      if (exercise) {
        record.scenario = exercise.scenario;
        if (exercise.estimated) record.estimated = true;
        if (resume.round.knownWall) record.hands[0].round.knownWall = [...resume.round.knownWall];
        // A branch has its own identity, even when retried from the same deal.
        delete meta.id;
      }
      void library.save(record, {...meta,auto:true});
    },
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
    if (!request.signal.aborted) {
      modeLoadFailed = true;
      tableLoadFailed('対局BGMを読み込めませんでした。');
    }
    return;
  }
  if (request.signal.aborted) return;
  await Promise.all([themeReady, stageReady]);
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
  updateRail(prefs, rules.sanma);
  if (dialogName === 'settings' || dialogName === 'table-menu') {
    showDialog(dialogName);
    $('#dialog').querySelector(`[data-pref="${key}"]`)?.focus();
  }
  if (key === 'showCalledDiscards' || key === 'shadeDiscards') renderTable();
  else renderRack();
  autoAction();
}

// Both the built-in buttons and a work's toolbar reach the same host.
// A work can request a command, never a private worker action or a tile.
function tableReady() {
  return !leaving && !document.hidden && !!match && state?.phase === 'playing' &&
    document.body.dataset.screen === 'table' && !tableSession?.signal.aborted;
}

function handCommand(cmd, fromMenu = false) {
  if (!tableReady() || ($('#dialog').open && !fromMenu)) return false;
  if (cmd === 'suspend') {
    clearTimeout(autoTimer);
    tenpaiAuto.reset();
    autoplay = autoTsumogiri = false;
    depart('back', prefs.concise, () => leaveTable());
    return true;
  }
  if (cmd === 'manualSort' && assists?.manualSort && (order.arranging || sortable())) {
    if (order.arranging) order.finish();
    else {
      tenpaiAuto.reset();
      autoplay = autoTsumogiri = false;
      order.arranging = true;
    }
  } else if (cmd === 'resetOrder' && order.arranging) order.reset();
  else if (cmd === 'autoTsumogiri' && assists?.autoTsumogiri && (autoTsumogiri || canAutomate())) {
    tenpaiAuto.reset();
    autoplay = false;
    autoTsumogiri = !autoTsumogiri;
  } else if (cmd === 'autoplay' && assists?.autoplay && (autoplay || canAutomate())) {
    tenpaiAuto.reset();
    autoTsumogiri = false;
    autoplay = !autoplay;
  } else if (cmd === 'tenpaiAuto' && (tenpaiAuto.active || canTenpaiAuto())) {
    autoplay = autoTsumogiri = false;
    if (tenpaiAuto.active) tenpaiAuto.reset();
    else tenpaiAuto.update(state, true);
  } else return false;
  if (fromMenu) closeDialog();
  selected = null;
  inspectingWaits = false;
  renderRack();
  if (order.arranging) $('#rack [data-arrange]')?.focus({ preventScroll: true });
  else if (cmd === 'manualSort' || cmd === 'resetOrder') $('#rack [data-hand]')?.focus({ preventScroll: true });
  autoAction();
  return true;
}

function tableCommands() {
  const ready = () => tableReady() && !$('#dialog').open;
  const actions = {
    status: () => ready() && Object.freeze(handStatus()),
  };
  for (const cmd of ['suspend', 'manualSort', 'autoTsumogiri', 'autoplay', 'tenpaiAuto'])
    actions[cmd] = () => handCommand(cmd);
  for (const key of ['autoWin', 'noCalls']) actions[key] = () => {
    if (!ready()) return false;
    changePref(key);
    return true;
  };
  for (const name of ['rivers', 'dora', 'rules', 'yaku', 'settings', 'journal', 'table-menu']) {
    actions[name === 'table-menu' ? 'menu' : name] = seat => {
      if (!ready()) return false;
      if (name === 'rivers') {
        const id = seat ?? lastDiscard?.player ?? state.turn ?? 0;
        if (!Number.isInteger(id) || !state.players[id]) return false;
        riverSeat = id;
      }
      showDialog(name);
      return true;
    };
  }
  return actions;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearEffects();
  autoAction();
});
// The target may have been detached or moved by its own handler. Dispatch
// only along the path captured before the mode or tool changed the DOM.
function authorEvent(event) {
  return event.composedPath().some(el => el.matches?.('.bm-room, .bm-review-bar, .bm-wall, .mode-shell, [data-target="table.tools"]'));
}
document.addEventListener('pointerup', () => sound.unlock(), { passive: true });
document.addEventListener('keydown', (e) => {
  sound.unlock();
  if (authorEvent(e)) {
    if (e.key === 'Escape' && !e.defaultPrevented && e.target.isConnected &&
        e.target.closest('.mode-shell') && !$('#dialog').open) modes.back();
    return;
  }
  if ($('#table').hasAttribute('data-review')) return;
  if (!$('#dialog').open && !e.altKey && !e.ctrlKey && !e.metaKey) {
    const screen = document.body.dataset.screen;
    if (screen === 'mode') {
      if (e.key === 'Escape' && !e.defaultPrevented) modes.back();
      return;
    }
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
      const items = [...document.querySelectorAll('#foyer button:enabled')].filter(b => b.getClientRects().length && !b.closest('[inert]'));
      if (!items.length) return;
      const index = items.indexOf(document.activeElement);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      e.preventDefault();
      items[index < 0 ? 0 : (index + step + items.length) % items.length].focus();
      return;
    }
    if (screen === 'select' && e.key === 'Enter' && e.target.matches('input[name="length"]')) {
      e.preventDefault();
      $('#foyer [data-cmd="seating"], #foyer [data-cmd="sit"]').click();
      return;
    }
  }
  if (e.key === 'Escape' && !$('#dialog').open && document.body.dataset.screen === 'select') {
    e.preventDefault();
    const back = $('#foyer [data-cmd=conditions]');
    if (back) back.click();
    else depart('back', prefs.concise, () => leaveTable());
    return;
  }
  if (e.key === 'Escape' && !$('#dialog').open && order.arranging) {
    e.preventDefault();
    handCommand('manualSort');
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
function clearWaitExtension() {
  stopWaitPreview?.();
  stopWaitPreview = undefined;
}

function previewDiscard(button) {
  const output = $('#wait-preview');
  if (!output) return;
  // Hover and keyboard focus can preview another discard temporarily. A pending
  // confirmation survives focus moving to the felt, menus or rotation controls.
  const target = button?.dataset.preview ? button : selected !== null ? $('#rack .hand-tile.selected') : null;
  const code = target?.dataset.preview;
  // Identical tiles share wait text but can have different screen positions.
  output.dataset.waitTarget = target?.dataset.hand ?? '';
  // Avoid re-announcing the same live region on focus changes within this rack.
  if (code && output.dataset.discard === code) return;
  output.dataset.discard = code ?? '';
  clearWaitExtension();
  output.removeAttribute('aria-label');
  const policy = waitPolicy(game.table?.waitPanel, prefs, riichi || state?.players[0].riichi);
  const hint = code ? policy.preview && state?.previews?.[code]
    : policy.current && inspectingWaits && state?.waitPreview;
  const toggle = $('#rack [data-cmd="waits"]');
  toggle?.setAttribute('aria-expanded', String(!code && !!hint));
  output.hidden = !hint;
  if (!hint) {
    output.replaceChildren();
    return;
  }
  const data = waitData(hint, {
    code, riichi, self: state.players[0], showScores: policy.scores, showRemaining: policy.remaining,
  });
  output.innerHTML = renderWaitData(data, bonusTiles(state));
  stopWaitPreview = replaceWaitPreview(output, data, tableSession?.signal);
}
for (const type of ['pointerover', 'focusin', 'pointerout', 'focusout']) {
  document.addEventListener(type, event => {
    if (authorEvent(event)) return;
    const entering = type === 'pointerover' || type === 'focusin';
    const button = event.target.closest?.('[data-hand], [data-call-tile]');
    if (!button || (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) return;
    if ('hand' in button.dataset) return previewDiscard(entering ? button : null);
    if (event.pointerType === 'touch' || (type === 'focusin' && !button.matches(':focus-visible'))) return;
    for (const tile of $('#rack').querySelectorAll('.call-preview')) tile.classList.remove('call-preview');
    if (entering && button.dataset.callPartner !== undefined) {
      button.classList.add('call-preview');
      $('#rack [data-call-tile="' + button.dataset.callPartner + '"]')?.classList.add('call-preview');
    }
  });
}
// With single-tap discards, holding a touch opens the preview without committing.
let holdTimer, heldButton;
document.addEventListener('pointerdown', event => {
  clearTimeout(holdTimer);
  heldButton = null;
  if (authorEvent(event)) return;
  const button = event.target.closest('[data-preview]');
  if (event.pointerType === 'touch' && button && discardInput() === 'immediate') {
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
  if (leaving || authorEvent(e)) return;
  if (inspectingWaits && !e.target.closest('[data-cmd="waits"]')) {
    inspectingWaits = false;
    previewDiscard();
  }
  const seatArea = e.target.closest('[data-inspect-seat], [data-river-owner]');
  if (seatArea) return inspectSeat(seatArea);
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if ('editPlayerName' in b.dataset) {
    editPlayerName(b, prefs.playerName, value => {
      prefs.playerName = value;
      store.write('prefs', prefs);
      const label = value || names[0];
      b.setAttribute('aria-label', 'プレイヤー名を変更　' + label);
      const current = b.querySelector('bdi');
      if (current) current.textContent = label;
      const list = $('#foyer [data-lineup]');
      if (list) {
        list.innerHTML = lineupHTML(seats, value);
        if (dialogName === 'picker') dialogOpener = list.querySelector('[data-pick="0"]');
      }
    }, dialogName === 'picker' && picking === 0 ? candidate : seats[0]);
    return;
  }
  if (b.dataset.theme) {
    prefs.theme = b.dataset.theme;
    prefs.back = '';
    themeReady = applyPreset();
    store.write('prefs', prefs);
    const musicSelect = $('[data-music-track]');
    if (musicSelect) musicSelect.value = prefs.musicTrack;
    for (const button of document.querySelectorAll('[data-theme]'))
      button.setAttribute('aria-pressed', String(button.dataset.theme === prefs.theme));
    if ($('[data-back]')) $('[data-back]').value = '';
    return;
  }
  if ('guestBook' in b.dataset) {
    picking = null;
    candidate = seats[0] || validSeats(null,seats.length)[0];
    showDialog('picker', undefined, b);
    return;
  }
  if ('rosterId' in b.dataset) {
    const id = b.dataset.rosterId;
    const existing = seats.indexOf(id, 1);
    const empty = seats.indexOf(null, 1);
    const seat = existing > 0 ? existing : empty > 0 ? empty : 1;
    if (!canPick(id, seat, seats)) return;
    picking = seat;
    candidate = id;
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
    const next = b.dataset.candidate || null;
    if (picking === null ? availability(next)?.visibility !== 'visible' : !canPick(next,picking,seats)) return;
    candidate = next;
    const body = $('.dialog-body');
    const scroll = body.scrollTop;
    const rosterScroll = body.querySelector('.setup-grid')?.scrollTop;
    body.innerHTML = pickerHTML(picking, seats, candidate);
    body.scrollTop = scroll;
    if (rosterScroll) body.querySelector('.setup-grid').scrollTop = rosterScroll;
    body.querySelector('[data-candidate][aria-pressed=true]').focus({ preventScroll: true });
    return;
  }
  if ('confirmPick' in b.dataset || 'shuffle' in b.dataset || 'randomize' in b.dataset) {
    if ('randomize' in b.dataset) {
      seats = seats.map((id, i) => i ? null : id);
    } else if ('shuffle' in b.dataset) {
      seats = [seats[0], ...drawSeats(seats.map((id, i) => i ? null : id)).slice(1)];
    } else {
      const next = pickSeat(candidate,picking,seats);
      if (!next) return;
      seats = next;
      closeDialog();
    }
    store.write(seatStorage(seats.length), seats);
    $('[data-lineup]').innerHTML = lineupHTML(seats, prefs.playerName);
    if ('confirmPick' in b.dataset) $(`[data-pick="${picking}"]`).focus();
    sound.menu('select');
    return;
  }
  if (b === heldButton) {
    heldButton = null;
    previewDiscard(b);
    return;
  }
  if ((autoplay || tenpaiAuto.active && !tenpaiAuto.paused) &&
      (b.dataset.action || 'callPicker' in b.dataset || b.dataset.cmd === 'riichi')) {
    clearTimeout(autoTimer);
    autoplay = false;
    tenpaiAuto.reset();
  }
  if ('arrange' in b.dataset) {
    if (!order.arranging || !sortable() || !$('#rack').contains(b)) return;
    const index = Number(b.dataset.arrange);
    order.choose(state.hand, index);
    renderRack();
    $('#rack').querySelector(`[data-arrange="${index}"]`)?.focus({ preventScroll: true });
    return;
  }
  if ('callPicker' in b.dataset) {
    const previous = callPicker?.type;
    callPicker = b.dataset.callPicker ? { type: b.dataset.callPicker, first: null } : null;
    renderRack();
    const focus = callPicker ? '.call-btn.variant' : `[data-call-picker="${previous}"]`;
    ($('#rack').querySelector(focus) ?? $('#rack [data-call-tile]'))?.focus({ preventScroll: true });
    return;
  }
  let actionId = b.dataset.action;
  if ('callTile' in b.dataset) {
    if (!callPicker || !state || state.phase !== 'playing' || state.presenting || document.hidden ||
        order.arranging || !$('#rack').contains(b)) return;
    const { type, first } = callPicker;
    const index = Number(b.dataset.callTile);
    const options = handCallOptions(order.view(state).hand, choices(state).manual, type, game.table?.callSelection, first);
    const slot = options?.slots.get(index);
    if (!slot) return;
    if (!slot.action) {
      callPicker.first = index === first ? null : index;
      renderRack();
      $('#rack [data-call-tile="' + index + '"]')?.focus({ preventScroll: true });
      return;
    }
    actionId = slot.action.id;
  }
  if (actionId) {
    if (document.hidden || state?.presenting || order.arranging) return;
    let discarded = null;
    if ('hand' in b.dataset || 'confirmDiscard' in b.dataset) {
      const mode = discardInput();
      const confirm = 'confirmDiscard' in b.dataset;
      const index = confirm ? selected : +b.dataset.hand;
      if (!state || !$('#rack').contains(b) || index == null || (confirm && mode !== 'button')) return;
      const legal = handAction(order.view(state), choices(state).manual, riichi, index);
      if (legal?.id !== actionId) return;
      if (!legal.drawn) discarded = index;
      if (!confirm && (mode === 'button' || (mode === 'repeat' && selected !== index))) {
        selected = index;
        callPicker = null;
        renderRack();
        $('#rack').querySelector(`[data-hand="${selected}"]`)?.focus({ preventScroll: true });
        return;
      }
    }
    const owner = match;
    const act = () => {
      if (match !== owner || !owner?.act(actionId)) return;
      order.discarded = discarded;
      selected = null;
      riichi = false;
      if (dialogName === 'result') {
        // The worker has consumed Next. Reopening the previous result now
        // would block delivery of the next hand or standings behind it.
        state = { ...state, actions: [], presenting: '次へ進んでいます' };
        renderRack();
      }
      if (dialogName === 'result' || dialogName === 'scenario') closeDialog();
    };
    if (dialogName === 'result') depart('advance', prefs.concise, act);
    else act();
    return;
  }
  if (b.dataset.display) {
    setDisplay(b.dataset.display);
    return;
  }
  if (b.dataset.cmd) {
    const cmd = b.dataset.cmd;
    if (['suspend','manualSort','resetOrder','autoTsumogiri','autoplay','tenpaiAuto'].includes(cmd))
      return handCommand(cmd, dialogName === 'table-menu' && $('#dialog').contains(b));
    if (cmd === 'replay') return void openLibrary(b.dataset.record ||
      (dialogName==='final' ? (state || completedMatch())?.record?.id : undefined));
    if (cmd === 'practice-wall' && practice?.inspect && dialogName === 'table-menu' &&
        $('#dialog').open && state?.phase === 'playing' && state.actions.length) {
      // Leave the table menu open underneath so play stays paused.
      return practice.inspect(state, tableSession.signal);
    }
    if (cmd === 'snapshot' && library && recording && !practice) {
      b.disabled = true;
      void match.snapshot().then(async record => {
        if (!record) { b.textContent = '保存できません'; return; }
        const { frames } = await import('./replay/records.js');
        const hand = record.hands.length - 1;
        record.focus = {hand, event:frames(record,hand).length - 1, seat:0};
        record.lineup = state.players.map(p=>p.characterId);
        const ok = await library.save(record);
        b.textContent = ok ? '牌譜に保存済み' : '一時保存のみ';
      }).catch(() => { b.textContent = '保存できません'; });
      return;
    }
    if (cmd === 'match-info') return showDialog('table-menu', undefined, b);
    if (cmd === 'mode') {
      if (!modes || modeTable || state && state.phase !== 'finished') return;
      const {modeId:id,entry,characterId,routeEntry} = b.dataset;
      if (characterId && !availability(characterId)?.opponent) return;
      const screen = dialogName === 'final' ? 'final' : characterId ? 'book' : 'title';
      const source = {screen,id,entry,characterId,routeEntry};
      if (state) void leaveTable('mode').then(()=>modes.open(source));
      else {
        closeDialog();
        modes.open(source);
      }
    } else if (cmd === 'close' || cmd === 'table') {
      closeDialog();
      if (cmd === 'table') $('#table').focus();
    } else if (cmd === 'choose') {
      if (document.body.dataset.screen === 'table') depart('reselect', prefs.concise, () => leaveTable('select'));
      else depart('setup', prefs.concise, () => chooseTable());
    } else if ((cmd === 'seating' || cmd === 'conditions') && b.closest('#foyer .seat-scene')) {
      const forward = cmd === 'seating';
      const route = forward ? 'setup' : 'back';
      depart(route, prefs.concise, () => {
        renderSetup(forward ? 'seats' : 'conditions',forward ? '[data-pick]' : '[data-cmd=seating]');
        arrive(route, prefs.concise);
      });
    } else if (cmd === 'title') depart('back', prefs.concise, () => leaveTable());
    else if (cmd === 'resume') {
      const checkpoint = savedTable();
      if (checkpoint) depart('resume', prefs.concise, () => start(checkpoint));
      else showTitle();
    } else if (cmd === 'sit' || cmd === 'quick') {
      if (savedTable()) showDialog('replace', undefined, b);
      else depart('start', prefs.concise, () => sitDown(b.dataset.format));
    } else if (cmd === 'replace') {
      const format = dialogOpener?.dataset.format;
      depart('start', prefs.concise, () => sitDown(format));
    } else if (cmd === 'stats') showDialog('stats', undefined, b);
    else if (cmd === 'last-result') showDialog('final', undefined, b);
    else if (cmd === 'mute') changePref('muted');
    else if (cmd === 'expand') setDisplay('expand');
    else if (cmd === 'orient') toggleOrientation();
    else if (cmd === 'labels') {
      const pressed = b.getAttribute('aria-pressed') !== 'true';
      for (const target of document.querySelectorAll('[data-cmd=labels]')) target.setAttribute('aria-pressed', String(pressed));
    }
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
  if (b.dataset.guideFormat) {
    guideSanma = b.dataset.guideFormat === 'sanma';
    showDialog(dialogName, dialogName === 'yaku' ? group : undefined);
    $('#dialog [data-guide-format][aria-pressed=true]')?.focus({ preventScroll:true });
    return;
  }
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
    announcedSeats = state.players.length;
    drawSettled = true;
    drawSpeaker = null;
    renderTable();
  }
  sound.stopLine();
  stopStatsExtension();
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
  const source = dialogOpener?.matches('.dora-inspect') ? $('.dora-inspect')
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
  if (authorEvent(e) || !e.target.matches('#dialog #rule-editor')) return;
  e.preventDefault();
  const { tenpaiRenchan, extension, points, uma, target, ...shared } = readRules(e.target);
  Object.assign(draftRules, shared);
  draftRounds[draftRules.length] = { tenpaiRenchan, extension, points, uma, target };
  $('#rule-summary').textContent = ruleSummary(selectedRules());
  closeDialog();
  sound.menu('select');
});
document.addEventListener('change', (e) => {
  if (authorEvent(e)) return;
  if (supportsSanma && supportsYonma && e.target.matches('#foyer input[name="players"]')) {
    seats = roomSeats(e.target.value === '3' ? 3 : 4);
    renderSetup(e.target.closest('[data-step]')?.dataset.step, 'input[name="players"]:checked');
    return;
  }
  if (e.target.matches('#foyer select[name="level"]')) {
    if (seats.length === 3) sanmaLevel = e.target.value;
    else draftRules.level = e.target.value;
    sound.menu('select');
    return;
  }
  if (e.target.matches('#rule-editor select')) {
    syncScoring(e.target.form, e.target.name === 'preset');
    return;
  }
  if (e.target.matches('#dialog select[data-discard-mode]') && Object.hasOwn(discardModes, e.target.value)) {
    prefs.discard = e.target.value;
    delete prefs.confirm;
    store.write('prefs', prefs);
    selected = null;
    renderRack();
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
    else { prefs.customMusic = true; prefs.musicTrack = e.target.value; }
    sound.configure(prefs);
    store.write('prefs', prefs);
    return;
  }
  if (!e.target.matches('#foyer input[name="length"]')) return;
  if (seats.length === 3) sanmaLength = e.target.value;
  else draftRules.length = e.target.value;
  $('#rule-summary').textContent = ruleSummary(selectedRules());
  sound.menu('select');
});
document.addEventListener('input', (e) => {
  if (authorEvent(e)) return;
  if (!e.target.matches('[data-volume], [data-music-volume]')) return;
  const key = e.target.hasAttribute('data-music-volume') ? 'musicVolume' : 'volume';
  prefs[key] = +e.target.value / 100;
  sound.configure(prefs);
  e.target.nextElementSibling.textContent = e.target.value + '%';
  store.write('prefs', prefs);
});
installMusicSettings($('#dialog'));
installBook?.($('#dialog'), sound);
installProfileChart($('#dialog'));
header();
installInspection($('#table'));
installDisplay();
// Normally draw the first frame with the final labels. Slow artwork
// must never prevent a player from launching the game.
if (uiReady) {
  let timeout;
  await Promise.race([uiReady, new Promise(resolve => { timeout = setTimeout(resolve, 900); })]);
  clearTimeout(timeout);
}
if (game.modes?.length) {
  const { createModeHost } = await import('./games/mode-host.js');
  modes = createModeHost(game,{
    screen(label) {
      closeDialog();
      releaseTitle();
      setScreen('mode');
      const root = $('#foyer');
      root.setAttribute('aria-label',label);
      return root;
    },
    table:openModeTable, restore:restoreOrigin,
    stats:id=>showDialog('stats',id),
    preferences() {
      const {muted,volume,music,musicVolume,effects,concise} = prefs;
      // A mode can supply its own soundtrack even without a table playlist.
      return {muted,volume,music:!defaultTrack || music,musicVolume,effects,concise};
    },
  });
}
if (!modes?.boot()) showTitle(false);
