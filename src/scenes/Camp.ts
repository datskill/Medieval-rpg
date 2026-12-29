import Phaser from 'phaser';
import { CLASSES, className, ENCOUNTERS, MAX_RANK, MONSTERS, RACES, spellCooldown } from '../engine/data';
import { affinity, canInvest, heroMaxHp, heroStats, invest, respec } from '../engine/progression';
import type { MonsterId, Stat } from '../engine/types';
import { helpSeen, markHelpSeen, persist, persistJourney, resetSave, store, travel } from '../store';
import { heroKey } from '../heroart';
import { iconKey } from '../icons';
import { Button, C, frame, helpModal, setupCamera, T, text, W } from '../ui';

const STAT: Record<Stat, string> = { force: 'Force', adresse: 'Adresse', esprit: 'Esprit' };

/** Points de sort et redistribution, pour la série de combats comme pour l'exploration. */
export class Camp extends Phaser.Scene {
  private selected = 0;
  private layer!: Phaser.GameObjects.Container;

  private inJourney = false;

  constructor() { super('camp'); }

  private get party() { return this.inJourney ? travel.journey!.party : store.save.party; }
  private save() { if (this.inJourney) persistJourney(); else persist(); }

  create(data: { journey?: boolean }) {
    this.inJourney = !!data.journey;
    setupCamera(this);
    this.add.image(W / 2, 0, 'auberge').setOrigin(0.5, 0).setScale(6).setAlpha(0.55);
    this.layer = this.add.container();
    const withPoints = this.party.findIndex((h) => h.points > 0);
    if (withPoints >= 0) this.selected = withPoints;
    this.draw();
    if (!this.inJourney && !helpSeen()) helpModal(this, markHelpSeen);
  }

  private draw() {
    const { party } = this;
    const { next } = store.save;
    const L = this.layer;
    L.removeAll(true);
    const put = <T extends Phaser.GameObjects.GameObject>(o: T) => { L.add(o); return o; };
    const done = next >= ENCOUNTERS.length;

    put(text(this, 28, 20, this.inJourney ? 'Sorts et équipe' : "L'auberge", 46, T.parchment, { stroke: '#1a1216', strokeThickness: 8 }));
    put(new Button(this, W - 92, 20, 64, 64, () => helpModal(this), 36)).set({ title: '?', tone: 'dark' });
    if (!this.inJourney) put(new Button(this, W - 236, 20, 132, 64, () => this.scene.start('titre'), 27)).set({ title: 'Titre', tone: 'dark' });
    const enc = ENCOUNTERS[next];
    const line = this.inJourney ? 'Redistribue tes points quand tu veux' : done ? 'Les dix combats sont gagnés. Bravo !' : `Combat ${next + 1} sur ${ENCOUNTERS.length} : ${enc.title}`;
    put(text(this, 28, 78, line, 28, T.gold, { stroke: '#1a1216', strokeThickness: 6 }));
    const hints = this.inJourney || done ? '' : [...new Set<MonsterId>(enc.monsters)].map((m) => {
      const n = enc.monsters.filter((x) => x === m).length;
      return `${n > 1 ? `${n} x ` : ''}${MONSTERS[m].name} : ${MONSTERS[m].hint.toLowerCase()}`;
    }).join('\n');
    put(text(this, 28, 114, hints, 23, T.parchment, { stroke: '#1a1216', strokeThickness: 6, wordWrap: { width: W - 56 } }));

    const g = put(this.add.graphics());
    party.forEach((h, i) => {
      const x = 20 + i * 172;
      const on = i === this.selected;
      frame(g, x, 186, 164, 172, on ? C.line : C.panel, on ? C.gold : C.ink, on ? 6 : 4);
      put(this.add.image(x + 82, 256, heroKey(this, h)).setScale(4.5));
      put(text(this, x + 82, 318, h.name, 25).setOrigin(0.5, 0));
      if (h.points > 0) {
        const b = put(this.add.graphics());
        frame(b, x + 116, 180, 52, 46, C.red, C.ink);
        put(text(this, x + 142, 203, `+${h.points}`, 26, '#fff4d6').setOrigin(0.5));
      }
      put(this.add.zone(x, 186, 164, 172).setOrigin(0).setInteractive({ useHandCursor: true }))
        .on('pointerup', () => { this.selected = i; this.draw(); });
    });

    const h = party[this.selected];
    const cls = CLASSES[h.classId];
    const race = RACES[h.race];
    const st = heroStats(h);
    const af = affinity(h.race, h.classId);
    frame(g, 20, 368, W - 40, 166, C.panel, C.ink);
    put(text(this, 38, 378, `${className(h)}, ${cls.role.toLowerCase()}, niveau ${h.level}`, 29, T.gold));
    put(text(this, 38, 414, cls.description, 23, T.parchment, { wordWrap: { width: W - 76 } }));
    put(text(this, 38, 468, `${race.name} : affinité ${af.label.toLowerCase()} (${af.bonus >= 0 ? '+' : ''}${Math.round(af.bonus * 100)} % ${STAT[af.stat]})`, 23, T.green));
    put(text(this, 38, 497, `Force ${st.force}   Adresse ${st.adresse}   Esprit ${st.esprit}   PV ${heroMaxHp(h)}`.replace(/\./g, ','), 23, T.dim));

    cls.spells.forEach((sp, i) => {
      const y = 546 + i * 98;
      const rank = h.ranks[sp.id] ?? 0;
      const can = canInvest(h, sp.id);
      const shown = can ? rank + 1 : Math.max(1, rank);
      frame(g, 20, y, W - 40, 92, rank ? C.panel : C.night, C.ink);
      const ic = put(this.add.image(66, y + 46, iconKey(sp.id)).setDisplaySize(72, 72));
      if (!rank) ic.setAlpha(0.45);
      put(text(this, 114, y + 6, sp.name, 27, rank ? T.parchment : T.dim));
      for (let r = 0; r < MAX_RANK; r++) {
        g.fillStyle(r < rank ? C.gold : C.line).fillRect(334 + r * 22, y + 16, 16, 16);
      }
      put(text(this, 408, y + 9, `recharge ${spellCooldown(sp, shown)}`, 22, T.dim));
      const prefix = can && rank > 0 ? `Rang ${shown} : ` : '';
      put(text(this, 114, y + 36, prefix + sp.describe(shown), 21, can && rank > 0 ? T.gold : T.dim, { wordWrap: { width: 412 }, lineSpacing: -5 }));
      const title = rank >= MAX_RANK ? 'Rang max' : rank ? 'Améliorer' : 'Apprendre';
      put(new Button(this, 532, y + 10, 158, 72, () => { if (invest(h, sp.id)) { this.save(); this.draw(); } }, 25))
        .set({ title, enabled: can });
    });

    const spent = h.points < h.level - 1;
    put(new Button(this, 20, 1146, 250, 112, () => { respec(h); this.save(); this.draw(); }, 27))
      .set({ title: 'Redistribuer', sub: 'gratuit', enabled: spent, tone: 'dark' });
    const left = party.reduce((a, x) => a + x.points, 0);
    put(new Button(this, 282, 1146, 418, 112, () => {
      if (this.inJourney) this.scene.start('auberge-menu');
      else if (done) { resetSave(); this.selected = 0; this.draw(); } else this.scene.start('combat', { mode: 'serie' });
    }, 38)).set({
      title: this.inJourney ? "Retour à l'auberge" : done ? 'Recommencer' : 'Au combat',
      sub: !this.inJourney && done ? 'nouvelle série, niveau 1' : left ? `${left} point${left > 1 ? 's' : ''} de sort à dépenser` : '',
      tone: 'red',
    });
  }
}
