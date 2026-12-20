// Select one game at build time. Its foyer controls the title, navigation and
// play-button layout. Common controllers only depend on commands and slots.
export { titleHTML, selectionHTML, ruleSummary, pickerHTML, lineupHTML, profileHTML } from '#game/foyer.js';
export { validSeats, drawSeats } from '#game/free-play.js';
export { themeButtons, applyTheme } from '#game/themes.js';
export { installMusicSettings, musicChoices } from '#game/music-settings.js';
export { clearDialogue, resetDialogue, showDialogue, showWinDialogue } from '#game/dialogue.js';
import '#game/dialogue.css';
