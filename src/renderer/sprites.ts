// Sprites pixel art gerados em código: personagens (com skins), monstros, props e FX.
// Cada função devolve texturas cacheadas. Quando a arte final chegar, basta trocar
// estas funções por carregamento de spritesheets mantendo a mesma interface.
import type * as THREE from 'three';
import { CLASSES } from '../data/classes';
import { COSMETIC_BY_ID, type CosmeticDef } from '../data/cosmetics';
import { DEFAULT_SKIN, SKIN_BY_ID, VILLAGER_PALETTES, type SkinPalette } from '../data/skins';
import type { ClassId, MonsterDef } from '../types';
import { drawMap, ellipse, makeCanvas, pixelize, poly, px, PX_PER_UNIT, seeded, shade, toTexture } from './pixel';

const OUT = '#1a1020';
const cache = new Map<string, unknown>();
function memo<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

export interface SpriteSet {
  frames: THREE.Texture[]; // personagem: [parado, passoA, passoB, ataque] | monstro: [A, B]
  w: number; h: number;    // tamanho no mundo
  centerX: number;         // âncora horizontal (0..1); vertical = pés (0)
}

// ======================================================================
//  Humanoide chibi 16x20 (olhando para a direita)
// ======================================================================
const HEAD_BODY = [
  '.....oooooo.....',
  '...oohhhhhhoo...',
  '..ohhhhhhhhhho..',
  '.ohhhhhhhhhhhho.',
  '.ohhhhhhhhhhhho.',
  '.ohhhhhhhshhhho.',
  '.ohhhhsssssssho.',
  '.ohhhsswessweso.',
  '.ohhhsseesseeso.',
  '..ohhssssssmsso.',
  '...oosssssssoo..',
  '....otttttttto..',
  '...occcccccccco.',
  '..sdcccctcccccs.',
  '..sdccccctccccs.',
  '...odddddddddo..',
  '...ottttttttto..',
];
// pernas: p = perna próxima, q = perna distante (mais escura), n = bota distante
const LEGS = {
  idle: ['....ppp..ppp....', '....ppp..ppp....', '...bbbb..bbbb...'],
  strideA: ['....qqq...ppp...', '...qqq.....ppp..', '..nnnn.....bbbb.'],
  strideB: ['....ppp...qqq...', '...ppp.....qqq..', '..bbbb.....nnnn.'],
  pass: ['.....pppqq......', '.....ppp.qq.....', '....bbbb..nn....'],
};

/** Poses: 0-1 parado (respiração) · 2-5 ciclo de caminhada · 6 golpe · 7 recuperação */
type Pose = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
const POSES: { legs: keyof typeof LEGS; dy: number; weapon: 'rest' | 'strike' | 'recover'; flap: number }[] = [
  { legs: 'idle', dy: 0, weapon: 'rest', flap: -0.1 },
  { legs: 'idle', dy: 1, weapon: 'rest', flap: 0.25 },
  { legs: 'strideA', dy: 0, weapon: 'rest', flap: -0.45 },
  { legs: 'pass', dy: -1, weapon: 'rest', flap: 0 },
  { legs: 'strideB', dy: 0, weapon: 'rest', flap: 0.4 },
  { legs: 'pass', dy: -1, weapon: 'rest', flap: 0 },
  { legs: 'strideA', dy: 0, weapon: 'strike', flap: -0.6 },
  { legs: 'idle', dy: 0, weapon: 'recover', flap: -0.25 },
];
export const POSE_COUNT = POSES.length;

type Weapon = 'sword' | 'staff' | 'bow' | 'none';
// canvas maior p/ caber asas e coroa; pés na última linha
const CW = 40, CH = 30, OX = 12, OY = CH - 20;

function drawWeapon(ctx: CanvasRenderingContext2D, weapon: Weapon, mode: 'rest' | 'strike' | 'recover', pal: SkinPalette, dy: number) {
  // coordenadas no sistema antigo (OX=3, OY=3) deslocadas p/ o novo canvas
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(ctx, c, x + OX - 3, y + OY - 3 + dy, w, h);
  if (weapon === 'sword') {
    if (mode === 'rest') {
      P('#e5e7eb', 19, 4, 1, 10); P('#9ca3af', 20, 5, 1, 8);
      P('#a16207', 17, 14, 5, 1); P('#78350f', 19, 15, 1, 3); P('#fbbf24', 19, 18);
    } else if (mode === 'strike') {
      P('#ffffff', 21, 15, 8, 1); P('#9ca3af', 22, 14, 6, 1);
      P('#a16207', 20, 13, 1, 5); P('#78350f', 18, 15, 2, 1);
    } else {
      for (let i = 0; i < 7; i++) { P('#e5e7eb', 19 + i, 8 + i); P('#9ca3af', 20 + i, 8 + i); }
      P('#a16207', 17, 15, 4, 1); P('#78350f', 18, 16, 1, 2);
    }
  } else if (weapon === 'staff') {
    const orb = pal.orb ?? '#a5b4fc';
    const tilt = mode === 'strike' ? 2 : mode === 'recover' ? 1 : 0;
    for (let y = 4; y < 23; y++) P(y % 6 === 0 ? '#b45309' : '#92400e', 19 + Math.round(((22 - y) / 18) * tilt), y);
    P(orb, 18 + tilt, 1, 3, 3); P('#ffffff', 18 + tilt, 1);
    if (mode === 'strike') { P(orb, 23, 0); P(orb, 24, 3); P(orb, 23, 5); P('#ffffff', 25, 2); P(orb, 26, 1); }
  } else if (weapon === 'bow') {
    P('#a16207', 20, 10, 1, 9); P('#a16207', 19, 9); P('#a16207', 19, 19); P('#a16207', 18, 8); P('#a16207', 18, 20);
    if (mode === 'rest') P('#e5e7eb', 18, 9, 1, 11);
    else {
      const pull = mode === 'strike' ? 0 : 1;
      P('#e5e7eb', 17 + pull, 10, 1, 2); P('#e5e7eb', 16 + pull, 12, 1, 2); P('#e5e7eb', 15 + pull, 14);
      P('#e5e7eb', 16 + pull, 15, 1, 2); P('#e5e7eb', 17 + pull, 17, 1, 2);
      if (mode === 'recover') {
        P('#d6d3d1', 15, 14, 11, 1); P('#9ca3af', 26, 14); P('#9ca3af', 25, 13); P('#9ca3af', 25, 15);
        P('#ef4444', 15, 13); P('#ef4444', 15, 15);
      }
    }
  }
}

/** Asa de morcego em pixel art: osso (B/L), garras (C), membrana (M/D) com furos. Raiz no ombro = (12,7). */
const WING_MAP = [
  '....CCL......',
  '....BBBL.....',
  '....BBBBL....',
  '...BMBMBBL...',
  '...BMBMBMBL..',
  '..BMBMMMBMBL.',
  '..BMBMMMBMMBL',
  '.BMMBM.MBMMMB',
  '.BDDBDDDBD.DD',
  'B..DBD.DBDDDD',
  'C...B...C.DD.',
  'C...C....C.C.',
  '....C........',
];
const WING_ROOT: [number, number] = [12, 7];

function wingCanvas(def: CosmeticDef, dark: boolean) {
  return memo(`wingmap|${def.id}|${dark}`, () => {
    const [bone, hi, claw, mem, memD] = def.colors;
    const k = (c: string) => (dark ? shade(c, -0.4) : c);
    const { c, ctx } = makeCanvas(WING_MAP[0].length, WING_MAP.length);
    drawMap(ctx, WING_MAP, { B: k(bone), L: k(hi), C: k(claw), M: k(mem), D: k(memD) });
    return c;
  });
}

/** Desenha o par de asas atrás do corpo. flap: rotação em radianos (negativo = para cima). */
function drawWings(ctx: CanvasRenderingContext2D, def: CosmeticDef, flap: number, dy: number) {
  const put = (img: HTMLCanvasElement, rx: number, ry: number, rot: number, mirror: boolean) => {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(rx + 0.5, ry + 0.5);
    ctx.rotate(rot);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(img, -WING_ROOT[0] - 0.5, -WING_ROOT[1] - 0.5);
    ctx.restore();
  };
  const rx = OX + 5, ry = OY + 11 + dy; // ombro (costas)
  // par em "V" como uma mochila de asas: a distante espia por trás da cabeça, a próxima abre para trás
  // (no canvas, rotação positiva = horário: ergue a asa que aponta p/ a esquerda)
  put(wingCanvas(def, true), rx + 3, ry - 1, -0.8 + flap * 0.6, true);
  put(wingCanvas(def, false), rx, ry, 0.55 - flap, false);
}

function drawHumanoid(pal: SkinPalette, weapon: Weapon, pose: Pose, crown: boolean, wings?: CosmeticDef | null) {
  const { c, ctx } = makeCanvas(CW, CH);
  const P = POSES[pose];
  if (wings) drawWings(ctx, wings, P.flap, P.dy);
  const map = {
    o: OUT, h: pal.hair, s: pal.skin, w: '#ffffff', e: pal.eye, m: '#b4533a',
    c: pal.cloth, d: pal.clothDark, t: pal.trim, p: pal.pants, b: pal.boots,
    q: shade(pal.pants, -0.35), n: shade(pal.boots, -0.35),
  };
  drawMap(ctx, LEGS[P.legs], map, OX, OY + HEAD_BODY.length);
  if (P.dy < 0) drawMap(ctx, [LEGS[P.legs][0]], map, OX, OY + HEAD_BODY.length - 1); // estica a perna no passo
  drawMap(ctx, HEAD_BODY, map, OX, OY + P.dy);
  // brilho no cabelo (estilo anime)
  px(ctx, shade(pal.hair, 0.35), OX + 4, OY + 2 + P.dy, 3, 1);
  px(ctx, shade(pal.hair, 0.35), OX + 3, OY + 3 + P.dy, 1, 1);
  drawWeapon(ctx, weapon, P.weapon, pal, P.dy);
  if (crown) {
    const y = OY - 2 + P.dy;
    px(ctx, '#facc15', OX + 6, y + 1, 6, 1);
    px(ctx, '#facc15', OX + 6, y); px(ctx, '#facc15', OX + 8, y); px(ctx, '#facc15', OX + 11, y);
    px(ctx, '#ef4444', OX + 8, y + 1);
  }
  pixelize(c, OUT);
  return c;
}

const weaponOf = (classId: ClassId): Weapon => {
  const base = CLASSES[classId].base;
  return base === 'swordsman' ? 'sword' : base === 'mage' ? 'staff' : 'bow';
};
const paletteOf = (classId: ClassId, skinId?: string) =>
  (SKIN_BY_ID[skinId ?? ''] ?? SKIN_BY_ID[DEFAULT_SKIN[CLASSES[classId].base]]).palette;

const SCALE = 1.15 / PX_PER_UNIT;
/** altura do topo da cabeça (p/ barra de vida) */
export const CHAR_HEAD_Y = 21 * SCALE;

export function characterSprite(classId: ClassId, skinId?: string, wingsId?: string | null): SpriteSet {
  return memo(`char|${classId}|${skinId}|${wingsId}`, () => {
    const pal = paletteOf(classId, skinId);
    const crown = CLASSES[classId].tier === 1;
    const wings = wingsId ? COSMETIC_BY_ID[wingsId] : null;
    const frames = POSES.map((_, f) => toTexture(drawHumanoid(pal, weaponOf(classId), f as Pose, crown, wings)));
    return { frames, w: CW * SCALE, h: CH * SCALE, centerX: (OX + 8) / CW };
  });
}

/** Prévia (data URL) para a UI: personagem + asas + aura opcional. */
export function characterPreviewURL(classId: ClassId, skinId?: string, wingsId?: string | null, auraId?: string | null): string {
  return memo(`prev|${classId}|${skinId}|${wingsId}|${auraId}`, () => {
    const char = drawHumanoid(paletteOf(classId, skinId), weaponOf(classId), 0, CLASSES[classId].tier === 1, wingsId ? COSMETIC_BY_ID[wingsId] : null);
    if (!auraId) return char.toDataURL();
    const { c, ctx } = makeCanvas(CW, CH);
    const aura = drawAura(COSMETIC_BY_ID[auraId], 2);
    ctx.drawImage(aura, Math.round(OX + 8 - aura.width / 2), CH - aura.height);
    ctx.drawImage(char, 0, 0);
    return c.toDataURL();
  });
}

export function villagerSprite(i: number): SpriteSet {
  return memo(`villager|${i}`, () => {
    const pal = VILLAGER_PALETTES[i % VILLAGER_PALETTES.length];
    const frames = ([0, 1] as const).map((f) => toTexture(drawHumanoid(pal, 'none', f, false)));
    return { frames, w: CW * SCALE * 0.92, h: CH * SCALE * 0.92, centerX: (OX + 8) / CW };
  });
}

// ======================================================================
//  Auras (partículas subindo; renderizadas com blending aditivo)
// ======================================================================
export const AURA_FRAMES = 8;
const AW = 30, AH = 34;

function drawAura(def: CosmeticDef, frame: number) {
  const { c, ctx } = makeCanvas(AW, AH);
  const [c0, c1, c2, c3] = def.colors;
  const r = seeded(def.id.length * 97);
  const t = frame / AURA_FRAMES;
  // anel no chão
  ctx.strokeStyle = c1; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(AW / 2, AH - 3, 11 + (frame % 2), 2.8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = c0; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(AW / 2, AH - 3, 8, 1.8, 0, 0, Math.PI * 2); ctx.stroke();
  // halo vertical suave (pixels esparsos)
  for (let i = 0; i < 70; i++) {
    const y = 6 + r() * (AH - 10), spread = 7 + (y / AH) * 4;
    if (((i + frame) % 2) === 0) px(ctx, c0, Math.round(AW / 2 + (r() - 0.5) * spread * 2), Math.round(y));
  }
  // partículas subindo em loop
  for (let i = 0; i < 30; i++) {
    const x0 = 3 + r() * (AW - 6), ph = r(), sz = r() < 0.35 ? 2 : 1;
    const k = (ph + t) % 1;
    const y = AH - 3 - k * (AH - 4);
    const x = x0 + Math.sin((k + ph) * Math.PI * 2) * (def.style === 'frost' ? 0.5 : 1.5);
    const col = k < 0.3 ? c1 : k < 0.7 ? c2 : c3;
    if (def.style === 'fire' && sz === 2) poly(ctx, col, [[x, y - 3], [x - 1.5, y + 1], [x + 1.5, y + 1]]);
    else if (def.style === 'frost' && sz === 2) { px(ctx, col, Math.round(x), Math.round(y) - 1, 1, 3); px(ctx, col, Math.round(x) - 1, Math.round(y), 3, 1); }
    else px(ctx, col, Math.round(x), Math.round(y), sz, sz);
  }
  pixelize(c, null);
  return c;
}

export function auraSprite(auraId: string): SpriteSet {
  return memo(`aura|${auraId}`, () => {
    const def = COSMETIC_BY_ID[auraId];
    const frames = Array.from({ length: AURA_FRAMES }, (_, f) => toTexture(drawAura(def, f)));
    return { frames, w: AW * SCALE * 1.1, h: AH * SCALE * 1.1, centerX: 0.5 };
  });
}

// ======================================================================
//  Monstros (desenhados com primitivas + pixelize = contorno automático)
// ======================================================================
type Drawer = { w: number; h: number; scale?: number; draw: (ctx: CanvasRenderingContext2D, f: number, col: string) => void };

const MONSTER_ART: Record<string, Drawer> = {
  slime: { w: 20, h: 16, draw: (ctx, f, col) => {
    const sq = f === 1;
    ellipse(ctx, col, 10, sq ? 10.5 : 9.5, sq ? 9 : 8, sq ? 4.8 : 5.8);
    ellipse(ctx, shade(col, -0.3), 10, sq ? 13 : 12.5, sq ? 8 : 7, 2.2);
    px(ctx, shade(col, 0.55), 5, sq ? 8 : 6, 2, 1); px(ctx, shade(col, 0.55), 4, sq ? 9 : 7, 1, 1);
    const ey = sq ? 10 : 9;
    px(ctx, '#111827', 6, ey, 1, 2); px(ctx, '#111827', 10, ey, 1, 2); px(ctx, '#ffffff', 6, ey); px(ctx, '#ffffff', 10, ey);
  } },
  goblin: { w: 20, h: 22, draw: (ctx, f, col) => {
    px(ctx, '#cbd5e1', 2, 9, 1, 5); px(ctx, '#78350f', 1, 13, 3, 1);
    poly(ctx, col, [[5, 6], [0, 3], [5, 9]]); poly(ctx, col, [[13, 6], [18, 3], [13, 9]]);
    ellipse(ctx, col, 9, 7, 5, 4.5);
    px(ctx, '#fde047', 6, 6, 2, 2); px(ctx, '#fde047', 10, 6, 2, 2); px(ctx, '#111827', 6, 7); px(ctx, '#111827', 10, 7);
    px(ctx, '#3b1d0e', 7, 10, 3, 1); px(ctx, '#ffffff', 8, 10);
    px(ctx, col, 4, 12, 2, 4); px(ctx, col, 13, 12, 2, 4);
    px(ctx, '#7c4a1e', 6, 12, 7, 5); px(ctx, '#3b2414', 6, 15, 7, 1);
    const l = f === 0 ? [7, 10] : [6, 11];
    px(ctx, col, l[0], 17, 2, 3); px(ctx, col, l[1], 17, 2, 3);
    px(ctx, '#3b2414', l[0] - 1, 20, 3, 1); px(ctx, '#3b2414', l[1], 20, 3, 1);
  } },
  wolf: { w: 26, h: 16, draw: (ctx, f, col) => {
    poly(ctx, shade(col, -0.15), [[21, 7], [25, 2], [25, 8]]);
    const legs = f === 0 ? [9, 13, 17, 20] : [7, 14, 16, 21];
    legs.forEach((x) => px(ctx, shade(col, -0.25), x, 11, 2, 4));
    ellipse(ctx, col, 15, 8, 8, 3.8);
    ellipse(ctx, shade(col, 0.3), 15, 10, 6, 1.5);
    ellipse(ctx, col, 6, 6, 3.6, 3.2);
    px(ctx, col, 1, 6, 4, 3);
    poly(ctx, shade(col, -0.2), [[5, 1], [8, 4], [4, 4]]);
    px(ctx, '#111827', 0, 6, 2, 1); px(ctx, '#ef4444', 4, 5); px(ctx, '#3b1d0e', 1, 8, 3, 1); px(ctx, '#ffffff', 2, 9);
  } },
  orc: { w: 22, h: 26, draw: (ctx, f, col) => {
    const up = f === 1 ? -3 : 0;
    px(ctx, '#78350f', 2, 6 + up, 2, 12);
    ellipse(ctx, '#6b3f1f', 3, 6 + up, 2.6, 3.2);
    px(ctx, '#9ca3af', 0, 4 + up); px(ctx, '#9ca3af', 5, 5 + up); px(ctx, '#9ca3af', 1, 8 + up);
    const l = f === 0 ? [7, 13] : [6, 14];
    px(ctx, '#44403c', l[0], 19, 4, 5); px(ctx, '#44403c', l[1], 19, 4, 5);
    px(ctx, '#1c1917', l[0], 23, 4, 2); px(ctx, '#1c1917', l[1], 23, 4, 2);
    px(ctx, col, 3, 13, 3, 5); px(ctx, col, 17, 13, 3, 5);
    px(ctx, '#57534e', 5, 11, 13, 8);
    ellipse(ctx, '#78716c', 6, 12, 3, 2.5); ellipse(ctx, '#78716c', 17, 12, 3, 2.5);
    px(ctx, '#3b2414', 5, 17, 13, 2); px(ctx, '#fbbf24', 10, 17, 2, 2);
    ellipse(ctx, col, 11.5, 6, 4.8, 4.6);
    px(ctx, shade(col, -0.4), 7, 4, 9, 1);
    px(ctx, '#ef4444', 8, 5, 2, 1); px(ctx, '#ef4444', 12, 5, 2, 1);
    px(ctx, '#2a1a10', 9, 9, 4, 1); px(ctx, '#ffffff', 8, 8, 1, 2); px(ctx, '#ffffff', 13, 8, 1, 2);
  } },
  skeleton: { w: 20, h: 26, draw: (ctx, f, col) => {
    const dark = shade(col, -0.45);
    px(ctx, '#8b7355', 1, 8 + (f ? -2 : 0), 1, 11); px(ctx, '#6b5537', 0, 17 + (f ? -2 : 0), 3, 1); // espada enferrujada
    ellipse(ctx, col, 9, 5, 4.5, 4.2); px(ctx, col, 7, 8, 5, 2);
    px(ctx, '#111827', 6, 4, 2, 2); px(ctx, '#111827', 10, 4, 2, 2); px(ctx, '#ef4444', 6, 5); px(ctx, '#ef4444', 10, 5);
    px(ctx, dark, 7, 9, 1, 1); px(ctx, dark, 9, 9, 1, 1); px(ctx, dark, 11, 9, 1, 1);
    px(ctx, col, 9, 10, 1, 8);
    for (let y = 11; y < 16; y += 2) px(ctx, col, 6, y, 7, 1);
    px(ctx, col, 3, 11, 3, 1); px(ctx, col, 2, 12, 1, 5); px(ctx, col, 13, 11, 3, 1); px(ctx, col, 15, 12, 1, 5);
    px(ctx, col, 6, 17, 7, 2);
    const l = f === 0 ? [7, 11] : [6, 12];
    px(ctx, col, l[0], 19, 1, 6); px(ctx, col, l[1], 19, 1, 6); px(ctx, col, l[0] - 1, 25, 3, 1); px(ctx, col, l[1], 25, 3, 1);
  } },
  bat: { w: 22, h: 14, draw: (ctx, f, col) => {
    const up = f === 0;
    poly(ctx, shade(col, -0.25), up ? [[9, 6], [1, 0], [3, 5], [0, 7], [8, 9]] : [[9, 6], [0, 11], [3, 8], [1, 13], [8, 9]]);
    poly(ctx, shade(col, -0.25), up ? [[13, 6], [21, 0], [19, 5], [22, 7], [14, 9]] : [[13, 6], [22, 11], [19, 8], [21, 13], [14, 9]]);
    ellipse(ctx, col, 11, 7, 3.5, 3.2);
    poly(ctx, col, [[9, 4], [9, 1], [10.5, 4]]); poly(ctx, col, [[13, 4], [13, 1], [11.5, 4]]);
    px(ctx, '#f87171', 9, 6); px(ctx, '#f87171', 12, 6); px(ctx, '#ffffff', 10, 9); px(ctx, '#ffffff', 12, 9);
  } },
  golem: { w: 24, h: 26, draw: (ctx, f, col) => {
    const rock = '#64748b', rockL = '#94a3b8', rockD = '#475569';
    const arm = f === 1 ? -3 : 0;
    ellipse(ctx, rockD, 3, 12 + arm, 3, 4); ellipse(ctx, rock, 3, 17 + arm, 3.2, 3);
    ellipse(ctx, rockD, 21, 12 + arm, 3, 4); ellipse(ctx, rock, 21, 17 + arm, 3.2, 3);
    px(ctx, rockD, 7, 20, 4, 6); px(ctx, rockD, 13, 20, 4, 6);
    ellipse(ctx, rock, 12, 14, 8, 7); ellipse(ctx, rockL, 10, 11, 4, 3);
    ellipse(ctx, rock, 12, 5, 5, 4.2); px(ctx, rockL, 9, 3, 3, 1);
    px(ctx, col, 9, 5, 2, 1); px(ctx, col, 13, 5, 2, 1);
    poly(ctx, col, [[12, 11], [15, 14], [12, 18], [9, 14]]); px(ctx, '#ffffff', 11, 13, 1, 2);
    poly(ctx, col, [[5, 2], [7, -1], [8, 3]]); poly(ctx, col, [[18, 3], [20, 0], [21, 4]]);
  } },
  lich: { w: 32, h: 44, scale: 1.4, draw: (ctx, f, col) => {
    const robe = '#4c1d95', robeD = '#2e1065', bone = '#e7e0cf';
    px(ctx, '#6b4423', 26, 8, 2, 34);
    ellipse(ctx, col, 27, 6, 3.5, 3.5); px(ctx, '#ffffff', 26, 5);
    if (f === 1) { ellipse(ctx, shade(col, 0.4), 27, 6, 5, 5); ellipse(ctx, col, 27, 6, 3, 3); }
    poly(ctx, robeD, [[8, 42], [10, 18], [22, 18], [25, 42], [20, 38], [16, 42], [12, 38]]);
    poly(ctx, robe, [[10, 40], [12, 18], [20, 18], [22, 40], [18, 36], [15, 40]]);
    px(ctx, '#fbbf24', 15, 20, 2, 18);
    poly(ctx, robeD, [[8, 16], [16, 2], [24, 16], [22, 20], [10, 20]]);
    ellipse(ctx, bone, 16, 13, 4.5, 4.5);
    px(ctx, '#111827', 13, 12, 2, 2); px(ctx, '#111827', 17, 12, 2, 2);
    px(ctx, col, 13, 12); px(ctx, col, 17, 12); px(ctx, '#111827', 14, 16, 4, 1);
    const hy = f === 1 ? 10 : 22;
    px(ctx, robe, 22, hy, 4, 3); px(ctx, bone, 25, hy, 2, 2);
    px(ctx, robe, 6, 22, 4, 3); px(ctx, bone, 5, 23, 2, 2);
    poly(ctx, '#fbbf24', [[11, 6], [13, 2], [14, 6]]); poly(ctx, '#fbbf24', [[18, 6], [19, 2], [21, 6]]);
  } },
  boss: { w: 36, h: 44, scale: 1.45, draw: (ctx, f, col) => {
    const bark = '#6b4423';
    poly(ctx, '#4a2f18', [[8, 44], [12, 36], [16, 44]]); poly(ctx, '#4a2f18', [[20, 44], [24, 36], [29, 44]]);
    if (f === 0) {
      poly(ctx, bark, [[12, 22], [2, 17], [1, 20], [11, 27]]); poly(ctx, bark, [[24, 22], [34, 28], [33, 31], [24, 27]]);
    } else {
      poly(ctx, bark, [[12, 21], [4, 7], [1, 9], [11, 25]]); poly(ctx, bark, [[24, 21], [32, 7], [35, 9], [25, 25]]);
    }
    px(ctx, bark, 11, 16, 14, 25);
    px(ctx, '#4e301a', 13, 18, 1, 18); px(ctx, '#4e301a', 18, 20, 1, 16); px(ctx, '#4e301a', 22, 17, 1, 20);
    px(ctx, '#8a5a32', 12, 17, 1, 22);
    px(ctx, '#fde047', 13, 24, 3, 2); px(ctx, '#fde047', 19, 24, 3, 2);
    px(ctx, '#ef4444', 13, 24, 1, 2); px(ctx, '#ef4444', 19, 24, 1, 2);
    px(ctx, '#1a0f0a', 14, 30, 8, 3); px(ctx, '#d6c7a1', 15, 30); px(ctx, '#d6c7a1', 18, 30); px(ctx, '#d6c7a1', 20, 32);
    ellipse(ctx, '#14532d', 18, 11, 13, 9.5);
    ellipse(ctx, '#166534', 11, 9, 7, 6); ellipse(ctx, '#166534', 25, 9, 7, 6); ellipse(ctx, '#166534', 18, 5, 8, 5);
    ellipse(ctx, '#22863a', 13, 6, 4, 2.5); ellipse(ctx, '#22863a', 22, 4, 4, 2);
    const r = seeded(9);
    for (let i = 0; i < 9; i++) px(ctx, col, 7 + Math.floor(r() * 22), 3 + Math.floor(r() * 14), 2, 2);
  } },
};

export function monsterSprite(def: MonsterDef): SpriteSet {
  return memo(`mon|${def.id}`, () => {
    const art = MONSTER_ART[def.shape];
    const frames = [0, 1].map((f) => {
      const { c, ctx } = makeCanvas(art.w, art.h);
      art.draw(ctx, f, def.color);
      pixelize(c, OUT);
      return toTexture(c);
    });
    const s = (art.scale ?? 1) * (def.spriteScale ?? 1) / PX_PER_UNIT;
    return { frames, w: art.w * s, h: art.h * s, centerX: 0.5 };
  });
}

// ======================================================================
//  Props de cenário
// ======================================================================
export type PropKind =
  | 'pine' | 'pineDark' | 'oak' | 'deadTree' | 'bush' | 'rock' | 'flowers' | 'tuft' | 'mushroom'
  | 'lamp' | 'barrel' | 'crate' | 'well' | 'stall' | 'obeliskOn' | 'obeliskOff' | 'bannerRed'
  | 'snowPine' | 'iceCrystal' | 'swampTree' | 'reeds' | 'tent' | 'campfire';

const PROP_ART: Record<PropKind, { w: number; h: number; outline?: string | null; draw: (ctx: CanvasRenderingContext2D, r: () => number) => void }> = {
  pine: { w: 24, h: 40, outline: '#0f1f14', draw: (ctx) => pineDraw(ctx, ['#2f6b3a', '#3a7d44', '#4c9a52']) },
  pineDark: { w: 24, h: 40, outline: '#0b1610', draw: (ctx) => pineDraw(ctx, ['#1f4a32', '#285a3c', '#356f48']) },
  oak: { w: 32, h: 36, outline: '#10200f', draw: (ctx, r) => {
    px(ctx, '#6b4423', 14, 20, 4, 16); px(ctx, '#8a5a32', 14, 20, 1, 16);
    poly(ctx, '#6b4423', [[15, 24], [8, 17], [10, 16], [16, 22]]);
    ellipse(ctx, '#2f7a32', 16, 14, 12, 9); ellipse(ctx, '#357f36', 8, 17, 6, 5); ellipse(ctx, '#357f36', 24, 17, 6, 5);
    ellipse(ctx, '#4ea64a', 12, 10, 5, 3); ellipse(ctx, '#4ea64a', 21, 9, 4, 3);
    for (let i = 0; i < 5; i++) px(ctx, '#dc2626', 6 + Math.floor(r() * 20), 9 + Math.floor(r() * 12));
  } },
  deadTree: { w: 26, h: 36, outline: '#140d0d', draw: (ctx) => {
    px(ctx, '#5b4a42', 11, 12, 4, 24); px(ctx, '#7a675d', 11, 12, 1, 24);
    poly(ctx, '#5b4a42', [[12, 18], [3, 8], [4, 7], [13, 15]]); poly(ctx, '#5b4a42', [[14, 15], [22, 4], [23, 5], [15, 19]]);
    poly(ctx, '#5b4a42', [[6, 11], [2, 12], [2, 11], [6, 10]]); poly(ctx, '#5b4a42', [[19, 8], [24, 9], [24, 10], [19, 9]]);
    px(ctx, '#5b4a42', 12, 6, 2, 7);
  } },
  bush: { w: 18, h: 10, outline: '#10200f', draw: (ctx) => {
    ellipse(ctx, '#2f7a32', 9, 6, 8, 4.5); ellipse(ctx, '#4ea64a', 6, 4, 3, 2); ellipse(ctx, '#3d8f3d', 13, 4, 3, 2.5);
    px(ctx, '#ef4444', 5, 6); px(ctx, '#ef4444', 11, 7); px(ctx, '#ef4444', 14, 5);
  } },
  rock: { w: 14, h: 9, outline: '#1d1b22', draw: (ctx) => {
    ellipse(ctx, '#7e7b86', 7, 5.5, 6, 3.8); ellipse(ctx, '#9a97a0', 5.5, 4, 3, 1.6); px(ctx, '#5b5963', 8, 7, 4, 1);
  } },
  flowers: { w: 9, h: 7, outline: null, draw: (ctx, r) => {
    for (let i = 0; i < 4; i++) {
      const x = 1 + i * 2, h = 3 + Math.floor(r() * 3);
      px(ctx, '#3d8f3d', x, 7 - h, 1, h);
      px(ctx, ['#fde047', '#f472b6', '#ffffff', '#a78bfa'][i], x, 7 - h - 1);
    }
  } },
  tuft: { w: 8, h: 6, outline: null, draw: (ctx) => {
    px(ctx, '#4ea64a', 1, 2, 1, 4); px(ctx, '#6cc25a', 3, 0, 1, 6); px(ctx, '#4ea64a', 5, 1, 1, 5); px(ctx, '#3d8f3d', 6, 3, 1, 3);
  } },
  mushroom: { w: 8, h: 8, outline: '#1a1020', draw: (ctx) => {
    px(ctx, '#f5f5f4', 3, 4, 2, 4); ellipse(ctx, '#dc2626', 4, 3.5, 3.8, 2.6); px(ctx, '#ffffff', 2, 2); px(ctx, '#ffffff', 5, 3);
  } },
  lamp: { w: 10, h: 34, outline: '#0d0d12', draw: (ctx) => {
    px(ctx, '#2b2b33', 4, 8, 2, 23); px(ctx, '#2b2b33', 2, 30, 6, 4); px(ctx, '#2b2b33', 1, 1, 8, 2);
    px(ctx, '#2b2b33', 2, 3, 6, 6); px(ctx, '#ffe08a', 3, 3, 4, 5); px(ctx, '#fff7d1', 4, 4, 1, 2);
  } },
  barrel: { w: 12, h: 14, outline: '#1a1020', draw: (ctx) => {
    px(ctx, '#8c5f36', 1, 1, 10, 13); px(ctx, '#a5754a', 2, 1, 2, 13); px(ctx, '#5b3a22', 9, 1, 2, 13);
    px(ctx, '#4b5563', 1, 3, 10, 1); px(ctx, '#4b5563', 1, 10, 10, 1);
  } },
  crate: { w: 12, h: 12, outline: '#1a1020', draw: (ctx) => {
    px(ctx, '#a5754a', 0, 0, 12, 12); px(ctx, '#7a4f2a', 0, 0, 12, 2); px(ctx, '#7a4f2a', 0, 10, 12, 2);
    for (let i = 0; i < 10; i++) px(ctx, '#7a4f2a', 1 + i, 1 + i, 1, 1);
  } },
  well: { w: 28, h: 28, outline: '#1a1020', draw: (ctx) => {
    px(ctx, '#5b3a22', 4, 6, 2, 14); px(ctx, '#5b3a22', 22, 6, 2, 14);
    poly(ctx, '#b4533a', [[1, 8], [14, 0], [27, 8]]); px(ctx, '#8a3a26', 1, 7, 26, 2);
    px(ctx, '#78350f', 6, 10, 16, 1); px(ctx, '#9ca3af', 13, 11, 1, 5); px(ctx, '#8c5f36', 11, 16, 5, 3);
    px(ctx, '#7e7b86', 2, 18, 24, 10);
    for (let y = 18; y < 28; y += 3) for (let x = 2 + ((y / 3) % 2) * 3; x < 26; x += 6) px(ctx, '#9a97a0', x, y, 5, 2);
    px(ctx, '#5b5963', 2, 18, 24, 1);
  } },
  stall: { w: 40, h: 32, outline: '#1a1020', draw: (ctx) => {
    px(ctx, '#6b4423', 3, 8, 2, 24); px(ctx, '#6b4423', 35, 8, 2, 24);
    for (let x = 0; x < 40; x += 4) px(ctx, x % 8 === 0 ? '#dc2626' : '#f8fafc', x, 4, 4, 7);
    for (let x = 0; x < 40; x += 4) poly(ctx, x % 8 === 0 ? '#dc2626' : '#f8fafc', [[x, 11], [x + 4, 11], [x + 2, 13]]);
    px(ctx, '#8c5f36', 2, 20, 36, 12); px(ctx, '#a5754a', 2, 20, 36, 2); px(ctx, '#5b3a22', 2, 26, 36, 1);
    const fruit = ['#ef4444', '#f59e0b', '#84cc16', '#a855f7'];
    for (let i = 0; i < 12; i++) px(ctx, fruit[i % 4], 5 + i * 2.6, 18 - (i % 2), 2, 2);
  } },
  snowPine: { w: 24, h: 40, outline: '#0b1610', draw: (ctx) => {
    pineDraw(ctx, ['#1f4a32', '#285a3c', '#356f48']);
    for (let k = 0; k < 4; k++) {
      const base = 34 - k * 8, wd = 11 - k * 2.2, top = base - 13;
      poly(ctx, '#f4f8ff', [[12, top], [12 - wd * 0.45, top + 6], [12 + wd * 0.45, top + 6]]);
      px(ctx, '#ffffff', Math.round(12 - wd + 1), base - 1, Math.round(wd * 2 - 2), 1);
    }
  } },
  iceCrystal: { w: 12, h: 14, outline: '#0c2a3a', draw: (ctx) => {
    poly(ctx, '#38bdf8', [[6, 0], [9, 8], [6, 14], [3, 8]]); poly(ctx, '#a5f3fc', [[6, 1], [7, 8], [6, 13], [4, 8]]);
    poly(ctx, '#7dd3fc', [[2, 5], [4, 10], [2, 14], [0, 10]]); poly(ctx, '#7dd3fc', [[10, 6], [12, 10], [10, 14], [8, 10]]);
    px(ctx, '#ffffff', 5, 3, 1, 3);
  } },
  swampTree: { w: 32, h: 38, outline: '#0c140f', draw: (ctx, r) => {
    px(ctx, '#3f3a2e', 14, 18, 4, 20); px(ctx, '#57503f', 14, 18, 1, 20);
    poly(ctx, '#3f3a2e', [[15, 24], [6, 15], [8, 14], [16, 21]]); poly(ctx, '#3f3a2e', [[17, 22], [26, 14], [27, 16], [18, 25]]);
    ellipse(ctx, '#2f4a35', 16, 12, 13, 8); ellipse(ctx, '#3d5c42', 10, 11, 6, 4); ellipse(ctx, '#3d5c42', 22, 10, 6, 4);
    for (let i = 0; i < 9; i++) { const x = 5 + Math.floor(r() * 22); px(ctx, '#6b7f4e', x, 16, 1, 3 + Math.floor(r() * 9)); }
  } },
  reeds: { w: 10, h: 12, outline: null, draw: (ctx) => {
    for (const [x, h] of [[1, 9], [3, 12], [5, 10], [7, 11], [9, 8]]) { px(ctx, '#55703a', x, 12 - h, 1, h); }
    px(ctx, '#6b4423', 3, 1, 1, 3); px(ctx, '#6b4423', 7, 2, 1, 3);
  } },
  tent: { w: 30, h: 22, outline: '#1a1020', draw: (ctx) => {
    poly(ctx, '#a16207', [[0, 22], [15, 0], [30, 22]]); poly(ctx, '#ca8a04', [[3, 22], [15, 3], [15, 22]]);
    poly(ctx, '#3b2414', [[11, 22], [15, 11], [19, 22]]); px(ctx, '#5b3a22', 14, 0, 2, 3);
  } },
  campfire: { w: 14, h: 12, outline: '#1a1020', draw: (ctx) => {
    px(ctx, '#6b4423', 2, 9, 10, 2); px(ctx, '#7e7b86', 0, 10, 3, 2); px(ctx, '#7e7b86', 11, 10, 3, 2);
    poly(ctx, '#f97316', [[7, 0], [11, 9], [3, 9]]); poly(ctx, '#fde047', [[7, 4], [9, 9], [5, 9]]);
  } },
  obeliskOn: { w: 14, h: 30, outline: '#0d0d12', draw: (ctx) => obeliskDraw(ctx, '#22d3ee') },
  obeliskOff: { w: 14, h: 30, outline: '#0d0d12', draw: (ctx) => obeliskDraw(ctx, '#52525b') },
  bannerRed: { w: 10, h: 24, outline: '#1a1020', draw: (ctx) => {
    px(ctx, '#3f3f46', 0, 0, 10, 2); px(ctx, '#9f1239', 1, 2, 8, 18);
    poly(ctx, '#9f1239', [[1, 20], [5, 24], [9, 20]]); px(ctx, '#fbbf24', 4, 7, 2, 6); px(ctx, '#fbbf24', 3, 9, 4, 2);
  } },
};

function pineDraw(ctx: CanvasRenderingContext2D, cols: string[]) {
  px(ctx, '#5b3a22', 11, 31, 3, 9);
  for (let k = 0; k < 4; k++) {
    const base = 34 - k * 8, wd = 11 - k * 2.2, top = base - 13;
    poly(ctx, cols[0], [[12, top], [12 - wd, base], [12 + wd, base]]);
    poly(ctx, cols[1], [[12, top + 1], [12 - wd + 2, base - 1], [12, base - 1]]);
    poly(ctx, cols[2], [[11, top + 3], [12 - wd + 4, base - 3], [11, base - 4]]);
  }
}

function obeliskDraw(ctx: CanvasRenderingContext2D, crystal: string) {
  px(ctx, '#6b6872', 3, 12, 8, 18); px(ctx, '#8e8b95', 3, 12, 2, 18); px(ctx, '#4b4a52', 10, 12, 1, 18);
  poly(ctx, '#7e7b86', [[3, 12], [7, 9], [11, 12]]); px(ctx, '#4b4a52', 1, 28, 12, 2);
  px(ctx, crystal, 6, 16, 2, 2); px(ctx, crystal, 6, 21, 2, 2);
  poly(ctx, crystal, [[7, 0], [10, 4], [7, 8], [4, 4]]);
  px(ctx, shade(crystal, 0.6), 6, 2, 1, 2);
}

export function propSprite(kind: PropKind, scale = 1): SpriteSet {
  return memo(`prop|${kind}|${scale}`, () => {
    const art = PROP_ART[kind];
    const { c, ctx } = makeCanvas(art.w, art.h);
    art.draw(ctx, seeded(kind.length * 31));
    pixelize(c, art.outline ?? null);
    const s = scale / PX_PER_UNIT;
    return { frames: [toTexture(c)], w: art.w * s, h: art.h * s, centerX: 0.5 };
  });
}

// ======================================================================
//  FX (brancos; tingidos pela cor do efeito)
// ======================================================================
export type FxSpriteKind = 'slash' | 'arrow' | 'orb' | 'puff';
export function fxTexture(kind: FxSpriteKind): THREE.Texture {
  return memo(`fx|${kind}`, () => {
    if (kind === 'slash') {
      const { c, ctx } = makeCanvas(16, 16);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(4, 8, 7, -1.2, 1.2); ctx.stroke();
      pixelize(c, null);
      return toTexture(c);
    }
    if (kind === 'arrow') {
      const { c, ctx } = makeCanvas(14, 5);
      px(ctx, '#e7e5e4', 2, 2, 10, 1); px(ctx, '#ffffff', 12, 1, 1, 3); px(ctx, '#ffffff', 13, 2);
      px(ctx, '#ffffff', 0, 1, 2, 1); px(ctx, '#ffffff', 0, 3, 2, 1);
      return toTexture(c);
    }
    if (kind === 'orb') {
      const { c, ctx } = makeCanvas(9, 9);
      ellipse(ctx, '#ffffff', 4.5, 4.5, 4.2, 4.2);
      pixelize(c, null);
      return toTexture(c);
    }
    const { c, ctx } = makeCanvas(14, 14);
    ellipse(ctx, '#ffffff', 7, 8, 5, 4); ellipse(ctx, '#ffffff', 4, 6, 3, 3); ellipse(ctx, '#ffffff', 10, 5, 3, 3);
    pixelize(c, null);
    return toTexture(c);
  });
}
