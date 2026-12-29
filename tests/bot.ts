import { act, canUse, createCombat, effectiveTarget, endRound, previewDamage, seriesFight, validTargets } from '../src/engine/combat';
import { equip } from '../src/engine/progression';
import type { CombatState, Hero, HeroUnit } from '../src/engine/types';

export type Bot = (s: CombatState) => void;

const foes = (s: CombatState) => s.enemies.filter((e) => e.hp > 0);
const weakestFoe = (s: CombatState) => foes(s).sort((a, b) => a.hp - b.hp)[0];
const byClass = (s: CombatState, id: string) => s.heroes.find((h) => h.hero.classId === id);

/** N'utilise que l'attaque de base. */
export const naive: Bot = (s) => {
  for (const h of s.heroes) {
    const t = weakestFoe(s);
    if (t) act(s, { heroId: h.id, actionId: 'attaque', targetId: t.id });
  }
};

/** Joue comme quelqu'un d'attentif : réagit aux intentions, sans calcul poussé. */
export const careful: Bot = (s) => {
  const use = (h: HeroUnit | undefined, id: string, target?: string) => {
    if (!h || h.acted || h.hp <= 0 || !h.hero.ranks[id]) return false;
    if (!h.hero.slots.includes(id)) equip(h.hero, 0, id);
    if (!canUse(s, h, id)) return false;
    const list = validTargets(s, h, id);
    if (target && !list.includes(target)) return false;
    return act(s, { heroId: h.id, actionId: id, targetId: target ?? list[0] }).length > 0;
  };
  const strikes = () => foes(s).filter((e) => e.intent?.kind === 'coup');
  const biggest = () => strikes().sort((a, b) => previewDamage(s, b) - previewDamage(s, a))[0];
  const hurtMost = () => s.heroes.filter((h) => h.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  const attack = (h?: HeroUnit) => { const t = weakestFoe(s); if (h && t && !h.acted) act(s, { heroId: h.id, actionId: 'attaque', targetId: t.id }); };

  const peirol = byClass(s, 'jongleur');
  const big = biggest();
  void (use(peirol, 'chant') || (big && previewDamage(s, big) > 14 && (use(peirol, 'passepasse', big.id) || use(peirol, 'moquerie', big.id))));
  attack(peirol);

  const mel = byClass(s, 'herboriste');
  const down = s.heroes.find((h) => h.hp <= 0);
  const low = hurtMost();
  if (down) use(mel, 'sels', down.id);
  if (low && low.hp / low.maxHp < 0.6) use(mel, 'cataplasme', low.id);
  if (s.heroes.filter((h) => h.hp > 0 && h.hp / h.maxHp < 0.8).length >= 2) use(mel, 'tisane');
  const strong = foes(s).sort((a, b) => b.hp - a.hp)[0];
  if (strong && strong.hp > 30) use(mel, 'belladone', strong.id);
  attack(mel);

  const gau = byClass(s, 'louvetier');
  const w = weakestFoe(s);
  if (w && w.hp / w.maxHp < 0.3) use(gau, 'miseAMort', w.id);
  if (foes(s).length >= 2) use(gau, 'battue');
  if (w) use(gau, 'epieu', w.id);
  if (strikes().length) use(gau, 'piege');
  attack(gau);

  const pay = byClass(s, 'paysan');
  if (biggest() && pay && pay.hp / pay.maxHp < 0.45) use(pay, 'garde');
  if (w) use(pay, 'caillou', w.id);
  attack(pay);

  const aub = byClass(s, 'sergent');
  const danger = biggest();
  const t = danger && effectiveTarget(s, danger);
  if (danger && previewDamage(s, danger) > 18) use(aub, 'bouclier', danger.id);
  if (t && t.id !== aub?.id && t.side === 'hero' && (strikes().length >= 2 || previewDamage(s, danger!) > 10)) use(aub, 'provocation');
  if (t && t.id === aub?.id) use(aub, 'mur');
  attack(aub);
};

export function play(party: Hero[], encounter: number, seed: number, bot: Bot) {
  const s = createCombat(structuredClone(party), seriesFight(encounter), seed);
  while (s.outcome === 'encours' && s.round < 40) {
    bot(s);
    endRound(s);
  }
  return s;
}
