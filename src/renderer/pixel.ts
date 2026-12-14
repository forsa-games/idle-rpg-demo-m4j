// Utilitários de arte 2D cel-shaded (Canvas2D vetorial -> textura Three com LinearFilter).
// Mantém a mesma interface de texturas/sprites para câmeras 2D e 2.5D, sem pixelização.
import * as THREE from 'three';

export const PX_PER_UNIT = 48; // alta densidade para traços suaves e cel-shading nítido

/** Supersampling: todo desenho é feito em coordenadas lógicas, mas o canvas tem SS× pixels (traço nítido de perto). */
export const SS = 2;

export function makeCanvas(w: number, h: number, smooth = true, ss = SS) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * ss));
  c.height = Math.max(1, Math.round(h * ss));
  const ctx = c.getContext('2d', { willReadFrequently: !smooth })!;
  ctx.scale(ss, ss);
  ctx.imageSmoothingEnabled = smooth;
  if (smooth) ctx.imageSmoothingQuality = 'high';
  return { c, ctx };
}
/** Largura/altura lógicas de um canvas criado por makeCanvas. */
export const logicalW = (c: HTMLCanvasElement) => c.width / SS;
export const logicalH = (c: HTMLCanvasElement) => c.height / SS;

/** Textura suave de animação 2D. `tiling` = repetível com mipmaps para chão/paredes/parallax. */
export function toTexture(c: HTMLCanvasElement, tiling = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  if (tiling) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
  } else {
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
  }
  return t;
}

/** RNG determinístico (cenários e detalhes sempre iguais a cada carregamento). */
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
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((ch) => ch + ch).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** amt > 0 clareia, amt < 0 escurece. */
export function shade(hex: string, amt: number) {
  if (!hex.startsWith('#')) return hex;
  const [r, g, b] = hexToRgb(hex);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

export const INK = '#1a1020';

/** Configura estilo de traço limpo de animação 2D. */
export function setInk(ctx: CanvasRenderingContext2D, width = 2.6, color = INK) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

export function px(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function ellipse(ctx: CanvasRenderingContext2D, color: string, cx: number, cy: number, rx: number, ry: number, rot = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  ctx.fill();
}

export function poly(ctx: CanvasRenderingContext2D, color: string, pts: [number, number][]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Elipse com sombreamento cel (luz no topo esquerdo, sombra na base) + contorno de tinta. */
export function celEllipse(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number,
  color: string, opts: { ink?: string | null; lw?: number; rot?: number; shadow?: number; hi?: number } = {},
) {
  const rot = opts.rot ?? 0;
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // sombra cel recortada
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade(color, opts.shadow ?? -0.26);
  ctx.beginPath();
  ctx.ellipse(rx * 0.22, ry * 0.34, rx * 1.05, ry * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.14, -ry * 0.18, rx * 0.94, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  // brilho cel
  if ((opts.hi ?? 0.32) > 0) {
    ctx.fillStyle = shade(color, opts.hi ?? 0.32);
    ctx.beginPath();
    ctx.ellipse(-rx * 0.32, -ry * 0.42, rx * 0.34, ry * 0.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (opts.ink !== null) {
    setInk(ctx, opts.lw ?? 2.4, opts.ink ?? INK);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Polígono com sombra suave e contorno limpo. */
export function celPoly(
  ctx: CanvasRenderingContext2D, pts: [number, number][], color: string,
  opts: { ink?: string | null; lw?: number; hiColor?: string } = {},
) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (opts.hiColor) {
    ctx.save();
    ctx.clip();
    const minY = Math.min(...pts.map((p) => p[1])), maxY = Math.max(...pts.map((p) => p[1]));
    ctx.fillStyle = opts.hiColor;
    ctx.fillRect(-999, minY, 1999, (maxY - minY) * 0.42);
    ctx.restore();
  }
  if (opts.ink !== null) {
    setInk(ctx, opts.lw ?? 2.4, opts.ink ?? INK);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
  }
}

/** Retângulo arredondado cel-shaded. */
export function roundRect(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number,
  fill: string | CanvasGradient, ink: string | null = INK, lw = 2.4,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (ink) { setInk(ctx, lw, ink); ctx.stroke(); }
}

/** Cápsula / membro articulado entre (x1, y1) e (x2, y2). */
export function capsule(
  ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number,
  thickness: number, fill: string, ink: string | null = INK, inkW = 2.2,
) {
  ctx.lineCap = 'round';
  if (ink) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = thickness + inkW * 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.strokeStyle = fill;
  ctx.lineWidth = thickness;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

/** Estrela de N pontas (brilhos, selos, impactos). */
export function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rOut: number, rIn: number, pts = 4, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = rot + (i * Math.PI) / pts;
    const rad = i % 2 === 0 ? rOut : rIn;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Olho expressivo estilo animação 2D. */
export function drawEye(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, iris: string, angry = false) {
  ellipse(ctx, '#ffffff', x, y, rx, ry);
  ellipse(ctx, iris, x + rx * 0.15, y, rx * 0.58, ry * 0.72);
  ellipse(ctx, '#111827', x + rx * 0.18, y, rx * 0.3, ry * 0.42);
  ellipse(ctx, '#ffffff', x - rx * 0.15, y - ry * 0.35, rx * 0.25, ry * 0.24);
  setInk(ctx, 1.8, INK);
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  if (angry) {
    setInk(ctx, 2.2, INK);
    ctx.beginPath(); ctx.moveTo(x - rx * 1.1, y - ry * 1.15); ctx.lineTo(x + rx * 1.0, y - ry * 0.55); ctx.stroke();
  }
}

/** Mantido por compatibilidade caso algum helper antigo chame. */
export function pixelize(_c: HTMLCanvasElement, _outline: string | null = INK) { /* estilo suave 2D */ }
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
  const font = '900 48px Nunito, ui-sans-serif, system-ui, sans-serif';
  const probe = makeCanvas(1, 1, true, 1).ctx;
  probe.font = font;
  // crítico ("1927!"): dourado com estrela de impacto atrás, como em objective.png
  const crit = /^-?[\d.,]+!$/.test(text);
  const tw = Math.ceil(probe.measureText(text).width);
  const w = tw + (crit ? 70 : 22);
  const H = crit ? 96 : 68;
  const { c, ctx } = makeCanvas(w, H);
  const cy = H / 2;
  if (crit) {
    ctx.save();
    ctx.translate(w / 2, cy);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      const len = i % 2 ? tw * 0.42 + 14 : tw * 0.58 + 26;
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(tw * 0.18, -3.5); ctx.lineTo(len, 0); ctx.lineTo(tw * 0.18, 3.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(26,16,32,0.96)';
  ctx.strokeText(text, w / 2, cy + 2);
  if (crit) {
    const g = ctx.createLinearGradient(0, cy - 20, 0, cy + 20);
    g.addColorStop(0, '#fff7c2'); g.addColorStop(0.5, '#fde047'); g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g;
  } else ctx.fillStyle = color;
  ctx.fillText(text, w / 2, cy + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  const h = 0.52 * size * (H / 68);
  sprite.scale.set(h * (w / H), h, 1);
  sprite.renderOrder = 20;
  sprite.userData.ownMap = true;
  return sprite;
}
