import Phaser from 'phaser';
import type { StatusKind } from './engine/types';

/** Icônes provisoires de 16 x 16, dessinées par le code. */
type Rect = (x: number, y: number, w: number, h: number, col: string) => void;
type Line = (x0: number, y0: number, x1: number, y1: number, col: string, size?: number) => void;
type Draw = (r: Rect, l: Line) => void;

const K = '#1a1216', W = '#f4ead0', S = '#cfd4d8', G = '#8a929c', B = '#8a5a34', D = '#5c3a22', R = '#d8482e', Y = '#f2c14a', V = '#8fbf5a', VD = '#4f7d3a', P = '#8d5fa8', C = '#6fc0c8';

const shield = (r: Rect, x: number, y: number, col: string, edge = S) => {
  r(x, y, 6, 5, edge); r(x + 1, y + 5, 4, 1, edge); r(x + 2, y + 6, 2, 1, edge); r(x + 1, y + 1, 4, 3, col); r(x + 2, y + 4, 2, 1, col);
};
const bigShield = (r: Rect, col: string, edge = S) => {
  r(3, 2, 10, 8, edge); r(4, 10, 8, 2, edge); r(6, 12, 4, 2, edge); r(4, 3, 8, 7, col); r(5, 10, 6, 1, col); r(7, 11, 2, 2, col);
};

const SPELL_ICONS: Record<string, [bg: string, draw: Draw]> = {
  'attaque-paysan': ['#4a3a26', (_r, l) => { l(2, 14, 8, 8, B, 2); l(8, 7, 12, 11, S, 1); l(8, 7, 11, 2, S, 1); l(10, 9, 14, 4, W, 1); l(12, 11, 15, 7, S, 1); }],
  caillou: ['#4a3a26', (r) => { r(7, 4, 6, 8, G); r(6, 5, 8, 6, G); r(7, 5, 4, 3, S); r(8, 5, 2, 1, W); r(1, 6, 4, 1, W); r(0, 9, 5, 1, W); r(2, 12, 4, 1, W); }],
  'attaque-sergent': ['#5a2a26', (r, l) => { l(3, 13, 9, 7, B, 2); r(8, 2, 6, 6, G); r(9, 3, 3, 3, S); r(10, 1, 2, 1, S); r(14, 4, 1, 2, S); r(7, 4, 1, 2, S); r(10, 8, 2, 1, S); }],
  provocation: ['#5a2a26', (r) => { r(2, 6, 3, 4, Y); r(5, 5, 2, 6, Y); r(7, 3, 2, 10, Y); r(2, 6, 7, 1, W); r(11, 3, 1, 2, R); r(12, 1, 1, 2, R); r(11, 7, 4, 1, R); r(11, 11, 1, 2, R); r(12, 13, 1, 2, R); }],
  mur: ['#5a2a26', (r) => { for (let i = 0; i < 4; i++) { r(2 + i * 3, 3 + (i % 2), 2, 11, B); r(2 + i * 3, 3 + (i % 2), 1, 11, '#b07a48'); } r(1, 5, 14, 2, D); r(1, 10, 14, 2, D); r(3, 5, 1, 1, S); r(12, 5, 1, 1, S); r(3, 10, 1, 1, S); r(12, 10, 1, 1, S); }],
  bouclier: ['#5a2a26', (r) => { r(1, 3, 8, 7, S); r(2, 10, 6, 2, S); r(4, 12, 2, 1, S); r(2, 4, 6, 6, R); r(4, 4, 2, 7, W); r(2, 6, 6, 2, W); r(11, 7, 4, 2, Y); r(10, 3, 2, 2, Y); r(12, 1, 2, 2, Y); r(10, 11, 2, 2, Y); r(12, 13, 2, 2, Y); }],
  interposition: ['#5a2a26', (r) => { r(11, 4, 3, 3, '#e3a981'); r(10, 7, 5, 6, C); r(1, 3, 8, 7, S); r(2, 10, 6, 2, S); r(4, 12, 2, 1, S); r(2, 4, 6, 6, '#2f6f9a'); r(4, 5, 2, 4, W); }],
  riposte: ['#5a2a26', (r, l) => { l(4, 12, 12, 4, S, 2); r(12, 2, 2, 2, W); l(2, 10, 6, 14, Y, 2); l(2, 14, 4, 12, B, 2); r(2, 2, 6, 2, R); r(2, 2, 2, 5, R); r(0, 5, 6, 1, R); r(1, 6, 4, 1, R); r(2, 7, 2, 1, R); }],
  ligne: ['#5a2a26', (r) => { shield(r, 0, 3, R); shield(r, 10, 3, R); shield(r, 5, 6, '#2f6f9a', W); }],
  'attaque-louvetier': ['#2f4426', (r, l) => { l(2, 13, 5, 10, B, 2); r(5, 8, 3, 3, Y); l(7, 8, 12, 3, S, 2); l(8, 9, 13, 4, W); }],
  epieu: ['#2f4426', (r, l) => { l(1, 14, 10, 5, B, 2); r(10, 2, 4, 4, S); r(12, 1, 3, 3, W); r(9, 5, 2, 2, G); r(8, 3, 2, 1, Y); r(12, 7, 1, 2, Y); }],
  piege: ['#2f4426', (r) => { r(1, 9, 14, 3, G); r(1, 9, 14, 1, S); r(6, 8, 4, 2, R); for (let i = 0; i < 4; i++) { r(1 + i * 4, 5, 2, 4, S); r(1 + i * 4, 4, 1, 1, W); } r(1, 12, 2, 2, D); r(13, 12, 2, 2, D); r(7, 12, 2, 3, G); }],
  chien: ['#2f4426', (r) => { r(4, 4, 8, 7, '#8c8991'); r(3, 2, 3, 4, '#6d6a72'); r(10, 2, 3, 4, '#6d6a72'); r(5, 6, 2, 1, Y); r(9, 6, 2, 1, Y); r(6, 8, 4, 2, '#b7b4bb'); r(7, 8, 2, 1, K); r(5, 10, 6, 3, R); r(5, 10, 1, 2, W); r(7, 10, 1, 1, W); r(10, 10, 1, 2, W); }],
  marque: ['#2f4426', (r) => { r(5, 2, 6, 1, R); r(5, 13, 6, 1, R); r(2, 5, 1, 6, R); r(13, 5, 1, 6, R); r(3, 3, 2, 2, R); r(11, 3, 2, 2, R); r(3, 11, 2, 2, R); r(11, 11, 2, 2, R); r(7, 0, 2, 5, W); r(7, 11, 2, 5, W); r(0, 7, 5, 2, W); r(11, 7, 5, 2, W); r(7, 7, 2, 2, Y); }],
  miseAMort: ['#2f4426', (r) => { r(3, 2, 10, 7, W); r(4, 1, 8, 1, W); r(5, 9, 6, 4, W); r(4, 5, 3, 3, K); r(9, 5, 3, 3, K); r(5, 6, 1, 1, R); r(10, 6, 1, 1, R); r(7, 8, 2, 1, K); r(6, 11, 1, 2, K); r(9, 11, 1, 2, K); }],
  battue: ['#2f4426', (_r, l) => { l(3, 2, 1, 12, W, 2); l(8, 1, 6, 13, W, 2); l(13, 2, 11, 12, W, 2); l(4, 4, 2, 13, R); l(9, 3, 7, 14, R); l(14, 4, 12, 13, R); }],
  'attaque-herboriste': ['#1f4c4b', (r, l) => { r(5, 1, 6, 2, S); r(10, 2, 3, 3, S); r(12, 4, 2, 4, S); r(10, 7, 3, 2, S); r(3, 2, 3, 1, W); l(9, 9, 4, 14, B, 2); }],
  cataplasme: ['#1f4c4b', (r) => { r(2, 5, 12, 6, W); r(1, 6, 14, 4, W); r(5, 5, 6, 6, '#e0c9a0'); r(7, 5, 2, 6, V); r(5, 7, 6, 2, V); r(2, 7, 1, 1, '#c9b48c'); r(13, 7, 1, 1, '#c9b48c'); }],
  tisane: ['#1f4c4b', (r) => { r(2, 7, 9, 6, B); r(3, 13, 7, 1, D); r(2, 7, 9, 1, V); r(11, 8, 3, 1, B); r(13, 9, 1, 3, B); r(11, 11, 3, 1, B); r(4, 4, 1, 2, W); r(5, 2, 1, 2, W); r(8, 4, 1, 2, W); r(9, 2, 1, 2, W); }],
  antidote: ['#1f4c4b', (r) => { r(6, 1, 4, 2, B); r(6, 3, 4, 3, S); r(4, 6, 8, 8, S); r(5, 8, 6, 5, C); r(5, 8, 6, 1, W); r(6, 10, 1, 1, W); r(8, 11, 1, 1, W); }],
  belladone: ['#1f4c4b', (r) => { r(7, 1, 2, 5, VD); r(2, 2, 5, 3, V); r(9, 3, 5, 2, V); r(2, 7, 6, 6, '#4a2d63'); r(8, 8, 6, 6, '#4a2d63'); r(3, 8, 2, 2, P); r(9, 9, 2, 2, P); }],
  ecorce: ['#1f4c4b', (r) => { r(4, 1, 8, 14, B); r(3, 3, 1, 10, D); r(12, 3, 1, 10, D); r(6, 2, 1, 5, D); r(9, 4, 1, 6, D); r(7, 9, 1, 5, D); r(5, 9, 1, 3, D); r(11, 1, 3, 3, V); r(13, 0, 2, 2, V); }],
  sels: ['#1f4c4b', (r) => { r(3, 8, 7, 6, S); r(4, 9, 5, 4, W); r(4, 6, 5, 2, B); r(12, 5, 2, 9, V); r(11, 4, 4, 2, V); r(12, 2, 2, 2, V); r(5, 2, 1, 2, W); r(7, 1, 1, 3, W); }],
  'attaque-jongleur': ['#4b2f52', (r) => { r(5, 4, 7, 9, R); r(4, 5, 9, 7, R); r(5, 5, 3, 3, '#ff8f70'); r(8, 4, 2, 9, Y); r(1, 11, 2, 1, W); r(0, 8, 3, 1, W); r(1, 5, 2, 1, W); }],
  chant: ['#4b2f52', (r) => { r(6, 2, 7, 2, Y); r(6, 2, 1, 10, Y); r(12, 2, 1, 8, Y); r(3, 10, 4, 3, Y); r(9, 8, 4, 3, Y); r(4, 10, 1, 1, W); r(10, 8, 1, 1, W); }],
  moquerie: ['#4b2f52', (r) => { r(3, 2, 10, 11, Y); r(2, 4, 12, 7, Y); r(4, 5, 3, 1, K); r(10, 4, 2, 3, K); r(4, 8, 8, 2, K); r(7, 9, 4, 4, R); r(8, 13, 2, 1, R); }],
  passepasse: ['#4b2f52', (r) => { r(2, 4, 9, 2, C); r(10, 2, 2, 6, C); r(12, 3, 1, 4, C); r(13, 4, 1, 2, C); r(5, 10, 9, 2, Y); r(4, 8, 2, 6, Y); r(3, 9, 1, 4, Y); r(2, 10, 1, 2, Y); }],
  refrain: ['#4b2f52', (r) => { r(4, 2, 7, 2, C); r(2, 4, 2, 7, C); r(4, 12, 8, 2, C); r(12, 8, 2, 4, C); r(10, 0, 2, 6, C); r(12, 1, 1, 4, C); r(13, 2, 1, 2, C); r(8, 6, 1, 4, W); r(6, 9, 3, 2, W); r(9, 6, 1, 1, W); }],
  poudre: ['#4b2f52', (r) => { r(3, 6, 10, 1, W); r(2, 7, 12, 1, W); r(4, 8, 8, 1, W); r(3, 9, 1, 2, W); r(6, 10, 1, 2, W); r(9, 10, 1, 2, W); r(12, 9, 1, 2, W); for (const [x, y] of [[2, 2], [5, 4], [8, 1], [11, 3], [13, 1], [3, 13], [12, 13]]) r(x, y, 1, 1, Y); }],
  berceuse: ['#24304f', (r) => { r(3, 3, 5, 10, Y); r(2, 5, 2, 6, Y); r(5, 11, 6, 3, Y); r(6, 3, 5, 8, '#24304f'); r(5, 2, 4, 1, Y); r(10, 2, 4, 1, W); r(12, 3, 1, 1, W); r(11, 4, 1, 1, W); r(10, 5, 4, 1, W); }],
  poison: ['#24331f', (r) => { r(7, 1, 2, 2, V); r(6, 3, 4, 2, V); r(5, 5, 6, 2, V); r(4, 7, 8, 5, V); r(5, 12, 6, 2, V); r(5, 8, 2, 2, K); r(9, 8, 2, 2, K); r(7, 11, 2, 1, K); }],
  saignement: ['#3a1a1a', (r) => { r(5, 1, 1, 2, R); r(4, 3, 3, 2, R); r(3, 5, 5, 4, R); r(4, 9, 3, 1, R); r(4, 6, 1, 2, '#ff9478'); r(11, 6, 1, 2, R); r(10, 8, 3, 2, R); r(9, 10, 5, 3, R); r(10, 13, 3, 1, R); }],
  rage: ['#3a1a1a', (r) => { r(7, 1, 2, 3, R); r(5, 4, 6, 3, R); r(3, 6, 10, 6, R); r(4, 12, 8, 2, R); r(2, 5, 1, 3, R); r(13, 4, 1, 3, R); r(6, 7, 4, 6, Y); r(7, 9, 2, 4, W); }],
  garde: ['#2b3440', (r) => { bigShield(r, '#5a4a3f'); r(7, 3, 2, 9, Y); r(4, 5, 8, 2, Y); }],
};

/** Objets : même grille, sans fond, pour servir aussi sur la carte. */
const ITEM_ICONS: Record<string, Draw> = {
  sauge: (r) => { r(7, 5, 2, 10, VD); r(3, 3, 4, 4, V); r(9, 1, 4, 4, V); r(2, 8, 5, 3, V); r(9, 7, 5, 3, V); r(6, 1, 2, 3, P); r(4, 4, 1, 2, W); r(10, 2, 1, 2, W); },
  racine: (r, l) => { r(5, 1, 3, 3, V); r(9, 0, 3, 4, V); r(6, 4, 4, 5, B); l(6, 8, 2, 14, B, 2); l(9, 8, 13, 13, B, 2); r(7, 9, 2, 6, D); r(7, 5, 1, 3, '#b07a48'); },
  vase: (r) => { r(7, 7, 2, 8, VD); r(4, 2, 8, 6, '#7fa79a'); r(5, 1, 2, 2, C); r(9, 1, 2, 2, C); r(6, 3, 4, 4, '#d7f58a'); r(7, 4, 2, 2, K); r(3, 11, 4, 2, VD); },
  fer: (r) => { r(2, 6, 12, 8, G); r(4, 4, 8, 3, G); r(4, 5, 4, 3, S); r(9, 8, 3, 2, '#b5562e'); r(4, 11, 3, 2, '#b5562e'); r(10, 12, 3, 1, D); },
  peau: (r) => { r(4, 2, 8, 11, '#7d7a82'); r(2, 3, 12, 3, '#7d7a82'); r(2, 10, 12, 3, '#7d7a82'); r(6, 4, 4, 7, '#a5a2aa'); r(7, 13, 2, 2, '#7d7a82'); },
  croc: (r) => { r(4, 2, 7, 3, W); r(5, 5, 5, 3, W); r(6, 8, 4, 3, W); r(7, 11, 2, 3, W); r(4, 2, 7, 1, '#c9b48c'); r(9, 3, 1, 6, '#c9b48c'); },
  etoffe: (r) => { r(2, 4, 12, 9, '#6a5a74'); r(2, 4, 12, 2, '#8d7c98'); r(4, 7, 1, 5, '#4a3d52'); r(8, 7, 1, 5, '#4a3d52'); r(11, 6, 1, 6, '#4a3d52'); r(12, 12, 2, 2, '#6a5a74'); },
  perle: (r) => { r(5, 3, 6, 10, C); r(3, 5, 10, 6, C); r(5, 5, 3, 3, W); r(9, 10, 2, 1, '#2f6f9a'); },
  argent: (r) => { r(4, 5, 5, 8, S); r(8, 3, 4, 9, '#e9eef2'); r(5, 6, 1, 5, W); r(9, 4, 1, 6, W); r(3, 11, 9, 3, G); r(13, 1, 1, 3, W); r(12, 2, 3, 1, W); },
  larme: (r) => { r(7, 1, 2, 3, C); r(6, 4, 4, 3, C); r(5, 6, 6, 3, C); r(4, 8, 8, 5, '#3f8fc8'); r(5, 13, 6, 1, '#3f8fc8'); r(5, 8, 2, 3, W); r(9, 11, 2, 1, C); },
  ration: (r) => { r(2, 6, 12, 6, '#c98a3f'); r(3, 5, 10, 1, '#e0a95c'); r(4, 12, 8, 1, D); r(5, 7, 1, 3, W); r(8, 7, 1, 3, W); r(11, 7, 1, 3, W); },
  denier: (r) => { r(5, 2, 6, 12, Y); r(3, 4, 10, 8, Y); r(7, 4, 2, 8, '#a86f1d'); r(5, 7, 6, 2, '#a86f1d'); r(5, 3, 2, 2, W); },
};

/** Équipement et remèdes, sur fond sombre comme les sorts. */
Object.assign(SPELL_ICONS, {
  gilet: ['#3a2f28', (r) => { r(3, 2, 10, 12, '#a5743f'); r(1, 3, 3, 5, '#8a5a34'); r(12, 3, 3, 5, '#8a5a34'); r(6, 2, 4, 3, '#3a2f28'); r(7, 5, 2, 9, D); r(3, 2, 3, 1, '#d1a064'); r(10, 2, 3, 1, '#d1a064'); r(3, 10, 10, 1, D); }],
  broigne: ['#2b3440', (r) => { r(3, 2, 10, 12, G); r(1, 3, 3, 5, '#6a727b'); r(12, 3, 3, 5, '#6a727b'); r(6, 2, 4, 2, '#2b3440'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) r(4 + x * 2 + (y % 2), 5 + y * 2, 1, 1, S); r(3, 13, 10, 1, Y); }],
  bague: ['#3a2f28', (r) => { r(4, 6, 8, 2, Y); r(3, 7, 2, 6, Y); r(11, 7, 2, 6, Y); r(4, 12, 8, 2, Y); r(6, 2, 4, 4, R); r(6, 2, 2, 2, '#ff9478'); }],
  lacet: ['#3a2f28', (r, l) => { l(2, 2, 7, 9, B, 1); l(13, 2, 8, 9, B, 1); r(6, 8, 4, 3, W); r(7, 11, 2, 3, W); r(6, 8, 4, 1, '#c9b48c'); }],
  amulette: ['#3a2f28', (r, l) => { l(3, 1, 6, 7, Y, 1); l(12, 1, 9, 7, Y, 1); r(5, 7, 6, 7, Y); r(6, 8, 4, 5, C); r(6, 8, 2, 2, W); }],
  baume: ['#1f4c4b', (r) => { r(3, 6, 10, 8, '#c9b48c'); r(3, 6, 10, 1, W); r(4, 3, 8, 3, B); r(7, 8, 2, 5, V); r(5, 9, 6, 2, V); }],
  antivenin: ['#1f4c4b', (r) => { r(6, 1, 4, 2, B); r(6, 3, 4, 3, S); r(4, 6, 8, 8, S); r(5, 8, 6, 5, V); r(5, 8, 6, 1, W); r(7, 10, 2, 2, VD); }],
  tonique: ['#5a2a26', (r) => { r(6, 1, 4, 2, B); r(6, 3, 4, 3, S); r(4, 6, 8, 8, S); r(5, 8, 6, 5, R); r(5, 8, 6, 1, '#ff9478'); r(7, 9, 1, 3, Y); r(8, 10, 1, 1, Y); }],
  reveil: ['#24304f', (r) => { r(3, 7, 8, 7, S); r(4, 9, 6, 4, W); r(4, 5, 6, 2, B); r(12, 2, 1, 4, Y); r(10, 3, 5, 1, Y); r(6, 1, 1, 3, W); r(8, 2, 1, 2, W); }],
} satisfies Record<string, [string, Draw]>);

Object.assign(SPELL_ICONS, {
  plongeon: ['#1b3a48', (r) => { r(1, 7, 14, 8, '#2f6f9a'); r(1, 7, 14, 1, C); r(3, 6, 3, 1, W); r(9, 6, 4, 1, W); r(5, 10, 6, 3, '#1c3a48'); r(6, 11, 1, 1, Y); r(9, 11, 1, 1, Y); r(7, 1, 2, 3, S); r(6, 3, 4, 1, S); r(7, 4, 2, 1, S); }],
  expose: ['#5a2a26', (r, l) => { r(4, 3, 8, 10, '#3f7f6a'); r(3, 5, 10, 6, '#3f7f6a'); r(5, 4, 3, 3, '#6fb394'); l(8, 2, 6, 7, W); l(6, 7, 10, 9, W); l(10, 9, 7, 14, W); r(1, 1, 2, 2, R); r(13, 1, 2, 2, R); r(13, 13, 2, 2, R); r(1, 13, 2, 2, R); }],
} satisfies Record<string, [string, Draw]>);

export const STATUS_ICON: Record<StatusKind | 'protege', string> = {
  poison: 'poison', saignement: 'saignement', rage: 'rage', garde: 'garde',
  regen: 'tisane', marque: 'marque', ecorce: 'ecorce', chant: 'chant', moquerie: 'moquerie', aveugle: 'poudre', sommeil: 'berceuse',
  mur: 'mur', ligne: 'ligne', provocation: 'provocation', riposte: 'riposte', piege: 'piege', elan: 'garde', tonique: 'tonique', plongeon: 'plongeon', expose: 'expose', protege: 'interposition',
};

export const iconKey = (id: string) => `icone-${id}`;

export function makeIcons(scene: Phaser.Scene) {
  const all: [string, string | null, Draw][] = [
    ...Object.entries(SPELL_ICONS).map(([id, [bg, draw]]): [string, string, Draw] => [id, bg, draw]),
    ...Object.entries(ITEM_ICONS).map(([id, draw]): [string, null, Draw] => [id, null, draw]),
  ];
  for (const [id, bg, draw] of all) {
    if (scene.textures.exists(iconKey(id))) continue;
    const tex = scene.textures.createCanvas(iconKey(id), 18, 18)!;
    const c = tex.getContext();
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, 18, 18); }
    // Une première passe à l'encre, décalée, détache le dessin du fond.
    for (const [dx, dy, ink] of [[1, 2, true], [2, 1, true], [1, 0, true], [0, 1, true], [1, 1, false]] as const) {
      const r: Rect = (x, y, w, h, col) => { c.fillStyle = ink ? K : col; c.fillRect(x + dx, y + dy, w, h); };
      const l: Line = (x0, y0, x1, y1, col, size = 1) => {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= n; i++) r(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), size, size, col);
      };
      draw(r, l);
    }
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}
