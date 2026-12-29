import { findPath, INN_DOOR, MINE_DOOR, nearestWalkable, NODES, regionAt, SPAWNS, walkable, type Point, type Spawn, type WorldMap, type Zone } from './map';
import { MINE_EXIT, MINE_NODES } from './mine';
import type { MonsterId } from './types';

/** Un déplacement case par case ; `x` et `y` sont interpolés entre deux cases. */
interface Mover { x: number; y: number; cell: Point; path: Point[] }

export interface Foe extends Mover {
  spawn: Spawn;
  mode: 'errance' | 'poursuite' | 'retour';
  /** Attente avant le prochain pas d'errance, ou avant de recalculer la poursuite. */
  timer: number;
  /** Après une fuite, il laisse filer l'équipe un moment. */
  stunned: number;
}

export type WorldEvent =
  | { type: 'combat'; spawn: Spawn }
  | { type: 'auberge' }
  /** Entrée ou sortie de la mine. */
  | { type: 'passage'; to: Zone }
  | { type: 'recolte'; nodeId: string }
  | { type: 'repere'; spawn: Spawn };

export const HERO_SPEED = 5.4;
const TRAITS: Record<MonsterId, { speed: number; sight: number }> = {
  loup: { speed: 4.7, sight: 4.5 }, routier: { speed: 4.1, sight: 4.2 }, noye: { speed: 3.3, sight: 3.6 }, quintaine: { speed: 0, sight: 0 },
  arbaletrier: { speed: 3.8, sight: 5 }, chef: { speed: 0, sight: 0 }, drac: { speed: 0, sight: 0 },
};
/** Au-delà de cette distance de son repaire, un monstre renonce. */
const LEASH = 9;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function advance(m: Mover, step: number, onCell?: (c: Point) => boolean | void) {
  while (step > 0 && m.path.length) {
    const next = m.path[0];
    const d = dist(m, next);
    if (d > step) {
      m.x += ((next.x - m.x) / d) * step;
      m.y += ((next.y - m.y) / d) * step;
      return;
    }
    step -= d;
    m.x = next.x; m.y = next.y;
    m.cell = m.path.shift()!;
    if (onCell?.(m.cell)) return;
  }
}

export class World {
  hero: Mover;
  foes: Foe[];
  /** Répit après un combat ou une fuite, en secondes. */
  grace = 1.5;

  constructor(readonly map: WorldMap, start: Point, defeated: string[], private gathered: string[], private rng: () => number, spawns: Spawn[] = SPAWNS, private zone: Zone = 'pays') {
    const at = walkable(map, start.x, start.y) ? start : nearestWalkable(map, start, start) ?? start;
    this.hero = { x: at.x, y: at.y, cell: { ...at }, path: [] };
    this.foes = spawns.filter((s) => !defeated.includes(s.id)).map((spawn) => ({
      spawn, x: spawn.x, y: spawn.y, cell: { x: spawn.x, y: spawn.y }, path: [], mode: 'errance', timer: this.rng() * 3, stunned: 0,
    }));
  }

  /** Va vers une case, ou à côté si elle est bloquée. */
  goTo(p: Point): Point | null {
    const target = nearestWalkable(this.map, p, this.hero.cell);
    if (!target) return null;
    const path = findPath(this.map, this.hero.cell, target);
    if (!path) return null;
    this.hero.path = this.smooth(path);
    return target;
  }

  /** Finit d'abord le pas en cours, sauf si le nouveau chemin y passe déjà. */
  private smooth(path: Point[]): Point[] {
    const { hero } = this;
    const between = hero.x !== hero.cell.x || hero.y !== hero.cell.y;
    return between && dist(hero, path[0] ?? hero.cell) > 1.5 ? [{ ...hero.cell }, ...path] : path;
  }

  /** Clavier : un pas dans une direction, en glissant le long des obstacles. */
  walk(dx: number, dy: number) {
    const { hero, map } = this;
    if (hero.path.length || (!dx && !dy)) return;
    const c = hero.cell;
    const ok = (x: number, y: number) => walkable(map, c.x + x, c.y + y);
    if (dx && dy && ok(dx, 0) && ok(0, dy) && ok(dx, dy)) hero.path = [{ x: c.x + dx, y: c.y + dy }];
    else if (dx && ok(dx, 0)) hero.path = [{ x: c.x + dx, y: c.y }];
    else if (dy && ok(0, dy)) hero.path = [{ x: c.x, y: c.y + dy }];
  }

  stop() { this.hero.path = this.hero.path.slice(0, 1); }

  update(dt: number): WorldEvent[] {
    const ev: WorldEvent[] = [];
    this.grace = Math.max(0, this.grace - dt);
    advance(this.hero, HERO_SPEED * dt, (c) => {
      const node = (this.zone === 'mine' ? MINE_NODES : NODES).find((n) => n.x === c.x && n.y === c.y && !this.gathered.includes(n.id));
      if (node) ev.push({ type: 'recolte', nodeId: node.id });
      const on = (d: Point) => c.y === d.y && (c.x === d.x || c.x === d.x + 1);
      const door: WorldEvent | null = this.zone === 'mine' ? (on(MINE_EXIT) ? { type: 'passage', to: 'pays' } : null)
        : on(INN_DOOR) ? { type: 'auberge' } : on(MINE_DOOR) ? { type: 'passage', to: 'mine' } : null;
      if (door) {
        this.hero.path = [];
        ev.push(door);
        return true;
      }
      return false;
    });
    for (const f of this.foes) {
      this.think(f, dt, ev);
      const t = TRAITS[f.spawn.monsters[0]];
      advance(f, dt * (f.mode === 'poursuite' ? t.speed : f.mode === 'retour' ? 2.6 : 1.3));
      if (!this.grace && !f.stunned && dist(f, this.hero) < 0.8) {
        ev.push({ type: 'combat', spawn: f.spawn });
        break;
      }
    }
    return ev;
  }

  private think(f: Foe, dt: number, ev: WorldEvent[]) {
    f.stunned = Math.max(0, f.stunned - dt);
    f.timer -= dt;
    const home = f.spawn;
    const d = dist(f, this.hero);
    const safe = regionAt(this.hero.cell.y, this.zone) === 'bourg' || this.grace > 0 || f.stunned > 0;
    const sight = TRAITS[home.monsters[0]].sight;
    if (f.mode === 'poursuite') {
      if (safe || d > sight + 3.5 || dist(f, home) > LEASH) { this.send(f, home, 'retour'); return; }
      if (f.timer <= 0) {
        f.timer = 0.3;
        const path = findPath(this.map, f.cell, this.hero.cell, 500);
        // Le pas en cours continue, pour ne pas tressauter.
        if (path?.length) f.path = path;
        else if (path) f.path = [{ ...this.hero.cell }];
      }
      return;
    }
    if (!safe && d < sight && dist(this.hero, home) < LEASH) {
      const path = findPath(this.map, f.cell, this.hero.cell, 300);
      // Il faut un accès raisonnable : pas de poursuite à travers la rivière.
      if (path && path.length < sight * 2.2) {
        f.mode = 'poursuite'; f.path = path; f.timer = 0.3;
        ev.push({ type: 'repere', spawn: home });
        return;
      }
    }
    if (f.path.length) return;
    if (f.mode === 'retour') { f.mode = 'errance'; f.timer = 1; }
    if (f.timer > 0) return;
    f.timer = 1 + this.rng() * 2.5;
    const p = { x: home.x + Math.round(this.rng() * 4 - 2), y: home.y + Math.round(this.rng() * 4 - 2) };
    if (walkable(this.map, p.x, p.y) && regionAt(p.y, this.zone) !== 'bourg') f.path = (findPath(this.map, f.cell, p, 120) ?? []).slice(0, 5);
  }

  private send(f: Foe, to: Point, mode: Foe['mode']) {
    f.mode = mode;
    f.path = findPath(this.map, f.cell, { x: to.x, y: to.y }) ?? [];
  }

  remove(spawnId: string) { this.foes = this.foes.filter((f) => f.spawn.id !== spawnId); }

  /** L'équipe s'échappe : le groupe la laisse filer. */
  fled(spawnId: string) {
    this.grace = 2.5;
    const f = this.foes.find((x) => x.spawn.id === spawnId);
    if (f) { f.stunned = 5; this.send(f, f.spawn, 'retour'); }
  }
}
