import { icon } from './icons.js';

const frame = window.frameElement?.id === 'play-viewport' ? window.frameElement : null;
const host = frame ? parent : window;
const page = host.document;
const standalone = host.navigator.standalone || host.matchMedia('(display-mode: standalone)').matches;
let mode = 'auto';
let reversed = false;
let expanded = false;
let generation = 0;

function fit() {
  const { clientWidth: w, clientHeight: h } = frame.parentElement;
  if (!w || !h) return;
  const sideways = mode !== 'auto' && (mode === 'landscape') !== (w > h);
  const turn = mode === 'landscape' ? 90 : -90;
  const angle = (sideways ? turn : 0) + (reversed ? 180 : 0);
  const width = sideways ? h : w, height = sideways ? w : h;
  // Very short browser tabs can be smaller than the minimum playable table.
  const scale = Math.min(1, width / 320, height / 285);
  frame.style.width = Math.round(width / scale) + 'px';
  frame.style.height = Math.round(height / scale) + 'px';
  frame.style.transform = `translate(-50%, -50%) rotate(${angle}deg) scale(${scale})`;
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
  if (frame && (!expanded || mode === 'auto')) {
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
  if (revision !== generation || mode === 'auto') return;
  try { await orientation?.lock?.(mode); } catch { /* fit() also works with rotation locked. */ }
}

export function setDisplay(choice) {
  if (choice === 'auto' && mode === 'auto' && !expanded) return;
  if (choice === 'expand') expanded = !expanded;
  else if (choice === 'reverse') reversed = !reversed;
  else {
    mode = choice;
    reversed = false;
    expanded = mode !== 'auto';
  }
  if (frame) fit();
  syncDisplay();
  if (choice !== 'reverse') void present();
}

export function syncDisplay() {
  document.body.classList.toggle('table-expanded', expanded);
  const expand = document.querySelector('[data-cmd="expand"]');
  const label = expanded ? '拡大表示を終了' : '卓を拡大';
  expand.innerHTML = icon(expanded ? 'minimize' : 'maximize');
  expand.setAttribute('aria-pressed', String(expanded));
  expand.setAttribute('aria-label', label);
  expand.title = label;
  for (const button of document.querySelectorAll('[data-cmd="orient"]')) {
    const auto = mode === 'auto';
    button.title = auto ? '横画面でプレイ' : '画面の向きを自動に戻す';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = icon(auto ? 'rotate-cw-square' : 'rotate-ccw-square') + '<span>' + (auto ? '横画面' : '自動') + '</span>';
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
  return frame ? '<button class="rail-tool symbol-tool" data-cmd="orient" aria-label="横画面でプレイ">' + icon('rotate-cw-square') + '</button>' : '';
}

export function displaySettings() {
  if (!frame) return '';
  const choices = { auto: '自動', portrait: '縦画面', landscape: '横画面', reverse: '反転' };
  return `<section class="view-settings"><strong>画面の向き</strong>
    <div role="group" aria-label="画面の向き">${Object.entries(choices).map(([choice, text]) =>
      `<button data-display="${choice}">${text}</button>`).join('')}</div>
    <p>端末の向きがロックされていても切り替えられます。上下が逆の場合は「反転」を押してください。</p>
    ${homeHelp()}</section>`;
}

export function homeHelp() {
  if (!frame || standalone || !('standalone' in host.navigator)) return '';
  return `<details class="home-help"><summary>ホーム画面から広く遊ぶ</summary>
    <p>Safari の共有メニューで「ホーム画面に追加」を選びます。「Webアプリとして開く」があればオンにして追加し、アイコンから起動すると、アドレスバーなしで遊べます。</p>
    <p>対局と設定は Safari と別に保存されます。進行中の対局は元の画面で続けてください。</p></details>`;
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
