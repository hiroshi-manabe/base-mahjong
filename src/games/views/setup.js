import { t } from '../../i18n/index.js';
import { icon } from '../../icons.js';
import { escape, lengths } from '../../table.js';
import { availability, avatar, cast, character } from '../content.js';
import { matchControls } from '../room.js';
import { opponentProfile } from '../profile.js';
import { seatPositions } from '../seating.js';
import { setup, book, rooms, roomTitle, seatLabel, caption, backdrop, toolbarTools } from './common.js';
import './setup.css';

function frame(layout, cls, contents, attrs='') {
  const { canvas:[w,h], accent='#ffdda0', tint='#243e4b', slant=false } = layout;
  const [pw,ph] = layout.portrait?.canvas || layout.canvas;
  return `<section class="${cls}" ${attrs} style="--seat-gap:${layout.seatGap === undefined ? '.55em' : layout.seatGap*100/w+'cqw'};--portrait-frame:${pw/ph};--tint:${tint};--accent:${accent};--frame:${w/h};--backdrop:${backdrop(setup.background)};--cut:${slant ? '10%' : '0%'}">
    <div class="setup-canvas">${contents}</div></section>`;
}

function rectStyle(rect, canvas, prefix) {
  return rect.map((n,i)=>`--${prefix}${'xywh'[i]}:${n*100/canvas[i%2]}%`).join(';');
}

function area(layout, key, html, attrs='', group) {
  const coords = (spec, prefix) => rectStyle((group ? spec[group] : spec)[key],spec.canvas,prefix);
  return `<div data-${layout === setup.layout ? 'setup' : 'book'}-part="${key}" ${attrs}
    style="${coords(layout,'slot-')};${layout.portrait ? coords(layout.portrait,'tall-') : ''}">${html}</div>`;
}

// One focusable button keeps its bounds through orientation changes. Only
// its visible plate and label switch between the two presentations.
function backButton(layout, onConditions) {
  const previous = layout.conditions && !onConditions;
  const cmd = previous ? 'conditions' : 'title';
  const label = previous ? t('条件に戻る') : t('タイトルへ');
  function paint(page, prefix) {
    const step = onConditions && page.conditions;
    const [x,y,w,h] = step?.back || page.back;
    const rect = step?.backPaint || (!step?.back && page.backPaint);
    if (!rect) return '';
    const [left,top,width,height] = rect;
    return rectStyle([left-x,top-y,width,height],[w,h],prefix);
  }
  const wide = paint(layout,'slot-');
  const tall = paint(layout.portrait || layout,'tall-');
  if (!wide && !tall) return `<button data-cmd="${cmd}">${label}</button>`;
  const when = wide && tall ? 'both' : wide ? 'landscape' : 'portrait';
  return `<button data-cmd="${cmd}" aria-label="${label}" title="${label}" data-back-icon="${when}">
    <span data-back-paint style="${wide};${tall}">${icon('door-open')}</span>
    <span data-back-label>${label}</span>
  </button>`;
}

function grid(layout, list, count) {
  const { columns=4, rows=3 } = layout;
  const blanks = '<i aria-hidden="true"></i>'.repeat(Math.max(0,columns*rows-count));
  return `<div class="setup-grid" style="--columns:${columns};--rows:${rows}">${list}${blanks}</div>`;
}

export function lineupHTML(seats, playerName) {
  return seatPositions(seats).map(label=>t(label)).map((position,i)=>{
    const person = i ? opponentProfile(seats[i],seats.length === 3) : character(seats[i]);
    const label = person ? caption(person,setup,!i) : t('ランダム');
    return `<button data-pick="${i}" aria-label="${position}　${!i ? t('アバター') + ' ' : ''}${label}${t('を変更')}">
      ${person ? avatar(person.id) : `<i>${icon('shuffle')}</i>`}
      ${seatLabel(position,i,playerName)}<strong>${label}</strong><small>${i ? 'CPU' : t('アバター')} ${icon('chevron-right')}</small>
    </button>`;
  }).join('');
}

export function selectionHTML(rules, seats, playerName, step) {
  const spec = setup.layout;
  const slot = (key, html, attrs) => area(spec,key,html,attrs);
  const lengthsHTML = rooms(rules).map(([key])=>
    `<label><input type="radio" name="length" value="${key}" aria-label="${lengths[key]}" ${rules.length === key ? 'checked' : ''}>
      ${lengths[key]}</label>`).join('');
  const lengthAttrs = `role="radiogroup" aria-label="${t('対局形式')}"`;
  if (spec.conditions && step !== 'seats') {
    const part = (key,html) => area(spec,key,html,'','conditions');
    const back = backButton(spec,true);
    return frame(spec,'seat-scene',
      slot('header',`<h1>${t('対局条件')}</h1>`+toolbarTools()) +
      part('panel','') +
      part('options',roomTitle(rules)+`<div class="condition-lengths" ${lengthAttrs}>${lengthsHTML}</div>`+matchControls(rules)) +
      (spec.conditions.back ? part('back',back) : slot('back',back)) + part('create',`<button data-cmd="seating">${t('配席へ')}</button>`),
      'data-step="conditions"');
  }
  let roster = '';
  if (spec.roster) {
    const people = cast.filter(p=>availability(p.id).opponent);
    const list = people.map(p=>`<button data-roster-id="${p.id}">${avatar(p.id)}<span>${escape(p.name)}</span></button>`).join('');
    roster = slot('roster',grid(spec,list,people.length),`aria-label="${t('対戦相手の候補')}" role="group"`);
  }
  return frame(spec,'seat-scene',
    slot('header',roomTitle(rules)+toolbarTools()) +
    slot('lengths',lengthsHTML,`${lengthAttrs}${spec.verticalLengths ? ' data-vertical' : ''}`) +
    slot('options',matchControls(rules)) +
    roster +
    slot('seats',lineupHTML(seats,playerName),`data-lineup data-columns="${Math.min(spec.seatColumns || 4,seats.length)}"`) +
    slot('shuffle',`<button data-shuffle>${icon('shuffle')}${t('シャッフル')}</button><button data-randomize>${t('ランダムに戻す')}</button>`) +
    slot('back',backButton(spec,false)) +
    slot('start',`<button data-cmd="sit">${t('対局開始')}</button>`),'data-step="seats"');
}

// Only the seat picker uses this layout. The gallery keeps its own navigation,
// voice controls and mode links even when it shares the same character cards.
export function pickerLayout({ isAvatar, list, count, random, detail, confirm, avatarHint, seatName }) {
  const spec = book.layout;
  return frame(spec,'cast-scene',
    area(spec,'grid', `<div class="setup-grid-tools">${avatarHint || `<strong>${t('{seat}の対局者',{seat:seatName})}</strong>`}${random}</div>
      ${grid(spec,list,count)}`) +
    area(spec,'detail',detail,'aria-live="polite"') +
    area(spec,'confirm',confirm),isAvatar ? 'data-avatar' : '');
}
