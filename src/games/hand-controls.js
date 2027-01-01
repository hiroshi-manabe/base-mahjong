import { t } from '../i18n/index.js';
import { defaultNotation } from './notation.js';
import { escape } from '../html.js';
// A sort is a visual permutation of the player's concealed tiles. The
// separate draw slot and the engine's canonical array never participate.
export function canSort(state, riichi, picker, prefs) {
  return !!state && state.phase === 'playing' && !state.presenting && state.turn === 0 &&
    !riichi && !picker && !state.players[0].riichi && state.hand.length > 1 &&
    state.actions.some(a => a.type === 'discard') &&
    !(prefs.autoWin && state.actions.some(a => a.type === 'tsumo'));
}

// A meld can remove several copies. Preserve the order of survivors and
// append a kept draw at the right end. Red and normal fives stay distinct.
export function retainedHand(order, hand, discarded) {
  const rest = [...hand];
  const kept = [];
  order.forEach((code, i) => {
    if (i === discarded) return;
    const at = rest.indexOf(code);
    if (at < 0) return;
    kept.push(code);
    rest.splice(at, 1);
  });
  return kept.concat(rest);
}

export class HandOrder {
  arranging = false;
  source = null;
  tiles = null;
  discarded = null;

  finish() {
    this.arranging = false;
    this.source = null;
  }

  reset() {
    this.finish();
    this.tiles = this.discarded = null;
  }

  restore(saved, hand) {
    if (!Array.isArray(saved) || saved.length !== hand?.length || !saved.every(tile => hand.includes(tile))) return;
    const canonical = [...hand].sort();
    if ([...saved].sort().every((tile, i) => tile === canonical[i])) this.tiles = [...saved];
  }

  update(state) {
    this.finish();
    if (state.event.type === 'deal' || !state.hand) return this.reset();
    if (this.tiles) this.tiles = retainedHand(this.tiles, state.hand, this.discarded);
    this.discarded = null;
  }

  view(state) {
    return this.tiles ? { ...state, hand: this.tiles } : state;
  }

  choose(hand, index) {
    if (!this.arranging || !Number.isInteger(index) || index < 0 || index >= hand.length) return;
    if (this.source === null) {
      this.source = index;
      return;
    }
    if (this.source !== index) {
      this.tiles ??= [...hand];
      const [code] = this.tiles.splice(this.source, 1);
      this.tiles.splice(index, 0, code);
    }
    this.source = null;
  }
}

export function renderSort(rack, source) {
  for (const [index, button] of rack.querySelectorAll('.hand-tile:not(.drawn)').entries()) {
    // The underlying rack was rendered without any engine actions. Even a
    // double tap or confirmation key here can only choose a position.
    button.disabled = false;
    button.dataset.arrange = index;
    button.classList.toggle('selected', source === index);
    button.setAttribute('aria-pressed', String(source === index));
    button.setAttribute('aria-label', button.getAttribute('aria-label') + '、' + (index + 1) +
      t('枚目') + t(source === null ? 'を移動' : source === index ? 'の選択を解除' : 'へ移動'));
  }
  rack.querySelector('.call-actions').innerHTML =
    `<button type="button" class="call-btn" data-cmd="resetOrder">${t('自動理牌')}</button>` +
    `<button type="button" class="call-btn primary" data-cmd="manualSort">${t('完了')}</button>`;
}

const descriptions = {
  tenpaiAuto: [t('聴牌オート'), t('聴牌後、ツモ切りと和了を自動で行い、鳴きを見送ります。暗槓・加槓・北抜きの選択時は打牌まで一時停止します。')],
  autoTsumogiri: [t('自動ツモ切り'), t('打牌以外の選択肢があるときや、鳴いた直後の打牌は自分で選びます。')],
  manualSort: [t('手動理牌'), t('自分の打牌時に、動かす牌と移動先を順に選びます。ツモ牌の位置は固定です。')],
  autoplay: [t('代走'), t('この局を CPU に任せます。自分で操作すると解除します。特殊な能力の選択は自分で行います。')],
};

export function handMenu(menu, assists, notation = defaultNotation) {
  for (const [cmd, [label, description]] of Object.entries(descriptions)) {
    if (!assists?.[cmd]) continue;
    menu.querySelector('.table-exit').insertAdjacentHTML('beforebegin',
      `<button class="switch-row" data-cmd="${cmd}" role="switch" aria-checked="false"><span>${escape(notation.text(label))}<small>${escape(notation.text(description))}</small></span><i class="toggle"></i></button>`);
  }
}

export function syncHandControls(root, status, notation = defaultNotation) {
  for (const button of root.querySelectorAll('[data-cmd="autoTsumogiri"], [data-cmd="manualSort"], [data-cmd="autoplay"], [data-cmd="tenpaiAuto"]')) {
    const cmd = button.dataset.cmd;
    const checked = status[cmd];
    button.disabled = cmd === 'tenpaiAuto' ? !checked && !status.canTenpaiAuto
      : cmd === 'manualSort' ? !checked && !status.canSort
      : status.manualSort || (!checked && !status.canAutomate);
    button.setAttribute('aria-checked', String(checked));
    const indicator = button.querySelector(':scope > small');
    if (indicator) indicator.textContent = checked ? '入' : '切';
    if (cmd === 'tenpaiAuto') {
      const label = notation.text(status.tenpaiAutoPaused ? t('聴牌オート 一時停止中') : t('聴牌オート'));
      button.setAttribute('aria-label', label);
      button.title = label;
      if (indicator) button.querySelector('span').textContent = status.tenpaiAutoPaused ? t('一時停止') : t('オート');
    }
  }
}
