import {
  baseOf, BASES, BATCH, canWear, gearTotals, gearValue, makeGear, PRICE, REMEDIES, REMEDY_IDS, rollBonuses, TIER_LEVEL, UNIQUE, usefulBonuses, type Cost, type GearBase, type Material,
} from './gear';
import { bagSlotsUsed, RULES, type Journey } from './journey';
import { heroMaxHp, heroPower, heroStats } from './progression';
import type { BonusId, Gear, GearSlot, Hero, RaceId, Rarity, RemedyId } from './types';

const members = (j: Journey, race: RaceId) => j.party.filter((h) => h.race === race).length;

// ---------- Bonus d'artisanat des races, cumulés par personnage ----------

export const CRAFT = { dwarf: 0.2, imp: 0.2, fairy: 0.25, human: 0.15 };
/** Chance d'obtenir la rareté au-dessus : nains sur le métal, lutins sur le reste. */
export const upgradeChance = (j: Journey, b: GearBase) => (b.metal ? members(j, 'nain') * CRAFT.dwarf : members(j, 'lutin') * CRAFT.imp);
export const extraRemedyChance = (j: Journey) => members(j, 'fee') * CRAFT.fairy;
/** Un sang-de-géant ramasse un minerai ou une peau de plus. */
export const heavyHands = (j: Journey) => members(j, 'geant');

export const buyPrice = (j: Journey, value: number) => Math.max(1, Math.round(value * 2 * (1 - CRAFT.human * members(j, 'humain'))));
export const sellPrice = (j: Journey, value: number) => Math.max(1, Math.floor(value * 0.6 * (1 + CRAFT.human * members(j, 'humain'))));

// ---------- Matériaux : le sac et le coffre servent ensemble ----------

export const owned = (j: Journey, m: Material) => (j.bag[m] ?? 0) + (j.chest[m] ?? 0);
export const canPay = (j: Journey, cost: Cost, coins = 0) => j.coins >= coins && (Object.entries(cost) as [Material, number][]).every(([m, n]) => owned(j, m) >= n);
export function pay(j: Journey, cost: Cost, coins = 0) {
  j.coins -= coins;
  for (const [m, n] of Object.entries(cost) as [Material, number][]) {
    const fromBag = Math.min(n, j.bag[m] ?? 0);
    for (const [store, q] of [[j.bag, fromBag], [j.chest, n - fromBag]] as const) {
      if (!q) continue;
      store[m] = store[m]! - q;
      if (!store[m]) delete store[m];
    }
  }
}

// ---------- Équipement ----------

/** Range un objet dans le sac, ou au coffre s'il est plein. */
export function stow(j: Journey, g: Gear) {
  if (bagSlotsUsed(j.bag) + j.gear.length < RULES.bagSlots) j.gear.push(g); else j.gearChest.push(g);
}
/** Équipe un objet du sac ; l'ancien prend sa place. */
export function wear(j: Journey, hero: Hero, uid: string): boolean {
  const i = j.gear.findIndex((g) => g.uid === uid);
  if (i < 0 || !canWear(hero, baseOf(j.gear[i]))) return false;
  const [g] = j.gear.splice(i, 1);
  const slot = baseOf(g).slot;
  const old = hero.gear?.[slot];
  hero.gear = { ...hero.gear, [slot]: g };
  if (old) j.gear.push(old);
  return true;
}
export function takeOff(j: Journey, hero: Hero, slot: GearSlot): boolean {
  const g = hero.gear?.[slot];
  if (!g) return false;
  const rest = { ...hero.gear };
  delete rest[slot];
  hero.gear = rest;
  stow(j, g);
  return true;
}
export function moveGear(j: Journey, uid: string, to: 'coffre' | 'sac') {
  const [from, dest] = to === 'coffre' ? [j.gear, j.gearChest] : [j.gearChest, j.gear];
  const i = from.findIndex((g) => g.uid === uid);
  if (i < 0 || (to === 'sac' && bagSlotsUsed(j.bag) + j.gear.length >= RULES.bagSlots)) return;
  dest.push(...from.splice(i, 1));
}

/** Un objet trouvé ou vendu : utile à quelqu'un de l'équipe, bonus au hasard. */
export function randomGear(j: Journey, tier: 1 | 2 | 3, rng: () => number, odds: [uncommon: number, rare: number], floor: Rarity = 0): Gear {
  // Pas d'objet rare en début de partie, même par chance.
  const rare = j.party[0].level < 3 ? 0 : odds[1];
  const pool = BASES.filter((b) => b.tier === Math.min(tier, b.slot === 'accessoire' ? 2 : 3) && j.party.some((h) => canWear(h, b)));
  const base = pool[Math.floor(rng() * pool.length)];
  const fans = j.party.filter((h) => canWear(h, base));
  const owner = fans[Math.floor(rng() * fans.length)];
  const r = rng();
  const rarity = Math.max(floor, r < rare ? 2 : r < odds[0] + rare ? 1 : 0) as Rarity;
  return makeGear(base.id, rarity, rollBonuses(rarity, rng, [], usefulBonuses(owner.classId)));
}

export interface Delta { text: string; score: number }
/** Ce que change un objet par rapport à celui qui est porté. */
export function compare(hero: Hero, g: Gear): Delta {
  const next: Hero = { ...hero, gear: { ...hero.gear, [baseOf(g).slot]: g } };
  const a = heroStats(hero), b = heroStats(next), ta = gearTotals(hero), tb = gearTotals(next);
  const parts: string[] = [];
  const add = (name: string, d: number, pct = false) => {
    const v = pct ? Math.round(d * 100) : Math.round(d * 10) / 10;
    if (v) parts.push(`${name} ${v > 0 ? '+' : ''}${String(v).replace('.', ',')}${pct ? ' %' : ''}`);
  };
  add('Force', b.force - a.force); add('Adresse', b.adresse - a.adresse); add('Esprit', b.esprit - a.esprit);
  add('PV', heroMaxHp(next) - heroMaxHp(hero));
  add('Dégâts', tb.degats - ta.degats, true); add('Soins', tb.soins - ta.soins, true); add('Protection', tb.garde - ta.garde, true);
  // Note grossière, seulement pour la couleur et le tri.
  const score = (heroPower(next) - heroPower(hero)) * 6 + (heroMaxHp(next) - heroMaxHp(hero))
    + (tb.degats - ta.degats) * 100 + (tb.soins - ta.soins) * (hero.classId === 'herboriste' ? 100 : 5) + (tb.garde - ta.garde) * 120;
  return { text: parts.join(', ') || 'Aucun changement', score };
}
/** Le personnage à qui l'objet profite le plus. */
export function bestFor(j: Journey, g: Gear): { hero: Hero; delta: Delta } | null {
  const list = j.party.filter((h) => canWear(h, baseOf(g))).map((hero) => ({ hero, delta: compare(hero, g) }));
  return list.sort((x, y) => y.delta.score - x.delta.score)[0] ?? null;
}

// ---------- Forge ----------

/** Le rare reste hors de portée tant que personne n'a vu de larme de drac. */
export const rareKnown = (j: Journey) => !!j.larmeSeen;
export const topRarity = (j: Journey): Rarity => (rareKnown(j) ? 2 : 1);

const scaled = (cost: Cost, k: number): Cost => Object.fromEntries(Object.entries(cost).map(([m, n]) => [m, m === 'perle' ? n : n * k]));
export interface Quote { cost: Cost; coins: number }
/** Peu commun : un éclat d'argent. Rare : une larme de drac en plus. */
const keys = (rarity: Rarity): Cost => ({ ...(rarity >= 1 && { argent: 1 }), ...(rarity >= 2 && { larme: 1 }) });
/** Prix pour fabriquer à une rareté donnée : plus de matière, et surtout les matériaux uniques. */
export const craftQuote = (b: GearBase, rarity: Rarity): Quote => ({ cost: { ...scaled(b.cost, rarity + 1), ...keys(rarity) }, coins: [2, 4, 8][b.tier - 1] * (rarity + 1) });
/** Prix pour monter d'une rareté : une fabrication commune et le matériau unique. */
export const upgradeQuote = (g: Gear): Quote => ({ cost: { ...scaled(Object.fromEntries(Object.entries(baseOf(g).cost).filter(([m]) => m !== 'perle')), 1), ...(g.rarity === 0 ? { argent: 1 } : { larme: 1 }) }, coins: [2, 4, 8][baseOf(g).tier - 1] });

export interface Crafted { gear: Gear; lucky: 'rarete' | 'economie' | null }
export const levelFits = (j: Journey, b: GearBase) => j.party[0].level >= TIER_LEVEL[b.tier];
const validPicks = (picks: BonusId[], n: number) => picks.length === n && new Set(picks).size === n;

export function craft(j: Journey, baseId: string, rarity: Rarity, picks: BonusId[], rng: () => number, pool?: BonusId[]): Crafted | null {
  const b = BASES.find((x) => x.id === baseId)!;
  const q = craftQuote(b, rarity);
  if (rarity > topRarity(j) || !levelFits(j, b) || !validPicks(picks, rarity) || !canPay(j, q.cost, q.coins)) return null;
  pay(j, q.cost, q.coins);
  let lucky: Crafted['lucky'] = null;
  let bonuses = picks;
  if (rng() < upgradeChance(j, b)) {
    if (rarity < topRarity(j)) { lucky = 'rarete'; bonuses = rollBonuses(rarity + 1, rng, picks, pool); }
    else {
      // Rareté déjà au plus haut : le savoir-faire économise la moitié des matériaux.
      lucky = 'economie';
      for (const [m, n] of Object.entries(q.cost) as [Material, number][]) if (Math.floor(n / 2)) j.chest[m] = (j.chest[m] ?? 0) + Math.floor(n / 2);
    }
  }
  const gear = makeGear(baseId, bonuses.length as Rarity, bonuses);
  stow(j, gear);
  return { gear, lucky };
}

/** Tout ce que possède l'équipe : porté, puis sac. */
export const allGear = (j: Journey): { gear: Gear; owner: Hero | null }[] => [
  ...j.party.flatMap((h) => Object.values(h.gear ?? {}).filter((g): g is Gear => !!g).map((gear) => ({ gear, owner: h }))),
  ...j.gear.map((gear) => ({ gear, owner: null })),
];
export function upgrade(j: Journey, uid: string, pick: BonusId): boolean {
  const g = allGear(j).find((x) => x.gear.uid === uid)?.gear;
  if (!g || g.rarity >= 2 || g.bonuses.includes(pick)) return false;
  const q = upgradeQuote(g);
  if (!canPay(j, q.cost, q.coins)) return false;
  pay(j, q.cost, q.coins);
  g.bonuses = [...g.bonuses, pick];
  g.rarity = (g.rarity + 1) as Rarity;
  return true;
}

// ---------- Marché ----------

export interface Stall { gear: Gear[]; goods: Partial<Record<Material, number>> }
export function newStall(j: Journey, rng: () => number): Stall {
  const lv = j.party[0].level;
  const tier = lv >= 6 ? 3 : lv >= 3 ? 2 : 1;
  const goods: Stall['goods'] = { fer: 2 + Math.floor(rng() * 3) };
  const others: Material[] = ['sauge', 'racine', 'peau', 'croc', 'etoffe'];
  for (let i = 0; i < 2; i++) goods[others.splice(Math.floor(rng() * others.length), 1)[0]] = 2 + Math.floor(rng() * 3);
  return { gear: Array.from({ length: 4 }, () => randomGear(j, tier, rng, [0.35, 0.08])), goods };
}
export function buyGear(j: Journey, uid: string): boolean {
  const i = j.stall.gear.findIndex((g) => g.uid === uid);
  if (i < 0) return false;
  const p = buyPrice(j, gearValue(j.stall.gear[i]));
  if (j.coins < p) return false;
  j.coins -= p;
  stow(j, j.stall.gear.splice(i, 1)[0]);
  return true;
}
export function sellGear(j: Journey, uid: string): boolean {
  const i = j.gear.findIndex((g) => g.uid === uid);
  if (i < 0) return false;
  j.coins += sellPrice(j, gearValue(j.gear.splice(i, 1)[0]));
  return true;
}
export function buyMaterial(j: Journey, m: Material): boolean {
  const p = buyPrice(j, PRICE[m]);
  if (!j.stall.goods[m] || j.coins < p) return false;
  j.coins -= p;
  if (!--j.stall.goods[m]!) delete j.stall.goods[m];
  j.bag[m] = (j.bag[m] ?? 0) + 1;
  return true;
}
export function sellMaterial(j: Journey, m: Material, n = 1): boolean {
  if (UNIQUE.has(m) || n < 1 || (j.bag[m] ?? 0) < n) return false;
  j.coins += sellPrice(j, PRICE[m]) * n;
  j.bag[m]! -= n;
  if (!j.bag[m]) delete j.bag[m];
  return true;
}

// ---------- Herboristerie ----------

export function brew(j: Journey, id: RemedyId, rng: () => number): number {
  const { cost } = REMEDIES[id];
  if (!canPay(j, cost)) return 0;
  pay(j, cost);
  const n = BATCH + (rng() < extraRemedyChance(j) ? 1 : 0);
  j.remedies[id] = (j.remedies[id] ?? 0) + n;
  return n;
}
export const remedyCount = (j: Journey) => REMEDY_IDS.reduce((n, id) => n + (j.remedies[id] ?? 0), 0);
