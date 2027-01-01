// Vite emits only the selected games' built-in languages, loaded on demand.
import { messages } from './catalog.js';
export const loadMessages = async id => messages(id);
