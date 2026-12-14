// Texturas de ambiente em estilo animação 2D cel-shaded (vetoriais, sem pixelização).
import * as THREE from 'three';
import { ellipse, makeCanvas, roundRect, seeded, setInk, shade, toTexture } from './pixel';

const cache = new Map<string, THREE.Texture>();
const memo = (key: string, make: () => THREE.Texture) => {
  let t = cache.get(key);
  if (!t) { t = make(); cache.set(key, t); }
  return t;
};

/** Helper: executa `draw(ox, oy)` com repetição nas bordas para tiling perfeito. */
function wrapDraw(S: number, draw: (ox: number, oy: number) => void) {
  for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) draw(ox, oy);
}
function wrapX(W: number, draw: (ox: number) => void) {
  for (const ox of [-W, 0, W]) draw(ox);
}

// ---------------- chão (256x256 = 2x2 unidades) ----------------
export const grassTex = () => memo('grass', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(11);
  ctx.fillStyle = '#5fa141';
  ctx.fillRect(0, 0, S, S);
  // manchas suaves de grama
  for (let i = 0; i < 18; i++) {
    const x = r() * S, y = r() * S, rx = 18 + r() * 28, ry = 10 + r() * 16;
    const col = r() > 0.5 ? '#6db44c' : '#528d37';
    wrapDraw(S, (ox, oy) => ellipse(ctx, col, x + ox, y + oy, rx, ry, r() * 0.4));
  }
  // tufos curvos de animação
  for (let i = 0; i < 28; i++) {
    const x = r() * S, y = r() * S, h = 8 + r() * 7;
    wrapDraw(S, (ox, oy) => {
      ctx.strokeStyle = '#7bd057';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(x + ox - 4, y + oy - h * 0.7, x + ox - 7, y + oy - h);
      ctx.moveTo(x + ox + 2, y + oy); ctx.quadraticCurveTo(x + ox + 5, y + oy - h * 0.7, x + ox + 7, y + oy - h * 0.9);
      ctx.stroke();
    });
  }
  // florzinhas suaves
  for (let i = 0; i < 6; i++) {
    const x = r() * S, y = r() * S, col = r() > 0.5 ? '#fde68a' : '#f9a8d4';
    wrapDraw(S, (ox, oy) => {
      for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; ellipse(ctx, col, x + ox + Math.cos(a) * 3.5, y + oy + Math.sin(a) * 3.5, 2.5, 2.5); }
      ellipse(ctx, '#f59e0b', x + ox, y + oy, 2, 2);
    });
  }
  return toTexture(c, true);
});

export const snowTex = () => memo('snow', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(13);
  ctx.fillStyle = '#edf3ff';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 14; i++) {
    const x = r() * S, y = r() * S, rx = 24 + r() * 34, ry = 10 + r() * 14;
    const col = r() > 0.45 ? '#dbe7fb' : '#f8fbff';
    wrapDraw(S, (ox, oy) => ellipse(ctx, col, x + ox, y + oy, rx, ry, -0.1));
  }
  // pequenos brilhos de gelo
  for (let i = 0; i < 16; i++) {
    const x = r() * S, y = r() * S;
    wrapDraw(S, (ox, oy) => ellipse(ctx, '#ffffff', x + ox, y + oy, 2.5, 2.5));
  }
  return toTexture(c, true);
});

export const sandTex = () => memo('sand', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(15);
  ctx.fillStyle = '#e7ca91';
  ctx.fillRect(0, 0, S, S);
  for (let y = 20; y < S; y += 36) {
    ctx.strokeStyle = '#d3af73';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 0; x <= S; x += 16) {
      const yy = y + Math.sin((x / S) * Math.PI * 2 + y * 0.1) * 7;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    ctx.strokeStyle = '#f4dfb1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 16) {
      const yy = y - 3 + Math.sin((x / S) * Math.PI * 2 + y * 0.1) * 7;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const x = r() * S, y = r() * S;
    wrapDraw(S, (ox, oy) => ellipse(ctx, '#b9935f', x + ox, y + oy, 4 + r() * 3, 2.5));
  }
  return toTexture(c, true);
});

export const stoneTileTex = () => memo('stoneTile', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(17);
  ctx.fillStyle = '#4f4c57';
  ctx.fillRect(0, 0, S, S);
  const STEP = 64;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * STEP + (row % 2 ? STEP / 2 : 0), y = row * STEP;
      const base = ['#9e9aa6', '#928e9b', '#aba7b3'][Math.floor(r() * 3)];
      wrapDraw(S, (ox, oy) => {
        roundRect(ctx, x + ox + 3, y + oy + 3, STEP - 6, STEP - 6, 8, base, '#2b2833', 2.4);
        ctx.fillStyle = shade(base, 0.22);
        ctx.beginPath(); ctx.roundRect(x + ox + 7, y + oy + 6, STEP - 18, 7, 3); ctx.fill();
      });
    }
  }
  return toTexture(c, true);
});

export const lavaTex = () => memo('lava', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(19);
  ctx.fillStyle = '#33201e';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 14; i++) {
    const x = r() * S, y = r() * S, rx = 20 + r() * 26, ry = 14 + r() * 20;
    wrapDraw(S, (ox, oy) => ellipse(ctx, '#412926', x + ox, y + oy, rx, ry));
  }
  // rios suaves de magma
  for (let i = 0; i < 5; i++) {
    const y0 = r() * S, x0 = r() * S, ang = r() * Math.PI * 2;
    const x1 = x0 + Math.cos(ang) * 75, y1 = y0 + Math.sin(ang) * 75;
    wrapDraw(S, (ox, oy) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy); ctx.quadraticCurveTo((x0 + x1) / 2 + ox + 12, (y0 + y1) / 2 + oy - 12, x1 + ox, y1 + oy); ctx.stroke();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy); ctx.quadraticCurveTo((x0 + x1) / 2 + ox + 12, (y0 + y1) / 2 + oy - 12, x1 + ox, y1 + oy); ctx.stroke();
    });
  }
  return toTexture(c, true);
});

export const lavaGlowTex = () => memo('lavaGlow', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(19);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 14; i++) { r(); r(); r(); r(); } // avança RNG igual ao lavaTex
  for (let i = 0; i < 5; i++) {
    const y0 = r() * S, x0 = r() * S, ang = r() * Math.PI * 2;
    const x1 = x0 + Math.cos(ang) * 75, y1 = y0 + Math.sin(ang) * 75;
    wrapDraw(S, (ox, oy) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy); ctx.quadraticCurveTo((x0 + x1) / 2 + ox + 12, (y0 + y1) / 2 + oy - 12, x1 + ox, y1 + oy); ctx.stroke();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy); ctx.quadraticCurveTo((x0 + x1) / 2 + ox + 12, (y0 + y1) / 2 + oy - 12, x1 + ox, y1 + oy); ctx.stroke();
    });
  }
  return toTexture(c, true);
});

export const ashTex = () => memo('ash', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(21);
  ctx.fillStyle = '#474252';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) {
    const x = r() * S, y = r() * S;
    wrapDraw(S, (ox, oy) => ellipse(ctx, r() > 0.5 ? '#3b3645' : '#554f62', x + ox, y + oy, 18 + r() * 24, 12 + r() * 14));
  }
  for (let i = 0; i < 12; i++) {
    const x = r() * S, y = r() * S;
    wrapDraw(S, (ox, oy) => {
      ctx.fillStyle = '#c4b5fd';
      ctx.beginPath(); ctx.moveTo(x + ox, y + oy - 5); ctx.lineTo(x + ox + 4, y + oy); ctx.lineTo(x + ox, y + oy + 5); ctx.lineTo(x + ox - 4, y + oy); ctx.closePath(); ctx.fill();
    });
  }
  return toTexture(c, true);
});

export const cloudTex = () => memo('cloud', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(23);
  ctx.fillStyle = '#f8fbff';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 18; i++) {
    const x = r() * S, y = r() * S, rad = 22 + r() * 24;
    wrapDraw(S, (ox, oy) => {
      ellipse(ctx, '#e2ebfc', x + ox + 3, y + oy + 5, rad, rad * 0.72);
      ellipse(ctx, '#ffffff', x + ox, y + oy, rad, rad * 0.72);
    });
  }
  return toTexture(c, true);
});

// ---------------- corte frontal do terreno (penhasco 2D / borda 2.5D) ----------------
/**
 * Corte rochoso do penhasco (face frontal do chão): lajes irregulares empilhadas com contorno de tinta,
 * brilho no topo-esquerdo e sombra no canto de baixo (cel-shading), como em objective.png / objective2.png.
 */
function drawCliffBase(ctx: CanvasRenderingContext2D, S: number, _bg: string, dark: string, rock: string, r: () => number) {
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, shade(dark, -0.2));
  g.addColorStop(1, shade(dark, -0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const ink = shade(dark, -0.6);
  let y = 22;
  let row = 0;
  while (y < S + 10) {
    const rh = 34 + r() * 26;
    let x = -r() * 40;
    const startX = x;
    while (x < startX + S) {
      const w = 34 + r() * 46;
      const j = () => (r() - 0.5) * 7;
      const pts: [number, number][] = [
        [x + 3 + j(), y + 3 + j()], [x + w * 0.5 + j(), y + 1 + j()], [x + w - 3 + j(), y + 4 + j()],
        [x + w - 2 + j(), y + rh * 0.55 + j()], [x + w - 5 + j(), y + rh - 3 + j()], [x + w * 0.45 + j(), y + rh - 1 + j()],
        [x + 4 + j(), y + rh - 4 + j()], [x + 2 + j(), y + rh * 0.45 + j()],
      ];
      const tone = row % 2 ? shade(rock, -0.06 + r() * 0.1) : shade(rock, r() * 0.1);
      wrapX(S, (ox) => {
        ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + ox, py) : ctx.moveTo(px + ox, py))); ctx.closePath();
        ctx.fillStyle = tone; ctx.fill();
        ctx.save(); ctx.clip();
        // sombra cel (baixo-direita) e brilho (faixa superior)
        ctx.fillStyle = shade(tone, -0.24);
        ctx.beginPath(); ctx.moveTo(x + ox + w * 0.55, y + rh + 4); ctx.lineTo(x + ox + w + 4, y + rh * 0.2); ctx.lineTo(x + ox + w + 4, y + rh + 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = shade(tone, 0.2);
        ctx.fillRect(x + ox, y, w, 6);
        ctx.restore();
        setInk(ctx, 2.6, ink); ctx.stroke();
        // fissura
        if (r() > 0.55) { setInk(ctx, 1.6, ink); ctx.beginPath(); ctx.moveTo(x + ox + w * 0.3, y + rh * 0.3); ctx.lineTo(x + ox + w * 0.42, y + rh * 0.6); ctx.lineTo(x + ox + w * 0.36, y + rh * 0.8); ctx.stroke(); }
      });
      x += w;
    }
    y += rh;
    row++;
  }
}

/** Faixa superior do penhasco (borda do chão) com contorno: neve, grama, areia... */
function drawLip(ctx: CanvasRenderingContext2D, S: number, col: string, hi: string, ink: string, depth: number, wave: number, freq: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(S, 0); ctx.lineTo(S, depth);
  for (let x = S; x >= 0; x -= 8) ctx.lineTo(x, depth + Math.sin((x / S) * Math.PI * 2 * freq) * wave + Math.sin((x / S) * Math.PI * 2 * freq * 2.3) * wave * 0.4);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = shade(col, -0.12); ctx.fillRect(0, depth * 0.62, S, depth);
  ctx.fillStyle = hi; ctx.fillRect(0, 0, S, depth * 0.28);
  ctx.restore();
  setInk(ctx, 3, ink); ctx.stroke();
}

export const soilTex = () => memo('soil', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(41);
  drawCliffBase(ctx, S, '#6b4a2f', '#4a3220', '#80593a', r);
  // raízes penduradas
  for (let x = 10; x < S; x += 22 + r() * 30) wrapX(S, (ox) => {
    const len = 18 + r() * 40;
    setInk(ctx, 5, '#2a1a0d'); ctx.beginPath(); ctx.moveTo(x + ox, 20); ctx.bezierCurveTo(x + ox + 6, 20 + len * 0.4, x + ox - 6, 20 + len * 0.7, x + ox + 2, 20 + len); ctx.stroke();
    setInk(ctx, 2.6, '#7a5230'); ctx.stroke();
  });
  drawLip(ctx, S, '#5fa141', '#8bd35f', '#2f5c1c', 32, 4, 6);
  return toTexture(c, true);
});

export const snowSoilTex = () => memo('snowSoil', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(43);
  drawCliffBase(ctx, S, '#59606f', '#3a3f4c', '#666e7e', r);
  // pingentes de gelo pendurados da borda de neve (vários tamanhos, brilho e contorno)
  const ice: [number, number, number][] = [];
  for (let x = 4; x < S; x += 7 + r() * 9) ice.push([x, 5 + r() * 6, 12 + Math.pow(r(), 1.6) * 46]);
  for (const [x, w, len] of ice) wrapX(S, (ox) => {
    const g = ctx.createLinearGradient(0, 38, 0, 38 + len);
    g.addColorStop(0, '#e0f2fe'); g.addColorStop(0.6, '#a5d8f5'); g.addColorStop(1, '#7cc4ec');
    ctx.beginPath(); ctx.moveTo(x + ox - w / 2, 36); ctx.quadraticCurveTo(x + ox - w * 0.2, 36 + len * 0.6, x + ox, 36 + len); ctx.quadraticCurveTo(x + ox + w * 0.25, 36 + len * 0.55, x + ox + w / 2, 36); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    setInk(ctx, 1.6, '#3b5a78'); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + ox - w * 0.18, 39); ctx.lineTo(x + ox - w * 0.05, 36 + len * 0.6); ctx.stroke();
  });
  drawLip(ctx, S, '#f4f8ff', '#ffffff', '#5d7290', 40, 4, 5);
  return toTexture(c, true);
});

export const sandSoilTex = () => memo('sandSoil', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(45);
  drawCliffBase(ctx, S, '#c99c62', '#9a6d3c', '#d8aa70', r);
  drawLip(ctx, S, '#edd29c', '#fbe9c3', '#8c6434', 30, 3, 4);
  return toTexture(c, true);
});

export const rockSoilTex = () => memo('rockSoil', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(47);
  drawCliffBase(ctx, S, '#56525e', '#3c3944', '#6f6b79', r);
  drawLip(ctx, S, '#9894a1', '#b9b5c2', '#2b2833', 18, 2, 5);
  return toTexture(c, true);
});

export const lavaSoilTex = () => memo('lavaSoil', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(49);
  drawCliffBase(ctx, S, '#2b1b19', '#190d0c', '#3d2724', r);
  for (let i = 0; i < 6; i++) {
    const x = 18 + i * 42;
    ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, 12); ctx.quadraticCurveTo(x + (r() - 0.5) * 20, S * 0.5, x + (r() - 0.5) * 18, S - 16); ctx.stroke();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  ctx.fillStyle = '#452b27'; ctx.fillRect(0, 0, S, 16);
  return toTexture(c, true);
});

export const cloudSoilTex = () => memo('cloudSoil', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  ctx.fillStyle = '#dbe7fc';
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x <= S; x += 42) {
    ellipse(ctx, '#c7d6f7', x, 42, 34, 28);
    ellipse(ctx, '#ffffff', x, 14, 34, 22);
  }
  return toTexture(c, true);
});

// ---------------- trilhas (256x256) ----------------
export const dirtPathTex = () => memo('dirtPath', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(21);
  // faixa central suave com bordas onduladas orgânicas
  ctx.fillStyle = '#99754c';
  ctx.beginPath();
  ctx.moveTo(0, 26);
  for (let x = 0; x <= S; x += 16) ctx.lineTo(x, 22 + Math.sin((x / S) * Math.PI * 4) * 5);
  for (let x = S; x >= 0; x -= 16) ctx.lineTo(x, S - 22 - Math.cos((x / S) * Math.PI * 4) * 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#735432'; ctx.lineWidth = 5; ctx.stroke();

  for (let i = 0; i < 24; i++) {
    const x = r() * S, y = 38 + r() * (S - 76);
    const col = r() > 0.5 ? '#b38d62' : '#85643e';
    wrapX(S, (ox) => ellipse(ctx, col, x + ox, y, 8 + r() * 14, 4 + r() * 6));
  }
  for (let i = 0; i < 14; i++) {
    const x = r() * S, y = 36 + r() * (S - 72);
    wrapX(S, (ox) => {
      ellipse(ctx, '#8b8378', x + ox, y, 5.5, 3.8);
      ellipse(ctx, '#b2a89c', x + ox - 1, y - 1, 3, 1.8);
    });
  }
  return toTexture(c, true);
});

export const cobblePathTex = () => memo('cobblePath', () => {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const r = seeded(31);
  ctx.fillStyle = '#484452';
  ctx.fillRect(0, 0, S, S);
  const RW = 42, RH = 34;
  for (let row = 0; row < 7; row++) {
    const y = 12 + row * RH;
    for (let col = 0; col < 7; col++) {
      const x = col * RW + (row % 2 ? RW / 2 : 0);
      const base = ['#96929e', '#868290', '#a4a0ac', '#8f8885'][Math.floor(r() * 4)];
      wrapX(S, (ox) => {
        roundRect(ctx, x + ox + 2, y + 2, RW - 4, RH - 4, 8, base, '#2b2833', 2);
        ctx.fillStyle = shade(base, 0.22);
        ctx.beginPath(); ctx.roundRect(x + ox + 5, y + 5, RW - 12, 5, 2); ctx.fill();
      });
    }
  }
  // meio-fio superior e inferior
  roundRect(ctx, -4, 0, S + 8, 12, 2, '#9a96a3', '#2b2833', 2);
  roundRect(ctx, -4, S - 12, S + 8, 12, 2, '#7d7987', '#2b2833', 2);
  return toTexture(c, true);
});

// ---------------- construções (64 px / unidade) ----------------
export type WallStyle = 'brick' | 'plaster' | 'stone' | 'wood';

const wallBase = (ctx: CanvasRenderingContext2D, style: WallStyle, w: number, h: number, r: () => number) => {
  if (style === 'brick') {
    ctx.fillStyle = '#6e3b2c'; ctx.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 16, row++) for (let x = -(row % 2) * 16; x < w; x += 32) {
      const b = ['#a8553d', '#b86146', '#9c4e38'][Math.floor(r() * 3)];
      roundRect(ctx, x + 2, y + 2, 28, 12, 3, b, '#4a251b', 1.6);
    }
  } else if (style === 'plaster') {
    ctx.fillStyle = '#efe3c8'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) ellipse(ctx, '#e6d7b7', r() * w, r() * h, 18, 12);
    for (let x = 0; x < w; x += 64) roundRect(ctx, x, 0, 8, h, 0, '#5b3a22', '#2f1c0e', 1.5);
    roundRect(ctx, 0, 0, w, 8, 0, '#5b3a22', '#2f1c0e', 1.5);
    roundRect(ctx, 0, h - 8, w, 8, 0, '#5b3a22', '#2f1c0e', 1.5);
  } else if (style === 'stone') {
    ctx.fillStyle = '#474550'; ctx.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 24, row++) for (let x = -(row % 2) * 20; x < w; x += 40) {
      const b = ['#8e8b95', '#7e7b86', '#9b98a2'][Math.floor(r() * 3)];
      roundRect(ctx, x + 2, y + 2, 36, 20, 5, b, '#2c2a33', 1.8);
    }
  } else {
    for (let x = 0; x < w; x += 16) {
      const b = ['#9a6b3f', '#8c5f36', '#a8774b'][Math.floor(r() * 3)];
      roundRect(ctx, x, 0, 16, h, 2, b, '#462b14', 1.8);
    }
  }
};

export const wallTex = (style: WallStyle) => memo(`wall-${style}`, () => {
  const { c, ctx } = makeCanvas(128, 128);
  wallBase(ctx, style, 128, 128, seeded(50 + style.length));
  return toTexture(c, true);
});

export function facadeTex(style: WallStyle, wUnits: number, hUnits: number, opts: { floors: number; sign?: string; seed: number }) {
  return memo(`facade-${style}-${wUnits}-${hUnits}-${opts.floors}-${opts.sign ?? ''}-${opts.seed}`, () => {
    const PPU = 48;
    const W = Math.round(wUnits * PPU), H = Math.round(hUnits * PPU);
    const { c, ctx } = makeCanvas(W, H);
    const r = seeded(opts.seed);
    wallBase(ctx, style, W, H, r);

    // porta em arco cel-shaded
    const dw = 42, dh = 72, dx = Math.floor(W / 2 - dw / 2), dy = H - dh;
    roundRect(ctx, dx - 5, dy - 5, dw + 10, dh + 6, 10, '#3b2414', '#1a0f07', 3);
    roundRect(ctx, dx, dy, dw, dh, 8, '#7a4a26', '#2a160a', 2);
    for (let x = dx + 10; x < dx + dw; x += 10) {
      ctx.strokeStyle = '#5a361a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, dy + 2); ctx.lineTo(x, H); ctx.stroke();
    }
    ellipse(ctx, '#fcd34d', dx + dw - 10, dy + 38, 4, 4);

    // janelas iluminadas + floreiras
    const win = (x: number, y: number) => {
      roundRect(ctx, x - 3, y - 3, 42, 42, 6, '#3b2414', '#1a0f07', 2.5);
      roundRect(ctx, x, y, 36, 36, 4, '#ffd47e', '#3b2414', 2);
      ctx.fillStyle = '#fff5cc'; ctx.fillRect(x + 4, y + 4, 12, 12);
      ctx.fillStyle = '#3b2414'; ctx.fillRect(x + 16, y, 4, 36); ctx.fillRect(x, y + 16, 36, 4);
      roundRect(ctx, x - 6, y + 36, 48, 9, 3, '#6b3f1f', '#1a0f07', 2);
      for (let i = 0; i < 6; i++) ellipse(ctx, r() > 0.5 ? '#f472b6' : '#4ade80', x + i * 7, y + 35, 3.5, 3);
    };

    const floorH = H / opts.floors;
    for (let f = 0; f < opts.floors; f++) {
      const y = Math.floor(H - floorH * (f + 1) + floorH * 0.28);
      if (f === 0) { win(22, y); win(W - 58, y); }
      else for (let x = 22; x < W - 40; x += 68) win(x, y);
      if (f > 0) roundRect(ctx, 0, Math.floor(H - floorH * f) - 3, W, 7, 0, '#5b3a22', '#1a0f07', 2);
    }

    if (opts.sign) {
      const sw = Math.min(W - 20, opts.sign.length * 14 + 26);
      const sx = Math.floor(W / 2 - sw / 2), sy = dy - 38;
      roundRect(ctx, sx, sy, sw, 28, 6, '#c89250', '#2a160a', 2.8);
      ctx.fillStyle = '#2a160a';
      ctx.font = '900 16px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.sign, sx + sw / 2, sy + 14);
    }
    return toTexture(c, true);
  });
}

export const roofTex = (color: string) => memo(`roof-${color}`, () => {
  const S = 128;
  const { c, ctx } = makeCanvas(S, S);
  ctx.fillStyle = shade(color, -0.4);
  ctx.fillRect(0, 0, S, S);
  for (let y = 0, row = 0; y < S; y += 24, row++) for (let x = -(row % 2) * 16; x < S; x += 32) {
    wrapDraw(S, (ox, oy) => roundRect(ctx, x + ox + 2, y + oy + 2, 28, 20, 6, color, shade(color, -0.55), 2));
  }
  return toTexture(c, true);
});

export const awningTex = (a: string, b: string) => memo(`awning-${a}-${b}`, () => {
  const S = 128;
  const { c, ctx } = makeCanvas(S, S);
  for (let x = 0; x < S; x += 32) { ctx.fillStyle = (x / 32) % 2 === 0 ? a : b; ctx.fillRect(x, 0, 32, S); }
  ctx.fillStyle = '#00000033'; ctx.fillRect(0, S - 10, S, 10);
  return toTexture(c, true);
});

// ---------------- céu e parallax suave ----------------
export const skyTex = (cols: readonly string[] = ['#24183f', '#6a4a8c', '#e48a72', '#ffd49a']) => memo(`sky-${cols.join()}`, () => {
  const { c, ctx } = makeCanvas(8, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, cols[0]);
  g.addColorStop(0.45, cols[1]);
  g.addColorStop(0.76, cols[2]);
  g.addColorStop(1, cols[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
});

/** Montanhas suaves em curvas vetoriais (zero degraus pixelados, costura em X perfeita). */
export const mountainsTex = (cols: readonly string[] = ['#7d5f96', '#5b4677']) => memo(`mountains-${cols.join()}`, () => {
  const W = 512, H = 192;
  const { c, ctx } = makeCanvas(W, H);
  const r = seeded(77);
  const drawRidge = (base: number, amp: number, color: string, snow: boolean, peaks: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= peaks; i++) {
      const x = (i / peaks) * W;
      const up = i % 2 === 1;
      const y = up ? base - amp * (0.65 + r() * 0.45) : base + amp * (0.15 + r() * 0.25);
      pts.push([x, y]);
    }
    pts[pts.length - 1][1] = pts[0][1];

    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const mx = (x0 + x1) / 2;
      ctx.quadraticCurveTo(x0, y0, mx, (y0 + y1) / 2);
    }
    ctx.lineTo(W, pts[pts.length - 1][1]);
    ctx.lineTo(W, H);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, base - amp, 0, H);
    g.addColorStop(0, color);
    g.addColorStop(1, shade(color, -0.25));
    ctx.fillStyle = g;
    ctx.fill();

    if (snow) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(245, 248, 255, 0.72)';
      for (let i = 1; i < pts.length - 1; i += 2) {
        const [px0, py0] = pts[i];
        ctx.beginPath();
        ctx.moveTo(px0, py0 - 4);
        ctx.lineTo(px0 - 26, py0 + 26);
        ctx.lineTo(px0 - 8, py0 + 20);
        ctx.lineTo(px0 + 4, py0 + 28);
        ctx.lineTo(px0 + 26, py0 + 24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  };
  drawRidge(104, 56, cols[0], true, 10);
  drawRidge(142, 30, cols[1], false, 12);
  return toTexture(c, true);
});

/** Linha de árvores distante suave (silhueta orgânica de animação 2D). */
export const treelineTex = (color = '#2c3a3a') => memo(`treeline-${color}`, () => {
  const W = 512, H = 160;
  const { c, ctx } = makeCanvas(W, H);
  const r = seeded(88);
  ctx.fillStyle = color;
  ctx.fillRect(0, H - 30, W, 30);
  const count = 26;
  for (let i = 0; i < count; i++) {
    const x = (i / count) * W + (r() - 0.5) * 12;
    const h = 48 + r() * 58, wd = 18 + r() * 14;
    const col = i % 3 === 0 ? shade(color, 0.14) : color;
    wrapX(W, (ox) => {
      ctx.fillStyle = col;
      // 3 camadas suaves de pinheiro estilizado
      for (let k = 0; k < 3; k++) {
        const yBot = H - 24 - k * (h * 0.25);
        const yTop = yBot - h * (0.45 - k * 0.05);
        const wLayer = wd * (1 - k * 0.22);
        ctx.beginPath();
        ctx.moveTo(x + ox, yTop);
        ctx.quadraticCurveTo(x + ox + wLayer * 0.6, (yTop + yBot) / 2, x + ox + wLayer, yBot);
        ctx.lineTo(x + ox - wLayer, yBot);
        ctx.quadraticCurveTo(x + ox - wLayer * 0.6, (yTop + yBot) / 2, x + ox, yTop);
        ctx.fill();
      }
    });
  }
  return toTexture(c, true);
});


// ======================================================================
//  Parallax pintado em camadas (objective.png / objective2.png):
//  cordilheira com cel-shading (lado iluminado × lado na sombra), picos nevados
//  e névoa subindo da base; fileiras de pinheiros que somem na névoa.
// ======================================================================
const mix = (a: string, b: string, t: number) => {
  const pa = hexToRgbLoose(a), pb = hexToRgbLoose(b);
  const f = (i: number) => Math.round(pa[i] + (pb[i] - pa[i]) * t);
  return `rgb(${f(0)},${f(1)},${f(2)})`;
};
function hexToRgbLoose(c: string): [number, number, number] {
  if (c.startsWith('rgb')) { const m = c.match(/\d+/g)!; return [+m[0], +m[1], +m[2]]; }
  const h = c.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Cordilheira: `far` = mais clara e enevoada. Repete em X. */
export const mountainRangeTex = (base: string, fog: string, snowy: boolean, far: boolean, seed = 7) =>
  memo(`mrange-${base}-${fog}-${snowy}-${far}-${seed}`, () => {
    const W = 1024, H = 360;
    const { c, ctx } = makeCanvas(W, H);
    const r = seeded(seed + (far ? 100 : 0));
    const body = far ? mix(base, fog, 0.45) : base;
    const peaks = far ? 7 : 5;
    // pontos do cume (picos e vales), costura perfeita em X
    const pts: [number, number][] = [];
    for (let i = 0; i <= peaks * 2; i++) {
      const x = (i / (peaks * 2)) * W + (i % (peaks * 2) ? (r() - 0.5) * 50 : 0);
      const up = i % 2 === 1;
      const y = up ? H * (far ? 0.12 : 0.06) + r() * H * 0.22 : H * (far ? 0.5 : 0.46) + r() * H * 0.14;
      pts.push([x, y]);
    }
    pts[pts.length - 1][1] = pts[0][1];
    const ridge = (ox: number) => {
      ctx.beginPath(); ctx.moveTo(ox, H);
      pts.forEach(([x, y], i) => {
        if (i === 0) { ctx.lineTo(x + ox, y); return; }
        const [px, py] = pts[i - 1];
        // encosta com pequenos degraus rochosos
        const mx = (px + x) / 2, my = (py + y) / 2;
        ctx.lineTo(mx + ox - 6, my + 4); ctx.lineTo(mx + ox + 4, my - 3); ctx.lineTo(x + ox, y);
      });
      ctx.lineTo(W + ox, H); ctx.closePath();
    };
    wrapX(W, (ox) => {
      ridge(ox);
      ctx.fillStyle = body; ctx.fill();
      ctx.save(); ctx.clip();
      // lado na sombra: do pico para a direita até o vale seguinte
      ctx.fillStyle = shade(body, -0.16);
      for (let i = 1; i < pts.length - 1; i += 2) {
        const [x, y] = pts[i], [nx, ny] = pts[i + 1];
        ctx.beginPath(); ctx.moveTo(x + ox, y); ctx.lineTo(nx + ox, ny); ctx.lineTo(nx + ox, H); ctx.lineTo(x + ox + 10, H); ctx.closePath(); ctx.fill();
        // sulcos (ravinas)
        ctx.strokeStyle = shade(body, -0.1); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + ox - 4, y + 20); ctx.lineTo(x + ox - 28, y + 90); ctx.stroke();
      }
      if (snowy) {
        for (let i = 1; i < pts.length - 1; i += 2) {
          const [x, y] = pts[i];
          const d = 50 + r() * 40;
          ctx.beginPath();
          ctx.moveTo(x + ox, y - 2);
          ctx.lineTo(x + ox + d * 0.9, y + d * 0.85);
          ctx.lineTo(x + ox + d * 0.55, y + d * 0.7); ctx.lineTo(x + ox + d * 0.4, y + d * 0.95);
          ctx.lineTo(x + ox + d * 0.1, y + d * 0.62); ctx.lineTo(x + ox - d * 0.2, y + d * 0.9);
          ctx.lineTo(x + ox - d * 0.45, y + d * 0.6); ctx.lineTo(x + ox - d * 0.8, y + d * 0.78);
          ctx.closePath();
          ctx.fillStyle = far ? mix('#f5f8fc', fog, 0.25) : '#f3f7fc'; ctx.fill();
          ctx.save(); ctx.clip();
          ctx.fillStyle = far ? mix('#c4d2e4', fog, 0.3) : '#c2d0e2';
          ctx.beginPath(); ctx.moveTo(x + ox, y - 2); ctx.lineTo(x + ox + d, y + d); ctx.lineTo(x + ox + d, y + d * 1.2); ctx.lineTo(x + ox + 2, y + d * 1.2); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    });
    // névoa subindo da base
    const g = ctx.createLinearGradient(0, H * 0.35, 0, H);
    g.addColorStop(0, `${mix(fog, fog, 0)}`.replace('rgb', 'rgba').replace(')', ',0)'));
    g.addColorStop(0.65, `${mix(fog, fog, 0)}`.replace('rgb', 'rgba').replace(')', ',0.75)'));
    g.addColorStop(1, `${mix(fog, fog, 0)}`.replace('rgb', 'rgba').replace(')', ',1)'));
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return toTexture(c, true);
  });

/** Fileira de pinheiros distante (silhuetas com 2 tons) que se perde na névoa. */
export const forestRowTex = (color: string, fog: string, snowy: boolean, fogAmt: number, seed = 3) =>
  memo(`frow-${color}-${fog}-${snowy}-${fogAmt}-${seed}`, () => {
    const W = 1024, H = 260;
    const { c, ctx } = makeCanvas(W, H);
    const r = seeded(seed);
    const body = mix(color, fog, fogAmt);
    const n = 34;
    const trees: [number, number, number][] = [];
    for (let i = 0; i < n; i++) trees.push([(i / n) * W + (r() - 0.5) * 18, 120 + r() * 110, 26 + r() * 16]);
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, h, wd] of trees) wrapX(W, (ox) => {
      const bot = H - 18 - r() * 6;
      const tiers = 4;
      for (let k = 0; k < tiers; k++) {
        const t0 = bot - h + (k * h) / (tiers + 0.6);
        const t1 = t0 + h * 0.42;
        const w = wd * (0.45 + (k / tiers) * 0.75);
        ctx.beginPath(); ctx.moveTo(x + ox, t0); ctx.lineTo(x + ox + w, t1); ctx.lineTo(x + ox - w, t1); ctx.closePath();
        ctx.fillStyle = body; ctx.fill();
        ctx.fillStyle = shade(body, -0.14);
        ctx.beginPath(); ctx.moveTo(x + ox, t0); ctx.lineTo(x + ox + w, t1); ctx.lineTo(x + ox + w * 0.15, t1); ctx.closePath(); ctx.fill();
        if (snowy) {
          ctx.fillStyle = mix('#f1f5fb', fog, fogAmt * 0.6);
          ctx.beginPath(); ctx.moveTo(x + ox, t0); ctx.lineTo(x + ox + w * 0.42, t0 + h * 0.17); ctx.lineTo(x + ox + w * 0.1, t0 + h * 0.14); ctx.lineTo(x + ox - w * 0.2, t0 + h * 0.18); ctx.lineTo(x + ox - w * 0.45, t0 + h * 0.16); ctx.closePath(); ctx.fill();
        }
      }
      ctx.fillStyle = shade(body, -0.3); ctx.fillRect(x + ox - 3, bot - 4, 6, 10);
    });
    // base contínua + névoa
    ctx.fillStyle = body; ctx.fillRect(0, H - 20, W, 20);
    const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
    const fg = hexToRgbLoose(fog);
    g.addColorStop(0, `rgba(${fg.join()},0)`);
    g.addColorStop(1, `rgba(${fg.join()},${Math.min(1, 0.35 + fogAmt)})`);
    ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    return toTexture(c, true);
  });
