import { CLASSES } from './data';
import type { BonusId, ClassId, Gear, GearSlot, Hero, Rarity, RemedyId, Stat, Targeting } from './types';

export type Material = 'sauge' | 'racine' | 'vase' | 'fer' | 'peau' | 'croc' | 'etoffe' | 'perle' | 'argent' | 'larme';
/** Matériau unique exigé par chaque rareté : un seul par pièce, introuvable au marché. */
export const KEY_MATERIAL: Record<Rarity, Material | null> = { 0: null, 1: 'argent', 2: 'larme' };
export const UNIQUE = new Set<Material>(['argent', 'larme']);
export type Cost = Partial<Record<Material, number>>;

export interface GearBase {
  id: string;
  name: string;
  slot: GearSlot;
  icon: string;
  /** Puissance de l'objet, de 1 à 3. Demande le niveau 1, 3 ou 6 pour la fabrication. */
  tier: 1 | 2 | 3;
  /** Métier exigé, pour les armes. */
  trade?: ClassId;
  /** Travaillé au feu : concerne le bonus des nains. Sinon, celui des lutins. */
  metal?: boolean;
  stats: Partial<Record<Stat | 'pv', number>>;
  cost: Cost;
}

const B = (id: string, name: string, slot: GearSlot, icon: string, tier: 1 | 2 | 3, stats: GearBase['stats'], cost: Cost, extra: Partial<GearBase> = {}): GearBase =>
  ({ id, name, slot, icon, tier, stats, cost, ...extra });

export const BASES: GearBase[] = [
  B('masse1', 'Masse de frêne', 'arme', 'attaque-sergent', 1, { force: 1 }, { fer: 1, peau: 1 }, { trade: 'sergent', metal: true }),
  B('masse2', 'Masse ferrée', 'arme', 'attaque-sergent', 2, { force: 3 }, { fer: 3, peau: 1 }, { trade: 'sergent', metal: true }),
  B('masse3', "Marteau d'armes", 'arme', 'attaque-sergent', 3, { force: 5 }, { fer: 5, peau: 2, perle: 1 }, { trade: 'sergent', metal: true }),
  B('epieu1', 'Épieu usé', 'arme', 'epieu', 1, { adresse: 1 }, { fer: 1, croc: 1 }, { trade: 'louvetier', metal: true }),
  B('epieu2', 'Épieu de chasse', 'arme', 'epieu', 2, { adresse: 3 }, { fer: 2, croc: 2 }, { trade: 'louvetier', metal: true }),
  B('epieu3', 'Épieu à crocs', 'arme', 'epieu', 3, { adresse: 5 }, { fer: 4, croc: 4, perle: 1 }, { trade: 'louvetier', metal: true }),
  B('serpe1', 'Serpe ébréchée', 'arme', 'attaque-herboriste', 1, { esprit: 1 }, { fer: 1, sauge: 1 }, { trade: 'herboriste', metal: true }),
  B('serpe2', "Serpe d'acier", 'arme', 'attaque-herboriste', 2, { esprit: 3 }, { fer: 2, racine: 1 }, { trade: 'herboriste', metal: true }),
  B('serpe3', "Serpe d'argent", 'arme', 'attaque-herboriste', 3, { esprit: 5 }, { fer: 4, racine: 2, perle: 1 }, { trade: 'herboriste', metal: true }),
  B('balles1', 'Balles de chiffon', 'arme', 'attaque-jongleur', 1, { adresse: 1 }, { etoffe: 1, peau: 1 }, { trade: 'jongleur' }),
  B('balles2', 'Balles lestées', 'arme', 'attaque-jongleur', 2, { adresse: 3 }, { etoffe: 2, peau: 1, fer: 1 }, { trade: 'jongleur' }),
  B('balles3', 'Balles de verre', 'arme', 'attaque-jongleur', 3, { adresse: 5 }, { etoffe: 3, fer: 2, perle: 1 }, { trade: 'jongleur' }),

  B('gilet1', 'Gilet de peau', 'tenue', 'gilet', 1, { pv: 5 }, { peau: 2 }),
  B('gilet2', 'Pourpoint matelassé', 'tenue', 'gilet', 2, { pv: 11 }, { peau: 3, etoffe: 1 }),
  B('gilet3', 'Manteau de meute', 'tenue', 'gilet', 3, { pv: 18 }, { peau: 6, etoffe: 2, croc: 2 }),
  B('broigne1', 'Broigne cloutée', 'tenue', 'broigne', 1, { pv: 9, adresse: -1, esprit: -1 }, { fer: 1, peau: 2 }, { metal: true }),
  B('broigne2', 'Cotte de mailles', 'tenue', 'broigne', 2, { pv: 18, adresse: -2, esprit: -2 }, { fer: 4, peau: 1 }, { metal: true }),
  B('broigne3', 'Haubert', 'tenue', 'broigne', 3, { pv: 28, adresse: -3, esprit: -3 }, { fer: 7, peau: 2 }, { metal: true }),

  B('bague1', 'Bague de cuivre', 'accessoire', 'bague', 1, { force: 1 }, { fer: 1, etoffe: 1 }),
  B('bague2', 'Anneau de fer', 'accessoire', 'bague', 2, { force: 2 }, { fer: 2, etoffe: 1 }),
  B('lacet1', 'Lacet porte-chance', 'accessoire', 'lacet', 1, { adresse: 1 }, { croc: 2 }),
  B('lacet2', 'Collier de crocs', 'accessoire', 'lacet', 2, { adresse: 2 }, { croc: 4, peau: 1 }),
  B('amulette1', 'Sachet de sauge', 'accessoire', 'amulette', 1, { esprit: 1 }, { sauge: 2, etoffe: 1 }),
  B('amulette2', 'Amulette de racine', 'accessoire', 'amulette', 2, { esprit: 2 }, { racine: 2, etoffe: 1 }),
];
const BY_ID = new Map(BASES.map((b) => [b.id, b]));
export const baseOf = (g: Pick<Gear, 'base'>) => BY_ID.get(g.base)!;
export const isBase = (id: string) => BY_ID.has(id);
/** Tenues de fer, que les sang-fées supportent mal. */
export const IRON = new Set(['broigne1', 'broigne2', 'broigne3']);
export const TIER_LEVEL = { 1: 1, 2: 3, 3: 6 } as const;
export const SLOTS: { id: GearSlot; name: string }[] = [{ id: 'arme', name: 'Arme' }, { id: 'tenue', name: 'Tenue' }, { id: 'accessoire', name: 'Accessoire' }];

export const RARITY = ['Commun', 'Peu commun', 'Rare'] as const;

/** Valeur d'un bonus selon la puissance de l'objet (1, 2, 3). */
export const BONUSES: Record<BonusId, { name: string; values: [number, number, number]; pct?: boolean }> = {
  force: { name: 'Force', values: [1, 2, 3] },
  adresse: { name: 'Adresse', values: [1, 2, 3] },
  esprit: { name: 'Esprit', values: [1, 2, 3] },
  pv: { name: 'PV', values: [4, 8, 12] },
  degats: { name: 'Dégâts', values: [0.03, 0.05, 0.07], pct: true },
  soins: { name: 'Soins', values: [0.05, 0.08, 0.12], pct: true },
  garde: { name: 'Protection', values: [0.02, 0.04, 0.06], pct: true },
};
export const BONUS_IDS = Object.keys(BONUSES) as BonusId[];
export const bonusText = (id: BonusId, tier: number) => {
  const b = BONUSES[id], v = b.values[tier - 1];
  return `${b.name} +${b.pct ? `${Math.round(v * 100)} %` : v}`;
};

export type Totals = Record<BonusId, number>;
export function gearTotals(hero: Pick<Hero, 'gear'>): Totals {
  const t: Totals = { force: 0, adresse: 0, esprit: 0, pv: 0, degats: 0, soins: 0, garde: 0 };
  for (const g of Object.values(hero.gear ?? {})) {
    if (!g) continue;
    const b = baseOf(g);
    for (const [k, v] of Object.entries(b.stats)) t[k as Stat | 'pv'] += v;
    for (const id of g.bonuses) t[id] += BONUSES[id].values[b.tier - 1];
  }
  return t;
}

export const canWear = (hero: Pick<Hero, 'classId'>, base: GearBase) => hero.classId !== 'paysan' && (!base.trade || base.trade === hero.classId);
const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
const STAT_NAME = { force: 'Force', adresse: 'Adresse', esprit: 'Esprit', pv: 'PV' } as const;
export const baseText = (b: GearBase) => Object.entries(b.stats).map(([k, v]) => `${STAT_NAME[k as Stat | 'pv']} ${sign(v)}`).join(', ');
export const gearText = (g: Gear) => [baseText(baseOf(g)), ...g.bonuses.map((id) => bonusText(id, baseOf(g).tier))].join(', ');

let counter = 0;
export function makeGear(base: string, rarity: Rarity, bonuses: BonusId[]): Gear {
  return { uid: `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, base, rarity, bonuses };
}
/** Bonus qui servent vraiment à un métier : sa caractéristique, et les soins pour qui soigne. */
export const usefulBonuses = (trade: ClassId): BonusId[] => BONUS_IDS.filter((b) => (b === 'force' || b === 'adresse' || b === 'esprit' ? CLASSES[trade].stat === b : b !== 'soins' || trade === 'herboriste'));

/** Tire des bonus différents au hasard. */
export function rollBonuses(n: number, rng: () => number, have: BonusId[] = [], from: BonusId[] = BONUS_IDS): BonusId[] {
  const pool = from.filter((b) => !have.includes(b));
  const out = [...have];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

/** Équipement de départ d'un métier. */
export function starterGear(trade: ClassId): Hero['gear'] {
  const arme = BASES.find((b) => b.trade === trade && b.tier === 1);
  return arme ? { arme: makeGear(arme.id, 0, []), tenue: makeGear('gilet1', 0, []) } : {};
}

// ---------- Valeurs ----------

export const PRICE: Record<Material, number> = { sauge: 1, racine: 2, vase: 3, fer: 3, peau: 1, croc: 1, etoffe: 2, perle: 8, argent: 10, larme: 40 };
export const gearValue = (g: Gear) => [4, 12, 30][baseOf(g).tier - 1] * [1, 2, 4][g.rarity];

// ---------- Remèdes ----------

export interface Remedy { name: string; text: string; targeting: Targeting; cost: Cost; value: number }
export const REMEDIES: Record<RemedyId, Remedy> = {
  baume: { name: 'Baume', text: 'Rend 40 % des PV à un allié', targeting: 'allie', cost: { sauge: 2 }, value: 2 },
  antivenin: { name: 'Antivenin', text: 'Dissipe poison et saignement, rend 15 % des PV', targeting: 'allie', cost: { sauge: 1, racine: 1 }, value: 2 },
  tonique: { name: 'Tonique', text: 'Un allié inflige 25 % de dégâts en plus, 2 tours', targeting: 'allie', cost: { racine: 2 }, value: 3 },
  reveil: { name: 'Sels forts', text: 'Relève un allié à terre avec 30 % de PV', targeting: 'allieATerre', cost: { sauge: 1, vase: 1 }, value: 4 },
};
export const REMEDY_IDS = Object.keys(REMEDIES) as RemedyId[];
/** Remèdes obtenus par préparation. */
export const BATCH = 2;
