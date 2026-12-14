// Arte vetorial 2D cel-shaded para todos os 49 props de cenário (árvores, rochas, cristais, cidade e ruínas).
import { capsule, celEllipse, celPoly, ellipse, INK, makeCanvas, roundRect, seeded, setInk } from './pixel';

export type PropKind =
  | 'pine' | 'pineDark' | 'oak' | 'deadTree' | 'bush' | 'rock' | 'flowers' | 'tuft' | 'mushroom'
  | 'lamp' | 'barrel' | 'crate' | 'well' | 'stall' | 'obeliskOn' | 'obeliskOff' | 'bannerRed'
  | 'snowPine' | 'iceCrystal' | 'swampTree' | 'reeds' | 'tent' | 'campfire'
  | 'cactus' | 'cactusSmall' | 'palm' | 'bones' | 'sandRock'
  | 'pipe' | 'grate' | 'sludge'
  | 'stalagmite' | 'crystalPurple' | 'crystalSmall' | 'skull'
  | 'lavaRock' | 'lavaRockSmall' | 'firePillar'
  | 'ruinWall' | 'brokenPillar' | 'fireBarrel' | 'rubble'
  | 'column' | 'statue' | 'brazier' | 'vase'
  | 'goldPillar' | 'cloudPuff' | 'cloudPuffSmall';

type PropDef = { w: number; h: number; draw: (ctx: CanvasRenderingContext2D, r: () => number) => void };

/** Pinheiro cel-shaded em camadas: galhos com pontas serrilhadas, lado direito na sombra e neve pesada nos andares. */
function drawPine(ctx: CanvasRenderingContext2D, cols: [string, string, string], snow = false) {
  roundRect(ctx, 42, 128, 12, 30, 3, '#6b4222', INK, 2.4);
  ctx.fillStyle = '#4a2c15'; ctx.fillRect(49, 130, 4, 26);
  const tiers = 5;
  for (let k = 0; k < tiers; k++) {
    const base = 140 - k * 25, wd = 44 - k * 7.8, top = base - 44;
    // galho com 3 pontas na base
    const pts: [number, number][] = [
      [48, top], [48 + wd * 0.55, base - 16], [48 + wd * 0.45, base - 14], [48 + wd, base], [48 + wd * 0.55, base - 3],
      [48 + wd * 0.3, base + 2], [48, base - 2], [48 - wd * 0.3, base + 2], [48 - wd * 0.55, base - 3], [48 - wd, base],
      [48 - wd * 0.45, base - 14], [48 - wd * 0.55, base - 16],
    ];
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fillStyle = cols[1]; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = cols[0]; ctx.fillRect(49, top - 2, 60, 60);      // lado na sombra
    ctx.fillStyle = cols[2]; ctx.fillRect(0, top - 2, 40, 9);        // brilho no topo-esquerdo
    ctx.restore();
    setInk(ctx, 2.5); ctx.stroke();
    if (snow) {
      // neve acumulada no andar (mais grossa no topo, escorre nas pontas)
      const sp: [number, number][] = [
        [48, top - 1], [48 + wd * 0.5, top + 19], [48 + wd * 0.62, top + 27], [48 + wd * 0.4, top + 24], [48 + wd * 0.22, top + 29],
        [48, top + 23], [48 - wd * 0.22, top + 28], [48 - wd * 0.42, top + 23], [48 - wd * 0.62, top + 27], [48 - wd * 0.5, top + 18],
      ];
      ctx.beginPath(); sp.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fillStyle = '#f6f9ff'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#cbd8ea'; ctx.fillRect(50, top + 8, 60, 30);
      ctx.restore();
      setInk(ctx, 1.8, '#5b6f8c'); ctx.stroke();
    }
  }
}

/** Aglomerado de cristais (3–4 lâminas de tamanhos diferentes), com faceta clara, faceta escura e brilho. */
function drawCrystal(ctx: CanvasRenderingContext2D, W: number, H: number, main: string, hi: string, dark: string) {
  const glow = ctx.createRadialGradient(W / 2, H * 0.6, 2, W / 2, H * 0.6, W * 0.6);
  glow.addColorStop(0, `${hi}88`); glow.addColorStop(1, `${hi}00`);
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  const shard = (bx: number, w: number, h: number, tilt: number) => {
    const by = H - 3;
    const tipX = bx + tilt, tipY = by - h;
    const L: [number, number][] = [[bx - w / 2, by], [bx - w / 2 + tilt * 0.6, by - h * 0.72], [tipX, tipY], [bx + tilt * 0.35, by - h * 0.62], [bx, by]];
    const R: [number, number][] = [[bx, by], [bx + tilt * 0.35, by - h * 0.62], [tipX, tipY], [bx + w / 2 + tilt * 0.6, by - h * 0.72], [bx + w / 2, by]];
    celPoly(ctx, L, hi, { ink: null });
    celPoly(ctx, R, main, { ink: null });
    ctx.beginPath(); [...L, ...R.slice(3)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    setInk(ctx, 2.1, dark); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bx - w * 0.22 + tilt * 0.3, by - h * 0.18); ctx.lineTo(tipX - w * 0.08, tipY + h * 0.22); ctx.stroke();
  };
  shard(W * 0.28, W * 0.26, H * 0.55, -W * 0.08);
  shard(W * 0.74, W * 0.24, H * 0.5, W * 0.08);
  shard(W * 0.5, W * 0.34, H * 0.92, 0);
  shard(W * 0.62, W * 0.16, H * 0.34, W * 0.04);
}

/** Monólito de checkpoint com runas entalhadas (brilham quando ativo) e cristal flutuando acima. */
function drawObelisk(ctx: CanvasRenderingContext2D, crystal: string, glow: boolean) {
  const cx = 30;
  if (glow) {
    const g = ctx.createRadialGradient(cx, 22, 4, cx, 22, 30);
    g.addColorStop(0, `${crystal}cc`); g.addColorStop(1, `${crystal}00`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 60, 60);
  }
  // base de pedra em degraus
  roundRect(ctx, 5, 117, 50, 10, 3, '#4b4e5a', INK, 2.4);
  roundRect(ctx, 10, 109, 40, 10, 3, '#5b5f6c', INK, 2.2);
  // corpo do monólito com faceta na sombra
  const body: [number, number][] = [[14, 110], [17, 52], [30, 40], [43, 52], [46, 110]];
  ctx.beginPath(); body.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  ctx.fillStyle = '#7a8090'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#5c6271'; ctx.fillRect(31, 30, 30, 90);
  ctx.fillStyle = '#9aa1b0'; ctx.fillRect(10, 40, 6, 80);
  ctx.restore();
  setInk(ctx, 2.6); ctx.stroke();
  // runas entalhadas
  const rune = glow ? crystal : '#3f4350';
  if (glow) { ctx.shadowColor = crystal; ctx.shadowBlur = 8; }
  ctx.strokeStyle = rune; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(25, 60); ctx.lineTo(30, 55); ctx.lineTo(35, 60); ctx.moveTo(30, 55); ctx.lineTo(30, 68);
  ctx.moveTo(25, 76); ctx.lineTo(35, 76); ctx.lineTo(27, 86); ctx.lineTo(35, 86);
  ctx.moveTo(30, 93); ctx.lineTo(25, 101); ctx.lineTo(35, 101); ctx.closePath();
  ctx.stroke();
  ctx.shadowBlur = 0;
  // cristal flutuante
  const cy = 22;
  celPoly(ctx, [[cx, cy - 16], [cx + 10, cy], [cx, cy + 14], [cx - 10, cy]], glow ? crystal : '#94a3b8', { ink: INK, lw: 2.2 });
  celPoly(ctx, [[cx, cy - 16], [cx - 10, cy], [cx, cy + 14]], glow ? '#e0fbff' : '#cbd5e1', { ink: null });
  setInk(ctx, 2.2); ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx + 10, cy); ctx.lineTo(cx, cy + 14); ctx.lineTo(cx - 10, cy); ctx.closePath(); ctx.stroke();
}

function drawFlame(ctx: CanvasRenderingContext2D, cx: number, baseY: number, w: number, h: number) {
  celPoly(ctx, [[cx, baseY - h], [cx + w * 0.6, baseY - h * 0.4], [cx + w * 0.45, baseY], [cx - w * 0.45, baseY], [cx - w * 0.6, baseY - h * 0.4]], '#f97316', { ink: INK, lw: 2 });
  celPoly(ctx, [[cx, baseY - h * 0.62], [cx + w * 0.3, baseY - h * 0.25], [cx + w * 0.22, baseY], [cx - w * 0.22, baseY], [cx - w * 0.3, baseY - h * 0.25]], '#fde047', { ink: null });
}

const PROP_ART: Record<PropKind, PropDef> = {
  pine: { w: 96, h: 160, draw: (ctx) => drawPine(ctx, ['#2f6b3a', '#438e4e', '#4c9a52']) },
  pineDark: { w: 96, h: 160, draw: (ctx) => drawPine(ctx, ['#1f4a32', '#2d6846', '#356f48']) },
  snowPine: { w: 96, h: 160, draw: (ctx) => drawPine(ctx, ['#285c43', '#3a7a55', '#5b9c70'], true) },
  oak: { w: 128, h: 144, draw: (ctx, r) => {
    capsule(ctx, 64, 140, 64, 76, 18, '#6b4423', INK, 2.5);
    capsule(ctx, 60, 100, 34, 68, 9, '#6b4423', INK, 2);
    celEllipse(ctx, 36, 68, 28, 22, '#2f7a32', { ink: INK, lw: 2.5 });
    celEllipse(ctx, 92, 68, 28, 22, '#2f7a32', { ink: INK, lw: 2.5 });
    celEllipse(ctx, 64, 52, 46, 34, '#3a8c3e', { ink: INK, lw: 2.6 });
    for (let i = 0; i < 6; i++) ellipse(ctx, '#ef4444', 30 + r() * 68, 34 + r() * 40, 4, 4);
  } },
  deadTree: { w: 104, h: 144, draw: (ctx) => {
    capsule(ctx, 52, 140, 52, 46, 14, '#5b4a42', INK, 2.5);
    capsule(ctx, 50, 82, 16, 36, 7, '#5b4a42', INK, 2.2);
    capsule(ctx, 54, 72, 88, 24, 7, '#5b4a42', INK, 2.2);
    capsule(ctx, 28, 52, 10, 56, 4.5, '#5b4a42', INK, 2);
    capsule(ctx, 74, 44, 96, 48, 4.5, '#5b4a42', INK, 2);
  } },
  bush: { w: 72, h: 42, draw: (ctx) => {
    celEllipse(ctx, 20, 26, 16, 13, '#2f7a32', { ink: INK, lw: 2.2 });
    celEllipse(ctx, 52, 26, 16, 13, '#2f7a32', { ink: INK, lw: 2.2 });
    celEllipse(ctx, 36, 22, 22, 17, '#3f9642', { ink: INK, lw: 2.4 });
    ellipse(ctx, '#ef4444', 22, 24, 3, 3); ellipse(ctx, '#ef4444', 44, 28, 3, 3); ellipse(ctx, '#ef4444', 52, 19, 3, 3);
  } },
  rock: { w: 56, h: 36, draw: (ctx) => {
    // pedra facetada (topo claro, lado direito na sombra)
    const pts: [number, number][] = [[6, 33], [4, 24], [12, 14], [26, 10], [40, 12], [51, 21], [52, 33]];
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fillStyle = '#868391'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#6a6775'; ctx.beginPath(); ctx.moveTo(30, 40); ctx.lineTo(44, 14); ctx.lineTo(60, 20); ctx.lineTo(60, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7a4b1'; ctx.beginPath(); ctx.ellipse(22, 15, 14, 4.5, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    setInk(ctx, 2.4); ctx.stroke();
  } },
  flowers: { w: 38, h: 28, draw: (ctx, r) => {
    const cols = ['#fde047', '#f472b6', '#ffffff', '#a78bfa'];
    for (let i = 0; i < 4; i++) {
      const x = 6 + i * 8, y = 8 + r() * 8;
      capsule(ctx, x, 26, x, y, 2, '#3d8f3d', null);
      ellipse(ctx, cols[i], x, y, 4.5, 4);
      ellipse(ctx, '#f59e0b', x, y, 1.8, 1.8);
    }
  } },
  tuft: { w: 32, h: 24, draw: (ctx) => {
    for (const [x, h] of [[8, 16], [16, 22], [24, 15]]) capsule(ctx, x, 23, x + (x - 16) * 0.25, 23 - h, 3, '#4ea64a', '#1b431c', 1.4);
  } },
  mushroom: { w: 34, h: 34, draw: (ctx) => {
    roundRect(ctx, 13, 16, 8, 16, 3, '#f5f5f4', INK, 2);
    celEllipse(ctx, 17, 14, 14, 10, '#dc2626', { ink: INK, lw: 2.3 });
    ellipse(ctx, '#ffffff', 11, 11, 3, 2.5); ellipse(ctx, '#ffffff', 22, 13, 2.5, 2);
  } },
  lamp: { w: 40, h: 136, draw: (ctx) => {
    roundRect(ctx, 10, 122, 20, 12, 3, '#2b2b33', INK, 2.2);
    capsule(ctx, 20, 124, 20, 26, 7, '#2b2b33', INK, 2.2);
    roundRect(ctx, 6, 6, 28, 7, 3, '#2b2b33', INK, 2.2);
    roundRect(ctx, 10, 12, 20, 22, 5, '#ffe08a', '#2b2b33', 2.4);
    ellipse(ctx, '#ffffff', 16, 20, 3.5, 5);
  } },
  barrel: { w: 48, h: 56, draw: (ctx) => {
    celEllipse(ctx, 24, 28, 19, 25, '#8c5f36', { ink: INK, lw: 2.5 });
    roundRect(ctx, 5, 13, 38, 5, 2, '#4b5563', INK, 1.8);
    roundRect(ctx, 5, 38, 38, 5, 2, '#4b5563', INK, 1.8);
  } },
  crate: { w: 48, h: 48, draw: (ctx) => {
    roundRect(ctx, 3, 3, 42, 42, 4, '#a5754a', INK, 2.5);
    capsule(ctx, 7, 7, 41, 41, 5, '#7a4f2a', INK, 1.6);
    roundRect(ctx, 3, 3, 42, 7, 2, '#7a4f2a', INK, 1.8);
    roundRect(ctx, 3, 38, 42, 7, 2, '#7a4f2a', INK, 1.8);
  } },
  well: { w: 112, h: 112, draw: (ctx) => {
    capsule(ctx, 18, 74, 18, 32, 7, '#5b3a22', INK, 2.2);
    capsule(ctx, 94, 74, 94, 32, 7, '#5b3a22', INK, 2.2);
    celPoly(ctx, [[4, 36], [56, 4], [108, 36]], '#b4533a', { ink: INK, lw: 2.6, hiColor: '#d97757' });
    capsule(ctx, 56, 36, 56, 66, 3, '#9ca3af', INK, 1.4);
    roundRect(ctx, 12, 72, 88, 38, 6, '#7e7b86', INK, 2.6);
    for (let y = 78; y < 104; y += 12) for (let x = 18; x < 88; x += 22) roundRect(ctx, x, y, 18, 9, 2, '#9a97a0', '#4b4952', 1.5);
  } },
  stall: { w: 160, h: 128, draw: (ctx) => {
    capsule(ctx, 16, 124, 16, 34, 8, '#6b4423', INK, 2.4);
    capsule(ctx, 144, 124, 144, 34, 8, '#6b4423', INK, 2.4);
    roundRect(ctx, 10, 80, 140, 44, 5, '#8c5f36', INK, 2.6);
    roundRect(ctx, 6, 76, 148, 12, 4, '#a5754a', INK, 2.4);
    for (let i = 0; i < 8; i++) {
      celPoly(ctx, [[i * 20, 18], [i * 20 + 20, 18], [i * 20 + 20, 46], [i * 20 + 10, 54], [i * 20, 46]], i % 2 ? '#f8fafc' : '#dc2626', { ink: INK, lw: 2 });
    }
    const cols = ['#ef4444', '#f59e0b', '#84cc16', '#a855f7'];
    for (let i = 0; i < 10; i++) celEllipse(ctx, 22 + i * 13, 72, 6, 5, cols[i % 4], { ink: INK, lw: 1.6 });
  } },
  obeliskOn: { w: 60, h: 128, draw: (ctx) => drawObelisk(ctx, '#22d3ee', true) },
  obeliskOff: { w: 60, h: 128, draw: (ctx) => drawObelisk(ctx, '#64748b', false) },
  bannerRed: { w: 40, h: 96, draw: (ctx) => {
    roundRect(ctx, 2, 2, 36, 7, 3, '#3f3f46', INK, 2);
    celPoly(ctx, [[5, 9], [35, 9], [35, 76], [20, 92], [5, 76]], '#9f1239', { ink: INK, lw: 2.4, hiColor: '#be123c' });
    roundRect(ctx, 17, 26, 6, 24, 2, '#fbbf24', null);
    roundRect(ctx, 11, 34, 18, 6, 2, '#fbbf24', null);
  } },
  iceCrystal: { w: 48, h: 56, draw: (ctx) => drawCrystal(ctx, 48, 56, '#38bdf8', '#e0f2fe', '#0c4a6e') },
  swampTree: { w: 128, h: 152, draw: (ctx, r) => {
    capsule(ctx, 64, 148, 64, 72, 18, '#3f3a2e', INK, 2.5);
    capsule(ctx, 60, 98, 28, 62, 9, '#3f3a2e', INK, 2.2);
    capsule(ctx, 68, 92, 102, 58, 9, '#3f3a2e', INK, 2.2);
    celEllipse(ctx, 64, 48, 48, 30, '#2f4a35', { ink: INK, lw: 2.6 });
    for (let i = 0; i < 8; i++) {
      const x = 24 + r() * 80;
      capsule(ctx, x, 64, x, 80 + r() * 26, 3.5, '#6b7f4e', '#1c2a1f', 1.4);
    }
  } },
  reeds: { w: 40, h: 48, draw: (ctx) => {
    for (const [x, h] of [[8, 34], [16, 44], [24, 38], [32, 30]]) {
      capsule(ctx, x, 46, x + (x - 20) * 0.15, 46 - h, 2.6, '#55703a', '#1b2e16', 1.2);
    }
    roundRect(ctx, 13, 3, 6, 13, 3, '#6b4423', INK, 1.8);
    roundRect(ctx, 22, 9, 6, 12, 3, '#6b4423', INK, 1.8);
  } },
  tent: { w: 120, h: 88, draw: (ctx) => {
    celPoly(ctx, [[4, 86], [60, 6], [116, 86]], '#ca8a04', { ink: INK, lw: 2.6, hiColor: '#eab308' });
    celPoly(ctx, [[42, 86], [60, 42], [78, 86]], '#3b2414', { ink: INK, lw: 2.2 });
  } },
  campfire: { w: 56, h: 48, draw: (ctx) => {
    roundRect(ctx, 8, 36, 40, 8, 4, '#6b4423', INK, 2);
    celEllipse(ctx, 10, 41, 7, 5, '#7e7b86', { ink: INK, lw: 2 });
    celEllipse(ctx, 46, 41, 7, 5, '#7e7b86', { ink: INK, lw: 2 });
    drawFlame(ctx, 28, 38, 28, 34);
  } },
  cactus: { w: 72, h: 120, draw: (ctx) => {
    capsule(ctx, 36, 116, 36, 18, 20, '#3f8f4a', INK, 2.6);
    capsule(ctx, 14, 58, 14, 32, 12, '#3f8f4a', INK, 2.4);
    capsule(ctx, 14, 58, 34, 58, 12, '#3f8f4a', INK, 2.4);
    capsule(ctx, 58, 70, 58, 42, 12, '#3f8f4a', INK, 2.4);
    capsule(ctx, 38, 70, 58, 70, 12, '#3f8f4a', INK, 2.4);
    celEllipse(ctx, 36, 10, 7, 5, '#f472b6', { ink: INK, lw: 1.8 });
  } },
  cactusSmall: { w: 40, h: 48, draw: (ctx) => {
    celEllipse(ctx, 20, 28, 14, 18, '#3f8f4a', { ink: INK, lw: 2.4 });
    celEllipse(ctx, 20, 10, 5, 4, '#fde047', { ink: INK, lw: 1.6 });
  } },
  palm: { w: 120, h: 160, draw: (ctx) => {
    ctx.strokeStyle = INK; ctx.lineWidth = 17; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(60, 156); ctx.quadraticCurveTo(72, 104, 58, 52); ctx.stroke();
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 12; ctx.stroke();
    for (const [dx, dy] of [[-46, 10], [46, 10], [-36, -14], [36, -14], [-42, 32], [42, 32]]) {
      celPoly(ctx, [[58, 48], [58 + dx, 48 + dy], [58 + dx * 0.55, 58 + dy]], '#3f8f4a', { ink: INK, lw: 2.2 });
    }
    celEllipse(ctx, 52, 54, 5, 5, '#6b4423', { ink: INK, lw: 1.8 });
    celEllipse(ctx, 64, 54, 5, 5, '#6b4423', { ink: INK, lw: 1.8 });
  } },
  bones: { w: 56, h: 28, draw: (ctx) => {
    capsule(ctx, 8, 16, 42, 16, 7, '#e7e0cf', INK, 2);
    celEllipse(ctx, 42, 12, 10, 9, '#e7e0cf', { ink: INK, lw: 2.2 });
    ellipse(ctx, INK, 39, 11, 2.2, 2.2); ellipse(ctx, INK, 46, 11, 2.2, 2.2);
  } },
  sandRock: { w: 64, h: 40, draw: (ctx) => celEllipse(ctx, 32, 24, 27, 14, '#c08a55', { ink: INK, lw: 2.4 }) },
  pipe: { w: 80, h: 120, draw: (ctx) => {
    roundRect(ctx, 24, 0, 32, 92, 3, '#5f6b63', INK, 2.5);
    roundRect(ctx, 18, 24, 44, 11, 4, '#4a554e', INK, 2.2);
    roundRect(ctx, 18, 64, 44, 11, 4, '#4a554e', INK, 2.2);
    celEllipse(ctx, 40, 94, 20, 8, '#2b332e', { ink: INK, lw: 2.2 });
    capsule(ctx, 40, 95, 40, 116, 8, '#84cc16', '#365314', 1.8);
  } },
  grate: { w: 72, h: 72, draw: (ctx) => {
    roundRect(ctx, 2, 2, 68, 68, 6, '#3f4741', INK, 2.5);
    roundRect(ctx, 10, 10, 52, 52, 4, '#1b211d', INK, 2);
    for (let x = 18; x <= 54; x += 12) capsule(ctx, x, 10, x, 62, 4, '#56605a', INK, 1.4);
    capsule(ctx, 20, 62, 20, 70, 5, '#84cc16', null);
  } },
  sludge: { w: 64, h: 20, draw: (ctx) => celEllipse(ctx, 32, 11, 28, 8, '#65a30d', { ink: '#365314', lw: 2 }) },
  stalagmite: { w: 64, h: 120, draw: (ctx) => {
    celPoly(ctx, [[32, 4], [60, 118], [4, 118]], '#4b4458', { ink: INK, lw: 2.6, hiColor: '#605873' });
  } },
  crystalPurple: { w: 72, h: 104, draw: (ctx) => drawCrystal(ctx, 72, 104, '#8b5cf6', '#ede9fe', '#2e1065') },
  crystalSmall: { w: 36, h: 40, draw: (ctx) => drawCrystal(ctx, 36, 40, '#a78bfa', '#ffffff', '#2e1065') },
  skull: { w: 36, h: 32, draw: (ctx) => {
    celEllipse(ctx, 18, 14, 14, 12, '#e7e0cf', { ink: INK, lw: 2.3 });
    roundRect(ctx, 11, 21, 14, 8, 3, '#e7e0cf', INK, 2);
    ellipse(ctx, INK, 13, 14, 3, 3); ellipse(ctx, INK, 23, 14, 3, 3);
  } },
  lavaRock: { w: 88, h: 88, draw: (ctx) => {
    celPoly(ctx, [[12, 86], [22, 24], [44, 4], [66, 22], [78, 86]], '#2a1514', { ink: INK, lw: 2.6, hiColor: '#41211f' });
    ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(40, 32); ctx.lineTo(44, 52); ctx.lineTo(54, 70); ctx.stroke();
  } },
  lavaRockSmall: { w: 48, h: 32, draw: (ctx) => {
    celEllipse(ctx, 24, 19, 21, 11, '#2a1514', { ink: INK, lw: 2.2 });
    ellipse(ctx, '#ff6a1a', 20, 16, 5, 2.5);
  } },
  firePillar: { w: 56, h: 120, draw: (ctx) => {
    roundRect(ctx, 12, 46, 32, 72, 4, '#3a2624', INK, 2.6);
    roundRect(ctx, 8, 40, 40, 10, 3, '#2a1a18', INK, 2.4);
    drawFlame(ctx, 28, 42, 30, 38);
  } },
  ruinWall: { w: 112, h: 120, draw: (ctx, r) => {
    celPoly(ctx, [[6, 118], [6, 22], [38, 10], [64, 34], [98, 52], [104, 118]], '#8f877d', { ink: INK, lw: 2.6, hiColor: '#a89f94' });
    for (let i = 0; i < 6; i++) roundRect(ctx, 16 + r() * 52, 48 + r() * 52, 22, 12, 3, '#7d756c', '#4a433d', 1.6);
  } },
  brokenPillar: { w: 48, h: 104, draw: (ctx) => {
    roundRect(ctx, 4, 94, 40, 9, 3, '#8f877d', INK, 2.2);
    celPoly(ctx, [[10, 94], [10, 30], [20, 14], [28, 24], [38, 10], [38, 94]], '#bab3aa', { ink: INK, lw: 2.4, hiColor: '#d4cdc4' });
  } },
  fireBarrel: { w: 48, h: 72, draw: (ctx) => {
    roundRect(ctx, 6, 26, 36, 44, 5, '#4b5563', INK, 2.4);
    drawFlame(ctx, 24, 28, 24, 26);
  } },
  rubble: { w: 64, h: 32, draw: (ctx) => {
    celEllipse(ctx, 18, 21, 13, 9, '#8f877d', { ink: INK, lw: 2.2 });
    celEllipse(ctx, 42, 21, 16, 9, '#a39a90', { ink: INK, lw: 2.2 });
    celEllipse(ctx, 30, 14, 9, 7, '#7d756c', { ink: INK, lw: 2 });
  } },
  column: { w: 56, h: 160, draw: (ctx) => {
    roundRect(ctx, 12, 12, 32, 136, 3, '#efe0bd', INK, 2.5);
    for (const x of [20, 28, 36]) capsule(ctx, x, 16, x, 144, 2, '#d4bf92', null);
    roundRect(ctx, 6, 4, 44, 12, 3, '#d9c59a', INK, 2.4);
    roundRect(ctx, 6, 144, 44, 12, 3, '#d9c59a', INK, 2.4);
    roundRect(ctx, 10, 12, 36, 4, 1, '#facc15', null);
  } },
  statue: { w: 64, h: 120, draw: (ctx) => {
    roundRect(ctx, 8, 94, 48, 24, 4, '#bfae8a', INK, 2.5);
    roundRect(ctx, 20, 34, 24, 42, 6, '#d6c7a1', INK, 2.4);
    celEllipse(ctx, 32, 20, 12, 12, '#d6c7a1', { ink: INK, lw: 2.4 });
    capsule(ctx, 48, 80, 48, 10, 4, '#facc15', INK, 2);
  } },
  brazier: { w: 48, h: 88, draw: (ctx) => {
    capsule(ctx, 24, 84, 24, 42, 7, '#a16207', INK, 2.2);
    celPoly(ctx, [[6, 34], [42, 34], [34, 46], [14, 46]], '#ca8a04', { ink: INK, lw: 2.4 });
    drawFlame(ctx, 24, 34, 26, 32);
  } },
  vase: { w: 40, h: 48, draw: (ctx) => {
    celEllipse(ctx, 20, 28, 15, 17, '#c2410c', { ink: INK, lw: 2.4 });
    roundRect(ctx, 13, 4, 14, 9, 3, '#ea580c', INK, 2.2);
    roundRect(ctx, 6, 26, 28, 4, 1, '#facc15', null);
  } },
  goldPillar: { w: 56, h: 160, draw: (ctx) => {
    roundRect(ctx, 12, 16, 32, 132, 3, '#fff7d1', INK, 2.4);
    roundRect(ctx, 6, 8, 44, 11, 3, '#fde68a', INK, 2.3);
    roundRect(ctx, 6, 144, 44, 12, 3, '#facc15', INK, 2.3);
    celPoly(ctx, [[28, 0], [34, 6], [28, 12], [22, 6]], '#7dd3fc', { ink: INK, lw: 1.8 });
  } },
  cloudPuff: { w: 120, h: 72, draw: (ctx) => {
    celEllipse(ctx, 36, 44, 28, 22, '#ffffff', { ink: '#94a3b8', lw: 2.2, shadow: -0.1 });
    celEllipse(ctx, 88, 46, 24, 19, '#ffffff', { ink: '#94a3b8', lw: 2.2, shadow: -0.1 });
    celEllipse(ctx, 64, 34, 34, 26, '#ffffff', { ink: '#94a3b8', lw: 2.4, shadow: -0.08 });
  } },
  cloudPuffSmall: { w: 56, h: 32, draw: (ctx) => {
    celEllipse(ctx, 20, 19, 15, 11, '#ffffff', { ink: '#94a3b8', lw: 2, shadow: -0.08 });
    celEllipse(ctx, 36, 16, 14, 12, '#ffffff', { ink: '#94a3b8', lw: 2, shadow: -0.08 });
  } },
};

export function buildPropCanvas(kind: PropKind) {
  const art = PROP_ART[kind];
  const { c, ctx } = makeCanvas(art.w, art.h);
  art.draw(ctx, seeded(kind.length * 31 + kind.charCodeAt(0)));
  return { c, w: art.w / 52, h: art.h / 52 };
}
