import { describe, expect, it } from 'vitest';
import { createCombat, endRound, seeded } from '../src/engine/combat';
import * as J from '../src/engine/journey';
import { buildMap, findPath, INN_DOOR, NODES, regionAt, SPAWNS, START, walkable } from '../src/engine/map';
import { invest } from '../src/engine/progression';
import { World } from '../src/engine/world';
import { BUILD } from './balance';
import { careful, naive, type Bot } from './bot';

const map = buildMap();

describe('carte', () => {
  it('relie tous les monstres, les plantes et l’auberge', () => {
    for (const p of [...SPAWNS, ...NODES, INN_DOOR]) {
      expect(walkable(map, p.x, p.y), JSON.stringify(p)).toBe(true);
      expect(findPath(map, START, p), JSON.stringify(p)).not.toBeNull();
    }
  });
  it('est identique à chaque lancement', () => expect(buildMap()).toEqual(map));
  it('ne coupe pas les angles et ne traverse rien', () => {
    const path = findPath(map, START, SPAWNS.at(-1)!)!;
    let c = START;
    for (const p of path) {
      expect(Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y))).toBe(1);
      expect(walkable(map, p.x, p.y) && walkable(map, c.x, p.y) && walkable(map, p.x, c.y)).toBe(true);
      c = p;
    }
  });
});

describe('monde', () => {
  const run = (w: World, seconds: number, each?: () => void) => {
    const out = [];
    for (let t = 0; t < seconds; t += 1 / 30) { each?.(); out.push(...w.update(1 / 30)); }
    return out;
  };
  it('mène à côté quand on touche un obstacle, et entre à l’auberge par la porte', () => {
    const w = new World(map, START, SPAWNS.map((s) => s.id), [], seeded(1));
    expect(w.goTo({ x: 13, y: 47 })).toBeTruthy();
    w.goTo(INN_DOOR);
    expect(run(w, 5).some((e) => e.type === 'auberge')).toBe(true);
  });
  it('un monstre repère, poursuit et déclenche le combat si on reste là', () => {
    const s = SPAWNS[0];
    const w = new World(map, { x: s.x - 4, y: s.y }, [], [], seeded(2));
    const ev = run(w, 8);
    expect(ev.some((e) => e.type === 'repere')).toBe(true);
    expect(ev.some((e) => e.type === 'combat' && e.spawn.id === s.id)).toBe(true);
  });
  it('se sème en courant vers le bourg', () => {
    const w = new World(map, { x: 24, y: 40 }, SPAWNS.slice(1).map((s) => s.id), [], seeded(3));
    w.foes[0].mode = 'poursuite';
    w.goTo(START);
    expect(run(w, 12).some((e) => e.type === 'combat')).toBe(false);
    expect(w.foes[0].mode).not.toBe('poursuite');
  });
  it('laisse un répit après une fuite', () => {
    const s = SPAWNS[0];
    const w = new World(map, { x: s.x, y: s.y }, [], [], seeded(4));
    w.fled(s.id);
    expect(run(w, 2.4).some((e) => e.type === 'combat')).toBe(false);
  });
  it('n’entre jamais dans un obstacle, même en marchant au hasard', () => {
    const rng = seeded(5);
    const w = new World(map, START, SPAWNS.map((s) => s.id), [], rng);
    let dir = [0, 0];
    run(w, 60, () => {
      if (rng() < 0.1) dir = [Math.floor(rng() * 3) - 1, Math.floor(rng() * 3) - 1];
      w.walk(dir[0], dir[1]);
      expect(walkable(map, w.hero.cell.x, w.hero.cell.y)).toBe(true);
    });
  });
});

describe('voyage', () => {
  it('fait payer la fatigue en PV maximum', () => {
    const j = J.newJourney();
    const full = J.maxHpOf(j, j.party[0]);
    j.fatigue = 50;
    expect(J.maxHpOf(j, j.party[0])).toBe(Math.round(full * 0.9));
    j.fatigue = 100;
    expect(J.maxHpOf(j, j.party[0])).toBe(Math.round(full * 0.6));
  });
  it('ne compte une région qu’une fois par sortie', () => {
    const j = J.newJourney();
    expect([J.enterRegion(j, 'chemin'), J.enterRegion(j, 'chemin'), J.enterRegion(j, 'bourg')]).toEqual([true, false, false]);
    expect(j.fatigue).toBe(J.RULES.fatigueRegion);
  });
  it('limite les repas à trois, à deux rations pour un sang-de-géant', () => {
    const j = J.newJourney();
    expect(J.mealCost(j)).toBe(5);
    j.rations = 40;
    j.hp.peirol = 1;
    expect([J.eat(j), J.eat(j), J.eat(j), J.eat(j)]).toEqual([true, true, true, false]);
    expect(j.rations).toBe(25);
    expect(j.hp.peirol).toBeGreaterThan(1);
  });
  it('un bivouac ne descend pas la fatigue sous 30, une fois par sortie', () => {
    const j = J.newJourney();
    expect(J.camp(j)).toBe(false); // au bourg
    j.pos = { x: 20, y: 38 };
    j.fatigue = 45;
    expect(J.camp(j)).toBe(true);
    expect(j.fatigue).toBe(30);
    expect(J.camp(j)).toBe(false);
    const k = J.newJourney();
    k.pos = { x: 20, y: 38 }; k.fatigue = 12;
    J.camp(k);
    expect(k.fatigue).toBe(12);
  });
  it('ne valide les niveaux qu’après une nuit', () => {
    const j = J.newJourney();
    j.xp = J.xpFor(3);
    expect([J.pendingLevels(j), j.party[0].level]).toEqual([2, 1]);
    j.trip.defeated.push('c1'); j.fatigue = 80;
    expect(J.sleepAtInn(j, 'potage', 'cervoise')).toBe(2);
    expect([j.party[0].level, j.party[0].points, j.fatigue, j.trip.defeated.length]).toEqual([3, 2, 0, 0]);
    expect(j.hp.aubree).toBe(J.maxHpOf(j, j.party[0]));
  });
  it('dort à l’étable sans argent, sans bonus', () => {
    const j = J.newJourney();
    j.coins = 0; j.dish = 'gibier';
    expect(J.sleepAtInn(j, 'potage', 'hypocras')).toBeNull();
    J.sleepInStable(j);
    expect(j.dish).toBeNull();
  });
  it('envoie au coffre ce qui ne rentre plus dans le sac', () => {
    const j = J.newJourney();
    j.bag = { fer: J.RULES.bagSlots * J.RULES.stack };
    J.addItem(j, 'croc', 3);
    expect([j.bag.croc, j.chest.croc]).toEqual([undefined, 3]);
    J.storeAll(j);
    expect(j.bag).toEqual({});
    J.moveItem(j, 'croc', 'sac');
    expect(j.bag.croc).toBe(3);
  });
  it('garde les blessures, et fait perdre 10 % des deniers à la défaite', () => {
    const j = J.newJourney();
    const s = createCombat(j.party, J.spawnFight(SPAWNS[0]), 1, J.condition(j));
    s.heroes[0].hp = 7; s.heroes[1].hp = 0;
    J.winFight(j, SPAWNS[0], s, seeded(1));
    expect([j.hp.aubree, j.hp.gaucelm]).toEqual([7, 1]);
    expect(createCombat(j.party, J.spawnFight(SPAWNS[1]), 1, J.condition(j)).heroes[0].hp).toBe(7);
    j.coins = 50;
    expect(J.loseFight(j).lost).toBe(5);
    expect(regionAt(j.pos.y)).toBe('bourg');
  });
  it('relit sa propre sauvegarde et refuse une sauvegarde abîmée', () => {
    expect(J.isValidJourney(JSON.parse(JSON.stringify(J.newJourney())))).toBe(true);
    expect(J.isValidJourney({ version: 1 })).toBe(false);
  });
});

/** Joue des sorties entières : combats du plus fort abordable au plus faible, repos quand il faut. */
export function campaign(bot: Bot, seed: number, maxTrips = 14) {
  const j = J.newJourney();
  const rng = seeded(seed);
  const trips: number[] = [];
  const hp = () => j.party.reduce((a, h) => a + j.hp[h.id] / J.maxHpOf(j, h), 0) / 4;
  while (trips.length < maxTrips && !j.finished) {
    let fights = 0, lost = false;
    for (;;) {
      const next = SPAWNS.filter((s) => !j.trip.defeated.includes(s.id) && s.level <= j.party[0].level + 1).sort((a, b) => b.level - a.level)[0];
      if (next) j.pos = { x: next.x, y: next.y };
      while (hp() < 0.6 && (J.eat(j) || J.camp(j)));
      if (!next || hp() < 0.5 || j.fatigue >= 75) break;
      J.enterRegion(j, regionAt(next.y));
      const s = createCombat(j.party, J.spawnFight(next), Math.floor(rng() * 1e9), J.condition(j));
      while (s.outcome === 'encours' && s.round < 40) { bot(s); endRound(s); }
      fights++;
      if (s.outcome !== 'victoire') { J.loseFight(j); lost = true; break; }
      J.winFight(j, next, s, rng);
      if (j.finished) break;
    }
    trips.push(fights);
    if (!lost && !j.finished) {
      J.buyRations(j, Math.max(0, Math.min(15 - j.rations, j.coins - J.RULES.innPrice)));
      if (J.sleepAtInn(j, 'potage', 'hypocras') === null) J.sleepInStable(j);
    }
    if (bot === careful) for (const h of j.party) for (const id of BUILD[h.classId]) if (h.points) invest(h, id);
  }
  return { trips, finished: j.finished, coins: j.coins };
}

describe('rythme', () => {
  it('un joueur attentif finit la zone en 4 à 9 sorties, un joueur passif n’y arrive pas', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = campaign(careful, seed);
      expect(r.finished).toBe(true);
      expect(r.trips.length).toBeGreaterThanOrEqual(4);
      expect(r.trips.length).toBeLessThanOrEqual(9);
      const n = campaign(naive, seed);
      expect(n.finished).toBe(false);
    }
  });
});
