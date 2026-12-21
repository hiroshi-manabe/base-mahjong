import { moon } from './catalog.js';
import * as base from './base/foyer.js';
import * as tsukikage from './tsukikage/foyer.js';

export const { installBook, titleHTML, selectionHTML, pickerHTML, lineupHTML, profileHTML } = moon ? tsukikage : base;
export { ruleSummary } from './room.js';
export { validSeats, drawSeats } from './content.js';
export { themeButtons, applyTheme } from './themes.js';
export { installMusicSettings, musicChoices } from './music-settings.js';
export { clearDialogue, resetDialogue, showDialogue, showWinDialogue } from './dialogue.js';
import './dialogue.css';
import './catalog.css';
