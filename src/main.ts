import Phaser from 'phaser';
import '@fontsource/jersey-15/latin-400.css';
import { makeTextures } from './art';
import { makeIcons } from './icons';
import { Camp } from './scenes/Camp';
import { Carte } from './scenes/Carte';
import { Commerce } from './scenes/Commerce';
import { Creation } from './scenes/Creation';
import { Equipe } from './scenes/Equipe';
import { Hud } from './scenes/Hud';
import { InnMenu } from './scenes/InnMenu';
import { Titre } from './scenes/Titre';
import { makeMapTextures } from './mapart';
import { Combat } from './scenes/Combat';
import { FONT, H, RES, W } from './ui';

class Boot extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    makeTextures(this);
    makeIcons(this);
    makeMapTextures(this);
    this.scene.start('titre');
  }
}

async function start() {
  // Le texte est dessiné dans le canvas : la police doit être prête avant.
  await Promise.race([document.fonts.load(`28px ${FONT}`, 'Aé'), new Promise((r) => setTimeout(r, 2000))]).catch(() => {});
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jeu',
    width: W * RES,
    height: H * RES,
    backgroundColor: '#101f24',
    banner: false,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [Boot, Titre, Creation, Carte, InnMenu, Camp, Combat, Hud, Commerce, Equipe],
  });
  if (import.meta.env.DEV) Object.assign(window, { jeu: game });
}
void start();
