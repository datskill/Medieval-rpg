import { seeded } from './combat';
import type { MonsterId } from './types';

/** Carte de l'étape « exploration » : une seule zone, quatre régions du sud au nord. */
export const MAP_W = 40;
export const MAP_H = 58;

export type Tile = 'herbe' | 'chemin' | 'terre' | 'eau' | 'pont' | 'ble' | 'arbre' | 'rocher' | 'mur' | 'cloture' | 'porte';
const BLOCKING = new Set<Tile>(['eau', 'arbre', 'rocher', 'mur', 'cloture']);

/** Deux cartes : le pays, et l'intérieur de la mine. */
export type Zone = 'pays' | 'mine';
export type RegionId = 'bourg' | 'chemin' | 'foret' | 'riviere' | 'mine';
export const REGIONS: Record<RegionId, { name: string; hint: string }> = {
  bourg: { name: 'Le bourg', hint: "L'auberge est ouverte" },
  chemin: { name: 'Les champs', hint: 'Loups et routiers isolés' },
  foret: { name: 'La forêt', hint: 'Meutes et embuscades' },
  riviere: { name: 'La rivière', hint: "On n'y va plus la nuit" },
  mine: { name: 'La mine', hint: 'Les salles vidées le restent jusqu\'à la nuit' },
};
export const regionAt = (y: number, zone: Zone = 'pays'): RegionId => (zone === 'mine' ? 'mine' : y >= 44 ? 'bourg' : y >= 34 ? 'chemin' : y >= 17 ? 'foret' : 'riviere');

export interface Point { x: number; y: number }
export interface Building extends Point { kind: 'auberge' | 'maison' | 'chapelle' | 'puits' | 'ferme' | 'forge' | 'etal' | 'mine'; w: number; h: number }
export const BUILDINGS: Building[] = [
  { kind: 'auberge', x: 22, y: 46, w: 6, h: 4 },
  { kind: 'forge', x: 12, y: 46, w: 4, h: 3 },
  { kind: 'etal', x: 17, y: 46, w: 2, h: 1 },
  { kind: 'maison', x: 7, y: 50, w: 4, h: 3 },
  { kind: 'maison', x: 30, y: 51, w: 4, h: 3 },
  { kind: 'chapelle', x: 12, y: 52, w: 4, h: 4 },
  { kind: 'ferme', x: 30, y: 41, w: 4, h: 3 },
  { kind: 'puits', x: 18, y: 50, w: 1, h: 1 },
  { kind: 'mine', x: 22, y: 1, w: 6, h: 4 },
];
/** Seuil de l'auberge : marcher dessus fait entrer. */
export const INN_DOOR: Point = { x: 24, y: 49 };
/** Entrée de la mine, large de deux cases, et la place où l'on en ressort. */
export const MINE_DOOR: Point = { x: 24, y: 4 };
export const MINE_OUT: Point = { x: 24, y: 6 };
/** Le passeur, sa barque au bourg, et le gour où se cache le drac. */
export const FERRY: Point = { x: 24, y: 12 };
export const BOAT: Point = { x: 34, y: 54 };
export const GOUR: Point = { x: 8, y: 12 };
export const START: Point = { x: 24, y: 51 };
/** Devant la ferme familiale, où commence l'histoire. */
export const FARM: Point = { x: 31, y: 45 };
/** Rangée du pont barrée tant que l'histoire l'exige. */
export const BRIDGE_ROW = 9;

export type ItemId = 'sauge' | 'racine' | 'vase' | 'fer' | 'peau' | 'croc' | 'etoffe' | 'perle' | 'argent' | 'larme';
export const ITEMS: Record<ItemId, { name: string; text: string }> = {
  sauge: { name: 'Sauge', text: 'Une plante à soigner.' },
  racine: { name: 'Racine de garou', text: 'Amère. Les loups la contournent.' },
  vase: { name: 'Fleur de vase', text: 'Elle pousse là où des gens ont disparu.' },
  fer: { name: 'Minerai de fer', text: 'Lourd, brut, bon pour la forge.' },
  peau: { name: 'Peau de loup', text: 'Un peu maigre, mais chaude.' },
  croc: { name: 'Croc', text: 'Encore tranchant.' },
  etoffe: { name: 'Étoffe', text: 'Arrachée à un routier.' },
  perle: { name: 'Perle trouble', text: 'Elle reste froide, même au soleil.' },
  argent: { name: "Éclat d'argent", text: 'Indispensable pour une pièce peu commune.' },
  larme: { name: 'Larme de drac', text: 'Indispensable pour une pièce rare.' },
};

export interface Node extends Point { id: string; item: ItemId }
export const NODES: Node[] = [
  { id: 'n1', x: 8, y: 41, item: 'sauge' }, { id: 'n2', x: 31, y: 36, item: 'sauge' }, { id: 'n3', x: 34, y: 42, item: 'fer' },
  { id: 'n4', x: 6, y: 27, item: 'racine' }, { id: 'n5', x: 24, y: 31, item: 'sauge' }, { id: 'n6', x: 34, y: 25, item: 'fer' },
  { id: 'n7', x: 13, y: 20, item: 'racine' }, { id: 'n8', x: 33, y: 19, item: 'racine' }, { id: 'n9', x: 6, y: 13, item: 'vase' },
  { id: 'n10', x: 26, y: 14, item: 'vase' }, { id: 'n11', x: 34, y: 6, item: 'fer' }, { id: 'n12', x: 13, y: 3, item: 'vase' },
];

export interface Spawn extends Point { id: string; title: string; monsters: MonsterId[]; level: number; boss?: boolean }
export const SPAWNS: Spawn[] = [
  { id: 'c1', x: 28, y: 39, title: 'Deux loups dans les blés', monsters: ['loup', 'loup'], level: 1 },
  { id: 'c2', x: 10, y: 37, title: 'Loups maigres', monsters: ['loup', 'loup'], level: 1 },
  { id: 'c3', x: 24, y: 35, title: 'Un homme sans solde', monsters: ['routier'], level: 2 },
  { id: 'f1', x: 16, y: 29, title: 'Les yeux dans les fourrés', monsters: ['loup', 'loup'], level: 2 },
  { id: 'f2', x: 8, y: 23, title: 'La meute', monsters: ['loup', 'loup', 'loup'], level: 3 },
  { id: 'f3', x: 29, y: 29, title: 'Le péage', monsters: ['routier', 'loup'], level: 3 },
  { id: 'f4', x: 31, y: 22, title: 'La grande meute', monsters: ['loup', 'loup', 'loup'], level: 4 },
  { id: 'f5', x: 19, y: 20, title: 'Deux lames', monsters: ['routier', 'routier'], level: 5 },
  { id: 'r1', x: 11, y: 14, title: 'Au bord de la rivière', monsters: ['noye'], level: 5 },
  { id: 'r2', x: 31, y: 13, title: 'Eaux basses', monsters: ['noye', 'loup', 'loup'], level: 5 },
  { id: 'r3', x: 28, y: 5, title: 'Les captifs', monsters: ['routier', 'noye'], level: 6 },
  { id: 'r4', x: 9, y: 5, title: 'Le camp des routiers', monsters: ['routier', 'loup', 'routier'], level: 7 },
  { id: 'boss', x: 20, y: 3, title: 'Ce que la rivière a rendu', monsters: ['noye', 'noye', 'routier'], level: 8, boss: true },
];

/** Personnages et lieux de l'histoire, voir story.ts. Gardés libres d'obstacles. */
export const STORY_SPOTS: Point[] = [
  { x: 29, y: 45 }, { x: 18, y: 52 }, { x: 23, y: 44 }, { x: 11, y: 50 }, { x: 28, y: 52 }, { x: 26, y: 51 },
  { x: 11, y: 48 }, { x: 18, y: 48 }, { x: 10, y: 54 },
  { x: 26, y: 34 }, { x: 14, y: 38 }, { x: 12, y: 30 }, { x: 25, y: 28 }, { x: 31, y: 32 }, { x: 19, y: 20 },
  FERRY, GOUR, { x: 33, y: 45 }, { x: 24, y: 44 }, { x: 16, y: 43 }, { x: 34, y: 28 }, { x: 19, y: 46 }, { x: 28, y: 53 }, { x: 17, y: 51 },
];

export interface WorldMap { tiles: Tile[][] }
export const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const walkable = (m: WorldMap, x: number, y: number) => inside(x, y) && !BLOCKING.has(m.tiles[y][x]);

/** Construit toujours la même carte. */
export function buildMap(): WorldMap {
  const rnd = seeded(1230);
  const t: Tile[][] = Array.from({ length: MAP_H }, () => Array<Tile>(MAP_W).fill('herbe'));
  const put = (x: number, y: number, v: Tile) => { if (inside(x, y)) t[y][x] = v; };
  const fill = (x: number, y: number, w: number, h: number, v: Tile) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, v);
  };

  const density: Record<Exclude<RegionId, 'mine'>, number> = { bourg: 0.02, chemin: 0.05, foret: 0.36, riviere: 0.13 };
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const border = x < 2 || y < 1 || x >= MAP_W - 2 || y >= MAP_H - 1;
    const r = rnd();
    if (border || r < density[regionAt(y) as Exclude<RegionId, 'mine'>]) put(x, y, 'arbre');
    else if (regionAt(y) !== 'bourg' && r > 0.985) put(x, y, 'rocher');
  }

  // Champs de blé, clos par endroits.
  for (const [x, y, w, h] of [[26, 37, 8, 4], [5, 35, 6, 4], [12, 40, 5, 3]]) {
    fill(x, y, w, h, 'ble');
    for (let i = x; i < x + w; i += 1) if (i % 4) put(i, y + h, 'cloture');
  }

  // La rivière serpente d'est en ouest.
  for (let x = 0; x < MAP_W; x++) {
    const top = 8 + Math.round(Math.sin(x / 5) * 1.2);
    fill(x, top, 1, 3, 'eau');
  }

  // La rivière revient derrière le bourg : la barque du passeur y accoste.
  fill(35, 51, 5, 7, 'eau');
  fill(34, 55, 1, 3, 'eau');

  // Sentiers, larges de deux cases.
  const path = (pts: [number, number][]) => {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let k = 0; k <= n; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n);
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const old = t[y + dy]?.[x + dx];
          put(x + dx, y + dy, old === 'eau' || old === 'pont' ? 'pont' : 'chemin');
        }
      }
    }
  };
  path([[20, 54], [20, 44], [20, 38], [14, 32], [11, 26], [18, 22], [20, 16], [20, 5]]);
  path([[20, 38], [27, 32], [29, 27], [26, 22], [18, 22]]);
  path([[20, 14], [9, 14]]);
  path([[20, 15], [31, 14]]);
  path([[9, 5], [29, 5]]);
  path([[8, 53], [31, 54]]);
  path([[24, 50], [24, 53]]);

  for (const b of BUILDINGS) fill(b.x, b.y, b.w, b.h, 'mur');
  put(INN_DOOR.x, INN_DOOR.y, 'porte');
  put(INN_DOOR.x + 1, INN_DOOR.y, 'porte');
  put(MINE_DOOR.x, MINE_DOOR.y, 'porte');
  put(MINE_DOOR.x + 1, MINE_DOOR.y, 'porte');
  for (const x of [33, 34, 35]) put(x, BOAT.y, 'pont');

  // Clairières autour des monstres et des plantes, pour ne jamais les enfermer.
  const clear = (c: Point, r: number) => {
    for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) {
      if (x > 1 && y > 0 && x < MAP_W - 2 && y < MAP_H - 1 && (t[y][x] === 'arbre' || t[y][x] === 'rocher' || t[y][x] === 'cloture')) t[y][x] = 'herbe';
    }
  };
  SPAWNS.forEach((s) => clear(s, s.boss ? 3 : 2));
  NODES.forEach((n) => { clear(n, 1); if (t[n.y][n.x] === 'eau') t[n.y][n.x] = 'terre'; });
  clear(START, 2);
  clear(FARM, 2);
  STORY_SPOTS.forEach((p) => clear(p, 1));
  const m: WorldMap = { tiles: t };

  // Un passage jusqu'à chaque point d'intérêt resté isolé.
  for (const p of [...SPAWNS, ...NODES, ...STORY_SPOTS]) {
    if (findPath(m, START, p)) continue;
    let { x, y } = p;
    while (!findPath(m, START, { x, y })) {
      if (x !== 20) x += Math.sign(20 - x); else y += 1;
      if (t[y][x] === 'eau') t[y][x] = 'pont'; else if (!walkable(m, x, y)) t[y][x] = 'terre';
    }
  }
  return m;
}

/** Copie de la carte où le pont est barré. */
export function closeBridge(m: WorldMap): WorldMap {
  return { tiles: m.tiles.map((row, y) => (y === BRIDGE_ROW ? row.map((t) => (t === 'pont' ? 'cloture' : t)) : row)) };
}

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Plus court chemin (A*, huit directions, sans couper les angles).
 * Renvoie les cases à parcourir sans le départ, ou null si c'est impossible.
 */
export function findPath(m: WorldMap, from: Point, to: Point, limit = 4000): Point[] | null {
  if (!walkable(m, to.x, to.y)) return null;
  const key = (x: number, y: number) => y * MAP_W + x;
  const goal = key(to.x, to.y);
  const cost = new Map<number, number>([[key(from.x, from.y), 0]]);
  const prev = new Map<number, number>();
  const heap: [number, number][] = [[0, key(from.x, from.y)]];
  const h = (x: number, y: number) => { const a = Math.abs(x - to.x), b = Math.abs(y - to.y); return Math.max(a, b) + 0.414 * Math.min(a, b); };
  const push = (e: [number, number]) => {
    let i = heap.push(e) - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let s = i; const l = 2 * i + 1;
        if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
        if (l + 1 < heap.length && heap[l + 1][0] < heap[s][0]) s = l + 1;
        if (s === i) break;
        [heap[s], heap[i]] = [heap[i], heap[s]]; i = s;
      }
    }
    return top[1];
  };
  const done = new Set<number>();
  while (heap.length && limit-- > 0) {
    const cur = pop();
    if (cur === goal) {
      const out: Point[] = [];
      for (let k = cur; k !== key(from.x, from.y); k = prev.get(k)!) out.push({ x: k % MAP_W, y: Math.floor(k / MAP_W) });
      return out.reverse();
    }
    if (done.has(cur)) continue;
    done.add(cur);
    const cx = cur % MAP_W, cy = Math.floor(cur / MAP_W);
    for (const [dx, dy] of DIRS) {
      const x = cx + dx, y = cy + dy;
      if (!walkable(m, x, y) || (dx && dy && (!walkable(m, cx + dx, cy) || !walkable(m, cx, cy + dy)))) continue;
      const c = cost.get(cur)! + (dx && dy ? 1.414 : 1), k = key(x, y);
      if (c < (cost.get(k) ?? Infinity)) { cost.set(k, c); prev.set(k, cur); push([c + h(x, y), k]); }
    }
  }
  return null;
}

/** Case praticable la plus proche, pour qu'un tap sur un arbre ou un toit mène à côté. */
export function nearestWalkable(m: WorldMap, p: Point, from: Point): Point | null {
  for (let r = 0; r < 7; r++) {
    let best: Point | null = null, bestD = Infinity;
    for (let y = p.y - r; y <= p.y + r; y++) for (let x = p.x - r; x <= p.x + r; x++) {
      if (Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) !== r || !walkable(m, x, y)) continue;
      const d = Math.hypot(x - p.x, y - p.y) * 100 + Math.hypot(x - from.x, y - from.y);
      if (d < bestD && findPath(m, from, { x, y })) { best = { x, y }; bestD = d; }
    }
    if (best) return best;
  }
  return null;
}
