// The score and the speech cue can have different names (e.g. double winds).
// Choose by the engine key, never by parsing the localized caption.
export function yakuArt(art, { name, han }) {
  const key = name.replaceAll('幺', '么');
  const counted = art?.dora?.[key]?.[han];
  const src = counted ?? art?.yaku?.[key];
  if (typeof src === 'string') return { src, glyphs: [...key].length + (counted ? String(han).length : 0) };
}

// The text stays in the accessibility tree and reserves the line box.
// Decode into a detached image. A late completion can only update its own
// word, never the next narration or a subsequent winner's result.
function word(text, { src, glyphs }, signal) {
  const node = document.createElement('bdi');
  node.className = 'score-word';
  const caption = document.createElement('bdi');
  caption.textContent = text;
  node.append(caption);
  node.style.setProperty('--word-width', glyphs + 'em');
  node.dataset.glyphs = glyphs;
  const image = new Image();
  image.alt = '';
  image.src = import.meta.env.BASE_URL + src;
  image.decode().then(() => {
    if (signal.aborted || !image.naturalWidth) return;
    node.append(image);
    node.classList.add('is-ready');
  }).catch(() => {}); // Missing, invalid or interrupted artwork keeps the original text.
  return node;
}

export function prepareScoreArt(art, scene, result, cues, signal) {
  if (!art) return;
  const award = scene.querySelector('[data-limit]');
  const limit = award.dataset.limit;
  const src = art.limits?.[limit];
  if (src) award.replaceChildren(word(award.textContent, { src, glyphs: limit.length }, signal));
  const lines = scene.querySelectorAll('.yaku-lines dt, .earlier-win [data-yaku]');
  const rows = result.yaku.concat(...(result.previousWins ?? []).map(w => w.yaku));
  rows.forEach((row, i) => {
    const image = yakuArt(art, row);
    if (image) lines[i].replaceChildren(word(lines[i].textContent, image, signal));
  });
  // Only this hand's cues are warmed up. Replay reuses the decoded words.
  return cues.map(cue => {
    const image = yakuArt(art, cue);
    return image && word(cue.label, image, signal);
  });
}
