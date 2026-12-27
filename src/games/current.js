import { createBook } from './book.js';
import { title, setup, book, template } from './views/common.js';
import * as classic from './views/classic.js';
import * as illustrated from './views/illustrated.js';
import * as authoredSetup from './views/setup.js';
import * as artwork from './views/artwork.js';

const templates = { classic, illustrated, artwork };
const home = templates[template(title)];
const room = setup.layout ? authoredSetup : templates[template(setup)];
export const { pickerHTML, installBook } = createBook(templates[template(book)].book, book.layout && authoredSetup.pickerLayout);
export const { titleHTML } = home;
export const { lineupHTML } = room;
let detachTitle;

export function installTitle(foyer, concise) {
  detachTitle?.();
  detachTitle = home.installTitle?.(foyer, concise);
}

export function releaseTitle() {
  detachTitle?.();
  detachTitle = undefined;
}

export function selectionHTML(rules, seats, playerName, step) {
  releaseTitle();
  return room.selectionHTML(rules, seats, playerName, step);
}

export { profileHTML } from './profile.js';
export { supportsSanma, supportsYonma } from './views/common.js';
export { ruleSummary } from './room.js';
export { validSeats, drawSeats } from './content.js';
export { themeButtons, applyTheme } from './themes.js';
export { installMusicSettings, musicChoices } from './music-settings.js';
export { clearDialogue, resetDialogue, showDialogue, showWinDialogue } from './dialogue.js';
import './views/classic.css';
import './shared.css';
import './views/illustrated-table.css';
import './views/illustrated.css';
import './views/artwork.css';
import './dialogue.css';
import './catalog.css';
