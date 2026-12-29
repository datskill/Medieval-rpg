import type { ClassDef, ClassId, Hero, MonsterId, RaceDef, RaceId, SpellDef, Status } from './types';

export const MAX_LEVEL = 8;
export const MAX_RANK = 3;

/**
 * Règle générale des rangs : rang 2 = effet +25 %, rang 3 = recharge -1 tour,
 * ou +25 % de plus si la recharge est déjà de 1.
 */
export function rankMult(spell: Pick<SpellDef, 'cooldown'>, rank: number): number {
  if (rank >= 3 && spell.cooldown === 1) return 1.5;
  return rank >= 2 ? 1.25 : 1;
}
export function spellCooldown(spell: Pick<SpellDef, 'cooldown'>, rank: number): number {
  return rank >= 3 ? Math.max(1, spell.cooldown - 1) : spell.cooldown;
}

/** Valeurs de base des sorts, à régler pendant les tests. */
export const V = {
  caillou: 1.6, seProteger: 0.5,
  mur: 0.5, bouclier: 0.7, riposte: 0.6, ligne: 0.35,
  epieu: 1.7, piege: 1.7, chien: 0.7, marque: 0.3, miseAMort: 1.4, battue: 0.95,
  cataplasme: 1.9, tisane: 0.65, belladone: 0.75, ecorce: 0.3, sels: 0.3,
  chant: 0.25, moquerie: 0.3, poudre: 0.5,
};

const num = (n: number) => n.toFixed(1).replace('.', ',');
const pct = (n: number) => `${Math.round(n * 100)} %`;
function spell(
  id: string, name: string, cooldown: number, targeting: SpellDef['targeting'],
  text: (m: number, rank: number) => string,
): SpellDef {
  return { id, name, cooldown, targeting, describe: (r) => text(rankMult({ cooldown }, r), r) };
}

export const CLASSES: Record<ClassId, ClassDef> = {
  paysan: {
    id: 'paysan', name: 'Paysan', nameF: 'Paysanne', role: 'Sans métier', stat: 'force', hp: 46, attack: 'Coup de fourche',
    description: 'Deux bras, une fourche, et personne pour dire comment on se bat.',
    spells: [
      spell('caillou', 'Jet de caillou', 2, 'ennemi', (m) => `Dégâts x${num(V.caillou * m)} sur une cible`),
      spell('garde', 'Se protéger', 1, 'soi', (m) => `Subit ${pct(V.seProteger * m)} de dégâts en moins ce tour`),
    ],
  },
  sergent: {
    id: 'sergent', name: "Sergent d'armes", nameF: "Sergente d'armes", role: 'Tank', stat: 'force', hp: 62, attack: 'Coup de masse',
    description: "Pas de blason, seulement un bouclier et l'habitude de rester debout.",
    spells: [
      spell('provocation', 'Provocation', 2, 'soi', (_m, r) => `Tous les ennemis le ciblent ce tour${r >= 2 ? ', et il subit 20 % de dégâts en moins' : ''}`),
      spell('mur', 'Mur de bois', 1, 'soi', (m) => `Subit ${pct(V.mur * m)} de dégâts en moins ce tour`),
      spell('bouclier', 'Coup de bouclier', 3, 'ennemi', (m) => `Dégâts x${num(V.bouclier * m)} et annule l'action annoncée`),
      spell('interposition', 'Interposition', 1, 'autreAllie', (_m, r) => `Prend les coups destinés à un allié${r >= 2 ? `, réduits de ${r >= 3 ? 40 : 20} %` : ''}`),
      spell('riposte', 'Riposte', 2, 'soi', (m) => `Renvoie ${pct(V.riposte * m)} des dégâts reçus ce tour`),
      spell('ligne', 'Tenir la ligne', 3, 'equipe', (m) => `Toute l'équipe subit ${pct(V.ligne * m)} de dégâts en moins ce tour`),
    ],
  },
  louvetier: {
    id: 'louvetier', name: 'Louvetier', nameF: 'Louvetière', role: 'DPS', stat: 'adresse', hp: 44, attack: 'Coup de couteau',
    description: "On est payé pour les loups. Personne ne demande ce qu'on chasse d'autre.",
    spells: [
      spell('epieu', "Coup d'épieu", 1, 'ennemi', (m) => `Dégâts x${num(V.epieu * m)} sur une cible`),
      spell('piege', 'Piège à loup', 2, 'soi', (m) => `Dégâts x${num(V.piege * m)} au prochain ennemi qui attaque`),
      spell('chien', 'Lâcher le chien', 2, 'ennemi', (m) => `Saignement : dégâts x${num(V.chien * m)} par tour, 3 tours`),
      spell('marque', 'Marque de chasse', 3, 'ennemi', (m) => `La cible subit ${pct(V.marque * m)} de dégâts en plus, 2 tours`),
      spell('miseAMort', 'Mise à mort', 3, 'ennemi', (m) => `Dégâts x${num(V.miseAMort * m)}, doublés sous 30 % de PV`),
      spell('battue', 'Battue', 3, 'ennemis', (m) => `Dégâts x${num(V.battue * m)} sur tous les ennemis`),
    ],
  },
  herboriste: {
    id: 'herboriste', name: 'Herboriste', nameF: 'Herboriste', role: 'Soigneur', stat: 'esprit', hp: 40, attack: 'Coup de serpe',
    description: 'Tout ce qui pousse guérit ou tue. Il suffit de savoir doser.',
    spells: [
      spell('cataplasme', 'Cataplasme', 1, 'allie', (m) => `Soigne un allié (x${num(V.cataplasme * m)})`),
      spell('tisane', 'Tisane', 3, 'equipe', (m) => `Soigne l'équipe (x${num(V.tisane * m)}) pendant 3 tours`),
      spell('antidote', 'Antidote', 1, 'allie', (_m, r) => `Dissipe poison et saignement${r >= 2 ? `, et soigne (x${r >= 3 ? '1,2' : '0,8'})` : ''}`),
      spell('belladone', 'Belladone', 2, 'ennemi', (m) => `Poison : dégâts x${num(V.belladone * m)} par tour, 3 tours`),
      spell('ecorce', 'Écorce de saule', 2, 'allie', (m) => `Un allié subit ${pct(V.ecorce * m)} de dégâts en moins, 2 tours`),
      spell('sels', 'Sels de vie', 3, 'allieATerre', (m) => `Relève un allié à terre avec ${pct(V.sels * m)} de PV`),
    ],
  },
  jongleur: {
    id: 'jongleur', name: 'Jongleur', nameF: 'Jongleuse', role: 'Soutien', stat: 'adresse', hp: 44, attack: 'Lancer de balle',
    description: "L'art de faire rire les seigneurs et trébucher leurs gardes.",
    spells: [
      spell('chant', 'Chant de marche', 3, 'equipe', (m) => `L'équipe inflige ${pct(V.chant * m)} de dégâts en plus, 2 tours`),
      spell('moquerie', 'Moquerie', 2, 'ennemi', (m) => `Un ennemi inflige ${pct(V.moquerie * m)} de dégâts en moins, 2 tours`),
      spell('passepasse', 'Tour de passe-passe', 2, 'ennemi', (_m, r) => `Son attaque frappe un autre ennemi, ou lui-même s'il est seul${r >= 2 ? ' (+25 %)' : ''}`),
      spell('refrain', 'Refrain', 2, 'autreAllie', (_m, r) => `Réduit de ${r >= 2 ? '2 tours' : '1 tour'} les recharges d'un allié`),
      spell('poudre', 'Poudre aux yeux', 2, 'ennemi', (m) => `Un ennemi a ${pct(V.poudre * m)} de chances de rater ce tour`),
      spell('berceuse', 'Berceuse', 3, 'ennemi', (_m, r) => `Endort un ennemi jusqu'au prochain coup, ${r >= 2 ? 3 : 2} tours au plus`),
    ],
  },
};

/** Les métiers qu'on peut apprendre. */
export const TRADES: ClassId[] = ['sergent', 'louvetier', 'herboriste', 'jongleur'];
export const className = (h: Pick<Hero, 'classId' | 'gender'>) => (h.gender === 'f' ? CLASSES[h.classId].nameF : CLASSES[h.classId].name);

export const RACES: Record<RaceId, RaceDef> = {
  humain: { id: 'humain', name: 'Humain', bonus: { force: 0, adresse: 0, esprit: 0 }, hpBonus: 0, description: 'Ni la plus grande force, ni les doigts les plus habiles, mais on apprend vite.' },
  nain: { id: 'nain', name: 'Nain', bonus: { force: 0.1, adresse: 0.1, esprit: -0.2 }, hpBonus: 0, description: 'Un peuple qui se fie au fer, à la roche et à son flair.' },
  geant: { id: 'geant', name: 'Sang-de-géant', bonus: { force: 0.2, adresse: -0.1, esprit: -0.1 }, hpBonus: 0.1, description: 'On raconte que ses aïeux enjambaient les rivières.' },
  lutin: { id: 'lutin', name: 'Lutin', bonus: { force: -0.2, adresse: 0.2, esprit: 0 }, hpBonus: 0, description: "Un petit peuple vif, toujours là où on ne l'attend pas." },
  fee: { id: 'fee', name: 'Sang-fée', bonus: { force: -0.1, adresse: -0.1, esprit: 0.2 }, hpBonus: 0, description: "Une ancêtre venue de l'eau, et le don de voir ce que les autres devinent." },
};

export function findSpell(id: string): SpellDef {
  for (const c of Object.values(CLASSES)) {
    const s = c.spells.find((x) => x.id === id);
    if (s) return s;
  }
  throw new Error(`Sort inconnu : ${id}`);
}

export interface MonsterDef {
  id: MonsterId;
  name: string;
  hp: number;
  power: number;
  hint: string;
  boss?: boolean;
}
export const MONSTERS: Record<MonsterId, MonsterDef> = {
  loup: { id: 'loup', name: 'Loup maigre', hp: 34, power: 8, hint: 'Vise le plus blessé et excite la meute.' },
  routier: { id: 'routier', name: 'Routier', hp: 52, power: 10, hint: 'Se met en garde, puis frappe très fort.' },
  quintaine: { id: 'quintaine', name: 'Quintaine', hp: 58, power: 7, hint: "Un mannequin d'entraînement. Frappe-le, il tourne et te rend le coup." },
  noye: { id: 'noye', name: 'Noyé', hp: 60, power: 9, hint: "Empoisonne et noie toute l'équipe sous la vase." },
  arbaletrier: { id: 'arbaletrier', name: 'Arbalétrier', hp: 40, power: 10, hint: 'Vise un tour entier, puis tire très fort sur le plus blessé. Interromps-le.' },
  chef: { id: 'chef', name: 'Mercadier', hp: 105, power: 11, boss: true, hint: "Le chef des routiers. Il excite ses hommes, puis frappe tout le monde quand il est blessé." },
  drac: { id: 'drac', name: 'Le drac', hp: 170, power: 12, boss: true, hint: "Sous l'eau, il encaisse et noie. À mi-vie, il remonte : plus dangereux, mais plus fragile." },
};

/** Montée en difficulté d'une rencontre à la suivante. */
export const TUNING = { hpPerStep: 0.13, powerPerStep: 0.1 };

/** Les dix rencontres du prototype. `hp` et `power` ajustent un groupe précis. */
export const ENCOUNTERS: { title: string; monsters: MonsterId[]; hp?: number; power?: number }[] = [
  { title: 'À la lisière', monsters: ['loup', 'loup'], hp: 1.6, power: 1.2 },
  { title: 'Un homme sans solde', monsters: ['routier'], hp: 2.6, power: 1.9 },
  { title: 'La meute', monsters: ['loup', 'loup', 'loup'], hp: 1.5, power: 1.3 },
  { title: 'Au bord de la rivière', monsters: ['noye'], hp: 2.8, power: 2 },
  { title: 'Le péage', monsters: ['routier', 'loup'], hp: 1.8, power: 1.8 },
  { title: 'Deux lames', monsters: ['routier', 'routier'], hp: 1.7, power: 1.85 },
  { title: 'Eaux basses', monsters: ['noye', 'loup', 'loup'], hp: 1.55, power: 1.5 },
  { title: 'Les captifs', monsters: ['routier', 'noye'], hp: 1.8, power: 1.7 },
  { title: 'Le camp des routiers', monsters: ['routier', 'loup', 'routier'], hp: 1.6, power: 1.6 },
  { title: 'Ce que la rivière a rendu', monsters: ['noye', 'noye', 'routier'], hp: 1.6, power: 1.45 },
];

/** Nom et explication d'un effet, avec sa valeur réelle. */
export function describeStatus(x: Status): { name: string; text: string; good: boolean } {
  const v = pct(x.value);
  const pv = Math.max(1, Math.round(x.value));
  switch (x.kind) {
    case 'poison': return { name: 'Poison', text: `Perd ${pv} PV à la fin du tour`, good: false };
    case 'saignement': return { name: 'Saignement', text: `Perd ${pv} PV à la fin du tour`, good: false };
    case 'regen': return { name: 'Tisane', text: `Récupère ${pv} PV à la fin du tour`, good: true };
    case 'marque': return { name: 'Marqué', text: `Subit ${v} de dégâts en plus`, good: false };
    case 'ecorce': return { name: 'Écorce de saule', text: `Subit ${v} de dégâts en moins`, good: true };
    case 'chant': return { name: 'Chant de marche', text: `Inflige ${v} de dégâts en plus`, good: true };
    case 'tonique': return { name: 'Tonique', text: `Inflige ${v} de dégâts en plus`, good: true };
    case 'moquerie': return { name: 'Vexé', text: `Inflige ${v} de dégâts en moins`, good: false };
    case 'aveugle': return { name: 'Aveuglé', text: `A ${v} de chances de rater`, good: false };
    case 'sommeil': return { name: 'Endormi', text: "N'agit pas, se réveille s'il est frappé", good: false };
    case 'mur': return { name: 'Mur de bois', text: `Subit ${v} de dégâts en moins`, good: true };
    case 'ligne': return { name: 'Tenir la ligne', text: `Subit ${v} de dégâts en moins`, good: true };
    case 'provocation': return { name: 'Provocation', text: `Attire tous les coups${x.value ? `, subit ${v} de dégâts en moins` : ''}`, good: true };
    case 'riposte': return { name: 'Riposte', text: `Renvoie ${v} des dégâts reçus`, good: true };
    case 'piege': return { name: 'Piège à loup', text: `Environ ${pv} dégâts au prochain ennemi qui attaque`, good: true };
    case 'elan': return { name: 'Paré', text: `Subit ${v} de dégâts en moins`, good: true };
    case 'rage': return { name: 'Enragé', text: `Inflige ${v} de dégâts en plus`, good: true };
    case 'plongeon': return { name: "Sous l'eau", text: `Subit ${v} de dégâts en moins`, good: true };
    case 'expose': return { name: "Hors de l'eau", text: `Subit ${v} de dégâts en plus`, good: false };
    case 'garde': return { name: 'En garde', text: `Subit ${v} de dégâts en moins`, good: true };
  }
}
