import { t } from '../../i18n/index.js';
import { homeHelp } from '../../display.js';
import { escape } from '../../table.js';
import { game } from '../catalog.js';
import { modeAction, modeLinks, statusHTML, titleStatus } from '../mode-links.js';
import { title, image, toolbar } from './common.js';

// The toolbar stays accessible even on pages whose illustration fills the screen.
const nav = { ...(game.replay?.enabled && {replay:t('牌譜')}), book: game.rosterTitle, stats: t('成績'), help: t('遊び方'), yaku: t('役一覧'), credits: t('クレジット') };
const placement = (rect, canvas) => ['left','top','width','height'].map((prop,i) =>
  `${prop}:${rect[i] * 100 / canvas[i%2]}%`).join(';');

export function titleHTML(resume) {
  const stage = `<div class="art-stage"${resume !== null ? ` data-resume="${escape(resume)}"` : ''}></div>`;
  const bar = toolbar('moon-bar');
  const links = `<footer></footer>${homeHelp()}`;
  if (![title.landscape,title.portrait].some(spec=>spec?.tools || spec?.pages?.some(page=>page.tools)))
    return `<div class="art-home">${bar}${stage}${links}</div>`;
  return `<div class="art-home">${stage}<div class="art-drawer" id="art-drawer">
    <button data-fold>${t('閉じる')}</button>${bar}${links}</div></div>`;
}

function controlHTML(control, primary, canResume, canvas) {
  const { command, label, theme, images = {}, rect, paint } = control;
  const status = command === 'mode' && titleStatus(control.modeId,control.entry);
  const action = command === 'mode' ? modeAction(control.modeId, control.entry, undefined, status) :
    command === 'page' ? `data-page="${control.target}"` :
    command === 'book' ? 'data-guest-book' : command === 'theme' ?
    `data-theme="${escape(theme)}" aria-pressed="${theme === document.body.dataset.cloth}"` :
    `data-cmd="${command}"`;
  const attrs = command === 'quick' ? ` data-format="${control.format}"` : command === 'resume' && !canResume ? ' disabled' : '';
  const offset = paint ? ` style="${placement([paint[0]-rect[0], paint[1]-rect[1], ...paint.slice(2)],rect.slice(2))}"` : '';
  const graphics = Object.entries(images).map(([state, path]) =>
    `<img alt="" data-state="${state}" draggable="false" src="${image(path)}"${offset}>`).join('');
  const cls = primary === control ? ' class="salon-gold"' : '';
  const style = canvas ? ` style="${placement(rect,canvas)}"` : '';
  return `<button ${action}${cls}${style}${attrs} aria-label="${escape(status ? label+'　'+status.label : label)}">
    ${graphics}<span>${escape(label)}</span>${statusHTML(status)}</button>`;
}

function render(stage, footer, spec, view) {
  const canResume = stage.hasAttribute('data-resume');
  // Removed executable modes must leave no phantom targets in a Level 1 study.
  const controls = view.controls.filter(c => c.command !== 'mode' || game.modes?.some(m=>m.id===c.modeId));
  const commands = new Set(controls.map(c => c.command));
  const primary = (canResume && controls.find(c=>c.command==='resume')) ||
    controls.find(c=>c.command==='choose') || controls.find(c=>c.command!=='resume');
  const { canvas } = spec;
  const tools = view.tools ?? spec.tools;
  const layers = view.layers ?? [];
  stage.innerHTML = `<h1>${escape(game.title)}</h1>
    <div class="art-canvas" data-view="${view.id ?? 'home'}"${layers.some(l=>l.bleed) ? ' data-bleed' : ''} style="--ratio:${canvas[0]/canvas[1]}">
      <img src="${image(view.background)}" alt="" class="art-background" draggable="false">
      ${layers.map(l=>`<img class="art-layer" style="${placement(l.rect,canvas)};rotate:${l.angle ?? 0}deg" alt="" draggable="false" src="${image(l.image)}">`).join('')}
      ${controls.map(control => controlHTML(control, primary, canResume, canvas)).join('')}
      ${tools ? `<button data-fold aria-expanded="false" aria-controls="art-drawer" aria-label="${t('メニュー')}" style="${placement(tools,canvas)}">☰</button>` : ''}
    </div>`;
  const links = canResume ? { resume: t('つづきから'), ...nav } : nav;
  footer.innerHTML = (canResume ? `<small>${escape(stage.dataset.resume)}</small>` : '') +
    modeLinks('title', undefined, controls) +
    Object.entries(links).filter(([command]) => !commands.has(command)).map(([command, label]) =>
      controlHTML({ command, label }, primary, canResume)).join('');
  // A removed mode baked into a background must not look actionable.
  const complete = view.controls.every(c=>controls.includes(c) || c.images?.normal);
  return { complete, items:[...layers,...controls] };
}

// Animate the native button and its painting together so the hit box always
// follows a moving label. No script or state model is supplied by the work.
function enter(canvas, items) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const elements = canvas.querySelectorAll(':scope > .art-layer,:scope > button:not([data-fold])');
  items.forEach(({enter,rect},i) => {
    if (!enter) return;
    const [dx,dy] = enter.from;
    elements[i].animate([{opacity:0,translate:`${dx*100/rect[2]}% ${dy*100/rect[3]}%`},
      {opacity:1,translate:'0% 0%'}], {duration:enter.ms,delay:enter.delay ?? 0,fill:'backwards',easing:'ease-out'});
  });
}

export function installTitle(foyer, concise) {
  const home = foyer.querySelector('.art-home');
  const stage = home.querySelector('.art-stage');
  const footer = home.querySelector('footer');
  const drawer = home.querySelector('.art-drawer');
  const owner = new AbortController();
  const {signal} = owner;
  let current, active, request = 0;
  const trail = [];
  function fold(open) {
    home.toggleAttribute('data-open',open);
    stage.inert = open;
    const toggle = stage.querySelector('[data-fold]');
    toggle?.setAttribute('aria-expanded',String(open));
    (open ? drawer.querySelector('[data-fold]') : toggle)?.focus({preventScroll:true});
  }
  function size() {
    const scale = Math.min(stage.clientWidth/current.canvas[0],stage.clientHeight/current.canvas[1]);
    const tools = active.tools ?? current.tools;
    stage.classList.toggle('art-small',[...active.controls.map(c=>c.rect),...(tools ? [tools] : [])]
      .some(r=>Math.min(r[2],r[3])*scale < 32));
  }
  // Decode new pages offscreen. Keep the current page usable until its
  // replacement is ready. A failure always leaves labelled text controls.
  function show(view, change = false) {
    const id = ++request;
    const next = stage.cloneNode(false), links = footer.cloneNode(false);
    const {complete,items} = render(next,links,current,view);
    const canvas = next.querySelector('.art-canvas');
    const commit = () => {
      const focused = document.activeElement;
      const restore = home.contains(focused) || change;
      active = view;
      home.toggleAttribute('data-full',!!(view.tools ?? current.tools));
      home.removeAttribute('data-open');
      stage.inert = false;
      stage.classList.remove('art-ready');
      stage.replaceChildren(...next.childNodes);
      footer.replaceChildren(...links.childNodes);
      size();
      if (restore) {
        const same = [...home.querySelectorAll('button:enabled')].find(b =>
          b.getClientRects().length && b.getAttribute('aria-label') && b.getAttribute('aria-label')===focused.getAttribute('aria-label'));
        (same || stage.querySelector('.salon-gold')).focus({preventScroll:true});
      }
    };
    if (!change) commit();
    Promise.all([...canvas.querySelectorAll('img')].map(img=>img.decode())).then(()=>complete,()=>false).then(ok=>{
      if (signal.aborted || request !== id) return;
      if (change) commit();
      if (!ok) return;
      stage.classList.add('art-ready');
      if (!concise && !stage.classList.contains('art-small')) enter(canvas,items);
    });
  }
  function fit() {
    const spec = title.portrait && innerHeight > innerWidth ? title.portrait : title.landscape;
    if (current === spec) return size();
    current = spec;
    trail.length = 0;
    show(current.pages?.find(p=>p.id===active?.id) ?? current);
  }
  function go(key) {
    const view = key==='home' ? current : current.pages.find(p=>p.id===key);
    if (view===current) trail.length=0;
    else if (trail.includes(view)) trail.length=trail.indexOf(view);
    else trail.push(active);
    show(view,true);
  }
  home.addEventListener('click',e=>{
    const button = e.target.closest('button');
    if (button?.hasAttribute('data-fold')) fold(!stage.inert);
    if (button?.dataset.page) go(button.dataset.page);
  },{signal});
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || document.querySelector('dialog[open]') || !home.isConnected) return;
    if (stage.inert) fold(false);
    else if (active!==current) show(trail.pop() ?? current,true);
  },{signal});
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(stage);
  return () => { owner.abort(); observer.disconnect(); };
}
