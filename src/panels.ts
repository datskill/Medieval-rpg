import Phaser from 'phaser';
import type { Hero, Rarity } from './engine/types';
import { heroKey } from './heroart';
import { iconKey } from './icons';
import { Button, C, frame, T, text, W } from './ui';

export const RARITY_FILL: Record<Rarity, number> = { 0: 0x9d9678, 1: 0x6fa04c, 2: 0x4a8fd0 };
export const RARITY_TEXT: Record<Rarity, string> = { 0: T.parchment, 1: '#a5d678', 2: '#8cc4ff' };

type Put = <O extends Phaser.GameObjects.GameObject>(o: O) => O;

export interface RowButton { title: string; sub?: string; enabled?: boolean; tone?: 'parchment' | 'red' | 'dark'; go: () => void }
export interface Row {
  icon: string;
  rarity?: Rarity;
  title: string;
  sub: string;
  /** Deuxième ligne, colorée. */
  note?: string;
  noteColor?: string;
  selected?: boolean;
  tap?: () => void;
  buttons?: RowButton[];
}

const ROW_H = 112;

/** Liste paginée, commune aux commerces et au sac. */
export function drawRows(scene: Phaser.Scene, put: Put, rows: Row[], y: number, perPage: number, page: number, setPage: (n: number) => void, empty: string) {
  const g = put(scene.add.graphics());
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const p = Math.min(page, pages - 1);
  if (!rows.length) put(text(scene, W / 2, y + 60, empty, 28, T.dim, { align: 'center', wordWrap: { width: W - 120 } }).setOrigin(0.5, 0));
  rows.slice(p * perPage, (p + 1) * perPage).forEach((r, i) => drawRow(scene, put, g, r, y + i * ROW_H));
  if (pages > 1) {
    const by = y + perPage * ROW_H + 4;
    put(new Button(scene, 20, by, 150, 66, () => setPage(p - 1), 28)).set({ title: '<', enabled: p > 0, tone: 'dark' });
    put(text(scene, W / 2, by + 32, `${p + 1} / ${pages}`, 27, T.dim).setOrigin(0.5));
    put(new Button(scene, W - 170, by, 150, 66, () => setPage(p + 1), 28)).set({ title: '>', enabled: p < pages - 1, tone: 'dark' });
  }
}

export function drawRow(scene: Phaser.Scene, put: Put, g: Phaser.GameObjects.Graphics, r: Row, y: number) {
  frame(g, 20, y, W - 40, ROW_H - 8, r.selected ? C.line : C.panel, r.selected ? C.gold : C.ink, r.selected ? 5 : 4);
  drawIcon(scene, put, g, r.icon, 74, y + 52, 72, r.rarity);
  const bw = 134, n = r.buttons?.length ?? 0;
  const width = W - 40 - 118 - n * (bw + 8) - 8;
  if (r.tap) put(scene.add.zone(20, y, W - 40 - n * (bw + 8), ROW_H - 8).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', r.tap);
  put(text(scene, 124, y + 7, r.title, 27, r.rarity === undefined ? T.parchment : RARITY_TEXT[r.rarity]));
  const sub = put(text(scene, 124, y + 38, r.sub, 21, T.dim, { wordWrap: { width }, lineSpacing: -6 }));
  if (r.note) put(text(scene, 124, Math.max(y + 68, y + 38 + sub.height - 2), r.note, 21, r.noteColor ?? T.green, { wordWrap: { width }, lineSpacing: -6, maxLines: 2 }));
  r.buttons?.forEach((b, i) => put(new Button(scene, W - 28 - (n - i) * (bw + 8) + 8, y + 12, bw, ROW_H - 32, b.go, 25))
    .set({ title: b.title, sub: b.sub, enabled: b.enabled ?? true, tone: b.tone ?? 'parchment' }));
}

export function drawIcon(scene: Phaser.Scene, put: Put, g: Phaser.GameObjects.Graphics, id: string, x: number, y: number, size: number, rarity?: Rarity) {
  g.fillStyle(rarity === undefined ? C.ink : RARITY_FILL[rarity]).fillRect(x - size / 2 - 5, y - size / 2 - 5, size + 10, size + 10);
  g.fillStyle(C.ink).fillRect(x - size / 2 - 1, y - size / 2 - 1, size + 2, size + 2);
  put(scene.add.image(x, y, iconKey(id)).setDisplaySize(size, size));
}

/** Rangée de portraits pour choisir un personnage. */
export function heroTabs(scene: Phaser.Scene, put: Put, party: Hero[], selected: number, y: number, pick: (i: number) => void) {
  const g = put(scene.add.graphics());
  party.forEach((h, i) => {
    const x = 20 + i * 172, on = i === selected;
    frame(g, x, y, 164, 132, on ? C.line : C.panel, on ? C.gold : C.ink, on ? 6 : 4);
    put(scene.add.image(x + 82, y + 54, heroKey(scene, h)).setScale(3.7));
    put(text(scene, x + 82, y + 98, h.name, 24).setOrigin(0.5, 0));
    put(scene.add.zone(x, y, 164, 132).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => pick(i));
  });
}

export function tabs<K extends string>(scene: Phaser.Scene, put: Put, list: { id: K; name: string }[], current: K, y: number, pick: (k: K) => void) {
  const w = (W - 40 - (list.length - 1) * 8) / list.length;
  list.forEach((t, i) => put(new Button(scene, 20 + i * (w + 8), y, w, 66, () => pick(t.id), 27)).set({ title: t.name, selected: t.id === current, tone: t.id === current ? 'parchment' : 'dark' }));
}
