import { t } from '../i18n/index.js';
import { notation } from './current-notation.js';
import { escape } from '../html.js';
import './music-settings.css';
import { sceneChoice, sceneNames, loops, clips, tracks } from './music.js';
import { sound } from '../sound.js';

function choice(name, options, current) {
  const items = Object.entries(options).map(([value, label]) =>
    `<option value="${value}"${current === value ? ' selected' : ''}>${escape(label)}</option>`
  ).join('');
  const label = escape(notation.text(sceneNames[name] || t('通常対局')));
  return `<div class="music-choice soundtrack">
    <label for="bgm-${name}">${label}</label>
    <select id="bgm-${name}" ${name === 'table' ? 'data-music-track' : `data-scene-track="${name}"`}>${items}</select>
    <button type="button" data-sample="${name}" aria-label="${t('{name}の曲を試聴',{name:label})}" aria-pressed="false"${current === 'off' ? ' disabled' : ''}>${t('試聴')}</button>
  </div>`;
}

const songs = Object.fromEntries(Object.entries(tracks).map(([key, song]) => [key, song.label]));
const phrases = entries => Object.fromEntries(Object.entries(entries).map(([key, track]) => [key, track[3]]));
const background = { ...phrases(loops), ...songs, table: t('通常対局と同じ'), off: t('なし') };
const stings = { ...phrases(clips), off: t('なし') };

export function musicChoices(prefs) {
  const sceneRows = Object.keys(sceneNames).filter(name => loops[name] || clips[name]).map(name => choice(name,
    Object.hasOwn(loops, name) ? background : stings, sceneChoice(name, prefs.sceneTracks)));
  return `<div class="soundtrack-panel">
    ${choice('table', songs, prefs.musicTrack)}
    ${sceneRows.length ? `<details class="scene-choices">
      <summary>${t('場面ごとの選曲')}</summary>
      ${prefs.sceneMusic ? '' : `<p class="form-note">${t('選曲を反映するには「場面に合わせてBGMを変更」をオンにしてください。')}</p>`}
      ${sceneRows.join('')}
      <button type="button" data-music-reset>${t('場面ごとの選曲を標準に戻す')}</button>
    </details>` : ''}
    <div class="form-note sample-message" role="status"></div>
  </div>`;
}

// The dialog owns one audition. Closing it or changing a control cancels
// the request too, so a late response cannot play over a live hand.
export function installMusicSettings(dialog) {
  let current;
  function stop() {
    current?.abort();
    current = null;
  }
  dialog.addEventListener('close', stop);
  dialog.addEventListener('input', stop);
  dialog.addEventListener('change', event => {
    if (event.target.matches('[data-scene-track]')) {
      event.target.nextElementSibling.disabled = event.target.value === 'off';
    }
  });
  document.addEventListener('visibilitychange', stop);
  dialog.addEventListener('click', async event => {
    const button = event.target.closest('[data-sample]');
    const wasPlaying = button?.getAttribute('aria-pressed') === 'true';
    stop();
    if (event.target.closest('[data-music-reset]')) {
      for (const select of dialog.querySelectorAll('[data-scene-track]')) {
        if (select.value === select.dataset.sceneTrack) continue;
        select.value = select.dataset.sceneTrack;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    if (!button || wasPlaying) return;
    const controller = current = new AbortController();
    const status = dialog.querySelector('.sample-message');
    const select = button.previousElementSibling;
    const id = select.value === 'table' ? dialog.querySelector('[data-music-track]').value : select.value;
    status.textContent = '';
    if (id === 'off') return;
    button.textContent = t('読込');
    button.setAttribute('aria-pressed', 'true');
    let message = '';
    controller.signal.addEventListener('abort', () => {
      button.textContent = t('試聴');
      button.setAttribute('aria-pressed', 'false');
    });
    try {
      message = await sound.previewMusic(id, controller.signal, () => { button.textContent = t('停止'); });
    } catch { message = t('試聴できませんでした。通信状態をご確認ください。'); }
    if (current !== controller) return;
    stop();
    if (message) {
      status.textContent = message;
      status.scrollIntoView({ block: 'nearest' });
    }
  });
}
