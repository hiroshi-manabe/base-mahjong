import { t } from '../i18n/index.js';
import { cleanPlayerName, nameCharacters, normalizePlayerName, PLAYER_NAME_LIMIT } from '../player-name.js';
import { game } from './catalog.js';
import { avatar } from './content.js';
import { applyNameKey, keyboardPages, nameKeyboards, replaceLast } from './name-keyboard.js';
import { icon } from '../icons.js';
import { escape } from '../table.js';
import { positions } from './seating.js';
import './player-name-editor.css';

export function nameButton(value, compact = false) {
  const name = escape(value || t(positions[0]));
  return `<button type="button" data-edit-player-name aria-haspopup="dialog"
    class="${compact ? 'name-shortcut' : 'switch-row name-setting'}" aria-label="${t('プレイヤー名を変更')}　${name}">
    ${compact ? t('名前変更') : `<span>${t('プレイヤー名')}</span><bdi data-font="name">`+name+'</bdi>'}
    ${icon('chevron-right')}</button>`;
}

// A second native dialog preserves pending seat swaps and settings scroll.
// The grid never focuses an input. Only the explicit direct-entry path
// creates one, so the system keyboard can stay closed on touch devices.
export function editPlayerName(opener, value, save, avatarId) {
  const options = game.nameInput ?? { mode:'native' };
  const keyboard = nameKeyboards[options.layout ?? 'ja'];
  const labels = Object.fromEntries(Object.entries(keyboard).map(([key,v])=>[key,typeof v === 'string' ? t(v) : v]));
  const pages = options.mode === 'native' ? [] : keyboardPages(options);
  const editor = document.createElement('dialog');
  editor.className = 'name-editor';
  editor.setAttribute('aria-labelledby','name-label');
  editor.innerHTML = `<form>
    <div class="name-heading">
      ${avatar(avatarId)}
      <div class="name-title">
        <span id="name-label">${labels.heading}</span>
        <output></output>
        ${options.mode === 'hybrid' ? '<button type="button" data-name-toggle></button>' : ''}
      </div>
      <div class="name-draft"></div>
    </div>
    <p id="name-warning" role="alert"></p>
    ${pages.length ? `<div class="name-keyboard">
      <div class="name-pages" role="group" aria-label="${labels.scripts}">
        ${pages.map(p => `<button type="button" data-name-page="${p.id}">${p.label}</button>`).join('')}
      </div>
      <div class="name-keys" role="group" aria-label="${labels.keys}"></div>
      <div class="name-tools">
        <div class="name-modifiers"></div>
        <button type="button" data-name-space>${labels.space}</button>
        <button type="button" data-name-erase>${labels.erase}</button>
      </div>
    </div>` : ''}
    <p id="name-help" class="form-note">${labels.help}</p>
    <div class="name-actions">
      <button type="button" data-name-clear>${labels.clear}</button>
      <button type="button" class="btn" data-name-cancel>${labels.cancel}</button>
      <button type="submit" class="btn gold-btn">${labels.save}</button>
    </div>
  </form>`;
  const find = selector => editor.querySelector(selector);
  const toggle = find('[data-name-toggle]');
  const board = find('.name-keyboard');
  const keys = find('.name-keys');
  const draft = find('.name-draft');
  const warning = find('[role=alert]');
  const submit = find('[type=submit]');
  let page = pages[0], text = value ?? '', field, composing = false;

  function refresh() {
    const clean = cleanPlayerName(text);
    const parts = [...nameCharacters(field ? clean : text)];
    const invalid = clean !== normalizePlayerName(text);
    find('output').value = parts.length + ' / ' + PLAYER_NAME_LIMIT;
    warning.textContent = !invalid ? '' : parts.length > PLAYER_NAME_LIMIT ? labels.tooLong : labels.tooComplex;
    submit.disabled = invalid;
    if (toggle) toggle.disabled = invalid;
    if (field) {
      field.setAttribute('aria-invalid',String(invalid));
      return !invalid;
    }
    const full = parts.length >= PLAYER_NAME_LIMIT;
    const cells = draft.querySelectorAll('span');
    cells.forEach((cell,i) => {
      cell.textContent = parts[i] ?? '';
      cell.classList.toggle('next', i === parts.length);
    });
    keys.setAttribute('aria-disabled',String(full));
    find('[data-name-space]').disabled = full || !text;
    find('[data-name-erase]').disabled = !text;
    for (const modifier of page.modifiers ?? [])
      find('[data-name-modifier="'+modifier.id+'"]').disabled = !replaceLast(parts.at(-1),modifier);
    return true;
  }

  function showPage(next) {
    page = next;
    for (const tab of board.querySelectorAll('[data-name-page]'))
      tab.setAttribute('aria-pressed', String(tab.dataset.namePage === page.id));
    keys.style.setProperty('--columns',page.columns);
    keys.innerHTML = [...nameCharacters(page.keys)].map((key,i) =>
      `<button type="button" data-name-key="${escape(key)}" tabindex="${i ? -1 : 0}">${escape(key)}</button>`).join('');
    find('.name-modifiers').innerHTML = (page.modifiers ?? []).map(m =>
      `<button type="button" data-name-modifier="${m.id}" aria-label="${m.title}">${m.label}</button>`).join('');
    refresh();
  }

  function showGrid() {
    text = cleanPlayerName(text);
    field = null;
    if (toggle) toggle.textContent = labels.direct;
    board.hidden = false;
    draft.innerHTML = `<bdi class="name-cells" aria-live="polite" aria-atomic="true" data-font="name">
      ${'<span></span>'.repeat(PLAYER_NAME_LIMIT)}</bdi>`;
    showPage(page);
  }

  function showDirect() {
    if (toggle) toggle.textContent = labels.board;
    if (board) board.hidden = true;
    draft.innerHTML = `<input id="player-name" type="text" dir="auto" placeholder="${t(positions[0])}" autocomplete="off"
      spellcheck="false" autocapitalize="off" enterkeyhint="done" aria-labelledby="name-label"
      aria-describedby="name-help name-warning" data-font="name">`;
    field = find('input');
    field.value = text;
    // Do not count or rewrite text while the IME has an open composition.
    field.addEventListener('compositionstart',()=>{ composing = true; });
    field.addEventListener('input',e=>{
      if (!composing && !e.isComposing) { text = field.value; refresh(); }
    });
    field.addEventListener('compositionend',()=>{
      composing = false;
      text = field.value;
      refresh();
    });
    refresh();
  }

  function press(key) {
    text = applyNameKey(text,key);
    refresh();
  }
  board?.addEventListener('click',e=>{
    const button = e.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.namePage) showPage(pages.find(p=>p.id===data.namePage));
    if (data.nameModifier) press(page.modifiers.find(m=>m.id===data.nameModifier));
    if (data.nameKey) press(data.nameKey);
    if ('nameErase' in data) press('erase');
    if ('nameSpace' in data) press(' ');
  });
  // One Tab stop per page. Arrow keys move in the visible grid.
  keys?.addEventListener('focusin',e=>{
    for (const item of keys.children) item.tabIndex = item === e.target ? 0 : -1;
  });
  editor.addEventListener('keydown',e=>{
    if (field || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      press('erase');
    }
    if (!e.target.hasAttribute('data-name-key')) return;
    const delta = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-page.columns, ArrowDown:page.columns }[e.key];
    if (!delta) return;
    e.preventDefault();
    const index = Array.prototype.indexOf.call(keys.children,e.target);
    keys.children[index+delta]?.focus();
  });
  toggle?.addEventListener('click',()=>{
    if (composing) return;
    if (field) { showGrid(); keys.firstElementChild.focus(); }
    else { showDirect(); field.focus(); }
  });
  find('[data-name-clear]').addEventListener('click',()=>{
    text = '';
    if (field) field.value = '';
    refresh();
    (field ?? keys.firstElementChild).focus();
  });
  find('[data-name-cancel]').addEventListener('click',()=>editor.close());
  find('form').addEventListener('submit',e=>{
    e.preventDefault();
    if (composing) return;
    if (field) text = field.value;
    if (!refresh()) return;
    save(normalizePlayerName(text));
    editor.close();
  });
  editor.addEventListener('close',()=>editor.remove(),{once:true});
  opener.closest('dialog').append(editor);
  opener.focus({preventScroll:true});
  if (pages.length) showGrid();
  else showDirect();
  editor.showModal();
  if (field) field.select();
  else keys.firstElementChild.focus();
}
