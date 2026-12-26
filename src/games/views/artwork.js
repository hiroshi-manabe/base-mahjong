import { homeHelp } from '../../display.js';
import { escape } from '../../table.js';
import { game } from '../catalog.js';
import { modeAction, modeLinks, statusHTML, titleStatus } from '../mode-links.js';
import { title, image, toolbar } from './common.js';

// Buttons remain native, even when their labels are painted into the background.
// They use the same command dispatch, focus and resume checks as other templates.
const nav = { book: game.rosterTitle, stats: '成績', help: '遊び方', yaku: '役一覧', credits: 'クレジット' };

export function titleHTML(resume) {
  return `<div class="art-home">${toolbar('moon-bar')}
    <div class="art-stage"${resume !== null ? ` data-resume="${escape(resume)}"` : ''}></div>
    <footer></footer>${homeHelp()}</div>`;
}

function controlHTML(control, primary, canResume, canvas) {
  const { command, label, theme, images = {} } = control;
  const status = command === 'mode' && titleStatus(control.modeId,control.entry);
  const action = command === 'mode' ? modeAction(control.modeId, control.entry, undefined, status) :
    command === 'book' ? 'data-guest-book' : command === 'theme' ?
    `data-theme="${escape(theme)}" aria-pressed="${theme === document.body.dataset.cloth}"` :
    `data-cmd="${command}"`;
  const attrs = command === 'quick' ? ` data-format="${control.format}"` : command === 'resume' && !canResume ? ' disabled' : '';
  const graphics = Object.entries(images).map(([state, path]) =>
    `<img alt="" data-state="${state}" draggable="false" src="${image(path)}">`).join('');
  const cls = primary === command ? ' class="salon-gold"' : '';
  const style = canvas ? ' style="' + ['left', 'top', 'width', 'height'].map((key, i) =>
    `${key}:${control.rect[i] * 100 / canvas[i % 2]}%`).join(';') + '"' : '';
  return `<button ${action}${cls}${style}${attrs} aria-label="${escape(status ? label+'　'+status.label : label)}">
    ${graphics}<span>${escape(label)}</span>${statusHTML(status)}</button>`;
}

function render(stage, footer, spec) {
  const canResume = stage.hasAttribute('data-resume');
  const primary = canResume ? 'resume' : 'choose';
  // The Level 1 viewer removes all executable modes. In this case leave
  // the text fallback active so no painted link appears to be actionable.
  const controls = spec.controls.filter(c => c.command !== 'mode' || game.modes?.some(m=>m.id===c.modeId));
  const commands = new Set(controls.map(c => c.command));
  const [w,h] = spec.canvas;
  stage.innerHTML = `<h1>${escape(game.title)}</h1>
    <div class="art-canvas" style="--ratio:${w/h}">
      <img src="${image(spec.background)}" alt="" class="art-background" draggable="false">
      ${controls.map(control => controlHTML(control, primary, canResume, spec.canvas)).join('')}
    </div>`;
  const links = canResume ? { resume: 'つづきから', ...nav } : nav;
  footer.innerHTML = (canResume ? `<small>${escape(stage.dataset.resume)}</small>` : '') +
    modeLinks('title', undefined, controls) +
    Object.entries(links).filter(([command]) => !commands.has(command)).map(([command, label]) =>
      controlHTML({ command, label }, primary, canResume)).join('');
  return controls.length === spec.controls.length;
}

// Rebuild only for a change of artwork, not every resize. On a very narrow
// screen keep the commands and let the browser lay them out as text buttons.
export function installTitle(foyer) {
  const stage = foyer.querySelector('.art-stage');
  const footer = foyer.querySelector('.art-home footer');
  let current;
  const fit = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    const spec = title.portrait && innerHeight > innerWidth ? title.portrait : title.landscape;
    if (current !== spec) {
      const focused = document.activeElement;
      const restore = stage.contains(focused) || footer.contains(focused);
      current = spec;
      stage.classList.remove('art-ready');
      const complete = render(stage, footer, spec);
      if (restore) {
        const same = [...foyer.querySelectorAll('button')].find(b => focused.dataset.modeId
          ? b.dataset.modeId === focused.dataset.modeId && b.dataset.entry === focused.dataset.entry
          : b.getAttribute('aria-label') === focused.getAttribute('aria-label'));
        (same || foyer.querySelector('.salon-gold')).focus({ preventScroll: true });
      }
      // A missing, undecoded or invalid label must never leave an invisible target.
      const canvas = stage.querySelector('.art-canvas');
      Promise.all([...canvas.querySelectorAll('img')].map(img => img.decode())).then(() => {
        if (complete && stage.contains(canvas)) stage.classList.add('art-ready');
      }).catch(() => {}); // The accessible text layout is visible by default.
    }
    const scale = Math.min(width / spec.canvas[0], height / spec.canvas[1]);
    stage.classList.toggle('art-small', spec.controls.some(({ rect }) => Math.min(...rect.slice(2)) * scale < 32));
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(stage);
  return () => observer.disconnect();
}
