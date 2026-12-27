import { escape } from '../table.js';
import { game } from './catalog.js';
import { modeKey } from './roster.js';

// Resolve only an explicitly registered scalar. Save data cannot supply
// markup, asset paths or a route. A broken save leaves the normal entrance.
export function titleStatus(id,entry) {
  const status = game.modes?.find(m=>m.id===id)?.titleStatus;
  if (!status || entry !== status.entry) return;
  try {
    const saved = JSON.parse(localStorage.getItem(modeKey(game,id)));
    if (saved?.version !== 1 || !Object.hasOwn(saved.progress,status.key)) return;
    return status.states.find(row=>row.value===saved.progress[status.key]);
  } catch { return; }
}

export function statusHTML(status) {
  if (!status) return '';
  const icon = status.image ? `<img alt="" src="${escape(import.meta.env.BASE_URL + status.image)}">` : '';
  return `<small class="mode-status">${icon}${escape(status.label)}</small>`;
}

// Plain buttons and painted controls use the same delegated command.
export function modeAction(modeId, entry, characterId, status) {
  const route = status?.entry ? ` data-route-entry="${escape(status.entry)}"` : '';
  const person = characterId ? ` data-character-id="${escape(characterId)}"` : '';
  return `data-cmd="mode" data-mode-id="${escape(modeId)}" data-entry="${escape(entry)}"${route}${person}`;
}

export function modeLinks(screen, characterId, placed = []) {
  const buttons = [];
  const seen = new Set(placed.filter(c => c.command === 'mode').map(c => c.modeId + ':' + c.entry));
  function add(id, entry, label) {
    const key = id + ':' + entry;
    if (seen.has(key)) return;
    seen.add(key);
    const status = screen === 'title' && titleStatus(id,entry);
    buttons.push(`<button type="button" ${modeAction(id,entry,characterId,status)}>${escape(label)}${statusHTML(status)}</button>`);
  }
  for (const mode of game.modes ?? []) {
    for (const link of mode.links ?? [])
      if (link.screen === screen) add(mode.id, link.entry, link.label ?? mode.label);
  }
  // A title with different pictures per orientation should keep the same
  // entrances even when a picture lacks room for one of the buttons.
  const title = game.screens?.title;
  if (screen === 'title' && title?.template === 'artwork' && game.modes?.length) {
    for (const spec of [title.landscape, title.portrait]) {
      for (const view of [spec, ...(spec?.pages ?? [])])
        for (const c of view?.controls ?? []) if (c.command === 'mode' && game.modes.some(m=>m.id===c.modeId)) add(c.modeId, c.entry, c.label);
    }
  }
  return buttons.join('');
}
