import Phaser from 'phaser';
import { iconKey } from '../icons';
import { enterRegion, gather } from '../engine/journey';
import { BUILDINGS, INN_DOOR, ITEMS, MAP_H, MAP_W, NODES, REGIONS, regionAt, walkable, type RegionId } from '../engine/map';
import { HERO_SPEED, World, type Foe } from '../engine/world';
import { CELL, PX, worldMap } from '../mapart';
import { persistJourney, travel } from '../store';
import { C, calm, RES, T, text } from '../ui';
import type { Hud } from './Hud';

const SCALE = CELL / PX;
const at = (v: number) => (v + 0.5) * CELL;

interface Actor { box: Phaser.GameObjects.Container; sprite: Phaser.GameObjects.Image; x: number; step: number }

/** La carte vue du dessus. L'interface vit dans la scène Hud, au-dessus. */
export class Carte extends Phaser.Scene {
  private world!: World;
  private party: Actor[] = [];
  private foes = new Map<Foe, Actor & { tag: Phaser.GameObjects.Text; alert: Phaser.GameObjects.Text }>();
  /** Arbres et rochers : seuls ceux proches de l'écran sont dessinés. */
  private decor: Phaser.GameObjects.Image[] = [];
  private cullIn = 0;
  private nodes = new Map<string, Phaser.GameObjects.Image>();
  /** Positions passées du meneur, que les compagnons suivent. */
  private trail: { x: number; y: number }[] = [];
  private marker!: Phaser.GameObjects.Rectangle;
  private keys = new Set<string>();
  private region: RegionId = 'bourg';
  private retarget = 0;
  private saveIn = 3;
  private leaving = false;

  constructor() { super('carte'); }

  private get hud() { return this.scene.get('hud') as Hud; }

  create(data: { fled?: string }) {
    const j = travel.journey!;
    this.party = []; this.foes.clear(); this.nodes.clear(); this.keys.clear();
    this.leaving = false; this.saveIn = 3; this.decor = []; this.cullIn = 0;
    this.world = new World(worldMap(), j.pos, j.trip.defeated, j.trip.gathered, Math.random);
    if (data.fled) this.world.fled(data.fled);
    this.region = regionAt(this.world.hero.cell.y);

    this.add.image(0, 0, 'sol').setOrigin(0).setScale(SCALE).setDepth(-10);
    this.scenery();
    for (const n of NODES) {
      if (j.trip.gathered.includes(n.id)) continue;
      const img = this.add.image(at(n.x), at(n.y), iconKey(n.item)).setScale(2.8).setDepth(at(n.y));
      if (!calm) this.tweens.add({ targets: img, y: img.y - 7, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.nodes.set(n.id, img);
    }
    this.marker = this.add.rectangle(0, 0, 44, 44).setStrokeStyle(5, C.gold).setDepth(-5).setVisible(false);

    const h = this.world.hero;
    // Les suivants sont créés d'abord pour passer derrière la meneuse.
    j.party.forEach((x) => this.party.push(this.actor(x.id, h.x, h.y, 2.7)));
    this.trail = Array.from({ length: 40 }, (_, i) => {
      // Au départ, les compagnons attendent en file derrière la meneuse, si la place est libre.
      const y = h.y + i * 0.09;
      return { x: h.x, y: walkable(worldMap(), h.cell.x, Math.ceil(y)) ? y : h.y };
    });
    for (const f of this.world.foes) {
      const a = this.actor(f.spawn.monsters[0], f.x, f.y, f.spawn.boss ? 3.6 : 2.9);
      const n = f.spawn.monsters.length;
      const gap = f.spawn.level - j.party[0].level;
      const tag = text(this, 0, -84, `Niv. ${f.spawn.level}${n > 1 ? `  x${n}` : ''}`, 22, gap > 1 ? T.redLight : gap >= 0 ? T.gold : T.green, { stroke: '#1a1216', strokeThickness: 7 }).setOrigin(0.5);
      const alert = text(this, 0, -122, '!', 50, '#ff8f70', { stroke: '#1a1216', strokeThickness: 10 }).setOrigin(0.5).setVisible(false);
      a.box.add([tag, alert]);
      this.foes.set(f, { ...a, tag, alert });
    }

    const cam = this.cameras.main;
    // La marge laisse voir les bords de la carte malgré l'interface.
    cam.setZoom(RES).setBounds(0, -110, MAP_W * CELL, MAP_H * CELL + 300).setBackgroundColor(C.night);
    cam.startFollow(this.party[0].box, true, 0.14, 0.14, 0, -30);
    cam.fadeIn(180, 16, 31, 36);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.aim(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown && this.retarget <= 0) this.aim(p); });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { this.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); });
    this.input.keyboard?.on('keyup', (e: KeyboardEvent) => this.keys.delete(e.code));
    const save = () => this.save();
    const blur = () => this.keys.clear();
    document.addEventListener('visibilitychange', save);
    window.addEventListener('blur', blur);
    this.events.once('shutdown', () => { document.removeEventListener('visibilitychange', save); window.removeEventListener('blur', blur); });

    this.scene.launch('hud');
    this.time.delayedCall(60, () => this.hud.announce(REGIONS[this.region].name, REGIONS[this.region].hint));
  }

  private scenery() {
    const { tiles } = worldMap();
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const t = tiles[y][x];
      if (t !== 'arbre' && t !== 'rocher') continue;
      const n = (x * 7 + y * 13) % 5;
      const key = t === 'rocher' ? 'rocher' : regionAt(y) === 'riviere' ? (n < 4 ? 'sapin' : 'chene') : regionAt(y) === 'foret' ? (n < 3 ? 'chene' : 'sapin') : n < 3 ? 'hetre' : 'chene';
      this.decor.push(this.add.image(at(x) + ((x * 5 + y * 3) % 7) * 2 - 6, (y + 1) * CELL - 2, key).setOrigin(0.5, 1).setScale(SCALE).setDepth((y + 1) * CELL - 12));
    }
    let house = 0;
    for (const b of BUILDINGS) {
      const key = b.kind === 'auberge' ? 'auberge-carte' : b.kind === 'maison' ? `maison-${house++ % 2}` : b.kind;
      this.add.image((b.x + b.w / 2) * CELL, (b.y + b.h) * CELL, key).setOrigin(0.5, 1).setScale(SCALE).setDepth((b.y + b.h) * CELL - 30);
    }
    text(this, (INN_DOOR.x + 1) * CELL, (INN_DOOR.y + 1) * CELL + 18, 'Auberge', 24, T.parchment, { stroke: '#1a1216', strokeThickness: 7 }).setOrigin(0.5).setDepth(1);
  }

  private actor(key: string, x: number, y: number, scale: number): Actor {
    const box = this.add.container(at(x), at(y));
    const sprite = this.add.image(0, 14, key).setOrigin(0.5, 0.96).setScale(scale);
    box.add([this.add.ellipse(0, 12, 54, 18, 0x1a1216, 0.35), sprite]);
    return { box, sprite, x, step: 0 };
  }

  private aim(p: Phaser.Input.Pointer) {
    if (this.leaving || this.hud.blocked) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const goal = this.world.goTo({ x: Math.floor(w.x / CELL), y: Math.floor(w.y / CELL) });
    this.retarget = 0.15;
    if (goal) this.marker.setPosition(at(goal.x), at(goal.y)).setVisible(true);
  }

  private save() {
    const j = travel.journey;
    if (!j || this.leaving) return;
    j.pos = { ...this.world.hero.cell };
    persistJourney();
  }

  update(_t: number, ms: number) {
    if (this.leaving) return;
    // Après une pause de l'onglet, on ne rattrape pas le temps perdu.
    const dt = Math.min(ms / 1000, 0.1);
    const paused = this.hud.blocked;
    this.retarget -= dt;
    if (!paused) {
      const k = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0);
      const dx = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA');
      const dy = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
      if (dx || dy) {
        // Le clavier prend la main sur une destination touchée.
        if (this.marker.visible) { this.world.stop(); this.marker.setVisible(false); }
        this.world.walk(dx, dy);
      }
      for (const e of this.world.update(dt)) {
        if (e.type === 'combat') { this.leave('combat', { mode: 'voyage', spawnId: e.spawn.id }, true); return; }
        if (e.type === 'auberge') { this.leave('auberge-menu', {}); return; }
        if (e.type === 'recolte') this.collect(e.nodeId);
      }
    }
    this.place(dt);
    this.cull(dt);
    this.crossRegion();
    this.saveIn -= dt;
    if (this.saveIn <= 0) { this.saveIn = 3; this.save(); }
  }

  private cull(dt: number) {
    this.cullIn -= dt;
    if (this.cullIn > 0) return;
    this.cullIn = 0.2;
    const v = this.cameras.main.worldView, m = CELL * 2.5;
    for (const o of this.decor) o.setVisible(o.x > v.x - m && o.x < v.right + m && o.y > v.y - m && o.y < v.bottom + m * 1.5);
  }

  private leave(scene: string, data: object, flash = false) {
    this.save();
    this.leaving = true;
    const go = () => { this.scene.stop('hud'); this.scene.start(scene, data); };
    if (flash && !calm) this.cameras.main.flash(160, 239, 224, 180);
    this.time.delayedCall(flash ? 260 : 60, go);
  }

  private collect(nodeId: string) {
    const j = travel.journey!;
    const got = gather(j, nodeId, Math.random);
    if (!got) return;
    const img = this.nodes.get(nodeId);
    if (img) {
      const t = text(this, img.x, img.y - 50, `+${got.n} ${ITEMS[got.item].name}`, 30, T.green, { stroke: '#1a1216', strokeThickness: 8 }).setOrigin(0.5).setDepth(1e6);
      this.tweens.add({ targets: t, y: t.y - 70, alpha: { from: 1, to: 0 }, ease: 'Cubic.in', duration: 1300, onComplete: () => t.destroy() });
      this.tweens.killTweensOf(img);
      img.destroy();
      this.nodes.delete(nodeId);
    }
    this.save();
    this.hud.draw();
  }

  private crossRegion() {
    const c = this.world.hero.cell;
    const r = regionAt(c.y);
    if (r === this.region) return;
    this.region = r;
    const tired = enterRegion(travel.journey!, r);
    this.hud.announce(REGIONS[r].name, tired ? `${REGIONS[r].hint} (fatigue +5)` : REGIONS[r].hint);
    this.hud.draw();
    this.save();
  }

  private place(dt: number) {
    const h = this.world.hero;
    const last = this.trail[0];
    // Une trace tous les huitièmes de case.
    if (Math.hypot(h.x - last.x, h.y - last.y) > 0.125) { this.trail.unshift({ x: h.x, y: h.y }); this.trail.length = 40; }
    const moving = h.path.length > 0;
    if (!moving) this.marker.setVisible(false);
    this.party.forEach((a, i) => {
      const p = i ? this.trail[Math.min(this.trail.length - 1, i * 7)] : h;
      this.pose(a, p.x, p.y, moving, dt, 1);
      a.box.setDepth(a.box.depth - i * 0.1);
    });
    for (const [f, a] of this.foes) {
      this.pose(a, f.x, f.y, f.path.length > 0, dt, -1);
      a.alert.setVisible(f.mode === 'poursuite');
    }
  }

  private pose(a: Actor, x: number, y: number, moving: boolean, dt: number, facing: number) {
    const dx = x - a.x;
    // Les héros regardent à droite dans leur dessin, les monstres à gauche.
    if (Math.abs(dx) > 0.004) a.sprite.setFlipX(Math.sign(dx) !== facing);
    a.x = x;
    a.step = moving ? a.step + dt * HERO_SPEED * 2.4 : 0;
    a.box.setPosition(at(x), at(y)).setDepth(at(y));
    a.sprite.setY(14 - (calm ? 0 : Math.abs(Math.sin(a.step)) * 7));
  }
}
