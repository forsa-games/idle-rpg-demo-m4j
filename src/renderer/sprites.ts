// Sprites em estilo animação 2D cel-shaded (gerados em vetores Canvas2D cacheados).
// Agrega charArt, monsterArt, propArt e texturas suaves de FX/skills.
import type * as THREE from 'three';
import { COSMETIC_BY_ID } from '../data/cosmetics';
import { petSpriteDef, type PetDef } from '../data/pets';
import type { ClassId, MonsterDef } from '../types';
import { AURA_FRAMES, buildCharacterFrames, buildVillagerFrames, CH, CHAR_ANCHOR_X, CHAR_HEAD_TOP_PX, CW, drawAuraCanvas, drawWings } from './charArt';
import { buildMonsterFrames } from './monsterArt';
import { capsule, celEllipse, celPoly, ellipse, INK, logicalH, logicalW, makeCanvas, setInk, starPath, toTexture } from './pixel';
import { buildPropCanvas, type PropKind } from './propArt';
import { CLASSES } from '../data/classes';
import { DEFAULT_SKIN, SKIN_BY_ID } from '../data/skins';
import { PET_STYLE_BY_ID } from '../data/shop';
import { contentBox, pixelArtOn, recolorHero, pxCanvas, pxFrames, pxImage, pxTexture, PX_BOSSES, PX_MONSTER_SHAPES, PX_PROPS } from './pixelSprites';

export { AURA_FRAMES, type PropKind };

const cache = new Map<string, unknown>();
function memo<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

export interface SpriteSet {
  frames: THREE.Texture[];
  w: number; h: number;    // tamanho em unidades de mundo
  centerX: number;         // âncora horizontal (0..1); vertical = pés (0)
}

/** Escala do herói no mundo (≈ 1,35× a antiga, como em objective.png / objective2.png). */
const CHAR_WORLD_SCALE = (1.15 / 13) * (40 / CW) * 1.35;
export const CHAR_HEAD_Y = CHAR_HEAD_TOP_PX * CHAR_WORLD_SCALE;

/** Herói em pixel art: 8 quadros na ordem das POSES (parado 0–1, corrida 2–5, golpe 6, recuperação 7). */
function pixelHeroFrames(classId: ClassId) {
  const base = CLASSES[classId].base;
  const idle = pxFrames('heroes', base, 'idle', 2), walk = pxFrames('heroes', base, 'walk', 4), atk = pxFrames('heroes', base, 'attack', 2);
  return idle.length && walk.length && atk.length ? [...idle, ...walk, ...atk] : null;
}
/** Mundo por pixel do herói: a altura do desenho casa com a do herói desenhado por código. */
const heroPixel = (im: HTMLImageElement) => (CHAR_HEAD_TOP_PX * CHAR_WORLD_SCALE * 0.95) / (contentBox(im).bottom - contentBox(im).top);

/** Folga de cada lado do quadro para as pontas das asas. */
const WING_PAD = 8;
const WING_FLAP = [0, 0.12, 0.3, 0.05, -0.2, 0.05, 0.45, 0.2];
/** Quadro `f` do herói em pixel art com a roupa (paleta) e as asas escolhidas. A roupa padrão é o desenho original. */
function pixelHeroCanvas(classId: ClassId, frames: HTMLImageElement[], f: number, skinId?: string, wingsId?: string | null) {
  const base = CLASSES[classId].base;
  const body = pxCanvas(frames[f]);
  const skin = skinId && skinId !== DEFAULT_SKIN[base] ? SKIN_BY_ID[skinId] : undefined;
  if (skin) recolorHero(body, base, skin.palette);
  const wings = wingsId ? COSMETIC_BY_ID[wingsId] : undefined;
  if (!wings) return body;
  const c = document.createElement('canvas');
  c.width = body.width + WING_PAD * 2; c.height = body.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const k = 0.62;
  ctx.scale(k, k);
  drawWings(ctx, wings, WING_FLAP[f] ?? 0, (WING_PAD + 27) / k, 37 / k);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // borda dura: mesma cara de pixel do herói
  const img = ctx.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 110 ? 255 : 0;
  ctx.putImageData(img, 0, 0);
  ctx.drawImage(body, WING_PAD, 0);
  return c;
}

export function characterSprite(classId: ClassId, skinId?: string, wingsId?: string | null): SpriteSet {
  const px = pixelArtOn() ? pixelHeroFrames(classId) : null;
  if (px) {
    return memo(`pxchar|${CLASSES[classId].base}|${skinId}|${wingsId}`, () => {
      const p = heroPixel(px[0]);
      const cs = px.map((_, f) => pixelHeroCanvas(classId, px, f, skinId, wingsId));
      return { frames: cs.map(pxTexture), w: cs[0].width * p, h: cs[0].height * p, centerX: 0.5 };
    });
  }
  return memo(`char|${classId}|${skinId}|${wingsId}`, () => {
    const frames = buildCharacterFrames(classId, skinId, wingsId).map((c) => toTexture(c));
    return { frames, w: CW * CHAR_WORLD_SCALE, h: CH * CHAR_WORLD_SCALE, centerX: CHAR_ANCHOR_X / CW };
  });
}

/** Prévia em alta definição para a UI (Personagem + Asas + Aura opcional). */
export function characterPreviewURL(classId: ClassId, skinId?: string, wingsId?: string | null, auraId?: string | null): string {
  const px = pixelArtOn() ? pixelHeroFrames(classId) : null;
  if (px) return memo(`pxprev|${CLASSES[classId].base}|${skinId}|${wingsId}|${auraId}`, () => {
    const hero = pixelHeroCanvas(classId, px, 0, skinId, wingsId);
    const def = auraId ? COSMETIC_BY_ID[auraId] : undefined;
    if (!def) return scaledURL(hero, 3);
    const c = document.createElement('canvas');
    c.width = hero.width * 3; c.height = hero.height * 3;
    const ctx = c.getContext('2d')!;
    const aura = drawAuraCanvas(def, 2), h = c.height * 1.02, w = h * (aura.width / aura.height);
    ctx.drawImage(aura, (c.width - w) / 2 - 8, c.height - h, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hero, 0, 0, c.width, c.height);
    return c.toDataURL();
  });
  return memo(`prev|${classId}|${skinId}|${wingsId}|${auraId}`, () => {
    const char = buildCharacterFrames(classId, skinId, wingsId)[0];
    if (!auraId) return char.toDataURL();
    const { c, ctx } = makeCanvas(CW, CH);
    const def = COSMETIC_BY_ID[auraId];
    if (def) {
      const aura = drawAuraCanvas(def, 2);
      ctx.drawImage(aura, Math.round(CHAR_ANCHOR_X - logicalW(aura) / 2), CH - logicalH(aura), logicalW(aura), logicalH(aura));
    }
    ctx.drawImage(char, 0, 0, CW, CH);
    return c.toDataURL();
  });
}

/** Prévia do Pet para a aba Pets (substitui emojis). */
export function petPreviewURL(pet: PetDef, styleId?: string | null): string {
  const style = styleId ? PET_STYLE_BY_ID[styleId] : null;
  // Prismático: a prévia sai colorida e a tela gira as cores (classe .pet-prism)
  const def = petSpriteDef(pet, style?.effect === 'prism' ? { id: 'prism_prev', color: '#ff6b8f' } : style);
  const px = pixelArtOn() ? pixelMonster(def) : null;
  if (px) return memo(`pxpetprev|${def.id}`, () => scaledURL(pxCanvas(px.frames[0], { tint: px.tint }), 3));
  return memo(`petprev|${def.id}`, () => mirror(buildMonsterFrames(def).frames[0]).toDataURL());
}

export function villagerSprite(i: number): SpriteSet {
  return memo(`villager|${i}`, () => {
    const frames = buildVillagerFrames(i).map((c) => toTexture(c));
    return { frames, w: CW * CHAR_WORLD_SCALE * 0.92, h: CH * CHAR_WORLD_SCALE * 0.92, centerX: CHAR_ANCHOR_X / CW };
  });
}

export function auraSprite(auraId: string): SpriteSet {
  return memo(`aura|${auraId}`, () => {
    const def = COSMETIC_BY_ID[auraId];
    const canvases = Array.from({ length: AURA_FRAMES }, (_, f) => drawAuraCanvas(def, f));
    const w = logicalW(canvases[0]) * CHAR_WORLD_SCALE * 1.1;
    const h = logicalH(canvases[0]) * CHAR_WORLD_SCALE * 1.1;
    return { frames: canvases.map((c) => toTexture(c)), w, h, centerX: 0.5 };
  });
}

/** Espelha um canvas na horizontal (o Three.js ignora escala negativa em Sprites). */
function mirror(src: HTMLCanvasElement) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width, 0); ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

/** Imagem ampliada N× sem borrar (prévias da interface). */
function scaledURL(src: HTMLImageElement | HTMLCanvasElement, k: number) {
  const w = src instanceof HTMLImageElement ? src.naturalWidth : src.width, h = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const c = document.createElement('canvas');
  c.width = w * k; c.height = h * k;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, w * k, h * k);
  return c.toDataURL();
}

/** PNG do monstro: chefe com arte própria (sem tinta) ou corpo genérico em cinza (tingido pela cor dele). */
function pixelMonster(def: MonsterDef) {
  const boss = PX_BOSSES[def.id];
  const name = boss ?? (PX_MONSTER_SHAPES.has(def.shape) ? def.shape : null);
  if (!name) return null;
  const folder = boss ? 'bosses' : 'monsters';
  const idle = pxFrames(folder, name, 'idle', 2);
  if (!idle.length) return null;
  const atk = pxFrames(folder, name, 'attack', 2);
  return { frames: [...idle, ...(atk.length ? atk : idle)], tint: boss ? undefined : def.color, boss: !!boss };
}

/**
 * Monstros são desenhados olhando para a esquerda; `faceRight` espelha (pets andam para a direita).
 * Em pixel art os quadros são 4: parado 0–1 e ataque 2–3.
 */
export function monsterSprite(def: MonsterDef, faceRight = false): SpriteSet {
  const px = pixelArtOn() ? pixelMonster(def) : null;
  if (px) {
    return memo(`pxmon|${def.id}|${def.color}|${def.spriteScale}|${faceRight}`, () => {
      const built = buildMonsterFrames(def); // só para casar o tamanho com o desenho antigo
      const box = contentBox(px.frames[0]);
      const p = (built.h * (px.boss ? 0.9 : 0.8)) / (box.bottom - box.top);
      const im = px.frames[0];
      return { frames: px.frames.map((f) => pxTexture(pxCanvas(f, { flip: !faceRight, tint: px.tint }))), w: im.naturalWidth * p, h: im.naturalHeight * p, centerX: 0.5 };
    });
  }
  return memo(`mon|${def.id}|${faceRight}`, () => {
    const built = buildMonsterFrames(def);
    return { frames: built.frames.map((c) => toTexture(faceRight ? mirror(c) : c)), w: built.w, h: built.h, centerX: 0.5 };
  });
}

// ======================================================================
//  Caminhada de pets e monstros gerada a partir do desenho parado
//  (os sprites de monstro só têm quadros "parado" e "ataque"): acha as patas na
//  parte de baixo do desenho, separa cada uma e faz passos alternados, com o
//  corpo descendo um pouco a cada passo. Nada de arte nova.
// ======================================================================
const WALK_N = 6;
/** Bichos sem pernas para animar: gosma rasteja, fantasma flutua, lich desliza de manto. */
const NO_LEGS = new Set(['slime', 'ghost', 'lich']);

/** Quadros de caminhada de um desenho que olha para `dir` (1 = direita). null = sem patas (gosma, fantasma). */
function walkCanvases(src: HTMLCanvasElement, dir: 1 | -1, crisp: boolean): HTMLCanvasElement[] | null {
  const W = src.width, H = src.height;
  const d = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
  const solid = (x: number, y: number) => d[(y * W + x) * 4 + 3] > 110;
  let top = -1, bottom = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) { if (top < 0) top = y; bottom = y; break; }
  if (top < 0) return null;
  const ch = bottom - top + 1;
  const minRun = Math.max(2, Math.round(ch * 0.03));
  const runsAt = (y: number) => {
    const out: [number, number][] = [];
    let x0 = -1;
    for (let x = 0; x <= W; x++) {
      const on = x < W && solid(x, y);
      if (on && x0 < 0) x0 = x;
      if (!on && x0 >= 0) { if (x - x0 >= minRun) out.push([x0, x]); x0 = -1; }
    }
    return out;
  };
  // pés: um pouco acima da última linha (patas do fundo podem ser mais curtas)
  const footY = bottom - Math.max(1, Math.round(ch * 0.05));
  const feet = runsAt(footY);
  if (feet.length < 2 || feet.length > 6) return null;
  // quadril: sobe enquanto as patas ainda estão separadas
  let legTop = footY;
  const minTop = bottom - Math.round(ch * 0.45);
  while (legTop - 1 > minTop && runsAt(legTop - 1).length >= 2) legTop--;
  const legH = bottom + 1 - legTop;
  if (legH < ch * 0.1) return null;

  // colunas de cada pata (divisa no meio entre pés vizinhos)
  const cx = feet.map(([a, b]) => (a + b) / 2);
  const cuts = [0, ...cx.slice(1).map((c, i) => Math.round((c + cx[i]) / 2)), W];
  const n = feet.length;
  // trote: patas em diagonal juntas (4 patas: 1ª e 4ª, 2ª e 3ª); 2 pernas: alternadas
  const phase = (j: number) => (n === 4 ? [0, 1, 1, 0][j] : j % 2) * Math.PI;
  const A = legH * 0.38, LIFT = legH * 0.32, BOB = Math.max(crisp ? 1 : 2, ch * 0.045);
  const r = (v: number) => (crisp ? Math.round(v) : v);

  const frames: HTMLCanvasElement[] = [];
  for (let k = 0; k < WALK_N; k++) {
    const th = (k / WALK_N) * Math.PI * 2;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = !crisp;
    // patas: inclinam a partir do quadril; a que está indo para a frente sobe (dobra)
    for (let j = 0; j < n; j++) {
      const a = th + phase(j);
      const off = dir * A * Math.sin(a), lift = LIFT * Math.max(0, Math.cos(a));
      const x0 = cuts[j], w = cuts[j + 1] - x0;
      for (let y = legTop; y <= bottom; y++) {
        const t = (y - legTop + 1) / legH;
        ctx.drawImage(src, x0, y, w, 1, x0 + r(off * t), y - r(lift * t), w, 1);
      }
    }
    // corpo por cima (cobre o encaixe das patas); desce um pouco quando as patas abrem
    const bob = r(BOB * (0.5 - 0.5 * Math.cos(2 * th)));
    ctx.drawImage(src, 0, 0, W, legTop, 0, bob, W, legTop);
    frames.push(c);
  }
  return frames;
}

/** Sprite de bicho (pet ou monstro): igual ao do monstro, mais quadros de caminhada (`walk` vazio se não tiver patas). */
export function walkingSprite(def: MonsterDef, faceRight: boolean): SpriteSet & { walk: THREE.Texture[] } {
  const base = monsterSprite(def, faceRight);
  if (NO_LEGS.has(def.shape)) return memo(`nolegs|${def.id}|${pixelArtOn()}|${faceRight}`, () => ({ ...base, walk: [] }));
  const dir = faceRight ? 1 : -1;
  const px = pixelArtOn() ? pixelMonster(def) : null;
  if (px) {
    return memo(`pxpet|${def.id}|${def.color}|${faceRight}`, () => {
      const w = walkCanvases(pxCanvas(px.frames[0], { flip: !faceRight, tint: px.tint }), dir, true);
      return { ...base, walk: w ? w.map(pxTexture) : [] };
    });
  }
  return memo(`pet|${def.id}|${faceRight}`, () => {
    const c0 = buildMonsterFrames(def).frames[0];
    const w = walkCanvases(faceRight ? mirror(c0) : c0, dir, false);
    return { ...base, walk: w ? w.map((c) => toTexture(c)) : [] };
  });
}

export function propSprite(kind: PropKind, scale = 1): SpriteSet {
  const im = pixelArtOn() && PX_PROPS.has(kind) ? pxImage(`props/${kind}`) : null;
  if (im) {
    return memo(`pxprop|${kind}|${scale}`, () => {
      const built = buildPropCanvas(kind);
      const box = contentBox(im);
      const p = (built.h * 0.92 * scale) / (box.bottom - box.top);
      return { frames: [pxTexture(pxCanvas(im))], w: im.naturalWidth * p, h: im.naturalHeight * p, centerX: 0.5 };
    });
  }
  return memo(`prop|${kind}|${scale}`, () => {
    const built = buildPropCanvas(kind);
    return { frames: [toTexture(built.c)], w: built.w * scale, h: built.h * scale, centerX: 0.5 };
  });
}

// ======================================================================
//  FX básicos (ataques e projéteis em traço suave 2D)
// ======================================================================
export type FxSpriteKind = 'slash' | 'arrow' | 'orb' | 'puff';

export function fxTexture(kind: FxSpriteKind): THREE.Texture {
  return memo(`fx|${kind}`, () => {
    if (kind === 'slash') {
      const { c, ctx } = makeCanvas(96, 96);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(28, 48, 40, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(32, 48, 38, -1.1, 1.1); ctx.stroke();
      return toTexture(c);
    }
    if (kind === 'arrow') {
      const { c, ctx } = makeCanvas(84, 32);
      capsule(ctx, 14, 16, 68, 16, 5, '#f8fafc', INK, 2);
      celPoly(ctx, [[64, 8], [82, 16], [64, 24]], '#ffffff', { ink: INK, lw: 2 });
      celPoly(ctx, [[4, 9], [18, 16], [4, 23], [10, 16]], '#fef08a', { ink: INK, lw: 1.8 });
      return toTexture(c);
    }
    if (kind === 'orb') {
      const { c, ctx } = makeCanvas(64, 64);
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#e2e8f0cc'); g.addColorStop(1, '#ffffff00');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      ellipse(ctx, '#ffffff', 32, 32, 14, 14);
      return toTexture(c);
    }
    const { c, ctx } = makeCanvas(96, 96);
    ellipse(ctx, 'rgba(255,255,255,0.85)', 48, 52, 26, 20);
    ellipse(ctx, 'rgba(255,255,255,0.9)', 32, 42, 18, 16);
    ellipse(ctx, 'rgba(255,255,255,0.9)', 62, 40, 18, 16);
    return toTexture(c);
  });
}

// ======================================================================
//  Texturas de habilidades (vetores suaves em 96x96–160x160)
// ======================================================================
export type SkillTexKind =
  | 'arc' | 'spark' | 'beam' | 'rock' | 'hammer' | 'rune' | 'bigsword' | 'flame' | 'fireball' | 'shard'
  | 'meteor' | 'bolt' | 'comet' | 'star' | 'portal' | 'arrowDown' | 'lance' | 'sigil' | 'blade' | 'wind' | 'mote'
  | 'scythe' | 'prism' | 'eclipse';

export function skillTexture(kind: SkillTexKind): THREE.Texture {
  return memo(`skill|${kind}`, () => {
    switch (kind) {
      case 'arc': {
        const { c, ctx } = makeCanvas(128, 128);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 22;
        ctx.beginPath(); ctx.arc(44, 64, 52, -1.25, 1.25); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(48, 64, 50, -1.15, 1.15); ctx.stroke();
        return toTexture(c);
      }
      case 'spark': {
        const { c, ctx } = makeCanvas(64, 64);
        starPath(ctx, 32, 32, 28, 7, 4);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        return toTexture(c);
      }
      case 'beam': {
        const { c, ctx } = makeCanvas(64, 192);
        const g = ctx.createLinearGradient(0, 0, 64, 0);
        g.addColorStop(0, '#ffffff00'); g.addColorStop(0.25, '#ffffffaa'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.75, '#ffffffaa'); g.addColorStop(1, '#ffffff00');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 192);
        return toTexture(c);
      }
      case 'rock': {
        const { c, ctx } = makeCanvas(64, 64);
        celPoly(ctx, [[10, 26], [24, 6], [52, 12], [58, 40], [38, 56], [12, 48]], '#78716c', { ink: INK, lw: 3, hiColor: '#a8a29e' });
        return toTexture(c);
      }
      case 'hammer': {
        const { c, ctx } = makeCanvas(96, 136);
        capsule(ctx, 48, 6, 48, 86, 10, '#92400e', INK, 2.5);
        celPoly(ctx, [[12, 76], [84, 76], [82, 126], [14, 126]], '#fbbf24', { ink: INK, lw: 3, hiColor: '#fef08a' });
        ellipse(ctx, '#ef4444', 48, 100, 9, 12);
        return toTexture(c);
      }
      case 'rune': {
        const { c, ctx } = makeCanvas(160, 160);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(80, 80, 70, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(80, 80, 50, 0, Math.PI * 2); ctx.stroke();
        for (const off of [-Math.PI / 2, Math.PI / 2]) {
          ctx.beginPath();
          for (let i = 0; i <= 3; i++) {
            const a = off + i * (Math.PI * 2 / 3);
            const x = 80 + Math.cos(a) * 48, y = 80 + Math.sin(a) * 48;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
        return toTexture(c);
      }
      case 'bigsword': {
        const { c, ctx } = makeCanvas(80, 220);
        capsule(ctx, 40, 8, 40, 44, 10, '#b45309', INK, 2.5);
        celPoly(ctx, [[10, 42], [70, 42], [64, 54], [16, 54]], '#fbbf24', { ink: INK, lw: 2.6 });
        celPoly(ctx, [[22, 54], [58, 54], [56, 174], [40, 214], [24, 174]], '#e2e8f0', { ink: INK, lw: 3, hiColor: '#ffffff' });
        ellipse(ctx, '#ef4444', 40, 48, 6, 6);
        return toTexture(c);
      }
      case 'flame': {
        const { c, ctx } = makeCanvas(64, 88);
        celPoly(ctx, [[32, 4], [54, 40], [56, 68], [32, 84], [8, 68], [10, 40]], '#ea580c', { ink: INK, lw: 2.4 });
        celPoly(ctx, [[32, 24], [46, 52], [32, 78], [18, 52]], '#fde047', { ink: null });
        return toTexture(c);
      }
      case 'fireball': {
        const { c, ctx } = makeCanvas(80, 80);
        celEllipse(ctx, 40, 40, 32, 32, '#dc2626', { ink: '#450a0a', lw: 3 });
        ellipse(ctx, '#f97316', 42, 38, 24, 24);
        ellipse(ctx, '#fde047', 44, 36, 14, 14);
        ellipse(ctx, '#ffffff', 46, 33, 6, 6);
        return toTexture(c);
      }
      case 'shard': {
        const { c, ctx } = makeCanvas(48, 96);
        celPoly(ctx, [[24, 4], [42, 36], [30, 90], [18, 90], [6, 36]], '#67e8f9', { ink: '#0c4a6e', lw: 2.8, hiColor: '#e0f2fe' });
        return toTexture(c);
      }
      case 'meteor': {
        const { c, ctx } = makeCanvas(96, 96);
        ellipse(ctx, 'rgba(249,115,22,0.55)', 44, 52, 40, 34);
        celEllipse(ctx, 44, 52, 28, 26, '#57534e', { ink: '#1c0a03', lw: 3 });
        ellipse(ctx, '#f97316', 50, 46, 10, 8);
        ellipse(ctx, '#fde047', 52, 44, 5, 4);
        return toTexture(c);
      }
      case 'bolt': {
        const { c, ctx } = makeCanvas(64, 180);
        const pts: [number, number][] = [[34, 4], [14, 48], [46, 72], [16, 120], [48, 142], [28, 176]];
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 18;
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.stroke();
        return toTexture(c);
      }
      case 'comet': {
        const { c, ctx } = makeCanvas(128, 64);
        const g = ctx.createLinearGradient(0, 32, 108, 32);
        g.addColorStop(0, '#1e3a8a00'); g.addColorStop(0.5, '#2563ebcc'); g.addColorStop(1, '#bae6fd');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(4, 32); ctx.lineTo(96, 12); ctx.lineTo(96, 52); ctx.closePath(); ctx.fill();
        celEllipse(ctx, 98, 32, 22, 22, '#38bdf8', { ink: '#0c1e45', lw: 2.8, hi: 0.6 });
        ellipse(ctx, '#ffffff', 102, 28, 8, 8);
        return toTexture(c);
      }
      case 'star': {
        const { c, ctx } = makeCanvas(64, 64);
        starPath(ctx, 32, 32, 28, 11, 5);
        ctx.fillStyle = '#fde68a'; ctx.fill();
        setInk(ctx, 2.8, '#4c1d95'); ctx.stroke();
        ellipse(ctx, '#ffffff', 32, 32, 7, 7);
        return toTexture(c);
      }
      case 'portal': {
        const { c, ctx } = makeCanvas(160, 160);
        ellipse(ctx, '#2e1065', 80, 80, 74, 74);
        ellipse(ctx, '#581c87', 80, 80, 56, 56);
        ellipse(ctx, '#090312', 80, 80, 34, 34);
        ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          for (let i = 0; i < 20; i++) {
            const a = k * 2.1 + i * 0.34, r = 14 + i * 3;
            const x = 80 + Math.cos(a) * r, y = 80 + Math.sin(a) * r;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
        return toTexture(c);
      }
      case 'arrowDown': {
        const { c, ctx } = makeCanvas(40, 96);
        capsule(ctx, 20, 8, 20, 74, 5, '#f8fafc', INK, 2);
        celPoly(ctx, [[10, 70], [20, 92], [30, 70]], '#ffffff', { ink: INK, lw: 2.2 });
        celPoly(ctx, [[10, 4], [20, 18], [30, 4], [20, 10]], '#ffffff', { ink: INK, lw: 2 });
        return toTexture(c);
      }
      case 'lance': {
        const { c, ctx } = makeCanvas(128, 40);
        capsule(ctx, 6, 20, 94, 20, 8, '#e2e8f0', null);
        celPoly(ctx, [[88, 6], [124, 20], [88, 34]], '#ffffff', { ink: null });
        return toTexture(c);
      }
      case 'sigil': {
        const { c, ctx } = makeCanvas(112, 112);
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(56, 56, 46, 0, Math.PI * 2); ctx.stroke();
        celPoly(ctx, [[56, 16], [90, 78], [22, 78]], '#7f1d1d', { ink: '#dc2626', lw: 3.5 });
        ellipse(ctx, '#fca5a5', 56, 56, 12, 9);
        return toTexture(c);
      }
      case 'blade': {
        const { c, ctx } = makeCanvas(40, 96);
        capsule(ctx, 20, 4, 20, 22, 6, '#3b0764', INK, 2);
        celPoly(ctx, [[11, 20], [29, 20], [26, 74], [20, 92], [14, 74]], '#a78bfa', { ink: '#1e0533', lw: 2.4, hiColor: '#ede9fe' });
        return toTexture(c);
      }
      case 'wind': {
        const { c, ctx } = makeCanvas(24, 96);
        const g = ctx.createLinearGradient(0, 0, 0, 96);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffffff00');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(6, 4, 12, 88, 6); ctx.fill();
        return toTexture(c);
      }
      case 'mote': {
        const { c, ctx } = makeCanvas(32, 32);
        const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 14);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffffff00');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
        return toTexture(c);
      }
      case 'scythe': {
        const { c, ctx } = makeCanvas(128, 128);
        ctx.lineCap = 'round';
        celPoly(ctx, [[22, 24], [88, 12], [114, 48], [94, 96], [84, 52], [46, 36]], '#cbd5e1', { ink: '#0f172a', lw: 3, hiColor: '#ffffff' });
        return toTexture(c);
      }
      case 'prism': {
        const { c, ctx } = makeCanvas(112, 112);
        celPoly(ctx, [[56, 8], [96, 56], [56, 104], [16, 56]], '#2dd4bf', { ink: '#0f172a', lw: 3, hiColor: '#ccfbf1' });
        celPoly(ctx, [[56, 24], [78, 56], [56, 88], [34, 56]], '#ffffff', { ink: null });
        return toTexture(c);
      }
      case 'eclipse': {
        const { c, ctx } = makeCanvas(128, 128);
        const g = ctx.createRadialGradient(64, 64, 24, 64, 64, 60);
        g.addColorStop(0, '#fde68a'); g.addColorStop(0.55, '#f59e0b88'); g.addColorStop(1, '#00000000');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        celEllipse(ctx, 64, 64, 34, 34, '#0f172a', { ink: '#fde047', lw: 4, hi: 0 });
        return toTexture(c);
      }
    }
  });
}
