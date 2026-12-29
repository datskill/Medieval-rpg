import { gearTotals, IRON } from './gear';
import { CLASSES, ENCOUNTERS, MAX_LEVEL, MAX_RANK, RACES } from './data';
import type { ClassId, Gender, Hero, RaceId, Stat, Stats } from './types';

const BASE_MAIN = 10;
const BASE_OTHER = 6;

export function createHero(id: string, name: string, race: RaceId, classId: ClassId, gender?: Gender): Hero {
  const [a, b] = CLASSES[classId].spells;
  return { id, name, gender, race, classId, level: 1, points: 0, ranks: { [a.id]: 1, [b.id]: 1 }, slots: [a.id, b.id] };
}

/** Les quatre compagnons du chapitre 1. */
export function createParty(): Hero[] {
  return [
    createHero('aubree', 'Aubrée', 'geant', 'sergent', 'f'),
    createHero('gaucelm', 'Gaucelm', 'nain', 'louvetier', 'm'),
    createHero('melisende', 'Mélisende', 'fee', 'herboriste', 'f'),
    createHero('peirol', 'Peirol', 'lutin', 'jongleur', 'm'),
  ];
}

export function heroStats(hero: Hero): Stats {
  const main = CLASSES[hero.classId].stat;
  const bonus = RACES[hero.race].bonus;
  const value = (s: Stat) => {
    const raw = s === main ? BASE_MAIN + 2 * (hero.level - 1) : BASE_OTHER + (hero.level - 1);
    return Math.round(raw * (1 + bonus[s]) * 10) / 10;
  };
  const g = gearTotals(hero);
  // Le fer brûle les sang-fées : leur Esprit en souffre.
  const burn = hero.race === 'fee' && !!hero.gear?.tenue && IRON.has(hero.gear.tenue.base) ? 0.9 : 1;
  const total = (s: Stat, k = 1) => Math.max(1, Math.round((value(s) * k + g[s]) * 10) / 10);
  return { force: total('force'), adresse: total('adresse'), esprit: total('esprit', burn) };
}

export function heroPower(hero: Hero): number {
  return heroStats(hero)[CLASSES[hero.classId].stat];
}

export function heroMaxHp(hero: Hero): number {
  return Math.round(CLASSES[hero.classId].hp * (1 + 0.05 * (hero.level - 1)) * (1 + RACES[hero.race].hpBonus)) + gearTotals(hero).pv;
}

export function affinity(race: RaceId, classId: ClassId): { label: string; bonus: number; stat: Stat } {
  const stat = CLASSES[classId].stat;
  const bonus = RACES[race].bonus[stat];
  const label = bonus >= 0.2 ? 'Excellente' : bonus > 0 ? 'Bonne' : bonus === 0 ? 'Neutre' : bonus > -0.2 ? 'Faible' : 'Mauvaise';
  return { label, bonus, stat };
}

export function levelUp(hero: Hero): boolean {
  if (hero.level >= MAX_LEVEL) return false;
  hero.level++;
  hero.points++;
  return true;
}

export function canInvest(hero: Hero, spellId: string): boolean {
  return hero.points > 0 && (hero.ranks[spellId] ?? 0) < MAX_RANK;
}

/** Dépense un point : apprend le sort, ou l'améliore d'un rang. */
export function invest(hero: Hero, spellId: string): boolean {
  if (!CLASSES[hero.classId].spells.some((s) => s.id === spellId) || !canInvest(hero, spellId)) return false;
  hero.ranks[spellId] = (hero.ranks[spellId] ?? 0) + 1;
  hero.points--;
  return true;
}

/** Rend tous les points, gratuitement. */
export function respec(hero: Hero): void {
  const [a, b] = CLASSES[hero.classId].spells;
  hero.points = hero.level - 1;
  hero.ranks = { [a.id]: 1, [b.id]: 1 };
  hero.slots = [a.id, b.id];
}

/** Apprend un métier : les points déjà gagnés sont rendus. */
export function learnTrade(hero: Hero, classId: ClassId): void {
  hero.classId = classId;
  respec(hero);
}

/** Met un sort connu dans un emplacement ; échange si le sort est déjà dans l'autre. */
export function equip(hero: Hero, slot: 0 | 1, spellId: string): boolean {
  if (!hero.ranks[spellId]) return false;
  const other = slot === 0 ? 1 : 0;
  if (hero.slots[other] === spellId) hero.slots[other] = hero.slots[slot];
  hero.slots[slot] = spellId;
  return true;
}

export interface Save {
  version: 1;
  party: Hero[];
  /** Index de la prochaine rencontre ; égal à ENCOUNTERS.length une fois la série finie. */
  next: number;
}
export const newSave = (): Save => ({ version: 1, party: createParty(), next: 0 });

export function isValidSave(x: unknown): x is Save {
  const s = x as Save;
  return !!s && s.version === 1 && Number.isInteger(s.next) && s.next >= 0 && s.next <= ENCOUNTERS.length
    && Array.isArray(s.party) && s.party.length === 4
    && s.party.every((h) => h && !!CLASSES[h.classId] && !!RACES[h.race]
      && Number.isInteger(h.level) && h.level >= 1 && h.level <= MAX_LEVEL
      && Array.isArray(h.slots) && h.slots.every((id) => !!h.ranks?.[id]));
}
