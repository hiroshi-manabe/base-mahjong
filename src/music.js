import { createSceneMusic, prepareSuite, prepareTitle, prepare, suiteBytes } from './scene-music.js';
import { clips, defaultTrack, legacyMusicCache, loops, musicCache, pickup, suite, title, tracks, trackForScene } from '#game/music.js';

export function playingMusicScene(state, isLastHand) {
  // A pending declaration can still be won on. The engine only marks
  // accepted riichi here. Count players, since double riichi is one voice.
  const count = state.players.filter(player => player.riichi).length;
  if (count >= 2) return 'chase';
  if (count === 1) return 'riichi';
  return isLastHand ? 'lastHand' : 'table';
}

async function download(track, url, request, retry, progress) {
  // Preserve the caller's cancellation state. A timeout or an oversized
  // response must report a load failure so the player can actually retry.
  const transfer = new AbortController();
  const stop = () => transfer.abort();
  if (request.signal.aborted) stop();
  request.signal.addEventListener('abort', stop, { once: true });
  let idle;
  // A slow track can take minutes. Only a transfer that stops making progress times out.
  const watch = () => {
    clearTimeout(idle);
    idle = setTimeout(stop, 45000);
  };
  watch();
  try {
    const response = await fetch(url, {
      signal: transfer.signal, priority: 'low', cache: retry ? 'reload' : 'default',
    });
    if (response.status !== 200 || !response.body) throw new Error('Incomplete music response');
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      watch();
      received += value.byteLength;
      if (received > track.bytes) {
        stop();
        throw new Error('Unexpected music file size');
      }
      progress?.(Math.min(99, Math.floor(received * 100 / track.bytes)));
      chunks.push(value);
    }
    // MP3 decoders can play a truncated file as though it were a shorter track.
    if (received !== track.bytes) throw new Error('Incomplete music file');
    return new Blob(chunks, { type: 'audio/mpeg' });
  } finally {
    clearTimeout(idle);
    request.signal.removeEventListener('abort', stop);
  }
}

async function fullRecording(track, request, retry, progress) {
  const url = new URL('audio/' + track.file, document.baseURI);
  let cache;
  try {
    cache = await caches.open(musicCache);
    const saved = await cache.match(url);
    if (saved) {
      const blob = await saved.blob();
      if (blob.size === track.bytes) return blob;
    }
    // Copy an unchanged recording once when a player returns with the
    // original site's cache. This also works on an offline resumption.
    if (legacyMusicCache && await caches.has(legacyMusicCache)) {
      const previous = await (await caches.open(legacyMusicCache)).match(url);
      const blob = await previous?.blob();
      if (blob?.size === track.bytes) {
        await cache.put(url, new Response(blob)).catch(() => {});
        return blob;
      }
    }
  } catch { /* Private browsing and full storage can disable the disk cache. */ }

  const recording = await download(track, url, request, retry, progress);
  if (cache) {
    try { await cache.put(url, new Response(recording)); } catch { /* Playback can use the in-memory copy. */ }
  }
  return recording;
}

const prepared = new Map();

export async function prepareTableMusic(selection, request, progress, sceneMode = true, choices) {
  // Preload the union of the table, all-last and riichi recordings once.
  // Even when scene music cannot load, the ordinary track must be ready.
  const required = new Set([Object.hasOwn(tracks, selection) ? selection : defaultTrack]);
  if (sceneMode) {
    for (const scene of ['lastHand', 'riichi', 'chase']) {
      required.add(trackForScene(scene, selection, true, choices));
    }
  }
  const jobs = [];
  let loading = true;
  function add(bytes, start) {
    jobs.push({ bytes, percent: 0, start });
  }
  for (const id of required) {
    if (id === 'title') {
      add(title.bytes, report => prepareTitle(fullRecording, request.signal, report));
    } else if (Object.hasOwn(tracks, id)) {
      const track = tracks[id];
      add(track.bytes, async report => {
        if (prepared.has(track)) return;
        const blob = await fullRecording(track, request, false, report);
        if (!request.signal.aborted) prepared.set(track, blob);
      });
    }
  }
  if (sceneMode) add(suiteBytes, report => prepareSuite(fullRecording, request.signal, report));
  const total = jobs.reduce((n, j) => n + j.bytes, 0);
  try {
    await Promise.all(jobs.map(async job => {
      function report(percent) {
        if (!loading || request.signal.aborted) return;
        job.percent = percent;
        progress?.(Math.floor(jobs.reduce((n, j) => n + j.bytes * j.percent, 0) / total));
      }
      await job.start(report);
      report(100);
    }));
  } finally {
    // A late cue download must not overwrite the required song's retry prompt.
    loading = false;
  }
}

export function createTableMusic(context, master) {
  return createSceneMusic(context, master, createTableLoop(context, master), fullRecording);
}

function createTableLoop(context, master) {
  const mix = context.createGain();
  mix.gain.value = 0;
  mix.connect(master);
  // Keep the two compressed recordings, letting the media element decode just what it plays.
  const recordings = new Map();
  let media;
  let track;
  let active = false;
  let volume = 0;
  let ducked = false;
  let pending;
  let retryTimer;
  let failures = 0;
  let seekTo;

  function adjustLevel(fromSilence = false, fade) {
    const now = context.currentTime;
    mix.gain.cancelScheduledValues(now);
    if (fromSilence) mix.gain.setValueAtTime(0, now);
    const level = volume * (track?.gain ?? 0) * (ducked ? 0.32 : 1);
    mix.gain.setTargetAtTime(level, now, fade ?? (ducked ? 0.025 : 0.12));
  }

  function clearRetry() {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }

  function retryLater() {
    if (!active || retryTimer) return;
    const delay = Math.min(30000, 1500 * 2 ** Math.min(failures++, 5));
    retryTimer = setTimeout(() => {
      clearRetry();
      play();
    }, delay);
  }

  function restorePosition() {
    if (seekTo != null && media.readyState >= 1) {
      media.currentTime = seekTo;
      seekTo = undefined;
    }
  }

  function preparePlayer() {
    media = new Audio();
    media.loop = true;
    context.createMediaElementSource(media).connect(mix);
    media.addEventListener('loadedmetadata', restorePosition);
    media.addEventListener('playing', () => {
      if (!active || media.src !== recordings.get(track)) media.pause();
      else failures = 0;
    });
    media.addEventListener('error', () => {
      if (!media.error || media.src !== recordings.get(track)) return;
      if (media.currentTime > 0) seekTo = media.currentTime;
      retryLater();
    });
  }

  function play() {
    if (!active || pending || retryTimer) return;
    const localURL = recordings.get(track);
    if (!localURL) {
      const selected = track;
      const request = new AbortController();
      pending = request;
      const recording = prepared.has(selected)
        ? Promise.resolve(prepared.get(selected))
        : fullRecording(selected, request, failures > 0);
      recording.then(blob => {
        if (pending !== request) return;
        pending = undefined;
        prepared.set(selected, blob);
        recordings.set(selected, URL.createObjectURL(blob));
        play();
      }).catch(() => {
        if (pending !== request) return;
        pending = undefined;
        retryLater();
      });
      return;
    }
    if (!media) preparePlayer();
    if (media.src !== localURL || media.error) {
      media.src = localURL;
      media.load();
      adjustLevel(true);
    }
    restorePosition();
    // A subsequent table gesture can unlock play() on a browser that requires one.
    if (media.paused) media.play().catch(error => {
      if (media.src === localURL && media.paused && error.name !== 'NotAllowedError') retryLater();
    });
  }

  window.addEventListener('online', () => {
    if (!retryTimer) return;
    clearRetry();
    play();
  });

  return {
    update(nextActive, nextVolume, atTable, selection, fade) {
      const nextTrack = Object.hasOwn(tracks, selection) ? tracks[selection] : tracks[defaultTrack];
      const changed = nextTrack !== track;
      active = nextActive;
      if (!active || changed) clearRetry();
      if (changed || !atTable) {
        pending?.abort();
        pending = undefined;
        failures = 0;
      }
      if ((!active || changed) && media) {
        // Read before pausing: WebKit can roll its native clock back to its last seek.
        if (!media.paused) seekTo = media.currentTime;
        media.pause();
        if ((!atTable || changed) && media.hasAttribute('src')) {
          media.removeAttribute('src');
          media.load();
        }
      }
      if (!atTable || changed) seekTo = 0;
      track = nextTrack;
      if (volume !== nextVolume || changed) {
        volume = nextVolume;
        adjustLevel(changed, fade);
      }
      play();
    },
    duck(value) {
      if (value === ducked) return;
      ducked = value;
      adjustLevel();
    },
  };
}

// Audition through the same master gain, leaving the paused player's clock
// untouched. Decode long tracks incrementally even on memory-limited phones.
export async function playMusicSample(context, master, id, volume, signal, started) {
  let gain, node, media, source, local;
  let finish;
  const done = new Promise(resolve => { finish = resolve; });
  let timer;
  try {
    if (Object.hasOwn(tracks, id)) {
      const track = tracks[id];
      const blob = prepared.get(track) || await fullRecording(track, { signal }, false);
      if (signal.aborted) return;
      prepared.set(track, blob);
      gain = track.gain;
      local = URL.createObjectURL(blob);
      media = new Audio(local);
      node = context.createMediaElementSource(media);
      media.onended = finish;
    } else {
      const pack = id === 'title' ? title : suite;
      await prepare(pack, fullRecording, signal);
      if (signal.aborted) return;
      if (!pack.buffer) throw new Error('Sample not ready');
      const [offset, duration, level] = loops[id] || clips[id];
      gain = level;
      source = node = context.createBufferSource();
      node.buffer = pack.buffer;
      node.onended = finish;
      source.start(0, offset + pickup(id), Math.min(duration ?? 8, 8));
    }
    const level = context.createGain();
    level.gain.value = gain * volume;
    node.connect(level).connect(master);
    signal.addEventListener('abort', finish, { once: true });
    if (media) await Promise.race([media.play(), done]);
    if (signal.aborted) return;
    started();
    timer = setTimeout(finish, 8000);
    await done;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', finish);
    if (media) {
      media.pause();
      media.removeAttribute('src');
      media.load();
      URL.revokeObjectURL(local);
    }
    source?.stop();
    node?.disconnect();
  }
}
