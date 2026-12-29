import type Phaser from 'phaser';
import { canvas, noise } from './art';
import { buildMap, closeBridge, MAP_H, MAP_W, regionAt, type Tile, type WorldMap } from './engine/map';

/** Pixels par case dans les textures, et à l'écran. */
export const PX = 16;
export const CELL = 64;

let cached: WorldMap | null = null;
export const worldMap = () => (cached ??= buildMap());
let closed: WorldMap | null = null;
/** Même carte, pont barré. */
export const closedMap = () => (closed ??= closeBridge(worldMap()));

export function makeMapTextures(scene: Phaser.Scene) {
  canvas(scene, 'sol', MAP_W * PX, MAP_H * PX, drawGround);
  canvas(scene, 'chene', 28, 34, (c) => tree(c, ['#1f3f2b', '#2d5a36', '#427a43', '#5f9a50']));
  canvas(scene, 'hetre', 28, 34, (c) => tree(c, ['#2b3f22', '#47602c', '#66803a', '#8a9f4c']));
  canvas(scene, 'sapin', 24, 36, pine);
  canvas(scene, 'rocher', 18, 16, (c) => {
    const r = pen(c);
    r(1, 5, 16, 10, INK); r(4, 2, 10, 13, INK); r(2, 6, 14, 8, '#6f7478'); r(5, 3, 8, 5, '#8f9599'); r(5, 3, 5, 2, '#b3b8ba'); r(3, 12, 12, 2, '#4f5458');
  });
  canvas(scene, 'auberge-carte', 100, 86, (c) => house(c, 100, 86, '#a5402a', true));
  canvas(scene, 'maison-0', 68, 66, (c) => house(c, 68, 66, '#b98a3e', false));
  canvas(scene, 'maison-1', 68, 66, (c) => house(c, 68, 66, '#7d5a3c', false));
  canvas(scene, 'ferme', 68, 60, (c) => house(c, 68, 60, '#c9a24a', false));
  canvas(scene, 'forge', 68, 66, (c) => {
    house(c, 68, 66, '#5a6068', false);
    const r = pen(c);
    r(48, 0, 13, 20, INK); r(49, 1, 11, 18, '#6e655e'); r(51, 0, 7, 3, '#e8742c'); r(53, 0, 3, 2, '#f4c04a');
    r(6, 44, 19, 20, INK); r(8, 46, 15, 18, '#2a1712'); r(10, 54, 11, 8, '#b83a1e'); r(12, 51, 7, 10, '#e8742c'); r(14, 48, 3, 12, '#f4c04a');
    r(44, 54, 16, 5, INK); r(45, 55, 14, 3, '#8b949d'); r(48, 59, 8, 5, INK); r(49, 59, 6, 5, '#6a727b');
  });
  canvas(scene, 'etal', 40, 36, (c) => {
    const r = pen(c);
    r(3, 10, 3, 24, INK); r(34, 10, 3, 24, INK); r(4, 10, 1, 24, '#7a5230'); r(35, 10, 1, 24, '#7a5230');
    r(0, 0, 40, 13, INK); for (let i = 0; i < 6; i++) r(1 + i * 6.4, 1, 6, 9 + (i % 2), i % 2 ? '#efe0b4' : '#c8402a');
    r(2, 21, 36, 14, INK); r(3, 22, 34, 12, '#8a5a34'); r(3, 22, 34, 2, '#b07a48'); r(3, 28, 34, 1, '#5c3a22');
    r(6, 17, 6, 5, '#c98a3f'); r(14, 16, 5, 6, '#6f9a4a'); r(21, 18, 7, 4, '#8b949d'); r(30, 16, 4, 6, '#2f6f9a');
  });
  canvas(scene, 'barriere', 36, 18, (c) => {
    const r = pen(c);
    r(0, 3, 36, 12, INK); r(1, 4, 34, 4, '#a5743f'); r(1, 10, 34, 4, '#8a5a34');
    for (const x of [3, 16, 29]) { r(x - 1, 0, 6, 18, INK); r(x, 1, 4, 16, '#6b4427'); r(x, 1, 1, 16, '#a5743f'); }
    r(12, 6, 13, 6, INK); r(13, 7, 11, 4, '#c8402a');
  });
  canvas(scene, 'panier', 18, 14, (c) => {
    const r = pen(c);
    r(1, 4, 13, 9, INK); r(2, 5, 11, 7, '#a5743f'); r(2, 7, 11, 1, '#7a5230'); r(2, 10, 11, 1, '#7a5230'); r(12, 3, 3, 10, INK); r(13, 4, 1, 8, '#5c3a22');
    r(14, 9, 4, 2, '#e2bb4e'); r(15, 6, 3, 1, '#e2bb4e'); r(14, 12, 3, 1, '#f3d576');
  });
  canvas(scene, 'indice', 12, 12, (c) => {
    const r = pen(c);
    r(4, 0, 4, 12, INK); r(0, 4, 12, 4, INK); r(2, 2, 8, 8, INK); r(5, 1, 2, 10, '#f2c14a'); r(1, 5, 10, 2, '#f2c14a'); r(3, 3, 6, 6, '#f2c14a'); r(5, 5, 2, 2, '#ffffff');
  });
  canvas(scene, 'indice-bleu', 12, 12, (c) => {
    const r = pen(c);
    r(4, 0, 4, 12, INK); r(0, 4, 12, 4, INK); r(2, 2, 8, 8, INK); r(5, 1, 2, 10, '#6fb8f0'); r(1, 5, 10, 2, '#6fb8f0'); r(3, 3, 6, 6, '#6fb8f0'); r(5, 5, 2, 2, '#ffffff');
  });
  canvas(scene, 'chapelle', 68, 100, chapel);
  canvas(scene, 'puits', 22, 26, (c) => {
    const r = pen(c);
    r(1, 12, 20, 13, INK); r(2, 13, 18, 11, '#8a9094'); r(4, 14, 14, 4, '#1c3a48'); r(2, 19, 18, 1, '#6a7074'); r(8, 20, 1, 4, '#6a7074'); r(14, 20, 1, 4, '#6a7074');
    r(2, 3, 2, 11, '#6b4427'); r(18, 3, 2, 11, '#6b4427'); r(0, 0, 22, 5, INK); r(1, 1, 20, 3, '#a5402a');
  });
}

const INK = '#1a1216';
type Pen = (x: number, y: number, w: number, h: number, col: string) => void;
const pen = (c: CanvasRenderingContext2D): Pen => (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

function drawGround(c: CanvasRenderingContext2D) {
  const r = pen(c);
  const { tiles } = worldMap();
  const at = (x: number, y: number): Tile => tiles[Math.min(MAP_H - 1, Math.max(0, y))][Math.min(MAP_W - 1, Math.max(0, x))];
  const isPath = (t: Tile) => t === 'chemin' || t === 'pont' || t === 'porte';
  const wet = (t: Tile) => t === 'eau' || t === 'pont';
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const X = x * PX, Y = y * PX, t = at(x, y), n = y * MAP_W + x;
    // La limite entre deux régions ondule, pour ne pas tracer un trait droit.
    const region = regionAt(y + Math.round(Math.sin(x * 0.9) * 0.8 + noise(n + 5000) * 1.6 - 0.8));
    const [g0, g1, g2] = region === 'foret' ? ['#3f5a34', '#4c6a3b', '#334a2c'] : region === 'riviere' ? ['#4a6444', '#587550', '#3d553a'] : ['#6b8a42', '#7d9d4c', '#5a773a'];
    r(X, Y, PX, PX, g0);
    for (let i = 0; i < 7; i++) r(X + noise(n * 9 + i) * 15, Y + noise(n * 5 + i + 40) * 14, 1, 2, i % 2 ? g1 : g2);
    if (noise(n + 900) > 0.93) { const fx = X + 4 + noise(n) * 8, fy = Y + 5 + noise(n + 3) * 6; r(fx, fy, 2, 2, region === 'riviere' ? '#c8d8d0' : region === 'foret' ? '#b8482e' : '#efe0b4'); }

    if (t === 'eau' || t === 'pont') {
      r(X, Y, PX, PX, '#2e6673');
      for (let i = 0; i < 4; i++) r(X + noise(n * 3 + i) * 11, Y + 2 + noise(n * 7 + i) * 12, 3 + noise(n + i) * 3, 1, i % 2 ? '#4a8f98' : '#255663');
      if (!wet(at(x, y - 1))) { r(X, Y, PX, 3, '#4a3b2a'); r(X, Y + 3, PX, 1, '#7fc0c4'); }
      if (!wet(at(x, y + 1))) { r(X, Y + 14, PX, 2, '#6d7a52'); }
    }
    if (t === 'pont') {
      r(X, Y, PX, PX, '#8a5a34');
      for (let i = 0; i < 4; i++) { r(X, Y + i * 4, PX, 1, '#5c3a22'); r(X + noise(n + i) * 12, Y + i * 4 + 2, 3, 1, '#a5743f'); }
      if (at(x - 1, y) !== 'pont') r(X, Y, 2, PX, '#3c2b20');
      if (at(x + 1, y) !== 'pont') r(X + 14, Y, 2, PX, '#3c2b20');
    }
    if (t === 'chemin' || t === 'terre' || t === 'porte') {
      const [p0, p1, p2] = region === 'foret' ? ['#8a7350', '#9c845e', '#6f5b40'] : ['#b59a68', '#c8ae7a', '#98804f'];
      r(X, Y, PX, PX, p0);
      for (let i = 0; i < 6; i++) r(X + noise(n * 4 + i) * 14, Y + noise(n * 6 + i) * 14, 2, 1, i % 2 ? p1 : p2);
      // Bords mangés par l'herbe.
      for (let i = 0; i < PX; i += 2) {
        const d = 1 + Math.floor(noise(n * 11 + i) * 3);
        if (!isPath(at(x, y - 1))) r(X + i, Y, 2, d, g0);
        if (!isPath(at(x, y + 1))) r(X + i, Y + PX - d, 2, d, g0);
        if (!isPath(at(x - 1, y))) r(X, Y + i, d, 2, g0);
        if (!isPath(at(x + 1, y))) r(X + PX - d, Y + i, d, 2, g0);
      }
    }
    if (t === 'ble') {
      r(X, Y, PX, PX, '#a87f30');
      for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) {
        const h = noise(n * 13 + i * 3 + k) * 2;
        r(X + i * 2, Y + k * 5 + h, 1, 4, i % 2 ? '#d9b04a' : '#c49a3c'); r(X + i * 2, Y + k * 5 + h, 1, 1, '#f3d576');
      }
    }
    if (t === 'cloture') { r(X, Y + 5, PX, 2, '#7a5230'); r(X, Y + 10, PX, 2, '#7a5230'); r(X + 2, Y + 2, 3, 12, '#5c3a22'); r(X + 11, Y + 2, 3, 12, '#5c3a22'); r(X, Y + 5, PX, 1, '#a5743f'); }
  }
}

function tree(c: CanvasRenderingContext2D, [dark, mid, light, top]: string[]) {
  const r = pen(c);
  r(11, 22, 6, 12, INK); r(12, 22, 4, 11, '#5c3a22'); r(12, 22, 1, 11, '#7a5230');
  r(6, 0, 16, 26, INK); r(2, 4, 24, 19, INK); r(0, 8, 28, 11, INK);
  r(7, 1, 14, 24, dark); r(3, 5, 22, 17, dark); r(1, 9, 26, 9, dark);
  r(7, 2, 13, 16, mid); r(3, 7, 20, 9, mid);
  r(8, 3, 9, 8, light); r(4, 8, 9, 5, light); r(16, 9, 6, 4, light);
  r(9, 3, 5, 3, top); r(5, 8, 4, 2, top); r(17, 9, 3, 1, top);
  for (let i = 0; i < 12; i++) r(4 + noise(i + 7) * 19, 5 + noise(i + 19) * 17, 2, 1, i % 2 ? dark : light);
}

function pine(c: CanvasRenderingContext2D) {
  const r = pen(c);
  r(9, 28, 6, 8, INK); r(10, 28, 4, 7, '#4d3322');
  for (let k = 0; k < 4; k++) {
    const y = k * 7, w = 8 + k * 5;
    r(12 - w / 2 - 1, y + 3, w + 2, 7, INK); r(12 - w / 4 - 1, y, w / 2 + 2, 4, INK);
    r(12 - w / 2, y + 4, w, 5, '#1f4038'); r(12 - w / 4, y + 1, w / 2, 4, '#2c564a'); r(12 - w / 2 + 1, y + 4, w / 2, 2, '#3b6f5a');
  }
}

function house(c: CanvasRenderingContext2D, w: number, h: number, roof: string, inn: boolean) {
  const r = pen(c);
  const wall = 34, top = h - wall;
  r(4, top - 4, w - 8, wall + 4, INK); r(5, top, w - 10, wall - 1, '#d9c9a0');
  r(5, h - 6, w - 10, 5, '#8a8078');
  for (let x = 5; x < w - 6; x += 15) r(x, top, 3, wall - 6, '#5c3a22');
  r(5, top + 12, w - 10, 2, '#5c3a22'); r(w - 9, top, 3, wall - 6, '#5c3a22');
  r(0, 6, w, top - 2, INK); r(3, 2, w - 6, 5, INK);
  for (let y = 0; y < top - 5; y += 4) for (let x = 0; x < w - 4; x += 6) {
    r(2 + x, 7 + y, 6, 4, roof); r(2 + x + ((y / 4) % 2) * 3, 7 + y, 1, 4, 'rgba(0,0,0,.28)'); r(2 + x, 7 + y, 6, 1, 'rgba(255,255,255,.14)');
  }
  r(4, 3, w - 8, 3, 'rgba(255,255,255,.22)');
  r(w - 2, 6, 2, top - 2, INK);
  const win = (x: number) => { r(x, top + 14, 10, 9, INK); r(x + 1, top + 15, 8, 7, inn ? '#f4c04a' : '#6f93a0'); r(x + 4, top + 15, 1, 7, INK); r(x + 1, top + 18, 8, 1, INK); };
  if (inn) {
    r(34, top + 9, 32, 25, INK); r(36, top + 11, 13, 22, '#7a4a28'); r(51, top + 11, 13, 22, '#7a4a28'); r(47, top + 21, 1, 2, '#e8b53a'); r(52, top + 21, 1, 2, '#e8b53a');
    win(14); win(76);
    r(70, 1, 10, 8, INK); r(71, 0, 8, 8, '#8a8078');
    r(40, top - 12, 20, 16, INK); r(41, top - 11, 18, 14, '#efe0b4'); r(45, top - 8, 7, 8, '#c98a3f'); r(52, top - 7, 3, 5, '#c98a3f'); r(45, top - 9, 7, 2, '#ffffff');
  } else {
    r(28, top + 10, 12, 24, INK); r(29, top + 11, 10, 22, '#6b4427'); r(37, top + 21, 1, 2, '#e8b53a');
    win(10); win(48);
  }
}

function chapel(c: CanvasRenderingContext2D) {
  const r = pen(c);
  r(4, 44, 60, 56, INK); r(5, 46, 58, 53, '#a9a598'); r(5, 94, 58, 5, '#7f7c72');
  for (let i = 0; i < 26; i++) r(6 + noise(i + 5) * 52, 48 + noise(i + 60) * 44, 4, 1, '#8f8b80');
  r(0, 34, 68, 16, INK); for (let y = 0; y < 3; y++) for (let x = 0; x < 10; x++) { r(2 + x * 6.4, 36 + y * 4, 6, 4, '#4f6478'); r(2 + x * 6.4, 36 + y * 4, 6, 1, '#6d859a'); }
  r(23, 12, 22, 40, INK); r(24, 14, 20, 38, '#b9b5a8'); r(20, 6, 28, 9, INK); r(22, 7, 24, 7, '#4f6478'); r(28, 2, 12, 6, INK); r(29, 3, 10, 5, '#6d859a');
  r(33, 0, 2, 4, '#e8b53a'); r(30, 20, 8, 12, INK); r(31, 21, 6, 10, '#2a3b46'); r(32, 24, 4, 4, '#e8b53a');
  r(26, 68, 16, 32, INK); r(28, 70, 12, 30, '#6b4427'); r(33, 70, 1, 30, '#4a2f1c');
  for (const x of [11, 50]) { r(x, 60, 8, 18, INK); r(x + 1, 61, 6, 16, '#3f7fa0'); r(x + 1, 66, 6, 3, '#c8402a'); r(x + 3, 61, 2, 16, '#e8b53a'); }
}
