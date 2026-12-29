import { isValidJourney, newJourney, type Journey } from './engine/journey';
import { isValidSave, newSave, type Save } from './engine/progression';

const KEY = 'medieval-rpg-prototype';
const JOURNEY_KEY = 'medieval-rpg-voyage';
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

const savedJourney = read(JOURNEY_KEY);
/** Partie d'exploration en cours, ou null s'il n'y en a pas. */
export const travel: { journey: Journey | null } = { journey: isValidJourney(savedJourney) ? savedJourney : null };
export const persistJourney = () => write(JOURNEY_KEY, travel.journey);
export function startJourney() { travel.journey = newJourney(); persistJourney(); }

export const travelHelpSeen = () => read(`${HELP_KEY}-voyage`) === true;
export const markTravelHelpSeen = () => write(`${HELP_KEY}-voyage`, true);
export const helpSeen = () => read(HELP_KEY) === true;
export const markHelpSeen = () => write(HELP_KEY, true);
