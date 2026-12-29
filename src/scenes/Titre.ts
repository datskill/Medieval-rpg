import Phaser from 'phaser';
import { objective } from '../engine/story';
import { castOf } from '../engine/cast';
import { heroKey } from '../heroart';
import { openSlot, saves, startFree } from '../store';
import { Button, modal, setupCamera, T, text, W } from '../ui';

export class Titre extends Phaser.Scene {
  constructor() { super('titre'); }

  create() {
    setupCamera(this);
    this.add.image(W / 2, 0, 'riviere').setOrigin(0.5, 0).setScale(13.4).setAlpha(0.9);
    this.add.rectangle(0, 660, W, 620, 0x101f24, 0.88).setOrigin(0);
    text(this, W / 2, 150, 'Medieval RPG', 76, T.parchment, { stroke: '#1a1216', strokeThickness: 14 }).setOrigin(0.5);
    text(this, W / 2, 226, 'Chapitre 1 : Le Drac', 34, T.gold, { stroke: '#1a1216', strokeThickness: 8 }).setOrigin(0.5);

    const j = saves.histoire;
    const party = j ? j.party.map((h) => heroKey(this, h)) : ['aubree', 'gaucelm', 'melisende', 'peirol'];
    party.forEach((key, i) => this.add.image(W / 2 + (i - (party.length - 1) / 2) * 152, 566, key).setScale(6));

    if (j) {
      new Button(this, 90, 696, 540, 128, () => { openSlot('histoire'); this.scene.start('carte', {}); }, 42).set({ title: 'Continuer', tone: 'red', sub: `${j.party[0].name}, niveau ${j.party[0].level}` });
      text(this, W / 2, 846, objective(castOf(j)), 24, T.dim, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
      new Button(this, 90, 912, 540, 78, () => this.confirm('Nouvelle partie ?', `L'histoire de ${j.party[0].name} sera effacée quand tu commenceras la suivante.`, () => this.scene.start('creation')), 30).set({ title: 'Nouvelle partie' });
    } else {
      new Button(this, 90, 716, 540, 140, () => this.scene.start('creation'), 42).set({ title: 'Nouvelle partie', sub: "Crée ton héros et commence l'histoire", tone: 'red' });
    }

    text(this, W / 2, 1034, 'Prototypes précédents', 24, T.dim).setOrigin(0.5);
    const free = saves.libre;
    new Button(this, 40, 1062, 312, 96, () => { if (free) openSlot('libre'); else startFree(); this.scene.start('carte', {}); }, 28)
      .set({ title: 'Exploration libre', sub: free ? `Niveau ${free.party[0].level}` : '', tone: 'dark' });
    new Button(this, 368, 1062, 312, 96, () => this.scene.start('camp', {}), 28).set({ title: 'Les dix combats', tone: 'dark' });
    if (free) {
      const again = text(this, 196, 1184, "Recommencer l'exploration", 23, T.dim).setOrigin(0.5);
      this.add.zone(196, 1184, 312, 44).setInteractive({ useHandCursor: true }).on('pointerup', () => this.confirm('Tout recommencer ?', "Niveaux, objets et argent de l'exploration libre seront effacés.", () => { startFree(); this.scene.start('carte', {}); }));
      again.setAlpha(0.95);
    }
    text(this, W / 2, 1246, 'Graphismes et chiffres provisoires', 22, T.dim).setOrigin(0.5);
  }

  private confirm(title: string, line: string, go: () => void) {
    const { box, top } = modal(this, 360, title);
    box.add(text(this, W / 2, top + 108, line, 27, T.parchment, { align: 'center', wordWrap: { width: W - 150 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 70, top + 252, 280, 80, () => box.destroy(), 29).set({ title: 'Annuler', tone: 'dark' }));
    box.add(new Button(this, 370, top + 252, 280, 80, go, 29).set({ title: 'Continuer', tone: 'red' }));
  }
}
