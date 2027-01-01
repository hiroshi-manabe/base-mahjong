import { t } from '../i18n/index.js';
import './transitions.css';
import { game } from './catalog.js';
import { registrations, region, settings } from './extensions.js';
import { publicScores, runExtension } from './extension-host.js';
import { avatar, character } from './content.js';
import { escape, lengths, openingTitle, format, selfName } from '../table.js';
import { dealSteps } from './transition-options.js';
import { wallPainter, wallSpec } from './wall.js';
import { cssURL } from './css-url.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const quiet = concise => concise || document.hidden || motion.matches;
let curtain, releaseBridge;

// A worker can take another frame to suspend, deal, or publish standings.
// Retain the closed cover only across this gap. Loading and failure screens
// must remain reachable even if no worker reply arrives.
function bridge(spec, parent) {
  releaseBridge?.();
  const panel = document.createElement('div');
  panel.className = 'transition-bridge';
  panel.setAttribute('aria-hidden','true');
  paint(panel,spec);
  parent.append(panel);
  const timer = setTimeout(clear,450);
  function clear() {
    clearTimeout(timer);
    panel.remove();
    releaseBridge = undefined;
  }
  releaseBridge = clear;
}

// A pending worker suspension owns the source controls even after the
// outgoing animation ends, including when transitions are disabled.
export function lockDeparture(signal) {
  const lock = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  for (const type of ['click','keydown','submit','pointerdown','cancel'])
    document.addEventListener(type, lock, { capture:true, signal });
}

function paint(el, spec) {
  if (spec.color) el.style.setProperty('--scene-color',spec.color);
  if (spec.image) el.style.setProperty('--scene-image',cssURL(spec.image));
}

function decorate(parent, signal, durationMs, data) {
  for (const entry of registrations('screen.transition')) {
    runExtension(entry, signal, local => {
      const layer = region(entry, local);
      layer.setAttribute('aria-hidden','true');
      parent.append(layer);
      return { context: { layer, data: Object.freeze(data), settings: settings() } };
    }, { durationMs });
  }
}

// The source stays live until the outgoing cover closes. No screenshot,
// cloned controls or view-transition snapshot of a hidden hand is needed.
function cover(name, part, ms, spec, then) {
  curtain?.abort();
  const owner = curtain = new AbortController();
  const { signal } = owner;
  const dialog = document.getElementById('dialog');
  const modal = dialog.open;
  const el = document.createElement('div');
  const closing = part === 'out';
  el.className = 'game-transition';
  el.dataset.transition = name;
  el.dataset.part = part;
  el.setAttribute('aria-hidden','true');
  paint(el, spec);
  const style = spec.motion ?? 'fade';
  el.dataset.motion = style;
  (modal ? dialog : document.body).append(el);

  const frames = {
    fade: [{ opacity: 0 }, { opacity: 1 }],
    split: [{ clipPath:'inset(50% 0 50%)' }, { clipPath:'inset(0% 0 0%)' }],
    wipe: [{ clipPath: closing ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' }, { clipPath:'inset(0 0% 0 0%)' }],
  }[style];
  // Bound foreground time even when the browser stops painting.
  const end = () => owner.abort();
  const timer = setTimeout(end, ms + 80);
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    el.remove();
    if (curtain === owner) curtain = undefined;
  }, { once:true });
  document.addEventListener('visibilitychange', end, { signal });
  motion.addEventListener('change', end, { signal });
  if (modal) dialog.addEventListener('close', () => { if (!dialog.open) end(); }, { signal });
  if (closing) {
    // Swallow a second activation, including Enter on a focused control.
    lockDeparture(signal);
  } else {
    for (const type of ['pointerdown','keydown'])
      document.addEventListener(type,end,{ capture:true, signal });
  }
  decorate(el,signal,ms,{ name, part, durationMs:ms });
  // Defer the destination until teardown has also cancelled the extension.
  if (then) signal.addEventListener('abort',() => {
    // Warm starts often need just a few frames for the worker. Avoid a
    // flash of the loading panel between the closed and opening covers.
    const loading = (name === 'start' || name === 'resume') && spec.inMs;
    if ((loading || ['advance','back','reselect'].includes(name)) && !quiet(false)) {
      // A modal kept open while saving sits above a document-level cover.
      bridge(spec, !loading && name !== 'advance' && dialog.open ? dialog : document.body);
    }
    then();
  },{ once:true });
  const finished = new Promise(resolve => signal.addEventListener('abort', () => resolve(), {once:true}));
  el.animate(closing ? frames : frames.reverse(), { duration:ms, fill:'both',
    easing: style==='fade' ? 'linear' : 'cubic-bezier(.52,.06,.24,1)' }).finished.then(end,end);
  return finished;
}

export function depart(name, concise, then) {
  const spec = game.transitions?.routes?.[name];
  if (!spec?.outMs || quiet(concise)) return then();
  cover(name,'out',spec.outMs,spec,then);
}

export function arrive(name, concise) {
  releaseBridge?.();
  curtain?.abort();
  const spec = game.transitions?.routes?.[name];
  if (spec?.inMs && !quiet(concise)) return cover(name,'in',spec.inMs,spec);
}

function seating(s, layout) {
  const people = layout === 'compass' ? s.players : [...s.players].sort((a,b) =>
    '東南西北'.indexOf(a.wind) - '東南西北'.indexOf(b.wind));
  const cards = people.map((p,i) => {
    const person = character(p.characterId);
    const nickname = selfName(p);
    return `<div class="deal-card" data-player="${p.id}" style="--i:${i}">
      ${avatar(p.characterId,'deal-portrait')}
      <b>${escape(p.wind)}</b><span data-font="name" dir="auto">${escape(nickname || person?.name || p.name)}</span>
      <small>${p.id === 0 ? (nickname ? t('自分') : t('あなた')) : 'CPU'}　${format(p.score)}</small></div>`;
  });
  return `<div class="deal-roster" data-layout="${layout}">
    <div class="deal-heading"><small>${lengths[s.rules.length]}</small>${t('対局開始')}</div>${cards.join('')}</div>`;
}

// A deal is a staged visibility mask, never a second shuffle or a change
// to the table model. Keep all 13 final slots in the layout from frame one.
function dealMask(s) {
  const table = document.getElementById('table');
  const felt = document.getElementById('felt');
  const wall = table.querySelector('.tiles-wall');
  const draw = wall && wallPainter(wall,game.table.wallOptions);
  return (counts, built, parallel = false) => {
    if (counts) table.dataset.dealt = counts[0];
    else delete table.dataset.dealt;
    const rows = [table.querySelector('#rack .hand'), ...s.players.slice(1).map(({ id }) =>
      felt.querySelector(`.opponent-hand[data-inspect-seat="${id}"] .concealed`))];
    for (const [id,row] of rows.entries()) {
      for (const [i,slot] of Array.from(row?.children ?? []).entries())
        slot.toggleAttribute('data-deal-hidden', !!counts && i >= counts[id]);
    }
    const hidden = counts ? 13 * s.players.length - counts.reduce((a,b) => a+b,0) : 0;
    draw?.({ remaining:s.remaining + hidden, dora:s.dora, replacements:0, players:s.players, built, parallel });
    if (!counts) delete felt.dataset.dealing;
    else felt.dataset.dealing = counts.join('/');
  };
}

// Host owns the complete beat, including Skip. Extensions cannot continue
// the match or change its outcome. The first hand alone introduces the cast.
export async function openHand(intro, s, note, first, session, entrance) {
  const config = game.transitions.opening;
  const seatsMs = first ? config.seatsMs ?? 0 : 0;
  const roundMs = config.roundMs ?? 1100;
  const dealMs = config.dealMs ?? 0;
  const owner = new AbortController();
  const {signal} = owner;
  const end = () => owner.abort();
  const skip = intro.querySelector('button');
  const table = document.getElementById('table');
  const mask = dealMs ? dealMask(s) : null;
  const active = document.activeElement;
  const protectedParts = [...table.children].filter(child => child !== intro && !child.inert);
  const data = { first, round:openingTitle(s), note, format:s.rules.length, players:publicScores(s.players, s.cpu) };
  function step(name, durationMs, html) {
    const beat = new AbortController();
    intro.dataset.step = name;
    intro.style.setProperty('--span',durationMs+'ms');
    for (const node of [...intro.children]) if (node !== skip) node.remove();
    intro.insertAdjacentHTML('afterbegin',html);
    decorate(intro,beat.signal,durationMs,{ ...data, name, part:'hold', durationMs });
    return beat;
  }
  function wait(ms, button) {
    if (signal.aborted) return;
    return new Promise(resolve => {
      const id = setTimeout(finish, ms);
      function finish() {
        clearTimeout(id);
        signal.removeEventListener('abort',finish);
        button?.removeEventListener('click',finish);
        resolve();
      }
      signal.addEventListener('abort',finish,{once:true});
      button?.addEventListener('click',finish,{once:true});
    });
  }
  try {
    if (session.aborted || quiet(false)) return;
    paint(intro,config);
    session.addEventListener('abort',end,{signal});
    document.addEventListener('visibilitychange',end,{signal});
    motion.addEventListener('change',end,{signal});
    skip.addEventListener('click',end,{signal});
    for (const child of protectedParts) child.inert = true;
    const none = Array(s.players.length).fill(0);
    const { stacks } = wallSpec(s.players.length);
    const build = config.buildWall && roundMs && mask && table.querySelector('.tiles-wall');
    mask?.(none,build ? 0 : stacks);
    if (entrance) {
      // Keep the correct backdrop behind the incoming wipe. Neither
      // the first packet nor a short introduction should expire under it.
      intro.replaceChildren(skip);
      intro.dataset.arriving = seatsMs ? 'seats' : 'table';
      await entrance;
      if (signal.aborted) return;
      delete intro.dataset.arriving;
    }
    if (seatsMs) {
      const beat = step('seats',seatsMs,seating(s,config.seats ?? 'compass'));
      let proceed;
      if (config.continueButton) {
        proceed = document.createElement('button');
        proceed.className = 'deal-continue';
        proceed.textContent = t('対局へ');
        intro.append(proceed);
      }
      await wait(seatsMs,proceed);
      if (proceed && document.activeElement === proceed) skip.focus({ preventScroll:true });
      beat.abort();
    }
    if (roundMs && !signal.aborted) {
      const onTable = config.round === 'table';
      intro.toggleAttribute('data-center-round',onTable);
      const beat = step('round',roundMs,onTable ? '' : `<div class="deal-round" data-layout="${config.round ?? 'badge'}">
        <small>${note || lengths[s.rules.length]}</small><strong>${escape(data.round)}</strong></div>`);
      if (build) {
        const start = performance.now();
        const parallel = config.buildWall === 'parallel';
        const steps = parallel ? 17 : 8;
        for (let i=1; i<=steps && !signal.aborted; i++) {
          mask(none, parallel ? i*4 : Math.round(stacks*i/steps), parallel);
          await wait(Math.max(0,start + roundMs*i/steps - performance.now()));
        }
      } else await wait(roundMs);
      beat.abort();
    }
    if (dealMs && !signal.aborted) {
      const beat = step('deal',dealMs,'');
      const start = performance.now();
      const steps = dealSteps(s.players.find(p => p.wind === '東').id, config.order, s.players.length);
      for (const [i,counts] of steps.entries()) {
        mask(counts);
        await wait(Math.max(0,start + dealMs * (i+1) / steps.length - performance.now()));
        if (signal.aborted) break;
      }
      beat.abort();
    }
    return !signal.aborted;
  } finally {
    end();
    mask?.(null);
    for (const child of protectedParts) child.inert = false;
    if (intro.contains(document.activeElement) && active?.isConnected) active.focus({preventScroll:true});
    intro.hidden = true;
    intro.replaceChildren();
    delete intro.dataset.arriving;
    delete intro.dataset.step;
    delete intro.dataset.centerRound;
    for (const prop of ['--scene-color','--scene-image','--span']) intro.style.removeProperty(prop);
  }
}
