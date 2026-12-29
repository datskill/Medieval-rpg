import Phaser from 'phaser';
import {
  baseOf, BASES, baseText, BATCH, BONUS_IDS, bonusText, canWear, gearText, gearValue, PRICE, RARITY, REMEDIES, REMEDY_IDS, TIER_LEVEL, UNIQUE, usefulBonuses, type Cost, type GearBase, type Material,
} from '../engine/gear';
import { ITEMS } from '../engine/map';
import { lesson, lessonBase, shopEvent, stepOf } from '../engine/side';
import { SHOPS, type ShopId } from '../engine/story';
import {
  allGear, bestFor, brew, buyGear, buyMaterial, buyPrice, canPay, compare, craft, craftQuote, extraRemedyChance, levelFits, owned, sellGear, sellMaterial, sellPrice, topRarity, upgrade, upgradeChance, upgradeQuote,
  type Quote,
} from '../engine/town';
import type { BonusId, Gear, Rarity } from '../engine/types';
import { npcKey } from '../heroart';
import { drawIcon, drawRows, heroTabs, RARITY_TEXT, tabs, type Row } from '../panels';
import { iconKey } from '../icons';
import { persistJourney, travel } from '../store';
import { Button, C, frame, modal, setupCamera, T, text, W } from '../ui';
import type { Carte } from './Carte';

type Put = <O extends Phaser.GameObjects.GameObject>(o: O) => O;
const TITLE: Record<ShopId, string> = { forge: 'La forge', marche: "L'étal d'Estève", simples: 'Le jardin des simples' };
/** Noms courts, pour que les coûts tiennent sur une ligne. */
const SHORT: Record<Material, string> = { sauge: 'Sauge', racine: 'Racine', vase: 'Fleur', fer: 'Fer', peau: 'Peau', croc: 'Croc', etoffe: 'Étoffe', perle: 'Perle', argent: 'Argent', larme: 'Larme' };
const pct = (n: number) => `${Math.round(n * 100)} %`;

/** Forge, marché et herboristerie du bourg. */
export class Commerce extends Phaser.Scene {
  private shop: ShopId = 'forge';
  private tab = '';
  private who = 0;
  private page = 0;
  private layer!: Phaser.GameObjects.Container;
  private box: Phaser.GameObjects.Container | null = null;

  constructor() { super('commerce'); }

  create(data: { shop: ShopId }) {
    setupCamera(this);
    this.shop = data.shop;
    this.tab = { forge: 'fabriquer', marche: 'acheter', simples: '' }[data.shop];
    this.page = 0; this.box = null;
    const step = stepOf(travel.journey!, 'forge');
    if (data.shop === 'forge' && step === 2) this.who = 0;
    if (data.shop === 'forge' && step === 3) this.tab = 'ameliorer';
    this.who = Math.min(this.who, travel.journey!.party.length - 1);
    this.layer = this.add.container();
    this.draw();
  }

  private close() {
    persistJourney();
    (this.scene.get('carte') as Carte).back();
    this.scene.stop();
  }
  private refresh = () => { persistJourney(); this.draw(); };
  private turn = (n: number) => { this.page = n; this.draw(); };
  private shut = () => { this.box?.destroy(); this.box = null; this.refresh(); };

  private draw() {
    const j = travel.journey!;
    const L = this.layer;
    L.removeAll(true);
    const put: Put = (o) => { L.add(o); return o; };
    const g = put(this.add.graphics());
    frame(g, 20, 14, 116, 122, C.panel, C.ink);
    put(this.add.image(78, 74, npcKey(this, this.shop)).setScale(4));
    put(text(this, 152, 16, TITLE[this.shop], 40, T.gold));
    put(text(this, 152, 64, SHOPS.find((s) => s.id === this.shop)!.name, 26, T.dim));
    put(this.add.image(170, 116, iconKey('denier')).setDisplaySize(36, 36));
    put(text(this, 196, 100, `${j.coins} deniers`, 26));
    put(new Button(this, W - 180, 14, 160, 68, () => this.close(), 28)).set({ title: 'Partir', tone: 'red' });
    if (this.shop === 'forge') this.drawForge(put);
    else if (this.shop === 'marche') this.drawMarket(put);
    else this.drawGarden(put);
  }

  /** Consigne de la leçon en cours. Renvoie la place qu'elle prend. */
  private hint(put: Put, y: number): number {
    const line = lesson(travel.journey!, this.shop);
    if (!line) return 0;
    const g = put(this.add.graphics());
    frame(g, 20, y, W - 40, 84, 0x14282e, 0x6fb8f0, 4);
    put(this.add.image(54, y + 42, 'indice-bleu').setScale(2.6));
    put(text(this, 88, y + 42, line, 24, T.parchment, { wordWrap: { width: W - 134 }, lineSpacing: -5 }).setOrigin(0, 0.5));
    return 92;
  }

  private costText(cost: Cost, coins = 0): string {
    const j = travel.journey!;
    const list = (Object.entries(cost) as [Material, number][]).map(([m, n]) => `${SHORT[m]} ${owned(j, m)}/${n}`);
    if (coins) list.push(`${coins} d.`);
    return list.join(', ');
  }

  // ---------- Forge ----------

  private drawForge(put: Put) {
    const j = travel.journey!;
    tabs(this, put, [{ id: 'fabriquer', name: 'Fabriquer' }, { id: 'ameliorer', name: 'Améliorer' }], this.tab, 150, (t) => { this.tab = t; this.page = 0; this.draw(); });
    if (this.tab === 'fabriquer') {
      heroTabs(this, put, j.party, this.who, 228, (i) => { this.who = i; this.page = 0; this.draw(); });
      const h = j.party[this.who];
      const order = { arme: 0, tenue: 1, accessoire: 2 };
      const learning = stepOf(j, 'forge') === 2 ? lessonBase(j) : null;
      const first = (b: GearBase) => (b.id === learning ? 0 : 1);
      const rows = BASES.filter((b) => canWear(h, b)).sort((a, b) => first(a) - first(b) || order[a.slot] - order[b.slot] || a.tier - b.tier).map((b): Row => {
        const fits = levelFits(j, b), q = craftQuote(b, 0), ok = canPay(j, q.cost, q.coins);
        return {
          icon: b.icon, title: b.name, sub: baseText(b), selected: b.id === learning, note: fits ? this.costText(q.cost, q.coins) : `Demande le niveau ${TIER_LEVEL[b.tier]}`, noteColor: fits && ok ? T.green : T.redLight,
          buttons: [{ title: 'Choisir', enabled: fits, go: () => this.openCraft(b, 0, []) }],
        };
      });
      const dy = this.hint(put, 372);
      drawRows(this, put, rows, 372 + dy, dy ? 6 : 7, this.page, this.turn, '');
      return;
    }
    const learning = stepOf(j, 'forge') === 3;
    const ready = (x: Gear) => { const q = upgradeQuote(x); return canPay(j, q.cost, q.coins); };
    // Ce qu'on peut améliorer tout de suite passe en premier.
    const rows = allGear(j).filter((x) => x.gear.rarity < 2).sort((a, b) => Number(ready(b.gear)) - Number(ready(a.gear))).map(({ gear, owner }): Row => {
      const q = upgradeQuote(gear);
      return {
        icon: baseOf(gear).icon, rarity: gear.rarity, title: baseOf(gear).name, selected: learning && ready(gear), sub: `${owner ? `Porté par ${owner.name}` : 'Dans le sac'}. ${gearText(gear)}`,
        note: this.costText(q.cost, q.coins), noteColor: canPay(j, q.cost, q.coins) ? T.green : T.redLight,
        buttons: [{ title: 'Améliorer', enabled: canPay(j, q.cost, q.coins), go: () => this.openUpgrade(gear, null) }],
      };
    });
    const dy = this.hint(put, 236);
    drawRows(this, put, rows, 236 + dy, dy ? 7 : 8, this.page, this.turn, "Rien à améliorer : tout est déjà rare, ou tu n'as pas d'équipement.");
  }

  /** Grille de bonus à cocher. */
  private bonusGrid(box: Phaser.GameObjects.Container, y: number, tier: number, picked: BonusId[], locked: BonusId[], max: number, pool: BonusId[], toggle: (b: BonusId) => void) {
    pool.forEach((b, i) => {
      const have = locked.includes(b), on = picked.includes(b);
      box.add(new Button(this, 56 + (i % 2) * 308, y + Math.floor(i / 2) * 70, 300, 62, () => toggle(b), 26)
        .set({ title: have ? `${bonusText(b, tier)} (acquis)` : bonusText(b, tier), selected: on, tone: on ? 'parchment' : 'dark', enabled: !have && max > 0 }));
    });
  }

  private quote(box: Phaser.GameObjects.Container, y: number, q: Quote) {
    const j = travel.journey!;
    const entries = Object.entries(q.cost) as [Material, number][];
    const w = 616 / (entries.length + 1);
    entries.forEach(([m, n], i) => {
      box.add(this.add.image(78 + i * w, y + 24, iconKey(m)).setDisplaySize(48, 48));
      box.add(text(this, 108 + i * w, y + 8, `${owned(j, m)}/${n}`, 28, owned(j, m) >= n ? T.green : T.redLight));
    });
    const x = 78 + entries.length * w;
    box.add(this.add.image(x, y + 24, iconKey('denier')).setDisplaySize(44, 44));
    box.add(text(this, x + 30, y + 8, `${j.coins}/${q.coins}`, 28, j.coins >= q.coins ? T.green : T.redLight));
  }

  private openCraft(b: GearBase, rarity: Rarity, picks: BonusId[]) {
    this.box?.destroy();
    const j = travel.journey!;
    const h = j.party[this.who];
    const { box, top } = modal(this, 1090, b.name);
    this.box = box;
    const g = this.add.graphics();
    box.add(g);
    const put: Put = (o) => { box.add(o); return o; };
    drawIcon(this, put, g, b.icon, 104, top + 146, 84, rarity);
    put(text(this, 170, top + 104, baseText(b), 28));
    // Seulement les bonus qui servent à ce personnage.
    const pool = usefulBonuses(h.classId);
    const now: Gear = { uid: '', base: b.id, rarity, bonuses: picks };
    const d = compare(h, now);
    put(text(this, 170, top + 142, `Pour ${h.name} : ${d.text}`, 24, d.score > 0 ? T.green : d.score < 0 ? T.redLight : T.dim, { wordWrap: { width: 480 } }));
    ([0, 1, 2] as Rarity[]).forEach((r) => put(new Button(this, 56 + r * 205, top + 220, 198, 84, () => this.openCraft(b, r, picks.slice(0, r)), 27))
      
      .set({ title: RARITY[r], enabled: r <= topRarity(j), sub: r > topRarity(j) ? 'savoir perdu' : r ? `${r} bonus au choix` : 'sans bonus', selected: r === rarity, tone: r === rarity ? 'parchment' : 'dark' }));
    put(text(this, 60, top + 322, rarity ? `Bonus choisis : ${picks.length} sur ${rarity}` : "Peu commun : un éclat d'argent, un bonus", 26, picks.length === rarity ? T.gold : T.redLight));
    this.bonusGrid(box, top + 362, b.tier, picks, [], rarity, pool, (id) => {
      const next = picks.includes(id) ? picks.filter((x) => x !== id) : [...picks, id].slice(-rarity);
      this.openCraft(b, rarity, next);
    });
    const q = craftQuote(b, rarity);
    put(text(this, 60, top + 654, 'Coût, sac et coffre compris', 26, T.gold));
    this.quote(box, top + 692, q);
    const luck = upgradeChance(j, b);
    put(text(this, 60, top + 764, luck
      ? `${b.metal ? 'Savoir-faire des nains' : 'Doigts fins des lutins'} : ${pct(luck)} de chances ${rarity < topRarity(j) ? "d'obtenir la rareté au-dessus" : "d'économiser la moitié des matériaux"}.`
      : `${b.metal ? 'Un nain' : 'Un lutin'} dans l'équipe donnerait une chance d'obtenir mieux.`, 24, luck ? T.green : T.dim, { wordWrap: { width: 600 } }));
    const ready = picks.length === rarity && canPay(j, q.cost, q.coins);
    put(new Button(this, 60, top + 862, 600, 96, () => {
      const made = craft(j, b.id, rarity, picks, Math.random, pool);
      if (made) { shopEvent(j, 'fabrique'); if (made.gear.rarity) shopEvent(j, 'peuCommun'); }
      if (made) this.showCrafted(made.gear, made.lucky);
    }, 34)).set({ title: 'Fabriquer', sub: picks.length < rarity ? 'Choisis tes bonus' : ready ? 'Toujours réussi' : 'Il manque quelque chose', tone: 'red', enabled: ready });
    put(new Button(this, 230, top + 980, 260, 78, this.shut, 28)).set({ title: 'Annuler', tone: 'dark' });
  }

  private showCrafted(gear: Gear, lucky: 'rarete' | 'economie' | null) {
    this.box?.destroy();
    persistJourney();
    const j = travel.journey!;
    const best = bestFor(j, gear);
    this.draw();
    const { box, top } = modal(this, 560, baseOf(gear).name);
    this.box = box;
    const g = this.add.graphics();
    box.add(g);
    drawIcon(this, (o) => { box.add(o); return o; }, g, baseOf(gear).icon, W / 2, top + 156, 104, gear.rarity);
    box.add(text(this, W / 2, top + 226, RARITY[gear.rarity], 30, RARITY_TEXT[gear.rarity]).setOrigin(0.5, 0));
    box.add(text(this, W / 2, top + 266, gearText(gear), 26, T.parchment, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0));
    if (lucky) box.add(text(this, W / 2, top + 334, lucky === 'rarete' ? 'Un coup de maître : la rareté au-dessus, avec un bonus en plus !' : 'Un coup de maître : la moitié des matériaux est revenue au coffre.', 26, T.gold, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 60, top + 442, 292, 84, this.shut, 28).set({ title: 'Continuer', tone: 'dark' }));
    box.add(new Button(this, 368, top + 442, 292, 84, () => { this.shut(); this.scene.start('equipe', { from: 'carte' }); }, 28).set({ title: 'Équiper', sub: best ? `idéal pour ${best.hero.name}` : '', tone: 'red' }));
  }

  private openUpgrade(gear: Gear, pick: BonusId | null) {
    this.box?.destroy();
    const j = travel.journey!;
    const b = baseOf(gear), q = upgradeQuote(gear);
    const owner = allGear(j).find((x) => x.gear.uid === gear.uid)?.owner;
    const trade = b.trade ?? owner?.classId;
    const pool = trade ? BONUS_IDS.filter((x) => usefulBonuses(trade).includes(x) || gear.bonuses.includes(x)) : BONUS_IDS;
    const { box, top } = modal(this, 850, `Améliorer : ${b.name}`);
    this.box = box;
    box.add(text(this, W / 2, top + 100, `${RARITY[gear.rarity]} vers ${RARITY[gear.rarity + 1].toLowerCase()}. Choisis le nouveau bonus.`, 27, T.parchment).setOrigin(0.5, 0));
    this.bonusGrid(box, top + 156, b.tier, pick ? [pick] : [], gear.bonuses, 1, pool, (id) => this.openUpgrade(gear, id));
    box.add(text(this, 60, top + 454, 'Coût, sac et coffre compris', 26, T.gold));
    this.quote(box, top + 492, q);
    box.add(new Button(this, 60, top + 612, 600, 96, () => { if (pick && upgrade(j, gear.uid, pick)) { shopEvent(j, 'peuCommun'); this.showCrafted(gear, null); } }, 34)
      .set({ title: 'Améliorer', sub: pick ? '' : 'Choisis un bonus', tone: 'red', enabled: !!pick && canPay(j, q.cost, q.coins) }));
    box.add(new Button(this, 230, top + 736, 260, 78, this.shut, 28).set({ title: 'Annuler', tone: 'dark' }));
  }

  // ---------- Marché ----------

  private drawMarket(put: Put) {
    const j = travel.journey!;
    tabs(this, put, [{ id: 'acheter', name: 'Acheter' }, { id: 'vendre', name: 'Vendre' }], this.tab, 150, (t) => { this.tab = t; this.page = 0; this.draw(); });
    const gearRow = (x: Gear, buttons: Row['buttons']): Row => {
      const best = bestFor(j, x);
      return {
        icon: baseOf(x).icon, rarity: x.rarity, title: baseOf(x).name, sub: gearText(x), buttons,
        note: best ? `${best.hero.name} : ${best.delta.text}` : "Personne dans l'équipe ne peut le porter", noteColor: best && best.delta.score > 0 ? T.green : T.dim,
      };
    };
    let rows: Row[];
    if (this.tab === 'acheter') {
      rows = [
        ...j.stall.gear.map((x) => {
          const p = buyPrice(j, gearValue(x));
          return gearRow(x, [{ title: 'Acheter', sub: `${p} d.`, enabled: j.coins >= p, go: () => { if (buyGear(j, x.uid)) shopEvent(j, 'commerce'); this.refresh(); } }]);
        }),
        ...(Object.entries(j.stall.goods) as [Material, number][]).map(([m, n]): Row => {
          const p = buyPrice(j, PRICE[m]);
          return { icon: m, title: ITEMS[m].name, sub: `${n} en stock, tu en as ${owned(j, m)}`, buttons: [{ title: 'Acheter', sub: `${p} d.`, enabled: j.coins >= p, go: () => { if (buyMaterial(j, m)) shopEvent(j, 'commerce'); this.refresh(); } }] };
        }),
      ];
    } else {
      rows = [
        ...j.gear.map((x) => gearRow(x, [{ title: 'Vendre', sub: `${sellPrice(j, gearValue(x))} d.`, tone: 'dark', go: () => { if (sellGear(j, x.uid)) shopEvent(j, 'commerce'); this.refresh(); } }])),
        ...(Object.entries(j.bag) as [Material, number][]).filter(([m]) => !UNIQUE.has(m)).map(([m, n]): Row => {
          const p = sellPrice(j, PRICE[m]);
          return {
            icon: m, title: `${ITEMS[m].name} x${n}`, sub: ITEMS[m].text,
            buttons: [{ title: 'Un', sub: `${p} d.`, tone: 'dark', go: () => { if (sellMaterial(j, m)) shopEvent(j, 'commerce'); this.refresh(); } }, { title: 'Tout', sub: `${p * n} d.`, tone: 'dark', go: () => { if (sellMaterial(j, m, n)) shopEvent(j, 'commerce'); this.refresh(); } }],
          };
        }),
      ];
    }
    const dy = this.hint(put, 236);
    drawRows(this, put, rows, 236 + dy, dy ? 6 : 7, this.page, this.turn, this.tab === 'acheter' ? "L'étal est vide. Il sera regarni après une nuit à l'auberge." : 'Rien à vendre dans le sac.');
    const human = j.party.some((h) => h.race === 'humain');
    put(text(this, W / 2, 1112, human ? "Un humain dans l'équipe : achats et ventes à meilleur prix." : "L'étal change après chaque nuit à l'auberge.", 23, human ? T.green : T.dim).setOrigin(0.5, 0));
  }

  // ---------- Herboristerie ----------

  private drawGarden(put: Put) {
    const j = travel.journey!;
    const rows = REMEDY_IDS.map((id): Row => {
      const r = REMEDIES[id], ok = canPay(j, r.cost);
      return {
        icon: id, title: `${r.name}   (tu en as ${j.remedies[id] ?? 0})`, sub: r.text, note: this.costText(r.cost), noteColor: ok ? T.green : T.redLight,
        buttons: [{ title: 'Préparer', sub: `x${BATCH}`, enabled: ok, go: () => { const n = brew(j, id, Math.random); if (n) shopEvent(j, 'remede'); this.refresh(); if (n > BATCH) this.cheer(); } }],
      };
    });
    const dy = this.hint(put, 160);
    drawRows(this, put, rows, 170 + dy, 4, 0, () => {}, '');
    const luck = extraRemedyChance(j);
    put(text(this, W / 2, 650 + dy, `Les remèdes s'utilisent en combat : trois au plus, et chacun prend l'action d'un personnage.\n\n${luck ? `Un sang-fée dans l'équipe : ${pct(luck)} de chances d'en obtenir un de plus.` : "Un sang-fée dans l'équipe donnerait une chance d'en obtenir un de plus."}`, 26, T.dim, { align: 'center', wordWrap: { width: 600 } }).setOrigin(0.5, 0));
  }

  private cheer() {
    const t = text(this, W / 2, 610, 'Un remède de plus !', 40, T.green, { stroke: '#1a1216', strokeThickness: 10 }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: 540, alpha: { from: 1, to: 0 }, ease: 'Cubic.in', duration: 1300, onComplete: () => t.destroy() });
  }
}
