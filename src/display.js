import { t } from './i18n/index.js';
import { icon } from './icons.js';
import { game } from './games/catalog.js';

const frame = window.frameElement?.id === 'play-viewport' ? window.frameElement : null;
const host = frame ? parent : window;
const page = host.document;
const standalone = host.navigator.standalone || host.matchMedia('(display-mode: standalone)').matches;
const authorOrientation = game.table?.orientation ?? 'auto';
const locked = authorOrientation !== 'auto';
const touch = host.matchMedia('(any-pointer: coarse)').matches;
let mode = authorOrientation;
let reversed = false;
let expanded = false;
let generation = 0;

function fit() {
  const { clientWidth: w, clientHeight: h } = frame.parentElement;
  if (!w || !h) return;
  const wide = mode === 'auto' ? w > h : mode === 'landscape';
  const mismatch = wide !== (w > h);
  // A monitor has a fixed up direction. On phones the frame can occupy
  // the entire safe area even if a screen orientation request was denied.
  const sideways = mismatch && touch;
  const turn = wide ? 90 : -90;
  const angle = (sideways ? turn : 0) + (reversed ? 180 : 0);
  const x = mismatch ? h : w, y = mismatch ? w : h;
  const min = Math.max(1, 320 / x, 285 / y);
  const fixed = game.table?.resolution?.[wide ? 'landscape' : 'portrait'];
  const [width, height] = fixed ?? [Math.round(min * x) + Number(wide && x === y), Math.round(min * y)];
  const scale = Math.min((sideways ? h : w) / width, (sideways ? w : h) / height);
  frame.style.width = width + 'px';
  frame.style.height = height + 'px';
  frame.style.transform = `translate(-50%, -50%) rotate(${angle}deg) scale(${scale})`;
  // The inner viewport's media queries cannot see how small its controls
  // are after scaling. Keep the game coordinates and artwork unchanged.
  const root = document.documentElement;
  if (root.toggleAttribute('data-scaled-touch', !!fixed && touch && scale < 1)) {
    root.style.setProperty('--touch-tool', Math.ceil(40 / scale) + 'px');
  } else root.style.removeProperty('--touch-tool');
}

function fullscreen() {
  return page.fullscreenElement || page.webkitFullscreenElement;
}

// Keep the CSS presentation even when fullscreen or orientation lock is
// absent or refused. A late permission result must not undo a newer choice.
async function present() {
  const revision = ++generation;
  const target = page.documentElement;
  const orientation = host.screen.orientation;
  if (frame && touch && (!expanded || mode === 'auto')) {
    try { orientation?.unlock?.(); } catch { /* Optional on embedded browsers. */ }
  }
  if (!expanded) {
    if (fullscreen() === target) {
      try { await (page.exitFullscreen || page.webkitExitFullscreen).call(page); } catch { /* Already exiting. */ }
    }
    return;
  }
  const request = target.requestFullscreen || target.webkitRequestFullscreen;
  if (!standalone && !fullscreen() && request) {
    try { await request.call(target); } catch { /* The compact toolbar still works. */ }
  }
  if (revision !== generation || mode === 'auto' || !touch) return;
  try { await orientation?.lock?.(mode); } catch { /* fit() also works with rotation locked. */ }
}

export function setDisplay(choice) {
  if (choice === 'auto' && mode === authorOrientation && !expanded && !reversed) return;
  if (choice === 'expand') expanded = !expanded;
  else if (choice === 'reverse') {
    if (!touch || mode === 'auto') return;
    reversed = !reversed;
  } else {
    if (locked && choice !== 'auto') return;
    mode = choice === 'auto' ? authorOrientation : choice;
    reversed = false;
    expanded = choice !== 'auto';
  }
  if (frame) fit();
  syncDisplay();
  if (choice !== 'reverse') void present();
}

export function syncDisplay() {
  document.body.classList.toggle('table-expanded', expanded);
  const label = expanded ? t('拡大表示を終了') : t('卓を拡大');
  for (const expand of document.querySelectorAll('[data-cmd="expand"]')) {
    expand.innerHTML = icon(expanded ? 'minimize' : 'maximize') +
      (expand.hasAttribute('data-icon-button') ? '' : '<span>' + label + '</span>');
    expand.setAttribute('aria-pressed', String(expanded));
    expand.setAttribute('aria-label', label);
    expand.title = label;
  }
  for (const button of document.querySelectorAll('[data-cmd="orient"]')) {
    const auto = mode === 'auto';
    button.title = auto ? t('横画面でプレイ') : t('画面の向きを自動に戻す');
    button.setAttribute('aria-label', button.title);
    button.innerHTML = icon(auto ? 'rotate-cw-square' : 'rotate-ccw-square') + '<span>' + (auto ? t('横画面') : t('自動')) + '</span>';
  }
  for (const button of document.querySelectorAll('[data-display]')) {
    const action = button.dataset.display;
    button.setAttribute('aria-pressed', String(action === 'reverse' ? reversed : mode === action));
    if (action === 'reverse') button.disabled = mode === 'auto';
  }
}

export function toggleOrientation() {
  setDisplay(mode === 'auto' ? 'landscape' : 'auto');
}

export function orientationButton() {
  return frame && touch && !locked ? `<button class="rail-tool symbol-tool" data-icon-button data-cmd="orient" aria-label="${t('横画面でプレイ')}">` + icon('rotate-cw-square') + '</button>' : '';
}

export function displaySettings() {
  if (!frame || !touch) return '';
  if (locked) return `<section class="view-settings"><strong>${t(mode === 'landscape' ? '横画面専用' : '縦画面専用')}</strong>
    <div role="group" aria-label="${t('画面の向き')}"><button data-display="reverse">${t('反転')}</button></div>
    <p>${t('上下が逆の場合は「反転」を押してください。')}</p>${homeHelp()}</section>`;
  const choices = { auto: t('自動'), portrait: t('縦画面'), landscape: t('横画面'), reverse: t('反転') };
  return `<section class="view-settings"><strong>${t('画面の向き')}</strong>
    <div role="group" aria-label="${t('画面の向き')}">${Object.entries(choices).map(([choice, text]) =>
      `<button data-display="${choice}">${text}</button>`).join('')}</div>
    <p>${t('端末の向きがロックされていても切り替えられます。上下が逆の場合は「反転」を押してください。')}</p>
    ${homeHelp()}</section>`;
}

export function homeHelp() {
  if (!frame || standalone || !('standalone' in host.navigator)) return '';
  return `<details class="home-help"><summary>${t('ホーム画面から広く遊ぶ')}</summary>
    <p>${t('Safari の共有メニューで「ホーム画面に追加」を選びます。「Webアプリとして開く」があればオンにして追加し、アイコンから起動すると、アドレスバーなしで遊べます。')}</p>
    <p>${t('対局と設定は Safari と別に保存されます。進行中の対局は元の画面で続けてください。')}</p></details>`;
}

export function installDisplay() {
  if (frame) {
    fit();
    new ResizeObserver(fit).observe(frame.parentElement);
  }
  function changed() {
    if (!fullscreen() && expanded) setDisplay('auto');
    else if (fullscreen() && !expanded) void present();
  }
  page.addEventListener('fullscreenchange', changed);
  page.addEventListener('webkitfullscreenchange', changed);
  syncDisplay();
}

export function reloadGame() {
  host.location.reload();
}
