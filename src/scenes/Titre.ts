import Phaser from 'phaser';
import { startJourney, travel } from '../store';
import { Button, modal, setupCamera, T, text, W } from '../ui';

export class Titre extends Phaser.Scene {
  constructor() { super('titre'); }

  create() {
    setupCamera(this);
    this.add.image(W / 2, 0, 'riviere').setOrigin(0.5, 0).setScale(13.4).setAlpha(0.9);
    this.add.rectangle(0, 700, W, 580, 0x101f24, 0.86).setOrigin(0);
    text(this, W / 2, 150, 'Medieval RPG', 76, T.parchment, { stroke: '#1a1216', strokeThickness: 14 }).setOrigin(0.5);
    text(this, W / 2, 226, 'Languedoc, vers 1230', 32, T.gold, { stroke: '#1a1216', strokeThickness: 8 }).setOrigin(0.5);
    ['aubree', 'gaucelm', 'melisende', 'peirol'].forEach((id, i) => this.add.image(132 + i * 152, 600, id).setScale(6));

    const j = travel.journey;
    const go = () => this.scene.start('carte', {});
    new Button(this, 90, 748, 540, 124, () => { if (!travel.journey) startJourney(); go(); }, 40).set({
      title: j ? 'Continuer' : 'Explorer', tone: 'red',
      sub: j ? `Exploration, niveau ${j.party[0].level}, ${j.nights} nuit${j.nights > 1 ? 's' : ''}` : 'La nouvelle étape du prototype',
    });
    new Button(this, 90, 892, 540, 100, () => this.scene.start('camp', {}), 32).set({ title: 'Les dix combats', sub: 'La première étape, inchangée' });
    if (j) new Button(this, 90, 1012, 540, 76, () => this.confirm(), 27).set({ title: "Recommencer l'exploration", tone: 'dark' });
    text(this, W / 2, 1220, 'Prototype : graphismes et chiffres provisoires', 23, T.dim).setOrigin(0.5);
  }

  private confirm() {
    const { box, top } = modal(this, 360, 'Tout recommencer ?');
    box.add(text(this, W / 2, top + 108, "Niveaux, objets et argent de l'exploration seront effacés. Les dix combats ne changent pas.", 27, T.parchment, { align: 'center', wordWrap: { width: W - 150 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 70, top + 252, 280, 80, () => box.destroy(), 29).set({ title: 'Annuler', tone: 'dark' }));
    box.add(new Button(this, 370, top + 252, 280, 80, () => { startJourney(); this.scene.start('carte', {}); }, 29).set({ title: 'Recommencer', tone: 'red' }));
  }
}
