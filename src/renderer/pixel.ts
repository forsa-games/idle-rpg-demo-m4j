// Utilitários de pixel art procedural (canvas -> textura Three com NearestFilter).
// Toda a arte é gerada em código: zero assets externos. Trocar por spritesheets depois.
import * as THREE from 'three';

export const PX_PER_UNIT = 13; // densidade de pixels dos sprites no mundo

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

/** Textura pixelada. `tiling` = repetível (chão/paredes) com mipmaps p/ não cintilar no 2.5D. */
export function toTexture(c: HTMLCanvasElement, tiling = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  if (tiling) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.NearestMipmapLinearFilter;
    t.anisotropy = 4;
  } else {
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
  }
  return t;
}

/** RNG determinístico (texturas iguais a cada carregamento). */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** amt > 0 clareia, amt < 0 escurece. */
export function shade(hex: string, amt: number) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v: number) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

/** Binariza o alpha (bordas nítidas) e adiciona contorno de 1px: transforma desenho de canvas em pixel art. */
export function pixelize(c: HTMLCanvasElement, outline: string | null = '#1a1020') {
  const ctx = c.getContext('2d')!;
  const { width: w, height: h } = c;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (d[i * 4 + 3] >= 110) { d[i * 4 + 3] = 255; solid[i] = 1; } else d[i * 4 + 3] = 0;
  }
  if (outline) {
    const [r, g, b] = hexToRgb(outline);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) continue;
      const n = (x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w]);
      if (n) { d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Desenha um mapa de caracteres (pixel art "à mão"). '.' = transparente. */
export function drawMap(ctx: CanvasRenderingContext2D, rows: string[], pal: Record<string, string>, ox = 0, oy = 0) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  });
}

export function px(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function ellipse(ctx: CanvasRenderingContext2D, color: string, cx: number, cy: number, rx: number, ry: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function poly(ctx: CanvasRenderingContext2D, color: string, pts: [number, number][]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Ruído de cor por pixel sobre uma área (textura base). */
export function noiseFill(ctx: CanvasRenderingContext2D, colors: string[], x: number, y: number, w: number, h: number, rnd: () => number) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(ctx, colors[Math.floor(rnd() * colors.length)], i, j);
}

/** Box com UVs escalados por face p/ repetir a textura em unidades de mundo. */
export function tiledBox(w: number, h: number, d: number, tile: { top: number; front: number; side: number; frontV?: number }) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const scale: [number, number][] = [
    [d / tile.side, h / tile.side], [d / tile.side, h / tile.side],
    [w / tile.top, d / tile.top], [w / tile.top, d / tile.top],
    [w / tile.front, h / (tile.frontV ?? tile.front)], [w / tile.front, h / (tile.frontV ?? tile.front)],
  ];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * scale[f][0], uv.getY(i) * scale[f][1]);
  }
  return g;
}

/** Texto como sprite (dano, rótulos). A textura é própria do sprite: libere-a ao remover. */
export function textSprite(text: string, color: string, size = 1): THREE.Sprite {
  const font = '900 44px Nunito, ui-sans-serif, system-ui, sans-serif';
  const probe = makeCanvas(1, 1).ctx;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 16;
  const { c, ctx } = makeCanvas(w, 60);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20,10,30,0.9)';
  ctx.strokeText(text, w / 2, 30);
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  const h = 0.5 * size;
  sprite.scale.set(h * (w / 60), h, 1);
  sprite.renderOrder = 20;
  sprite.userData.ownMap = true;
  return sprite;
}
