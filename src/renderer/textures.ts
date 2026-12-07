// Texturas de ambiente em pixel art (16 px por unidade de mundo).
import * as THREE from 'three';
import { makeCanvas, noiseFill, px, seeded, shade, toTexture } from './pixel';

const cache = new Map<string, THREE.Texture>();
const memo = (key: string, make: () => THREE.Texture) => {
  let t = cache.get(key);
  if (!t) { t = make(); cache.set(key, t); }
  return t;
};

// ---------------- chão ----------------
/** Grama 32x32 = 2x2 unidades. Neutra o bastante p/ ser tingida por bioma. */
export const grassTex = () => memo('grass', () => {
  const { c, ctx } = makeCanvas(32, 32);
  const r = seeded(11);
  noiseFill(ctx, ['#5f9e3f', '#579538', '#66a646', '#548f35'], 0, 0, 32, 32, r);
  for (let i = 0; i < 70; i++) { const x = Math.floor(r() * 32), y = Math.floor(r() * 31); px(ctx, '#7cc152', x, y); px(ctx, '#6aae48', x, y + 1); }
  for (let i = 0; i < 40; i++) px(ctx, '#47802d', Math.floor(r() * 32), Math.floor(r() * 32));
  for (let i = 0; i < 4; i++) px(ctx, r() > 0.5 ? '#fde68a' : '#f9a8d4', Math.floor(r() * 32), Math.floor(r() * 32));
  return toTexture(c, true);
});

/** Neve (topo do terreno no Ato III). */
export const snowTex = () => memo('snow', () => {
  const { c, ctx } = makeCanvas(32, 32);
  const r = seeded(13);
  noiseFill(ctx, ['#eef4ff', '#e6eefc', '#f6f9ff', '#dde7f7'], 0, 0, 32, 32, r);
  for (let i = 0; i < 30; i++) px(ctx, '#c9d6ec', Math.floor(r() * 32), Math.floor(r() * 32));
  for (let i = 0; i < 12; i++) px(ctx, '#ffffff', Math.floor(r() * 32), Math.floor(r() * 32));
  for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 30), y = Math.floor(r() * 30); px(ctx, '#8a8178', x, y, 2, 1); px(ctx, '#ffffff', x, y - 1, 2, 1); }
  return toTexture(c, true);
});

/** Face frontal com camada de neve (Ato III). */
export const snowSoilTex = () => memo('snowSoil', () => {
  const { c, ctx } = makeCanvas(64, 64);
  const r = seeded(43);
  noiseFill(ctx, ['#5a5560', '#524d58', '#625c68'], 0, 0, 64, 64, r);
  noiseFill(ctx, ['#46414c', '#3f3a45'], 0, 34, 64, 30, r);
  for (let i = 0; i < 30; i++) { const x = Math.floor(r() * 62), y = 10 + Math.floor(r() * 50); px(ctx, '#8c93a6', x, y, 2, 2); px(ctx, '#b9c4d8', x, y, 1, 1); }
  noiseFill(ctx, ['#f4f8ff', '#e6eefc', '#ffffff'], 0, 0, 64, 6, r);
  for (let x = 0; x < 64; x++) { const d = Math.floor(r() * 4); px(ctx, '#dbe6f7', x, 6, 1, d); }
  for (let i = 0; i < 6; i++) { const x = Math.floor(r() * 62); px(ctx, '#a5f3fc', x, 6, 1, 3 + Math.floor(r() * 4)); }
  return toTexture(c, true);
});

// ---------------- chãos dos novos cenários ----------------
/** Areia (deserto). */
export const sandTex = () => memo('sand', () => {
  const { c, ctx } = makeCanvas(32, 32);
  const r = seeded(15);
  noiseFill(ctx, ['#e9cf9a', '#e3c68e', '#efd7a6', '#dcbd84'], 0, 0, 32, 32, r);
  for (let y = 3; y < 32; y += 7) for (let x = 0; x < 32; x++) if ((x + y) % 9 < 5) px(ctx, '#d4b07a', x, y + Math.round(Math.sin(x / 4) * 1));
  for (let i = 0; i < 8; i++) px(ctx, '#b8935f', Math.floor(r() * 32), Math.floor(r() * 32));
  return toTexture(c, true);
});
export const sandSoilTex = () => memo('sandSoil', () => {
  const { c, ctx } = makeCanvas(64, 64);
  const r = seeded(45);
  noiseFill(ctx, ['#c99c62', '#bf925a', '#d1a76c'], 0, 0, 64, 64, r);
  for (let y = 10; y < 64; y += 9) px(ctx, '#a97d48', 0, y, 64, 2);
  noiseFill(ctx, ['#e9cf9a', '#efd7a6'], 0, 0, 64, 6, r);
  return toTexture(c, true);
});

/** Lajotas de pedra (esgoto, cidade, templo — o tom vem do bioma). */
export const stoneTileTex = () => memo('stoneTile', () => {
  const { c, ctx } = makeCanvas(32, 32);
  const r = seeded(17);
  px(ctx, '#5c5a60', 0, 0, 32, 32);
  for (let y = 0; y < 32; y += 16) for (let x = 0; x < 32; x += 16) {
    const b = ['#b4b0b8', '#aaa6ae', '#bdb9c0'][Math.floor(r() * 3)];
    px(ctx, b, x + 1, y + 1, 14, 14); px(ctx, shade(b, 0.18), x + 1, y + 1, 14, 1); px(ctx, shade(b, -0.2), x + 1, y + 14, 14, 1);
    for (let k = 0; k < 4; k++) px(ctx, shade(b, -0.12), x + 2 + Math.floor(r() * 12), y + 2 + Math.floor(r() * 12));
  }
  for (let i = 0; i < 3; i++) { let x = Math.floor(r() * 30), y = Math.floor(r() * 30); for (let k = 0; k < 5; k++) { px(ctx, '#6b6870', x, y); x += r() > 0.5 ? 1 : 0; y++; } }
  return toTexture(c, true);
});
export const rockSoilTex = () => memo('rockSoil', () => {
  const { c, ctx } = makeCanvas(64, 64);
  const r = seeded(47);
  noiseFill(ctx, ['#57535c', '#4e4a53', '#605b66'], 0, 0, 64, 64, r);
  for (let y = 0, row = 0; y < 64; y += 8, row++) for (let x = -(row % 2) * 8; x < 64; x += 16) { px(ctx, '#423f47', x, y, 16, 1); px(ctx, '#423f47', x, y, 1, 8); }
  noiseFill(ctx, ['#8f8b95', '#9a96a0'], 0, 0, 64, 4, r);
  return toTexture(c, true);
});

/** Rocha vulcânica com rachaduras de lava (brilham via emissiveMap). */
export const lavaTex = () => memo('lava', () => {
  const { c, ctx } = makeCanvas(32, 32);
  const r = seeded(19);
  noiseFill(ctx, ['#3a2624', '#33211f', '#422b28', '#2c1c1a'], 0, 0, 32, 32, r);
  for (let i = 0; i < 4; i++) {
    let x = Math.floor(r() * 32), y = Math.floor(r() * 32);
    for (let k = 0; k < 14; k++) { px(ctx, k % 3 ? '#ff6a1a' : '#ffd166', (x + 32) % 32, (y + 32) % 32); x += Math.floor(r() * 3) - 1; y += r() > 0.5 ? 1 : 0; }
  }
  return toTexture(c, true);
});
/** Só as rachaduras (mapa de brilho do chão de lava). */
export const lavaGlowTex = () => memo('lavaGlow', () => {
  const src = lavaTex().image as HTMLCanvasElement;
  const { c, ctx } = makeCanvas(32, 32);
  const d = src.getContext('2d')!.getImageData(0, 0, 32, 32);
  for (let i = 0; i < d.data.length; i += 4) if (d.data[i] < 200) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; }
  ctx.putImageData(d, 0, 0);
  return toTexture(c, true);
});
export const lavaSoilTex = () => memo('lavaSoil', () => {
  const { c, ctx } = makeCanvas(64, 64);
  const r = seeded(49);
  noiseFill(ctx, ['#2a1a18', '#241614', '#311f1c'], 0, 0, 64, 64, r);
  for (let i = 0; i < 6; i++) { let x = Math.floor(r() * 64); for (let y = 8; y < 64; y++) { if (r() > 0.6) x += r() > 0.5 ? 1 : -1; px(ctx, y % 4 ? '#c2410c' : '#fb923c', x, y); } }
  noiseFill(ctx, ['#3a2624', '#422b28'], 0, 0, 64, 5, r);
  return toTexture(c, true);
});

/** Cinzas/rocha escura com pó de cristal (submundo). */
export const ashTex = () => memo('ash', () => {
  const { c, ctx } = makeCanvas(32, 32);
  const r = seeded(21);
  noiseFill(ctx, ['#4a4552', '#433e4b', '#514b5a', '#3c3744'], 0, 0, 32, 32, r);
  for (let i = 0; i < 6; i++) px(ctx, '#c4b5fd', Math.floor(r() * 32), Math.floor(r() * 32));
  for (let i = 0; i < 10; i++) px(ctx, '#2e2a35', Math.floor(r() * 32), Math.floor(r() * 32), 2, 1);
  return toTexture(c, true);
});

/** Nuvem (reino celeste). */
export const cloudTex = () => memo('cloud', () => {
  const { c, ctx } = makeCanvas(32, 32);
  const r = seeded(23);
  noiseFill(ctx, ['#ffffff', '#f6f9ff', '#eef4ff'], 0, 0, 32, 32, r);
  for (let i = 0; i < 6; i++) { const x = Math.floor(r() * 28), y = Math.floor(r() * 28); px(ctx, '#e1e9fb', x, y, 4, 1); px(ctx, '#e1e9fb', x + 1, y + 1, 2, 1); }
  return toTexture(c, true);
});
export const cloudSoilTex = () => memo('cloudSoil', () => {
  const { c, ctx } = makeCanvas(64, 64);
  const r = seeded(51);
  noiseFill(ctx, ['#f4f7ff', '#eaf0ff', '#ffffff'], 0, 0, 64, 64, r);
  for (let x = 0; x < 64; x += 8) { const h = 40 + Math.floor(r() * 18); px(ctx, '#d8e2f7', x, h, 8, 64 - h); px(ctx, '#c7d3ee', x + 2, h + 4, 4, 64 - h); }
  return toTexture(c, true);
});

/** Trilha de terra: u = 2 unidades ao longo do x; v = largura inteira, bordas irregulares transparentes. */
export const dirtPathTex = () => memo('dirtPath', () => {
  const { c, ctx } = makeCanvas(32, 64);
  const r = seeded(21);
  noiseFill(ctx, ['#a07c50', '#94724a', '#ab875a', '#8c6a42'], 0, 0, 32, 64, r);
  for (let i = 0; i < 40; i++) px(ctx, r() > 0.5 ? '#6f5535' : '#c8a878', Math.floor(r() * 32), Math.floor(r() * 64));
  for (let i = 0; i < 6; i++) { const x = Math.floor(r() * 30), y = 8 + Math.floor(r() * 48); px(ctx, '#7d7368', x, y, 2, 1); px(ctx, '#a39a8e', x, y - 1, 1, 1); }
  for (let x = 0; x < 32; x++) {
    const top = 2 + Math.floor(r() * 5), bot = 2 + Math.floor(r() * 5);
    ctx.clearRect(x, 0, 1, top);
    ctx.clearRect(x, 64 - bot, 1, bot);
    px(ctx, '#7a5c38', x, top);
    px(ctx, '#7a5c38', x, 63 - bot);
  }
  return toTexture(c, true);
});

/** Paralelepípedos (cidade): 32x64, mesma convenção da trilha, com meio-fio. */
export const cobblePathTex = () => memo('cobblePath', () => {
  const { c, ctx } = makeCanvas(32, 64);
  const r = seeded(31);
  px(ctx, '#4a4650', 0, 0, 32, 64);
  for (let y = 2, row = 0; y < 62; y += 6, row++) {
    for (let x = -(row % 2) * 4; x < 32; x += 8) {
      const base = ['#8d8a94', '#7f7c88', '#999aa3', '#857f7a'][Math.floor(r() * 4)];
      px(ctx, base, x + 1, y + 1, 6, 4);
      px(ctx, shade(base, 0.25), x + 1, y + 1, 5, 1);
      px(ctx, shade(base, -0.25), x + 2, y + 4, 5, 1);
    }
  }
  px(ctx, '#6b6872', 0, 0, 32, 2); px(ctx, '#b4b0ba', 0, 1, 32, 1);
  px(ctx, '#6b6872', 0, 62, 32, 2); px(ctx, '#3a3640', 0, 62, 32, 1);
  return toTexture(c, true);
});

/** Face frontal do terreno (visível no 2D): borda de grama + camadas de terra. 64x64 = 4x4 unidades. */
export const soilTex = () => memo('soil', () => {
  const { c, ctx } = makeCanvas(64, 64);
  const r = seeded(41);
  noiseFill(ctx, ['#6b4a2f', '#634429', '#734f33'], 0, 0, 64, 64, r);
  noiseFill(ctx, ['#553923', '#4d331f'], 0, 34, 64, 30, r);
  for (let i = 0; i < 30; i++) { const x = Math.floor(r() * 62), y = 10 + Math.floor(r() * 50); px(ctx, '#8a8178', x, y, 2, 2); px(ctx, '#a89e92', x, y, 1, 1); }
  for (let i = 0; i < 8; i++) { let x = Math.floor(r() * 64); for (let y = 6; y < 6 + 4 + r() * 8; y++) { px(ctx, '#3d2a18', x, y); if (r() > 0.6) x++; } }
  noiseFill(ctx, ['#5f9e3f', '#66a646', '#579538'], 0, 0, 64, 5, r);
  for (let x = 0; x < 64; x++) { const d = Math.floor(r() * 4); px(ctx, '#4f8a33', x, 5, 1, d); }
  px(ctx, '#7cc152', 0, 0, 64, 1);
  return toTexture(c, true);
});

// ---------------- construções ----------------
const wallBase = (ctx: CanvasRenderingContext2D, style: WallStyle, w: number, h: number, r: () => number) => {
  if (style === 'brick') {
    px(ctx, '#6e3b2c', 0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 4, row++) for (let x = -(row % 2) * 4; x < w; x += 8) {
      const b = ['#a5533b', '#b55e43', '#9a4c36'][Math.floor(r() * 3)];
      px(ctx, b, x + 1, y + 1, 7, 3); px(ctx, shade(b, 0.2), x + 1, y + 1, 6, 1);
    }
  } else if (style === 'plaster') {
    noiseFill(ctx, ['#efe3c8', '#e8dbbd', '#f3e9d2'], 0, 0, w, h, r);
    for (let x = 0; x < w; x += 16) px(ctx, '#5b3a22', x, 0, 2, h);
    px(ctx, '#5b3a22', 0, 0, w, 2); px(ctx, '#5b3a22', 0, h - 2, w, 2);
    for (let x = 0; x < w - 16; x += 16) for (let y = 2; y < h - 3; y++) if ((y + x) % 14 === 0) px(ctx, '#5b3a22', x + 2 + ((y * 13) % 12), y, 2, 2);
  } else if (style === 'stone') {
    px(ctx, '#4b4a52', 0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 6, row++) for (let x = -(row % 2) * 5; x < w; x += 10) {
      const b = ['#8e8b95', '#7e7b86', '#9a97a0'][Math.floor(r() * 3)];
      px(ctx, b, x + 1, y + 1, 9, 5); px(ctx, shade(b, 0.2), x + 1, y + 1, 8, 1); px(ctx, shade(b, -0.2), x + 2, y + 5, 8, 1);
    }
  } else {
    for (let x = 0; x < w; x += 4) {
      const b = ['#9a6b3f', '#8c5f36', '#a5754a'][Math.floor(r() * 3)];
      px(ctx, b, x, 0, 4, h); px(ctx, shade(b, -0.35), x + 3, 0, 1, h);
      for (let k = 0; k < h / 10; k++) px(ctx, shade(b, -0.25), x + 1, Math.floor(r() * h), 1, 2);
    }
  }
};

export type WallStyle = 'brick' | 'plaster' | 'stone' | 'wood';

/** Parede lateral repetível (16x16 = 1 unidade). */
export const wallTex = (style: WallStyle) => memo(`wall-${style}`, () => {
  const { c, ctx } = makeCanvas(32, 32);
  wallBase(ctx, style, 32, 32, seeded(50 + style.length));
  return toTexture(c, true);
});

/** Fachada com porta, janelas iluminadas e floreiras. Tamanho em unidades -> 16 px/unidade. */
export function facadeTex(style: WallStyle, wUnits: number, hUnits: number, opts: { floors: number; sign?: string; seed: number }) {
  return memo(`facade-${style}-${wUnits}-${hUnits}-${opts.floors}-${opts.sign ?? ''}-${opts.seed}`, () => {
    const W = Math.round(wUnits * 16), H = Math.round(hUnits * 16);
    const { c, ctx } = makeCanvas(W, H);
    const r = seeded(opts.seed);
    wallBase(ctx, style, W, H, r);
    // porta
    const dw = 14, dh = 24, dx = Math.floor(W / 2 - dw / 2), dy = H - dh;
    px(ctx, '#3b2414', dx - 2, dy - 2, dw + 4, dh + 2);
    px(ctx, '#7a4a26', dx, dy, dw, dh);
    for (let x = dx + 3; x < dx + dw; x += 4) px(ctx, '#5f3a1d', x, dy, 1, dh);
    px(ctx, '#fcd34d', dx + dw - 4, dy + 12, 2, 2);
    // janelas
    const win = (x: number, y: number) => {
      px(ctx, '#3b2414', x - 1, y - 1, 14, 14);
      px(ctx, '#ffd27a', x, y, 12, 12);
      px(ctx, '#ffefb8', x + 1, y + 1, 4, 4);
      px(ctx, '#3b2414', x + 5, y, 2, 12); px(ctx, '#3b2414', x, y + 5, 12, 2);
      px(ctx, '#6b3f1f', x - 2, y + 12, 16, 3);
      for (let i = 0; i < 6; i++) px(ctx, r() > 0.5 ? '#f472b6' : '#4ade80', x - 1 + i * 2 + Math.floor(r() * 2), y + 11, 1, 1);
    };
    const floorH = H / opts.floors;
    for (let f = 0; f < opts.floors; f++) {
      const y = Math.floor(H - floorH * (f + 1) + floorH * 0.28);
      if (f === 0) { win(8, y); win(W - 20, y); }
      else for (let x = 8; x < W - 12; x += 24) win(x, y);
      if (f > 0) px(ctx, '#5b3a22', 0, Math.floor(H - floorH * f) - 1, W, 2);
    }
    if (opts.sign) {
      const sw = Math.min(W - 8, opts.sign.length * 5 + 8);
      const sx = Math.floor(W / 2 - sw / 2), sy = dy - 12;
      px(ctx, '#3b2414', sx - 1, sy - 1, sw + 2, 11);
      px(ctx, '#c08a4b', sx, sy, sw, 9);
      ctx.fillStyle = '#3b2414';
      ctx.font = 'bold 8px monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(opts.sign, sx + 4, sy + 1);
    }
    return toTexture(c, true);
  });
}

/** Telhas: 16x16 = 1 unidade (UV de mundo do ExtrudeGeometry). */
export const roofTex = (color: string) => memo(`roof-${color}`, () => {
  const { c, ctx } = makeCanvas(16, 16);
  px(ctx, shade(color, -0.45), 0, 0, 16, 16);
  for (let y = 0, row = 0; y < 16; y += 4, row++) for (let x = -(row % 2) * 4; x < 16; x += 8) {
    px(ctx, color, x + 1, y, 7, 3);
    px(ctx, shade(color, 0.25), x + 1, y, 6, 1);
    px(ctx, shade(color, -0.25), x + 6, y + 1, 2, 2);
  }
  return toTexture(c, true);
});

export const awningTex = (a: string, b: string) => memo(`awning-${a}-${b}`, () => {
  const { c, ctx } = makeCanvas(16, 16);
  for (let x = 0; x < 16; x += 4) px(ctx, x % 8 === 0 ? a : b, x, 0, 4, 16);
  px(ctx, '#00000033', 0, 14, 16, 2);
  return toTexture(c, true);
});

// ---------------- céu e parallax ----------------
export const skyTex = (cols: readonly string[] = ['#24183f', '#6a4a8c', '#e48a72', '#ffd49a']) => memo(`sky-${cols.join()}`, () => {
  const { c, ctx } = makeCanvas(4, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, cols[0]);
  g.addColorStop(0.45, cols[1]);
  g.addColorStop(0.75, cols[2]);
  g.addColorStop(1, cols[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

/** Faixa de montanhas (repete em x). Ocupa a metade de baixo; o resto é transparente. */
export const mountainsTex = (cols: readonly string[] = ['#7d5f96', '#5b4677']) => memo(`mountains-${cols.join()}`, () => {
  const W = 256, H = 96;
  const { c, ctx } = makeCanvas(W, H);
  const r = seeded(77);
  const ridge = (base: number, amp: number, color: string, snow: boolean) => {
    let y = base;
    const heights: number[] = [];
    for (let x = 0; x < W; x++) {
      y += (r() - 0.5) * 3;
      const peak = base - amp * Math.abs(Math.sin((x / W) * Math.PI * 3 + base));
      y = y * 0.85 + peak * 0.15;
      heights.push(Math.round(y));
    }
    heights[W - 1] = heights[0]; // emenda
    heights.forEach((hy, x) => {
      px(ctx, color, x, hy, 1, H - hy);
      if (snow && hy < base - amp * 0.75) px(ctx, '#f1e4f3', x, hy, 1, 2);
    });
  };
  ridge(52, 26, cols[0], true);
  ridge(70, 14, cols[1], false);
  return toTexture(c, true);
});

export const treelineTex = (color = '#2c3a3a') => memo(`treeline-${color}`, () => {
  const W = 128, H = 48;
  const { c, ctx } = makeCanvas(W, H);
  const r = seeded(88);
  px(ctx, color, 0, 38, W, 10);
  for (let x = -6; x < W + 6; x += 5 + Math.floor(r() * 4)) {
    const h = 16 + Math.floor(r() * 18), w = 5 + Math.floor(r() * 4);
    for (let k = 0; k < h; k++) {
      const half = Math.max(1, Math.round((k / h) * w));
      for (let dx = -half; dx <= half; dx++) px(ctx, k % 5 === 0 ? shade(color, 0.12) : color, ((x + dx) % W + W) % W, 44 - h + k);
    }
  }
  return toTexture(c, true);
});
