import { describe, expect, it } from 'vitest';
import { castOf } from '../src/engine/cast';
import { createCombat, endRound, seeded } from '../src/engine/combat';
import { RACES, TRADES } from '../src/engine/data';
import * as J from '../src/engine/journey';
import { buildMap, closeBridge, FARM, findPath, SPAWNS, START, walkable } from '../src/engine/map';
import { invest, learnTrade } from '../src/engine/progression';
import * as S from '../src/engine/story';
import type { ClassId, Gender, RaceId } from '../src/engine/types';
import { BUILD } from './balance';
import { careful } from './bot';

const map = closeBridge(buildMap());
const races = Object.keys(RACES) as RaceId[];
const orders = (list: S.MateId[]): S.MateId[][] => (list.length < 2 ? [list] : list.flatMap((x) => orders(list.filter((y) => y !== x)).map((r) => [x, ...r])));

/** Joue le lot 1 entier, dialogues compris. Renvoie les défaites par combat. */
function playChapter(race: RaceId, gender: Gender, trade: ClassId, order: S.MateId[], seed: number) {
  const j = J.newChapter('Test', race, gender);
  const story = j.story!;
  const rng = seeded(seed);
  const lost: string[] = [];
  const read = (id: S.DialogueId) => {
    const beats = S.dialogue(id, castOf(j));
    expect(beats.length, id).toBeGreaterThan(0);
    const lines = beats.flatMap((b) => (S.isChoice(b) ? b.options.flatMap((o) => o.reply) : [b]));
    for (const l of lines) { expect(l.text.length, `${id} : ${l.text}`).toBeGreaterThan(3); expect(l.text.length, `${id} : ${l.text}`).toBeLessThanOrEqual(150); expect(l.text).not.toMatch(/undefined|null/); }
    const out = S.finish(id, story);
    if (out?.type === 'rejoint') J.recruit(j, out.mate);
    if (out?.type === 'combat') fight(out.fight);
    return out;
  };
  const drain = () => { while (story.queue.length) read(story.queue[0]); };
  const rest = () => { if (J.sleepAtInn(j, 'potage', 'hypocras') === null) J.sleepInStable(j); for (const h of j.party) for (const id of BUILD[h.classId]) if (h.points) invest(h, id); };
  const fight = (id: S.FightId) => {
    for (let tries = 0; tries < 8; tries++) {
      const spawn = S.storyFight(id, castOf(j));
      const s = createCombat(j.party, J.spawnFight(spawn, j.party.length), Math.floor(rng() * 1e9), J.condition(j));
      while (s.outcome === 'encours' && s.round < 40) { careful(s); endRound(s); }
      if (s.outcome === 'victoire') { J.winFight(j, spawn, s, rng); j.xp += S.storyXp(id); S.fightWon(id, story); return s.round; }
      lost.push(id); J.loseFight(j);
    }
    throw new Error(`Bloqué sur ${id} : ${race} ${trade}`);
  };
  const place = () => read(S.places(castOf(j))[0].dialogue);

  drain(); read('mere'); read('consul-attente'); place(); drain();
  expect(story.stage).toBe('consul');
  expect(read(S.talk('consul', castOf(j)))).toBeNull();
  for (const m of S.MATES) expect(read(S.talk(m.id, castOf(j)))).toEqual({ type: 'metier', trade: m.trade });
  learnTrade(j.party[0], trade); J.outfit(j); S.tradeChosen(story); drain(); rest();
  for (const id of order) {
    expect(S.goals(castOf(j)).length).toBeGreaterThan(0);
    expect(S.talk(id, castOf(j))).toBe(`cas-${id}`);
    read(`cas-${id}`);
    for (const o of order) if (!j.party.some((h) => h.id === o)) expect(S.talk(o, castOf(j))).toBe(`occupe-${o}`);
    place(); drain(); rest();
  }
  expect(story.stage).toBe('synthese');
  expect(j.party.length).toBe(4);
  expect(new Set(j.party.map((h) => h.classId)).size).toBe(4);
  read(S.talk('consul', castOf(j))); place(); drain();
  expect(story.stage).toBe('fin');
  expect(J.isValidJourney(JSON.parse(JSON.stringify(j)))).toBe(true);
  return { lost, level: J.levelFor(j.xp) };
}

describe('histoire', () => {
  it('va au bout avec chaque race, chaque métier et chaque ordre de compagnons', () => {
    const lost: Record<string, number> = {};
    let runs = 0;
    for (const race of races) for (const trade of TRADES) for (const order of orders(S.MATES.filter((m) => m.trade !== trade).map((m) => m.id))) {
      const r = playChapter(race, runs % 2 ? 'f' : 'm', trade, order, ++runs);
      for (const id of r.lost) lost[id] = (lost[id] ?? 0) + 1;
      expect(r.level).toBeGreaterThanOrEqual(3);
    }
    console.log(runs, 'parties, défaites :', lost);
    // Un joueur attentif perd rarement un combat de l'histoire.
    for (const [id, n] of Object.entries(lost)) expect(n / runs, id).toBeLessThan(0.15);
    expect(lost.panier ?? 0).toBe(0);
  });

  it('tous les lieux et personnages sont accessibles, pont fermé', () => {
    const j = J.newChapter('Test', 'nain', 'm');
    const c = castOf(j);
    const pts = [...S.npcs(c).map((n) => n.pos), ...S.MATES.map((m) => m.place), { x: 26, y: 34 }, { x: 19, y: 20 }, START];
    for (const p of pts) { expect(walkable(map, p.x, p.y), JSON.stringify(p)).toBe(true); expect(findPath(map, FARM, p), JSON.stringify(p)).not.toBeNull(); }
    expect(findPath(map, START, { x: 20, y: 5 })).toBeNull();
  });

  it('ne met aucun monstre libre dans le prologue ni à côté d’un lieu actif', () => {
    const j = J.newChapter('Test', 'nain', 'm');
    expect(S.storySpawns(castOf(j), SPAWNS)).toEqual([]);
    j.story!.stage = 'enquetes';
    learnTrade(j.party[0], 'sergent');
    for (const m of S.MATES.slice(1)) {
      j.story!.cases = { aubree: 'attente', gaucelm: 'attente', melisende: 'attente', peirol: 'attente', [m.id]: 'encours' };
      const list = S.storySpawns(castOf(j), SPAWNS);
      expect(list.length).toBeGreaterThan(2);
      for (const s of list) expect(Math.hypot(s.x - m.place.x, s.y - m.place.y)).toBeGreaterThan(6);
    }
  });
});
