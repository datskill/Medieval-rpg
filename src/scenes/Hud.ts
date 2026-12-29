import Phaser from 'phaser';
import { heroKey, npcKey } from '../heroart';
import { iconKey } from '../icons';
import {
  camp, campBlocker, eat, fatiguePenalty, levelFor, maxHpOf, mealBlocker, mealCost, outfit, pendingLevels, RULES, type Journey,
} from '../engine/journey';
import { castOf } from '../engine/cast';
import { CLASSES, className } from '../engine/data';
import { casesDone, chained, isChoice, MATES, objective, reached, SHOPS, tradeChosen, type Beat, type Cast, type Line } from '../engine/story';
import type { ClassId, Stat } from '../engine/types';
import { affinity, heroMaxHp, learnTrade } from '../engine/progression';
import { markTravelHelpSeen, persistJourney, travel, travelHelpSeen } from '../store';
import { Button, C, frame, H, helpModal, hpBar, modal, RES, STORY_HELP, T, text, TRAVEL_HELP, W } from '../ui';

import { activeSides, DONE, SIDE, sideStep, stepOf } from '../engine/side';
import type { Carte } from './Carte';

const OTHERS: Record<string, string> = {
  passeur: 'Barral', bergere: 'Sancie', azalais: 'Azalaïs', chef: 'Mercadier',
  'captif-a': 'Guilhem', 'captif-b': 'Raimonde', 'captif-c': 'Jaumet', 'libre-a': 'Guilhem', 'libre-b': 'Raimonde', 'libre-c': 'Jaumet',
};

/** Interface posée sur la carte : état de l'équipe, sac, repos. */
export class Hud extends Phaser.Scene {
  private layer!: Phaser.GameObjects.Container;
  private banner: Phaser.GameObjects.Container | null = null;
  private open: Phaser.GameObjects.Container | null = null;

  private talk: { beats: Beat[]; i: number; cast: Cast; done: () => void } | null = null;
  private guides: Phaser.GameObjects.Graphics | null = null;
  /** Annonce à faire au prochain affichage de la carte. */
  welcome: [string, string] | null = null;

  constructor() { super('hud'); }

  get talking() { return !!this.talk; }

  /** Une fenêtre est ouverte : la carte se met en pause. */
  get blocked() { return !!this.open; }

  create() {
    this.cameras.main.setZoom(RES).centerOn(W / 2, H / 2);
    this.open = null; this.banner = null; this.talk = null;
    this.guides = this.add.graphics();
    this.layer = this.add.container();
    this.draw();
    // Pendant le prologue, l'histoire passe avant l'aide.
    if (!travelHelpSeen() && !travel.journey!.story) this.openHelp();
    if (this.welcome) { const w = this.welcome; this.welcome = null; this.time.delayedCall(90, () => this.announce(...w)); }
  }

  draw() {
    const j = travel.journey!;
    const L = this.layer;
    L.removeAll(true);
    const g = this.add.graphics();
    L.add(g);
    const put = <O extends Phaser.GameObjects.GameObject>(o: O) => { L.add(o); return o; };

    // Fonds cliquables : toucher l'interface ne déplace pas l'équipe.
    put(this.add.rectangle(0, 0, W, 84, 0x0b171b, 0.88).setOrigin(0).setInteractive());
    put(this.add.rectangle(0, 1112, W, 168, 0x0b171b, 0.94).setOrigin(0).setInteractive());
    L.sendToBack(g);
    L.bringToTop(g);

    const penalty = fatiguePenalty(j.fatigue);
    put(text(this, 18, 10, `Fatigue ${j.fatigue}`, 25, penalty ? T.redLight : T.parchment));
    g.fillStyle(0x1a1216).fillRect(16, 46, 236, 24).fillStyle(0x35565c).fillRect(20, 50, 228, 16);
    g.fillStyle(j.fatigue >= 75 ? C.red : j.fatigue >= 50 ? 0xc98a2b : C.lapis).fillRect(20, 50, Math.round(2.28 * j.fatigue), 16);
    g.fillStyle(C.parchment).fillRect(20 + 114, 48, 2, 20).fillRect(20 + 171, 48, 2, 20);
    put(this.add.zone(0, 0, 262, 84).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => { if (!this.open) this.explainFatigue(false); });
    put(this.add.image(284, 42, iconKey('denier')).setDisplaySize(40, 40));
    put(text(this, 310, 26, String(j.coins), 28));
    put(this.add.image(386, 42, iconKey('ration')).setDisplaySize(44, 44));
    put(text(this, 414, 26, String(j.rations), 28));
    put(new Button(this, 486, 10, 64, 64, () => this.openHelp(), 34)).set({ title: '?', tone: 'dark' });
    put(new Button(this, 560, 10, 148, 64, () => this.quit(), 27)).set({ title: 'Titre', tone: 'dark' });

    j.party.forEach((h, i) => {
      const x = 12 + i * 106;
      frame(g, x, 1126, 100, 142, C.panel, C.line);
      put(this.add.image(x + 50, 1186, heroKey(this, h)).setScale(3.4));
      put(hpBar(this, g, x + 9, 1238, 82, j.hp[h.id], maxHpOf(j, h), heroMaxHp(h)));
    });
    put(new Button(this, 442, 1126, 128, 142, () => { if (!this.open) (this.scene.get('carte') as Carte).visit('equipe', {}); }, 27, 'dessus')).set({ title: 'Sac', icon: iconKey('gilet') });
    put(new Button(this, 580, 1126, 128, 142, () => this.openRest(), 27, 'dessus')).set({ title: 'Repos', icon: iconKey('ration') });
    if (j.story) {
      frame(g, 12, 92, W - 24, 56, 0x0b171b, C.line);
      put(this.add.image(40, 120, 'indice').setScale(2.4));
      put(text(this, 66, 104, objective(castOf(j)), 24, T.parchment));
      put(text(this, W - 28, 104, 'Journal', 24, T.gold).setOrigin(1, 0));
      put(this.add.zone(12, 92, W - 24, 56).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => this.openJournal());
      const extra = activeSides(j)[0];
      if (extra) {
        frame(g, 12, 152, W - 24, 46, 0x0b171b, C.line);
        put(this.add.image(40, 175, 'indice-bleu').setScale(1.9));
        put(text(this, 66, 161, sideStep(j, extra), 22, T.dim));
        put(this.add.zone(12, 152, W - 24, 46).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => this.openJournal('secondaire'));
      }
    }
    if (pendingLevels(j)) {
      const t = put(text(this, W / 2, 1090, `Niveau ${levelFor(j.xp)} à valider à l'auberge`, 25, T.gold, { stroke: '#1a1216', strokeThickness: 8 }));
      t.setOrigin(0.5);
    }
  }

  announce(title: string, sub: string) {
    this.banner?.destroy();
    const box = this.add.container(0, travel.journey?.story ? (activeSides(travel.journey).length ? 108 : 60) : 0);
    box.add([
      text(this, W / 2, 138, title, 44, T.parchment, { stroke: '#1a1216', strokeThickness: 10 }).setOrigin(0.5),
      text(this, W / 2, 166, sub, 27, T.gold, { stroke: '#1a1216', strokeThickness: 8, align: 'center' }).setOrigin(0.5, 0),
    ]);
    this.banner = box;
    this.tweens.add({ targets: box, alpha: 0, delay: 2200, duration: 500, onComplete: () => { box.destroy(); if (this.banner === box) this.banner = null; } });
  }

  private quit() {
    if (this.open) return;
    persistJourney();
    this.scene.stop('carte');
    this.scene.start('titre');
  }

  /** Aide des déplacements, une seule fois, après l'introduction. */
  firstHelp() { if (!travelHelpSeen()) this.openHelp(); }

  /** Explique la fatigue après le premier combat, puis à la première alerte. Renvoie vrai si une fenêtre s'ouvre. */
  adviseFatigue(): boolean {
    const j = travel.journey!;
    const tips = (j.story!.tips ??= []);
    if (this.open || this.talk) return false;
    const tired = j.fatigue >= 50;
    if (tired ? tips.includes('epuise') : tips.includes('fatigue') || !j.trip.fights) return false;
    tips.push(tired ? 'epuise' : 'fatigue');
    if (tired && !tips.includes('fatigue')) tips.push('fatigue');
    persistJourney();
    this.explainFatigue(tired);
    return true;
  }

  /** Fiche de la fatigue, rouverte en touchant la jauge. */
  private explainFatigue(tired: boolean) {
    const j = travel.journey!;
    const { box, top } = modal(this, 950, tired ? "L'équipe est épuisée" : 'La fatigue');
    this.open = box;
    const g = this.add.graphics();
    box.add(g);
    const one = j.party.length === 1 && !!j.story;
    box.add(text(this, W / 2, top + 98, tired
      ? 'Les PV maximum ont baissé. Continuer devient risqué : il est temps de te reposer.'
      : `${one ? 'Tu es' : 'Ton équipe est'} à ${j.fatigue} sur 100. Trop haute, elle réduit les PV.`, 27, T.parchment, { align: 'center', wordWrap: { width: 590 } }).setOrigin(0.5, 0));
    const gain = j.drink === 'cervoise' ? RULES.fatigueFight - 2 : RULES.fatigueFight;
    const row = (y: number, a: string, b: string, col = T.parchment) => { box.add(text(this, 66, top + y, a, 26)); box.add(text(this, W - 66, top + y, b, 26, col).setOrigin(1, 0)); };
    box.add(text(this, 66, top + 178, 'Ce qui fatigue', 27, T.gold));
    row(214, 'Chaque combat', `+${gain}`, T.redLight);
    row(246, 'Entrer dans une nouvelle région', `+${RULES.fatigueRegion}`, T.redLight);
    row(278, 'Fuir', `+${RULES.fatigueFlee}`, T.redLight);
    box.add(text(this, 66, top + 330, 'Ce que ça coûte', 27, T.gold));
    row(366, 'À partir de 50', 'PV maximum -10 %', j.fatigue >= 50 && j.fatigue < 75 ? T.redLight : T.parchment);
    row(398, 'À partir de 75', 'PV maximum -25 %', j.fatigue >= 75 && j.fatigue < 100 ? T.redLight : T.parchment);
    row(430, 'À 100', 'PV maximum -40 %', j.fatigue >= 100 ? T.redLight : T.parchment);
    box.add(text(this, 66, top + 482, 'Se reposer', 27, T.gold));
    row(518, `Un repas (${RULES.mealsPerTrip} par sortie)`, `-${RULES.mealFatigue}`, T.green);
    row(550, 'Un bivouac (1 par sortie)', `-${RULES.campFatigue}, pas sous ${RULES.campFloor}`, T.green);
    row(582, "Une nuit à l'auberge", 'Remise à 0', T.green);
    box.add(text(this, W / 2, top + 636, "Dormir à l'auberge soigne aussi tout le monde et valide les niveaux gagnés.", 25, T.dim, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 60, top + 730, 600, 86, () => { this.close(); this.openRest(); }, 30).set({ title: 'Manger ou bivouaquer' }));
    box.add(new Button(this, 210, top + 838, 300, 84, this.close, 30).set({ title: 'Compris', tone: 'red' }));
  }

  private openHelp() {
    if (this.open) return;
    this.open = helpModal(this, () => { this.open = null; markTravelHelpSeen(); }, travel.journey!.story ? STORY_HELP : TRAVEL_HELP);
  }

  private close = () => { this.open?.destroy(); this.open = null; this.draw(); };

  private openRest() {
    if (this.open) return;
    const j = travel.journey!;
    const { box, top } = modal(this, 620, 'Se reposer');
    const cost = mealCost(j);
    const noMeal = mealBlocker(j), noCamp = campBlocker(j);
    box.add(text(this, W / 2, top + 92, `${j.rations} rations. Un repas en coûte ${cost} : une par personne,\ndeux pour un sang-de-géant.`, 25, T.dim, { align: 'center' }).setOrigin(0.5, 0));
    const done = (ok: boolean, title: string, sub: string) => { if (!ok) return; persistJourney(); this.close(); this.announce(title, sub); };
    const pct = (n: number) => `${Math.round(n * 100)} % des PV`;
    box.add(new Button(this, 60, top + 176, W - 120, 142, () => done(eat(j), 'Repas pris', `Fatigue ${j.fatigue}`), 32).set({
      title: `Manger (${RULES.mealsPerTrip - j.trip.meals} sur ${RULES.mealsPerTrip})`, icon: iconKey('ration'), enabled: !noMeal,
      sub: noMeal ?? `Rend ${pct(RULES.mealHeal)} et ${RULES.mealFatigue} de fatigue`,
    }));
    box.add(new Button(this, 60, top + 334, W - 120, 142, () => done(camp(j), 'Bivouac', `L'équipe repart. Fatigue ${j.fatigue}`), 32).set({
      title: 'Bivouaquer', icon: iconKey('rage'), enabled: !noCamp,
      sub: noCamp ?? `Rend ${pct(RULES.campHeal)} et ${RULES.campFatigue} de fatigue, sans descendre sous ${RULES.campFloor}. Une fois par sortie.`,
    }));
    box.add(new Button(this, 230, top + 508, 260, 80, this.close, 28).set({ title: 'Fermer', tone: 'red' }));
    this.open = box;
  }

  /** La barque du passeur, une fois sa quête finie. */
  openBoat(home: boolean, go: () => void) {
    if (this.open) return;
    const { box, top } = modal(this, 420, 'La barque de Barral');
    box.add(text(this, W / 2, top + 108, home ? '« Au bourg ? Monte. Et garde les mains dans la barque. »' : 'Remonter la rivière jusqu\'au pont. Aucune fatigue, aucune rencontre.', 28, T.parchment, { align: 'center', wordWrap: { width: W - 150 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 60, top + 212, 600, 88, () => { this.close(); go(); }, 32).set({ title: home ? 'Descendre au bourg' : "Aller jusqu'au pont" }));
    box.add(new Button(this, 210, top + 316, 300, 78, this.close, 28).set({ title: 'Rester ici', tone: 'red' }));
    this.open = box;
  }

  /** Bilan de fin de chapitre. */
  showEnding() {
    this.open?.destroy();
    const j = travel.journey!;
    const st = j.story!;
    const { box, top } = modal(this, 830, 'Fin du chapitre 1');
    this.open = box;
    box.add(text(this, W / 2, top + 96, 'Le Drac', 40, T.gold).setOrigin(0.5, 0));
    j.party.forEach((h, i) => box.add(this.add.image(W / 2 + (i - (j.party.length - 1) / 2) * 136, top + 228, heroKey(this, h)).setScale(5)));
    const rows: [string, string][] = [
      ['Niveau', String(levelFor(j.xp))], ['Nuits passées', String(j.nights)],
      ['Captifs délivrés de ta main', `${st.mine?.free.length ?? 0} sur 3`],
      ['Quêtes secondaires', `${SIDE.filter((q) => stepOf(j, q.shop) === DONE).length} sur ${SIDE.length}`],
      ['Coffres de la mine', `${st.mine?.chests.length ?? 0} sur 3`],
    ];
    rows.forEach(([a, b], i) => { box.add(text(this, 80, top + 326 + i * 44, a, 28)); box.add(text(this, W - 80, top + 326 + i * 44, b, 28, T.gold).setOrigin(1, 0)); });
    box.add(text(this, W / 2, top + 566, "La larme de drac ouvre la forge aux pièces rares. Tu peux continuer à explorer, finir tes quêtes et parler à Azalaïs.", 26, T.dim, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 160, top + 706, 400, 88, this.close, 32).set({ title: 'Continuer à jouer', tone: 'red' }));
  }

  // ---------- Objectifs ----------

  /** Flèches vers les points hors de l'écran, en coordonnées d'interface. */
  arrows(points: { x: number; y: number }[], side: { x: number; y: number }[] = []) {
    const g = this.guides;
    if (!g) return;
    g.clear();
    if (this.open) return;
    const top = 230, bottom = 1070, edge = 34;
    for (const p of [...side, ...points]) {
      const blue = side.includes(p);
      if (p.x > 0 && p.x < W && p.y > 150 && p.y < 1112) continue;
      const cx = W / 2, cy = 650, a = Math.atan2(p.y - cy, p.x - cx);
      const k = Math.min((W / 2 - edge) / Math.abs(Math.cos(a) || 1e-6), (bottom - top) / 2 / Math.abs(Math.sin(a) || 1e-6));
      const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
      const tri = (r: number, col: number) => g.fillStyle(col).fillTriangle(
        x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a + 2.4) * r, y + Math.sin(a + 2.4) * r, x + Math.cos(a - 2.4) * r, y + Math.sin(a - 2.4) * r);
      tri(blue ? 26 : 30, C.ink); tri(blue ? 17 : 21, blue ? 0x6fb8f0 : C.gold);
    }
  }

  private openJournal(tab: 'principale' | 'secondaire' = 'principale') {
    if (this.open) return;
    const j = travel.journey!;
    const c = castOf(j);
    const st = c.story;
    const past = st.stage !== 'panier' && st.stage !== 'consul';
    const lines: [string, string, string][] = [];
    lines.push(['La glaneuse', st.stage === 'panier' ? 'Azalaïs a disparu près de la forêt.' : "Son panier était couvert de vase, loin de l'eau.", st.stage === 'panier' ? T.gold : T.green]);
    if (past) lines.push(['Le métier', st.stage === 'metier' ? 'Quatre personnes du bourg peuvent te former.' : `Tu es ${className(j.party[0]).toLowerCase()}.`, st.stage === 'metier' ? T.gold : T.green]);
    const late = reached(st, 'passeur');
    if (late) lines.push(['Les trois indices', 'Des routiers enlèvent les gens et accusent le drac.', T.green]);
    else for (const m of MATES) {
      const s = st.cases[m.id];
      if (s !== 'attente') lines.push([`${m.caseName} (${m.name})`, s === 'faite' ? m.clue : `${m.task}.`, s === 'faite' ? T.green : T.gold]);
    }
    if (st.stage === 'lames') lines.push(['La mine', 'Les gardes du sentier savent où elle est.', T.gold]);
    if (late) lines.push(['Le pont', st.stage === 'passeur' ? 'Barral le tient fermé. Quelque chose sort de la rivière.' : 'Le neveu de Barral repose enfin. Le passage est libre.', st.stage === 'passeur' ? T.gold : T.green]);
    if (reached(st, 'mine')) lines.push(['La mine', st.stage === 'mine' ? `Captifs délivrés : ${3 - chained(c).length} sur 3. Leviers : ${st.mine?.levers.length ?? 0} sur 2.` : "Le chef est vaincu, les captifs sont rentrés. Azalaïs n'y était pas.", st.stage === 'mine' ? T.gold : T.green]);
    if (reached(st, 'drac')) lines.push(['Le drac', st.stage === 'drac' ? "Sous l'eau, il ne craint presque rien. À mi-vie, il en sort." : "Il gardait Azalaïs. Il n'était pas le seul, dit-elle.", st.stage === 'drac' ? T.gold : T.green]);
    if (reached(st, 'maison')) lines.push(['Azalaïs', st.stage === 'maison' ? 'Vivante, mais sans souvenir. Sa mère attend.' : 'Elle est à la ferme. Elle regarde souvent vers l\'est.', st.stage === 'maison' ? T.gold : T.green]);
    if (tab === 'secondaire') {
      lines.length = 0;
      for (const q of SIDE) {
        const step = stepOf(j, q.shop);
        if (step !== undefined) lines.push([q.name, step >= DONE ? q.done : `${q.steps[step]}.`, step >= DONE ? T.green : '#8cc4ff']);
      }
    }
    const h = 400 + Math.max(1, lines.length) * 104;
    const { box, top } = modal(this, h, 'Journal');
    (['principale', 'secondaire'] as const).forEach((id, i) => box.add(new Button(this, 60 + i * 304, top + 92, 296, 66, () => { this.open?.destroy(); this.open = null; this.openJournal(id); }, 27)
      .set({ title: id === 'principale' ? 'Histoire' : 'Secondaires', selected: id === tab, tone: id === tab ? 'parchment' : 'dark' })));
    box.add(text(this, W / 2, top + 176, tab === 'secondaire' ? (lines.length ? 'Facultatives, mais utiles' : 'Une étoile bleue signale une quête secondaire.')
      : `${objective(c)}${st.stage === 'enquetes' ? `\nIndices : ${casesDone(st)} sur 3` : ''}`, 25, T.parchment, { align: 'center', wordWrap: { width: W - 130 }, lineSpacing: -4 }).setOrigin(0.5, 0));
    lines.forEach(([title, body, col], i) => {
      box.add(text(this, 64, top + 246 + i * 104, title, 28, col));
      box.add(text(this, 64, top + 278 + i * 104, body, 24, T.parchment, { wordWrap: { width: W - 128 }, lineSpacing: -4 }));
    });
    box.add(new Button(this, 230, top + h - 110, 260, 80, this.close, 28).set({ title: 'Fermer', tone: 'red' }));
    this.open = box;
  }

  // ---------- Dialogues ----------

  play(beats: Beat[], cast: Cast, done: () => void) {
    this.open?.destroy();
    this.banner?.destroy(); this.banner = null;
    this.talk = { beats: [...beats], i: 0, cast, done };
    this.showBeat();
  }

  /** Avance d'une bulle, sauf devant une question. */
  next() {
    const t = this.talk;
    if (!t || isChoice(t.beats[t.i])) return;
    t.i++;
    this.showBeat();
  }

  /** Passe tout le reste ; une question reçoit sa première réponse, qui ne change que le ton. */
  private skip() { if (this.talk) { this.talk.i = this.talk.beats.length; this.showBeat(); } }

  private showBeat() {
    const t = this.talk!;
    this.open?.destroy();
    this.open = null;
    if (t.i >= t.beats.length) { this.talk = null; t.done(); return; }
    const beat = t.beats[t.i];
    const box = this.add.container(0, 0).setDepth(100);
    this.open = box;
    const shade = this.add.rectangle(0, 0, W, H, 0x060d10, 0.35).setOrigin(0).setInteractive();
    box.add(shade);
    if (isChoice(beat)) {
      // La dernière réplique reste visible au-dessus des réponses.
      const prev = t.beats.slice(0, t.i).reverse().find((b): b is Line => !isChoice(b));
      const top = H - 40 - beat.options.length * 104;
      if (prev) this.bubble(box, prev, top - 268, false);
      beat.options.forEach((o, i) => box.add(new Button(this, 24, top + i * 104, W - 48, 94, () => {
        t.beats.splice(t.i, 1, ...o.reply);
        this.showBeat();
      }, 29).set({ title: o.text })));
    } else {
      shade.on('pointerup', () => this.next());
      this.bubble(box, beat, H - 292, true);
    }
    if (t.i < t.beats.length - 1) box.add(new Button(this, W - 164, 162, 144, 62, () => this.skip(), 26).set({ title: 'Passer', tone: 'dark' }));
  }

  private bubble(box: Phaser.GameObjects.Container, line: Line, y: number, more: boolean) {
    const g = this.add.graphics();
    box.add(g);
    const j = travel.journey!;
    const told = line.who === 'recit';
    frame(g, 14, y, W - 28, 256, told ? 0x14282e : C.parchment, told ? C.line : C.ink, 6);
    if (told) {
      box.add(text(this, W / 2, y + 122, line.text, 31, T.parchment, { align: 'center', wordWrap: { width: W - 110 } }).setOrigin(0.5));
    } else {
      const mine = line.who === 'heros';
      const px = mine ? W - 118 : 118;
      frame(g, px - 82, y + 24, 164, 172, C.panel, C.ink, 5);
      const mate = j.party.find((h) => h.id === line.who);
      box.add(this.add.image(px, y + 110, mate ? heroKey(this, mate) : npcKey(this, line.who, j.party[0].race)).setScale(5.6).setFlipX(mine));
      const name = mine ? j.party[0].name : line.who === 'mere' ? 'Ta mère' : line.who === 'aubergiste' ? 'Ermessinde' : OTHERS[line.who] ? OTHERS[line.who] : line.who === 'consul' ? 'Le consul' : SHOPS.find((x) => x.id === line.who)?.name ?? MATES.find((m) => m.id === line.who)!.name;
      box.add(text(this, px, y + 204, name, 26, T.ink).setOrigin(0.5, 0));
      box.add(text(this, mine ? 40 : 222, y + 30, line.text, 30, T.ink, { wordWrap: { width: W - 270 }, lineSpacing: -2 }));
    }
    if (more) g.fillStyle(told ? C.gold : C.red).fillTriangle(W / 2 - 14, y + 234, W / 2 + 14, y + 234, W / 2, y + 250);
  }

  // ---------- Choix du métier ----------

  /** Fiche d'un métier : rôle, sorts, affinité et sa raison, essai et choix définitif. */
  openTrade(trade: ClassId, chosen: () => void) {
    this.open?.destroy();
    const j: Journey = travel.journey!;
    const me = j.party[0];
    const cls = CLASSES[trade];
    const { box, top } = modal(this, 1010, me.gender === 'f' ? cls.nameF : cls.name);
    this.open = box;
    box.add(this.add.image(132, top + 176, heroKey(this, { ...me, classId: trade })).setScale(7));
    box.add(text(this, 236, top + 104, cls.role, 34, T.parchment));
    box.add(text(this, 236, top + 148, cls.description, 26, T.dim, { wordWrap: { width: W - 296 } }));
    const af = affinity(me.race, trade);
    const stat: Record<Stat, string> = { force: 'de Force', adresse: "d'Adresse", esprit: "d'Esprit" };
    const race = { humain: 'un humain', nain: 'un nain', geant: 'un sang-de-géant', lutin: 'un lutin', fee: 'un sang-fée' }[me.race];
    const why = af.bonus ? `${race} ${af.bonus > 0 ? 'gagne' : 'perd'} ${Math.round(Math.abs(af.bonus) * 100)} % ${stat[af.stat]}` : `${race} n'a ni bonus ni malus ${stat[af.stat]}`;
    box.add(text(this, 64, top + 284, `Affinité ${af.label.toLowerCase()} : ${why}.`, 26, af.bonus > 0 ? T.green : af.bonus < 0 ? T.redLight : T.parchment, { wordWrap: { width: W - 128 } }));
    box.add(text(this, 64, top + 360, 'Les deux premiers sorts', 26, T.gold));
    cls.spells.slice(0, 2).forEach((sp, i) => {
      const y = top + 400 + i * 100;
      box.add(this.add.image(102, y + 40, iconKey(sp.id)).setDisplaySize(76, 76));
      box.add(text(this, 156, y + 4, sp.name, 29));
      box.add(text(this, 156, y + 38, sp.describe(1), 24, T.dim, { wordWrap: { width: W - 220 }, lineSpacing: -4 }));
    });
    box.add(text(this, 64, top + 604, 'À apprendre ensuite', 26, T.gold));
    cls.spells.slice(2).forEach((sp, i) => box.add(this.add.image(102 + i * 92, top + 680, iconKey(sp.id)).setDisplaySize(76, 76)));
    box.add(new Button(this, 60, top + 742, 292, 104, () => { this.scene.stop('carte'); this.scene.start('combat', { mode: 'essai', trade }); }, 31).set({ title: 'Essayer', sub: 'sans risque' }));
    box.add(new Button(this, 368, top + 742, 292, 104, () => this.confirmTrade(trade, chosen), 31).set({ title: 'Choisir', sub: 'définitif', tone: 'red' }));
    box.add(new Button(this, 210, top + 878, 300, 84, this.close, 28).set({ title: 'Voir les autres', tone: 'dark' }));
  }

  private confirmTrade(trade: ClassId, chosen: () => void) {
    this.open?.destroy();
    const j = travel.journey!;
    const me = j.party[0];
    const name = (me.gender === 'f' ? CLASSES[trade].nameF : CLASSES[trade].name).toLowerCase();
    const stays = MATES.find((m) => m.trade === trade)!.name;
    const { box, top } = modal(this, 440, `Devenir ${name} ?`);
    this.open = box;
    box.add(text(this, W / 2, top + 116, `Ce choix est définitif. ${stays} exerce le même métier et restera au bourg ; les trois autres pourront te rejoindre.`, 28, T.parchment, { align: 'center', wordWrap: { width: W - 150 } }).setOrigin(0.5, 0));
    box.add(new Button(this, 70, top + 322, 280, 84, () => this.openTrade(trade, chosen), 29).set({ title: 'Pas encore', tone: 'dark' }));
    box.add(new Button(this, 370, top + 322, 280, 84, () => {
      learnTrade(me, trade);
      outfit(j);
      tradeChosen(j.story!);
      persistJourney();
      this.open?.destroy(); this.open = null;
      chosen();
    }, 29).set({ title: 'Oui', tone: 'red' }));
  }
}
