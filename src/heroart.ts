import type Phaser from 'phaser';
import { canvas, paintSprite, type R } from './art';
import { RACES } from './engine/data';
import type { ClassId, Gender, Hero, RaceId } from './engine/types';

/** Allure par race : hauteur de la tête, largeurs, longueur des jambes, teintes. */
const BODY: Record<RaceId, { top: number; head: number; body: number; legs: number; skin: [string, string]; hair: [string, string] }> = {
  humain: { top: 3, head: 7, body: 8, legs: 4, skin: ['#e0a67e', '#b97a55'], hair: ['#6b4023', '#8f5a33'] },
  nain: { top: 7, head: 9, body: 11, legs: 2, skin: ['#d99a72', '#ad6f4c'], hair: ['#a8512a', '#cc7238'] },
  geant: { top: 0, head: 8, body: 12, legs: 5, skin: ['#cf9a78', '#a37052'], hair: ['#2f2723', '#4a3e37'] },
  lutin: { top: 8, head: 7, body: 6, legs: 3, skin: ['#e8b48a', '#c08760'], hair: ['#c98a3f', '#e6b05c'] },
  fee: { top: 3, head: 6, body: 7, legs: 5, skin: ['#efd9cc', '#cbaea2'], hair: ['#b9c4d6', '#dfe6ee'] },
};
type Look = ClassId | 'notable' | 'mere' | 'forgeron' | 'marchand' | 'nonne' | 'aubergiste' | 'passeur' | 'bergere' | 'azalais' | 'garde' | 'captif';

export function heroRects(race: RaceId, gender: Gender, look: Look): R[] {
  const b = BODY[race];
  const f = gender === 'f';
  const out: R[] = [];
  const r = (x: number, y: number, w: number, h: number, col: string) => { if (w > 0 && h > 0) out.push([Math.round(x), Math.round(y), Math.round(w), Math.round(h), col]); };
  const cx = 12, foot = 23, headH = race === 'lutin' ? 6 : 7;
  const hx = cx - Math.floor(b.head / 2), hy = b.top;
  const by = hy + headH, bh = foot - b.legs - by, bx = cx - Math.floor(b.body / 2);
  const [skin, shade] = b.skin;
  const [hair, hairL] = look === 'mere' || look === 'passeur' ? ['#8d8a88', '#b5b2ae'] : look === 'azalais' ? ['#2c4a44', '#4f7a6c'] : b.hair;
  const robe = look === 'herboriste' || look === 'notable' || look === 'mere' || look === 'nonne' || look === 'aubergiste' || look === 'bergere' || look === 'azalais' || (f && look === 'captif') || (f && look === 'paysan');
  const col: Record<Look, [main: string, light: string, trim: string, legs: string]> = {
    paysan: ['#8f7046', '#b08c5a', '#4f3a24', '#5f5140'],
    sergent: ['#2f5f94', '#4d82b8', '#e8c35a', '#5a626b'],
    louvetier: ['#4d6a35', '#6b8a49', '#3c2b20', '#4a382a'],
    herboriste: ['#a8642f', '#c98348', '#efe0b4', '#6b4427'],
    jongleur: ['#2f7f86', '#efe0b4', '#c8402a', '#2f7f86'],
    notable: ['#6a2f45', '#8d4660', '#e8c35a', '#3a2028'],
    forgeron: ['#7a3b2a', '#a05a40', '#3a2a22', '#4a3a34'],
    marchand: ['#3f6f52', '#5f9470', '#e8c35a', '#3a4a3f'],
    aubergiste: ['#8f2f3a', '#b5505a', '#efe8dc', '#4a2028'],
    nonne: ['#2b2f3a', '#454b5c', '#e9e4d6', '#1f222a'],
    passeur: ['#3d5a63', '#5b7e88', '#c9b48c', '#2f3f45'],
    bergere: ['#6f7f4a', '#93a566', '#efe0b4', '#4b3a2a'],
    azalais: ['#8fa9b0', '#b7ccd0', '#5f7f88', '#5f7f88'],
    garde: ['#7c8590', '#a8adb5', '#b83a2a', '#4b3a34'],
    captif: ['#7d7462', '#9c937f', '#4f4638', '#5a5143'],
    mere: ['#5f6f7a', '#7f909b', '#efe0b4', '#3f4a52'],
  };
  const [main, light, trim, legs] = col[look];

  // Cheveux longs, derrière.
  if (f) { r(hx - 1, hy + 2, b.head + 2, headH + 1, hair); r(hx - 1, hy + 2, 1, headH + 1, hairL); }
  // Jambes, ou bas de robe.
  if (robe) { r(bx - 1, foot - b.legs - 1, b.body + 2, b.legs, main); r(bx - 1, foot - 2, b.body + 2, 1, light); }
  else { r(bx + 1, foot - b.legs, 3, b.legs, legs); r(bx + b.body - 4, foot - b.legs, 3, b.legs, look === 'jongleur' ? '#efe0b4' : legs); }
  r(bx + 1, foot - 1, 3, 1, '#2f2422'); r(bx + b.body - 4, foot - 1, 3, 1, '#2f2422');
  // Bras et mains.
  const armH = Math.max(4, bh - 1);
  r(bx - 2, by + 1, 2, armH, look === 'sergent' ? '#8b949d' : light); r(bx + b.body, by + 1, 2, armH, look === 'sergent' ? '#8b949d' : main);
  r(bx - 2, by + armH, 2, 2, skin); r(bx + b.body, by + armH, 2, 2, skin);
  // Buste.
  r(bx, by, b.body, bh, main); r(bx, by, b.body, 1, light); r(bx, by + 1, 1, bh - 1, light);
  if (look === 'sergent') { r(bx, by, 2, bh, '#8b949d'); r(bx + b.body - 2, by, 2, bh, '#8b949d'); r(cx - 1, by + 1, 2, bh - 1, trim); r(bx + 2, by + 3, b.body - 4, 1, trim); }
  else if (look === 'jongleur') { r(cx, by, Math.ceil(b.body / 2), bh, light); r(bx, by, b.body, 1, trim); }
  else if (look === 'herboriste') { r(cx - 2, by + 1, 4, foot - by - 3, trim); r(cx - 2, by + 3, 4, 1, main); }
  else if (look === 'notable') { r(bx, by, b.body, 2, '#efe8dc'); r(cx - 1, by + 2, 2, bh, trim); }
  else if (look === 'forgeron') { r(cx - 3, by + 2, 6, foot - by - 4, '#5c4634'); r(cx - 3, by + 2, 6, 1, '#7d624a'); }
  else if (look === 'marchand') { r(cx - 1, by, 2, bh, trim); r(bx, by + 2, b.body, 1, trim); }
  else if (look === 'nonne') { r(cx - 2, by, 4, 3, trim); r(cx, by + 3, 1, 3, '#e8c35a'); r(cx - 1, by + 4, 3, 1, '#e8c35a'); }
  else if (look === 'aubergiste') { r(cx - 3, by + 2, 6, foot - by - 4, trim); r(cx - 3, by + 2, 6, 1, '#cfc7b5'); }
  else if (look === 'mere') { r(cx - 2, by + 2, 4, foot - by - 4, trim); }
  if (look !== 'jongleur' && look !== 'mere') r(bx, by + bh - 2, b.body, 1, trim);

  // Tête.
  r(hx, hy + 1, b.head, headH - 1, skin); r(hx, hy + headH - 1, b.head, 1, shade);
  if (race === 'lutin') { r(hx - 3, hy + 2, 3, 2, skin); r(hx + b.head, hy + 2, 3, 2, skin); r(hx - 4, hy + 1, 2, 1, skin); r(hx + b.head + 2, hy + 1, 2, 1, skin); }
  if (race === 'fee') { r(hx - 1, hy + 3, 1, 2, skin); r(hx + b.head, hy + 3, 1, 2, skin); }
  const eye = race === 'fee' ? '#2d7d82' : '#1a1216';
  r(cx - 2, hy + 3, 1, 1, eye); r(cx + 1, hy + 3, 1, 1, eye);
  if (f) r(cx - 1, hy + 5, 2, 1, '#a84a3c');
  r(hx, hy, b.head, 2, hair); r(hx, hy, b.head - 2, 1, hairL); r(hx, hy + 2, 1, 2, hair); r(hx + b.head - 1, hy + 2, 1, 2, hair);
  if (race === 'nain' && !f) { r(hx, hy + 5, b.head, 4, hair); r(hx + 1, hy + 9, b.head - 2, 2, hair); r(cx - 1, hy + 5, 2, 1, '#8b4a34'); r(hx + 1, hy + 6, 1, 3, hairL); }
  if (race === 'nain' && f) { r(hx - 1, hy + 7, 2, 6, hair); r(hx + b.head - 1, hy + 7, 2, 6, hair); r(hx - 1, hy + 11, 2, 1, trim); r(hx + b.head - 1, hy + 11, 2, 1, trim); }
  if (race === 'geant' && !f) r(hx + 1, hy + 5, b.head - 2, 2, hair);
  if (look === 'notable') { r(hx, hy + 5, b.head, 3, '#b5b2ae'); r(cx - 1, hy + 5, 2, 1, '#8b4a34'); }

  // Coiffe et outils.
  const hand = by + armH;
  const rx = Math.min(22, bx + b.body + 1), lx = Math.max(1, bx - 2);
  const up = (n: number) => Math.max(0, n);
  switch (look) {
    case 'paysan':
      r(hx - 1, hy, b.head + 2, 1, '#d9b04a'); r(hx, up(hy - 2), b.head, 2, '#e6c469'); r(hx, hy, b.head, 1, '#a87f30');
      { const fx = Math.min(21, rx), fy = up(hand - 13); r(fx, fy, 1, foot - fy, '#7a5230'); r(fx - 2, fy, 1, 4, '#cfd4d8'); r(fx, fy, 1, 4, '#cfd4d8'); r(fx + 2, fy, 1, 4, '#cfd4d8'); r(fx - 2, fy + 4, 5, 1, '#8a929c'); }
      break;
    case 'sergent':
      r(hx, up(hy - 1), b.head, 3, '#8b949d'); r(hx, up(hy - 1), b.head, 1, '#cfd4d8'); r(hx - 1, hy + 2, b.head + 2, 1, '#6a727b'); r(cx - 1, hy + 2, 1, 2, '#8b949d');
      r(rx, up(hand - 8), 1, 11, '#6b4427'); r(rx - 1, up(hand - 10), 3, 4, '#a8adb5'); r(rx - 1, up(hand - 10), 3, 1, '#d5d9dd');
      r(up(lx - 3), hand - 5, 6, 7, '#cfd4d8'); r(up(lx - 2), hand + 2, 4, 1, '#cfd4d8'); r(up(lx - 2), hand - 4, 4, 5, main); r(up(lx - 1), hand - 4, 1, 5, trim);
      break;
    case 'louvetier':
      r(hx - 1, up(hy - 1), b.head + 2, 3, '#3f5a2c'); r(hx, up(hy - 2), b.head, 2, '#5a7a3d'); r(hx - 1, hy + 2, 1, 3, '#3f5a2c'); r(hx + b.head, hy + 2, 1, 3, '#3f5a2c'); r(hx + b.head - 2, up(hy - 4), 1, 4, '#c8402a');
      r(rx, up(hand - 11), 1, foot - up(hand - 11), '#7a5230'); r(rx - 1, up(hand - 12), 3, 3, '#cfd4d8'); r(rx, up(hand - 14), 1, 2, '#f0f3f5');
      r(bx + 1, by + 1, 1, bh - 2, trim); r(bx + 2, by + 3, 1, 2, trim);
      break;
    case 'herboriste':
      r(hx - 1, hy + 1, b.head + 2, 1, '#6f9a4a'); r(hx + 1, hy, 1, 1, '#f2c14a'); r(cx + 1, hy, 1, 1, '#d9577a');
      r(up(lx - 2), hand, 6, 4, '#a5743f'); r(up(lx - 2), hand, 6, 1, '#d1a064'); r(up(lx - 1), hand - 2, 2, 2, '#6f9a4a'); r(up(lx + 1), hand - 3, 1, 3, '#8fbf5a');
      r(rx, hand - 4, 1, 5, '#6b4427'); r(rx - 1, up(hand - 6), 3, 1, '#cfd4d8'); r(Math.min(23, rx + 1), up(hand - 6), 1, 3, '#cfd4d8');
      break;
    case 'jongleur':
      r(hx, up(hy - 1), Math.ceil(b.head / 2), 3, main); r(cx, up(hy - 1), Math.ceil(b.head / 2), 3, light); r(hx - 2, up(hy - 2), 3, 2, main); r(hx + b.head - 1, up(hy - 2), 3, 2, light);
      r(hx - 3, up(hy - 1), 1, 2, '#f2c14a'); r(hx + b.head + 2, up(hy - 1), 1, 2, '#f2c14a');
      r(up(lx - 2), hand - 6, 3, 3, '#c8402a'); r(Math.min(21, rx), hand - 7, 3, 3, '#f2c14a'); r(up(lx - 2), hand - 6, 1, 1, '#ff9478');
      break;
    case 'notable':
      r(hx - 1, up(hy - 1), b.head + 2, 3, main); r(hx, up(hy - 2), b.head, 2, light); r(hx + b.head - 2, up(hy - 2), 2, 1, trim);
      r(rx, hand - 5, 1, foot - hand + 5, '#4b3323'); r(rx, hand - 6, 1, 1, trim);
      break;
    case 'forgeron':
      r(hx - 1, hy + 1, b.head + 2, 1, '#c8402a');
      r(rx, hand - 6, 1, 8, '#6b4427'); r(rx - 2, up(hand - 9), 5, 4, '#8b949d'); r(rx - 2, up(hand - 9), 5, 1, '#cfd4d8');
      break;
    case 'marchand':
      r(hx - 1, up(hy - 1), b.head + 2, 2, main); r(hx, up(hy - 3), b.head, 2, light); r(hx + 1, up(hy - 3), 1, 2, '#c8402a');
      r(up(lx - 2), hand - 1, 4, 5, '#a5743f'); r(up(lx - 1), hand - 2, 2, 1, '#e8c35a');
      break;
    case 'nonne':
      r(hx - 1, up(hy - 1), b.head + 2, 3, main); r(hx - 1, hy + 2, 1, 6, main); r(hx + b.head, hy + 2, 1, 6, main); r(hx, hy + 2, b.head, 1, trim); r(hx, hy + 2, 1, 5, trim); r(hx + b.head - 1, hy + 2, 1, 5, trim);
      break;
    case 'aubergiste':
      r(hx, up(hy - 1), b.head, 2, trim); r(hx + 1, up(hy - 2), b.head - 2, 1, trim);
      r(rx - 1, hand - 3, 4, 4, '#c98a3f'); r(rx - 1, hand - 4, 4, 1, '#ffffff');
      break;
    case 'passeur':
      r(hx - 2, hy + 1, b.head + 4, 1, '#a58a52'); r(hx, up(hy - 1), b.head, 2, '#c9ac6c'); r(hx, hy + 5, b.head, 3, '#b5b2ae');
      r(rx, 1, 1, foot - 1, '#7a5230'); r(rx - 1, 1, 3, 1, '#8b949d');
      break;
    case 'bergere':
      r(hx - 1, up(hy - 1), b.head + 2, 3, trim); r(hx - 1, hy + 2, 1, 3, trim);
      r(rx, 4, 1, foot - 4, '#7a5230'); r(rx - 2, 3, 3, 1, '#7a5230'); r(rx - 2, 4, 1, 2, '#7a5230');
      break;
    case 'azalais':
      r(hx - 1, hy + 3, 1, 8, '#4f7a6c'); r(hx + b.head, hy + 4, 1, 9, '#4f7a6c'); r(hx + b.head - 2, hy, 2, 2, '#e4eee4'); r(hx + b.head - 1, hy, 1, 1, '#8fbf9a');
      r(bx - 2, foot - 1, b.body + 5, 1, '#4a8f98');
      break;
    case 'garde':
      r(hx, up(hy - 1), b.head, 3, '#8b949d'); r(hx, up(hy - 1), b.head, 1, '#cfd4d8');
      break;
    case 'captif':
      r(bx - 2, hand, 3, 1, '#a8adb5'); r(bx + b.body - 1, hand, 3, 1, '#a8adb5'); r(bx - 1, hand + 1, 1, 2, '#6a727b');
      break;
    case 'mere':
      r(hx - 1, up(hy - 1), b.head + 2, 3, '#efe0b4'); r(hx - 1, hy + 2, 1, 4, '#efe0b4'); r(hx + b.head, hy + 2, 1, 4, '#efe0b4');
      break;
  }
  return out;
}

function ensure(scene: Phaser.Scene, race: RaceId, gender: Gender, look: Look): string {
  const key = `heros-${race}-${gender}-${look}`;
  canvas(scene, key, 26, 26, (c) => paintSprite(c, heroRects(race, gender, look)));
  return key;
}

/** Texture d'un personnage : dessin propre aux compagnons, composé pour le héros. */
export function heroKey(scene: Phaser.Scene, h: Pick<Hero, 'id' | 'race' | 'gender' | 'classId'>): string {
  return h.id === 'heros' ? ensure(scene, h.race, h.gender ?? 'm', h.classId) : h.id;
}
export function npcKey(scene: Phaser.Scene, id: string, heroRace: RaceId = 'humain'): string {
  if (id === 'mere') return ensure(scene, heroRace, 'f', 'mere');
  if (id === 'aubergiste') return ensure(scene, 'humain', 'f', 'aubergiste');
  if (id === 'azalais') return ensure(scene, heroRace, 'f', 'azalais');
  if (id === 'passeur') return ensure(scene, 'humain', 'm', 'passeur');
  if (id === 'bergere') return ensure(scene, 'humain', 'f', 'bergere');
  if (id === 'captif-a' || id === 'libre-a') return ensure(scene, 'humain', 'm', id === 'libre-a' ? 'garde' : 'captif');
  if (id === 'captif-b' || id === 'libre-b') return ensure(scene, 'geant', 'f', id === 'libre-b' ? 'paysan' : 'captif');
  if (id === 'captif-c' || id === 'libre-c') return ensure(scene, 'lutin', 'm', id === 'libre-c' ? 'paysan' : 'captif');
  if (id.startsWith('levier')) return 'levier';
  if (id.startsWith('coffre')) return 'coffre';
  if (id === 'forge') return ensure(scene, 'humain', 'f', 'forgeron');
  if (id === 'marche') return ensure(scene, 'lutin', 'm', 'marchand');
  if (id === 'simples') return ensure(scene, 'humain', 'f', 'nonne');
  return id === 'consul' ? ensure(scene, 'humain', 'm', 'notable') : id;
}
export const RACE_IDS = Object.keys(RACES) as RaceId[];
