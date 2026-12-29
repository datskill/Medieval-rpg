import Phaser from 'phaser';
import {
  act, canUse, createCombat, effectiveTarget, endRound, findUnit, needsTarget, previewDamage, repeatAction, seriesFight, validTargets,
} from '../engine/combat';
import { CLASSES, className, describeStatus, ENCOUNTERS, findSpell, MONSTERS, spellCooldown } from '../engine/data';
import { createHero, equip, learnTrade, levelUp } from '../engine/progression';
import type { CombatEvent, CombatState, EnemyUnit, HeroUnit, PlayerAction } from '../engine/types';
import { condition, fleeFight, itemLine, loseFight, pendingLevels, spawnFight, winFight, xpGain } from '../engine/journey';
import { baseOf, gearText, RARITY, REMEDIES, REMEDY_IDS } from '../engine/gear';
import { castOf } from '../engine/cast';
import { regionAt, SPAWNS, type Spawn } from '../engine/map';
import { MINE_SPAWNS } from '../engine/mine';
import { fightWon, storyFight, storyXp, type FightId } from '../engine/story';
import type { ClassId } from '../engine/types';
import { helpSeen, markHelpSeen, persist, persistJourney, store, travel } from '../store';
import { heroKey } from '../heroart';
import { iconKey, STATUS_ICON } from '../icons';
import { Button, C, calm, frame, HELP, helpModal, modal, pressable, RES, ROAD_HELP, setupCamera, T, text, type TipRow, Tooltip, W } from '../ui';

/** Un effet affiché sous une barre de vie. */
interface Effect { icon: string; name: string; text: string; good: boolean; turns: number }

const CHIP = 40;

interface View {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
  hpText: Phaser.GameObjects.Text;
  /** Icônes d'effets, et leur position pour le survol. */
  chips: Phaser.GameObjects.Container;
  chipY: number;
  perRow: number;
  barW: number;
  barY: number;
}

/** Série des dix combats, rencontre sur la carte, combat de l'histoire, ou essai d'un métier. */
export type CombatData =
  | { mode: 'serie' }
  | { mode: 'voyage'; spawnId: string }
  | { mode: 'histoire'; fight: FightId }
  | { mode: 'essai'; trade: ClassId };

export class Combat extends Phaser.Scene {
  private s!: CombatState;
  /** Rencontre en cours sur la carte, ou null pendant la série. */
  private spawn: Spawn | null = null;
  private storyId: FightId | null = null;
  /** Métier à l'essai : rien n'est gagné ni perdu. */
  private trial: ClassId | null = null;
  private views = new Map<string, View>();
  private shownHp = new Map<string, number>();
  private bubbles = new Map<string, { g: Phaser.GameObjects.Graphics; name: Phaser.GameObjects.Text; info: Phaser.GameObjects.Text; w: number }>();
  private marks!: Phaser.GameObjects.Graphics;
  private cards!: Phaser.GameObjects.Graphics;
  private log!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private header!: Phaser.GameObjects.Text;
  private tip!: Tooltip;
  private actions: Button[] = [];
  private swaps: Button[] = [];
  private remedyBtn: Button | null = null;
  private repeatBtn!: Button;
  private endBtn!: Button;
  private heroId = '';
  /** Action choisie, en attente d'une cible. */
  private pending: string | null = null;
  private busy = false;
  private overlay: Phaser.GameObjects.Container | null = null;
  private last: PlayerAction[] = [];
  private current: PlayerAction[] = [];

  constructor() { super('combat'); }

  create(data: CombatData) {
    setupCamera(this);
    const j = travel.journey;
    this.storyId = data.mode === 'histoire' ? data.fight : null;
    this.trial = data.mode === 'essai' ? data.trade : null;
    this.spawn = data.mode === 'voyage' ? [...SPAWNS, ...MINE_SPAWNS].find((x) => x.id === data.spawnId)! : data.mode === 'histoire' ? storyFight(data.fight, castOf(j!)) : null;
    this.views.clear(); this.shownHp.clear(); this.bubbles.clear();
    this.actions = []; this.swaps = []; this.last = []; this.current = [];
    this.pending = null; this.busy = false; this.overlay = null;
    const fight = this.spawn ? spawnFight(this.spawn, j!.party.length, !!j!.story)
      : this.trial ? { title: 'Deux quintaines, pour essayer', monsters: ['quintaine' as const, 'quintaine' as const], hp: 1, power: 1.1 }
        : seriesFight(store.save.next);
    this.s = this.spawn ? createCombat(j!.party, fight, Date.now(), condition(j!))
      : createCombat(this.trial ? this.trialParty(this.trial) : store.save.party, fight, Date.now());
    const region = this.spawn ? regionAt(this.spawn.y, j!.zone) : this.trial ? 'chemin' : 'riviere';
    const backdrop = this.storyId === 'drac' ? 'gour' : region === 'mine' ? 'mine-fond' : region === 'foret' ? 'foret' : region === 'chemin' ? 'champs' : 'riviere';

    this.add.image(W / 2, 0, backdrop).setOrigin(0.5, 0).setScale(6.5);
    this.add.rectangle(0, 0, W, 72, 0x0b171b, 0.82).setOrigin(0);
    this.header = text(this, 20, 18, '', 28);
    new Button(this, W - 222, 6, 60, 60, () => this.openHelp(), 32).set({ title: '?', tone: 'dark' });
    new Button(this, W - 154, 6, 140, 60, () => this.flee(), 27).set({ title: 'Fuir', tone: 'dark', enabled: !this.spawn?.boss });

    this.tip = new Tooltip(this);
    this.input.on('gameout', () => this.tip.hide());
    this.marks = this.add.graphics().setDepth(5);
    const n = this.s.enemies.length;
    const col = W / n;
    this.s.enemies.forEach((e, i) => this.enemyView(e, col * (i + 0.5), Math.min(col - 14, 300)));

    this.add.rectangle(0, 604, W, 676, C.night).setOrigin(0);
    this.log = text(this, W / 2, 628, '', 25, T.gold, { align: 'center' }).setOrigin(0.5);
    this.cards = this.add.graphics();
    const left = (W - this.s.heroes.length * 174) / 2 + 3;
    this.s.heroes.forEach((h, i) => this.heroView(h, left + i * 174));

    this.prompt = text(this, W / 2, 941, '', 26, T.parchment, { align: 'center' }).setOrigin(0.5);
    for (let i = 0; i < 3; i++) this.actions.push(new Button(this, 14 + i * 233, 962, 226, 146, () => this.choose(i), 24, 'dessus', (show) => this.actionInfo(i, show)));
    for (let i = 0; i < 2; i++) this.swaps.push(new Button(this, 247 + i * 233, 1116, 226, 64, () => this.openSwap(i as 0 | 1), 24));
    this.remedyBtn = this.spawn && j!.story ? new Button(this, 14, 1116, 226, 64, () => this.openRemedies(), 24) : null;
    this.repeatBtn = new Button(this, 14, 1190, 340, 78, () => void this.repeat(), 29);
    this.endBtn = new Button(this, 366, 1190, 340, 78, () => void this.finishRound(), 29);

    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => this.onKey(ev.key));
    this.log.setText(fight.title);
    this.selectNext();
    this.refresh();
    if (this.storyId && !helpSeen()) this.overlay = helpModal(this, () => { this.overlay = null; markHelpSeen(); }, ROAD_HELP);
  }

  // ---------- Construction ----------

  private enemyView(e: EnemyUnit, x: number, w: number) {
    this.add.ellipse(x, 470, 150, 26, 0x1a2216, 0.6);
    const size = e.monster === 'drac' ? 12 : e.monster === 'chef' ? 8.5 : 7;
    const mid = 476 - size * 13;
    const sprite = this.add.image(x, mid, e.monster).setScale(size);
    if (!calm) this.tweens.add({ targets: sprite, scaleY: size * 1.03, y: mid - 3, duration: 900 + x, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const outline = { stroke: '#1a1216', strokeThickness: 6 };
    text(this, x, 488, e.name, 26, T.parchment, outline).setOrigin(0.5, 0);
    const bar = this.add.graphics();
    const hpText = text(this, x, 530, '', 22, T.parchment, outline).setOrigin(0.5);
    const chips = this.add.container();
    this.views.set(e.id, { x, y: 385, sprite, bar, hpText, chips, chipY: 551, perRow: Math.floor(w / (CHIP + 3)), barW: Math.min(w - 30, 180), barY: 520 });
    this.shownHp.set(e.id, e.hp);
    const g = this.add.graphics();
    this.bubbles.set(e.id, {
      g, w,
      name: text(this, x, 92, '', 26, T.ink, { align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0),
      info: text(this, x, 126, '', 25, T.red, { align: 'center', wordWrap: { width: w - 16 }, lineSpacing: -3 }).setOrigin(0.5, 0),
    });
    pressable(this.add.zone(x, 340, w, 540), { tap: () => this.tapUnit(e.id), info: (show, p) => this.unitInfo(e.id, show, p) });
  }

  private heroView(h: HeroUnit, x: number) {
    const cx = x + 84;
    const sprite = this.add.image(cx, 710, heroKey(this, h.hero)).setScale(4.5);
    text(this, cx, 768, h.name, 25).setOrigin(0.5, 0);
    const bar = this.add.graphics();
    const hpText = text(this, cx, 811, '', 22, T.parchment, { stroke: '#1a1216', strokeThickness: 5 }).setOrigin(0.5);
    const chips = this.add.container();
    this.views.set(h.id, { x: cx, y: 710, sprite, bar, hpText, chips, chipY: 832, perRow: 3, barW: 144, barY: 801 });
    this.shownHp.set(h.id, h.hp);
    pressable(this.add.zone(x, 648, 168, 272).setOrigin(0), { tap: () => this.tapUnit(h.id), info: (show, p) => this.unitInfo(h.id, show, p) });
  }

  // ---------- Descriptifs ----------

  private effects(id: string): Effect[] {
    const u = findUnit(this.s, id)!;
    const list = u.statuses.map((x) => ({ icon: STATUS_ICON[x.kind], turns: x.turns, ...describeStatus(x) }));
    if (u.side === 'hero' && u.protectedBy) {
      const who = findUnit(this.s, u.protectedBy)!.name;
      list.unshift({ icon: STATUS_ICON.protege, turns: 1, name: 'Protégé', text: `${who} prend les coups à sa place`, good: true });
    }
    return list;
  }

  private chipPos(v: View, i: number, total: number) {
    const row = Math.floor(i / v.perRow);
    const inRow = Math.min(v.perRow, total - row * v.perRow);
    const step = CHIP + 3;
    return { x: v.x - ((inRow - 1) * step) / 2 + (i % v.perRow) * step, y: v.chipY + CHIP / 2 + row * step };
  }

  private drawChips(id: string) {
    const v = this.views.get(id)!;
    v.chips.removeAll(true);
    const list = this.shownHp.get(id) === 0 ? [] : this.effects(id);
    const g = this.add.graphics();
    v.chips.add(g);
    list.forEach((e, i) => {
      const { x, y } = this.chipPos(v, i, list.length);
      g.fillStyle(e.good ? C.green : C.red).fillRect(x - CHIP / 2, y - CHIP / 2, CHIP, CHIP);
      v.chips.add(this.add.image(x, y, iconKey(e.icon)).setDisplaySize(CHIP - 6, CHIP - 6));
      // Un piège reste posé jusqu'à ce qu'il serve : pas de durée.
      if (e.turns < 50) v.chips.add(text(this, x + CHIP / 2 + 1, y + CHIP / 2 + 5, String(e.turns), 23, '#ffffff', { stroke: '#1a1216', strokeThickness: 7 }).setOrigin(1, 1));
    });
  }

  private effectRow(e: Effect): TipRow {
    const left = e.turns >= 50 ? (e.good ? "jusqu'au déclenchement" : "jusqu'à la fin") : e.turns === 1 ? 'ce tour' : `encore ${e.turns} tours`;
    return { icon: iconKey(e.icon), title: `${e.name}, ${left}`, text: e.text, color: e.good ? T.green : T.redLight };
  }

  /** À la souris : l'effet survolé. Au doigt : tous les effets du personnage. */
  private unitInfo(id: string, show: boolean, p: Phaser.Input.Pointer) {
    if (!show || this.overlay || this.shownHp.get(id) === 0) { this.tip.hide(); return; }
    const v = this.views.get(id)!;
    const list = this.effects(id);
    if (p.wasTouch) { this.showAllEffects(id); return; }
    // Le pointeur est en pixels du canvas, la caméra est agrandie de RES.
    const px = p.x / RES, py = p.y / RES;
    const i = list.findIndex((_, k) => {
      const c = this.chipPos(v, k, list.length);
      return Math.abs(px - c.x) <= CHIP / 2 + 1 && Math.abs(py - c.y) <= CHIP / 2 + 1;
    });
    if (i < 0) { this.tip.hide(); return; }
    this.tip.show(`${id}-${i}-${this.s.round}`, px, v.chipY, [this.effectRow(list[i])]);
  }

  private showAllEffects(id: string) {
    const v = this.views.get(id)!;
    const u = findUnit(this.s, id)!;
    const rows = this.effects(id).map((e) => this.effectRow(e));
    if (u.side === 'enemy') rows.unshift({ title: u.name, text: MONSTERS[u.monster].hint });
    else if (!rows.length) rows.push({ title: u.name, text: 'Aucun effet en cours.' });
    this.tip.show(`${id}-tout`, v.x, u.side === 'enemy' ? 500 : 640, rows);
  }

  private actionInfo(i: number, show: boolean) {
    const h = this.hero;
    if (!show || !h || this.overlay) { this.tip.hide(); return; }
    const id = ['attaque', ...h.hero.slots][i];
    const x = 127 + i * 233;
    if (id === 'attaque') {
      this.tip.show(`${h.id}-attaque`, x, 960, [{ title: CLASSES[h.hero.classId].attack, text: 'Dégâts x1 sur une cible. Toujours disponible.' }]);
      return;
    }
    const sp = findSpell(id);
    const rank = h.hero.ranks[id];
    const wait = h.cooldowns[id] ?? 0;
    const cd = spellCooldown(sp, rank);
    this.tip.show(`${h.id}-${id}-${wait}`, x, 960, [{
      icon: iconKey(id), title: `${sp.name}, rang ${rank}`,
      text: `${sp.describe(rank)}.\nRecharge : ${cd} tour${cd > 1 ? 's' : ''}${wait ? `, prêt dans ${wait}` : ''}.`,
    }]);
  }

  // ---------- Affichage ----------

  private get hero(): HeroUnit | undefined { return this.s.heroes.find((h) => h.id === this.heroId); }

  private targets(): string[] {
    const h = this.hero;
    return h && this.pending ? validTargets(this.s, h, this.pending) : [];
  }

  private drawHp(id: string) {
    const v = this.views.get(id)!;
    const u = findUnit(this.s, id)!;
    const hp = this.shownHp.get(id)!;
    const ratio = hp / u.maxHp;
    v.bar.clear().fillStyle(0x1a1216).fillRect(v.x - v.barW / 2 - 4, v.barY - 4, v.barW + 8, 30);
    v.bar.fillStyle(u.side === 'enemy' ? C.red : ratio > 0.5 ? C.green : ratio > 0.25 ? 0xc98a2b : C.red)
      .fillRect(v.x - v.barW / 2, v.barY, Math.round(v.barW * ratio), 22);
    v.hpText.setText(`${hp}/${u.maxHp}`);
  }

  private refresh() {
    const s = this.s;
    const targets = this.targets();
    this.header.setText(this.spawn ? `Niveau ${this.spawn.level}   Tour ${s.round}` : this.trial ? `Essai   Tour ${s.round}` : `Combat ${store.save.next + 1}/${ENCOUNTERS.length}   Tour ${s.round}`);

    this.marks.clear();
    for (const e of s.enemies) {
      const v = this.views.get(e.id)!;
      const b = this.bubbles.get(e.id)!;
      const dead = this.shownHp.get(e.id) === 0;
      this.drawHp(e.id);
      this.drawChips(e.id);
      v.bar.setVisible(!dead); v.hpText.setVisible(!dead);
      const show = !dead && !this.busy;
      b.g.clear().setVisible(show); b.name.setVisible(show); b.info.setVisible(show);
      if (show) this.drawBubble(e, b, v.x);
      if (targets.includes(e.id)) {
        this.marks.fillStyle(C.gold).fillTriangle(v.x - 20, 256, v.x + 20, 256, v.x, 284);
        this.marks.lineStyle(5, C.gold).strokeRect(v.x - 92, 292, 184, 186);
      }
    }

    this.cards.clear();
    for (const h of s.heroes) {
      const v = this.views.get(h.id)!;
      const dead = this.shownHp.get(h.id) === 0;
      const isTarget = targets.includes(h.id);
      const on = h.id === this.heroId && !this.busy;
      frame(this.cards, v.x - 84, 648, 168, 272, h.acted || dead ? C.night : C.panel, isTarget ? C.gold : on ? C.parchment : C.line, isTarget || on ? 6 : 4);
      v.sprite.setAlpha(h.acted && !dead ? 0.55 : 1).setAngle(dead ? 90 : 0).setTint(dead ? 0x66707a : 0xffffff);
      this.drawHp(h.id);
      this.drawChips(h.id);
    }

    const h = this.hero;
    const free = !this.busy && !!h && !h.acted && h.hp > 0;
    this.prompt.setText(this.busy || !h ? '' : this.pending
      ? `${this.actionName(h, this.pending)} : choisis une cible`
      : `${h.name}, ${className(h.hero).toLowerCase()} : choisis une action`);
    this.prompt.setColor(this.pending ? T.gold : T.parchment);
    if (h) {
      const ids = ['attaque', ...h.hero.slots];
      ids.forEach((id, i) => {
        const wait = h.cooldowns[id] ?? 0;
        const sp = id === 'attaque' ? null : findSpell(id);
        const usable = free && canUse(s, h, id);
        this.actions[i].set({
          title: sp ? sp.name : CLASSES[h.hero.classId].attack,
          icon: iconKey(sp ? id : `attaque-${h.hero.classId}`),
          count: wait,
          enabled: usable, selected: this.pending === id,
        });
      });
      const known = Object.keys(h.hero.ranks).length;
      this.swaps.forEach((b) => b.set({ title: 'Changer', enabled: free && known > 2, tone: 'dark' }));
    }
    const kit = REMEDY_IDS.reduce((n, id) => n + (s.remedies.stock[id] ?? 0), 0);
    this.remedyBtn?.set({ title: s.remedies.left ? `Remèdes (${kit})` : 'Remèdes épuisés', enabled: free && kit > 0 && s.remedies.left > 0, tone: 'dark' });
    this.repeatBtn.set({ title: 'Répéter le tour', enabled: !this.busy && this.last.length > 0, tone: 'dark' });
    this.endBtn.set({ title: 'Finir le tour', enabled: !this.busy, tone: 'red' });
  }

  private drawBubble(e: EnemyUnit, b: { g: Phaser.GameObjects.Graphics; name: Phaser.GameObjects.Text; info: Phaser.GameObjects.Text; w: number }, x: number) {
    const it = e.intent;
    let info = '';
    if (it?.kind === 'coup') {
      const t = effectiveTarget(this.s, e);
      const who = !t ? '' : t.id === e.id ? 'lui-même' : t.name;
      info = `${previewDamage(this.s, e)} sur ${who}${it.poison ? '\n+ poison' : ''}`;
    } else if (it?.kind === 'zone') info = `${previewDamage(this.s, e)} sur tous`;
    else if (it?.kind === 'rage') info = e.monster === 'loup' ? 'Meute enragée' : 'Alliés enragés';
    else if (it?.kind === 'plonge') info = 'Dégâts -70 %, ce tour';
    else if (it?.kind === 'garde') info = 'Dégâts -60 %';
    else if (it?.kind === 'attente') info = "Ne fait rien";
    b.name.setText(it ? it.name : e.statuses.some((x) => x.kind === 'sommeil') ? 'Endormi' : 'Sonné');
    b.info.setText(info);
    const heavy = !!it?.heavy;
    b.name.setColor(heavy ? '#fff4d6' : T.ink);
    b.info.setColor(heavy ? '#ffe08a' : it?.kind === 'coup' || it?.kind === 'zone' ? T.red : T.lapis);
    b.info.setY(b.name.y + b.name.height);
    const h = b.name.height + (info ? b.info.height : 0) + 22;
    frame(b.g, x - b.w / 2, 82, b.w, h, heavy ? C.red : C.parchment, C.ink);
    b.g.fillStyle(C.ink).fillTriangle(x - 14, 82 + h, x + 14, 82 + h, x, 98 + h);
  }

  // ---------- Commandes ----------

  private selectNext() {
    const cur = this.hero;
    if (cur && !cur.acted && cur.hp > 0) return;
    const next = this.s.heroes.find((h) => !h.acted && h.hp > 0);
    if (next) this.heroId = next.id;
  }

  private choose(i: number) {
    const h = this.hero;
    if (!h || this.busy || this.overlay) return;
    this.prepare(h, ['attaque', ...h.hero.slots][i]);
  }

  /** Lance une action, ou attend que le joueur désigne sa cible. */
  private prepare(h: HeroUnit, id: string) {
    if (!canUse(this.s, h, id)) return;
    if (this.pending === id) { this.pending = null; this.refresh(); return; }
    const list = validTargets(this.s, h, id);
    if (!needsTarget(id)) void this.play({ heroId: h.id, actionId: id, targetId: null });
    else if (list.length === 1) void this.play({ heroId: h.id, actionId: id, targetId: list[0] });
    else { this.pending = id; this.refresh(); }
  }

  private tapUnit(id: string) {
    if (this.busy || this.overlay) return;
    if (this.pending && this.targets().includes(id)) {
      void this.play({ heroId: this.heroId, actionId: this.pending, targetId: id });
      return;
    }
    const u = findUnit(this.s, id)!;
    this.pending = null;
    if (u.side === 'hero') {
      if (!u.acted && u.hp > 0) this.heroId = id;
    } else if (u.hp > 0) this.log.setText(MONSTERS[u.monster].hint);
    this.refresh();
  }

  private onKey(key: string) {
    if (this.busy || this.overlay) return;
    if (key === '1' || key === '2' || key === '3') this.choose(Number(key) - 1);
    else if (key === 'r' || key === 'R') void this.repeat();
    else if (key === 'Enter') void this.finishRound();
    else if (key === 'Escape') { this.pending = null; this.refresh(); }
  }

  private openHelp() {
    if (this.busy || this.overlay) return;
    this.overlay = helpModal(this, () => { this.overlay = null; }, this.spawn ? ROAD_HELP : HELP);
  }

  private openSwap(slot: 0 | 1) {
    const h = this.hero;
    if (!h || this.busy || this.overlay) return;
    this.pending = null;
    this.tip.hide();
    const known = CLASSES[h.hero.classId].spells.filter((x) => h.hero.ranks[x.id]);
    const { box, top } = modal(this, 220 + known.length * 116, `Changer un sort : ${h.name}`);
    const close = () => { box.destroy(); this.overlay = null; this.refresh(); };
    known.forEach((sp, i) => {
      const wait = h.cooldowns[sp.id] ?? 0;
      const here = h.hero.slots[slot] === sp.id;
      box.add(new Button(this, 56, top + 96 + i * 116, W - 112, 106, () => { equip(h.hero, slot, sp.id); if (this.spawn) persistJourney(); else if (!this.trial) persist(); close(); }, 30).set({
        title: sp.name + (wait ? ` (prêt dans ${wait})` : ''), sub: sp.describe(h.hero.ranks[sp.id]), selected: here, icon: iconKey(sp.id),
      }));
    });
    box.add(new Button(this, 230, top + 108 + known.length * 116, 260, 80, close, 28).set({ title: 'Fermer', tone: 'dark' }));
    this.overlay = box;
  }

  private actionName(h: HeroUnit, id: string) {
    if (id === 'attaque') return CLASSES[h.hero.classId].attack;
    const remedy = REMEDY_IDS.find((r) => id === `remede:${r}`);
    return remedy ? REMEDIES[remedy].name : findSpell(id).name;
  }

  private openRemedies() {
    const h = this.hero;
    if (!h || this.busy || this.overlay) return;
    this.pending = null;
    this.tip.hide();
    const { left, stock } = this.s.remedies;
    const list = REMEDY_IDS.filter((id) => stock[id]);
    const { box, top } = modal(this, 270 + list.length * 116, 'Remèdes');
    const close = () => { box.destroy(); this.overlay = null; this.refresh(); };
    box.add(text(this, W / 2, top + 88, `${h.name} y passera son action. Encore ${left} dans ce combat.`, 25, T.dim).setOrigin(0.5, 0));
    list.forEach((id, i) => box.add(new Button(this, 56, top + 140 + i * 116, W - 112, 106, () => { close(); this.prepare(h, `remede:${id}`); }, 30).set({
      title: `${REMEDIES[id].name} x${stock[id]}`, sub: REMEDIES[id].text, icon: iconKey(id), enabled: canUse(this.s, h, `remede:${id}`),
    })));
    box.add(new Button(this, 230, top + 156 + list.length * 116, 260, 80, close, 28).set({ title: 'Fermer', tone: 'dark' }));
    this.overlay = box;
  }

  private flee() {
    if (this.busy || this.overlay) return;
    if (this.trial) { this.scene.start('carte', { trade: this.trial }); return; }
    if (!this.spawn) { this.scene.start('camp', {}); return; }
    fleeFight(travel.journey!, this.s);
    persistJourney();
    this.scene.start('carte', { fled: this.spawn.id, away: !!this.storyId });
  }

  // ---------- Déroulé ----------

  private wait(ms: number) { return new Promise<void>((r) => this.time.delayedCall(ms, r)); }

  private async play(a: PlayerAction, thenContinue = true) {
    this.tip.hide();
    const ev = act(this.s, a);
    if (!ev.length) return;
    this.current.push(a);
    this.pending = null;
    this.busy = true;
    this.refresh();
    await this.animate(ev);
    if (!this.scene.isActive()) return;
    this.busy = false;
    if (this.s.outcome !== 'encours') { this.showResult(); return; }
    if (!thenContinue) return;
    if (this.s.heroes.every((h) => h.acted || h.hp <= 0)) { await this.finishRound(); return; }
    this.selectNext();
    this.refresh();
  }

  private async repeat() {
    if (this.busy || this.overlay || !this.last.length) return;
    const plan = [...this.last];
    for (const h of this.s.heroes) if (!plan.some((a) => a.heroId === h.id)) plan.push({ heroId: h.id, actionId: 'attaque', targetId: null });
    for (const old of plan) {
      const a = repeatAction(this.s, old);
      if (a) await this.play(a, false);
      if (!this.scene.isActive() || this.s.outcome !== 'encours') return;
    }
    await this.finishRound();
  }

  private async finishRound() {
    if (this.busy || this.overlay || this.s.outcome !== 'encours') return;
    this.tip.hide();
    this.pending = null;
    this.busy = true;
    const ev = endRound(this.s);
    this.last = this.current.length ? this.current : this.last;
    this.current = [];
    this.refresh();
    await this.wait(200);
    await this.animate(ev);
    if (!this.scene.isActive()) return;
    this.busy = false;
    if (this.s.outcome !== 'encours') { this.showResult(); return; }
    this.heroId = '';
    this.selectNext();
    this.log.setText('À toi de jouer');
    this.refresh();
  }

  private async animate(events: CombatEvent[]) {
    let prev = '';
    for (const e of events) {
      if (!this.scene.isActive()) return;
      // Les effets de groupe s'affichent ensemble, le reste s'enchaîne.
      const pause = e.type === 'action' ? 0 : e.type === prev && e.type === 'texte' ? 40 : e.type === 'mort' ? 120 : 330;
      switch (e.type) {
        case 'action': {
          if (prev) await this.wait(180);
          const u = findUnit(this.s, e.sourceId)!;
          this.log.setText(`${u.name} : ${e.label}`);
          const v = this.views.get(e.sourceId)!;
          this.tweens.add({ targets: v.sprite, y: v.y + (u.side === 'hero' ? -26 : 26), duration: 110, yoyo: true, onComplete: () => v.sprite.setY(v.y) });
          await this.wait(230);
          break;
        }
        case 'degats': {
          this.shownHp.set(e.targetId, e.hp);
          this.drawHp(e.targetId);
          const v = this.views.get(e.targetId)!;
          this.float(v, `-${e.amount}${e.note ? `\n${e.note}` : ''}`, '#ff8f70');
          v.sprite.setTintMode(Phaser.TintModes.FILL).setTint(0xffffff);
          this.time.delayedCall(80, () => v.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xffffff));
          if (!calm) this.tweens.add({ targets: v.sprite, x: v.x + 9, duration: 40, yoyo: true, repeat: 2, onComplete: () => v.sprite.setX(v.x) });
          break;
        }
        case 'soin':
          this.shownHp.set(e.targetId, e.hp);
          this.drawHp(e.targetId);
          if (e.amount > 0) this.float(this.views.get(e.targetId)!, `+${e.amount}`, '#b9ec8c');
          break;
        case 'texte': this.float(this.views.get(e.targetId)!, e.text, '#f7d777', 32); break;
        case 'releve':
          this.shownHp.set(e.targetId, e.hp);
          this.drawHp(e.targetId);
          this.views.get(e.targetId)!.sprite.setAngle(0).setTint(0xffffff);
          this.float(this.views.get(e.targetId)!, 'Debout !', '#b9ec8c', 32);
          break;
        case 'mort': {
          const v = this.views.get(e.targetId)!;
          if (findUnit(this.s, e.targetId)!.side === 'enemy') this.tweens.add({ targets: v.sprite, alpha: 0, duration: 260 });
          else v.sprite.setAngle(90);
          break;
        }
      }
      if (pause) await this.wait(pause);
      prev = e.type;
    }
    if (events.length) await this.wait(160);
  }

  private float(v: View, value: string, color: string, size = 46) {
    const t = text(this, v.x, v.y - 30, value, size, color, { stroke: '#1a1216', strokeThickness: 9, align: 'center', lineSpacing: -10 }).setOrigin(0.5).setDepth(50);
    // Un texte long près du bord reste dans l'écran.
    t.setX(Phaser.Math.Clamp(v.x, t.width / 2 + 6, W - t.width / 2 - 6));
    this.tweens.add({ targets: t, y: v.y - (calm ? 40 : 100), alpha: { from: 1, to: 0 }, ease: 'Cubic.in', duration: 850, onComplete: () => t.destroy() });
  }

  private showResult() {
    this.refresh();
    const win = this.s.outcome === 'victoire';
    const lines = this.spawn ? this.settleJourney(this.spawn, win) : this.trial ? this.settleTrial(win) : this.settleSeries(win);
    const leave = () => {
      if (this.trial) this.scene.start('carte', { trade: this.trial });
      else if (!this.spawn) this.scene.start('camp', {});
      else if (win) this.scene.start('carte', {});
      else this.scene.start('auberge-menu');
    };
    const { box, top } = modal(this, 500, this.trial ? "Fin de l'essai" : win ? 'Victoire' : 'Défaite');
    box.add(text(this, W / 2, top + 104, lines.join(lines.length > 3 ? '\n' : '\n\n'), 28, T.parchment, { align: 'center', wordWrap: { width: W - 140 }, lineSpacing: -2 }).setOrigin(0.5, 0));
    box.add(new Button(this, 160, top + 394, 400, 80, leave, 32).set({ title: this.trial ? 'Revenir au bourg' : this.spawn && win ? 'Reprendre la route' : "Retour à l'auberge", tone: 'red' }));
    this.overlay = box;
  }

  /** Le héros essaie un métier, avec un partenaire à protéger ou à soutenir. */
  private trialParty(trade: ClassId) {
    const me = structuredClone(travel.journey!.party[0]);
    learnTrade(me, trade);
    const mate = trade === 'louvetier' ? createHero('aubree', 'Aubrée', 'geant', 'sergent', 'f') : createHero('gaucelm', 'Gaucelm', 'nain', 'louvetier', 'm');
    return [me, mate];
  }

  private settleTrial(win: boolean): string[] {
    return [win ? 'Les quintaines sont en miettes.' : 'Les quintaines ont gagné. Ça arrive aux meilleurs.', "Ce n'était qu'un essai : tu peux en tenter un autre avant de choisir."];
  }

  private settleSeries(win: boolean): string[] {
    if (!win) return ["L'équipe se réveille à l'auberge.", "Regarde les coups annoncés, essaie d'autres sorts et redistribue tes points : c'est gratuit."];
    const leveled = store.save.party.filter((h) => levelUp(h)).length > 0;
    store.save.next++;
    persist();
    const down = this.s.heroes.filter((h) => h.hp <= 0).length;
    return [
      `Gagné en ${this.s.round} tour${this.s.round > 1 ? 's' : ''}.`,
      down ? `${down} compagnon${down > 1 ? 's' : ''} à terre, relevé${down > 1 ? 's' : ''} après le combat.` : "Personne n'est tombé.",
      leveled ? `Niveau ${store.save.party[0].level} ! Un point de sort pour chacun.` : 'Niveau maximum atteint.',
    ];
  }

  private settleJourney(spawn: Spawn, win: boolean): string[] {
    const j = travel.journey!;
    if (!win) {
      const { lost, levels } = loseFight(j, this.s);
      persistJourney();
      return [
        `Des paysans ${j.party.length > 1 ? "ont ramené l'équipe" : "t'ont ramené"} au bourg.${lost ? ` ${lost} denier${lost > 1 ? 's' : ''} en moins.` : ''}`,
        levels ? `Niveau ${j.party[0].level} ! Pense à dépenser tes points de sort.` : 'Objets et expérience sont conservés.',
      ];
    }
    const r = winFight(j, spawn, this.s, Math.random);
    const before = pendingLevels(j);
    if (this.storyId) {
      const bonus = xpGain(j, storyXp(this.storyId));
      j.xp += bonus;
      r.xp += bonus;
      r.levels += pendingLevels(j) - before;
      fightWon(this.storyId, j.story!);
    }
    persistJourney();
    const tired = j.fatigue >= 100 ? " : l'équipe est à bout" : j.fatigue >= 50 ? ' : pense à te reposer' : '';
    const loot = itemLine(r.items);
    const lines = [`+${r.xp} expérience${r.coins ? `, +${r.coins} denier${r.coins > 1 ? 's' : ''}` : ''}`];
    lines.push(`Fatigue ${j.fatigue} sur 100${tired}`);
    if (loot) lines.push(loot);
    for (const g of r.gear) lines.push(`${baseOf(g).name}, ${RARITY[g.rarity].toLowerCase()} (${gearText(g)})`);
    if (spawn.boss) lines.push(`La rivière se tait enfin, après ${j.nights} nuit${j.nights > 1 ? 's' : ''}. C'est la fin de ce prototype. Bravo !`);
    else if (r.levels) lines.push("Niveau gagné ! Dors à l'auberge pour le valider.");
    return lines;
  }
}
