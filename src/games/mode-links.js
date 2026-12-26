import { escape } from '../table.js';
import { game } from './catalog.js';

// Plain buttons and painted controls use the same delegated command.
export function modeAction(modeId, entry, characterId) {
  const person = characterId ? ` data-character-id="${escape(characterId)}"` : '';
  return `data-cmd="mode" data-mode-id="${escape(modeId)}" data-entry="${escape(entry)}"${person}`;
}

export function modeLinks(screen, characterId, placed = []) {
  const buttons = [];
  const seen = new Set(placed.filter(c => c.command === 'mode').map(c => c.modeId + ':' + c.entry));
  function add(id, entry, label) {
    const key = id + ':' + entry;
    if (seen.has(key)) return;
    seen.add(key);
    buttons.push(`<button type="button" ${modeAction(id,entry,characterId)}>${escape(label)}</button>`);
  }
  for (const mode of game.modes ?? []) {
    for (const link of mode.links ?? [])
      if (link.screen === screen) add(mode.id, link.entry, link.label ?? mode.label);
  }
  // A title with different pictures per orientation should keep the same
  // entrances even when a picture lacks room for one of the buttons.
  const title = game.screens?.title;
  if (screen === 'title' && title?.template === 'artwork' && game.modes?.length) {
    for (const spec of [title.landscape, title.portrait])
      for (const c of spec?.controls ?? []) if (c.command === 'mode') add(c.modeId, c.entry, c.label);
  }
  return buttons.join('');
}
