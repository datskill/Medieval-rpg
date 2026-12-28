import { isValidSave, newSave, type Save } from './engine/progression';

const KEY = 'medieval-rpg-prototype';
const HELP_KEY = 'medieval-rpg-aide-vue';

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function write(key: string, value: unknown) {
  // Navigation privée ou stockage plein : la partie continue en mémoire.
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* rien à faire */ }
}

const loaded = read(KEY);
export const store: { save: Save } = { save: isValidSave(loaded) ? loaded : newSave() };
export const persist = () => write(KEY, store.save);
export function resetSave() { store.save = newSave(); persist(); }
export const helpSeen = () => read(HELP_KEY) === true;
export const markHelpSeen = () => write(HELP_KEY, true);
