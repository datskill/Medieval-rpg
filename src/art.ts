import Phaser from 'phaser';

/**
 * Graphismes provisoires, dessinés par le code. Chaque sprite est une liste de
 * rectangles [x, y, l, h, couleur] sur une grille de 24 x 24, cernée d'encre.
 * Pour les remplacer : charger une image sous la même clé de texture.
 */
export type R = [number, number, number, number, string];
const INK = '#1a1216';
const SKIN = '#e3a981', SKIN_D = '#bd7a58';

const SPRITES: Record<string, R[]> = {
  aubree: [
    [8, 2, 8, 3, '#8f3b22'], [7, 4, 10, 5, '#8f3b22'], [9, 4, 7, 6, SKIN], [9, 9, 7, 1, SKIN_D], [8, 3, 9, 2, '#a8adb5'], [8, 3, 9, 1, '#d5d9dd'],
    [10, 6, 1, 1, INK], [13, 6, 1, 1, INK], [17, 6, 2, 8, '#8f3b22'],
    [6, 10, 13, 8, '#7c8590'], [6, 10, 13, 1, '#a8adb5'], [9, 11, 7, 9, '#b83a2a'], [12, 11, 1, 9, '#e8c35a'], [9, 14, 7, 1, '#e8c35a'],
    [7, 18, 4, 4, '#4b3a34'], [14, 18, 4, 4, '#4b3a34'], [7, 22, 4, 1, '#2f2422'], [14, 22, 4, 1, '#2f2422'],
    [1, 9, 7, 9, '#6b4427'], [2, 10, 5, 7, '#8a5a34'], [2, 18, 5, 1, '#6b4427'], [3, 12, 3, 3, '#d5d9dd'], [4, 11, 1, 5, '#d5d9dd'],
    [19, 11, 2, 3, SKIN], [20, 6, 1, 13, '#6b4427'], [19, 4, 3, 4, '#a8adb5'],
  ],
  gaucelm: [
    [8, 6, 9, 5, SKIN], [7, 4, 11, 3, '#5a5f45'], [9, 2, 7, 3, '#747a57'], [16, 1, 1, 4, '#d9d2b8'],
    [10, 8, 1, 1, INK], [14, 8, 1, 1, INK], [12, 8, 1, 2, SKIN_D],
    [7, 10, 11, 6, '#c26a2c'], [8, 10, 9, 1, '#de8a45'], [9, 16, 7, 2, '#c26a2c'], [11, 11, 3, 1, '#7a3d1a'],
    [5, 12, 3, 7, '#4f5a3c'], [17, 12, 3, 7, '#4f5a3c'], [7, 16, 2, 4, '#4f5a3c'], [16, 16, 2, 4, '#4f5a3c'], [9, 18, 7, 2, '#3c2b20'],
    [8, 20, 4, 3, '#3c2b20'], [13, 20, 4, 3, '#3c2b20'], [19, 17, 2, 2, SKIN],
    [21, 3, 1, 20, '#7a5230'], [20, 2, 3, 3, '#cfd4d8'], [21, 0, 1, 3, '#cfd4d8'],
    [1, 17, 4, 4, '#77726b'], [0, 15, 3, 3, '#77726b'], [0, 14, 1, 1, '#77726b'], [1, 16, 1, 1, INK], [2, 21, 1, 2, '#5b5751'], [4, 21, 1, 2, '#5b5751'],
  ],
  melisende: [
    [8, 2, 8, 9, '#cfd8c0'], [7, 4, 2, 10, '#cfd8c0'], [15, 4, 2, 10, '#cfd8c0'], [9, 4, 6, 6, '#eed3bd'], [9, 9, 6, 1, '#cda48c'],
    [8, 3, 8, 1, '#6f9a4a'], [10, 2, 1, 1, '#d9577a'], [13, 2, 1, 1, '#d9577a'],
    [10, 6, 1, 1, '#2d7d82'], [13, 6, 1, 1, '#2d7d82'],
    [8, 10, 8, 12, '#2f6e6b'], [7, 15, 10, 7, '#2f6e6b'], [6, 19, 12, 4, '#2f6e6b'], [10, 11, 4, 11, '#d8cfae'], [8, 15, 8, 1, '#7a5230'], [6, 22, 12, 1, '#1f4c4b'],
    [5, 11, 3, 5, '#3f8a85'], [16, 11, 3, 5, '#3f8a85'], [5, 16, 2, 2, '#eed3bd'], [17, 15, 2, 2, '#eed3bd'],
    [2, 17, 6, 4, '#a5743f'], [2, 17, 6, 1, '#c99655'], [3, 15, 2, 2, '#6f9a4a'], [5, 14, 1, 3, '#8fbf5a'], [6, 16, 1, 1, '#d9577a'],
    [18, 9, 1, 6, '#7a5230'], [18, 7, 3, 1, '#cfd4d8'], [20, 8, 1, 3, '#cfd4d8'],
  ],
  peirol: [
    [9, 6, 6, 6, SKIN], [6, 7, 3, 2, SKIN], [15, 7, 3, 2, SKIN], [10, 8, 1, 1, INK], [13, 8, 1, 1, INK], [11, 10, 2, 1, '#8b2f2f'],
    [8, 4, 4, 3, '#c8402a'], [12, 4, 4, 3, '#e8b53a'], [5, 2, 4, 3, '#c8402a'], [15, 2, 4, 3, '#e8b53a'], [4, 4, 2, 2, '#efe0b4'], [18, 4, 2, 2, '#efe0b4'],
    [8, 12, 4, 6, '#e8b53a'], [12, 12, 4, 6, '#c8402a'], [8, 17, 8, 1, '#7a3d1a'], [9, 12, 6, 1, '#efe0b4'],
    [8, 18, 3, 4, '#c8402a'], [13, 18, 3, 4, '#e8b53a'], [7, 22, 4, 1, '#5b2a1c'], [13, 22, 4, 1, '#5b2a1c'],
    [5, 12, 3, 2, '#c8402a'], [4, 10, 2, 3, SKIN], [16, 12, 3, 2, '#e8b53a'], [18, 10, 2, 3, SKIN],
    [2, 6, 3, 3, '#4f9fc0'], [20, 5, 3, 3, '#8fbf5a'], [11, 0, 3, 2, '#efe0b4'],
  ],
  loup: [
    [6, 9, 13, 7, '#6d6a72'], [7, 8, 11, 2, '#8c8991'], [7, 14, 11, 2, '#54515a'], [9, 11, 1, 4, '#54515a'], [11, 11, 1, 4, '#54515a'], [13, 11, 1, 4, '#54515a'],
    [18, 7, 4, 3, '#6d6a72'], [21, 4, 2, 4, '#8c8991'],
    [2, 6, 7, 6, '#7d7a82'], [0, 9, 4, 3, '#8c8991'], [0, 9, 1, 1, INK], [1, 12, 5, 1, '#efe8dc'], [1, 13, 4, 1, '#54515a'],
    [3, 3, 2, 3, '#6d6a72'], [7, 3, 2, 3, '#6d6a72'], [4, 7, 2, 1, '#f2c230'], [6, 12, 3, 3, '#9a979f'],
    [6, 16, 2, 6, '#54515a'], [9, 16, 2, 6, '#6d6a72'], [15, 16, 2, 6, '#54515a'], [17, 15, 2, 7, '#6d6a72'], [5, 22, 3, 1, '#3a3840'], [8, 22, 3, 1, '#3a3840'], [14, 22, 3, 1, '#3a3840'], [16, 22, 3, 1, '#3a3840'],
  ],
  routier: [
    [8, 2, 8, 9, '#5a4a3f'], [7, 5, 10, 6, '#5a4a3f'], [9, 5, 6, 5, '#c98f6b'], [9, 8, 6, 3, '#3a2a22'], [10, 6, 1, 1, INK], [13, 6, 1, 1, INK], [9, 5, 6, 1, '#3a2a22'],
    [8, 2, 8, 1, '#77655a'], [6, 11, 12, 8, '#4a3d52'], [7, 11, 10, 1, '#6a5a74'], [9, 12, 6, 7, '#857257'], [9, 13, 6, 1, '#63543f'], [9, 15, 6, 1, '#63543f'], [6, 18, 12, 2, '#2f2422'], [11, 18, 2, 2, '#d0a13e'],
    [7, 20, 4, 3, '#3d312c'], [13, 20, 4, 3, '#3d312c'],
    [17, 12, 3, 6, '#4a3d52'], [18, 17, 2, 2, '#c98f6b'],
    [3, 12, 4, 3, '#4a3d52'], [2, 13, 2, 3, '#c98f6b'], [2, 1, 2, 12, '#cfd4d8'], [2, 1, 1, 12, '#f0f3f5'], [0, 13, 6, 1, '#d0a13e'], [2, 16, 2, 2, '#6b4427'],
  ],
  quintaine: [
    [11, 3, 3, 19, '#7a5230'], [11, 3, 1, 19, '#a5743f'], [6, 21, 13, 2, '#5c3a22'], [8, 19, 9, 2, '#7a5230'],
    [3, 9, 18, 2, '#a5743f'], [3, 10, 18, 1, '#5c3a22'], [9, 1, 7, 7, '#c9b48c'], [9, 1, 7, 1, '#e8d9b0'], [10, 3, 2, 2, '#5c3a22'], [13, 3, 2, 2, '#5c3a22'], [11, 6, 3, 1, '#5c3a22'],
    [1, 6, 5, 8, '#c8402a'], [1, 6, 5, 1, '#e8b53a'], [3, 7, 1, 6, '#e8b53a'], [20, 11, 1, 3, '#cfb98a'], [18, 14, 5, 6, '#b39a68'], [18, 14, 5, 1, '#d6c08e'], [19, 17, 2, 1, '#8c7748'],
  ],
  arbaletrier: [
    [8, 2, 8, 4, '#6a727b'], [8, 2, 8, 1, '#a8adb5'], [6, 5, 12, 1, '#4f565e'], [9, 6, 6, 4, '#c98f6b'], [10, 7, 1, 1, INK], [13, 7, 1, 1, INK], [9, 9, 6, 2, '#5a3a26'],
    [6, 11, 12, 8, '#6b4a2f'], [7, 11, 10, 1, '#8f6a47'], [8, 13, 8, 1, '#4b3220'], [8, 16, 8, 1, '#4b3220'], [6, 18, 12, 2, '#2f2422'],
    [7, 20, 4, 3, '#3d4a45'], [13, 20, 4, 3, '#3d4a45'], [17, 11, 3, 5, '#6b4a2f'], [18, 5, 3, 7, '#5c3a22'], [18, 3, 1, 3, '#efe8dc'], [20, 3, 1, 3, '#efe8dc'],
    [0, 13, 13, 2, '#8a5a34'], [0, 13, 13, 1, '#b07a48'], [2, 7, 2, 14, '#a8adb5'], [1, 8, 1, 3, '#a8adb5'], [1, 17, 1, 3, '#a8adb5'], [4, 9, 1, 10, '#efe0b4'], [10, 14, 3, 3, '#c98f6b'],
  ],
  chef: [
    [8, 0, 8, 3, '#8f3b22'], [7, 2, 10, 3, '#8b949d'], [7, 2, 10, 1, '#cfd4d8'], [8, 5, 8, 5, '#d09a74'], [9, 6, 2, 1, INK], [13, 6, 2, 1, INK], [14, 5, 1, 4, '#8b3a2e'], [8, 8, 8, 3, '#6b3a20'], [10, 9, 4, 1, '#3a1d12'],
    [4, 10, 16, 3, '#8c7763'], [4, 10, 16, 1, '#b8a48e'], [5, 13, 14, 7, '#7a2430'], [6, 13, 1, 7, '#9c3a46'], [5, 15, 14, 1, '#d0a13e'], [11, 13, 2, 7, '#d0a13e'], [5, 18, 14, 2, '#2f2422'], [11, 18, 2, 2, '#f2c14a'],
    [6, 20, 5, 3, '#4b3a34'], [13, 20, 5, 3, '#4b3a34'], [2, 11, 3, 7, '#8b949d'], [19, 11, 3, 7, '#8b949d'], [2, 18, 3, 2, '#d09a74'], [19, 18, 3, 2, '#d09a74'],
    [0, 4, 1, 16, '#6b4427'], [0, 0, 5, 5, '#6a727b'], [0, 0, 5, 1, '#cfd4d8'], [20, 19, 1, 3, '#d0a13e'], [19, 21, 3, 1, '#d0a13e'],
  ],
  drac: [
    [6, 1, 9, 3, '#2f6a58'], [4, 3, 12, 6, '#3f7f6a'], [1, 6, 9, 4, '#3f7f6a'], [1, 6, 8, 1, '#6fb394'], [5, 3, 9, 1, '#6fb394'], [1, 9, 8, 1, '#efe8dc'], [2, 10, 7, 1, '#7a1f2a'], [2, 11, 7, 1, '#2f6a58'],
    [6, 5, 3, 2, '#f2c14a'], [7, 5, 1, 2, INK], [1, 7, 1, 1, INK], [11, 0, 1, 3, '#d7f0c8'], [14, 0, 1, 4, '#d7f0c8'], [16, 2, 2, 7, '#2f4a3a'], [15, 5, 2, 6, '#3d5f45'],
    [9, 9, 9, 7, '#3f7f6a'], [9, 10, 4, 6, '#a9c9a0'], [9, 12, 4, 1, '#7fa97e'], [9, 14, 4, 1, '#7fa97e'], [15, 9, 4, 8, '#2f6a58'], [18, 8, 1, 2, '#d7f0c8'], [19, 11, 1, 2, '#d7f0c8'], [20, 14, 1, 2, '#d7f0c8'],
    [5, 12, 5, 2, '#3f7f6a'], [3, 13, 3, 2, '#3f7f6a'], [2, 15, 1, 2, '#efe8dc'], [4, 15, 1, 2, '#efe8dc'], [6, 14, 1, 2, '#efe8dc'],
    [8, 16, 13, 5, '#3f7f6a'], [10, 17, 8, 1, '#6fb394'], [19, 15, 4, 4, '#2f6a58'], [21, 10, 2, 6, '#3f7f6a'], [20, 8, 3, 3, '#6fb394'],
    [0, 20, 24, 3, '#1f4a55'], [1, 20, 6, 1, '#7fc0c4'], [12, 21, 7, 1, '#3f7f88'], [19, 20, 4, 1, '#7fc0c4'],
  ],
  noye: [
    [8, 3, 8, 8, '#7fa79a'], [7, 2, 10, 3, '#2f4a3a'], [6, 4, 2, 9, '#2f4a3a'], [15, 4, 2, 7, '#3d5f45'], [10, 5, 1, 8, '#3d5f45'],
    [9, 6, 2, 2, '#0f2226'], [13, 6, 2, 2, '#0f2226'], [9, 6, 1, 1, '#d7f58a'], [13, 6, 1, 1, '#d7f58a'], [11, 9, 4, 2, '#1c2f30'], [12, 9, 1, 1, '#cfe0d2'],
    [7, 11, 11, 7, '#5f8579'], [9, 12, 7, 1, '#7fa79a'], [9, 14, 7, 1, '#7fa79a'], [7, 16, 11, 5, '#4b4a3a'], [9, 17, 2, 5, '#3a3a2d'], [14, 17, 2, 4, '#3a3a2d'],
    [2, 11, 6, 3, '#7fa79a'], [0, 13, 3, 2, '#7fa79a'], [0, 15, 1, 2, '#a9c9bb'], [2, 15, 1, 2, '#a9c9bb'],
    [17, 12, 3, 7, '#7fa79a'], [18, 19, 1, 2, '#a9c9bb'], [20, 18, 1, 2, '#a9c9bb'], [16, 10, 2, 6, '#3d5f45'],
    [4, 21, 17, 2, '#2c5a63'], [2, 22, 20, 1, '#3f7f88'], [7, 21, 4, 1, '#7fc0c4'],
  ],
};

export function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex.getContext());
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** Peint une liste de rectangles, cernée d'encre. */
export function paintSprite(c: CanvasRenderingContext2D, rects: R[]) {
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) {
    c.fillStyle = INK;
    for (const [x, y, w, h] of rects) c.fillRect(x + dx, y + dy, w, h);
  }
  for (const [x, y, w, h, col] of rects) { c.fillStyle = col; c.fillRect(x + 1, y + 1, w, h); }
}

export function makeTextures(scene: Phaser.Scene) {
  for (const [key, rects] of Object.entries(SPRITES)) {
    canvas(scene, key, 26, 26, (c) => paintSprite(c, rects));
  }
  canvas(scene, 'riviere', 120, 96, drawRiver);
  canvas(scene, 'foret', 120, 96, drawForest);
  canvas(scene, 'champs', 120, 96, drawFields);
  canvas(scene, 'auberge', 120, 58, drawInn);
  canvas(scene, 'mine-fond', 120, 96, drawMine);
  canvas(scene, 'gour', 120, 96, drawPool);
}

/** Petit bruit stable, pour semer étoiles, herbes et reflets. */
export const noise = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

function drawRiver(c: CanvasRenderingContext2D) {
  const rect = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  ['#1b2f45', '#24405a', '#33566c', '#507680', '#7f9a8c', '#c2ae7f', '#dd9a5c'].forEach((col, i) => rect(0, i * 7, 120, 8, col));
  for (let i = 0; i < 26; i++) rect(noise(i) * 120, noise(i + 50) * 18, 1, 1, '#cfdccb');
  rect(88, 6, 8, 10, '#f3e6b8'); rect(87, 7, 10, 8, '#f3e6b8'); rect(90, 9, 2, 2, '#d9c88f');
  for (let x = 0; x < 120; x++) rect(x, 40 - 7 * Math.sin(x / 17) - 3 * Math.sin(x / 6), 1, 30, '#3a5560');
  rect(24, 22, 5, 14, '#2b424d'); rect(23, 21, 1, 2, '#2b424d'); rect(26, 21, 1, 2, '#2b424d'); rect(29, 21, 1, 2, '#2b424d'); rect(26, 26, 1, 2, '#f0b35a');
  for (let x = 0; x < 120; x++) rect(x, 47 - 3 * Math.sin(x / 9 + 2), 1, 20, '#243d40');
  for (const [x, h] of [[4, 34], [13, 27], [104, 30], [114, 38]]) {
    rect(x, 52 - h * 0.5, 2, h * 0.5, '#1a2a2b');
    for (let k = 0; k < 5; k++) rect(x - 6 + k, 50 - h + k * 4.5, 14 - k * 2 + (k % 2) * 3, 5, k % 2 ? '#1c3232' : '#21393a');
  }
  rect(0, 52, 120, 14, '#2e5f69');
  for (let i = 0; i < 46; i++) rect(noise(i + 9) * 120, 53 + noise(i + 70) * 12, 3 + noise(i) * 7, 1, i % 4 ? '#3f7f88' : '#d3b47d');
  rect(0, 65, 120, 31, '#3d4a2c'); rect(0, 65, 120, 1, '#6d7a42');
  for (let i = 0; i < 90; i++) rect(noise(i + 200) * 120, 67 + noise(i + 300) * 28, 1, 2, i % 3 ? '#54643a' : '#2d3823');
  for (let i = 0; i < 11; i++) { const x = noise(i + 400) * 120; rect(x, 56, 1, 10, '#7a7a45'); rect(x, 54, 1, 3, '#5b3a22'); }
}

type Fill = (x: number, y: number, w: number, h: number, col: string) => void;
const filler = (c: CanvasRenderingContext2D): Fill => (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

function drawMine(c: CanvasRenderingContext2D) {
  const rect = filler(c);
  rect(0, 0, 120, 96, '#1c1a20');
  for (let i = 0; i < 120; i++) rect(noise(i) * 124 - 4, noise(i + 90) * 62, 5 + noise(i + 7) * 9, 3 + noise(i + 3) * 4, ['#2a262c', '#332d32', '#231f26'][i % 3]);
  rect(44, 18, 34, 50, '#0d0b10'); rect(48, 14, 26, 6, '#0d0b10');
  for (const x of [38, 78]) { rect(x, 12, 6, 56, '#5c3a22'); rect(x, 12, 2, 56, '#8a5a34'); }
  rect(34, 9, 54, 6, '#6b4427'); rect(34, 9, 54, 1, '#a5743f');
  for (const x of [20, 98]) { rect(x, 28, 2, 9, '#6b4427'); rect(x - 2, 22, 6, 7, '#e8742c'); rect(x - 1, 20, 4, 7, '#f4c04a'); rect(x, 22, 2, 3, '#fff2c0'); c.globalAlpha = 0.1; rect(x - 16, 10, 34, 32, '#f4c04a'); rect(x - 9, 15, 20, 22, '#f4c04a'); c.globalAlpha = 1; }
  for (let i = 0; i < 9; i++) rect(4 + noise(i + 44) * 110, 10 + noise(i + 61) * 44, 2, 1, i % 2 ? '#cfd4d8' : '#8b949d');
  rect(0, 65, 120, 31, '#463a32'); rect(0, 65, 120, 1, '#6e5c4c');
  for (let i = 0; i < 80; i++) rect(noise(i + 200) * 120, 67 + noise(i + 300) * 27, 2, 1, i % 3 ? '#5a4a3e' : '#332a25');
  for (let k = 0; k < 6; k++) rect(56 - k * 3, 66 + k * 5, 10 + k * 6, 2, '#5c3a22');
  for (let k = 0; k < 30; k++) { rect(57 - k * 0.55, 66 + k, 1, 1, '#a8adb5'); rect(64 + k * 0.55, 66 + k, 1, 1, '#a8adb5'); }
}

function drawPool(c: CanvasRenderingContext2D) {
  const rect = filler(c);
  ['#0f1a2a', '#14243a', '#1b3145', '#24434f', '#2d5557'].forEach((col, i) => rect(0, i * 9, 120, 10, col));
  for (let i = 0; i < 30; i++) rect(noise(i) * 120, noise(i + 50) * 22, 1, 1, '#9fb8c4');
  rect(52, 5, 12, 12, '#e6ecd8'); rect(51, 7, 14, 8, '#e6ecd8'); rect(55, 8, 3, 3, '#c0ccb8');
  for (let x = 0; x < 120; x++) rect(x, 38 - 9 * Math.abs(Math.cos(x / 38)) - 2 * Math.sin(x / 5), 1, 26, '#12232c');
  for (const [x, w] of [[-2, 14], [12, 7], [101, 8], [110, 13]]) { rect(x, 8, w, 50, '#0c181d'); rect(x + w - 1, 8, 1, 50, '#1d333a'); }
  for (let i = 0; i < 14; i++) rect((i < 7 ? 2 + i * 3 : 84 + i * 2.6), 8, 1, 16 + noise(i + 5) * 22, '#1c3a34');
  rect(0, 48, 120, 20, '#0f2a34'); rect(0, 48, 120, 1, '#2f5f68');
  for (let i = 0; i < 40; i++) rect(noise(i + 9) * 120, 50 + noise(i + 70) * 16, 4 + noise(i) * 9, 1, i % 3 ? '#1d4450' : '#4a7f86');
  for (let k = 0; k < 7; k++) rect(56 - k + noise(k) * 4, 50 + k * 2, 6 + noise(k + 3) * 4, 1, '#cfd8c0');
  rect(0, 66, 120, 30, '#232f24'); rect(0, 66, 120, 1, '#4b5f3f');
  for (let i = 0; i < 80; i++) rect(noise(i + 200) * 120, 68 + noise(i + 300) * 26, 1, 2, i % 3 ? '#34452f' : '#18221a');
  for (let i = 0; i < 10; i++) { const x = noise(i + 500) * 116, y = 69 + noise(i + 520) * 22; rect(x, y, 3, 1, '#e4eee4'); rect(x + 1, y - 1, 1, 3, '#e4eee4'); rect(x + 1, y, 1, 1, '#a9c9bb'); }
}

function drawInn(c: CanvasRenderingContext2D) {
  const rect = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  rect(0, 0, 120, 58, '#4a2f22');
  for (let i = 0; i < 9; i++) rect(i * 14, 0, 1, 58, '#3b241a');
  rect(0, 0, 120, 5, '#2d1b14'); rect(0, 5, 120, 1, '#6d4630');
  rect(48, 14, 26, 38, '#6e655e'); rect(46, 12, 30, 4, '#8a8078'); rect(53, 24, 16, 28, '#1d1010');
  rect(55, 40, 12, 10, '#b83a1e'); rect(57, 35, 8, 13, '#e8742c'); rect(59, 32, 3, 14, '#f4c04a'); rect(63, 38, 2, 8, '#f4c04a'); rect(54, 49, 14, 2, '#3b241a');
  rect(10, 14, 20, 16, '#2d1b14'); rect(12, 16, 16, 12, '#24405a'); rect(19, 16, 2, 12, '#2d1b14'); rect(12, 21, 16, 2, '#2d1b14'); rect(24, 17, 2, 2, '#f3e6b8');
  rect(88, 17, 26, 2, '#2d1b14'); rect(90, 11, 4, 6, '#a5743f'); rect(97, 12, 3, 5, '#6f9a4a'); rect(103, 10, 5, 7, '#7c8590');
  rect(86, 33, 30, 2, '#2d1b14'); rect(88, 26, 9, 7, '#8a5a34'); rect(88, 28, 9, 1, '#2d1b14'); rect(100, 27, 5, 6, '#c99655');
  rect(0, 52, 120, 6, '#2d1b14'); rect(0, 52, 120, 1, '#6d4630');
}

function drawForest(c: CanvasRenderingContext2D) {
  const rect = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  rect(0, 0, 120, 96, '#16302f');
  ['#1d3d3a', '#2a5148', '#3b6a55', '#58865f'].forEach((col, i) => rect(18 + i * 9, 10 + i * 7, 84 - i * 18, 56 - i * 7, col));
  rect(52, 42, 16, 24, '#86a869');
  for (let i = 0; i < 16; i++) { const x = noise(i + 31) * 120; rect(x, 0, 2 + noise(i) * 3, 66, i % 2 ? '#1a3432' : '#214340'); }
  for (const [x, w] of [[-3, 12], [16, 8], [30, 5], [86, 6], [98, 9], [112, 12]]) {
    rect(x, 0, w, 68, '#2c241f'); rect(x, 0, 2, 68, '#40332a');
    for (let k = 0; k < 6; k++) rect(x + 3 + noise(k + x) * (w - 5), 8 + k * 10, 1, 5, '#1d1714');
  }
  for (let i = 0; i < 40; i++) rect(noise(i + 80) * 126 - 6, noise(i + 120) * 16 - 4, 14, 6, i % 2 ? '#14292a' : '#1c3a37');
  rect(0, 65, 120, 31, '#2f3f28'); rect(0, 65, 120, 1, '#51653a');
  for (let i = 0; i < 80; i++) rect(noise(i + 200) * 120, 67 + noise(i + 300) * 28, 1, 2, i % 3 ? '#465a32' : '#232e1f');
  for (let i = 0; i < 9; i++) { const x = noise(i + 500) * 118, y = 70 + noise(i + 520) * 22; rect(x, y, 3, 1, '#b8482e'); rect(x + 1, y + 1, 1, 1, '#efe0b4'); }
}

function drawFields(c: CanvasRenderingContext2D) {
  const rect = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  ['#3f6f8f', '#5588a0', '#74a2ab', '#9dbdaf', '#d3d3a4', '#f0d58c'].forEach((col, i) => rect(0, i * 7, 120, i === 5 ? 20 : 8, col));
  for (const [x, y, w] of [[10, 9, 22], [16, 7, 10], [70, 15, 28], [78, 13, 12], [48, 24, 18]]) rect(x, y, w, 3, '#e9ead2');
  for (let x = 0; x < 120; x++) rect(x, 42 - 5 * Math.sin(x / 21 + 1), 1, 30, '#7f9a5b');
  rect(80, 27, 10, 12, '#a08b6d'); rect(78, 24, 14, 4, '#8f3b22'); rect(84, 17, 3, 8, '#a08b6d'); rect(83, 14, 5, 3, '#8f3b22'); rect(84, 33, 3, 6, '#3c2b20');
  for (let x = 0; x < 120; x++) rect(x, 50 - 3 * Math.sin(x / 13), 1, 18, '#94a350');
  for (let x = 0; x < 120; x += 2) rect(x, 52 + (x % 6 ? 0 : 1), 1, 13, x % 4 ? '#e2bb4e' : '#c0953a');
  for (let i = 0; i < 5; i++) { rect(i * 28 + 5, 57, 2, 11, '#6b4427'); } rect(0, 59, 120, 1, '#8a5a34'); rect(0, 63, 120, 1, '#8a5a34');
  rect(0, 66, 120, 30, '#5a7038'); rect(0, 66, 120, 1, '#86984a');
  for (let i = 0; i < 90; i++) rect(noise(i + 200) * 120, 68 + noise(i + 300) * 27, 1, 2, i % 3 ? '#718a45' : '#465a2f');
  for (let i = 0; i < 9; i++) rect(noise(i + 610) * 118, 70 + noise(i + 640) * 22, 1, 1, i % 2 ? '#efe0b4' : '#d8482e');
}
