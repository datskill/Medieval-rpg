import { CLASSES, ENCOUNTERS, findSpell, MONSTERS, rankMult, spellCooldown, TUNING, V } from './data';
import { gearTotals, REMEDIES } from './gear';
import { heroMaxHp, heroPower } from './progression';
import type {
  CombatEvent, CombatState, EnemyUnit, Fight, Hero, HeroUnit, Intent, MonsterId, PartyCondition, PlayerAction, RemedyId, StatusKind, Unit,
} from './types';

/** Générateur pseudo-aléatoire déterministe : même graine, même combat. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const alive = <T extends Unit>(units: T[]): T[] => units.filter((u) => u.hp > 0);
export const statusOf = (u: Unit, kind: StatusKind) => u.statuses.find((s) => s.kind === kind);
const val = (u: Unit, kind: StatusKind) => statusOf(u, kind)?.value ?? 0;

function addStatus(u: Unit, kind: StatusKind, value: number, turns: number) {
  u.statuses = u.statuses.filter((s) => s.kind !== kind);
  u.statuses.push({ kind, value, turns });
}

function startHp(hero: Hero, cond?: PartyCondition) {
  const maxHp = Math.round(heroMaxHp(hero) * (cond?.maxHp ?? 1));
  return { maxHp, hp: cond ? Math.min(maxHp, Math.max(1, cond.hp[hero.id] ?? maxHp)) : maxHp };
}

/** Rencontre n de la série des dix combats. */
export function seriesFight(n: number): Fight {
  const def = ENCOUNTERS[n];
  return {
    title: def.title, monsters: def.monsters,
    hp: (1 + TUNING.hpPerStep * n) * (def.hp ?? 1),
    power: (1 + TUNING.powerPerStep * n) * (def.power ?? 1),
  };
}

/** Remèdes utilisables par combat, toute l'équipe comprise. */
export const MAX_REMEDIES = 3;

export function createCombat(party: Hero[], fight: Fight, seed: number, cond?: PartyCondition): CombatState {
  const def = fight;
  const counts: Partial<Record<MonsterId, number>> = {};
  const totals: Partial<Record<MonsterId, number>> = {};
  def.monsters.forEach((m) => (totals[m] = (totals[m] ?? 0) + 1));
  const state: CombatState = {
    round: 1,
    outcome: 'encours',
    rng: seeded(seed),
    remedies: { left: MAX_REMEDIES, stock: { ...cond?.remedies }, used: {} },
    heroes: party.map((hero) => ({
      side: 'hero', id: hero.id, name: hero.name, hero,
      ...startHp(hero, cond), power: heroPower(hero),
      statuses: [], acted: false, cooldowns: {}, protectedBy: null,
      dealt: (cond?.dealt ?? 1) * (1 + gearTotals(hero).degats), healing: (cond?.healing ?? 1) * (1 + gearTotals(hero).soins),
      armor: gearTotals(hero).garde,
    })),
    enemies: def.monsters.map((m, i) => {
      const d = MONSTERS[m];
      const n = (counts[m] = (counts[m] ?? 0) + 1);
      const hp = Math.round(d.hp * fight.hp);
      return {
        side: 'enemy', id: `e${i}`, monster: m,
        name: totals[m]! > 1 ? `${d.name} ${n}` : d.name,
        hp, maxHp: hp, power: d.power * fight.power,
        statuses: [], intent: null, redirectTo: null, redirectBonus: 1,
        // Décalé pour varier, mais jamais de coup lourd dès le premier tour.
        step: i % 2,
      };
    }),
  };
  planIntents(state);
  return state;
}

export const findUnit = (s: CombatState, id: string | null): HeroUnit | EnemyUnit | undefined =>
  s.heroes.find((h) => h.id === id) ?? s.enemies.find((e) => e.id === id);

function pick<T>(s: CombatState, list: T[]): T {
  return list[Math.floor(s.rng() * list.length)];
}

const HALF = 0.5;
function chooseIntent(s: CombatState, e: EnemyUnit): Intent {
  const targets = alive(s.heroes);
  const random = () => pick(s, targets).id;
  const weakest = () => targets.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a)).id;
  const step = e.step++ % 3;
  switch (e.monster) {
    case 'loup':
      if (step === 2 && alive(s.enemies).length > 1) return { name: 'Hurlement', kind: 'rage', mult: 0, targetId: null };
      return step === 1
        ? { name: 'Curée', kind: 'coup', mult: 1.25, targetId: weakest() }
        : { name: 'Morsure', kind: 'coup', mult: 1, targetId: random() };
    case 'routier':
      if (step === 0) return { name: "Coup d'épée", kind: 'coup', mult: 1, targetId: random() };
      return step === 1
        ? { name: 'Garde', kind: 'garde', mult: 0, targetId: null }
        : { name: 'Coup de grâce', kind: 'coup', mult: 2.4, targetId: random(), heavy: true };
    case 'quintaine':
      return step === 1
        ? { name: 'Grincement', kind: 'attente', mult: 0, targetId: null }
        : { name: 'Retour de bras', kind: 'coup', mult: step ? 1.6 : 1, targetId: random() };
    case 'noye':
      if (step === 0) return { name: 'Étreinte', kind: 'coup', mult: 0.8, targetId: random(), poison: 0.35 };
      return step === 1
        ? { name: 'Vague de vase', kind: 'zone', mult: 0.75, targetId: null }
        : { name: 'Noyade', kind: 'coup', mult: 1.7, targetId: weakest(), heavy: true };
    case 'arbaletrier':
      if (step === 0) return { name: 'Carreau', kind: 'coup', mult: 0.9, targetId: random() };
      return step === 1
        ? { name: 'Vise', kind: 'attente', mult: 0, targetId: null }
        : { name: 'Tir ajusté', kind: 'coup', mult: 2.2, targetId: weakest(), heavy: true };
    case 'chef':
      if (step === 0) return { name: 'Fléau', kind: 'coup', mult: 1.2, targetId: random() };
      if (step === 2) return { name: "Coup d'assommoir", kind: 'coup', mult: 2.2, targetId: random(), heavy: true };
      if (e.hp < e.maxHp * HALF) return { name: 'Moulinet', kind: 'zone', mult: 0.85, targetId: null };
      return alive(s.enemies).length > 1
        ? { name: 'Aux armes !', kind: 'rage', mult: 0, targetId: null }
        : { name: 'Garde', kind: 'garde', mult: 0, targetId: null };
    case 'drac':
      if (e.phase === 2) {
        if (step === 0) return { name: 'Griffes', kind: 'coup', mult: 1.4, targetId: random() };
        return step === 1
          ? { name: 'Coup de queue', kind: 'zone', mult: 0.85, targetId: null }
          : { name: 'Engloutir', kind: 'coup', mult: 2.2, targetId: weakest(), heavy: true };
      }
      if (step === 0) return { name: 'Plongée', kind: 'plonge', mult: 0, targetId: null };
      return step === 1
        ? { name: 'Noyade', kind: 'coup', mult: 2, targetId: random(), heavy: true, poison: 0.3 }
        : { name: 'Eaux noires', kind: 'zone', mult: 0.6, targetId: null };
  }
}

/** Le drac quitte l'eau à mi-vie : ses défenses tombent, ses coups changent. */
function surface(e: EnemyUnit, ev?: CombatEvent[]) {
  if (e.monster !== 'drac' || e.phase === 2 || e.hp > e.maxHp * HALF) return;
  e.phase = 2;
  e.step = 0;
  e.statuses = e.statuses.filter((x) => x.kind !== 'plongeon');
  addStatus(e, 'expose', 0.25, 99);
  ev?.push({ type: 'action', sourceId: e.id, label: "Il sort de l'eau !" });
}

function planIntents(s: CombatState, ev?: CombatEvent[]) {
  for (const e of alive(s.enemies)) {
    surface(e, ev);
    e.redirectTo = null;
    e.redirectBonus = 1;
    e.intent = statusOf(e, 'sommeil') ? null : chooseIntent(s, e);
    // La garde protège dès l'annonce, pendant le tour du joueur.
    if (e.intent?.kind === 'garde') addStatus(e, 'garde', 0.6, 1);
    if (e.intent?.kind === 'plonge') addStatus(e, 'plongeon', 0.7, 1);
  }
}

/** Cible réelle d'une attaque ennemie, après provocation et interposition. */
export function effectiveTarget(s: CombatState, e: EnemyUnit): HeroUnit | EnemyUnit | null {
  if (!e.intent || e.intent.kind !== 'coup') return null;
  if (e.redirectTo) {
    const other = s.enemies.find((x) => x.id === e.redirectTo && x.hp > 0);
    return other ?? e;
  }
  const taunt = alive(s.heroes).find((h) => statusOf(h, 'provocation'));
  if (taunt) return taunt;
  let t = s.heroes.find((h) => h.id === e.intent!.targetId && h.hp > 0);
  if (!t) t = alive(s.heroes)[0];
  if (!t) return null;
  const guard = t.protectedBy ? s.heroes.find((h) => h.id === t!.protectedBy && h.hp > 0) : undefined;
  return guard ?? t;
}

function outgoing(u: Unit): number {
  return (1 + val(u, 'chant') + val(u, 'tonique') + val(u, 'rage')) * (1 - val(u, 'moquerie'));
}
const armorOf = (u: Unit) => ('armor' in u ? (u as HeroUnit).armor : 0);
function incoming(u: Unit): number {
  const cut = ['mur', 'ligne', 'ecorce', 'garde', 'provocation', 'elan', 'plongeon'] as StatusKind[];
  return cut.reduce((m, k) => m * (1 - val(u, k)), (1 + val(u, 'marque') + val(u, 'expose')) * (1 - armorOf(u)));
}

/** Dégâts annoncés pour l'action d'un ennemi, sans la part de hasard. */
export function previewDamage(s: CombatState, e: EnemyUnit): number {
  if (!e.intent || (e.intent.kind !== 'coup' && e.intent.kind !== 'zone')) return 0;
  const base = e.power * e.intent.mult * outgoing(e) * (e.redirectTo ? e.redirectBonus : 1);
  const t = effectiveTarget(s, e);
  return Math.max(1, Math.round(base * (t ? incoming(t) : 1)));
}

function checkEnd(s: CombatState) {
  if (alive(s.enemies).length === 0) s.outcome = 'victoire';
  else if (alive(s.heroes).length === 0) s.outcome = 'defaite';
}

function hurt(s: CombatState, target: Unit, raw: number, ev: CombatEvent[], opts: { direct?: boolean; note?: string } = {}): number {
  if (target.hp <= 0) return 0;
  const direct = opts.direct ?? true;
  const spread = direct ? 0.9 + s.rng() * 0.2 : 1;
  const amount = Math.max(1, Math.round(raw * spread * (direct ? incoming(target) : 1)));
  target.hp = Math.max(0, target.hp - amount);
  ev.push({ type: 'degats', targetId: target.id, amount, hp: target.hp, note: opts.note });
  if (statusOf(target, 'sommeil') && target.hp > 0) {
    target.statuses = target.statuses.filter((x) => x.kind !== 'sommeil');
    ev.push({ type: 'texte', targetId: target.id, text: 'Réveillé' });
  }
  if (target.hp === 0) {
    target.statuses = [];
    ev.push({ type: 'mort', targetId: target.id });
  }
  checkEnd(s);
  return amount;
}

function heal(target: Unit, raw: number, ev: CombatEvent[]) {
  if (target.hp <= 0) return;
  const amount = Math.min(target.maxHp - target.hp, Math.round(raw));
  target.hp += amount;
  ev.push({ type: 'soin', targetId: target.id, amount, hp: target.hp });
}

const remedyOf = (actionId: string) => (actionId.startsWith('remede:') ? (actionId.slice(7) as RemedyId) : null);
const targetingOf = (actionId: string) => {
  const r = remedyOf(actionId);
  return r ? REMEDIES[r].targeting : actionId === 'attaque' ? 'ennemi' : findSpell(actionId).targeting;
};

/** Cibles que le joueur peut désigner. Liste vide = action impossible. */
export function validTargets(s: CombatState, h: HeroUnit, actionId: string): string[] {
  const targeting = targetingOf(actionId);
  switch (targeting) {
    case 'ennemi': {
      const list = alive(s.enemies);
      if (actionId === 'bouclier') return list.filter((e) => e.intent).map((e) => e.id);
      if (actionId === 'passepasse' || actionId === 'poudre') {
        return list.filter((e) => e.intent?.kind === 'coup' || (actionId === 'poudre' && e.intent?.kind === 'zone')).map((e) => e.id);
      }
      return list.map((e) => e.id);
    }
    case 'ennemis': return alive(s.enemies).map((e) => e.id);
    case 'allie': return alive(s.heroes).map((x) => x.id);
    case 'autreAllie': return alive(s.heroes).filter((x) => x !== h).map((x) => x.id);
    case 'allieATerre': return s.heroes.filter((x) => x.hp <= 0).map((x) => x.id);
    case 'soi': return [h.id];
    case 'equipe': return alive(s.heroes).map((x) => x.id);
  }
}

/** Vrai si le joueur doit désigner une cible précise. */
export function needsTarget(actionId: string): boolean {
  return !['soi', 'ennemis', 'equipe'].includes(targetingOf(actionId));
}

export function canUse(s: CombatState, h: HeroUnit, actionId: string): boolean {
  if (s.outcome !== 'encours' || h.hp <= 0 || h.acted) return false;
  const r = remedyOf(actionId);
  if (r) return s.remedies.left > 0 && (s.remedies.stock[r] ?? 0) > 0 && validTargets(s, h, actionId).length > 0;
  if (actionId !== 'attaque' && (!h.hero.slots.includes(actionId) || (h.cooldowns[actionId] ?? 0) > 0)) return false;
  return validTargets(s, h, actionId).length > 0;
}

export function act(s: CombatState, a: PlayerAction): CombatEvent[] {
  const h = s.heroes.find((x) => x.id === a.heroId);
  if (!h || !canUse(s, h, a.actionId)) return [];
  if (needsTarget(a.actionId) && (!a.targetId || !validTargets(s, h, a.actionId).includes(a.targetId))) return [];
  const ev: CombatEvent[] = [];
  const target = findUnit(s, a.targetId);
  const power = h.power;
  const strike = (u: Unit, mult: number, note?: string) => hurt(s, u, power * mult * outgoing(h) * h.dealt, ev, { note });
  h.acted = true;

  if (a.actionId === 'attaque') {
    ev.push({ type: 'action', sourceId: h.id, label: CLASSES[h.hero.classId].attack });
    strike(target!, 1);
    return ev;
  }

  const remedy = remedyOf(a.actionId);
  if (remedy) {
    const t = target as HeroUnit;
    s.remedies.left--;
    s.remedies.stock[remedy]!--;
    s.remedies.used[remedy] = (s.remedies.used[remedy] ?? 0) + 1;
    ev.push({ type: 'action', sourceId: h.id, label: REMEDIES[remedy].name });
    if (remedy === 'baume') heal(t, t.maxHp * 0.4, ev);
    if (remedy === 'antivenin') {
      t.statuses = t.statuses.filter((x) => x.kind !== 'poison' && x.kind !== 'saignement');
      ev.push({ type: 'texte', targetId: t.id, text: 'Purgé' });
      heal(t, t.maxHp * 0.15, ev);
    }
    if (remedy === 'tonique') { addStatus(t, 'tonique', 0.25, 2); ev.push({ type: 'texte', targetId: t.id, text: 'Revigoré' }); }
    if (remedy === 'reveil') {
      t.hp = Math.round(t.maxHp * 0.3);
      t.statuses = [];
      t.acted = true;
      ev.push({ type: 'releve', targetId: t.id, hp: t.hp });
    }
    return ev;
  }

  const def = findSpell(a.actionId);
  const rank = h.hero.ranks[def.id];
  const m = rankMult(def, rank);
  // +1 : le tour en cours ne compte pas dans l'attente.
  h.cooldowns[def.id] = spellCooldown(def, rank) + 1;
  ev.push({ type: 'action', sourceId: h.id, label: def.name });
  const say = (u: Unit, text: string) => ev.push({ type: 'texte', targetId: u.id, text });

  switch (def.id) {
    case 'provocation': addStatus(h, 'provocation', rank >= 2 ? 0.2 : 0, 1); say(h, 'Venez !'); break;
    case 'mur': addStatus(h, 'mur', V.mur * m, 1); say(h, 'À couvert'); break;
    case 'bouclier': {
      strike(target!, V.bouclier * m);
      const e = target as EnemyUnit;
      if (e.hp > 0) { e.intent = null; e.redirectTo = null; say(e, 'Action annulée'); }
      break;
    }
    case 'interposition':
      (target as HeroUnit).protectedBy = h.id;
      if (rank >= 2) addStatus(h, 'elan', rank >= 3 ? 0.4 : 0.2, 1);
      say(target!, 'Protégé');
      break;
    case 'riposte': addStatus(h, 'riposte', V.riposte * m, 1); say(h, 'Riposte prête'); break;
    case 'ligne': alive(s.heroes).forEach((x) => { addStatus(x, 'ligne', V.ligne * m, 1); say(x, 'Protégé'); }); break;
    case 'caillou': strike(target!, V.caillou * m); break;
    case 'garde': addStatus(h, 'garde', V.seProteger * m, 1); say(h, 'À couvert'); break;
    case 'epieu': strike(target!, V.epieu * m); break;
    case 'piege': addStatus(h, 'piege', power * V.piege * m * outgoing(h) * h.dealt, 99); say(h, 'Piège posé'); break;
    case 'chien': addStatus(target!, 'saignement', power * V.chien * m * outgoing(h) * h.dealt, 3); say(target!, 'Saignement'); break;
    case 'marque': addStatus(target!, 'marque', V.marque * m, 2); say(target!, 'Marqué'); break;
    case 'miseAMort': {
      const low = target!.hp / target!.maxHp < 0.3;
      strike(target!, V.miseAMort * m * (low ? 2 : 1), low ? 'Achevé !' : undefined);
      break;
    }
    case 'battue': alive(s.enemies).forEach((e) => strike(e, V.battue * m)); break;
    case 'cataplasme': heal(target!, power * V.cataplasme * m * h.healing, ev); break;
    case 'tisane': alive(s.heroes).forEach((x) => { addStatus(x, 'regen', power * V.tisane * m * h.healing, 3); say(x, 'Tisane'); }); break;
    case 'antidote':
      target!.statuses = target!.statuses.filter((x) => x.kind !== 'poison' && x.kind !== 'saignement');
      say(target!, 'Purgé');
      if (rank >= 2) heal(target!, power * (rank >= 3 ? 1.2 : 0.8) * h.healing, ev);
      break;
    case 'belladone': addStatus(target!, 'poison', power * V.belladone * m * outgoing(h) * h.dealt, 3); say(target!, 'Empoisonné'); break;
    case 'ecorce': addStatus(target!, 'ecorce', V.ecorce * m, 2); say(target!, 'Écorce'); break;
    case 'sels': {
      const t = target as HeroUnit;
      t.hp = Math.round(t.maxHp * V.sels * m);
      t.statuses = [];
      t.acted = true;
      ev.push({ type: 'releve', targetId: t.id, hp: t.hp });
      break;
    }
    case 'chant': alive(s.heroes).forEach((x) => { addStatus(x, 'chant', V.chant * m, 2); say(x, 'Entraîné'); }); break;
    case 'moquerie': addStatus(target!, 'moquerie', V.moquerie * m, 2); say(target!, 'Vexé'); break;
    case 'passepasse': {
      const e = target as EnemyUnit;
      const others = alive(s.enemies).filter((x) => x !== e);
      e.redirectTo = (others.length ? pick(s, others) : e).id;
      e.redirectBonus = rank >= 2 ? 1.25 : 1;
      say(e, 'Détourné');
      break;
    }
    case 'refrain': {
      const t = target as HeroUnit;
      for (const id of Object.keys(t.cooldowns)) t.cooldowns[id] = Math.max(0, t.cooldowns[id] - (rank >= 2 ? 2 : 1));
      say(t, 'Recharges réduites');
      break;
    }
    case 'poudre': addStatus(target!, 'aveugle', V.poudre * m, 1); say(target!, 'Aveuglé'); break;
    case 'berceuse': {
      const e = target as EnemyUnit;
      // Un chef ou une créature ancienne ne dort qu'un tour.
      addStatus(e, 'sommeil', 0, MONSTERS[e.monster].boss ? 1 : rank >= 2 ? 3 : 2);
      e.intent = null;
      e.redirectTo = null;
      say(e, 'Endormi');
      break;
    }
  }
  return ev;
}

function enemyAct(s: CombatState, e: EnemyUnit, ev: CombatEvent[]) {
  const it = e.intent;
  if (!it) {
    ev.push({ type: 'texte', targetId: e.id, text: statusOf(e, 'sommeil') ? 'Zzz' : 'Sonné' });
    return;
  }
  ev.push({ type: 'action', sourceId: e.id, label: it.name });
  if (it.kind === 'garde' || it.kind === 'attente' || it.kind === 'plonge') return;
  if (it.kind === 'rage') {
    alive(s.enemies).forEach((x) => { addStatus(x, 'rage', 0.25, 2); ev.push({ type: 'texte', targetId: x.id, text: 'Enragé' }); });
    return;
  }
  const trapper = alive(s.heroes).find((h) => statusOf(h, 'piege'));
  if (trapper) {
    const dmg = val(trapper, 'piege');
    trapper.statuses = trapper.statuses.filter((x) => x.kind !== 'piege');
    hurt(s, e, dmg, ev, { note: 'Piège !' });
    if (e.hp <= 0) return;
  }
  if (s.rng() < val(e, 'aveugle')) {
    ev.push({ type: 'texte', targetId: e.id, text: 'Raté !' });
    return;
  }
  const base = e.power * it.mult * outgoing(e);
  const land = (t: HeroUnit | EnemyUnit) => {
    const amount = hurt(s, t, base * (e.redirectTo ? e.redirectBonus : 1), ev);
    if (it.poison && t.hp > 0) {
      addStatus(t, 'poison', e.power * it.poison, t.side === 'hero' && t.hero.race === 'fee' ? 2 : 3);
      ev.push({ type: 'texte', targetId: t.id, text: 'Empoisonné' });
    }
    if (t.side === 'hero' && t.hp > 0 && statusOf(t, 'riposte') && e.hp > 0) {
      hurt(s, e, amount * val(t, 'riposte'), ev, { direct: false, note: 'Riposte' });
    }
  };
  if (it.kind === 'zone') {
    for (const t of alive(s.heroes)) if (e.hp > 0) land(t);
  } else {
    const t = effectiveTarget(s, e);
    if (t) land(t);
  }
}

/** Tour des monstres, effets de fin de tour, puis nouvelles intentions. */
export function endRound(s: CombatState): CombatEvent[] {
  const ev: CombatEvent[] = [];
  if (s.outcome !== 'encours') return ev;
  for (const e of s.enemies) {
    if (e.hp > 0 && s.outcome === 'encours') enemyAct(s, e, ev);
  }
  for (const u of [...s.heroes, ...s.enemies]) {
    if (u.hp <= 0 || s.outcome !== 'encours') continue;
    const regen = statusOf(u, 'regen');
    if (regen) heal(u, regen.value, ev);
    for (const kind of ['poison', 'saignement'] as const) {
      const st = statusOf(u, kind);
      if (st) hurt(s, u, st.value, ev, { direct: false, note: kind === 'poison' ? 'Poison' : 'Saignement' });
    }
  }
  if (s.outcome !== 'encours') return ev;
  for (const u of [...s.heroes, ...s.enemies]) {
    u.statuses.forEach((x) => x.turns--);
    u.statuses = u.statuses.filter((x) => x.turns > 0);
  }
  for (const h of s.heroes) {
    h.acted = false;
    h.protectedBy = null;
    for (const id of Object.keys(h.cooldowns)) h.cooldowns[id] = Math.max(0, h.cooldowns[id] - 1);
  }
  s.round++;
  planIntents(s, ev);
  return ev;
}

/** Adapte une action du tour précédent : cible morte ou sort indisponible → attaque de base. */
export function repeatAction(s: CombatState, a: PlayerAction): PlayerAction | null {
  const h = s.heroes.find((x) => x.id === a.heroId);
  if (!h || h.hp <= 0 || h.acted) return null;
  // Un remède ne se répète pas tout seul : il serait vite gaspillé.
  const actionId = !remedyOf(a.actionId) && canUse(s, h, a.actionId) ? a.actionId : 'attaque';
  const targets = validTargets(s, h, actionId);
  if (!targets.length) return null;
  const keep = a.targetId && targets.includes(a.targetId);
  return { heroId: h.id, actionId, targetId: needsTarget(actionId) ? (keep ? a.targetId : targets[0]) : null };
}
