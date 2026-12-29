import Phaser from 'phaser';
import { heroKey, npcKey } from '../heroart';
import { iconKey } from '../icons';
import { castOf } from '../engine/cast';
import { enterRegion, gather, recruit } from '../engine/journey';
import { DONE, finishSide, folkTalk, freeCaptive, innTalk, motherTalk, openChest, shopTalk, sideGoals, sideOffers, sidePlaces, stepOf, storyGift } from '../engine/side';
import { baseOf, RARITY } from '../engine/gear';
import { CHESTS, GATES, gatesOpen, LEVERS, MINE_H, MINE_NODES, MINE_START } from '../engine/mine';
import { bridgeClosed, dialogue, finish, goals, npcs, places, reached, storySpawns, talk, type DialogueId, type ShopId, type Npc, type Place } from '../engine/story';
import type { ClassId } from '../engine/types';
import { BOAT, BRIDGE_ROW, BUILDINGS, FERRY, INN_DOOR, ITEMS, MAP_H, MAP_W, MINE_OUT, NODES, REGIONS, regionAt, SPAWNS, walkable, type Point, type RegionId, type WorldMap, type Zone } from '../engine/map';
import { HERO_SPEED, World, type Foe } from '../engine/world';
import { CELL, closedMap, mineMap, PX, worldMap } from '../mapart';
import { persistJourney, travel } from '../store';
import { C, calm, RES, T, text } from '../ui';
import type { Hud } from './Hud';

const SCALE = CELL / PX;
const MOTHER: Point = { x: 29, y: 45 };
const at = (v: number) => (v + 0.5) * CELL;

interface Actor { box: Phaser.GameObjects.Container; sprite: Phaser.GameObjects.Image; x: number; step: number }

/** La carte vue du dessus. L'interface vit dans la scène Hud, au-dessus. */
export class Carte extends Phaser.Scene {
  private world!: World;
  private map!: WorldMap;
  /** Personnages présents, et le point d'exclamation au-dessus de ceux à voir. */
  private people: { npc: Npc; mark: Phaser.GameObjects.Image }[] = [];
  private spots: { place: Place; img: Phaser.GameObjects.Image }[] = [];
  private storyLayer: Phaser.GameObjects.GameObject[] = [];
  /** Personnage vers qui on marche. */
  private meeting: Npc | null = null;
  /** Lieu quitté en fuyant : il faut s'en éloigner avant qu'il se déclenche à nouveau. */
  private hushed: Point | null = null;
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
  private zone: Zone = 'pays';
  /** Pénombre de la mine, centrée sur l'équipe. */
  private halo: Phaser.GameObjects.Image | null = null;

  constructor() { super('carte'); }

  private get hud() { return this.scene.get('hud') as Hud; }

  create(data: { fled?: string; away?: boolean; trade?: ClassId }) {
    const j = travel.journey!;
    this.party = []; this.foes.clear(); this.nodes.clear(); this.keys.clear();
    this.leaving = false; this.saveIn = 3; this.decor = []; this.cullIn = 0;
    this.people = []; this.spots = []; this.storyLayer = []; this.meeting = null;
    this.zone = j.zone ?? 'pays';
    const under = this.zone === 'mine';
    this.halo = null;
    this.map = under ? mineMap(gatesOpen(j.story?.mine)) : bridgeClosed(j.story) ? closedMap() : worldMap();
    this.world = new World(this.map, j.pos, j.trip.defeated, j.trip.gathered, Math.random, j.story ? storySpawns(castOf(j), SPAWNS) : SPAWNS, this.zone);
    this.hushed = data.away ? { ...this.world.hero.cell } : null;
    if (data.fled) this.world.fled(data.fled);
    this.region = regionAt(this.world.hero.cell.y, this.zone);

    this.add.image(0, 0, under ? 'sol-mine' : 'sol').setOrigin(0).setScale(SCALE).setDepth(-10);
    if (under) this.halo = this.add.image(0, 0, 'halo').setScale(7).setDepth(9e4);
    else this.scenery();
    for (const n of under ? MINE_NODES : NODES) {
      if (j.trip.gathered.includes(n.id)) continue;
      const img = this.add.image(at(n.x), at(n.y), iconKey(n.item)).setScale(2.8).setDepth(at(n.y));
      if (!calm) this.tweens.add({ targets: img, y: img.y - 7, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.nodes.set(n.id, img);
    }
    this.marker = this.add.rectangle(0, 0, 44, 44).setStrokeStyle(5, C.gold).setDepth(-5).setVisible(false);

    if (j.story) this.cast();

    const h = this.world.hero;
    // Les suivants sont créés d'abord pour passer derrière la meneuse.
    j.party.forEach((x) => this.party.push(this.actor(heroKey(this, x), h.x, h.y, 2.7)));
    this.trail = Array.from({ length: 40 }, (_, i) => {
      // Au départ, les compagnons attendent en file derrière la meneuse, si la place est libre.
      const y = h.y + i * 0.09;
      return { x: h.x, y: walkable(this.map, h.cell.x, Math.ceil(y)) ? y : h.y };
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
    cam.setZoom(RES).setBounds(0, -110, MAP_W * CELL, (under ? MINE_H : MAP_H) * CELL + 300).setBackgroundColor(under ? 0x0c0b10 : C.night);
    cam.startFollow(this.party[0].box, true, 0.14, 0.14, 0, -30);
    cam.fadeIn(180, 16, 31, 36);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.aim(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown && this.retarget <= 0) this.aim(p); });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { 
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (e.repeat || !['Space', 'Enter', 'KeyE'].includes(e.code)) return;
      if (this.hud.talking) this.hud.next();
      else if (!this.hud.blocked) this.greet(this.nearby());
    });
    this.input.keyboard?.on('keyup', (e: KeyboardEvent) => this.keys.delete(e.code));
    const save = () => this.save();
    const blur = () => this.keys.clear();
    document.addEventListener('visibilitychange', save);
    window.addEventListener('blur', blur);
    this.events.once('shutdown', () => { document.removeEventListener('visibilitychange', save); window.removeEventListener('blur', blur); });

    this.scene.launch('hud');
    this.time.delayedCall(60, () => {
      if (!j.story?.queue.length) this.hud.announce(REGIONS[this.region].name, REGIONS[this.region].hint);
      if (data.trade) this.hud.openTrade(data.trade, () => { this.save(); this.scene.restart({}); });
    });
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
      if (b.kind === 'mine') text(this, (b.x + b.w / 2) * CELL, (b.y + b.h) * CELL + 14, 'Vieille mine', 24, T.parchment, { stroke: '#1a1216', strokeThickness: 7 }).setOrigin(0.5).setDepth(1);
      const key = b.kind === 'auberge' ? 'auberge-carte' : b.kind === 'maison' ? `maison-${house++ % 2}` : b.kind;
      this.add.image((b.x + b.w / 2) * CELL, (b.y + b.h) * CELL, key).setOrigin(0.5, 1).setScale(SCALE).setDepth((b.y + b.h) * CELL - 30);
    }
    text(this, (INN_DOOR.x + 1) * CELL, (INN_DOOR.y + 1) * CELL + 18, 'Auberge', 24, T.parchment, { stroke: '#1a1216', strokeThickness: 7 }).setOrigin(0.5).setDepth(1);
  }

  // ---------- Histoire ----------

  /** Pose les personnages, les lieux et la barrière selon l'étape de l'histoire. */
  private cast() {
    for (const o of this.storyLayer) { this.tweens.killTweensOf(o); o.destroy(); }
    this.storyLayer = []; this.people = []; this.spots = [];
    const c = castOf(travel.journey!);
    const wanted = goals(c);
    const same = (list: Point[], p: Point) => list.some((w) => w.x === p.x && w.y === p.y);
    const isGoal = (p: Point) => same(wanted, p);
    const j = travel.journey!;
    const under = this.zone === 'mine';
    const side = [...sideOffers(j), ...sideGoals(j, MOTHER)];
    const keep = <O extends Phaser.GameObjects.GameObject>(o: O) => { this.storyLayer.push(o); return o; };
    const bob = (o: Phaser.GameObjects.Image) => { if (!calm) this.tweens.add({ targets: o, y: o.y - 10, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); return o; };
    for (const npc of npcs(c)) {
      const { x, y } = npc.pos;
      const a = this.actor(npcKey(this, npc.id, c.race), x, y, 2.7);
      a.box.setDepth(at(y));
      keep(a.box);
      keep(text(this, at(x), at(y) + 34, npc.name, 21, T.parchment, { stroke: '#1a1216', strokeThickness: 7 }).setOrigin(0.5).setDepth(at(y) + 1));
      const mark = keep(bob(this.add.image(at(x), at(y) - 82, isGoal(npc.pos) ? 'indice' : 'indice-bleu').setScale(3).setDepth(1e5)));
      mark.setVisible(isGoal(npc.pos) || same(side, npc.pos));
      this.people.push({ npc, mark });
    }
    if (same(side, INN_DOOR)) keep(bob(this.add.image((INN_DOOR.x + 1) * CELL, at(INN_DOOR.y) - 130, 'indice-bleu').setScale(3).setDepth(1e5)));
    for (const place of [...places(c), ...sidePlaces(j)]) {
      if (place.id === 'chef') { this.chief(keep, place); continue; }
      const key = place.id === 'panier' ? 'panier' : place.id === 'taniere' ? 'indice-bleu' : 'indice';
      const img = keep(bob(this.add.image(at(place.pos.x), at(place.pos.y), key).setScale(3.4).setDepth(at(place.pos.y))));
      this.spots.push({ place, img });
    }
    if (under) {
      const m = c.story.mine;
      if (!gatesOpen(m)) for (const g of GATES) keep(this.add.image((g.x + 1) * CELL, (g.y + 1) * CELL, 'grille').setOrigin(0.5, 1).setScale(SCALE).setDepth(at(g.y)));
      for (const l of LEVERS) if (m?.levers.includes(l.id)) keep(this.add.image(at(l.pos.x), at(l.pos.y) + 16, 'levier-bas').setOrigin(0.5, 1).setScale(2.9).setDepth(at(l.pos.y)));
      for (const x of CHESTS) if (m?.chests.includes(x.id)) keep(this.add.image(at(x.pos.x), at(x.pos.y) + 16, 'coffre-ouvert').setOrigin(0.5, 1).setScale(2.9).setDepth(at(x.pos.y)));
      return;
    }
    if (bridgeClosed(c.story)) {
      const row = this.map.tiles[BRIDGE_ROW];
      const xs = row.map((_, x) => x).filter((x) => worldMap().tiles[BRIDGE_ROW][x] === 'pont');
      keep(this.add.image(((xs[0] + xs[xs.length - 1] + 1) / 2) * CELL, (BRIDGE_ROW + 1) * CELL - 6, 'barriere').setOrigin(0.5, 1).setScale(SCALE).setDepth((BRIDGE_ROW + 1) * CELL));
    }
  }

  /** Le chef attend au fond de sa salle, visible de loin. */
  private chief(keep: <O extends Phaser.GameObjects.GameObject>(o: O) => O, place: Place) {
    const a = this.actor('chef', place.pos.x, place.pos.y, 3.8);
    a.box.setDepth(at(place.pos.y));
    keep(a.box);
    keep(text(this, at(place.pos.x), at(place.pos.y) + 38, 'Mercadier', 23, T.redLight, { stroke: '#1a1216', strokeThickness: 7 }).setOrigin(0.5).setDepth(at(place.pos.y) + 1));
    this.spots.push({ place, img: a.sprite });
  }

  private nearby(): Npc | null {
    const h = this.world.hero;
    const list = this.people.map((p) => p.npc).filter((n) => Math.hypot(n.pos.x - h.x, n.pos.y - h.y) < 1.9);
    return list.sort((a, b) => Math.hypot(a.pos.x - h.x, a.pos.y - h.y) - Math.hypot(b.pos.x - h.x, b.pos.y - h.y))[0] ?? null;
  }

  private greet(npc: Npc | null) {
    if (!npc || this.leaving) return;
    this.meeting = null;
    this.world.hero.path = [];
    this.marker.setVisible(false);
    const j = travel.journey!;
    if (npc.id === 'forge' || npc.id === 'marche' || npc.id === 'simples') {
      const quest = shopTalk(npc.id, j);
      if (quest) this.say(quest); else this.visit('commerce', { shop: npc.id });
      return;
    }
    const st = j.story!;
    if ((npc.id === 'barque' || npc.id === 'passeur') && stepOf(j, 'passeur') === DONE) { this.hud.openBoat(npc.id === 'passeur', () => this.sail(npc.id === 'passeur')); return; }
    const quest = npc.id === 'mere' ? (st.stage === 'maison' ? null : motherTalk(j))
      : npc.id === 'bergere' || (npc.id === 'passeur' && st.stage !== 'passeur') ? folkTalk(npc.id, j) : null;
    this.say(quest ?? talk(npc.id, castOf(j)));
  }

  /** La barque relie la rivière et le bourg, sans fatigue ni rencontre. */
  private sail(home: boolean) {
    const j = travel.journey!;
    this.leaving = true;
    const to = home ? BOAT : FERRY;
    j.pos = { x: to.x - 1, y: to.y };
    const r = regionAt(j.pos.y);
    if (!j.trip.regions.includes(r)) j.trip.regions.push(r);
    persistJourney();
    this.scene.restart({});
  }

  /** Entre dans la mine ou en sort. */
  private cross(to: Zone) {
    const j = travel.journey!;
    this.leaving = true;
    if (to === 'mine') { j.zone = 'mine'; j.pos = { ...MINE_START }; if (!j.story!.mine?.seen && !j.story!.queue.includes('entree-mine')) j.story!.queue.push('entree-mine'); enterRegion(j, 'mine'); }
    else { delete j.zone; j.pos = { ...MINE_OUT }; enterRegion(j, 'riviere'); }
    persistJourney();
    this.scene.restart({});
  }

  /** Ouvre un écran par-dessus la carte, mise en pause telle quelle. */
  visit(scene: 'commerce' | 'equipe', data: { shop?: ShopId }) {
    if (this.leaving) return;
    this.save();
    this.keys.clear();
    this.scene.launch(scene, { ...data, from: 'carte' });
    this.scene.setVisible(false, 'hud');
    this.scene.setVisible(false);
    this.scene.pause('hud');
    this.scene.pause();
  }
  /** Retour d'un de ces écrans. */
  back() {
    this.scene.resume('hud');
    this.scene.setVisible(true, 'hud');
    this.scene.setVisible(true);
    this.scene.resume();
    this.keys.clear();
    if (travel.journey!.story) this.cast();
    this.hud.draw();
  }

  /** Joue un dialogue, puis applique sa conséquence. */
  private say(id: DialogueId) {
    const j = travel.journey!;
    this.hud.play(dialogue(id, castOf(j)), castOf(j), () => {
      const out = finish(id, j.story!) ?? finishSide(id, j);
      storyGift(j, id);
      if (out?.type === 'rejoint') recruit(j, out.mate);
      persistJourney();
      if (out?.type === 'combat') { this.leave('combat', { mode: 'histoire', fight: out.fight }, true); return; }
      if (out?.type === 'auberge') { this.leave('auberge-menu', {}); return; }
      if (out?.type === 'pont' || out?.type === 'grilles') {
        // Le passage s'ouvre : on repart avec la nouvelle carte.
        this.save();
        this.hud.welcome = out.type === 'pont' ? ['Le pont est ouvert', 'La mine est juste en face'] : ['Les grilles sont levées', 'La voie du milieu est libre'];
        this.scene.restart({});
        return;
      }
      if (out?.type === 'coffre') {
        const got = openChest(j, out.id, Math.random);
        if (got) this.hud.announce('Coffre', `${got.text}${got.gear ? `\n${baseOf(got.gear).name}, ${RARITY[got.gear.rarity].toLowerCase()}` : ''}`);
      }
      if (out?.type === 'libre') {
        freeCaptive(j, out.id);
        const n = j.story!.mine!.free.length;
        this.hud.announce('Captif délivré', n < 3 ? `${n} sur 3, +20 expérience` : 'Tous libres : ils occuperont un garde du chef');
      }
      if (out?.type === 'commerce') { this.visit('commerce', { shop: out.shop }); return; }
      if (out?.type === 'metier') { this.hud.openTrade(out.trade, () => { this.save(); this.scene.restart({}); }); return; }
      if (out?.type === 'rejoint') {
        const mate = j.party[j.party.length - 1];
        // On repart avec le compagnon derrière soi et les bons monstres.
        this.save();
        this.scene.restart({});
        this.hud.welcome = [`${mate.name} t'accompagne`, 'Son niveau suit le tien'];
        return;
      }
      this.cast();
      this.hud.draw();
      if (id === 'intro') this.hud.firstHelp();
      if (out?.type === 'fin') { this.save(); this.hud.showEnding(); }
    });
  }

  /** Dialogues en attente, rencontres et lieux à portée. */
  private tellStory(): boolean {
    const j = travel.journey!;
    if (!j.story || this.hud.blocked) return false;
    if (j.story.queue.length) { this.world.hero.path = []; this.say(j.story.queue[0]); return true; }
    if (this.hud.adviseFatigue()) { this.world.hero.path = []; return true; }
    const h = this.world.hero;
    if (this.hushed && Math.hypot(h.x - this.hushed.x, h.y - this.hushed.y) > 2.5) this.hushed = null;
    if (!this.hushed) {
      const spot = this.spots.find((s) => Math.hypot(s.place.pos.x - h.x, s.place.pos.y - h.y) < 1.1);
      if (spot) { h.path = []; this.say(spot.place.dialogue); return true; }
    }
    if (this.meeting && Math.hypot(this.meeting.pos.x - h.x, this.meeting.pos.y - h.y) < 1.5) { this.greet(this.meeting); return true; }
    return false;
  }

  /** Flèches au bord de l'écran vers les objectifs hors champ. */
  private guide() {
    const j = travel.journey!;
    if (!j.story) return;
    const v = this.cameras.main.worldView;
    const to = (p: Point) => ({ x: at(p.x) - v.x, y: at(p.y) - v.y });
    this.hud.arrows(goals(castOf(j)).map(to), sideGoals(j, MOTHER).map(to));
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
    const cell = { x: Math.floor(w.x / CELL), y: Math.floor(w.y / CELL) };
    // Un personnage se touche sur tout son corps, qui dépasse de sa case vers le haut.
    const met = this.people.find(({ npc: { pos } }) => Math.abs(w.x - at(pos.x)) < 44 && w.y > at(pos.y) - 74 && w.y < at(pos.y) + 46);
    this.meeting = met?.npc ?? null;
    const goal = this.world.goTo(met ? met.npc.pos : cell);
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
        this.meeting = null;
        if (this.marker.visible) { this.world.stop(); this.marker.setVisible(false); }
        this.world.walk(dx, dy);
      }
      for (const e of this.world.update(dt)) {
        if (e.type === 'combat') { this.leave('combat', { mode: 'voyage', spawnId: e.spawn.id }, true); return; }
        if (e.type === 'auberge') {
          const hello = innTalk(travel.journey!);
          if (!hello) { this.leave('auberge-menu', {}); return; }
          this.marker.setVisible(false);
          this.say(hello);
          return;
        }
        if (e.type === 'passage') {
          const s = travel.journey!.story;
          this.marker.setVisible(false);
          if (e.to === 'pays' || (s && reached(s, 'mine'))) { this.cross(e.to); return; }
          this.hud.announce('Vieille mine', "L'entrée est bouchée");
        }
        if (e.type === 'recolte') this.collect(e.nodeId);
      }
      this.tellStory();
      if (this.leaving) return;
    }
    this.place(dt);
    this.cull(dt);
    this.guide();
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
      const t = text(this, img.x, img.y - 50, `+${got.n} ${ITEMS[got.item].name}${got.silver ? `\n+1 ${ITEMS.argent.name}` : ''}`, 30, T.green, { stroke: '#1a1216', strokeThickness: 8 }).setOrigin(0.5).setDepth(1e6);
      this.tweens.add({ targets: t, y: t.y - 70, alpha: { from: 1, to: 0 }, ease: 'Cubic.in', duration: 1300, onComplete: () => t.destroy() });
      this.tweens.killTweensOf(img);
      img.destroy();
      this.nodes.delete(nodeId);
    }
    this.save();
    if (j.story) this.cast();
    this.hud.draw();
  }

  private crossRegion() {
    const c = this.world.hero.cell;
    const r = regionAt(c.y, this.zone);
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
    this.halo?.setPosition(at(h.x), at(h.y));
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
