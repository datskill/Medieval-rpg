import Phaser from 'phaser';

export const W = 720;
export const H = 1280;
/** Finesse du rendu : 2 sur les écrans denses, pour un texte net. */
export const RES = Math.min(2, Math.max(1, Math.ceil((window.devicePixelRatio * Math.min(innerWidth, (innerHeight * W) / H)) / W)));

export const C = {
  night: 0x101f24, panel: 0x1b333a, line: 0x35565c,
  parchment: 0xefe0b4, parchmentDim: 0x9d9678, ink: 0x2a1a14,
  red: 0xc8402a, gold: 0xe8b53a, green: 0x6fa04c, lapis: 0x2f6f9a,
};
export const T = { parchment: '#efe0b4', dim: '#a9b8a8', ink: '#2a1a14', red: '#a82a17', redLight: '#ff9478', gold: '#f2c65a', green: '#a5d678', lapis: '#1f557c' };
export const FONT = '"Jersey 15", system-ui, sans-serif';
/** Cette police est petite à taille égale : on compense partout au même endroit. */
const FONT_SCALE = 1.2;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function setupCamera(scene: Phaser.Scene) {
  scene.cameras.main.setZoom(RES).centerOn(W / 2, H / 2).setBackgroundColor(C.night);
}

export function text(
  scene: Phaser.Scene, x: number, y: number, value: string, size: number, color = T.parchment,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
) {
  return scene.add.text(x, y, value, { fontFamily: FONT, fontSize: `${Math.round(size * FONT_SCALE)}px`, color, ...style }).setResolution(RES);
}

/** Cadre à coins coupés, façon pixel. */
export function frame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number, border: number, b = 4) {
  g.fillStyle(border).fillRect(x + b, y, w - 2 * b, h).fillRect(x, y + b, w, h - 2 * b);
  g.fillStyle(fill).fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
}

export interface ButtonState {
  title: string;
  sub?: string;
  enabled?: boolean;
  tone?: 'parchment' | 'red' | 'dark';
  selected?: boolean;
}

export class Button extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private sub: Phaser.GameObjects.Text;
  private usable = true;

  constructor(scene: Phaser.Scene, x: number, y: number, private bw: number, private bh: number, onClick: () => void, titleSize = 28) {
    super(scene, x, y);
    this.g = scene.add.graphics();
    this.label = text(scene, bw / 2, 0, '', titleSize, T.ink, { align: 'center', wordWrap: { width: bw - 20 }, lineSpacing: -6 });
    this.sub = text(scene, bw / 2, 0, '', 22, T.ink, { align: 'center', wordWrap: { width: bw - 20 }, lineSpacing: -5 });
    this.add([this.g, this.label, this.sub]);
    const zone = scene.add.zone(0, 0, bw, bh).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => { if (this.usable) this.setAlpha(0.8); });
    zone.on('pointerout', () => this.setAlpha(1));
    zone.on('pointerup', () => { this.setAlpha(1); if (this.usable) onClick(); });
    this.add(zone);
    scene.add.existing(this);
  }

  set({ title, sub = '', enabled = true, tone = 'parchment', selected = false }: ButtonState) {
    this.usable = enabled;
    const fill = !enabled ? C.panel : tone === 'red' ? C.red : tone === 'dark' ? C.line : C.parchment;
    const color = !enabled ? '#8ba09c' : tone === 'parchment' ? T.ink : '#fff4d6';
    this.g.clear();
    frame(this.g, 0, 0, this.bw, this.bh, fill, selected ? C.gold : enabled ? C.ink : C.line, selected ? 6 : 4);
    this.label.setText(title).setColor(color);
    this.sub.setText(sub).setColor(color);
    const total = this.label.height + (sub ? this.sub.height + 4 : 0);
    const top = (this.bh - total) / 2;
    this.label.setPosition(this.bw / 2, top).setOrigin(0.5, 0);
    this.sub.setPosition(this.bw / 2, top + this.label.height + 4).setOrigin(0.5, 0);
    return this;
  }
}

/** Fenêtre qui bloque ce qu'il y a derrière. */
export function modal(scene: Phaser.Scene, h: number, title: string) {
  const top = (H - h) / 2;
  const box = scene.add.container(0, 0).setDepth(100);
  const shade = scene.add.rectangle(W / 2, H / 2, W, H, 0x060d10, 0.78).setInteractive();
  const g = scene.add.graphics();
  frame(g, 30, top, W - 60, h, C.panel, C.gold, 5);
  box.add([shade, g, text(scene, W / 2, top + 28, title, 40, T.gold, { align: 'center', wordWrap: { width: W - 110 } }).setOrigin(0.5, 0)]);
  return { box, top };
}

export const HELP = [
  "En haut, chaque ennemi annonce son coup, les dégâts prévus et sa cible.",
  "Chaque compagnon agit une fois par tour, dans l'ordre que tu veux : attaque, ou l'un de ses deux sorts.",
  "« Changer » remplace un sort gratuitement, tant que le compagnon n'a pas agi.",
  "Une victoire donne un niveau et un point de sort à chacun, à dépenser à l'auberge.",
  "Clavier : 1, 2, 3 pour agir, R pour répéter, Entrée pour finir le tour.",
];

export function helpModal(scene: Phaser.Scene, onClose?: () => void) {
  const { box, top } = modal(scene, 780, 'Comment jouer');
  box.add(text(scene, 66, top + 110, HELP.join('\n\n'), 27, T.parchment, { wordWrap: { width: W - 132 }, lineSpacing: 3 }));
  box.add(new Button(scene, 210, top + 670, 300, 80, () => { box.destroy(); onClose?.(); }, 32).set({ title: 'Compris', tone: 'red' }));
  return box;
}
