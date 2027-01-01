import { t } from './i18n/index.js';
import './loading.css';

const panel = document.querySelector('#table-loading');
const felt = document.querySelector('#felt');
const table = document.querySelector('#table');
const stage = panel.querySelector('[data-loading-stage]');
const detail = panel.querySelector('[data-loading-detail]');
const choices = panel.querySelector('.loading-choices');
const retry = panel.querySelector('[data-loading-retry]');
const silent = panel.querySelector('[data-loading-silent]');
const track = panel.querySelector('.loading-track');
let slowTimer;
let loadingMusic = false;

export function musicProgress(percent) {
  loadingMusic = percent != null;
  detail.textContent = loadingMusic ? t('対局BGMを準備中…') + ' ' + percent + '%' : t('対局エンジンを読み込み中…');
  silent.hidden = !loadingMusic || choices.hidden;
}

function focusWaitingControl(button) {
  if (document.activeElement === table) button.focus({ preventScroll: true });
}

export function showTableLoading(restoring, retryStart, startSilent) {
  clearTimeout(slowTimer);
  stage.textContent = restoring ? t('対局を再開します') : t('卓を準備しています');
  musicProgress(null);
  choices.hidden = true;
  retry.hidden = true;
  silent.hidden = true;
  silent.onclick = startSilent;
  retry.onclick = retryStart;
  track.hidden = false;
  felt.setAttribute('aria-busy', 'true');
  panel.hidden = false;
  slowTimer = setTimeout(() => {
    if (loadingMusic) silent.hidden = false;
    else detail.textContent = t('準備に時間がかかっています。');
    choices.hidden = false;
    focusWaitingControl(choices.querySelector('[data-cmd="title"]'));
  }, 8000);
}

export function engineReady(restoring) {
  silent.hidden = true;
  stage.textContent = restoring ? t('保存した局面を復元中…') : t('配牌中…');
  if (choices.hidden) detail.textContent = '';
}

export function tableLoadFailed(musicFailed = false) {
  clearTimeout(slowTimer);
  stage.textContent = t('対局を開始できませんでした');
  detail.textContent = (musicFailed ? t('対局BGMを読み込めませんでした。') : '') + t('もう一度読み込んでください。');
  track.hidden = true;
  choices.hidden = false;
  retry.hidden = false;
  silent.hidden = !musicFailed;
  felt.removeAttribute('aria-busy');
  focusWaitingControl(retry);
}

export function hideTableLoading() {
  clearTimeout(slowTimer);
  retry.onclick = null;
  silent.onclick = null;
  felt.removeAttribute('aria-busy');
  if (panel.contains(document.activeElement)) table.focus({ preventScroll: true });
  panel.hidden = true;
}
