import Phaser from 'phaser';
import {
  act, canUse, createCombat, effectiveTarget, endRound, findUnit, needsTarget, previewDamage, repeatAction, validTargets,
} from '../engine/combat';
import { CLASSES, ENCOUNTERS, findSpell, MONSTERS } from '../engine/data';
import { equip, levelUp } from '../engine/progression';
import type { CombatEvent, CombatState, EnemyUnit, HeroUnit, PlayerAction, Status, StatusKind } from '../engine/types';
import { persist, store } from '../store';
import { Button, C, calm, frame, helpModal, modal, setupCamera, T, text, W } from '../ui';

const STATUS: Record<StatusKind, [label: string, good: boolean]> = {
  poison: ['Poison', false], saignement: ['Saigne', false], regen: ['Tisane', true], marque: ['Marqué', false],
  ecorce: ['Écorce', true], chant: ['Chant', true], moquerie: ['Vexé', false], aveugle: ['Aveuglé', false], sommeil: ['Dort', false],
  mur: ['Mur', true], ligne: ['Ligne', true], provocation: ['Provoque', true], riposte: ['Riposte', true], piege: ['Piège', true],
  elan: ['Paré', true], rage: ['Enragé', true], garde: ['En garde', true],
};

interface View {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
  hpText: Phaser.GameObjects.Text;
  status: Phaser.GameObjects.Text;
  barW: number;
  barY: number;
}

export class Combat extends Phaser.Scene {
  private s!: CombatState;
  private views = new Map<string, View>();
  private shownHp = new Map<string, number>();
  private bubbles = new Map<string, { g: Phaser.GameObjects.Graphics; name: Phaser.GameObjects.Text; info: Phaser.GameObjects.Text; w: number }>();
  private marks!: Phaser.GameObjects.Graphics;
  private cards!: Phaser.GameObjects.Graphics;
  private log!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private header!: Phaser.GameObjects.Text;
  private actions: Button[] = [];
  private swaps: Button[] = [];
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

  create() {
    setupCamera(this);
    this.views.clear(); this.shownHp.clear(); this.bubbles.clear();
    this.actions = []; this.swaps = []; this.last = []; this.current = [];
    this.pending = null; this.busy = false; this.overlay = null;
    this.s = createCombat(store.save.party, store.save.next, Date.now());

    this.add.image(W / 2, 0, 'riviere').setOrigin(0.5, 0).setScale(6.5);
    this.add.rectangle(0, 0, W, 72, 0x0b171b, 0.82).setOrigin(0);
    this.header = text(this, 20, 18, '', 28);
    new Button(this, W - 222, 6, 60, 60, () => this.openHelp(), 32).set({ title: '?', tone: 'dark' });
    new Button(this, W - 154, 6, 140, 60, () => { if (!this.busy && !this.overlay) this.scene.start('camp'); }, 27).set({ title: 'Fuir', tone: 'dark' });

    this.marks = this.add.graphics().setDepth(5);
    const n = this.s.enemies.length;
    const col = W / n;
    this.s.enemies.forEach((e, i) => this.enemyView(e, col * (i + 0.5), Math.min(col - 14, 300)));

    this.add.rectangle(0, 604, W, 676, C.night).setOrigin(0);
    this.log = text(this, W / 2, 628, '', 25, T.gold, { align: 'center' }).setOrigin(0.5);
    this.cards = this.add.graphics();
    this.s.heroes.forEach((h, i) => this.heroView(h, 14 + i * 174));

    this.prompt = text(this, W / 2, 925, '', 26, T.parchment, { align: 'center' }).setOrigin(0.5);
    for (let i = 0; i < 3; i++) this.actions.push(new Button(this, 14 + i * 233, 948, 226, 156, () => this.choose(i), 27));
    for (let i = 0; i < 2; i++) this.swaps.push(new Button(this, 247 + i * 233, 1110, 226, 66, () => this.openSwap(i as 0 | 1), 24));
    this.repeatBtn = new Button(this, 14, 1190, 340, 78, () => void this.repeat(), 29);
    this.endBtn = new Button(this, 366, 1190, 340, 78, () => void this.finishRound(), 29);

    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => this.onKey(ev.key));
    this.log.setText(ENCOUNTERS[store.save.next].title);
    this.selectNext();
    this.refresh();
  }

  // ---------- Construction ----------

  private enemyView(e: EnemyUnit, x: number, w: number) {
    this.add.ellipse(x, 470, 150, 26, 0x1a2216, 0.6);
    const sprite = this.add.image(x, 385, e.monster).setScale(7);
    if (!calm) this.tweens.add({ targets: sprite, scaleY: 7.2, y: 382, duration: 900 + x, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const outline = { stroke: '#1a1216', strokeThickness: 6 };
    text(this, x, 488, e.name, 26, T.parchment, outline).setOrigin(0.5, 0);
    const bar = this.add.graphics();
    const hpText = text(this, x, 530, '', 22, T.parchment, outline).setOrigin(0.5);
    const status = text(this, x, 554, '', 22, T.gold, { ...outline, align: 'center', wordWrap: { width: w } }).setOrigin(0.5, 0);
    this.views.set(e.id, { x, y: 385, sprite, bar, hpText, status, barW: Math.min(w - 30, 180), barY: 520 });
    this.shownHp.set(e.id, e.hp);
    const g = this.add.graphics();
    this.bubbles.set(e.id, {
      g, w,
      name: text(this, x, 92, '', 26, T.ink, { align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0),
      info: text(this, x, 126, '', 25, T.red, { align: 'center', wordWrap: { width: w - 16 }, lineSpacing: -3 }).setOrigin(0.5, 0),
    });
    this.add.zone(x, 340, w, 540).setInteractive({ useHandCursor: true }).on('pointerup', () => this.tapUnit(e.id));
  }

  private heroView(h: HeroUnit, x: number) {
    const cx = x + 84;
    const sprite = this.add.image(cx, 716, h.id).setScale(5);
    text(this, cx, 784, h.name, 25).setOrigin(0.5, 0);
    const bar = this.add.graphics();
    const hpText = text(this, cx, 827, '', 22, T.parchment, { stroke: '#1a1216', strokeThickness: 5 }).setOrigin(0.5);
    const status = text(this, cx, 848, '', 21, T.green, { align: 'center', wordWrap: { width: 164 }, lineSpacing: -5 }).setOrigin(0.5, 0);
    this.views.set(h.id, { x: cx, y: 716, sprite, bar, hpText, status, barW: 144, barY: 817 });
    this.shownHp.set(h.id, h.hp);
    this.add.zone(x, 648, 168, 252).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => this.tapUnit(h.id));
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

  private statusLine(list: Status[]): string {
    return list.map((x) => `${STATUS[x.kind][0]}${x.turns > 1 && x.turns < 50 ? ` ${x.turns}` : ''}`).join(', ');
  }

  private refresh() {
    const s = this.s;
    const targets = this.targets();
    this.header.setText(`Combat ${store.save.next + 1}/${ENCOUNTERS.length}   Tour ${s.round}`);

    this.marks.clear();
    for (const e of s.enemies) {
      const v = this.views.get(e.id)!;
      const b = this.bubbles.get(e.id)!;
      const dead = this.shownHp.get(e.id) === 0;
      this.drawHp(e.id);
      v.status.setText(this.statusLine(e.statuses));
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
      frame(this.cards, v.x - 84, 648, 168, 252, h.acted || dead ? C.night : C.panel, isTarget ? C.gold : on ? C.parchment : C.line, isTarget || on ? 6 : 4);
      v.sprite.setAlpha(h.acted && !dead ? 0.55 : 1).setAngle(dead ? 90 : 0).setTint(dead ? 0x66707a : 0xffffff);
      this.drawHp(h.id);
      const shield = h.protectedBy ? 'Protégé' : '';
      v.status.setText([shield, this.statusLine(h.statuses)].filter(Boolean).join(', '));
      v.status.setColor(h.statuses.some((x) => !STATUS[x.kind][1]) ? T.redLight : T.green);
    }

    const h = this.hero;
    const free = !this.busy && !!h && !h.acted && h.hp > 0;
    this.prompt.setText(this.busy || !h ? '' : this.pending
      ? `${this.pending === 'attaque' ? CLASSES[h.hero.classId].attack : findSpell(this.pending).name} : choisis une cible`
      : `${h.name}, ${CLASSES[h.hero.classId].name.toLowerCase()} : choisis une action`);
    this.prompt.setColor(this.pending ? T.gold : T.parchment);
    if (h) {
      const ids = ['attaque', ...h.hero.slots];
      ids.forEach((id, i) => {
        const wait = h.cooldowns[id] ?? 0;
        const sp = id === 'attaque' ? null : findSpell(id);
        const usable = free && canUse(s, h, id);
        this.actions[i].set({
          title: sp ? sp.name : CLASSES[h.hero.classId].attack,
          sub: wait > 0 ? `Prêt dans ${wait} tour${wait > 1 ? 's' : ''}` : sp ? sp.describe(h.hero.ranks[id]) : 'Dégâts x1 sur une cible',
          enabled: usable, selected: this.pending === id,
        });
      });
      const known = Object.keys(h.hero.ranks).length;
      this.swaps.forEach((b) => b.set({ title: 'Changer', enabled: free && known > 2, tone: 'dark' }));
    }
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
    else if (it?.kind === 'rage') info = 'Meute enragée';
    else if (it?.kind === 'garde') info = 'Dégâts -60 %';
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
    const id = ['attaque', ...h.hero.slots][i];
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
    this.overlay = helpModal(this, () => { this.overlay = null; });
  }

  private openSwap(slot: 0 | 1) {
    const h = this.hero;
    if (!h || this.busy || this.overlay) return;
    this.pending = null;
    const known = CLASSES[h.hero.classId].spells.filter((x) => h.hero.ranks[x.id]);
    const { box, top } = modal(this, 220 + known.length * 116, `Changer un sort : ${h.name}`);
    const close = () => { box.destroy(); this.overlay = null; this.refresh(); };
    known.forEach((sp, i) => {
      const wait = h.cooldowns[sp.id] ?? 0;
      const here = h.hero.slots[slot] === sp.id;
      box.add(new Button(this, 56, top + 96 + i * 116, W - 112, 106, () => { equip(h.hero, slot, sp.id); persist(); close(); }, 30).set({
        title: sp.name + (wait ? ` (prêt dans ${wait})` : ''), sub: sp.describe(h.hero.ranks[sp.id]), selected: here,
      }));
    });
    box.add(new Button(this, 230, top + 108 + known.length * 116, 260, 80, close, 28).set({ title: 'Fermer', tone: 'dark' }));
    this.overlay = box;
  }

  // ---------- Déroulé ----------

  private wait(ms: number) { return new Promise<void>((r) => this.time.delayedCall(ms, r)); }

  private async play(a: PlayerAction, thenContinue = true) {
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
    let lines: string[];
    if (win) {
      const leveled = store.save.party.filter((h) => levelUp(h)).length > 0;
      store.save.next++;
      persist();
      const down = this.s.heroes.filter((h) => h.hp <= 0).length;
      lines = [
        `Gagné en ${this.s.round} tour${this.s.round > 1 ? 's' : ''}.`,
        down ? `${down} compagnon${down > 1 ? 's' : ''} à terre, relevé${down > 1 ? 's' : ''} après le combat.` : "Personne n'est tombé.",
        leveled ? `Niveau ${store.save.party[0].level} ! Un point de sort pour chacun.` : 'Niveau maximum atteint.',
      ];
    } else {
      lines = ["L'équipe se réveille à l'auberge.", 'Regarde les coups annoncés, essaie d\'autres sorts et redistribue tes points : c\'est gratuit.'];
    }
    const { box, top } = modal(this, 460, win ? 'Victoire' : 'Défaite');
    box.add(text(this, W / 2, top + 108, lines.join('\n\n'), 28, T.parchment, { align: 'center', wordWrap: { width: W - 140 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 160, top + 350, 400, 84, () => this.scene.start('camp'), 32).set({ title: "Retour à l'auberge", tone: 'red' }));
    this.overlay = box;
  }
}
