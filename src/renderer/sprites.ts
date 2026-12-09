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

function drawHumanoid(pal: SkinPalette, weapon: Weapon, pose: Pose, tier: number, wings?: CosmeticDef | null) {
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
  drawTierMarks(ctx, tier, P.dy);
  pixelize(c, OUT);
  return c;
}

/**
 * Marcas visuais de cada ascensão:
 *  tier 1 (Nv 8)   coroa dourada com rubi
 *  tier 2 (Nv 50)  coroa alta com safira + ombreiras de metal
 *  tier 3 (Nv 100) coroa imperial de platina (3 pontas, ametista) + ombreiras douradas
 */
function drawTierMarks(ctx: CanvasRenderingContext2D, tier: number, dy: number) {
  if (tier <= 0) return;
  const y = OY - 2 + dy;
  if (tier >= 4) {
    //  tier 4 (Nv 150) coroa imperial negra com rubi + ombreiras de platina
    //  tier 5 (Nv 250) coroa imperial dourada com diamante + auréola + ombreiras douradas
    const metal = tier === 5 ? '#fde047' : '#1f2937';
    const gem = tier === 5 ? '#f0f9ff' : '#ef4444';
    if (tier === 5) px(ctx, '#fef9c3', OX + 5, y - 4, 8, 1); // auréola
    px(ctx, metal, OX + 5, y + 1, 8, 1);
    px(ctx, metal, OX + 5, y - 1, 1, 2); px(ctx, metal, OX + 12, y - 1, 1, 2);
    px(ctx, metal, OX + 7, y - 1, 1, 2); px(ctx, metal, OX + 10, y - 1, 1, 2);
    px(ctx, metal, OX + 8, y - 2, 2, 3);
    px(ctx, gem, OX + 8, y, 2, 1);
    px(ctx, gem, OX + 6, y + 1); px(ctx, gem, OX + 11, y + 1);
    const sh = tier === 5 ? '#fbbf24' : '#e5e7eb';
    const sy = OY + 11 + dy;
    px(ctx, sh, OX, sy, 4, 2); px(ctx, sh, OX + 12, sy, 4, 2);
    px(ctx, shade(sh, -0.3), OX, sy + 1, 4, 1); px(ctx, shade(sh, -0.3), OX + 12, sy + 1, 4, 1);
    return;
  }
  const metal = tier === 3 ? '#e5e7eb' : '#facc15';
  const gem = tier === 1 ? '#ef4444' : tier === 2 ? '#3b82f6' : '#a855f7';
  if (tier === 3) {
    // coroa imperial: larga, 3 pontas, ametista no centro
    px(ctx, metal, OX + 5, y + 1, 8, 1);
    px(ctx, metal, OX + 5, y - 1, 1, 2); px(ctx, metal, OX + 12, y - 1, 1, 2);
    px(ctx, metal, OX + 8, y - 2, 2, 3);
    px(ctx, gem, OX + 8, y, 2, 1);
    px(ctx, '#f472b6', OX + 6, y + 1); px(ctx, '#f472b6', OX + 11, y + 1);
  } else {
    px(ctx, metal, OX + 6, y + 1, 6, 1);
    px(ctx, metal, OX + 6, y); px(ctx, metal, OX + 11, y);
    if (tier === 1) { px(ctx, metal, OX + 8, y); px(ctx, gem, OX + 8, y + 1); }
    else { px(ctx, metal, OX + 8, y - 1, 2, 2); px(ctx, gem, OX + 8, y + 1, 2, 1); }
  }
  if (tier >= 2) {
    // ombreiras
    const sh = tier === 3 ? '#fbbf24' : '#cbd5e1';
    const sy = OY + 11 + dy;
    px(ctx, sh, OX + 1, sy, 3, 2); px(ctx, sh, OX + 12, sy, 3, 2);
    px(ctx, shade(sh, -0.3), OX + 1, sy + 1, 3, 1); px(ctx, shade(sh, -0.3), OX + 12, sy + 1, 3, 1);
  }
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
    const wings = wingsId ? COSMETIC_BY_ID[wingsId] : null;
    const frames = POSES.map((_, f) => toTexture(drawHumanoid(pal, weaponOf(classId), f as Pose, CLASSES[classId].tier, wings)));
    return { frames, w: CW * SCALE, h: CH * SCALE, centerX: (OX + 8) / CW };
  });
}

/** Prévia (data URL) para a UI: personagem + asas + aura opcional. */
export function characterPreviewURL(classId: ClassId, skinId?: string, wingsId?: string | null, auraId?: string | null): string {
  return memo(`prev|${classId}|${skinId}|${wingsId}|${auraId}`, () => {
    const char = drawHumanoid(paletteOf(classId, skinId), weaponOf(classId), 0, CLASSES[classId].tier, wingsId ? COSMETIC_BY_ID[wingsId] : null);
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
    const frames = ([0, 1] as const).map((f) => toTexture(drawHumanoid(pal, 'none', f, 0)));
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
  scorpion: { w: 26, h: 15, draw: (ctx, f, col) => {
    const d = shade(col, -0.3), sting = f === 1 ? -3 : 0;
    // cauda curvada com ferrão
    px(ctx, col, 20, 7, 3, 3); px(ctx, col, 22, 3 + sting, 3, 5); px(ctx, col, 20, 1 + sting, 3, 3); px(ctx, '#fde047', 18, 1 + sting, 2, 2);
    ellipse(ctx, col, 13, 9, 8, 3.6); px(ctx, shade(col, 0.25), 8, 7, 9, 1);
    for (const x of (f === 0 ? [8, 12, 16] : [9, 13, 17])) { px(ctx, d, x, 11, 1, 4); px(ctx, d, x - 1, 14); }
    px(ctx, col, 2, 7, 5, 2); px(ctx, col, 0, 5, 3, 2); px(ctx, col, 0, 9, 3, 2); // pinça
    px(ctx, '#111827', 6, 7); px(ctx, '#111827', 8, 7);
  } },
  rat: { w: 22, h: 13, draw: (ctx, f, col) => {
    for (let x = 17; x < 22; x++) px(ctx, '#f9a8d4', x, 8 - Math.round((x - 17) * 0.6)); // rabo
    ellipse(ctx, col, 12, 8, 7, 3.8); ellipse(ctx, shade(col, 0.2), 12, 9.5, 5, 1.6);
    ellipse(ctx, col, 4.5, 7, 3.5, 2.8); px(ctx, '#f9a8d4', 0, 7, 2, 2);
    ellipse(ctx, '#f9a8d4', 6, 3.5, 1.6, 1.8); px(ctx, '#ef4444', 3, 6); px(ctx, '#ffffff', 1, 9);
    const l = f === 0 ? [7, 15] : [9, 13];
    px(ctx, shade(col, -0.3), l[0], 11, 2, 2); px(ctx, shade(col, -0.3), l[1], 11, 2, 2);
  } },
  ghost: { w: 18, h: 22, draw: (ctx, f, col) => {
    ellipse(ctx, col, 9, 8, 7, 7.5); px(ctx, col, 2, 8, 14, 8);
    const w = f === 0 ? [[2, 16], [6, 19], [10, 16], [14, 20], [16, 16]] : [[2, 16], [5, 20], [9, 16], [13, 19], [16, 16]];
    for (let i = 0; i < w.length - 1; i++) poly(ctx, col, [[w[i][0], 15], [w[i][0] + 2, w[i][1]], [w[i + 1][0], 15]]);
    px(ctx, shade(col, 0.4), 5, 3, 3, 2);
    px(ctx, '#1e1b4b', 5, 7, 2, 3); px(ctx, '#1e1b4b', 10, 7, 2, 3); px(ctx, '#1e1b4b', 7, 12, 3, 2);
    px(ctx, col, 0, 10, 2, 3); px(ctx, col, 16, 10, 2, 3);
  } },
  imp: { w: 20, h: 22, draw: (ctx, f, col) => {
    const d = shade(col, -0.35);
    poly(ctx, d, f === 0 ? [[6, 9], [0, 4], [2, 11]] : [[6, 9], [0, 12], [2, 8]]); poly(ctx, d, f === 0 ? [[13, 9], [19, 4], [17, 11]] : [[13, 9], [19, 12], [17, 8]]);
    ellipse(ctx, col, 9.5, 7, 4.5, 4.2); poly(ctx, '#fde68a', [[6, 4], [5, 0], [7, 3]]); poly(ctx, '#fde68a', [[13, 4], [14, 0], [12, 3]]);
    px(ctx, '#fde047', 7, 6, 2, 1); px(ctx, '#fde047', 11, 6, 2, 1); px(ctx, '#1a0505', 8, 9, 4, 1);
    px(ctx, col, 6, 11, 7, 6); px(ctx, d, 6, 15, 7, 2);
    const l = f === 0 ? [7, 11] : [6, 12];
    px(ctx, col, l[0], 17, 2, 4); px(ctx, col, l[1], 17, 2, 4); px(ctx, '#1a0505', l[0] - 1, 21, 3, 1); px(ctx, '#1a0505', l[1], 21, 3, 1);
    for (let i = 0; i < 4; i++) px(ctx, d, 13 + i, 16 + Math.round(i * 0.5)); poly(ctx, d, [[17, 17], [19, 16], [18, 19]]); // rabo
    px(ctx, '#78350f', 3, 9, 1, 10); poly(ctx, '#9ca3af', [[2, 9], [3, 6], [4, 9]]); // tridente
  } },
  harpy: { w: 24, h: 20, draw: (ctx, f, col) => {
    const d = shade(col, -0.25), up = f === 0;
    poly(ctx, d, up ? [[9, 9], [0, 1], [2, 7], [0, 11], [8, 13]] : [[9, 9], [0, 15], [2, 11], [1, 17], [8, 13]]);
    poly(ctx, d, up ? [[15, 9], [24, 1], [22, 7], [24, 11], [16, 13]] : [[15, 9], [24, 15], [22, 11], [23, 17], [16, 13]]);
    ellipse(ctx, col, 12, 11, 4, 5); ellipse(ctx, '#f6c9a0', 12, 5, 3, 3);
    px(ctx, '#7c2d12', 9, 2, 6, 2); px(ctx, '#7c2d12', 9, 4, 1, 4); px(ctx, '#7c2d12', 14, 4, 1, 3);
    px(ctx, '#1e1b4b', 11, 5); px(ctx, '#1e1b4b', 13, 5);
    px(ctx, '#fbbf24', 10, 16, 1, 3); px(ctx, '#fbbf24', 13, 16, 1, 3); px(ctx, '#fbbf24', 9, 19, 2, 1); px(ctx, '#fbbf24', 13, 19, 2, 1);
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
  | 'snowPine' | 'iceCrystal' | 'swampTree' | 'reeds' | 'tent' | 'campfire'
  // cenários novos
  | 'cactus' | 'cactusSmall' | 'palm' | 'bones' | 'sandRock'
  | 'pipe' | 'grate' | 'sludge'
  | 'stalagmite' | 'crystalPurple' | 'crystalSmall' | 'skull'
  | 'lavaRock' | 'lavaRockSmall' | 'firePillar'
  | 'ruinWall' | 'brokenPillar' | 'fireBarrel' | 'rubble'
  | 'column' | 'statue' | 'brazier' | 'vase'
  | 'goldPillar' | 'cloudPuff' | 'cloudPuffSmall';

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
  // ------- deserto -------
  cactus: { w: 18, h: 30, outline: '#0f2414', draw: (ctx) => {
    px(ctx, '#3f8f4a', 7, 4, 5, 26); px(ctx, '#58ad62', 8, 4, 1, 26);
    px(ctx, '#3f8f4a', 2, 12, 5, 4); px(ctx, '#3f8f4a', 2, 6, 3, 8); px(ctx, '#3f8f4a', 12, 15, 4, 4); px(ctx, '#3f8f4a', 14, 9, 3, 9);
    for (let y = 6; y < 28; y += 4) { px(ctx, '#e8f5d0', 6, y); px(ctx, '#e8f5d0', 12, y + 2); }
    px(ctx, '#f472b6', 8, 2, 3, 2);
  } },
  cactusSmall: { w: 10, h: 12, outline: '#0f2414', draw: (ctx) => {
    ellipse(ctx, '#3f8f4a', 5, 7, 4, 5); px(ctx, '#58ad62', 3, 4, 1, 6); px(ctx, '#e8f5d0', 7, 5); px(ctx, '#e8f5d0', 2, 8); px(ctx, '#fde047', 4, 1, 2, 2);
  } },
  palm: { w: 30, h: 40, outline: '#1a1208', draw: (ctx) => {
    for (let y = 14; y < 40; y++) px(ctx, y % 3 ? '#8a6a3a' : '#6f522a', 14 + Math.round(Math.sin(y / 9) * 2), y, 3, 1);
    for (const [dx, dy] of [[-12, 4], [12, 4], [-9, -2], [9, -2], [-13, 10], [13, 10]]) poly(ctx, '#3f8f4a', [[15, 13], [15 + dx, 13 + dy], [15 + dx * 0.6, 15 + dy]]);
    ellipse(ctx, '#4ea64a', 15, 12, 4, 3); px(ctx, '#6b4423', 13, 14, 2, 2); px(ctx, '#6b4423', 17, 14, 2, 2);
  } },
  bones: { w: 14, h: 7, outline: '#2a2218', draw: (ctx) => {
    px(ctx, '#e7e0cf', 1, 3, 10, 2); ellipse(ctx, '#e7e0cf', 1.5, 3, 1.5, 1.5); ellipse(ctx, '#e7e0cf', 11.5, 4, 1.5, 1.5);
    ellipse(ctx, '#e7e0cf', 10, 2.5, 3, 2.5); px(ctx, '#2a2218', 9, 2); px(ctx, '#2a2218', 11, 2);
  } },
  sandRock: { w: 16, h: 10, outline: '#3a2614', draw: (ctx) => {
    ellipse(ctx, '#c08a55', 8, 6, 7, 4); ellipse(ctx, '#d9a56c', 6, 4.5, 4, 2); px(ctx, '#9c6b3f', 9, 8, 5, 1);
  } },
  // ------- esgoto -------
  pipe: { w: 20, h: 30, outline: '#0d1410', draw: (ctx) => {
    px(ctx, '#5f6b63', 6, 0, 8, 22); px(ctx, '#7c8a80', 7, 0, 2, 22); px(ctx, '#46504a', 12, 0, 2, 22);
    px(ctx, '#4a554e', 4, 6, 12, 3); px(ctx, '#4a554e', 4, 16, 12, 3);
    ellipse(ctx, '#2b332e', 10, 23, 5, 2.5); px(ctx, '#6b8f3a', 9, 23, 2, 7); px(ctx, '#86b04a', 9, 25, 1, 3);
  } },
  grate: { w: 18, h: 18, outline: '#0d1410', draw: (ctx) => {
    px(ctx, '#3f4741', 0, 0, 18, 18); px(ctx, '#1b211d', 2, 2, 14, 14);
    for (let x = 4; x < 16; x += 3) px(ctx, '#56605a', x, 2, 1, 14);
    for (let y = 5; y < 16; y += 4) px(ctx, '#56605a', 2, y, 14, 1);
    px(ctx, '#6b8f3a', 4, 16, 3, 2); px(ctx, '#6b8f3a', 11, 16, 2, 2);
  } },
  sludge: { w: 16, h: 5, outline: null, draw: (ctx) => {
    ellipse(ctx, '#4d6b2a', 8, 3, 7.5, 2); ellipse(ctx, '#6b8f3a', 6, 2.5, 3, 1); px(ctx, '#a3c76b', 4, 2);
  } },
  // ------- submundo -------
  stalagmite: { w: 16, h: 30, outline: '#0c0814', draw: (ctx) => {
    poly(ctx, '#4b4458', [[8, 0], [15, 30], [1, 30]]); poly(ctx, '#605873', [[8, 2], [9, 30], [3, 30]]); px(ctx, '#3a3445', 10, 12, 1, 14);
    px(ctx, '#c4b5fd', 6, 20); px(ctx, '#c4b5fd', 11, 26);
  } },
  crystalPurple: { w: 18, h: 26, outline: '#160b26', draw: (ctx) => {
    poly(ctx, '#7c3aed', [[9, 0], [13, 12], [9, 26], [5, 12]]); poly(ctx, '#c4b5fd', [[9, 2], [10, 12], [9, 24], [7, 12]]);
    poly(ctx, '#9333ea', [[3, 10], [6, 18], [3, 26], [0, 18]]); poly(ctx, '#a855f7', [[15, 12], [18, 19], [15, 26], [12, 19]]);
  } },
  crystalSmall: { w: 9, h: 10, outline: '#160b26', draw: (ctx) => {
    poly(ctx, '#a78bfa', [[4, 0], [7, 5], [4, 10], [1, 5]]); px(ctx, '#ede9fe', 3, 3, 1, 3);
  } },
  skull: { w: 9, h: 8, outline: '#1a1208', draw: (ctx) => {
    ellipse(ctx, '#e7e0cf', 4.5, 3.5, 4, 3.5); px(ctx, '#e7e0cf', 2, 5, 5, 3); px(ctx, '#1a1208', 2, 3, 2, 2); px(ctx, '#1a1208', 5, 3, 2, 2); px(ctx, '#1a1208', 4, 6);
  } },
  // ------- inferno -------
  lavaRock: { w: 22, h: 22, outline: '#120404', draw: (ctx) => {
    poly(ctx, '#2a1514', [[3, 22], [6, 6], [11, 0], [16, 5], [20, 22]]); poly(ctx, '#3d1f1c', [[6, 22], [8, 7], [11, 2], [12, 22]]);
    for (const [x, y] of [[9, 9], [10, 10], [10, 11], [11, 12], [14, 15], [15, 16], [7, 17]]) px(ctx, '#ff6a1a', x, y);
    px(ctx, '#ffd166', 10, 11);
  } },
  lavaRockSmall: { w: 12, h: 8, outline: '#120404', draw: (ctx) => {
    ellipse(ctx, '#2a1514', 6, 5, 5.5, 3.2); px(ctx, '#ff6a1a', 4, 4, 2, 1); px(ctx, '#ff6a1a', 7, 5); px(ctx, '#ffd166', 5, 4);
  } },
  firePillar: { w: 14, h: 30, outline: '#120404', draw: (ctx) => {
    px(ctx, '#3a2624', 3, 12, 8, 18); px(ctx, '#4d3330', 3, 12, 2, 18); px(ctx, '#2a1a18', 2, 10, 10, 3);
    poly(ctx, '#f97316', [[7, 0], [12, 11], [2, 11]]); poly(ctx, '#fde047', [[7, 4], [10, 11], [4, 11]]);
  } },
  // ------- cidade destruída -------
  ruinWall: { w: 28, h: 30, outline: '#141214', draw: (ctx, r) => {
    for (let y = 30, x0 = 0; y > 0; y -= 4, x0++) {
      const w = 28 - Math.floor(r() * 10) - x0 * 0.6;
      for (let x = 0; x < w; x += 7) px(ctx, ['#8f877d', '#a39a90', '#7d756c'][Math.floor(r() * 3)], x + (y % 8 ? 0 : 3), y - 4, 6, 3);
    }
    px(ctx, '#3a3330', 10, 14, 5, 6);
  } },
  brokenPillar: { w: 12, h: 26, outline: '#141214', draw: (ctx) => {
    px(ctx, '#bab3aa', 2, 8, 8, 18); px(ctx, '#d4cdc4', 2, 8, 2, 18); px(ctx, '#8f877d', 8, 8, 2, 18);
    poly(ctx, '#bab3aa', [[2, 8], [4, 3], [6, 6], [8, 2], [10, 8]]); px(ctx, '#8f877d', 0, 24, 12, 2);
  } },
  fireBarrel: { w: 12, h: 18, outline: '#141214', draw: (ctx) => {
    px(ctx, '#4b5563', 1, 6, 10, 12); px(ctx, '#6b7280', 2, 6, 2, 12); px(ctx, '#374151', 1, 9, 10, 1); px(ctx, '#374151', 1, 14, 10, 1);
    poly(ctx, '#f97316', [[6, 0], [10, 7], [2, 7]]); poly(ctx, '#fde047', [[6, 3], [8, 7], [4, 7]]);
  } },
  rubble: { w: 16, h: 8, outline: '#141214', draw: (ctx) => {
    ellipse(ctx, '#8f877d', 4, 5, 3.5, 2.5); ellipse(ctx, '#a39a90', 10, 5.5, 4, 2.4); px(ctx, '#7d756c', 6, 2, 3, 2); px(ctx, '#6b4423', 12, 1, 1, 4);
  } },
  // ------- templo -------
  column: { w: 14, h: 40, outline: '#2a2010', draw: (ctx) => {
    px(ctx, '#d9c59a', 1, 0, 12, 3); px(ctx, '#d9c59a', 1, 37, 12, 3);
    px(ctx, '#efe0bd', 3, 3, 8, 34); for (let x = 4; x < 11; x += 2) px(ctx, '#d4bf92', x, 3, 1, 34);
    px(ctx, '#facc15', 2, 2, 10, 1);
  } },
  statue: { w: 16, h: 30, outline: '#2a2010', draw: (ctx) => {
    px(ctx, '#bfae8a', 2, 24, 12, 6); px(ctx, '#d6c7a1', 2, 24, 12, 1);
    ellipse(ctx, '#d6c7a1', 8, 4, 3, 3); px(ctx, '#d6c7a1', 5, 7, 6, 10); px(ctx, '#c2b18c', 9, 7, 2, 10);
    px(ctx, '#d6c7a1', 3, 8, 2, 7); px(ctx, '#d6c7a1', 11, 4, 2, 8); px(ctx, '#d6c7a1', 6, 17, 2, 7); px(ctx, '#d6c7a1', 9, 17, 2, 7);
    px(ctx, '#facc15', 12, 2, 1, 4);
  } },
  brazier: { w: 12, h: 22, outline: '#1a1208', draw: (ctx) => {
    px(ctx, '#a16207', 5, 10, 2, 12); px(ctx, '#78350f', 3, 20, 6, 2); px(ctx, '#ca8a04', 1, 8, 10, 3);
    poly(ctx, '#f97316', [[6, 0], [10, 8], [2, 8]]); poly(ctx, '#fde047', [[6, 3], [8, 8], [4, 8]]);
  } },
  vase: { w: 10, h: 12, outline: '#2a1208', draw: (ctx) => {
    ellipse(ctx, '#c2410c', 5, 7, 4, 4.5); px(ctx, '#c2410c', 3, 0, 4, 3); px(ctx, '#facc15', 1, 6, 8, 1); px(ctx, '#ea580c', 3, 4, 1, 5);
  } },
  // ------- céu -------
  goldPillar: { w: 14, h: 40, outline: '#4a3410', draw: (ctx) => {
    px(ctx, '#fde68a', 1, 0, 12, 3); px(ctx, '#fff7d1', 3, 3, 8, 37); px(ctx, '#fde68a', 9, 3, 2, 37); px(ctx, '#facc15', 1, 37, 12, 3);
    poly(ctx, '#7dd3fc', [[7, -4], [9, 0], [7, 2], [5, 0]]);
  } },
  cloudPuff: { w: 30, h: 18, outline: '#c7d3ee', draw: (ctx) => {
    ellipse(ctx, '#ffffff', 9, 11, 8, 6); ellipse(ctx, '#ffffff', 18, 9, 9, 8); ellipse(ctx, '#ffffff', 24, 12, 6, 5); ellipse(ctx, '#eef4ff', 15, 14, 12, 3);
  } },
  cloudPuffSmall: { w: 14, h: 8, outline: '#c7d3ee', draw: (ctx) => {
    ellipse(ctx, '#ffffff', 5, 5, 4.5, 3); ellipse(ctx, '#ffffff', 9, 4, 4, 3.5);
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

// ======================================================================
//  Texturas das habilidades (pixel art procedural, em cache).
//  As "tint" são claras/brancas e recebem a cor da skill no material;
//  as demais já vêm coloridas.
// ======================================================================
export type SkillTexKind =
  | 'arc' | 'spark' | 'beam' | 'rock' | 'hammer' | 'rune' | 'bigsword' | 'flame' | 'fireball' | 'shard'
  | 'meteor' | 'bolt' | 'comet' | 'star' | 'portal' | 'arrowDown' | 'lance' | 'sigil' | 'blade' | 'wind' | 'mote';

export function skillTexture(kind: SkillTexKind): THREE.Texture {
  return memo(`skill|${kind}`, () => {
    switch (kind) {
      case 'arc': { // crescente de corte (tint)
        const { c, ctx } = makeCanvas(26, 26);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#d4d4d8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(9, 13, 11, -1.25, 1.25); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(10, 13, 11, -1.1, 1.1); ctx.stroke();
        pixelize(c, null);
        return toTexture(c);
      }
      case 'spark': { // estrela de impacto (tint)
        const { c, ctx } = makeCanvas(9, 9);
        px(ctx, '#ffffff', 4, 0, 1, 9); px(ctx, '#ffffff', 0, 4, 9, 1);
        px(ctx, '#e4e4e7', 2, 2); px(ctx, '#e4e4e7', 6, 2); px(ctx, '#e4e4e7', 2, 6); px(ctx, '#e4e4e7', 6, 6);
        px(ctx, '#ffffff', 3, 3, 3, 3);
        return toTexture(c);
      }
      case 'beam': { // coluna de luz (tint)
        const { c, ctx } = makeCanvas(14, 48);
        px(ctx, '#a1a1aa', 1, 0, 12, 48); px(ctx, '#d4d4d8', 3, 0, 8, 48); px(ctx, '#ffffff', 5, 0, 4, 48);
        for (let y = 2; y < 48; y += 6) px(ctx, '#ffffff', 2, y, 10, 1);
        return toTexture(c);
      }
      case 'rock': {
        const { c, ctx } = makeCanvas(9, 8);
        poly(ctx, '#78716c', [[1, 3], [3, 0], [7, 1], [8, 5], [5, 7], [1, 6]]);
        px(ctx, '#a8a29e', 3, 1, 3, 2); px(ctx, '#57534e', 4, 5, 3, 1);
        pixelize(c);
        return toTexture(c);
      }
      case 'hammer': { // martelo dourado de cabeça para baixo
        const { c, ctx } = makeCanvas(16, 24);
        px(ctx, '#92400e', 7, 0, 2, 14); px(ctx, '#b45309', 7, 0, 1, 14);
        px(ctx, '#fbbf24', 1, 13, 14, 9); px(ctx, '#fde68a', 1, 13, 14, 2); px(ctx, '#b45309', 1, 20, 14, 2);
        px(ctx, '#fef3c7', 3, 16, 2, 2); px(ctx, '#ef4444', 7, 16, 2, 3);
        pixelize(c);
        return toTexture(c);
      }
      case 'rune': { // selo circular no chão (tint)
        const { c, ctx } = makeCanvas(36, 36);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(18, 18, 16, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(18, 18, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + i * (Math.PI * 2 / 3); const x = 18 + Math.cos(a) * 11, y = 18 + Math.sin(a) * 11; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke();
        ctx.beginPath(); for (let i = 0; i <= 3; i++) { const a = Math.PI / 2 + i * (Math.PI * 2 / 3); const x = 18 + Math.cos(a) * 11, y = 18 + Math.sin(a) * 11; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke();
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; px(ctx, '#ffffff', Math.round(18 + Math.cos(a) * 13.5) - 1, Math.round(18 + Math.sin(a) * 13.5) - 1, 2, 2); }
        pixelize(c, null);
        return toTexture(c);
      }
      case 'bigsword': { // espada gigante apontando para baixo
        const { c, ctx } = makeCanvas(14, 44);
        px(ctx, '#b45309', 6, 0, 2, 7); px(ctx, '#fbbf24', 5, 0, 4, 2);
        px(ctx, '#fbbf24', 1, 7, 12, 3); px(ctx, '#fde68a', 1, 7, 12, 1); px(ctx, '#ef4444', 6, 8, 2, 1);
        poly(ctx, '#e5e7eb', [[3, 10], [11, 10], [11, 34], [7, 43], [3, 34]]);
        px(ctx, '#ffffff', 5, 10, 2, 28); px(ctx, '#9ca3af', 9, 10, 2, 26);
        pixelize(c);
        return toTexture(c);
      }
      case 'flame': {
        const { c, ctx } = makeCanvas(11, 15);
        poly(ctx, '#ea580c', [[5, 0], [9, 6], [10, 11], [5, 14], [0, 11], [1, 6]]);
        poly(ctx, '#f59e0b', [[5, 4], [8, 9], [5, 13], [2, 9]]);
        px(ctx, '#fef3c7', 4, 9, 3, 3);
        pixelize(c, null);
        return toTexture(c);
      }
      case 'fireball': {
        const { c, ctx } = makeCanvas(13, 13);
        ellipse(ctx, '#dc2626', 6.5, 6.5, 6, 6); ellipse(ctx, '#f97316', 7, 6, 4.5, 4.5); ellipse(ctx, '#fde047', 7.5, 5.5, 2.6, 2.6);
        px(ctx, '#ffffff', 7, 4, 2, 2);
        pixelize(c, '#450a0a');
        return toTexture(c);
      }
      case 'shard': { // cristal de gelo
        const { c, ctx } = makeCanvas(7, 16);
        poly(ctx, '#67e8f9', [[3, 0], [6, 6], [4, 15], [2, 15], [0, 6]]);
        px(ctx, '#e0f2fe', 2, 3, 2, 9); px(ctx, '#ffffff', 3, 2, 1, 5);
        pixelize(c, '#0c4a6e');
        return toTexture(c);
      }
      case 'meteor': {
        const { c, ctx } = makeCanvas(18, 18);
        ellipse(ctx, '#f97316', 7, 11, 7, 6); ellipse(ctx, '#fde047', 6, 12, 4, 3.5);
        ellipse(ctx, '#57534e', 8, 10, 5, 5); px(ctx, '#78716c', 6, 7, 4, 3);
        px(ctx, '#f97316', 7, 11, 3, 1); px(ctx, '#f97316', 10, 9, 1, 3);
        ellipse(ctx, '#ea580c', 14, 4, 3, 2.5); ellipse(ctx, '#f59e0b', 16, 2, 2, 1.5);
        pixelize(c, '#1c0a03');
        return toTexture(c);
      }
      case 'bolt': { // raio em zigue-zague (tint)
        const { c, ctx } = makeCanvas(12, 36);
        const pts: [number, number][] = [[6, 0], [3, 9], [8, 14], [3, 23], [9, 28], [5, 36]];
        ctx.lineJoin = 'miter';
        ctx.strokeStyle = '#d4d4d8'; ctx.lineWidth = 4; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        pixelize(c, null);
        return toTexture(c);
      }
      case 'comet': { // cabeça azul à direita, cauda para trás
        const { c, ctx } = makeCanvas(26, 11);
        for (let i = 0; i < 16; i++) px(ctx, i < 6 ? '#1e3a8a' : i < 11 ? '#2563eb' : '#38bdf8', i, 5 - Math.floor(i / 6), 1, 1 + Math.floor(i / 4));
        ellipse(ctx, '#38bdf8', 20, 5.5, 5, 5); ellipse(ctx, '#bae6fd', 21, 5, 3, 3); px(ctx, '#ffffff', 21, 4, 2, 2);
        pixelize(c, '#0c1e45');
        return toTexture(c);
      }
      case 'star': {
        const { c, ctx } = makeCanvas(11, 11);
        const pts: [number, number][] = [];
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 2.2 : 5.3; pts.push([5.5 + Math.cos(a) * r, 5.8 + Math.sin(a) * r]); }
        poly(ctx, '#fde68a', pts); px(ctx, '#ffffff', 4, 4, 3, 3);
        pixelize(c, '#4c1d95');
        return toTexture(c);
      }
      case 'portal': { // fenda/redemoinho no chão
        const { c, ctx } = makeCanvas(36, 36);
        ellipse(ctx, '#2e1065', 18, 18, 17, 17); ellipse(ctx, '#581c87', 18, 18, 13, 13); ellipse(ctx, '#0b0414', 18, 18, 8, 8);
        ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let i = 0; i < 18; i++) { const a = k * 2.1 + i * 0.35, r = 3 + i * 0.8; const x = 18 + Math.cos(a) * r, y = 18 + Math.sin(a) * r; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
        pixelize(c, '#e9d5ff');
        return toTexture(c);
      }
      case 'arrowDown': { // flecha caindo (tint)
        const { c, ctx } = makeCanvas(7, 17);
        ctx.translate(1, 1);
        px(ctx, '#ffffff', 1, 0, 1, 2); px(ctx, '#ffffff', 3, 0, 1, 2);
        px(ctx, '#d4d4d8', 2, 1, 1, 10); px(ctx, '#ffffff', 1, 11, 3, 2); px(ctx, '#ffffff', 2, 13, 1, 2); px(ctx, '#ffffff', 0, 11, 1, 1); px(ctx, '#ffffff', 4, 11, 1, 1);
        pixelize(c, '#1a1020'); // contorno escuro: destaca em qualquer cenário
        return toTexture(c);
      }
      case 'lance': { // lança de energia (tint)
        const { c, ctx } = makeCanvas(26, 7);
        px(ctx, '#a1a1aa', 0, 2, 18, 3); px(ctx, '#ffffff', 2, 3, 18, 1);
        poly(ctx, '#ffffff', [[18, 0], [26, 3.5], [18, 7]]);
        px(ctx, '#e4e4e7', 0, 1, 3, 1); px(ctx, '#e4e4e7', 0, 5, 3, 1);
        return toTexture(c);
      }
      case 'sigil': { // marca carmesim
        const { c, ctx } = makeCanvas(22, 22);
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(11, 11, 9, 0, Math.PI * 2); ctx.stroke();
        poly(ctx, '#7f1d1d', [[11, 3], [18, 15], [4, 15]]);
        ellipse(ctx, '#fca5a5', 11, 11, 3, 2); px(ctx, '#450a0a', 10, 10, 2, 2);
        px(ctx, '#f87171', 10, 0, 2, 3); px(ctx, '#f87171', 10, 19, 2, 3); px(ctx, '#f87171', 0, 10, 3, 2); px(ctx, '#f87171', 19, 10, 3, 2);
        pixelize(c, '#1c0505');
        return toTexture(c);
      }
      case 'blade': { // lâmina sombria caindo
        const { c, ctx } = makeCanvas(6, 16);
        px(ctx, '#3b0764', 1, 0, 4, 2); px(ctx, '#7c3aed', 0, 2, 6, 1);
        poly(ctx, '#a78bfa', [[1, 3], [5, 3], [5, 12], [3, 16], [1, 12]]); px(ctx, '#ede9fe', 2, 3, 1, 10);
        pixelize(c, '#1e0533');
        return toTexture(c);
      }
      case 'wind': { // risco de vento (tint)
        const { c, ctx } = makeCanvas(4, 18);
        px(ctx, '#ffffff', 1, 0, 2, 8); px(ctx, '#d4d4d8', 1, 8, 2, 5); px(ctx, '#a1a1aa', 1, 13, 2, 5);
        return toTexture(c);
      }
      case 'mote': { // partícula de luz (tint)
        const { c, ctx } = makeCanvas(5, 5);
        px(ctx, '#d4d4d8', 1, 0, 3, 5); px(ctx, '#d4d4d8', 0, 1, 5, 3); px(ctx, '#ffffff', 1, 1, 3, 3);
        return toTexture(c);
      }
    }
  });
}
