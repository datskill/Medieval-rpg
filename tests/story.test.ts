import { describe, expect, it } from 'vitest';
import { castOf } from '../src/engine/cast';
import { createCombat, endRound, seeded } from '../src/engine/combat';
import { RACES, TRADES } from '../src/engine/data';
import * as J from '../src/engine/journey';
import { buildMap, closeBridge, FARM, findPath, SPAWNS, START, walkable } from '../src/engine/map';
import { invest, learnTrade } from '../src/engine/progression';
import * as S from '../src/engine/story';
import type { ClassId, Gender, RaceId } from '../src/engine/types';
import type { Spawn } from '../src/engine/map';
import { BUILD } from './balance';
import { careful } from './bot';
import * as M from '../src/engine/mine';
import { folkTalk, freeCaptive, finishSide, openChest, shopTalk, sideOffers, sidePlaces, storyGift, DONE } from '../src/engine/side';
import { bestFor, wear } from '../src/engine/town';

const map = closeBridge(buildMap());
const races = Object.keys(RACES) as RaceId[];
const orders = (list: S.MateId[]): S.MateId[][] => (list.length < 2 ? [list] : list.flatMap((x) => orders(list.filter((y) => y !== x)).map((r) => [x, ...r])));

/** Joue le chapitre entier, dialogues compris. Renvoie les défaites par combat. */
function playChapter(race: RaceId, gender: Gender, trade: ClassId, order: S.MateId[], seed: number) {
  const j = J.newChapter('Test', race, gender);
  const story = j.story!;
  const rng = seeded(seed);
  const lost: string[] = [];
  const rounds: Record<string, number> = {};
  const note = (id: string, s: { round: number; heroes: { hp: number; maxHp: number }[] }) => { rounds[id] = s.round; rounds[`${id} pv`] = s.heroes.reduce((a, h) => a + h.hp / h.maxHp, 0) / s.heroes.length; };
  /** Porte ce qui est clairement meilleur, sans jamais rien fabriquer. */
  const dress = () => { for (const g of [...j.gear]) { const b = bestFor(j, g); if (b && b.delta.score > 0) wear(j, b.hero, g.uid); } };
  const read = (id: S.DialogueId) => {
    const beats = S.dialogue(id, castOf(j));
    expect(beats.length, id).toBeGreaterThan(0);
    const lines = beats.flatMap((b) => (S.isChoice(b) ? b.options.flatMap((o) => o.reply) : [b]));
    for (const l of lines) { expect(l.text.length, `${id} : ${l.text}`).toBeGreaterThan(3); expect(l.text.length, `${id} : ${l.text}`).toBeLessThanOrEqual(150); expect(l.text).not.toMatch(/undefined|null/); }
    const out = S.finish(id, story) ?? finishSide(id, j);
    storyGift(j, id);
    if (out?.type === 'libre') freeCaptive(j, out.id);
    if (out?.type === 'coffre') expect(openChest(j, out.id, rng)).not.toBeNull();
    if (out?.type === 'rejoint') J.recruit(j, out.mate);
    if (out?.type === 'combat') fight(out.fight);
    return out;
  };
  const drain = () => { while (story.queue.length) read(story.queue[0]); };
  const spend = () => { for (const h of j.party) for (const id of BUILD[h.classId]) if (h.points) invest(h, id); };
  const rest = () => { if (J.sleepAtInn(j, 'potage', 'hypocras') === null) J.sleepInStable(j); spend(); };
  /** Un groupe libre, sur la carte ou dans la mine. */
  const roam = (spawn: Spawn) => {
    for (let tries = 0; tries < 8; tries++) {
      while (j.fatigue >= 45 && J.eat(j));
      const s = createCombat(j.party, J.spawnFight(spawn, j.party.length, true), Math.floor(rng() * 1e9), J.condition(j));
      while (s.outcome === 'encours' && s.round < 40) { careful(s); endRound(s); }
      if (s.outcome === 'victoire') { note(spawn.id, s); J.winFight(j, spawn, s, rng); dress(); return; }
      lost.push(spawn.id); J.loseFight(j); spend(); if (spawn.id.startsWith('m')) j.zone = 'mine';
    }
    throw new Error(`Bloqué sur ${spawn.id}`);
  };
  const fight = (id: S.FightId) => {
    for (let tries = 0; tries < 8; tries++) {
      const spawn = S.storyFight(id, castOf(j));
      const s = createCombat(j.party, J.spawnFight(spawn, j.party.length, true), Math.floor(rng() * 1e9), J.condition(j));
      while (s.outcome === 'encours' && s.round < 40) { careful(s); endRound(s); }
      if (s.outcome === 'victoire') { J.winFight(j, spawn, s, rng); j.xp += S.storyXp(id); S.fightWon(id, story); note(id, s); dress(); return s.round; }
      lost.push(id); J.loseFight(j); spend();
      if (id === 'chef') j.zone = 'mine';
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
  expect(story.stage).toBe('passeur');
  const meet = (id: S.NpcId) => { expect(S.npcs(castOf(j)).some((x) => x.id === id), id).toBe(true); return read(S.talk(id, castOf(j))); };

  // La bergère, puis le passeur et son pont.
  expect(sideOffers(j)).toContainEqual(S.BERGERE);
  read(folkTalk('bergere', j)!); read(sidePlaces(j)[0].dialogue); drain(); read(folkTalk('bergere', j)!);
  expect(story.side.bergere).toBe(DONE);
  rest();
  expect(S.bridgeClosed(story)).toBe(true);
  meet('passeur'); drain();
  expect([story.stage, S.bridgeClosed(story)]).toEqual(['mine', false]);
  read(folkTalk('passeur', j)!); expect(shopTalk('marche', j)).toBe('q-marche-0'); read('q-marche-0'); read(shopTalk('marche', j)!); read(folkTalk('passeur', j)!);
  expect(S.npcs(castOf(j)).some((x) => x.id === 'barque')).toBe(true);
  rest();

  // La mine : six salles, trois captifs, deux leviers, trois coffres, un chef.
  j.zone = 'mine';
  read('entree-mine');
  const before = j.party[0].level;
  expect(meet('captif-a')).toBeNull();
  expect(story.mine!.free).toEqual([]);
  for (const sp of S.storySpawns(castOf(j), SPAWNS)) roam(sp);
  for (const x of M.CAPTIVES) { j.trip.defeated.push(x.guard); expect(meet(x.id)).toEqual({ type: 'libre', id: x.id }); }
  expect(S.places(castOf(j))).toEqual([]);
  meet('levier-o'); expect(meet('levier-e')).toEqual({ type: 'grilles' });
  for (const x of M.CHESTS) meet(x.id);
  delete j.zone; rest(); j.zone = 'mine';
  place(); drain();
  expect(story.stage).toBe('retour');
  expect(S.storySpawns(castOf(j), SPAWNS)).toEqual([]);
  delete j.zone; rest();
  expect(S.storySpawns({ ...castOf(j), zone: 'mine' }, SPAWNS)).toEqual([]);
  meet('consul'); expect(story.stage).toBe('drac');
  const bossLevel = j.party[0].level;
  place(); drain();
  expect([story.stage, j.larmeSeen, j.bag.larme]).toEqual(['maison', true, 1]);
  expect(meet('mere')).toEqual({ type: 'fin' });
  for (j.nights = 0; j.nights < 3; j.nights++) meet('azalais');
  for (const id of ['libre-a', 'libre-b', 'libre-c', 'passeur', 'bergere', 'consul', 'mere'] as const) meet(id);
  expect([story.stage, S.goals(castOf(j))]).toEqual(['acheve', []]);
  expect(J.isValidJourney(JSON.parse(JSON.stringify(j)))).toBe(true);
  return { lost, level: J.levelFor(j.xp), mine: before, boss: bossLevel, rounds };
}

describe('histoire', () => {
  it('va au bout avec chaque race, chaque métier et chaque ordre de compagnons', () => {
    const lost: Record<string, number> = {};
    let runs = 0;
    const sum: Record<string, number> = {};
    for (const race of races) for (const trade of TRADES) for (const order of orders(S.MATES.filter((m) => m.trade !== trade).map((m) => m.id))) {
      const r = playChapter(race, runs % 2 ? 'f' : 'm', trade, order, ++runs);
      for (const [k, v] of Object.entries({ ...r.rounds, nivMine: r.mine, nivDrac: r.boss, nivFin: r.level })) sum[k] = (sum[k] ?? 0) + v;
      for (const id of r.lost) lost[id] = (lost[id] ?? 0) + 1;
      expect(r.level).toBeGreaterThanOrEqual(3);
    }
    console.log(runs, 'parties, défaites :', lost, Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, +(v / runs).toFixed(2)])));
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
