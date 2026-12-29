import { MONSTERS, RACES, CLASSES, MAX_LEVEL } from './data';
import { FARM, ITEMS, NODES, regionAt, START, type ItemId, type Point, type RegionId, type Spawn, type Zone } from './map';
import { MINE_NODES } from './mine';
import { createHero, createParty, heroMaxHp, levelUp } from './progression';
import { isBase, starterGear } from './gear';
import { heavyHands, newStall, randomGear, stow, type Stall } from './town';
import { isValidStory, newStory, type Story } from './story';
import type { CombatState, Fight, Gender, Hero, MonsterId, PartyCondition, RaceId, RemedyId, Gear } from './types';

/** Réglages du voyage, à ajuster pendant les tests. */
export const RULES = {
  fatigueFight: 8, fatigueRegion: 5, fatigueFlee: 5,
  mealFatigue: 10, mealHeal: 0.3, mealsPerTrip: 3,
  campFatigue: 30, campFloor: 30, campHeal: 0.5,
  innPrice: 6, rationPrice: 1, startCoins: 20, startRations: 15,
  bagSlots: 100, stack: 99, defeatLoss: 0.1,
};

export type Dish = 'potage' | 'gibier';
export type Drink = 'hypocras' | 'cervoise';
export const DISHES: Record<Dish, { name: string; text: string }> = {
  potage: { name: 'Potage', text: '+5 % de PV' }, gibier: { name: 'Gibier', text: '+5 % de dégâts' },
};
export const DRINKS: Record<Drink, { name: string; text: string }> = {
  hypocras: { name: 'Hypocras', text: '+5 % de soins' }, cervoise: { name: 'Cervoise', text: 'Combats moins fatigants' },
};

export type Bag = Partial<Record<ItemId, number>>;
export interface Journey {
  version: 1;
  party: Hero[];
  /** Expérience totale. Les niveaux ne sont validés qu'à l'auberge. */
  xp: number;
  coins: number;
  rations: number;
  fatigue: number;
  hp: Record<string, number>;
  dish: Dish | null;
  drink: Drink | null;
  bag: Bag;
  chest: Bag;
  pos: Point;
  /** Absent : le pays. */
  zone?: Zone;
  /** Remis à zéro à chaque nuit. */
  trip: { meals: number; camped: boolean; regions: RegionId[]; defeated: string[]; gathered: string[]; fights: number };
  nights: number;
  finished: boolean;
  /** Équipement non porté, dans le sac puis au coffre. */
  gear: Gear[];
  gearChest: Gear[];
  remedies: Partial<Record<RemedyId, number>>;
  /** Étal du marché, renouvelé chaque nuit. */
  stall: Stall;
  /** Une larme de drac a déjà été trouvée : la forge peut faire du rare. */
  larmeSeen?: boolean;
  /** Absent en exploration libre. */
  story?: Story;
}

const freshTrip = (): Journey['trip'] => ({ meals: 0, camped: false, regions: ['bourg'], defeated: [], gathered: [], fights: 0 });

export function newJourney(party = createParty()): Journey {
  const j: Journey = {
    version: 1, party, xp: 0, coins: RULES.startCoins, rations: RULES.startRations, fatigue: 0,
    hp: Object.fromEntries(party.map((h) => [h.id, heroMaxHp(h)])),
    dish: null, drink: null, bag: {}, chest: {}, pos: { ...START }, trip: freshTrip(), nights: 0, finished: false,
    gear: [], gearChest: [], remedies: {}, stall: { gear: [], goods: {} },
  };
  return j;
}

/** Nouvelle partie du chapitre 1 : un héros seul, sans métier, devant la ferme. */
export function newChapter(name: string, race: RaceId, gender: Gender): Journey {
  const j = newJourney([createHero('heros', name, race, 'paysan', gender)]);
  return { ...j, coins: 8, rations: 6, pos: { ...FARM }, story: newStory() };
}

/** Le héros vient d'apprendre son métier : équipement de base, et le marché ouvre. */
export function outfit(j: Journey) {
  j.party[0].gear = starterGear(j.party[0].classId);
  j.hp[j.party[0].id] = maxHpOf(j, j.party[0]);
  j.stall = newStall(j, Math.random);
}

/** Complète une partie commencée avant l'arrivée de l'équipement. */
export function upgradeSave(j: Journey): Journey {
  j.gear ??= []; j.gearChest ??= []; j.remedies ??= {};
  if (j.story) {
    j.story.side ??= {};
    // « fin » était la dernière étape de la version précédente.
    if (j.story.stage === 'fin') { j.story.stage = 'passeur'; j.story.queue = []; }
    for (const h of j.party) if (!h.gear) h.gear = starterGear(h.classId);
  }
  j.stall ??= j.story && j.party[0].classId !== 'paysan' ? newStall(j, Math.random) : { gear: [], goods: {} };
  return j;
}

/** Un compagnon rejoint l'équipe, au niveau du héros et en pleine forme. */
export function recruit(j: Journey, id: string) {
  const mate = createParty().find((h) => h.id === id);
  if (!mate || j.party.some((h) => h.id === id) || j.party.length >= 4) return;
  while (mate.level < j.party[0].level) levelUp(mate);
  mate.gear = starterGear(mate.classId);
  j.party.push(mate);
  j.hp[id] = maxHpOf(j, mate);
}

export function isValidJourney(x: unknown): x is Journey {
  const j = x as Journey;
  const nums = [j?.xp, j?.coins, j?.rations, j?.fatigue, j?.nights, j?.pos?.x, j?.pos?.y];
  const gearOk = (g: unknown) => !g || (Array.isArray(g) && g.every((x: Gear) => isBase(x?.base) && Array.isArray(x.bonuses)));
  return !!j && gearOk(j.gear) && gearOk(j.gearChest) && j.version === 1 && nums.every((n) => Number.isFinite(n)) && !!j.bag && !!j.chest && !!j.hp && !!j.trip
    && Array.isArray(j.trip.defeated) && Array.isArray(j.trip.gathered) && Array.isArray(j.trip.regions)
    && Array.isArray(j.party) && j.party.length >= 1 && j.party.length <= 4
    && (!j.story || isValidStory(j.story))
    && j.party.every((h) => !!CLASSES[h?.classId] && gearOk(Object.values(h.gear ?? {})) && !!RACES[h.race] && h.level >= 1 && h.level <= MAX_LEVEL
      && Array.isArray(h.slots) && h.slots.every((id) => !!h.ranks?.[id]));
}

// ---------- Expérience ----------

/** Expérience totale pour atteindre un niveau : 50, 150, 300... */
export const xpFor = (level: number) => 25 * level * (level - 1);
export function levelFor(xp: number): number {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpFor(l + 1)) l++;
  return l;
}
/** Niveaux gagnés qui attendent une nuit à l'auberge. */
export const pendingLevels = (j: Journey) => Math.max(0, levelFor(j.xp) - j.party[0].level);

// ---------- Fatigue et PV ----------

/** Part des PV maximum perdue à cause de la fatigue. */
export function fatiguePenalty(fatigue: number): number {
  return fatigue >= 100 ? 0.4 : fatigue >= 75 ? 0.25 : fatigue >= 50 ? 0.1 : 0;
}
export const maxHpMult = (j: Journey) => (1 - fatiguePenalty(j.fatigue)) * (j.dish === 'potage' ? 1.05 : 1);
export const maxHpOf = (j: Journey, h: Hero) => Math.round(heroMaxHp(h) * maxHpMult(j));

function clampHp(j: Journey) {
  for (const h of j.party) j.hp[h.id] = Math.max(1, Math.min(maxHpOf(j, h), Math.round(j.hp[h.id] ?? 1)));
}
function addFatigue(j: Journey, n: number) {
  j.fatigue = Math.max(0, Math.min(100, j.fatigue + n));
  clampHp(j);
}
function healAll(j: Journey, part: number) {
  for (const h of j.party) j.hp[h.id] += maxHpOf(j, h) * part;
  clampHp(j);
}

export const condition = (j: Journey): PartyCondition => ({
  hp: { ...j.hp }, maxHp: maxHpMult(j), dealt: j.dish === 'gibier' ? 1.05 : 1, healing: j.drink === 'hypocras' ? 1.05 : 1, remedies: { ...j.remedies },
});

/** Première entrée dans une région depuis la dernière nuit : le voyage fatigue. */
export function enterRegion(j: Journey, region: RegionId): boolean {
  if (j.trip.regions.includes(region)) return false;
  j.trip.regions.push(region);
  addFatigue(j, RULES.fatigueRegion);
  return true;
}

// ---------- Repos ----------

/** Un repas : une ration par personne, deux pour un sang-de-géant. */
export const mealCost = (j: Journey) => j.party.reduce((n, h) => n + (h.race === 'geant' ? 2 : 1), 0);

export function mealBlocker(j: Journey): string | null {
  if (j.trip.meals >= RULES.mealsPerTrip) return 'Plus de repas possible avant la prochaine nuit';
  if (j.rations < mealCost(j)) return `Il faut ${mealCost(j)} rations`;
  return null;
}
export function eat(j: Journey): boolean {
  if (mealBlocker(j)) return false;
  j.rations -= mealCost(j);
  j.trip.meals++;
  addFatigue(j, -RULES.mealFatigue);
  healAll(j, RULES.mealHeal);
  return true;
}

export function campBlocker(j: Journey): string | null {
  if (regionAt(j.pos.y, j.zone) === 'bourg') return "L'auberge est tout près";
  if (j.trip.camped) return 'Un seul bivouac par sortie';
  if (j.rations < mealCost(j)) return `Il faut ${mealCost(j)} rations`;
  return null;
}
export function camp(j: Journey): boolean {
  if (campBlocker(j)) return false;
  j.rations -= mealCost(j);
  j.trip.camped = true;
  addFatigue(j, -Math.max(0, Math.min(RULES.campFatigue, j.fatigue - RULES.campFloor)));
  healAll(j, RULES.campHeal);
  return true;
}

/** Fin de la nuit : tout le monde est remis sur pied, le monde se repeuple. Renvoie les niveaux gagnés. */
function wakeUp(j: Journey): number {
  const gained = pendingLevels(j);
  for (let i = 0; i < gained; i++) j.party.forEach(levelUp);
  j.fatigue = 0;
  j.trip = freshTrip();
  j.nights++;
  if (j.story && j.party[0].classId !== 'paysan') j.stall = newStall(j, Math.random);
  for (const h of j.party) j.hp[h.id] = maxHpOf(j, h);
  return gained;
}

export function sleepAtInn(j: Journey, dish: Dish, drink: Drink): number | null {
  if (j.coins < RULES.innPrice) return null;
  j.coins -= RULES.innPrice;
  j.dish = dish;
  j.drink = drink;
  return wakeUp(j);
}
/** Gratuit, sans repas : on ne reste jamais bloqué faute d'argent. */
export function sleepInStable(j: Journey): number {
  j.dish = j.drink = null;
  return wakeUp(j);
}

export function buyRations(j: Journey, n: number): boolean {
  if (j.coins < n * RULES.rationPrice) return false;
  j.coins -= n * RULES.rationPrice;
  j.rations += n;
  return true;
}

// ---------- Sac et coffre ----------

export const bagSlotsUsed = (bag: Bag) => Object.values(bag).reduce((n, q) => n + Math.ceil(q / RULES.stack), 0);

/** Ajoute au sac ; ce qui dépasse part au coffre. */
export function addItem(j: Journey, id: ItemId, n: number) {
  if (id === 'larme' && n > 0) j.larmeSeen = true;
  for (let i = 0; i < n; i++) {
    const next = { ...j.bag, [id]: (j.bag[id] ?? 0) + 1 };
    if (bagSlotsUsed(next) + j.gear.length <= RULES.bagSlots) j.bag = next;
    else j.chest[id] = (j.chest[id] ?? 0) + 1;
  }
}
/** Déplace toute une pile dans un sens ou dans l'autre. */
export function moveItem(j: Journey, id: ItemId, to: 'coffre' | 'sac') {
  if (to === 'coffre') {
    j.chest[id] = (j.chest[id] ?? 0) + (j.bag[id] ?? 0);
    delete j.bag[id];
  } else {
    const n = j.chest[id] ?? 0;
    delete j.chest[id];
    addItem(j, id, n);
  }
}
export const storeAll = (j: Journey) => (Object.keys(j.bag) as ItemId[]).forEach((id) => moveItem(j, id, 'coffre'));

export function gather(j: Journey, nodeId: string, rng: () => number): { item: ItemId; n: number; silver: boolean } | null {
  const node = [...NODES, ...MINE_NODES].find((x) => x.id === nodeId);
  if (!node || j.trip.gathered.includes(nodeId)) return null;
  j.trip.gathered.push(nodeId);
  const n = 1 + Math.floor(rng() * 3) + (node.item === 'fer' ? heavyHands(j) : 0);
  addItem(j, node.item, n);
  // Le pays cache une vieille mine d'argent : il en reste dans la roche.
  const silver = !!j.story && node.item === 'fer' && rng() < 0.2;
  if (silver) addItem(j, 'argent', 1);
  return { item: node.item, n, silver };
}

// ---------- Combats ----------

/** Réglage par composition : un adversaire seul doit être plus coriace. */
const GROUPS: Record<string, [hp: number, power: number]> = {
  loup: [2, 1.3], quintaine: [1, 1], 'loup,loup': [1.6, 1.15], routier: [2.5, 1.7], 'loup,loup,loup': [1.5, 1.15], noye: [2.8, 1.7], 'routier,loup': [1.75, 1.45],
  'routier,routier': [1.65, 1.5], 'noye,loup,loup': [1.5, 1.25], 'routier,noye': [1.7, 1.4], 'routier,loup,routier': [1.5, 1.3],
  'noye,noye,routier': [1.6, 1.35], 'noye,noye': [1.5, 0.72], 'arbaletrier,routier': [1.7, 1.45], 'routier,arbaletrier,loup': [1.5, 1.12],
  'routier,chef,arbaletrier': [1.4, 1.0], 'routier,chef': [1.6, 1.12], drac: [2.0, 0.84],
};
/** Une petite équipe affronte des monstres moins robustes. */
const PARTY_SCALE: Record<number, [hp: number, power: number]> = { 1: [0.34, 0.7], 2: [0.47, 0.95], 3: [0.74, 1.02], 4: [1, 1] };

/** Dans l'histoire, l'équipe est équipée : les groupes de haut niveau montent plus vite. */
export const GEARED = { from: 4, hp: 0.35, power: 0.68, xp: 0.18 };
export function spawnFight(s: Spawn, partySize = 4, story = false): Fight {
  const base = GROUPS[s.monsters.join(',')];
  const scale = PARTY_SCALE[partySize];
  const over = story ? Math.max(0, s.level - GEARED.from) : 0;
  const hp = base[0] * scale[0] * (1 + GEARED.hp * over), power = base[1] * scale[1] * (1 + GEARED.power * over);
  return { title: s.title, monsters: s.monsters, hp: hp * (1 + 0.13 * (s.level - 1)), power: power * (1 + 0.1 * (s.level - 1)) };
}

const LOOT: Record<MonsterId, { items: [ItemId, number][]; coins: [number, number]; xp: number }> = {
  loup: { items: [['peau', 0.6], ['croc', 0.4]], coins: [0, 1], xp: 9 },
  routier: { items: [['etoffe', 0.8], ['argent', 0.2]], coins: [3, 7], xp: 18 },
  quintaine: { items: [], coins: [0, 0], xp: 0 },
  noye: { items: [['vase', 0.5], ['perle', 0.35]], coins: [1, 3], xp: 20 },
  arbaletrier: { items: [['etoffe', 0.6], ['fer', 0.3], ['argent', 0.2]], coins: [3, 7], xp: 18 },
  chef: { items: [['argent', 1]], coins: [22, 30], xp: 40 },
  drac: { items: [['larme', 1], ['perle', 1]], coins: [0, 0], xp: 60 },
};

export interface Reward { xp: number; coins: number; items: Bag; levels: number; gear: Gear[] }

function settle(j: Journey, s: CombatState) {
  for (const h of s.heroes) j.hp[h.id] = Math.max(1, h.hp);
  j.trip.fights++;
  for (const [id, n] of Object.entries(s.remedies.used) as [RemedyId, number][]) {
    j.remedies[id] = (j.remedies[id] ?? 0) - n;
    if (j.remedies[id]! <= 0) delete j.remedies[id];
  }
}

/** Un humain dans l'équipe : +10 % d'expérience. */
export const xpGain = (j: Journey, xp: number) => Math.round(xp * (j.party.some((h) => h.race === 'humain') ? 1.1 : 1));

export function winFight(j: Journey, spawn: Spawn, s: CombatState, rng: () => number): Reward {
  const before = pendingLevels(j);
  settle(j, s);
  addFatigue(j, j.drink === 'cervoise' ? RULES.fatigueFight - 2 : RULES.fatigueFight);
  j.trip.defeated.push(spawn.id);
  const luck = j.party.some((h) => h.race === 'lutin') ? 0.1 : 0;
  const r: Reward = { xp: 0, coins: 0, items: {}, levels: 0, gear: [] };
  for (const m of spawn.monsters) {
    const l = LOOT[m];
    r.xp += Math.round(l.xp * (1 + (j.story && spawn.level > GEARED.from ? GEARED.xp : 0.45) * (spawn.level - 1)));
    r.coins += l.coins[0] + Math.floor(rng() * (l.coins[1] - l.coins[0] + 1));
    for (const [id, chance] of l.items) if ((j.story || id !== 'argent') && rng() < chance + luck) r.items[id] = (r.items[id] ?? 0) + 1;
  }
  // Une fois le drac vaincu, sa peine reste dans l'eau : les noyés en portent parfois une larme.
  if (j.story && j.larmeSeen && spawn.monsters.includes('noye') && rng() < 0.12 + luck) r.items.larme = 1;
  if (r.items.peau) r.items.peau += heavyHands(j);
  // L'équipement n'existe que dans l'histoire. Les combats du récit en donnent toujours.
  if (j.story && j.party[0].classId !== 'paysan') {
    const told = spawn.id.startsWith('histoire-');
    if (told || rng() < 0.22 + luck) {
      const g = randomGear(j, spawn.level >= 6 ? 3 : spawn.level >= 3 ? 2 : 1, rng, [0.32, 0.08], /lames|chef|drac/.test(spawn.id) ? 1 : 0);
      stow(j, g);
      r.gear.push(g);
    }
  }
  r.xp = xpGain(j, r.xp);
  j.xp += r.xp;
  j.coins += r.coins;
  for (const [id, n] of Object.entries(r.items)) addItem(j, id as ItemId, n);
  if (spawn.boss) j.finished = true;
  r.levels = pendingLevels(j) - before;
  return r;
}

export function fleeFight(j: Journey, s: CombatState) {
  settle(j, s);
  addFatigue(j, RULES.fatigueFlee);
}

/** Défaite : réveil à l'auberge, avec un peu d'argent en moins. */
export function loseFight(j: Journey, s?: CombatState): { lost: number; levels: number } {
  if (s) settle(j, s);
  const lost = Math.floor(j.coins * RULES.defeatLoss);
  j.coins -= lost;
  j.pos = { ...START };
  delete j.zone;
  return { lost, levels: sleepInStable(j) };
}

export const itemLine = (bag: Bag) => (Object.entries(bag) as [ItemId, number][]).map(([id, n]) => `${ITEMS[id].name}${n > 1 ? ` x${n}` : ''}`).join(', ');
export const groupName = (list: MonsterId[]) => [...new Set(list)].map((m) => {
  const n = list.filter((x) => x === m).length;
  return `${n > 1 ? `${n} x ` : ''}${MONSTERS[m].name}`;
}).join(', ');
