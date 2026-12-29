import Phaser from 'phaser';
import { heroKey } from '../heroart';
import { iconKey } from '../icons';
import {
  buyRations, DISHES, DRINKS, maxHpOf, moveItem, pendingLevels, RULES, sleepAtInn, sleepInStable, storeAll, type Dish, type Drink,
} from '../engine/journey';
import { ITEMS, START, type ItemId } from '../engine/map';
import { heroMaxHp } from '../engine/progression';
import { persistJourney, travel } from '../store';
import { Button, C, frame, hpBar, modal, setupCamera, T, text, W } from '../ui';

/** L'auberge du bourg : dormir, valider ses niveaux, coffre, provisions. */
export class InnMenu extends Phaser.Scene {
  private layer!: Phaser.GameObjects.Container;
  private open: Phaser.GameObjects.Container | null = null;
  private dish: Dish = 'potage';
  private drink: Drink = 'hypocras';

  constructor() { super('auberge-menu'); }

  create() {
    setupCamera(this);
    this.open = null;
    const j = travel.journey!;
    j.pos = { ...START };
    persistJourney();
    this.add.image(W / 2, 0, 'auberge').setOrigin(0.5, 0).setScale(6.4);
    this.layer = this.add.container();
    this.draw();
  }

  private draw() {
    const j = travel.journey!;
    const L = this.layer;
    L.removeAll(true);
    const g = this.add.graphics();
    L.add(g);
    const put = <O extends Phaser.GameObjects.GameObject>(o: O) => { L.add(o); return o; };
    const outline = { stroke: '#1a1216', strokeThickness: 8 };
    put(text(this, 28, 20, "L'auberge du bourg", 46, T.parchment, outline));
    put(this.add.image(50, 104, iconKey('denier')).setDisplaySize(44, 44));
    put(text(this, 80, 88, `${j.coins} deniers`, 28, T.parchment, outline));
    put(this.add.image(290, 104, iconKey('ration')).setDisplaySize(48, 48));
    put(text(this, 322, 88, `${j.rations} rations`, 28, T.parchment, outline));

    frame(g, 20, 336, W - 40, 236, C.panel, C.ink);
    j.party.forEach((h, i) => {
      const x = 104 + i * 170;
      put(this.add.image(x, 408, heroKey(this, h)).setScale(4.4));
      put(text(this, x, 468, h.name, 25).setOrigin(0.5, 0));
      put(hpBar(this, g, x - 66, 508, 132, j.hp[h.id], maxHpOf(j, h), heroMaxHp(h)));
    });
    const lv = pendingLevels(j);
    const meal = [j.dish && DISHES[j.dish], j.drink && DRINKS[j.drink]].filter((x) => !!x).map((x) => `${x!.name} (${x!.text.toLowerCase()})`).join(', ');
    put(text(this, W / 2, 536, `Niveau ${j.party[0].level}, fatigue ${j.fatigue}${meal ? `. ${meal}` : ''}`, 22, T.dim).setOrigin(0.5, 0));

    const points = j.party.reduce((n, h) => n + h.points, 0);
    const rows: [string, string, () => void, 'red' | 'parchment' | 'dark', string | undefined][] = [
      ['Dormir', lv ? `Valide ${lv} niveau${lv > 1 ? 'x' : ''}, soigne et repose l'équipe` : "Soigne et repose l'équipe. Monstres et plantes reviennent.", () => this.openSleep(), lv || j.fatigue >= 50 ? 'red' : 'parchment', iconKey('berceuse')],
      ['Sorts et équipe', points ? `${points} point${points > 1 ? 's' : ''} de sort à dépenser` : 'Voir et redistribuer les points de sort', () => this.scene.start('camp', { journey: true }), points ? 'red' : 'parchment', iconKey('epieu')],
      ['Coffre', 'Le même dans toutes les auberges', () => this.openChest(), 'parchment', iconKey('peau')],
      ['Acheter 5 rations', `${5 * RULES.rationPrice} deniers`, () => { if (buyRations(j, 5)) { persistJourney(); this.draw(); } }, 'parchment', iconKey('ration')],
    ];
    rows.forEach(([title, sub, go, tone, icon], i) => {
      put(new Button(this, 20, 592 + i * 128, W - 40, 116, () => { if (!this.open) go(); }, 32))
        .set({ title, sub, tone, icon, enabled: i !== 3 || j.coins >= 5 * RULES.rationPrice });
    });
    put(new Button(this, 20, 1122, W - 40, 130, () => { if (!this.open) this.scene.start('carte', {}); }, 40)).set({ title: 'Sortir', sub: 'Reprendre la route', tone: 'dark' });
  }

  private close = () => { this.open?.destroy(); this.open = null; this.draw(); };

  private openSleep() {
    this.open?.destroy();
    const j = travel.journey!;
    const { box, top } = modal(this, 800, 'Passer la nuit');
    this.open = box;
    const choices = <K extends string>(label: string, y: number, all: Record<K, { name: string; text: string }>, current: K, pick: (k: K) => void) => {
      box.add(text(this, 62, top + y, label, 28, T.gold));
      (Object.keys(all) as K[]).forEach((k, i) => {
        box.add(new Button(this, 60 + i * 306, top + y + 42, 294, 104, () => { pick(k); this.openSleep(); }, 30)
          .set({ title: all[k].name, sub: all[k].text, selected: k === current, tone: k === current ? 'parchment' : 'dark' }));
      });
    };
    choices('Le plat', 100, DISHES, this.dish, (k) => { this.dish = k; });
    choices('La boisson', 264, DRINKS, this.drink, (k) => { this.drink = k; });
    const rich = j.coins >= RULES.innPrice;
    box.add(new Button(this, 60, top + 440, W - 120, 112, () => {
      const n = sleepAtInn(j, this.dish, this.drink);
      if (n !== null) this.morning(n);
    }, 34).set({ title: `Une chambre et un repas, ${RULES.innPrice} deniers`, sub: rich ? "Bonus actifs jusqu'à la prochaine nuit" : 'Pas assez de deniers', enabled: rich, tone: 'red' }));
    box.add(new Button(this, 60, top + 564, W - 120, 100, () => this.morning(sleepInStable(j)), 30).set({ title: "Dormir dans l'étable, gratuit", sub: 'Même repos, mais sans repas ni bonus', tone: 'dark' }));
    box.add(new Button(this, 230, top + 684, 260, 80, this.close, 28).set({ title: 'Annuler', tone: 'dark' }));
  }

  private morning(levels: number) {
    persistJourney();
    this.open?.destroy();
    const j = travel.journey!;
    const { box, top } = modal(this, 420, 'Au matin');
    this.open = box;
    const line = levels
      ? `Niveau ${j.party[0].level} ! ${levels > 1 ? `${levels} points` : 'Un point'} de sort pour chacun.`
      : "L'équipe est reposée et soignée.";
    box.add(text(this, W / 2, top + 108, `${line}\n\nLes monstres sont revenus, les plantes ont repoussé.`, 28, T.parchment, { align: 'center', wordWrap: { width: W - 150 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 160, top + 312, 400, 82, () => { if (levels) this.scene.start('camp', { journey: true }); else this.close(); }, 32)
      .set({ title: levels ? 'Choisir les sorts' : 'Continuer', tone: 'red' }));
  }

  private openChest() {
    this.open?.destroy();
    const j = travel.journey!;
    const ids = (Object.keys(ITEMS) as ItemId[]).filter((id) => j.bag[id] || j.chest[id]);
    const n = Math.max(1, ids.length);
    const { box, top } = modal(this, 330 + n * 80, 'Coffre');
    this.open = box;
    const move = (id: ItemId, to: 'sac' | 'coffre') => { moveItem(j, id, to); persistJourney(); this.openChest(); };
    if (ids.length) {
      box.add(text(this, 432, top + 96, 'Sac', 25, T.gold).setOrigin(0.5, 0));
      box.add(text(this, 592, top + 96, 'Coffre', 25, T.gold).setOrigin(0.5, 0));
    } else box.add(text(this, W / 2, top + 130, 'Le sac et le coffre sont vides.', 27).setOrigin(0.5, 0));
    ids.forEach((id, i) => {
      const y = top + 136 + i * 80;
      box.add(this.add.image(82, y + 34, iconKey(id)).setDisplaySize(52, 52));
      box.add(text(this, 118, y + 16, ITEMS[id].name, 27, T.parchment));
      const bag = j.bag[id] ?? 0, chest = j.chest[id] ?? 0;
      box.add(new Button(this, 362, y, 140, 70, () => move(id, 'coffre'), 28).set({ title: bag ? `${bag}  >` : '0', enabled: bag > 0 }));
      box.add(new Button(this, 522, y, 140, 70, () => move(id, 'sac'), 28).set({ title: chest ? `<  ${chest}` : '0', enabled: chest > 0 }));
    });
    const y = top + 226 + n * 80;
    box.add(new Button(this, 60, y, 320, 80, () => { storeAll(j); persistJourney(); this.openChest(); }, 28).set({ title: 'Tout déposer', enabled: Object.keys(j.bag).length > 0 }));
    box.add(new Button(this, 400, y, 260, 80, this.close, 28).set({ title: 'Fermer', tone: 'red' }));
  }
}
