import './scenario-panel.css';
import { escape } from '../table.js';
import { tile, tileName } from '../tiles.js';
import { clearLabel, objectiveLabel } from './challenges.js';
import { notation } from './current-notation.js';
import { scenarioDescription } from './scenario-info.js';

// Reuse the river shortcut's space even in the smallest landscape rail.
// The score panel, menu and this panel all still link to the rivers.
export function specialShortcut(rail, special, signal) {
  const original = rail.querySelector('[data-cmd=rivers]');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'rail-tool scenario-tool';
  button.dataset.cmd = 'scenario';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', special ? '特殊対局・課題を確認' : '課題を確認');
  button.innerHTML = special ? '<b>特殊</b><span>対局</span>' : '<b>課題</b><span>確認</span>';
  original.replaceWith(button);
  signal.addEventListener('abort', () => button.replaceWith(original), { once:true });
}

const mini = code => tile(code, { size:'mini' });
const row = (title, codes) => '<section><h4>'+escape(title)+'</h4><div class="scenario-tiles">' +
  (codes.length ? codes.map(mini).join('') : 'なし')+'</div></section>';

export function challengeNotice(stage, players, sanma, display) {
  if (!stage) return display;
  const details = [display?.details, display?.label && stage.title, clearLabel(stage),
    ...stage.objectives.map((o,i) => (i+1)+'．'+objectiveLabel(o,players,sanma,notation))];
  return {label:display?.label ?? stage.title, details:details.filter(Boolean).join('\n')};
}

export function scenarioHTML(state, spec, stage, players) {
  const data = state.scenario;
  const body = [];
  if (stage) {
    const goals = stage.objectives.map(o=>'<li>'+escape(objectiveLabel(o,players,state.rules?.sanma,notation))+'</li>');
    body.push('<h3>'+escape(stage.title)+'</h3><div><h4>'+clearLabel(stage)+'</h4><ol>'+goals.join('')+'</ol></div>');
  }
  if (spec && data) {

    for (const [id,hand] of Object.entries(data.hands))
      body.push(row(state.players[id].name+'　手の内',hand));
    for (const [id,waits] of Object.entries(data.waits))
      body.push(row(state.players[id].name+'　待ち（形のみ）',waits));
    if (data.next.length) body.push(row('次のツモ順（鳴き・交換で変化）',data.next));
    for (const [id,charge] of Object.entries(data.charges ?? {}))
      body.push('<p>'+escape(state.players[id].name)+'　能力残量 '+charge.balance+' / '+charge.capacity+'</p>');
    const power = data.charges?.[0];
    const swaps = state.actions.filter(a=>a.type === 'exchange');
    if (spec.exchange || power?.exchange) {
      const buttons = swaps.map(a=>'<button type="button" data-action="'+a.id+'" data-exchange="'+a.tile+
        '" aria-label="'+tileName(a.tile)+'を交換">'+mini(a.tile)+'</button>');
      const cost = power ? power.exchange+'消費' : '残り'+data.exchange+'回';
      body.push('<section><h4>次のツモ牌と交換　'+cost+'</h4>' +
        (swaps.length ? '交換する牌を選択（ツモ牌を除く）<div class="scenario-swaps">'+buttons.join('')+'</div>'
          : data.exchange ? escape(notation.text('立直前の通常ツモ1回につき1枚まで')) : power ? '残量不足' : '')+'</section>');
    }
    const redeal = state.actions.find(a=>a.type==='redeal');
    if (redeal) body.push('<details><summary>配り直し'+(power ? '　'+power.redeal+'消費' : '')+'</summary><p>今のツモ牌を残し、手の内の13枚を山と入れ替えます。元には戻せません。</p>' +
      '<button class="btn" data-action="'+redeal.id+'" data-redeal>13枚を配り直す</button></details>');
    if (!redeal && power?.redeal) body.push('<p>配り直し　'+power.redeal+'消費、鳴きのない最初のツモ時に1回まで</p>');
    if (!redeal && spec.redeal) body.push('<p>配り直し　'+(data.redeal?'鳴きのない最初のツモ時のみ':'使用済み')+'</p>');
  }
  if (spec) body.push('<p class="scenario-conditions">'+escape(notation.text(scenarioDescription(spec)))+'</p>');
  return '<div class="scenario-panel">'+body.join('')+'<button class="btn" data-cmd="rivers">捨て牌を見る</button></div>';
}
