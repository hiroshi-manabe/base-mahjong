import { iconStates } from './icon-roles.js';

// Equal specificity keeps the state priority explicit. A missing state
// inherits the next applicable image, including selected during a press.
const stateSelector = {
  normal: '',
  selected: ':where([aria-pressed="true"], [aria-checked="true"], [aria-selected="true"], label:has(input:checked))',
  pressed: ':where(button:active, label:active)',
  disabled: ':where(:disabled, [aria-disabled="true"])',
};

async function rulesFor(role, art, button, decode) {
  if (typeof art === 'string') art = { normal: art };
  if (!art?.normal) return '';
  const mask = art.mode === 'mask';
  if (mask && !CSS.supports('mask-image','url("mask")')) return '';
  const glyph = '.icon[data-icon="' + CSS.escape(role) + '"]';
  const host = 'button[data-icon-button]:has(> ' + glyph + ')';
  const target = button ? host : glyph;
  const states = await Promise.all(iconStates.map(async state => {
    if (!art[state]) return '';
    const when = stateSelector[state];
    const selector = button ? host + when : when + ' ' + glyph;
    try {
      const image = await decode(art[state], undefined, mask);
      return selector + ' { --ui-icon: ' + image + '; }';
    } catch {
      console.warn('Unavailable UI icon', role, button ? 'button' : 'glyph', state);
      return '';
    }
  }));
  // Keep the original SVG if the default image for this layer fails.
  if (!states[0]) return '';
  const draw = mask ? 'background: currentColor; mask: var(--ui-icon) center / contain no-repeat;'
    : 'background: var(--ui-icon) center / contain no-repeat;';
  return states.join('\n') + (button ? `
    ${target} {
      background: transparent var(--ui-icon) center / contain no-repeat border-box !important;
      border-color: transparent !important;
      border-radius: 0 !important;
      box-shadow: none !important;
    }
    ${target} > .icon::before, ${target} > .icon > svg { display: none !important; }` : `
    ${target} > svg { display: none; }
    ${target}::before {
      content: ""; display: block; width: 100%; height: 100%;
      pointer-events: none; ${draw}
    }`);
}

// Match newly rendered controls and changes of role (mute, rotate,
// fullscreen) without attaching listeners to the controls themselves.
export async function installIcons(icons, decode) {
  if (!icons) return;
  const rules = await Promise.all(Object.entries(icons).flatMap(([role, art]) => [
    rulesFor(role, art, false, decode),
    rulesFor(role, art.button, true, decode),
  ]));
  const style = document.createElement('style');
  style.media = '(forced-colors: none)';
  style.textContent = rules.join('\n');
  document.head.append(style);
}
