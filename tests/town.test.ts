import { describe, expect, it } from 'vitest';
import { act, canUse, createCombat, endRound, MAX_REMEDIES, seeded } from '../src/engine/combat';
import { BASES, baseOf, BONUS_IDS, canWear, gearValue, makeGear, PRICE, REMEDY_IDS, starterGear } from '../src/engine/gear';
import * as J from '../src/engine/journey';
import { castOf } from '../src/engine/cast';
import { SPAWNS } from '../src/engine/map';
import * as Q from '../src/engine/side';
import * as S from '../src/engine/story';
import { createParty, heroMaxHp, heroStats, learnTrade } from '../src/engine/progression';
import * as T from '../src/engine/town';
import type { RaceId, Rarity } from '../src/engine/types';

/** Équipe complète, riche en matériaux, au niveau voulu. */
function rich(level = 6): J.Journey {
  const j = J.newJourney(createParty());
  j.party.forEach((h) => { h.level = level; h.gear = starterGear(h.classId); });
  j.coins = 9999;
  j.larmeSeen = true;
  for (const m of Object.keys(PRICE) as (keyof typeof PRICE)[]) { j.bag[m] = 40; j.chest[m] = 40; }
  return j;
}

describe('équipement', () => {
  it('ajoute ses caractéristiques, et le fer gêne les sang-fées', () => {
    const [aubree, , mel] = createParty();
    const before = heroStats(aubree).force, hp = heroMaxHp(aubree);
    aubree.gear = { arme: makeGear('masse2', 1, ['pv']) };
    expect([heroStats(aubree).force - before, heroMaxHp(aubree) - hp]).toEqual([3, 8]);
    const esprit = heroStats(mel).esprit;
    mel.gear = { tenue: makeGear('broigne1', 0, []) };
    expect(heroStats(mel).esprit).toBeCloseTo(esprit * 0.9 - 1, 1);
  });
  it('réserve les armes à leur métier et rien aux paysans', () => {
    for (const h of createParty()) expect(BASES.filter((b) => b.slot === 'arme' && canWear(h, b)).length).toBe(3);
    expect(BASES.some((b) => canWear({ classId: 'paysan' }, b))).toBe(false);
  });
  it('échange, retire et range sans jamais perdre d’objet', () => {
    const j = rich();
    const g = makeGear('masse2', 0, []);
    T.stow(j, g);
    const total = () => T.allGear(j).length + j.gearChest.length;
    const n = total();
    expect(T.wear(j, j.party[1], g.uid)).toBe(false);
    expect(T.wear(j, j.party[0], g.uid)).toBe(true);
    expect(j.party[0].gear!.arme!.uid).toBe(g.uid);
    T.takeOff(j, j.party[0], 'arme');
    T.moveGear(j, g.uid, 'coffre');
    expect(j.gearChest.length).toBe(1);
    T.moveGear(j, g.uid, 'sac');
    expect(total()).toBe(n);
  });
});

describe('forge', () => {
  it('fabrique chaque objet à chaque rareté avec les bonus choisis', () => {
    for (const b of BASES) for (const r of [0, 1, 2] as Rarity[]) {
      const j = rich();
      j.party = [j.party[0]]; // sang-de-géant : pas de coup de chance
      const picks = BONUS_IDS.slice(0, r);
      const made = T.craft(j, b.id, r, picks, seeded(1))!;
      expect(made.gear).toMatchObject({ base: b.id, rarity: r, bonuses: picks });
    }
  });
  it('refuse sans matériaux, sans le niveau ou sans le bon nombre de bonus, et ne prend rien', () => {
    const j = rich(1);
    const snap = JSON.stringify([j.bag, j.chest, j.coins]);
    expect(T.craft(j, 'masse2', 0, [], seeded(1))).toBeNull();
    expect(T.craft(j, 'masse1', 1, [], seeded(1))).toBeNull();
    expect(T.craft(j, 'masse1', 2, ['pv', 'pv'], seeded(1))).toBeNull();
    expect(JSON.stringify([j.bag, j.chest, j.coins])).toBe(snap);
    j.bag = {}; j.chest = {};
    expect(T.craft(j, 'masse1', 0, [], seeded(1))).toBeNull();
  });
  it('utilise le sac, puis le coffre', () => {
    const j = rich();
    j.bag = { fer: 1 }; j.chest = { fer: 5, peau: 5 };
    expect(T.craft(j, 'masse2', 0, [], () => 0.99)).not.toBeNull();
    expect([j.bag.fer, j.chest.fer, j.chest.peau]).toEqual([undefined, 3, 4]);
  });
  it('donne au nain la rareté au-dessus sur le métal, au lutin sur le reste', () => {
    const j = rich();
    const lucky = () => 0;
    expect(T.craft(j, 'masse2', 1, ['pv'], lucky)!.gear.rarity).toBe(2);
    expect(T.craft(j, 'gilet2', 0, [], lucky)!.gear.rarity).toBe(1);
    const fer = T.owned(j, 'fer');
    expect(T.craft(j, 'masse2', 2, ['pv', 'force'], lucky)!.lucky).toBe('economie');
    expect(fer - T.owned(j, 'fer')).toBe(9 - 4);
    j.party = j.party.filter((h) => h.race !== 'nain');
    expect(T.craft(j, 'masse2', 1, ['pv'], lucky)!.gear.rarity).toBe(1);
  });
  it('améliore jusqu’au rare, y compris un objet porté', () => {
    const j = rich();
    const g = j.party[0].gear!.arme!;
    expect(T.upgrade(j, g.uid, 'pv') && T.upgrade(j, g.uid, 'garde')).toBe(true);
    expect(T.upgrade(j, g.uid, 'force')).toBe(false);
    expect(j.party[0].gear!.arme).toMatchObject({ rarity: 2, bonuses: ['pv', 'garde'] });
  });
});

describe('marché et races', () => {
  it('ne permet jamais de gagner de l’argent en achetant pour revendre', () => {
    for (const n of [0, 1, 4]) {
      const j = rich();
      j.party.forEach((h, i) => { if (i < n) h.race = 'humain'; });
      for (let v = 1; v <= 130; v++) if (n < 3) expect(T.sellPrice(j, v), `${v}`).toBeLessThanOrEqual(T.buyPrice(j, v));
    }
  });
  it('ne permet pas de s’enrichir en fabriquant avec des matériaux achetés', () => {
    const j = rich();
    j.party = [{ ...j.party[0], race: 'humain' }];
    for (const b of BASES) for (const r of [0, 1, 2] as Rarity[]) {
      const q = T.craftQuote(b, r);
      const spent = q.coins + Object.entries(q.cost).reduce((a, [m, k]) => a + T.buyPrice(j, PRICE[m as keyof typeof PRICE]) * k, 0);
      expect(T.sellPrice(j, gearValue(makeGear(b.id, r, []))), `${b.id} ${r}`).toBeLessThanOrEqual(spent);
    }
  });
  it('achète, vend et renouvelle l’étal après une nuit', () => {
    const j = J.newChapter('Test', 'humain', 'f');
    learnTrade(j.party[0], 'louvetier');
    J.outfit(j);
    expect(j.stall.gear.length).toBe(4);
    for (const g of j.stall.gear) expect(canWear(j.party[0], baseOf(g))).toBe(true);
    j.coins = 500;
    const first = j.stall.gear[0];
    expect(T.buyGear(j, first.uid)).toBe(true);
    expect(j.gear.map((g) => g.uid)).toEqual([first.uid]);
    const before = j.coins;
    T.sellGear(j, first.uid);
    expect(j.coins).toBeGreaterThan(before);
    j.stall.goods = { fer: 1 };
    expect([T.buyMaterial(j, 'fer'), T.buyMaterial(j, 'fer')]).toEqual([true, false]);
    J.sleepInStable(j);
    expect(j.stall.gear.length).toBe(4);
    expect(j.stall.goods.fer).toBeGreaterThan(0);
  });
  it('chaque race a son avantage, cumulé', () => {
    const j = rich();
    const only = (race: RaceId, n: number) => { j.party = createParty().slice(0, n).map((h) => ({ ...h, race })); };
    only('nain', 2); expect(T.upgradeChance(j, BASES.find((b) => b.metal)!)).toBeCloseTo(0.4);
    only('lutin', 1); expect(T.upgradeChance(j, BASES.find((b) => !b.metal)!)).toBeCloseTo(0.2);
    only('fee', 2); expect(T.extraRemedyChance(j)).toBeCloseTo(0.5);
    only('geant', 1); j.bag = {}; J.gather(j, 'n3', () => 0); expect(j.bag.fer).toBe(2);
    only('humain', 1); expect(T.buyPrice(j, 10)).toBe(17);
  });
});

describe('remèdes', () => {
  it('se limitent à trois par combat, prennent l’action et sortent du sac', () => {
    const j = rich();
    const story = J.newChapter('Test', 'nain', 'm').story;
    j.story = story;
    j.remedies = { baume: 5, tonique: 1 };
    const s = createCombat(j.party, J.spawnFight(SPAWNS[2]), 1, J.condition(j));
    s.heroes.forEach((h) => { h.hp = 10; });
    let used = 0;
    for (const h of s.heroes) if (act(s, { heroId: h.id, actionId: 'remede:baume', targetId: h.id }).length) used++;
    expect(used).toBe(MAX_REMEDIES);
    expect(s.heroes[0].hp).toBeGreaterThan(10);
    expect(s.heroes[0].acted).toBe(true);
    endRound(s);
    expect(canUse(s, s.heroes[0], 'remede:tonique')).toBe(false);
    J.fleeFight(j, s);
    expect(j.remedies).toEqual({ baume: 2, tonique: 1 });
  });
  it('chaque remède se prépare et s’utilise', () => {
    for (const id of REMEDY_IDS) {
      const j = rich();
      expect(T.brew(j, id, () => 0.99)).toBe(2);
      const s = createCombat(j.party, J.spawnFight(SPAWNS[2]), 1, J.condition(j));
      if (id === 'reveil') s.heroes[1].hp = 0;
      expect(act(s, { heroId: 'aubree', actionId: `remede:${id}`, targetId: 'gaucelm' }).length, id).toBeGreaterThan(0);
      expect(s.heroes[1].hp).toBeGreaterThan(0);
    }
  });
});

describe('ancienne partie', () => {
  it('reprend une sauvegarde du lot 1 avec un équipement de base', () => {
    const j = J.newChapter('Test', 'fee', 'f');
    learnTrade(j.party[0], 'herboriste');
    j.story!.stage = 'fin';
    J.recruit(j, 'aubree');
    const old = JSON.parse(JSON.stringify(j));
    for (const k of ['gear', 'gearChest', 'remedies', 'stall']) delete old[k];
    delete old.story.side;
    old.party.forEach((h: { gear?: unknown }) => delete h.gear);
    expect(J.isValidJourney(old)).toBe(true);
    const back = J.upgradeSave(old);
    expect(back.party.every((h) => h.gear!.arme && h.gear!.tenue)).toBe(true);
    expect(back.stall.gear.length).toBe(4);
    expect(back.story!.side).toEqual({});
    expect(J.isValidJourney(JSON.parse(JSON.stringify(back)))).toBe(true);
  });
});

describe('raretés', () => {
  it('demande un matériau unique par rareté, et refuse le rare avant la première larme', () => {
    const j = rich();
    const b = BASES.find((x) => x.id === 'masse2')!;
    expect(T.craftQuote(b, 0).cost.argent).toBeUndefined();
    expect(T.craftQuote(b, 1).cost).toMatchObject({ argent: 1 });
    expect(T.craftQuote(b, 2).cost).toMatchObject({ argent: 1, larme: 1 });
    j.larmeSeen = false;
    expect(T.craft(j, 'masse2', 2, ['pv', 'force'], () => 0.99)).toBeNull();
    // Le coup de chance du nain ne contourne pas la règle.
    expect(T.craft(j, 'masse2', 1, ['pv'], () => 0)).toMatchObject({ lucky: 'economie', gear: { rarity: 1 } });
    j.bag.argent = 0; j.chest.argent = 0;
    expect(T.craft(j, 'masse2', 1, ['pv'], () => 0.99)).toBeNull();
    J.addItem(j, 'larme', 1);
    expect(T.rareKnown(j)).toBe(true);
  });
  it('ne trouve ni ne vend de rare avant le niveau 3', () => {
    const j = rich(1);
    for (let k = 0; k < 300; k++) expect(T.randomGear(j, 1, seeded(k), [0.35, 0.5]).rarity).toBeLessThan(2);
    expect(T.sellMaterial(j, 'argent')).toBe(false);
  });
});

describe('quêtes d’introduction', () => {
  const start = (trade: 'sergent' | 'louvetier' | 'herboriste' | 'jongleur') => {
    const j = J.newChapter('Test', 'humain', 'f');
    learnTrade(j.party[0], trade); J.outfit(j);
    j.story!.stage = 'enquetes'; j.story!.queue = [];
    return j;
  };
  const read = (j: J.Journey, id: S.DialogueId) => {
    for (const x of S.dialogue(id, castOf(j)).flatMap((x) => (S.isChoice(x) ? x.options.flatMap((o) => o.reply) : [x]))) expect(x.text.length, x.text).toBeLessThanOrEqual(150);
    return S.finish(id, j.story!) ?? Q.finishSide(id, j);
  };

  it('la forge : du minerai à la première pièce peu commune, pour chaque métier', () => {
    for (const trade of ['sergent', 'louvetier', 'herboriste', 'jongleur'] as const) {
      const j = start(trade);
      j.coins = 0;
      expect(Q.sideOffers(j).length).toBe(4);
      read(j, Q.shopTalk('forge', j)!);
      expect(Q.shopTalk('forge', j)).toBeNull();
      expect(Q.sideGoals(j, { x: 0, y: 0 })).toEqual([{ x: 34, y: 42 }]);
      J.addItem(j, 'fer', 1);
      expect(read(j, Q.shopTalk('forge', j)!)).toEqual({ type: 'commerce', shop: 'forge' });
      const base = Q.lessonBase(j);
      const made = T.craft(j, base, 0, [], () => 0.99);
      expect(made, trade).not.toBeNull();
      Q.shopEvent(j, 'fabrique');
      expect(j.story!.queue).toEqual(['q-forge-2']);
      read(j, 'q-forge-2');
      expect(T.upgrade(j, made!.gear.uid, 'pv')).toBe(true);
      Q.shopEvent(j, 'peuCommun');
      read(j, j.story!.queue[0]);
      expect([j.story!.side.forge, j.story!.queue.length]).toEqual([Q.DONE, 0]);
    }
  });
  it('le marché : livraison, retour, échange', () => {
    const j = start('sergent');
    read(j, Q.shopTalk('marche', j)!);
    expect(Q.motherTalk(j)).toBe('q-marche-1');
    read(j, 'q-marche-1');
    expect(Q.motherTalk(j)).toBeNull();
    read(j, Q.shopTalk('marche', j)!);
    T.sellMaterial(j, 'peau'); Q.shopEvent(j, 'commerce');
    const coins = j.coins;
    read(j, j.story!.queue[0]);
    expect([j.coins - coins, j.story!.side.marche]).toEqual([12, Q.DONE]);
  });
  it('le jardin : deux sauges et un baume', () => {
    const j = start('louvetier');
    read(j, Q.shopTalk('simples', j)!);
    J.addItem(j, 'sauge', 2);
    read(j, Q.shopTalk('simples', j)!);
    expect(T.brew(j, 'baume', () => 0.99)).toBe(2);
    Q.shopEvent(j, 'remede');
    read(j, j.story!.queue[0]);
    expect(j.remedies).toEqual({ baume: 2, antivenin: 1, reveil: 1 });
    expect(Q.activeSides(j)).toEqual([]);
  });
  it('l’auberge : accueil, première nuit offerte, rations', () => {
    const j = start('sergent');
    j.coins = 0; j.fatigue = 40;
    expect(Q.innTalk(j)).toBe('q-auberge-0');
    expect(read(j, 'q-auberge-0')).toEqual({ type: 'auberge' });
    expect(Q.innTalk(j)).toBeNull();
    expect(Q.sideGoals(j, { x: 0, y: 0 })).toEqual([{ x: 24, y: 49 }]);
    expect(J.sleepAtInn(j, 'potage', 'hypocras')).not.toBeNull();
    expect(j.fatigue).toBe(0);
    Q.shopEvent(j, 'nuit');
    const rations = j.rations;
    read(j, j.story!.queue[0]);
    expect([j.rations - rations, j.story!.side.auberge]).toEqual([5, Q.DONE]);
    // Pas d'accueil avant d'avoir un métier.
    expect(Q.innTalk(J.newChapter('Test', 'nain', 'm'))).toBeNull();
  });
  it('sait où envoyer le joueur à chaque étape de chaque quête', () => {
    for (const q of Q.SIDE) for (const step of Object.keys(q.steps)) {
      const j = start('herboriste');
      j.story!.side = { [q.shop]: Number(step) };
      expect(Q.sideGoals(j, { x: 1, y: 1 }).length, `${q.name} ${step}`).toBe(1);
      expect(Q.sideStep(j, q).length).toBeGreaterThan(5);
    }
  });
  it('n’avance pas si on fabrique sans avoir accepté la quête', () => {
    const j = start('sergent');
    Q.shopEvent(j, 'fabrique'); Q.shopEvent(j, 'commerce'); Q.shopEvent(j, 'remede'); Q.shopEvent(j, 'nuit');
    expect(j.story!.queue).toEqual([]);
  });
});
