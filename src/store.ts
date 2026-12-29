import { isValidJourney, newChapter, newJourney, upgradeSave, type Journey } from './engine/journey';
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

/** Deux parties séparées : le chapitre 1, et l'exploration libre du prototype. */
export type Slot = 'histoire' | 'libre';
const SLOT_KEY: Record<Slot, string> = { histoire: 'medieval-rpg-chapitre1', libre: JOURNEY_KEY };
const load = (slot: Slot): Journey | null => { const j = read(SLOT_KEY[slot]); return isValidJourney(j) ? upgradeSave(j) : null; };
export const saves: Record<Slot, Journey | null> = { histoire: load('histoire'), libre: load('libre') };

/** Partie en cours. */
export const travel: { journey: Journey | null; slot: Slot } = { journey: null, slot: 'histoire' };
export function openSlot(slot: Slot) { travel.slot = slot; travel.journey = saves[slot]; }
export function persistJourney() { saves[travel.slot] = travel.journey; write(SLOT_KEY[travel.slot], travel.journey); }
export function startFree() { travel.slot = 'libre'; travel.journey = newJourney(); persistJourney(); }
export function startChapter(...hero: Parameters<typeof newChapter>) { travel.slot = 'histoire'; travel.journey = newChapter(...hero); persistJourney(); }

export const travelHelpSeen = () => read(`${HELP_KEY}-voyage`) === true;
export const markTravelHelpSeen = () => write(`${HELP_KEY}-voyage`, true);
export const helpSeen = () => read(HELP_KEY) === true;
export const markHelpSeen = () => write(HELP_KEY, true);
