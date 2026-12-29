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

/** Espaces insécables avant la ponctuation double, comme le veut le français. */
export const fr = (v: string) => v.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

export function text(
  scene: Phaser.Scene, x: number, y: number, value: string, size: number, color = T.parchment,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
) {
  return scene.add.text(x, y, fr(value), { fontFamily: FONT, fontSize: `${Math.round(size * FONT_SCALE)}px`, color, ...style }).setResolution(RES);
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
  /** Texture d'icône. */
  icon?: string;
  /** Chiffre affiché sur l'icône : tours d'attente. */
  count?: number;
}

const LONG_PRESS = 320;

/**
 * Descriptif à la demande : survol à la souris, appui long au doigt.
 * Un appui court déclenche `onTap`, un appui long jamais.
 */
export function pressable(
  zone: Phaser.GameObjects.Zone,
  on: { tap: () => void; info?: (show: boolean, p: Phaser.Input.Pointer) => void; down?: (isDown: boolean) => void },
) {
  let pressed = false;
  let long = false;
  // Horloge réelle : celle du jeu ralentit quand l'appareil peine.
  let timer = 0;
  const stop = () => { window.clearTimeout(timer); on.down?.(false); };
  zone.setInteractive({ useHandCursor: true });
  zone.once('destroy', () => window.clearTimeout(timer));
  zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
    pressed = true; long = false;
    on.down?.(true);
    if (p.wasTouch && on.info) timer = window.setTimeout(() => { long = true; on.info!(true, p); }, LONG_PRESS);
  });
  zone.on('pointermove', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) on.info?.(true, p); });
  zone.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) on.info?.(true, p); });
  zone.on('pointerout', (p: Phaser.Input.Pointer) => { stop(); pressed = false; on.info?.(false, p); });
  zone.on('pointerup', (p: Phaser.Input.Pointer) => {
    stop();
    on.info?.(false, p);
    if (pressed && !long) on.tap();
    pressed = false;
  });
}

export class Button extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private sub: Phaser.GameObjects.Text;
  private icon: Phaser.GameObjects.Image;
  private wait: Phaser.GameObjects.Text;
  private usable = true;

  constructor(
    scene: Phaser.Scene, x: number, y: number, private bw: number, private bh: number, onClick: () => void, titleSize = 28,
    /** Disposition de l'icône, s'il y en a une. */
    private layout: 'dessus' | 'gauche' = 'gauche',
    onInfo?: (show: boolean) => void,
  ) {
    super(scene, x, y);
    this.g = scene.add.graphics();
    this.label = text(scene, 0, 0, '', titleSize, T.ink, { align: 'center', lineSpacing: -6 });
    this.sub = text(scene, 0, 0, '', 22, T.ink, { align: 'center', lineSpacing: -5 });
    this.icon = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.wait = text(scene, 0, 0, '', 44, '#fff4d6', { stroke: '#1a1216', strokeThickness: 9 }).setOrigin(0.5);
    const zone = scene.add.zone(0, 0, bw, bh).setOrigin(0);
    pressable(zone, {
      tap: () => { if (this.usable) onClick(); },
      info: onInfo,
      down: (d) => this.setAlpha(d && this.usable ? 0.8 : 1),
    });
    this.add([this.g, this.icon, this.label, this.sub, this.wait, zone]);
    scene.add.existing(this);
  }

  set({ title, sub = '', enabled = true, tone = 'parchment', selected = false, icon, count = 0 }: ButtonState) {
    this.usable = enabled;
    const fill = !enabled ? C.panel : tone === 'red' ? C.red : tone === 'dark' ? C.line : C.parchment;
    const color = !enabled ? '#8ba09c' : tone === 'parchment' ? T.ink : '#fff4d6';
    this.g.clear();
    frame(this.g, 0, 0, this.bw, this.bh, fill, selected ? C.gold : enabled ? C.ink : C.line, selected ? 6 : 4);
    this.icon.setVisible(!!icon);
    this.wait.setText(count ? String(count) : '');
    const above = !!icon && this.layout === 'dessus';
    const left = icon && !above ? 88 : 0;
    const wrap = this.bw - 20 - left;
    this.label.setWordWrapWidth(wrap).setText(fr(title)).setColor(color);
    this.sub.setWordWrapWidth(wrap).setText(fr(sub)).setColor(color);
    if (icon) {
      const size = above ? 90 : 72;
      const ix = above ? this.bw / 2 : 52;
      const iy = above ? 12 + size / 2 : this.bh / 2;
      this.icon.setTexture(icon).setDisplaySize(size, size).setPosition(ix, iy).setAlpha(enabled ? 1 : 0.38);
      this.g.fillStyle(C.ink).fillRect(ix - size / 2 - 4, iy - size / 2 - 4, size + 8, size + 8);
      this.wait.setPosition(ix, iy);
    }
    const total = this.label.height + (sub ? this.sub.height + 4 : 0);
    const top = above ? this.bh - total - 5 : (this.bh - total) / 2;
    const cx = left + (this.bw - left) / 2;
    this.label.setPosition(cx, top).setOrigin(0.5, 0);
    this.sub.setPosition(cx, top + this.label.height + 4).setOrigin(0.5, 0);
    return this;
  }
}

export interface TipRow { icon?: string; title: string; text: string; color?: string }

/** Bulle descriptive, placée au-dessus du point donné et gardée dans l'écran. */
export class Tooltip {
  private box: Phaser.GameObjects.Container | null = null;
  private key = '';
  constructor(private scene: Phaser.Scene) {}

  show(key: string, x: number, y: number, rows: TipRow[]) {
    if (key === this.key && this.box) return;
    this.hide();
    this.key = key;
    const w = 500;
    const g = this.scene.add.graphics();
    const items: Phaser.GameObjects.GameObject[] = [g];
    let h = 16;
    for (const row of rows) {
      const tx = row.icon ? 84 : 20;
      const title = text(this.scene, tx, h, row.title, 27, row.color ?? T.gold);
      const body = text(this.scene, tx, h + title.height, row.text, 24, T.parchment, { wordWrap: { width: w - tx - 20 }, lineSpacing: -3 });
      if (row.icon) items.push(this.scene.add.image(20, h + 4, row.icon).setOrigin(0).setDisplaySize(50, 50));
      items.push(title, body);
      h += Math.max(title.height + body.height, row.icon ? 58 : 0) + 12;
    }
    frame(g, 0, 0, w, h + 4, 0x0b171b, C.gold, 4);
    const top = y - h - 14;
    this.box = this.scene.add.container(
      Phaser.Math.Clamp(x - w / 2, 10, W - w - 10), Phaser.Math.Clamp(top, 10, H - h - 14), items,
    ).setDepth(90);
  }

  hide() {
    this.box?.destroy();
    this.box = null;
    this.key = '';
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
  "Descriptif d'un sort ou d'un effet : passe la souris sur l'icône, ou garde le doigt appuyé dessus.",
  "Clavier : 1, 2, 3 pour agir, R pour répéter, Entrée pour finir le tour.",
];

/** Même aide, quand le combat fait partie d'un voyage. */
export const ROAD_HELP = HELP.map((l) => (l.startsWith('Une victoire') ? "L'expérience s'accumule. Les niveaux et leurs points de sort se valident en dormant à l'auberge." : l));

export const TRAVEL_HELP = [
  "Touche ou clique l'endroit où aller. Au clavier : ZQSD ou les flèches.",
  'Les monstres te poursuivent si tu passes trop près, mais tu peux les semer. Le contact lance le combat.',
  "Les blessures restent d'un combat à l'autre. Mange ou bivouaque pour tenir plus longtemps.",
  "La fatigue réduit les PV maximum. Seule une nuit au bourg la remet à zéro, valide les niveaux et ramène monstres et plantes.",
  "Le but : vaincre ce qui hante la rivière, tout au nord.",
];

export const STORY_HELP = [
  "Touche ou clique l'endroit où aller. Au clavier : ZQSD ou les flèches.",
  "Pour parler, touche la personne, ou approche-toi et appuie sur Espace. Une étoile dorée signale qui voir et où aller.",
  "L'objectif est affiché en haut : touche-le pour ouvrir le journal.",
  "Chaque combat fatigue, et les blessures restent. Mange, bivouaque, ou dors à l'auberge pour tout effacer et valider tes niveaux. Touche la jauge pour les détails.",
  'Les monstres te poursuivent si tu passes trop près, mais tu peux les semer.',
];

export function helpModal(scene: Phaser.Scene, onClose?: () => void, lines = HELP) {
  const { box, top } = modal(scene, 900, 'Comment jouer');
  box.add(text(scene, 66, top + 110, lines.join('\n\n'), 27, T.parchment, { wordWrap: { width: W - 132 }, lineSpacing: 3 }));
  box.add(new Button(scene, 210, top + 790, 300, 80, () => { box.destroy(); onClose?.(); }, 32).set({ title: 'Compris', tone: 'red' }));
  return box;
}

/** Barre de vie avec son nombre, pour les menus. */
export function hpBar(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, hp: number, max: number, full = max) {
  g.fillStyle(0x1a1216).fillRect(x - 3, y - 3, w + 6, 24);
  // La part grisée est perdue à cause de la fatigue.
  g.fillStyle(0x4a4750).fillRect(x, y, w, 18);
  g.fillStyle(0x2a1a20).fillRect(x, y, Math.round((w * Math.min(max, full)) / Math.max(full, max)), 18);
  const r = hp / max;
  g.fillStyle(r > 0.5 ? C.green : r > 0.25 ? 0xc98a2b : C.red).fillRect(x, y, Math.round((w * hp) / Math.max(full, max)), 18);
  return text(scene, x + w / 2, y + 8, `${hp}/${max}`, 20, T.parchment, { stroke: '#1a1216', strokeThickness: 5 }).setOrigin(0.5);
}
