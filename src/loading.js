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

function focusWaitingControl(button) {
  if (document.activeElement === table) button.focus({ preventScroll: true });
}

export function showTableLoading(restoring, retryStart, startSilent) {
  clearTimeout(slowTimer);
  stage.textContent = restoring ? '対局を再開します' : '卓を準備しています';
  detail.textContent = '対局エンジンを読み込み中…';
  choices.hidden = true;
  retry.hidden = true;
  silent.hidden = true;
  silent.onclick = startSilent;
  retry.onclick = retryStart;
  track.hidden = false;
  felt.setAttribute('aria-busy', 'true');
  panel.hidden = false;
  slowTimer = setTimeout(() => {
    if (detail.textContent.includes('BGM')) silent.hidden = false;
    else detail.textContent = '準備に時間がかかっています。';
    choices.hidden = false;
    focusWaitingControl(choices.querySelector('[data-cmd="title"]'));
  }, 8000);
}

export function engineReady(restoring) {
  silent.hidden = true;
  stage.textContent = restoring ? '保存した局面を復元中…' : '配牌中…';
  if (choices.hidden) detail.textContent = '';
}

export function tableLoadFailed(reason = '') {
  clearTimeout(slowTimer);
  stage.textContent = '対局を開始できませんでした';
  detail.textContent = reason + 'もう一度読み込んでください。';
  track.hidden = true;
  choices.hidden = false;
  retry.hidden = false;
  silent.hidden = !reason.includes('BGM');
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
