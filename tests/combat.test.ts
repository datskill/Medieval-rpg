import { describe, expect, it } from 'vitest';
import { act, canUse, createCombat, effectiveTarget, endRound, repeatAction, seriesFight, statusOf } from '../src/engine/combat';
import { CLASSES } from '../src/engine/data';
import { affinity, createParty, equip, heroMaxHp, heroPower, heroStats, invest, isValidSave, levelUp, newSave, respec } from '../src/engine/progression';
import type { CombatState } from '../src/engine/types';
import { table } from './balance';

/** Combat avec un sort donné, appris au rang voulu et équipé. */
function withSpell(heroId: string, spellId: string, rank = 1, encounter = 2): CombatState {
  const party = createParty();
  const h = party.find((x) => x.id === heroId)!;
  h.ranks[spellId] = rank;
  equip(h, 0, spellId);
  return createCombat(party, seriesFight(encounter), 1);
}
const cast = (s: CombatState, heroId: string, actionId: string, targetId: string | null = null) => act(s, { heroId, actionId, targetId });
const hit = (s: CombatState, i: number, targetId: string, mult = 1) => { s.enemies[i].intent = { name: 'Test', kind: 'coup', mult, targetId }; };
const quiet = (s: CombatState) => s.enemies.forEach((e) => { e.intent = null; });

describe('progression', () => {
  it("applique le bonus de race au total de la caractéristique", () => {
    const [aubree, , melisende] = createParty();
    expect(heroStats(aubree).force).toBe(12);
    expect(heroStats(melisende).esprit).toBe(12);
    expect(affinity('nain', 'herboriste').label).toBe('Mauvaise');
    expect(affinity('geant', 'sergent').label).toBe('Excellente');
  });

  it('augmente les caractéristiques et donne un point par niveau, 7 au niveau 8', () => {
    const h = createParty()[0];
    const before = [heroPower(h), heroMaxHp(h)];
    while (levelUp(h));
    expect(h.level).toBe(8);
    expect(h.points).toBe(7);
    expect(heroPower(h)).toBeGreaterThan(before[0]);
    expect(heroMaxHp(h)).toBeGreaterThan(before[1]);
  });

  it('apprend, améliore jusqu’au rang 3, puis rend tous les points', () => {
    const h = createParty()[1];
    while (levelUp(h));
    expect(invest(h, 'battue') && invest(h, 'battue') && invest(h, 'battue')).toBe(true);
    expect(invest(h, 'battue')).toBe(false);
    expect(invest(h, 'cataplasme')).toBe(false);
    equip(h, 0, 'battue');
    respec(h);
    expect(h.points).toBe(7);
    expect(h.ranks).toEqual({ epieu: 1, piege: 1 });
    expect(h.slots).toEqual(['epieu', 'piege']);
  });

  it('échange les emplacements au lieu de dupliquer un sort', () => {
    const h = createParty()[0];
    equip(h, 0, 'mur');
    expect(h.slots).toEqual(['mur', 'provocation']);
    expect(equip(h, 0, 'ligne')).toBe(false);
  });

  it('refuse une sauvegarde abîmée', () => {
    expect(isValidSave(newSave())).toBe(true);
    expect(isValidSave(null)).toBe(false);
    expect(isValidSave({ version: 1, next: 99, party: [] })).toBe(false);
  });
});

describe('combat', () => {
  it('ne laisse agir un personnage qu’une fois par tour', () => {
    const s = createCombat(createParty(), seriesFight(2), 1);
    expect(cast(s, 'gaucelm', 'attaque', 'e0').length).toBeGreaterThan(0);
    expect(cast(s, 'gaucelm', 'attaque', 'e0')).toEqual([]);
  });

  it('rend un sort indisponible pendant sa recharge', () => {
    const s = createCombat(createParty(), seriesFight(2), 1);
    const aub = s.heroes[0];
    cast(s, 'aubree', 'provocation'); // recharge 2
    const usable: boolean[] = [];
    for (let i = 0; i < 3; i++) { quiet(s); endRound(s); usable.push(canUse(s, aub, 'provocation')); }
    expect(usable).toEqual([false, false, true]);
  });

  it('attire les coups avec Provocation et protège avec Interposition', () => {
    let s = createCombat(createParty(), seriesFight(2), 1);
    hit(s, 0, 'peirol');
    cast(s, 'aubree', 'provocation');
    expect(effectiveTarget(s, s.enemies[0])!.id).toBe('aubree');
    s = withSpell('aubree', 'interposition');
    hit(s, 0, 'peirol');
    cast(s, 'aubree', 'interposition', 'peirol');
    expect(effectiveTarget(s, s.enemies[0])!.id).toBe('aubree');
  });

  it('annule une action avec Coup de bouclier', () => {
    const s = withSpell('aubree', 'bouclier');
    s.enemies.forEach((_, i) => hit(s, i, 'peirol'));
    s.enemies[1].intent = s.enemies[2].intent = null;
    cast(s, 'aubree', 'bouclier', 'e0');
    endRound(s);
    expect(s.heroes[3].hp).toBe(s.heroes[3].maxHp);
  });

  it('déclenche le piège sur le premier attaquant seulement', () => {
    const s = createCombat(createParty(), seriesFight(2), 1);
    s.enemies.forEach((_, i) => hit(s, i, 'aubree'));
    cast(s, 'gaucelm', 'piege');
    endRound(s);
    expect(s.enemies.map((e) => e.hp < e.maxHp)).toEqual([true, false, false]);
  });

  it('détourne une attaque vers un autre ennemi', () => {
    const s = createCombat(createParty(), seriesFight(2), 1);
    const p = s.heroes[3].hero;
    p.ranks.passepasse = 1;
    equip(p, 0, 'passepasse');
    quiet(s);
    hit(s, 0, 'melisende');
    cast(s, 'peirol', 'passepasse', 'e0');
    endRound(s);
    expect(s.heroes[2].hp).toBe(s.heroes[2].maxHp);
    expect(s.enemies.some((e) => e.hp < e.maxHp)).toBe(true);
  });

  it('réveille un ennemi endormi quand on le frappe', () => {
    const s = withSpell('peirol', 'berceuse');
    cast(s, 'peirol', 'berceuse', 'e0');
    expect(statusOf(s.enemies[0], 'sommeil')).toBeTruthy();
    cast(s, 'gaucelm', 'attaque', 'e0');
    expect(statusOf(s.enemies[0], 'sommeil')).toBeFalsy();
  });

  it('relève un allié à terre avec Sels de vie', () => {
    const s = withSpell('melisende', 'sels');
    expect(canUse(s, s.heroes[2], 'sels')).toBe(false);
    s.heroes[0].hp = 0;
    cast(s, 'melisende', 'sels', 'aubree');
    expect(s.heroes[0].hp).toBeGreaterThan(0);
  });

  it('chaque sort s’exécute à chaque rang sans erreur', () => {
    for (const h of createParty()) for (const sp of CLASSES[h.classId].spells) for (const rank of [1, 2, 3]) {
      const s = withSpell(h.id, sp.id, rank);
      s.enemies.forEach((_, i) => hit(s, i, 'gaucelm'));
      if (sp.id === 'sels') s.heroes[1].hp = 0;
      const unit = s.heroes.find((x) => x.id === h.id)!;
      expect(canUse(s, unit, sp.id), sp.id).toBe(true);
      const target = ['ennemi'].includes(sp.targeting) ? 'e0' : ['allie', 'autreAllie', 'allieATerre'].includes(sp.targeting) ? (h.id === 'gaucelm' ? 'aubree' : 'gaucelm') : null;
      expect(cast(s, h.id, sp.id, target).length, sp.id).toBeGreaterThan(0);
      endRound(s);
      for (const u of [...s.heroes, ...s.enemies]) expect(Number.isInteger(u.hp) && u.hp >= 0 && u.hp <= u.maxHp).toBe(true);
    }
  });

  it('répète une action, ou retombe sur l’attaque si le sort recharge', () => {
    const s = createCombat(createParty(), seriesFight(2), 1);
    cast(s, 'gaucelm', 'epieu', 'e0');
    quiet(s);
    endRound(s);
    expect(repeatAction(s, { heroId: 'gaucelm', actionId: 'epieu', targetId: 'e0' })?.actionId).toBe('attaque');
  });
});

describe('équilibrage', () => {
  it('récompense un jeu attentif, en 3 à 5 tours', () => {
    const rows = table(60);
    for (const r of rows) {
      expect(r.careful.win, r.title).toBeGreaterThan(0.85);
      expect(r.careful.rounds, r.title).toBeGreaterThanOrEqual(2.5);
      expect(r.careful.rounds, r.title).toBeLessThanOrEqual(5.5);
    }
    // N'utiliser que l'attaque de base ne doit pas suffire à la fin.
    expect(rows[9].naive.win).toBeLessThan(0.2);
  });
});
