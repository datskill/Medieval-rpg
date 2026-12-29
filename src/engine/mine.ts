import { MAP_H, MAP_W, type Node, type Point, type Spawn, type Tile, type WorldMap } from './map';

/** Le donjon du chapitre 1, dessiné à la main. Même grille que le pays, pour partager les déplacements. */
export const MINE_H = 44;
export interface Room { x: number; y: number; w: number; h: number }
export const ROOMS: Room[] = [
  { x: 16, y: 37, w: 8, h: 5 }, // entrée
  { x: 14, y: 27, w: 12, h: 6 }, // poste de garde
  { x: 3, y: 26, w: 7, h: 7 }, // chenil
  { x: 30, y: 26, w: 7, h: 7 }, // geôle
  { x: 3, y: 14, w: 9, h: 8 }, // galerie noyée
  { x: 28, y: 14, w: 9, h: 8 }, // front de taille
  { x: 15, y: 15, w: 10, h: 7 }, // grande salle
  { x: 13, y: 3, w: 14, h: 8 }, // salle du chef
];
const TUNNELS: Room[] = [
  { x: 19, y: 33, w: 2, h: 4 }, { x: 10, y: 29, w: 4, h: 2 }, { x: 26, y: 29, w: 4, h: 2 }, { x: 6, y: 22, w: 2, h: 4 }, { x: 33, y: 22, w: 2, h: 4 },
  { x: 12, y: 18, w: 3, h: 2 }, { x: 25, y: 18, w: 3, h: 2 }, { x: 19, y: 22, w: 2, h: 5 }, { x: 19, y: 11, w: 2, h: 4 },
];
const POOLS: Room[] = [{ x: 3, y: 14, w: 2, h: 5 }, { x: 5, y: 14, w: 4, h: 2 }, { x: 9, y: 20, w: 3, h: 2 }];
const PILLARS: Point[] = [{ x: 17, y: 17 }, { x: 22, y: 17 }, { x: 16, y: 6 }, { x: 23, y: 6 }, { x: 16, y: 29 }, { x: 23, y: 29 }];
/** Les deux grilles, que les deux leviers lèvent ensemble. */
export const GATES: Point[] = [{ x: 19, y: 24 }, { x: 19, y: 12 }];

export const MINE_EXIT: Point = { x: 19, y: 42 };
export const MINE_START: Point = { x: 19, y: 40 };

export type LeverId = 'levier-o' | 'levier-e';
export const LEVERS: { id: LeverId; pos: Point }[] = [{ id: 'levier-o', pos: { x: 10, y: 15 } }, { id: 'levier-e', pos: { x: 29, y: 15 } }];
export type CaptiveId = 'captif-a' | 'captif-b' | 'captif-c';
/** Chaque captif est gardé par un groupe précis. */
export const CAPTIVES: { id: CaptiveId; name: string; pos: Point; guard: string }[] = [
  { id: 'captif-a', name: 'Guilhem', pos: { x: 35, y: 27 }, guard: 'm3' },
  { id: 'captif-b', name: 'Raimonde', pos: { x: 16, y: 20 }, guard: 'm6' },
  { id: 'captif-c', name: 'Jaumet', pos: { x: 35, y: 20 }, guard: 'm5' },
];
export type ChestId = 'coffre-1' | 'coffre-2' | 'coffre-3';
export const CHESTS: { id: ChestId; pos: Point }[] = [
  { id: 'coffre-1', pos: { x: 4, y: 27 } }, { id: 'coffre-2', pos: { x: 4, y: 20 } }, { id: 'coffre-3', pos: { x: 20, y: 4 } },
];
export const CHIEF_POS: Point = { x: 19, y: 7 };

export const MINE_SPAWNS: Spawn[] = [
  { id: 'm1', x: 19, y: 29, title: 'Le poste de garde', monsters: ['routier', 'loup'], level: 5 },
  { id: 'm2', x: 6, y: 29, title: 'Le chenil', monsters: ['loup', 'loup', 'loup'], level: 5 },
  { id: 'm3', x: 33, y: 29, title: 'Les geôliers', monsters: ['arbaletrier', 'routier'], level: 5 },
  { id: 'm4', x: 7, y: 18, title: 'La galerie noyée', monsters: ['noye', 'noye'], level: 6 },
  { id: 'm5', x: 32, y: 18, title: 'Le contremaître', monsters: ['routier', 'arbaletrier', 'loup'], level: 6 },
  { id: 'm6', x: 20, y: 19, title: 'La grande salle', monsters: ['routier', 'routier'], level: 6 },
];
export const MINE_NODES: Node[] = [
  { id: 'mn1', x: 31, y: 31, item: 'fer' }, { id: 'mn2', x: 31, y: 20, item: 'fer' }, { id: 'mn3', x: 34, y: 15, item: 'fer' }, { id: 'mn4', x: 6, y: 20, item: 'vase' },
];

export interface MineState { free: CaptiveId[]; levers: LeverId[]; chests: ChestId[]; seen?: boolean }
export const newMine = (): MineState => ({ free: [], levers: [], chests: [] });
export const gatesOpen = (m: MineState | undefined) => (m?.levers.length ?? 0) >= LEVERS.length;

export function buildMine(open: boolean): WorldMap {
  const t: Tile[][] = Array.from({ length: MAP_H }, () => Array<Tile>(MAP_W).fill('mur'));
  const fill = (r: Room, v: Tile) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) t[y][x] = v; };
  [...ROOMS, ...TUNNELS].forEach((r) => fill(r, 'terre'));
  POOLS.forEach((r) => fill(r, 'eau'));
  PILLARS.forEach((p) => { t[p.y][p.x] = 'mur'; });
  for (const x of [MINE_EXIT.x, MINE_EXIT.x + 1]) t[MINE_EXIT.y][x] = 'porte';
  if (!open) for (const g of GATES) { t[g.y][g.x] = 'cloture'; t[g.y][g.x + 1] = 'cloture'; }
  return { tiles: t };
}
