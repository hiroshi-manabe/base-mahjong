import { t } from '../i18n/index.js';
// Discards taken by another player remain public even when omitted from
// the painted river. Separate rivers cannot establish inter-seat timing.
export function safeWinds(players, code) {
  const kind = code.replace('0', '5');
  return players.filter(p => p.id !== 0 && p.riichi &&
    p.discards.some(d => d.tile.replace('0', '5') === kind)).map(p => p.wind);
}

const labels = { score: t('持ち点'), self: t('自家差'), leader: t('首位差') };
const signed = new Intl.NumberFormat('ja-JP', { signDisplay: 'exceptZero' });

export function scoreViews(option) {
  if (option === 'both') return ['score', 'self', 'leader'];
  return option && option !== 'off' ? ['score', option] : ['score'];
}

// The round/remaining count is a separate target from all four river
// shortcuts. Always subtract the original balances, never formatted text.
export function mountScoreGaps(felt, option, players, previous) {
  const views = scoreViews(option);
  const button = felt.querySelector('button.round-display');
  const title = button.querySelector('b');
  const name = title.textContent;
  const count = button.querySelector('[aria-label]').getAttribute('aria-label');
  const seats = [...felt.querySelectorAll('.center-seat')];
  const self = players.find(p => p.id === 0).score;
  const leader = Math.max(...players.map(p => p.score));
  let index = Math.max(0, views.indexOf(previous));
  function render() {
    const mode = views[index];
    const next = views[(index + 1) % views.length];
    title.textContent = mode === 'score' ? name : labels[mode];
    button.dataset.gapView = mode;
    button.title = name + '、' + count + '、' + labels[mode] + t('を表示中。') + labels[next] + t('に切り替え');
    button.setAttribute('aria-label', button.title);
    for (const seat of seats) {
      const score = players.find(p => p.id === Number(seat.dataset.riverOwner)).score;
      const amount = seat.querySelector('.table-score');
      const text = mode === 'score' ? score.toLocaleString('ja-JP') : signed.format(score - (mode === 'self' ? self : leader));
      amount.textContent = text;
      amount.classList.toggle('long-score', text.length > 6);
      if (mode === 'score') seat.removeAttribute('aria-description');
      else seat.setAttribute('aria-description', labels[mode] + ' ' + text + t('点'));
    }
  }
  button.onclick = () => {
    index = (index + 1) % views.length;
    render();
  };
  render();
}

export function installTouchMatch(table, highlight) {
  let pointer, timer, held = false;
  function clear() {
    clearTimeout(timer);
    pointer = undefined;
    if (held) highlight(null);
  }
  table.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    clear();
    held = false;
    if (e.pointerType !== 'touch') return;
    const tile = e.target.closest('.hand-tile, .river-slot, .meld-piece');
    const face = tile?.querySelector('[data-face]');
    if (!face) return;
    pointer = e.pointerId;
    timer = setTimeout(() => {
      held = true;
      if (table.contains(face)) highlight(face);
    }, 350);
  }, true);
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, e => {
      if (e.pointerId === pointer) clear();
    }, true);
  }
  window.addEventListener('blur', clear);
  // Do not let the emulated mouse refocus a released tile. This would
  // otherwise turn the temporary match into a persistent hover.
  table.addEventListener('touchend', e => {
    if (held && e.cancelable) e.preventDefault();
  }, { passive: false });
  table.addEventListener('contextmenu', e => {
    if (pointer !== undefined) e.preventDefault();
  });
  // A compatibility click can arrive after release, even on a new tile
  // if a turn changed under the finger. A fresh pointerdown resets this.
  table.addEventListener('click', e => {
    if (!held || (!e.detail && e.pointerType !== 'touch')) return;
    held = false;
    highlight(null);
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}
