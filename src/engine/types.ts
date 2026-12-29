export type Stat = 'force' | 'adresse' | 'esprit';
export type Stats = Record<Stat, number>;

export type RaceId = 'humain' | 'nain' | 'geant' | 'lutin' | 'fee';
/** 'paysan' : le héros avant d'apprendre un métier. */
export type ClassId = 'paysan' | 'sergent' | 'louvetier' | 'herboriste' | 'jongleur';
export type MonsterId = 'loup' | 'routier' | 'arbaletrier' | 'noye' | 'quintaine' | 'chef' | 'drac';
export type Gender = 'f' | 'm';

/** Qui le joueur peut désigner pour ce sort. */
export type Targeting = 'ennemi' | 'allie' | 'autreAllie' | 'allieATerre' | 'soi' | 'ennemis' | 'equipe';

export interface SpellDef {
  id: string;
  name: string;
  cooldown: number;
  targeting: Targeting;
  /** Texte court, calculé pour un rang donné. */
  describe: (rank: number) => string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  /** Nom au féminin. */
  nameF: string;
  role: string;
  stat: Stat;
  hp: number;
  attack: string;
  description: string;
  spells: SpellDef[];
}

export interface RaceDef {
  id: RaceId;
  name: string;
  bonus: Stats;
  hpBonus: number;
  description: string;
}

export type GearSlot = 'arme' | 'tenue' | 'accessoire';
/** 0 = commun, 1 = peu commun, 2 = rare. Autant de bonus que la rareté. */
export type Rarity = 0 | 1 | 2;
export type BonusId = 'force' | 'adresse' | 'esprit' | 'pv' | 'degats' | 'soins' | 'garde';
export interface Gear { uid: string; base: string; rarity: Rarity; bonuses: BonusId[] }
export type RemedyId = 'baume' | 'antivenin' | 'tonique' | 'reveil';

/** Un personnage hors combat : ce qui est sauvegardé. */
export interface Hero {
  id: string;
  name: string;
  gender?: Gender;
  race: RaceId;
  classId: ClassId;
  level: number;
  points: number;
  /** Rang de chaque sort connu, de 1 à 3. */
  ranks: Record<string, number>;
  slots: [string, string];
  gear?: Partial<Record<GearSlot, Gear>>;
}

export type StatusKind =
  | 'poison' | 'saignement' | 'regen'
  | 'marque' | 'ecorce' | 'chant' | 'moquerie' | 'aveugle' | 'sommeil'
  | 'mur' | 'ligne' | 'provocation' | 'riposte' | 'piege' | 'elan' | 'tonique' | 'rage' | 'garde' | 'plongeon' | 'expose';

export interface Status {
  kind: StatusKind;
  /** Pourcentage (0.25 = 25 %) ou montant par tour selon l'effet. */
  value: number;
  /** Tours restants, tour en cours compris. */
  turns: number;
}

export interface Unit {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  power: number;
  statuses: Status[];
}

export interface HeroUnit extends Unit {
  side: 'hero';
  hero: Hero;
  acted: boolean;
  cooldowns: Record<string, number>;
  /** Identifiant du protecteur qui prend les coups à sa place ce tour. */
  protectedBy: string | null;
  /** Bonus de repas : dégâts infligés et soins prodigués (1 = aucun). */
  dealt: number;
  healing: number;
  /** Part des dégâts absorbée par l'équipement. */
  armor: number;
}

export interface Intent {
  name: string;
  kind: 'coup' | 'zone' | 'rage' | 'garde' | 'plonge' | 'attente';
  /** Multiplicateur de la puissance. */
  mult: number;
  targetId: string | null;
  poison?: number;
  heavy?: boolean;
}

export interface EnemyUnit extends Unit {
  side: 'enemy';
  monster: MonsterId;
  /** null = action annulée ou endormi. */
  intent: Intent | null;
  /** Attaque détournée vers un autre ennemi. */
  redirectTo: string | null;
  redirectBonus: number;
  /** Position dans la séquence d'actions du monstre. */
  step: number;
  /** Le drac change de comportement à mi-vie. */
  phase?: 2;
}

export interface CombatState {
  heroes: HeroUnit[];
  enemies: EnemyUnit[];
  round: number;
  outcome: 'encours' | 'victoire' | 'defaite';
  rng: () => number;
  /** Remèdes emportés, et nombre d'usages restants dans ce combat. */
  remedies: { left: number; stock: Partial<Record<RemedyId, number>>; used: Partial<Record<RemedyId, number>> };
}

/** Ce que l'interface rejoue à l'écran, dans l'ordre. */
export type CombatEvent =
  | { type: 'action'; sourceId: string; label: string }
  | { type: 'degats'; targetId: string; amount: number; hp: number; note?: string }
  | { type: 'soin'; targetId: string; amount: number; hp: number }
  | { type: 'texte'; targetId: string; text: string }
  | { type: 'mort'; targetId: string }
  | { type: 'releve'; targetId: string; hp: number };

export interface PlayerAction {
  heroId: string;
  /** 'attaque', l'identifiant d'un sort équipé, ou 'remede:' suivi d'un remède. */
  actionId: string;
  targetId: string | null;
}

/** Un groupe de monstres prêt à combattre. `hp` et `power` multiplient les valeurs de base. */
export interface Fight {
  title: string;
  monsters: MonsterId[];
  hp: number;
  power: number;
}

/** État de l'équipe à l'entrée d'un combat, quand il ne part pas de zéro. */
export interface PartyCondition {
  hp: Record<string, number>;
  /** Multiplicateur des PV maximum (fatigue, repas). */
  maxHp: number;
  dealt: number;
  healing: number;
  remedies?: Partial<Record<RemedyId, number>>;
}
