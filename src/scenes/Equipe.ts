import Phaser from 'phaser';
import { CLASSES, className, MAX_LEVEL } from '../engine/data';
import { baseOf, canWear, gearText, gearTotals, RARITY, REMEDIES, REMEDY_IDS, SLOTS } from '../engine/gear';
import { bagSlotsUsed, levelFor, moveItem, RULES, storeAll, xpFor } from '../engine/journey';
import { ITEMS, type ItemId } from '../engine/map';
import { heroMaxHp, heroStats } from '../engine/progression';
import { compare, moveGear, takeOff, wear } from '../engine/town';
import type { Gear, GearSlot } from '../engine/types';
import { drawRow, drawRows, heroTabs, tabs, type Row } from '../panels';
import { persistJourney, travel } from '../store';
import { Button, C, frame, setupCamera, T, text, W } from '../ui';
import type { Carte } from './Carte';

type Tab = 'equipement' | 'sac' | 'coffre';

/** Équipement des personnages, sac, et coffre quand on est à l'auberge. */
export class Equipe extends Phaser.Scene {
  private from: 'carte' | 'auberge' = 'carte';
  private tab: Tab = 'equipement';
  private who = 0;
  private slot: GearSlot = 'arme';
  private page = 0;
  private layer!: Phaser.GameObjects.Container;

  constructor() { super('equipe'); }

  create(data: { from: 'carte' | 'auberge'; tab?: Tab }) {
    setupCamera(this);
    this.from = data.from;
    this.tab = data.tab ?? 'equipement';
    this.page = 0;
    this.who = Math.min(this.who, travel.journey!.party.length - 1);
    this.layer = this.add.container();
    this.draw();
  }

  private close() {
    persistJourney();
    if (this.from === 'auberge') { this.scene.start('auberge-menu'); return; }
    (this.scene.get('carte') as Carte).back();
    this.scene.stop();
  }

  private refresh = () => { persistJourney(); this.draw(); };

  private draw() {
    const L = this.layer;
    L.removeAll(true);
    const put = <O extends Phaser.GameObjects.GameObject>(o: O) => { L.add(o); return o; };
    put(text(this, 28, 18, 'Équipe', 44, T.gold));
    put(new Button(this, W - 180, 14, 160, 68, () => this.close(), 28)).set({ title: 'Fermer', tone: 'red' });
    const list: { id: Tab; name: string }[] = [{ id: 'equipement', name: 'Équipement' }, { id: 'sac', name: 'Sac' }];
    if (this.from === 'auberge') list.push({ id: 'coffre', name: 'Coffre' });
    tabs(this, put, list, this.tab, 94, (t) => { this.tab = t; this.page = 0; this.draw(); });
    if (this.tab === 'equipement') this.drawGear(put); else this.drawStore(put, this.tab);
  }

  private drawGear(put: <O extends Phaser.GameObjects.GameObject>(o: O) => O) {
    const j = travel.journey!;
    heroTabs(this, put, j.party, this.who, 172, (i) => { this.who = i; this.page = 0; this.draw(); });
    const h = j.party[this.who];
    const g = put(this.add.graphics());
    const st = heroStats(h), t = gearTotals(h);
    frame(g, 20, 314, W - 40, 84, C.night, C.ink);
    put(text(this, 36, 320, `${className(h)}, niveau ${h.level}   Force ${st.force}   Adresse ${st.adresse}   Esprit ${st.esprit}`.replace(/(\d)\.(\d)/g, '$1,$2'), 23, T.parchment));
    const pct = (n: number) => `${Math.round(n * 100)} %`;
    const extra = [`PV ${heroMaxHp(h)}`, t.degats && `Dégâts +${pct(t.degats)}`, t.soins && `Soins +${pct(t.soins)}`, t.garde && `Protection +${pct(t.garde)}`].filter(Boolean).join('   ');
    put(text(this, 36, 354, extra, 23, T.green));

    SLOTS.forEach((s, i) => {
      const worn = h.gear?.[s.id];
      const row: Row = worn
        ? { icon: baseOf(worn).icon, rarity: worn.rarity, title: baseOf(worn).name, sub: gearText(worn), buttons: [{ title: 'Retirer', tone: 'dark', go: () => { takeOff(j, h, s.id); this.refresh(); } }] }
        : { icon: { arme: `attaque-${h.classId}`, tenue: 'gilet', accessoire: 'bague' }[s.id], title: s.name, sub: h.classId === 'paysan' ? 'Apprends d\'abord un métier' : 'Rien pour le moment' };
      drawRow(this, put, g, { ...row, selected: this.slot === s.id, tap: () => { this.slot = s.id; this.page = 0; this.draw(); } }, 408 + i * 112);
    });

    const rows = j.gear.filter((x) => baseOf(x).slot === this.slot && canWear(h, baseOf(x)))
      .map((x) => ({ x, d: compare(h, x) })).sort((a, b) => b.d.score - a.d.score)
      .map(({ x, d }): Row => ({
        icon: baseOf(x).icon, rarity: x.rarity, title: baseOf(x).name, sub: gearText(x), note: d.text, noteColor: d.score > 0 ? T.green : d.score < 0 ? T.redLight : T.dim,
        buttons: [{ title: 'Équiper', go: () => { wear(j, h, x.uid); this.refresh(); } }],
      }));
    put(text(this, 28, 750, `Dans le sac : ${SLOTS.find((s) => s.id === this.slot)!.name.toLowerCase()}`, 26, T.gold));
    drawRows(this, put, rows, 786, 3, this.page, (n) => { this.page = n; this.draw(); }, `Rien d'autre à porter pour ${h.name}.`);
  }

  private drawStore(put: <O extends Phaser.GameObjects.GameObject>(o: O) => O, tab: 'sac' | 'coffre') {
    const j = travel.journey!;
    const inn = this.from === 'auberge';
    const bag = tab === 'sac';
    const gear: Gear[] = bag ? j.gear : j.gearChest;
    const items = bag ? j.bag : j.chest;
    const to = bag ? 'coffre' as const : 'sac' as const;
    const move = (go: () => void) => (inn ? [{ title: bag ? 'Déposer' : 'Prendre', go: () => { go(); this.refresh(); } }] : []);
    const lv = levelFor(j.xp);
    const line = bag
      ? `${bagSlotsUsed(j.bag) + j.gear.length} emplacements sur ${RULES.bagSlots}, ${j.rations} rations\n${lv >= MAX_LEVEL ? 'Niveau maximum atteint' : `Expérience ${j.xp} / ${xpFor(lv + 1)} pour le niveau ${lv + 1}`}`
      : "Capacité illimitée, le même contenu dans toutes les auberges.\nLa forge et sœur Agnès s'en servent directement.";
    put(text(this, 28, 172, line, 24, T.dim));
    const rows: Row[] = [
      ...(bag ? REMEDY_IDS.filter((id) => j.remedies[id]).map((id): Row => ({ icon: id, title: `${REMEDIES[id].name} x${j.remedies[id]}`, sub: REMEDIES[id].text })) : []),
      ...gear.map((x): Row => ({ icon: baseOf(x).icon, rarity: x.rarity, title: baseOf(x).name, sub: `${RARITY[x.rarity]}${baseOf(x).trade ? `, ${CLASSES[baseOf(x).trade!].name.toLowerCase()}` : ''}`, note: gearText(x), noteColor: T.parchment, buttons: move(() => moveGear(j, x.uid, to)) })),
      ...(Object.entries(items) as [ItemId, number][]).map(([id, n]): Row => ({ icon: id, title: `${ITEMS[id].name} x${n}`, sub: ITEMS[id].text, buttons: move(() => moveItem(j, id, to)) })),
    ];
    const per = inn && bag ? 7 : 8;
    drawRows(this, put, rows, 244, per, this.page, (n) => { this.page = n; this.draw(); }, bag ? 'Le sac est vide.' : 'Le coffre est vide.');
    if (inn && bag) put(new Button(this, 160, 1182, 400, 78, () => { storeAll(j); this.refresh(); }, 29)).set({ title: 'Déposer les matériaux', enabled: Object.keys(j.bag).length > 0 });
  }
}
