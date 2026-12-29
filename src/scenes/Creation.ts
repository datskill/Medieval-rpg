import Phaser from 'phaser';
import { CLASSES, RACES, TRADES } from '../engine/data';
import { affinity } from '../engine/progression';
import type { Gender, RaceId } from '../engine/types';
import { heroKey, RACE_IDS } from '../heroart';
import { startChapter } from '../store';
import { Button, C, frame, H, setupCamera, T, text, W } from '../ui';

const NAMES: Record<Gender, string[]> = {
  f: ['Aude', 'Esclarmonde', 'Guillelma', 'Raimonde', 'Sancha', 'Brunissende', 'Flors'],
  m: ['Arnaut', 'Bertran', 'Guilhem', 'Jaufre', 'Pons', 'Ramon', 'Sicart'],
};
const TRAITS: Record<RaceId, string> = {
  humain: "+10 % d'expérience, meilleurs prix au marché",
  nain: '20 % de chances de mieux réussir le métal à la forge',
  geant: '+10 % de PV, récolte plus lourde, mais mange double',
  lutin: '+10 % de butin, habile aux tenues et accessoires',
  fee: 'Poisons plus courts, remèdes parfois en plus',
};
/** Lettres, espaces, apostrophes et tirets ; 12 caractères au plus. */
export const cleanName = (v: string) => v.replace(/[^\p{L}' -]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 12);

/** Nom, apparence et race du héros. Le métier viendra dans l'histoire. */
export class Creation extends Phaser.Scene {
  private race: RaceId = 'humain';
  private gender: Gender = 'f';
  private heroName = '';
  private layer!: Phaser.GameObjects.Container;
  private input$: HTMLInputElement | null = null;

  constructor() { super('creation'); }

  create() {
    setupCamera(this);
    this.add.image(W / 2, 0, 'champs').setOrigin(0.5, 0).setScale(6.5).setAlpha(0.55);
    this.gender = Math.random() < 0.5 ? 'f' : 'm';
    this.heroName = this.pick();
    this.layer = this.add.container();
    this.mountInput();
    this.draw();
  }

  private pick() { const l = NAMES[this.gender].filter((n) => n !== this.heroName); return l[Math.floor(Math.random() * l.length)]; }

  /** Vrai champ de texte posé sur le canvas, pour avoir le clavier du téléphone. */
  private mountInput() {
    const el = document.createElement('input');
    el.type = 'text'; el.maxLength = 12; el.autocomplete = 'off'; el.spellcheck = false; el.value = this.heroName;
    el.setAttribute('aria-label', 'Nom du héros');
    el.enterKeyHint = 'done';
    el.style.cssText = 'position:fixed;box-sizing:border-box;border:0;border-radius:0;outline:0;background:#efe0b4;color:#2a1a14;text-align:center;font-family:"Jersey 15",sans-serif;padding:0 8px;';
    const place = () => {
      const r = this.game.canvas.getBoundingClientRect(), k = r.width / W;
      Object.assign(el.style, { left: `${r.left + 252 * k}px`, top: `${r.top + 128 * k}px`, width: `${300 * k}px`, height: `${68 * k}px`, fontSize: `${Math.max(16, 40 * k)}px` });
    };
    el.addEventListener('input', () => { el.value = this.heroName = cleanName(el.value); this.draw(); });
    el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') el.blur(); });
    document.body.append(el);
    place();
    window.addEventListener('resize', place);
    this.input.on('pointerdown', () => el.blur());
    this.input$ = el;
    this.events.once('shutdown', () => { window.removeEventListener('resize', place); el.remove(); this.input$ = null; });
  }

  private setName(n: string) { this.heroName = n; if (this.input$) this.input$.value = n; }

  private draw() {
    const L = this.layer;
    L.removeAll(true);
    const g = this.add.graphics();
    L.add(g);
    const put = <O extends Phaser.GameObjects.GameObject>(o: O) => { L.add(o); return o; };
    const outline = { stroke: '#1a1216', strokeThickness: 8 };
    put(text(this, 28, 20, 'Qui es-tu ?', 46, T.parchment, outline));
    put(new Button(this, W - 160, 20, 140, 64, () => this.scene.start('titre'), 27)).set({ title: 'Retour', tone: 'dark' });

    frame(g, 20, 104, 212, 224, C.panel, C.ink);
    put(this.add.image(126, 216, heroKey(this, { id: 'heros', race: this.race, gender: this.gender, classId: 'paysan' })).setScale(7.4));
    frame(g, 246, 122, 312, 80, C.parchment, C.ink);
    put(new Button(this, 566, 122, 134, 80, () => { this.setName(this.pick()); this.draw(); }, 25)).set({ title: 'Au hasard', tone: 'dark' });
    (['f', 'm'] as Gender[]).forEach((x, i) => {
      put(new Button(this, 246 + i * 232, 226, 222, 84, () => {
        const known = NAMES[this.gender].includes(this.heroName) || !this.heroName.trim();
        this.gender = x;
        // Un nom choisi par le joueur est conservé.
        if (known) this.setName(this.pick());
        this.draw();
      }, 32)).set({ title: x === 'f' ? 'Femme' : 'Homme', selected: this.gender === x, tone: this.gender === x ? 'parchment' : 'dark' });
    });

    RACE_IDS.forEach((id, i) => {
      const x = 20 + i * 137, on = id === this.race;
      frame(g, x, 350, 132, 172, on ? C.line : C.panel, on ? C.gold : C.ink, on ? 6 : 4);
      put(this.add.image(x + 66, 424, heroKey(this, { id: 'heros', race: id, gender: this.gender, classId: 'paysan' })).setScale(4.6));
      put(text(this, x + 66, 484, RACES[id].name, id === 'geant' ? 19 : 26).setOrigin(0.5, 0));
      put(this.add.zone(x, 350, 132, 172).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => { this.race = id; this.draw(); });
    });

    const race = RACES[this.race];
    frame(g, 20, 540, W - 40, 560, C.panel, C.ink);
    put(text(this, 44, 556, race.name, 36, T.gold));
    put(text(this, 44, 602, race.description, 26, T.parchment, { wordWrap: { width: W - 92 } }));
    const sign = (n: number) => (n ? `${n > 0 ? '+' : ''}${Math.round(n * 100)} %` : '0');
    (['force', 'adresse', 'esprit'] as const).forEach((s, i) => {
      const v = race.bonus[s];
      put(text(this, 44 + i * 218, 684, { force: 'Force', adresse: 'Adresse', esprit: 'Esprit' }[s], 26, T.dim));
      put(text(this, 44 + i * 218, 712, sign(v), 36, v > 0 ? T.green : v < 0 ? T.redLight : T.parchment));
    });
    put(text(this, 44, 770, TRAITS[this.race], 26, T.gold));
    g.fillStyle(C.line).fillRect(44, 818, W - 88, 3);
    put(text(this, 44, 832, 'Affinité avec les métiers que tu pourras apprendre', 25, T.dim));
    TRADES.forEach((id, i) => {
      const a = affinity(this.race, id), y = 872 + i * 54;
      const cls = CLASSES[id];
      put(text(this, 44, y, this.gender === 'f' ? cls.nameF : cls.name, 28));
      put(text(this, 300, y + 2, cls.role, 25, T.dim));
      put(text(this, W - 44, y, a.label, 28, a.bonus > 0 ? T.green : a.bonus < 0 ? T.redLight : T.parchment).setOrigin(1, 0));
    });

    const ok = this.heroName.trim().length > 0;
    put(new Button(this, 20, H - 156, W - 40, 126, () => {
      startChapter(this.heroName.trim(), this.race, this.gender);
      this.scene.start('carte', {});
    }, 40)).set({ title: "Commencer l'histoire", sub: ok ? 'Race et apparence sont définitives' : "Il te faut un nom", tone: 'red', enabled: ok });
  }
}
