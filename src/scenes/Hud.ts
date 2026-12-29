import Phaser from 'phaser';
import { iconKey } from '../icons';
import {
  camp, campBlocker, eat, fatiguePenalty, bagSlotsUsed, levelFor, maxHpOf, mealBlocker, mealCost, pendingLevels, RULES, xpFor,
} from '../engine/journey';
import { MAX_LEVEL } from '../engine/data';
import { ITEMS, type ItemId } from '../engine/map';
import { heroMaxHp } from '../engine/progression';
import { markTravelHelpSeen, persistJourney, travel, travelHelpSeen } from '../store';
import { Button, C, frame, H, helpModal, hpBar, modal, RES, T, text, TRAVEL_HELP, W } from '../ui';

/** Interface posée sur la carte : état de l'équipe, sac, repos. */
export class Hud extends Phaser.Scene {
  private layer!: Phaser.GameObjects.Container;
  private banner: Phaser.GameObjects.Container | null = null;
  private open: Phaser.GameObjects.Container | null = null;

  constructor() { super('hud'); }

  /** Une fenêtre est ouverte : la carte se met en pause. */
  get blocked() { return !!this.open; }

  create() {
    this.cameras.main.setZoom(RES).centerOn(W / 2, H / 2);
    this.open = null; this.banner = null;
    this.layer = this.add.container();
    this.draw();
    if (!travelHelpSeen()) this.openHelp();
  }

  draw() {
    const j = travel.journey!;
    const L = this.layer;
    L.removeAll(true);
    const g = this.add.graphics();
    L.add(g);
    const put = <O extends Phaser.GameObjects.GameObject>(o: O) => { L.add(o); return o; };

    // Fonds cliquables : toucher l'interface ne déplace pas l'équipe.
    put(this.add.rectangle(0, 0, W, 84, 0x0b171b, 0.88).setOrigin(0).setInteractive());
    put(this.add.rectangle(0, 1112, W, 168, 0x0b171b, 0.94).setOrigin(0).setInteractive());
    L.sendToBack(g);
    L.bringToTop(g);

    const penalty = fatiguePenalty(j.fatigue);
    put(text(this, 18, 10, `Fatigue ${j.fatigue}`, 25, penalty ? T.redLight : T.parchment));
    g.fillStyle(0x1a1216).fillRect(16, 46, 236, 24).fillStyle(0x35565c).fillRect(20, 50, 228, 16);
    g.fillStyle(j.fatigue >= 75 ? C.red : j.fatigue >= 50 ? 0xc98a2b : C.lapis).fillRect(20, 50, Math.round(2.28 * j.fatigue), 16);
    g.fillStyle(C.parchment).fillRect(20 + 114, 48, 2, 20).fillRect(20 + 171, 48, 2, 20);
    put(this.add.image(284, 42, iconKey('denier')).setDisplaySize(40, 40));
    put(text(this, 310, 26, String(j.coins), 28));
    put(this.add.image(386, 42, iconKey('ration')).setDisplaySize(44, 44));
    put(text(this, 414, 26, String(j.rations), 28));
    put(new Button(this, 486, 10, 64, 64, () => this.openHelp(), 34)).set({ title: '?', tone: 'dark' });
    put(new Button(this, 560, 10, 148, 64, () => this.quit(), 27)).set({ title: 'Titre', tone: 'dark' });

    j.party.forEach((h, i) => {
      const x = 12 + i * 106;
      frame(g, x, 1126, 100, 142, C.panel, C.line);
      put(this.add.image(x + 50, 1186, h.id).setScale(3.4));
      put(hpBar(this, g, x + 9, 1238, 82, j.hp[h.id], maxHpOf(j, h), heroMaxHp(h)));
    });
    put(new Button(this, 442, 1126, 128, 142, () => this.openBag(), 27, 'dessus')).set({ title: 'Sac', icon: iconKey('peau') });
    put(new Button(this, 580, 1126, 128, 142, () => this.openRest(), 27, 'dessus')).set({ title: 'Repos', icon: iconKey('ration') });
    if (pendingLevels(j)) {
      const t = put(text(this, W / 2, 1090, `Niveau ${levelFor(j.xp)} à valider à l'auberge`, 25, T.gold, { stroke: '#1a1216', strokeThickness: 8 }));
      t.setOrigin(0.5);
    }
  }

  announce(title: string, sub: string) {
    this.banner?.destroy();
    const box = this.add.container(0, 0);
    box.add([
      text(this, W / 2, 138, title, 44, T.parchment, { stroke: '#1a1216', strokeThickness: 10 }).setOrigin(0.5),
      text(this, W / 2, 182, sub, 27, T.gold, { stroke: '#1a1216', strokeThickness: 8 }).setOrigin(0.5),
    ]);
    this.banner = box;
    this.tweens.add({ targets: box, alpha: 0, delay: 2200, duration: 500, onComplete: () => { box.destroy(); if (this.banner === box) this.banner = null; } });
  }

  private quit() {
    if (this.open) return;
    persistJourney();
    this.scene.stop('carte');
    this.scene.start('titre');
  }

  private openHelp() {
    if (this.open) return;
    this.open = helpModal(this, () => { this.open = null; markTravelHelpSeen(); }, TRAVEL_HELP);
  }

  private close = () => { this.open?.destroy(); this.open = null; this.draw(); };

  private openBag() {
    if (this.open) return;
    const j = travel.journey!;
    const items = Object.entries(j.bag) as [ItemId, number][];
    const { box, top } = modal(this, 330 + Math.max(1, items.length) * 74, 'Sac');
    const lvl = levelFor(j.xp);
    const xp = lvl >= MAX_LEVEL ? 'Niveau maximum atteint' : `Expérience ${j.xp} / ${xpFor(lvl + 1)} pour le niveau ${lvl + 1}`;
    box.add(text(this, W / 2, top + 92, `${xp}\n${bagSlotsUsed(j.bag)} emplacement${bagSlotsUsed(j.bag) > 1 ? 's' : ''} sur ${RULES.bagSlots}`, 25, T.dim, { align: 'center' }).setOrigin(0.5, 0));
    items.forEach(([id, n], i) => {
      const y = top + 180 + i * 74;
      box.add(this.add.image(92, y + 30, iconKey(id)).setDisplaySize(54, 54));
      box.add(text(this, 136, y, `${ITEMS[id].name}  x${n}`, 28));
      box.add(text(this, 136, y + 31, ITEMS[id].text, 23, T.dim));
    });
    if (!items.length) box.add(text(this, W / 2, top + 200, 'Rien pour le moment.', 27).setOrigin(0.5, 0));
    box.add(new Button(this, 230, top + 230 + Math.max(1, items.length) * 74, 260, 78, this.close, 28).set({ title: 'Fermer', tone: 'red' }));
    this.open = box;
  }

  private openRest() {
    if (this.open) return;
    const j = travel.journey!;
    const { box, top } = modal(this, 620, 'Se reposer');
    const cost = mealCost(j);
    const noMeal = mealBlocker(j), noCamp = campBlocker(j);
    box.add(text(this, W / 2, top + 92, `${j.rations} rations. Un repas en coûte ${cost} : une par personne,\ndeux pour Aubrée.`, 25, T.dim, { align: 'center' }).setOrigin(0.5, 0));
    const done = (ok: boolean, title: string, sub: string) => { if (!ok) return; persistJourney(); this.close(); this.announce(title, sub); };
    const pct = (n: number) => `${Math.round(n * 100)} % des PV`;
    box.add(new Button(this, 60, top + 176, W - 120, 142, () => done(eat(j), 'Repas pris', `Fatigue ${j.fatigue}`), 32).set({
      title: `Manger (${RULES.mealsPerTrip - j.trip.meals} sur ${RULES.mealsPerTrip})`, icon: iconKey('ration'), enabled: !noMeal,
      sub: noMeal ?? `Rend ${pct(RULES.mealHeal)} et ${RULES.mealFatigue} de fatigue`,
    }));
    box.add(new Button(this, 60, top + 334, W - 120, 142, () => done(camp(j), 'Bivouac', `L'équipe repart. Fatigue ${j.fatigue}`), 32).set({
      title: 'Bivouaquer', icon: iconKey('rage'), enabled: !noCamp,
      sub: noCamp ?? `Rend ${pct(RULES.campHeal)} et ${RULES.campFatigue} de fatigue, sans descendre sous ${RULES.campFloor}. Une fois par sortie.`,
    }));
    box.add(new Button(this, 230, top + 508, 260, 80, this.close, 28).set({ title: 'Fermer', tone: 'red' }));
    this.open = box;
  }
}
