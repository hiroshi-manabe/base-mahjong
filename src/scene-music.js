// Timings are seconds within two complete recordings. See third_party/music.md.
const title = { file: 'scenes/title-v1.mp3', bytes: 469080 };
const suite = { file: 'scenes/suite-v2.mp3', bytes: 1464912 };
export const suiteBytes = suite.bytes;
const loops = {
  //          start   length    gain
  riichi:    [ 0.00,  30,       0.39],
  chase:     [30.00,  30,       0.35],
  lastHand:  [60.20,  64 * 60 / 85, 0.33],
};
const clips = {
  //          start   length   gain
  win:       [105.60,  2.78,   0.76],
  lose:      [108.60,  2.70,   0.40],
  limit:     [113.61,  3.30,   0.44],
  first:     [111.60,  5.35,   0.45],
  end:       [117.20,  4.05,   0.48],
  draw:      [121.40,  0.50,   0.33],
};

// A fresh hand needs its chosen table track. Optional cues have a limited
// loading budget, and a failed pack leaves that track alone for the hand.
async function prepare(pack, load, signal, progress) {
  if (pack.buffer || signal?.aborted) return;
  const request = new AbortController();
  const cancel = () => request.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 6000);
  try {
    const blob = await load(pack, request, false, progress);
    if (request.signal.aborted) return;
    const Decoder = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const decoder = new Decoder(2, 1, 32000);
    const buffer = await decoder.decodeAudioData(await blob.arrayBuffer());
    if (!request.signal.aborted) pack.buffer = buffer;
  } catch { /* No cue is preferable to waiting for music while playing. */ }
  finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

let suiteRequested = false;
export async function prepareSuite(load, signal, progress) {
  suiteRequested = true;
  await prepare(suite, load, signal, progress);
  if (!signal?.aborted) progress?.(100);
}

export function createSceneMusic(context, master, table, load) {
  const mix = context.createGain();
  mix.connect(master);
  let scene, active, linked, volume = 0, ducked = false;
  let titleRequest, pauseTimer, loop, accent;
  let position = 0;
  let tableRunning = false;

  function level() {
    mix.gain.setTargetAtTime(volume * (ducked ? 0.32 : 1), context.currentTime, ducked ? 0.025 : 0.1);
  }

  function voice(buffer, gain, fadeIn = 0) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    const amp = context.createGain();
    source.connect(amp).connect(mix);
    const started = context.currentTime;
    amp.gain.value = gain;
    if (fadeIn) {
      amp.gain.setValueAtTime(0, started);
      amp.gain.linearRampToValueAtTime(gain, started + fadeIn);
    }
    source.onended = () => {
      amp.disconnect();
      if (accent?.source === source) accent = null;
    };
    function stop(fade) {
      const now = context.currentTime;
      const gainNow = amp.gain.value;
      amp.gain.cancelScheduledValues(now);
      amp.gain.setValueAtTime(gainNow, now);
      // Match the incoming loop's linear ramp when changing arrangements.
      amp.gain.linearRampToValueAtTime(0, now + fade);
      source.stop(now + fade);
    }
    return { source, started, stop };
  }

  function playLoop(fade = 0.38) {
    if (loop || !active || !linked) return;
    if (scene === 'title' && !title.buffer && !titleRequest) {
      const request = titleRequest = new AbortController();
      prepare(title, load, request.signal).then(() => {
        if (titleRequest !== request) return;
        titleRequest = null;
        if (title.buffer) playLoop();
      });
      return;
    }
    const foyer = scene === 'title';
    const buffer = foyer ? title.buffer : Object.hasOwn(loops, scene) && suite.buffer;
    if (!buffer) return;
    const [start, length, gain] = foyer ? [0, buffer.duration, 0.42] : loops[scene];
    loop = voice(buffer, gain, fade);
    loop.source.loop = true;
    loop.source.loopStart = start;
    loop.source.loopEnd = start + length;
    loop.source.start(0, start + position % length);
  }

  function stopCue() {
    accent?.stop(0.035);
    accent = null;
  }

  return {
    stopCue,
    update(enabled, gain, atTable, selection, next = 'table', sceneMode = true) {
      const change = next !== scene || sceneMode !== linked;
      const entering = change || !active;
      const inSuite = Object.hasOwn(loops, next);
      const playing = next === 'table' || inSuite;
      const crossfade = enabled && sceneMode && inSuite && loop;
      active = enabled;
      linked = sceneMode;
      if (volume !== gain) {
        volume = gain;
        level();
      }

      if (change || !enabled) {
        titleRequest?.abort();
        titleRequest = null;
        stopCue();
        if (loop) {
          position += context.currentTime - loop.started;
          const leavingTitle = next === 'silent' && scene === 'title';
          loop.stop(leavingTitle ? 0.25 : (next === 'result' || crossfade) ? 0.08 : 0.035);
          loop = null;
        }
        // Both riichi arrangements have the same 16-bar grid. Switch on
        // the same beat, including when resuming from the table menu.
        if (change && !(scene === 'riichi' && next === 'chase')) {
          // Start at the koto pickup formerly used as a separate cue.
          position = next === 'lastHand' ? 20.58 : 0;
        }
      }
      scene = next;
      // Enabling sound from the table menu can bypass the seating loader.
      if (enabled && linked && playing && !suiteRequested) void prepareSuite(load);
      // Never switch mid-turn if an optional pack becomes available late.
      if (entering) playLoop(crossfade ? 0.08 : 0.38);

      const background = enabled && playing && !loop;
      if (change || background || !enabled || !atTable) {
        clearTimeout(pauseTimer);
        pauseTimer = null;
      }
      if (!background && enabled && atTable && tableRunning) {
        // Preserve the table track's clock. Pause it only after the fade.
        const seconds = playing ? 0.38 : 0.08;
        table.update(true, 0, true, selection, seconds / 4);
        pauseTimer = setTimeout(() => {
          pauseTimer = null;
          table.update(false, 0, true, selection);
        }, seconds * 1000);
      } else if (!pauseTimer) table.update(background, volume, atTable, selection);
      tableRunning = background;
    },

    duck(value) {
      ducked = value;
      table.duck(value);
      level();
    },

    cue(name) {
      if (!active || !linked || !suite.buffer || !Object.hasOwn(clips, name)) return;
      if (scene !== 'result') return;
      stopCue();
      const [offset, duration, gain] = clips[name];
      accent = voice(suite.buffer, gain);
      accent.source.start(0, offset, duration);
    },
  };
}
