import { createBook } from './book.js';
import { moon } from './catalog.js';
import * as base from './base/foyer.js';
import * as tsukikage from './tsukikage/foyer.js';

const foyer = moon ? tsukikage : base;
export const { titleHTML, selectionHTML, lineupHTML } = foyer;
export const { pickerHTML, installBook } = createBook(foyer.book);
export { profileHTML } from './profile.js';
export { ruleSummary } from './room.js';
export { validSeats, drawSeats } from './content.js';
export { themeButtons, applyTheme } from './themes.js';
export { installMusicSettings, musicChoices } from './music-settings.js';
export { clearDialogue, resetDialogue, showDialogue, showWinDialogue } from './dialogue.js';
// Shared theme controls follow Base's button defaults. Tsukikage
// customizes those controls and the shared player profile.
import './base/foyer.css';
import './shared.css';
import './tsukikage/table.css';
import './tsukikage/foyer.css';
import './dialogue.css';
import './catalog.css';
