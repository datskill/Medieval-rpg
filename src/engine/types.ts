export type Stat = 'force' | 'adresse' | 'esprit';
export type Stats = Record<Stat, number>;

export type RaceId = 'humain' | 'nain' | 'geant' | 'lutin' | 'fee';
export type ClassId = 'sergent' | 'louvetier' | 'herboriste' | 'jongleur';
export type MonsterId = 'loup' | 'routier' | 'noye';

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

/** Un personnage hors combat : ce qui est sauvegardé. */
export interface Hero {
  id: string;
  name: string;
  race: RaceId;
  classId: ClassId;
  level: number;
  points: number;
  /** Rang de chaque sort connu, de 1 à 3. */
  ranks: Record<string, number>;
  slots: [string, string];
}

export type StatusKind =
  | 'poison' | 'saignement' | 'regen'
  | 'marque' | 'ecorce' | 'chant' | 'moquerie' | 'aveugle' | 'sommeil'
  | 'mur' | 'ligne' | 'provocation' | 'riposte' | 'piege' | 'elan' | 'rage' | 'garde';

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
}

export interface Intent {
  name: string;
  kind: 'coup' | 'zone' | 'rage' | 'garde';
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
}

export interface CombatState {
  heroes: HeroUnit[];
  enemies: EnemyUnit[];
  round: number;
  outcome: 'encours' | 'victoire' | 'defaite';
  rng: () => number;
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
  /** 'attaque' ou l'identifiant d'un sort équipé. */
  actionId: string;
  targetId: string | null;
}
