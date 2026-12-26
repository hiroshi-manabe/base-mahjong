import { tracks, defaultTrack } from './games/music.js';
import { tableSeat } from './games/seating.js';
import { yakuClip } from './yaku-voice.js';
import doraDiscardURL from './audio/dora-discard.wav?inline';
import tableTilesURL from './audio/table-tiles.wav?inline';
import { createTableMusic, playMusicSample } from './music.js';

import { game } from './games/catalog.js';
import { strikeFor } from './games/strike-options.js';
import { voiceFile } from './games/voice.js';

const castVoices = game.speech?.voices;
const hasSpeech = Boolean(castVoices || game.speech?.seats);
let voices = [];
let lineRequest = 0;

// Each player's recording starts with six one-second slots in this order.
const calls = ['chi', 'pon', 'kan', 'riichi', 'ron', 'tsumo'];
const seatPans = [0, 0.38, 0, -0.38];

const impacts = {
  discard: { gain: 0.88 },
  // Undo the comparison player's shared 0.609 scale to match normal discards.
  doraDiscard: { gain: 1.64 },
  draw:    { gain: 0.16 },
  stick:   { modes: [850, 2370, 3860], decay: 0.030, gain: 0.33, noise: 0.16 },
  meld:    { modes: [625, 1610, 3690], decay: 0.020, gain: 0.37, noise: 0.27 },
};

// Frequency, onset and ringing time. The entry phrase uses D, G and A.
const menuPhrases = {
  select: [[440, 0, 0.26]],
  back: [[293.66, 0, 0.22]],
  enter: [[293.66, 0, 0.47], [392, 0.17, 0.42], [440, 0.37, 0.66]],
};

function makeMenuPhrase(notes) {
  const rate = context.sampleRate;
  const length = Math.max(...notes.map(([, start, duration]) => start + duration));
  const buffer = context.createBuffer(1, Math.ceil(rate * length), rate);
  const samples = buffer.getChannelData(0);
  for (const [frequency, start, duration] of notes) {
    const offset = Math.round(start * rate);
    const count = Math.min(Math.round(duration * rate), samples.length - offset);
    for (let i = 0; i < count; i++) {
      const t = i / rate;
      // The picked string starts slightly sharp. Upper partials fade faster than its body.
      const phase = 2 * Math.PI * frequency * (t + 0.00025 * (1 - Math.exp(-t / 0.018)));
      const body = 0.48 * Math.sin(phase) + 0.12 * Math.sin(phase * 2.002);
      const bright = 0.24 * Math.sin(phase * 3.006) + 0.11 * Math.sin(phase * 5.018);
      const attack = Math.min(1, t / 0.002);
      const release = Math.min(1, (count - 1 - i) / (rate * 0.012));
      samples[offset + i] += attack * release * Math.exp(-4.8 * t / duration)
        * (body + bright * Math.exp(-t / 0.043));
    }
  }
  return buffer;
}

function makeImpact(context, profile) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.18), rate);
  const data = buffer.getChannelData(0);
  const tuning = 0.94 + Math.random() * 0.12;
  const modes = profile.modes.map(frequency => 2 * Math.PI * frequency * tuning);
  let previousNoise = 0;

  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const noise = Math.random() - 0.5;
    const tap = (noise - previousNoise) * Math.exp(-t / 0.003) * profile.noise;
    previousNoise = noise;
    const body = 0.48 * Math.sin(t * modes[0]) * Math.exp(-t / profile.decay);
    const edge = 0.31 * Math.sin(t * modes[1]) * Math.exp(-t / (profile.decay * 0.62));
    const ring = 0.23 * Math.sin(t * modes[2]) * Math.exp(-t / (profile.decay * 0.34));
    data[i] = (tap + body + edge + ring) * Math.min(1, t / 0.0007);
  }
  return buffer;
}

function makeRiichiAccent() {
  // A brush sweeps across the opening beat. Two plucks answer the spoken declaration.
  const buffer = makeMenuPhrase([[392, 0.43, 0.40], [587.33, 0.67, 0.66]]);
  const rate = buffer.sampleRate;
  const samples = buffer.getChannelData(0);
  let low = 0;
  let high = 0;
  for (let i = 0; i < rate * 0.39; i++) {
    const phase = i / (rate * 0.39);
    const noise = Math.random() * 2 - 1;
    low += (noise - low) * 0.02;
    high += (noise - high) * (0.07 + phase * 0.13);
    samples[i] += (high - low) * Math.sin(Math.PI * phase) ** 2 * phase * 0.7;
  }
  // Mix two quiet early reflections into the same buffer, including its release.
  const near = Math.round(rate * 0.039);
  const far = Math.round(rate * 0.071);
  for (let i = samples.length - 1; i >= far; i--) {
    samples[i] += samples[i - near] * 0.12 + samples[i - far] * 0.07;
  }
  return buffer;
}

const options = { muted: false, volume: 0.68, voice: hasSpeech, dialogue: true, dialogueVoice: true, effects: true, music: true, sceneMusic: true, musicTrack: defaultTrack, musicVolume: 0.36 };
const recordings = new Map();
const scoreDownloads = new WeakMap();
const impactBuffers = new Map();
const menuBuffers = new Map();
const live = new Set();
const pendingWinCalls = new Set();
// Downloads are shared across the entire hand. A late voice may only join its own cue.
const transferLimitMs = 120000;
const declarationWaitMs = 3000;
let context;
let master;
let music;
let atTable = false;
let scene = 'title';
let paused = false;
let resuming;
let menuRequest = 0;
let lastSelect = -Infinity;
let lastDeclaration = -1;
let generation = 0;
let voiceGeneration = 0;
let cancelNarration;
let riichiAccent;
const impactSamples = new Map();
const customStrikes = new Map();
let lastDiscard = 0;

// Decode the bundled strikes even if the game supplies its own. A delayed or
// missing override must not silence an impact or play after its tile lands.
function loadImpact(url) {
  if (!impactSamples.has(url)) {
    impactSamples.set(url, fetch(url).then(response => {
      if (!response.ok) throw new Error('Sound unavailable');
      return response.arrayBuffer();
    })
      .then(bytes => context.decodeAudioData(bytes)).catch(() => {
        impactSamples.delete(url);
        return null;
      }));
  }
  return impactSamples.get(url);
}

function prepareStrikes() {
  loadImpact(tableTilesURL);
  loadImpact(doraDiscardURL);
  for (const [key, path] of Object.entries(game.sounds || {})) {
    const kind = key === 'dora' ? 'doraDiscard' : key;
    if (customStrikes.has(kind)) continue;
    customStrikes.set(kind, null);
    loadImpact(new URL('audio/' + path, document.baseURI).href).then(buffer => customStrikes.set(kind, buffer));
  }
}

function updateMusic() {
  if (!music) return;
  const active = !paused && scene !== 'silent' && !document.hidden && context.state === 'running' && options.music &&
    !options.muted && options.volume > 0 && options.musicVolume > 0;
  music.update(active, options.musicVolume, atTable, options.musicTrack, scene, options.sceneMusic, options.sceneTracks);
}

async function previewMusic(id, signal, started) {
  if (options.muted || !options.volume || !options.musicVolume) {
    return '試聴するにはミュートを解除し、全体音量とBGM音量を上げてください。';
  }
  await unlock();
  if (signal.aborted) return;
  if (context?.state !== 'running') return 'この環境では試聴できません。';
  await playMusicSample(context, master, id, options.musicVolume, signal, started);
}

function setScene(name, onTable, suspended) {
  scene = name;
  atTable = onTable;
  paused = suspended;
  if (paused) stopLine();
  updateMusic();
}

function cue(name) {
  if (!paused && !document.hidden) music?.cue(name);
}

function configure(next = {}) {
  if ('sceneTracks' in next) options.sceneTracks = next.sceneTracks;
  if (Object.hasOwn(tracks, next.musicTrack)) options.musicTrack = next.musicTrack;
  for (const key of ['muted', 'voice', 'dialogue', 'dialogueVoice', 'effects', 'music', 'sceneMusic']) {
    if (typeof next[key] === 'boolean') options[key] = next[key];
  }
  // Older preferences can enable speech even when this game has no voices.
  if (!hasSpeech) options.voice = false;
  for (const key of ['volume', 'musicVolume']) {
    if (Number.isFinite(next[key])) options[key] = Math.max(0, Math.min(1, next[key]));
  }
  if (master) {
    master.gain.setTargetAtTime(options.muted ? 0 : options.volume, context.currentTime, 0.008);
  }
  if (options.muted || !options.volume) clear();
  else if (!options.voice) {
    voiceGeneration++;
    lastDeclaration = -1;
    pendingWinCalls.clear();
    cancelNarration?.();
    stopSources('voice');
  }
  if (!options.voice || !options.dialogue || !options.dialogueVoice) stopLine();
  if (!options.effects) {
    menuRequest++;
    stopSources('effect');
    stopSources('menu');
  }
  updateMusic();
}

function loadRecording(name, priority = name.startsWith('yaku/') ? 'high' : 'low') {
  if (!recordings.has(name)) {
    const recording = { buffer: null, ready: null };
    const url = new URL(`audio/${name}.mp3`, document.baseURI);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), transferLimitMs);
    recording.ready = fetch(url, {
      signal: controller.signal, priority, cache: 'no-cache',
    }).then(response => {
      if (!response.ok) throw new Error(`Voice file unavailable (${response.status})`);
      return response.arrayBuffer();
    }).then(data => context.decodeAudioData(data)).then(buffer => {
      recording.buffer = buffer;
      return buffer;
    }).catch(() => {
      if (recordings.get(name) === recording) recordings.delete(name);
      return null;
    }).finally(() => clearTimeout(timeout));
    recordings.set(name, recording);
  }
  return recordings.get(name).ready;
}

function readyForCue(pending, limit, signal) {
  if (signal?.aborted) return Promise.resolve(null);
  return new Promise(resolve => {
    const timer = setTimeout(cancel, limit);
    function cancel() { finish(null); }
    function finish(value) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      resolve(value);
    }
    signal?.addEventListener('abort', cancel, { once: true });
    pending.then(finish, cancel);
  });
}

// A replay can retry a failed file. Within one reading, the opening and every
// award share even a failed response, so a missing sprite never stalls each cue anew.
function scoreRecording(name, signal, priority) {
  if (!signal) return loadRecording(name, priority);
  let downloads = scoreDownloads.get(signal);
  if (!downloads) {
    downloads = new Map();
    scoreDownloads.set(signal, downloads);
  }
  if (!downloads.has(name)) downloads.set(name, loadRecording(name, priority));
  return downloads.get(name);
}

function prepareYaku(yaku, signal) {
  if (!context || !options.voice || options.muted || !options.volume || document.hidden ||
      recordings.get('yaku-ja')?.buffer) return;
  for (const [i, item] of yaku.entries()) {
    const clip = yakuClip(item);
    if (clip) scoreRecording(`yaku/${clip[2]}`, signal, i < 2 ? 'high' : 'low');
  }
}

function loadYaku(clip, signal) {
  const offset = clip[0] / 1000;
  const cached = recordings.get('yaku-ja')?.buffer;
  if (cached) return Promise.resolve({ buffer: cached, offset });
  const phrase = scoreRecording(`yaku/${clip[2]}`, signal).then(buffer => buffer && { buffer, offset: 0 });
  const sprite = scoreRecording('yaku-ja', signal).then(buffer => buffer && { buffer, offset });
  // A missing small file can still use the sprite, and a failed sprite can use individual files.
  return Promise.race([phrase.then(result => result || sprite), sprite.then(result => result || phrase)]);
}

function waitForOpeningYaku(yaku, signal) {
  const clip = yakuClip(yaku);
  if (!clip || !context || context.state !== 'running' || signal.aborted || !options.voice ||
      options.muted || !options.volume || document.hidden) return Promise.resolve();
  return readyForCue(loadYaku(clip, signal), transferLimitMs, signal);
}

// Call directly from a user gesture. Later gestures also resume interrupted iOS sessions.
function unlock() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Audio) return;
  if (!context) {
    context = new Audio({ latencyHint: 'interactive' });
    master = context.createGain();
    master.gain.value = options.muted ? 0 : options.volume;
    master.connect(context.destination);
    if (defaultTrack) music = createTableMusic(context, master);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clear();
      updateMusic();
    });
    context.addEventListener('statechange', () => {
      if (context.state !== 'running') clear();
      updateMusic();
    });
  }
  if (context.state !== 'running' && !resuming) {
    resuming = context.resume().catch(() => {}).finally(() => { resuming = null; });
  }
  if (options.effects && !options.muted && options.volume) prepareStrikes();
  if (options.voice && !options.muted && options.volume && !document.hidden) {
    if (castVoices) warmCast();
    else seatPans.forEach((_, seat) => loadRecording(`seat-${seat}`, seat === 0 ? 'auto' : 'low'));
  }
  updateMusic();
  return resuming;
}

function warmCast() {
  if (!context || options.muted || !options.volume || !options.voice || document.hidden) return;
  if (voices.length === 3) loadRecording('yaku/seat-north');
  for (const file of voices) if (file) loadRecording(file, 'high');
  if (game.speech?.recording && options.dialogue && options.dialogueVoice) {
    for (const file of voices.slice(1)) if (file) loadRecording(file + '-dialogue');
  }
}

function setLineup(ids) {
  if (!castVoices) return;
  stopLine();
  voices = (ids || []).map(voiceFile);
  trimVoices();
  warmCast();
}

// A listener can browse all sixteen people in one sitting. Keep the
// decoded tracks for the current table and the active audition only.
function trimVoices(preview) {
  for (const file of recordings.keys()) {
    if (!game.players.some(p => voiceFile(p.id) === file.replace(/-dialogue$/, '')) || file === preview) continue;
    const speaker = file.replace(/-dialogue$/, '');
    if (!voices.includes(speaker)) recordings.delete(file);
  }
}

function stopLine() {
  lineRequest++;
  stopSources('line');
}

// Never delay a turn for incidental speech. A declaration interrupts it,
// including while a clip is still loading or waiting for its start time.
async function speakLine(clip, seat) {
  if (!clip || !seat || !options.voice || !options.dialogue || !options.dialogueVoice ||
      options.muted || !options.volume || !context || paused || document.hidden) return;
  stopLine();
  const request = lineRequest;
  const buffer = await readyForCue(loadRecording(clip.file), 180);
  if (!buffer || request !== lineRequest || context.state !== 'running' || document.hidden) return;
  play(buffer, { group: 'line', seat, gain: .94, time: Math.max(context.currentTime, lastDeclaration + .55),
    offset: clip.offset, duration: clip.duration });
}

// Explicit previews in the guest book are independent of in-game speech
// switches. The master volume and mute control always apply.
async function previewVoice(clip, signal, started) {
  if (!castVoices) return 'この作品には音声の試聴がありません。';
  if (options.muted || !options.volume) return '試聴には消音を解除し、全体音量を上げてください。';
  const session = generation;
  await unlock();
  if (signal.aborted || session !== generation) return;
  if (!clip || context?.state !== 'running') return 'この環境では試聴できません。';
  trimVoices(clip.file);
  const buffer = await readyForCue(loadRecording(clip.file, 'high'), 12000, signal);
  if (signal.aborted || session !== generation || document.hidden) return;
  if (!buffer) return '音声を読み込めませんでした。もう一度お試しください。';
  const source = play(buffer, { group: 'preview', seat: 0, gain: .94, time: context.currentTime,
    offset: clip.offset, duration: clip.duration });
  started();
  await new Promise(resolve => {
    const stop = () => source.stop();
    signal.addEventListener('abort', stop, { once: true });
    source.addEventListener('ended', () => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, { once: true });
  });
}

function stopSources(group) {
  for (const source of live) {
    if (!group || source.group === group) source.stop();
  }
}

function clear() {
  generation++;
  lineRequest++;
  music?.stopCue();
  menuRequest++;
  lastSelect = -Infinity;
  lastDeclaration = -1;
  pendingWinCalls.clear();
  cancelNarration?.();
  stopSources();
}

function play(buffer, { group, seat, gain, time, offset = 0, duration, rate = 1 }) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  source.group = group;
  const level = context.createGain();
  level.gain.value = gain;
  source.connect(level);
  const pan = context.createStereoPanner?.();
  if (pan) {
    pan.pan.value = seatPans[tableSeat(voices, seat)] || 0;
    level.connect(pan).connect(master);
  } else {
    level.connect(master);
  }
  live.add(source);
  const speech = ['voice', 'line', 'preview'].includes(group);
  if (speech) music?.duck(true);
  source.onended = () => {
    live.delete(source);
    if (speech) music?.duck([...live].some(other => ['voice', 'line', 'preview'].includes(other.group)));
    source.disconnect();
    level.disconnect();
    pan?.disconnect();
  };
  source.start(time, offset, duration ?? buffer.duration - offset);
  return source;
}

async function menu(kind) {
  // A resumed hand skips the deal event. Warm the narrator on every table entry,
  // including with menu effects disabled, before the worker has reconstructed the hand.
  if (kind === 'enter' && options.voice && !options.muted && options.volume && !document.hidden) {
    unlock();
    if (context) {
      loadRecording('yaku-ja');
      if (!castVoices) loadRecording('draw-calls');
    }
  }
  if (!Object.hasOwn(menuPhrases, kind) || !options.effects || options.muted ||
      !options.volume || document.hidden) return;
  const now = performance.now();
  if (kind === 'select' && now - lastSelect < 100) return;
  if (kind === 'select') lastSelect = now;
  const request = ++menuRequest;
  // resume() can still be pending between pointerup and the first click on WebKit.
  await unlock();
  if (context?.state !== 'running' || request !== menuRequest || document.hidden ||
      performance.now() - now > 1000) return;
  if (!menuBuffers.has(kind)) menuBuffers.set(kind, makeMenuPhrase(menuPhrases[kind]));
  play(menuBuffers.get(kind), { group: 'menu', seat: 0, gain: 0.36, time: context.currentTime });
}

async function scheduleDeclaration(call, seat) {
  // Use the existing isolated ペー announcement for all three seats.
  const slot = call === 'nuki' ? 0 : calls.indexOf(call);
  if (slot < 0 || !options.voice || options.muted || !options.volume || !context || document.hidden) return;
  const speaker = seatPans[seat] !== undefined ? seat : 0;
  const request = generation;
  const currentVoices = voiceGeneration;
  // A late meld voice must never play over the next decision. The win
  // sequence can explicitly wait for a cold recording before reading yaku.
  const winning = call === 'ron' || call === 'tsumo';
  const file = call === 'nuki' ? 'yaku/seat-north' : castVoices ? voices[speaker] : `seat-${speaker}`;
  if (!file) return;
  const buffer = await readyForCue(loadRecording(file, 'high'), winning ? declarationWaitMs : 120);
  if (!buffer || context.state !== 'running' || request !== generation ||
      currentVoices !== voiceGeneration || document.hidden) return;
  // Two players can win on the same discard. Leave room to hear both announcements.
  lastDeclaration = Math.max(context.currentTime, lastDeclaration + 0.52);
  play(buffer, { group: 'voice', seat: speaker, gain: 0.94, time: lastDeclaration, offset: slot, duration: 0.52 });
}

function declare(call, seat = 0) {
  stopLine();
  const scheduled = scheduleDeclaration(call, seat);
  if (call === 'ron' || call === 'tsumo') {
    pendingWinCalls.add(scheduled);
    scheduled.then(() => pendingWinCalls.delete(scheduled), () => pendingWinCalls.delete(scheduled));
  }
  return scheduled;
}

// Spoken score cues share cancellation, including a change of voice settings mid-download.
function speakCue(load, { signal, onReady, seat = 0, wait = transferLimitMs } = {}) {
  stopLine();
  cancelNarration?.();
  if (signal?.aborted || !options.voice || options.muted || !options.volume ||
      context?.state !== 'running' || document.hidden) return Promise.resolve();

  return new Promise(resolve => {
    let source;
    let finished = false;
    function finish(event) {
      if (finished) return;
      finished = true;
      cancelNarration = null;
      signal?.removeEventListener('abort', finish);
      source?.removeEventListener('ended', finish);
      if (source && event?.type !== 'ended') source.stop();
      resolve();
    }
    cancelNarration = finish;
    signal?.addEventListener('abort', finish, { once: true });
    readyForCue(load(), wait, signal).then(voice => {
      if (finished) return;
      onReady?.();
      if (!voice || context.state !== 'running' || document.hidden) return finish();
      source = play(voice.buffer, { group: 'voice', seat, gain: 0.94,
        time: Math.max(context.currentTime, voice.after ?? 0), offset: voice.offset, duration: voice.duration });
      source.addEventListener('ended', finish, { once: true });
    }).catch(finish);
  });
}

function narrateYaku(yaku, options = {}) {
  const clip = yakuClip(yaku);
  if (!clip) {
    cancelNarration?.();
    return Promise.resolve();
  }
  return speakCue(async () => {
    // A cold cache can delay a player's win declaration past the visual stamp.
    const [voice] = await Promise.all([loadYaku(clip, options.signal), ...pendingWinCalls]);
    return voice && { ...voice, duration: clip[1] / 1000, after: lastDeclaration + 1 };
  }, options);
}

function drawDeclaration(seat, tenpai, signal) {
  return speakCue(async () => {
    const file = castVoices ? voices[seat] : 'draw-calls';
    if (!file) return;
    const buffer = await scoreRecording(file, signal, 'high');
    return buffer && { buffer, offset: (castVoices ? 6 : seat * 2) + (tenpai ? 0 : 1), duration: 1, after: lastDeclaration + 0.52 };
  }, { signal, seat, wait: declarationWaitMs });
}

function tap(kind, seat, delay, scale = 1) {
  const profile = impacts[kind];
  const dora = kind === 'doraDiscard';
  if (dora || kind === 'discard' || kind === 'draw') {
    const request = generation;
    const time = context.currentTime + delay;
    loadImpact(dora ? doraDiscardURL : tableTilesURL).then(buffer => {
      if (!buffer || request !== generation || document.hidden || !options.effects || options.muted ||
          !options.volume || context.state !== 'running' || context.currentTime - time > 0.1) return;
      const impact = { group: 'effect', seat, gain: scale * profile.gain, time: Math.max(time, context.currentTime) };
      if (dora) return play(buffer, impact);
      // The ordinary recording holds three alternating strikes and one draw.
      const slot = kind === 'draw' ? 3 : (lastDiscard + 1 + Math.floor(Math.random() * 2)) % 3;
      if (kind !== 'draw') lastDiscard = slot;
      const duration = buffer.duration / 4;
      play(buffer, { ...impact, offset: slot * duration, duration, rate: .97 + Math.random() * .06 });
    });
    return;
  }
  if (!impactBuffers.has(kind)) {
    impactBuffers.set(kind, Array.from({ length: 3 }, () => makeImpact(context, profile)));
  }
  const variants = impactBuffers.get(kind);
  const buffer = variants[Math.floor(Math.random() * variants.length)];
  play(buffer, {
    group: 'effect', seat, gain: scale * profile.gain, time: context.currentTime + delay,
    rate: 0.96 + Math.random() * 0.08,
  });
}

function effect(kind, seat = 0, grade) {
  if (!context || context.state !== 'running' || options.muted ||
      !options.volume || document.hidden) return;
  if (kind === 'deal' && options.voice) loadRecording('yaku-ja');
  if (!options.effects) return;
  // A replacement is the whole event, even if the built-in sound layers
  // several taps. A custom pon should never be heard in a tsumo flourish.
  const { standard, buffer: custom } = strikeFor(customStrikes, kind, grade);
  if (custom) {
    play(custom, { group: 'effect', seat, gain: impacts.discard.gain, time: context.currentTime });
    return;
  }
  kind = standard;
  if (kind === 'deal') {
    [0, 0.046, 0.095, 0.18, 0.222, 0.27].forEach((t, i) => tap('draw', i % 4, t, 0.9));
  } else if (kind === 'riichi') {
    // The discard lands separately. Only an accepted riichi pays a stick.
    riichiAccent ??= makeRiichiAccent();
    play(riichiAccent, { group: 'effect', seat, gain: 0.21, time: context.currentTime });
  } else if (kind === 'ron' || kind === 'tsumo') {
    const ron = kind === 'ron';
    [0, 0.052, 0.09, 0.128].forEach((t, i) =>
      tap('meld', ron ? seat : (seat + i) % 4, t, ron ? 1 - i * .13 : .48 + i * .14));
  } else if (kind === 'offer' || kind === 'transfer' || kind === 'even') {
    tap('stick', seat, 0, kind === 'even' ? .26 : .62);
    if (kind === 'offer') tap('meld', seat, .075, .4);
  } else if (Object.hasOwn(impacts, kind)) {
    tap(kind, seat, 0);
    if (kind === 'meld') tap('meld', seat, 0.055, 0.70);
  }
}

export const sound = { unlock, declare, prepareYaku, waitForOpeningYaku, narrateYaku, drawDeclaration, effect, menu, configure, clear, setScene, cue, previewMusic,
  setLineup, speakLine, stopLine, previewVoice };
