import { describe, expect, it } from 'vitest';
import { act, createCombat, endRound, seeded } from '../src/engine/combat';
import { castOf } from '../src/engine/cast';
import * as J from '../src/engine/journey';
import { BOAT, buildMap, closeBridge, FERRY, findPath, GOUR, MINE_DOOR, MINE_OUT, SPAWNS, START, walkable } from '../src/engine/map';
import * as M from '../src/engine/mine';
import { invest, learnTrade } from '../src/engine/progression';
import { openChest } from '../src/engine/side';
import * as S from '../src/engine/story';
import { World } from '../src/engine/world';
import { partyAt } from './balance';
import { careful, naive, type Bot } from './bot';

const chapter = (stage: S.Stage) => {
  const j = J.newChapter('Test', 'humain', 'f');
  learnTrade(j.party[0], 'sergent'); J.outfit(j);
  for (const id of ['gaucelm', 'melisende', 'peirol']) J.recruit(j, id);
  j.story!.stage = stage; j.story!.queue = [];
  return j;
};

describe('la mine', () => {
  const shut = M.buildMine(false), open = M.buildMine(true);
  it('mène partout, sauf chez le chef tant que les grilles sont baissées', () => {
    const pts = [...M.MINE_SPAWNS, ...M.MINE_NODES, ...M.LEVERS.map((x) => x.pos), ...M.CAPTIVES.map((x) => x.pos), ...M.CHESTS.filter((x) => x.id !== 'coffre-3').map((x) => x.pos), M.MINE_EXIT];
    for (const p of pts) expect(findPath(shut, M.MINE_START, p), JSON.stringify(p)).not.toBeNull();
    expect(findPath(shut, M.MINE_START, M.CHIEF_POS)).toBeNull();
    expect(findPath(open, M.MINE_START, M.CHIEF_POS)).not.toBeNull();
  });
  it('repeuple après une nuit tant que le chef vit, puis plus jamais', () => {
    const j = chapter('mine');
    j.zone = 'mine';
    j.trip.defeated.push('m1');
    J.sleepInStable(j);
    expect(j.trip.defeated).toEqual([]);
    expect(S.storySpawns(castOf(j), SPAWNS).length).toBe(6);
    for (const stage of ['retour', 'drac', 'maison', 'acheve'] as const) {
      j.story!.stage = stage;
      J.sleepInStable(j);
      expect(S.storySpawns(castOf(j), SPAWNS)).toEqual([]);
      expect(S.places(castOf(j))).toEqual([]);
    }
  });
  it('garde leviers, captifs et coffres après une nuit ou une défaite', () => {
    const j = chapter('mine');
    j.zone = 'mine';
    S.finish('levier-o', j.story!); S.finish('captif-a', j.story!);
    expect(openChest(j, 'coffre-1', seeded(1))).not.toBeNull();
    J.loseFight(j);
    expect([j.zone, j.pos]).toEqual([undefined, START]);
    expect(j.story!.mine).toEqual({ levers: ['levier-o'], free: ['captif-a'], chests: ['coffre-1'] });
    expect(openChest(j, 'coffre-1', seeded(1))).toBeNull();
    expect(J.isValidJourney(JSON.parse(JSON.stringify(j)))).toBe(true);
  });
  it('fait entrer et sortir par les portes', () => {
    const step = (w: World, p: { x: number; y: number }) => { w.goTo(p); const ev = []; for (let i = 0; i < 200; i++) ev.push(...w.update(0.05)); return ev.find((e) => e.type === 'passage'); };
    expect(step(new World(buildMap(), MINE_OUT, [], [], seeded(1), []), MINE_DOOR)).toEqual({ type: 'passage', to: 'mine' });
    expect(step(new World(shut, M.MINE_START, [], [], seeded(1), [], 'mine'), M.MINE_EXIT)).toEqual({ type: 'passage', to: 'pays' });
  });
  it('relie le passeur, la barque et le gour, et n’ouvre le nord qu’avec le pont', () => {
    const m = buildMap(), closed = closeBridge(m);
    for (const p of [FERRY, BOAT, GOUR, S.TANIERE, S.BERGERE, S.AZALAIS]) { expect(walkable(closed, p.x, p.y)).toBe(true); expect(findPath(closed, START, p), JSON.stringify(p)).not.toBeNull(); }
    expect(findPath(closed, START, MINE_DOOR)).toBeNull();
    expect(findPath(m, START, MINE_DOOR)).not.toBeNull();
  });
  it('reprend une partie arrêtée à la fin du lot précédent', () => {
    const j = chapter('fin');
    const back = J.upgradeSave(JSON.parse(JSON.stringify(j)));
    expect(back.story!.stage).toBe('passeur');
    expect(S.goals(castOf(back))).toEqual([FERRY]);
  });
});

describe('les boss', () => {
  const rate = (id: 'chef' | 'drac', bot: Bot, level: number, freed = true) => {
    const j = chapter(id === 'chef' ? 'mine' : 'drac');
    if (freed) j.story!.mine = { ...M.newMine(), free: M.CAPTIVES.map((x) => x.id) };
    let win = 0;
    for (let k = 0; k < 150; k++) {
      const s = createCombat(partyAt(level, bot === careful), J.spawnFight(S.storyFight(id, castOf(j)), 4, true), k * 77);
      while (s.outcome === 'encours' && s.round < 60) { bot(s); endRound(s); }
      if (s.outcome === 'victoire') win++;
    }
    return win / 150;
  };
  it('délivrer les captifs aide vraiment contre le chef', () => {
    const a = rate('chef', careful, 7), b = rate('chef', careful, 7, false);
    console.log('chef', a, 'sans délivrer', b, 'drac', rate('drac', careful, 7), 'au niveau 5', rate('drac', careful, 5), 'attaques simples', rate('chef', naive, 7), rate('drac', naive, 7));
    expect(a).toBeGreaterThan(b);
  });
  it('le drac plonge, puis sort de l’eau à mi-vie', () => {
    const j = chapter('drac');
    const s = createCombat(partyAt(7), J.spawnFight(S.storyFight('drac', castOf(j)), 4, true), 3);
    const d = s.enemies[0];
    expect(d.statuses.map((x) => x.kind)).toEqual(['plongeon']);
    const hp = d.hp;
    act(s, { heroId: 'gaucelm', actionId: 'attaque', targetId: 'e0' });
    const under = hp - d.hp;
    d.hp = Math.floor(d.maxHp / 2);
    s.heroes.forEach((h) => { h.hp = h.maxHp; });
    expect(endRound(s).some((e) => e.type === 'action' && e.label.includes("sort de l'eau"))).toBe(true);
    const mid = d.hp;
    act(s, { heroId: 'gaucelm', actionId: 'attaque', targetId: 'e0' });
    expect(mid - d.hp).toBeGreaterThan(under * 3);
    endRound(s);
    expect(d.statuses.some((x) => x.kind === 'expose')).toBe(true);
  });
  it('ne se laissent endormir qu’un tour', () => {
    const j = chapter('drac');
    const party = partyAt(7);
    const p = party.find((h) => h.classId === 'jongleur')!;
    p.points = 2; invest(p, 'berceuse'); p.slots = ['berceuse', p.slots[1]];
    const s = createCombat(party, J.spawnFight(S.storyFight('drac', castOf(j)), 4, true), 3);
    expect(act(s, { heroId: p.id, actionId: 'berceuse', targetId: 'e0' }).length).toBeGreaterThan(0);
    endRound(s);
    expect(s.enemies[0].intent).not.toBeNull();
  });
});
