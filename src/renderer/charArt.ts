// Arte vetorial 2D cel-shaded para Heróis (18 classes em 6 tiers), 9 Skins, 4 Asas, 4 Auras e Aldeões.
import { CLASSES } from '../data/classes';
import { COSMETIC_BY_ID, type CosmeticDef } from '../data/cosmetics';
import { DEFAULT_SKIN, SKIN_BY_ID, VILLAGER_PALETTES, type SkinPalette } from '../data/skins';
import type { BaseClassId, ClassId } from '../types';
import { capsule, celEllipse, celPoly, ellipse, INK, makeCanvas, roundRect, seeded, setInk, shade, starPath } from './pixel';

export const CW = 184;
export const CH = 148;
export const CHAR_ANCHOR_X = 92; // centro dos pés no canvas
export const CHAR_ANCHOR_Y = 138;
export const CHAR_HEAD_TOP_PX = 108; // altura visual (px) até acima da cabeça p/ barra de vida

/** Poses: 0-1 parado · 2-5 ciclo de corrida · 6 antecipação/ataque · 7 finalização do golpe */
export type Pose = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const POSES: {
  dy: number; bodyTilt: number; legA: number; legB: number; armF: number; armB: number;
  weapon: 'rest' | 'strike' | 'recover'; flap: number; cape: number;
}[] = [
  { dy: 0, bodyTilt: 0, legA: -0.05, legB: 0.08, armF: 0.1, armB: -0.1, weapon: 'rest', flap: -0.08, cape: 0 },
  { dy: 2.5, bodyTilt: 0.02, legA: -0.05, legB: 0.08, armF: 0.16, armB: -0.14, weapon: 'rest', flap: 0.18, cape: 0.08 },
  { dy: 0, bodyTilt: 0.08, legA: -0.52, legB: 0.52, armF: 0.45, armB: -0.45, weapon: 'rest', flap: -0.35, cape: 0.28 },
  { dy: -3, bodyTilt: 0.06, legA: -0.14, legB: 0.16, armF: 0.15, armB: -0.15, weapon: 'rest', flap: 0, cape: 0.18 },
  { dy: 0, bodyTilt: 0.08, legA: 0.52, legB: -0.52, armF: -0.45, armB: 0.45, weapon: 'rest', flap: 0.32, cape: 0.32 },
  { dy: -3, bodyTilt: 0.06, legA: 0.14, legB: -0.16, armF: -0.15, armB: 0.15, weapon: 'rest', flap: 0, cape: 0.2 },
  { dy: -1, bodyTilt: -0.12, legA: -0.38, legB: 0.42, armF: -0.95, armB: 0.35, weapon: 'strike', flap: -0.48, cape: 0.38 },
  { dy: 1.5, bodyTilt: 0.16, legA: 0.35, legB: -0.38, armF: 0.65, armB: -0.35, weapon: 'recover', flap: -0.2, cape: 0.45 },
];
export const POSE_COUNT = POSES.length;

function drawWingShape(ctx: CanvasRenderingContext2D, def: CosmeticDef, dark: boolean) {
  const [bone, hi, claw, mem, memD] = def.colors;
  const k = (c: string) => (dark ? shade(c, -0.32) : c);
  ctx.save();
  if (def.id === 'wing_abyss' || def.shape === 'feather') {
    // asas etéreas emplumadas com pontas sombrias
    for (let i = 0; i < 4; i++) {
      const a = -0.35 + i * 0.24, len = 56 - i * 7;
      ctx.save();
      ctx.rotate(a);
      celPoly(ctx, [[0, 0], [-len, -10], [-len * 0.85, 7], [-10, 8]], i % 2 ? k(memD) : k(mem), { ink: INK, lw: 2.2, hiColor: k(bone) });
      ctx.restore();
    }
    celEllipse(ctx, -18, -6, 12, 4, k(hi), { ink: null, rot: -0.2 });
  } else if (def.shape === 'blade') {
    // lâminas soltas em leque, com fio claro
    for (let i = 0; i < 4; i++) {
      const len = 60 - i * 9;
      ctx.save();
      ctx.rotate(0.62 - i * 0.36);
      celPoly(ctx, [[-9, 0], [-len * 0.6, -6], [-len, 0], [-len * 0.6, 5]], i % 2 ? k(memD) : k(mem), { ink: INK, lw: 2, hiColor: k(hi) });
      ctx.restore();
    }
    celEllipse(ctx, -7, 0, 6, 6, k(bone), { ink: INK });
  } else if (def.id === 'wing_inferno') {
    // asas flamejantes estilizadas
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(-0.32 + i * 0.28);
      const len = 54 - i * 8;
      celPoly(ctx, [[0, 0], [-len * 0.55, -14], [-len, -4], [-len * 0.65, 9], [-8, 6]], i === 0 ? k(hi) : k(mem), { ink: INK, lw: 2.2 });
      ctx.restore();
    }
    celPoly(ctx, [[0, 0], [-28, -8], [-18, 4]], k(bone), { ink: INK, lw: 2 });
  } else if (def.id === 'wing_bone') {
    // asas esqueléticas de dragão com membrana rasgada
    celPoly(ctx, [[0, 0], [-48, -22], [-38, -2], [-44, 12], [-22, 6], [-18, 18], [-4, 8]], k(memD), { ink: INK, lw: 2.2 });
    capsule(ctx, 0, 0, -48, -22, 5, k(bone), INK, 2);
    capsule(ctx, -16, -7, -38, -2, 3.5, k(bone), INK, 1.8);
    capsule(ctx, -10, -4, -22, 6, 3.5, k(bone), INK, 1.8);
  } else {
    // asa demoníaca padrão cel-shaded
    celPoly(ctx, [[0, 0], [-46, -24], [-54, -4], [-40, 12], [-28, 6], [-18, 16], [-4, 8]], k(mem), { ink: INK, lw: 2.3, hiColor: k(memD) });
    capsule(ctx, 0, 0, -46, -24, 5.5, k(bone), INK, 2);
    capsule(ctx, -20, -10, -39, 9, 3.5, k(bone), INK, 1.8);
    celPoly(ctx, [[-46, -24], [-52, -31], [-42, -22]], k(claw), { ink: INK, lw: 1.8 });
  }
  ctx.restore();
}

export function drawWings(ctx: CanvasRenderingContext2D, def: CosmeticDef, flap: number, cx: number, cy: number) {
  // asa distante atrás
  ctx.save();
  ctx.translate(cx + 8, cy - 3);
  ctx.scale(-0.88, 0.92);
  ctx.rotate(-0.45 + flap * 0.55);
  drawWingShape(ctx, def, true);
  ctx.restore();

  // asa próxima
  ctx.save();
  ctx.translate(cx - 8, cy);
  ctx.rotate(0.28 - flap * 0.8);
  drawWingShape(ctx, def, false);
  ctx.restore();
}

function drawWeapon(
  ctx: CanvasRenderingContext2D, base: BaseClassId, tier: number, mode: 'rest' | 'strike' | 'recover',
  pal: SkinPalette, skinId: string, handX: number, handY: number,
) {
  ctx.save();
  ctx.translate(handX, handY);
  // rotação por classe: arco na vertical ao atirar e caído para a frente em guarda;
  // espada e cajado inclinados para a frente (nunca na frente do rosto)
  const rot = base === 'archer'
    ? (mode === 'rest' ? 0.75 : -0.25)
    : base === 'mage'
      ? (mode === 'strike' ? -0.2 : mode === 'recover' ? 0.75 : 0.45)
      : (mode === 'strike' ? -0.35 : mode === 'recover' ? 1.35 : 0.55);
  ctx.rotate(rot);

  if (base === 'swordsman') {
    const bladeLen = 36 + tier * 3.5;
    const bladeCol = tier >= 5 ? '#fde047' : tier === 4 ? '#f87171' : tier === 3 ? '#bae6fd' : tier === 2 ? '#fef08a' : '#e2e8f0';
    const hiltCol = tier >= 3 ? '#fbbf24' : '#d97706';
    // rastro de corte animado no golpe
    if (mode === 'recover') {
      ctx.save();
      ctx.strokeStyle = tier >= 4 ? '#fde047' : tier >= 2 ? '#fef08a' : '#ffffff';
      ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.arc(-4, -10, bladeLen * 0.95, -1.5, 0.3); ctx.stroke();
      ctx.restore();
    }
    capsule(ctx, 0, 8, 0, 0, 5, '#78350f', INK, 2);
    roundRect(ctx, -10, -3, 20, 6, 3, hiltCol, INK, 2.2);
    celPoly(ctx, [[-4.5, -3], [4.5, -3], [4, -bladeLen + 8], [0, -bladeLen], [-4, -bladeLen + 8]], bladeCol, { ink: INK, lw: 2.3, hiColor: '#ffffff' });
    if (tier >= 3) {
      ellipse(ctx, tier >= 4 ? '#ef4444' : '#a855f7', 0, 0, 3.2, 3.2);
    }
  } else if (base === 'mage') {
    const orb = pal.orb ?? (tier >= 5 ? '#fde047' : tier >= 3 ? '#c084fc' : '#60a5fa');
    const wood = tier >= 3 ? '#4c1d95' : tier >= 2 ? '#b45309' : '#78350f';
    capsule(ctx, 0, 14, 0, -38, 4.8, wood, INK, 2.2);
    if (tier >= 2) {
      // anel dourado no topo do cajado
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, -43, 10, 0, Math.PI * 2); ctx.stroke();
    }
    if (tier >= 4) {
      ctx.strokeStyle = orb; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -43, 15, 6, 0.4, 0, Math.PI * 2); ctx.stroke();
    }
    celEllipse(ctx, 0, -43, 7 + tier * 0.5, 7 + tier * 0.5, orb, { ink: INK, lw: 2.2, hi: 0.6 });
    if (mode !== 'rest') {
      starPath(ctx, 8, -46, 8, 2.5, 4, 0.3);
      ctx.fillStyle = '#ffffff'; ctx.fill();
    }
  } else {
    // Arqueiro: arco estilizado + flecha puxada no golpe
    const bowCol = tier >= 5 ? '#e2e8f0' : tier === 4 ? '#94a3b8' : tier === 3 ? '#6d28d9' : tier >= 2 ? '#fbbf24' : '#b45309';
    const strCol = skinId === 'ar_moon' || tier >= 5 ? '#bae6fd' : '#e2e8f0';
    ctx.rotate(0.25);
    const pull = mode === 'strike' ? -9 : mode === 'recover' ? -4 : 0;
    setInk(ctx, 2, strCol);
    ctx.beginPath(); ctx.moveTo(2, -23); ctx.lineTo(2 + pull, 0); ctx.lineTo(2, 23); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -23);
    ctx.bezierCurveTo(18, -16, 18, 16, 2, 23);
    setInk(ctx, 7.5, INK); ctx.stroke();
    setInk(ctx, 4.5, bowCol); ctx.stroke();
    if (tier >= 3) {
      // pontas brilhantes do arco
      ellipse(ctx, tier >= 5 ? '#fde047' : '#a855f7', 2, -23, 3.5, 3.5);
      ellipse(ctx, tier >= 5 ? '#fde047' : '#a855f7', 2, 23, 3.5, 3.5);
    }
    if (mode !== 'rest') {
      capsule(ctx, 2 + pull, 0, 26, 0, 2.4, '#e2e8f0', INK, 1.4);
      celPoly(ctx, [[24, -4.5], [32, 0], [24, 4.5]], pal.trim, { ink: INK, lw: 1.6 });
    }
  }
  ctx.restore();
}

function drawOffhand(ctx: CanvasRenderingContext2D, base: BaseClassId, tier: number, pal: SkinPalette, x: number, y: number) {
  if (base === 'swordsman' && tier >= 1) {
    // escudo no braço dianteiro/traseiro
    ctx.save();
    ctx.translate(x, y);
    const metal = tier >= 4 ? '#f59e0b' : tier >= 2 ? '#e2e8f0' : '#94a3b8';
    celPoly(ctx, [[-10, -11], [0, -14], [10, -11], [8, 6], [0, 14], [-8, 6]], metal, { ink: INK, lw: 2.2 });
    celPoly(ctx, [[-4, -5], [0, -8], [4, -5], [3, 4], [0, 7], [-3, 4]], pal.cloth, { ink: INK, lw: 1.4 });
    ctx.restore();
  } else if (base === 'mage' && tier >= 2) {
    // grimório flutuante ao lado
    ctx.save();
    ctx.translate(x - 10, y - 6);
    ctx.rotate(-0.18);
    roundRect(ctx, -7, -9, 14, 18, 2.5, '#581c87', INK, 2);
    roundRect(ctx, -4, -6, 8, 12, 1.5, pal.orb ?? '#60a5fa', null, 0);
    ctx.restore();
  }
}

function drawTierHeadgear(ctx: CanvasRenderingContext2D, base: BaseClassId, tier: number, skinId: string, cx: number, topY: number, pal: SkinPalette) {
  if (skinId === 'mg_apprentice' && tier === 0) {
    // chapéu clássico de mago
    celPoly(ctx, [[cx - 24, topY + 6], [cx + 24, topY + 6], [cx + 6, topY - 22], [cx - 8, topY - 4]], pal.cloth, { ink: INK, lw: 2.4 });
    roundRect(ctx, cx - 22, topY + 3, 44, 6, 3, pal.trim, INK, 2);
    return;
  }
  if (skinId === 'ar_fox' && tier <= 1) {
    // orelhas de raposa
    celPoly(ctx, [[cx - 15, topY + 5], [cx - 18, topY - 11], [cx - 5, topY + 1]], pal.hair, { ink: INK, lw: 2.2 });
    celPoly(ctx, [[cx + 5, topY + 1], [cx + 18, topY - 11], [cx + 15, topY + 5]], pal.hair, { ink: INK, lw: 2.2 });
  }
  if (tier <= 0) return;

  if (tier >= 5) {
    // auréola divina / cósmica atrás da cabeça
    ctx.save();
    ctx.strokeStyle = base === 'mage' ? '#93c5fd' : base === 'archer' ? '#e2e8f0' : '#fef08a';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.ellipse(cx, topY - 10, 22, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // coroa estilizada crescendo por tier
  const metal = tier === 5 ? '#fde047' : tier === 4 ? '#334155' : tier === 3 ? '#e2e8f0' : '#facc15';
  const gem = tier === 5 ? '#38bdf8' : tier === 4 ? '#ef4444' : tier === 3 ? '#a855f7' : tier === 2 ? '#3b82f6' : '#ef4444';
  const cw = tier >= 3 ? 28 : 20, ch = tier >= 2 ? 12 : 9;
  const pts: [number, number][] = tier >= 3
    ? [[cx - cw / 2, topY + 3], [cx - cw / 2 - 2, topY - ch], [cx - cw / 4, topY - 3], [cx, topY - ch - 4], [cx + cw / 4, topY - 3], [cx + cw / 2 + 2, topY - ch], [cx + cw / 2, topY + 3]]
    : [[cx - cw / 2, topY + 3], [cx - cw / 2, topY - ch + 2], [cx - cw / 6, topY - 2], [cx, topY - ch], [cx + cw / 6, topY - 2], [cx + cw / 2, topY - ch + 2], [cx + cw / 2, topY + 3]];
  celPoly(ctx, pts, metal, { ink: INK, lw: 2.2 });
  ellipse(ctx, gem, cx, topY - 2, 3.2, 3.2);
}

/** Olho grande estilo anime/cel (íris com gradiente, pupila e dois brilhos). */
function animeEye(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, iris: string, blink = false, lashes = false) {
  if (blink) {
    setInk(ctx, 2.2, INK);
    ctx.beginPath(); ctx.moveTo(x - rx, y + 1); ctx.quadraticCurveTo(x, y + ry * 0.5, x + rx, y + 1); ctx.stroke();
    return;
  }
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.clip();
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, shade(iris, -0.35)); g.addColorStop(0.6, iris); g.addColorStop(1, shade(iris, 0.35));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x + rx * 0.22, y + ry * 0.08, rx * 0.72, ry * 0.86, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f0a18';
  ctx.beginPath(); ctx.ellipse(x + rx * 0.26, y + ry * 0.1, rx * 0.36, ry * 0.46, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x - rx * 0.05, y - ry * 0.34, rx * 0.3, ry * 0.24, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + rx * 0.5, y + ry * 0.42, rx * 0.14, ry * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // pálpebra superior grossa (contorno de anime)
  setInk(ctx, 2.6, INK);
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  if (lashes) {
    // cílios (personagens femininos)
    setInk(ctx, 2, INK);
    ctx.beginPath();
    ctx.moveTo(x + rx * 0.8, y - ry * 0.6); ctx.lineTo(x + rx * 1.4, y - ry * 0.95);
    ctx.moveTo(x + rx * 0.95, y - ry * 0.3); ctx.lineTo(x + rx * 1.5, y - ry * 0.45);
    ctx.stroke();
  }
}

/**
 * Herói "chibi" cel-shaded (referência: objective.png / objective2.png):
 * cabeça grande, olhos expressivos, roupa em camadas com cinto, luvas e botas com dobra.
 * Canvas lógico CW×CH, pés em (CHAR_ANCHOR_X, CHAR_ANCHOR_Y), olhando para a direita.
 */
function drawHumanoid(pal: SkinPalette, base: BaseClassId | 'villager', pose: Pose, tier: number, skinId: string, wings?: CosmeticDef | null, fem = false) {
  const { c, ctx } = makeCanvas(CW, CH);
  const P = POSES[pose];
  const cx = CHAR_ANCHOR_X;
  const footY = CHAR_ANCHOR_Y;
  const hipY = footY - 19 + P.dy;
  const shY = hipY - 19;
  const headY = shY - 21;
  const HR = 21; // raio da cabeça
  ctx.lineJoin = 'round';

  // 1. Asas atrás
  if (wings) drawWings(ctx, wings, P.flap, cx - 2, shY + 4);

  // 2. Capa (tier 2+ ou skins sombrias/estelares)
  if (tier >= 2 || skinId === 'sw_shadow' || skinId === 'ar_moon' || skinId === 'mg_star') {
    const capeCol = skinId === 'mg_star' ? '#1e3a8a' : tier >= 4 ? '#991b1b' : tier === 3 ? '#4c1d95' : pal.clothDark;
    const sway = P.cape * 14;
    ctx.beginPath();
    ctx.moveTo(cx - 9, shY - 1);
    ctx.quadraticCurveTo(cx - 20 - sway * 0.5, hipY + 2, cx - 26 - sway, hipY + 16);
    ctx.lineTo(cx - 14 - sway * 0.6, hipY + 19);
    ctx.lineTo(cx - 6 - sway * 0.3, hipY + 14);
    ctx.quadraticCurveTo(cx - 2, hipY, cx + 5, shY + 1);
    ctx.closePath();
    ctx.fillStyle = capeCol; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = shade(capeCol, -0.28); ctx.fillRect(cx - 40, hipY - 4, 40, 30);
    ctx.restore();
    setInk(ctx, 2.4); ctx.stroke();
    if (skinId === 'mg_star') for (const [x, y] of [[-16, 4], [-20, 13], [-11, 15]] as const) { starPath(ctx, cx + x - sway * 0.5, hipY + y - 6, 2.6, 1, 4); ctx.fillStyle = '#fde68a'; ctx.fill(); }
  }

  // 3. Aljava nas costas (Arqueiro)
  if (base === 'archer') {
    ctx.save();
    ctx.translate(cx - 12, shY + 3);
    ctx.rotate(-0.42);
    roundRect(ctx, -5, -12, 11, 25, 3.5, '#8a4b1c', INK, 2.2);
    roundRect(ctx, -5, -12, 11, 5, 2, '#5b2f10', INK, 1.6);
    for (const [dx, col] of [[-2, '#f8fafc'], [1.5, pal.trim], [4, '#f8fafc']] as const) {
      capsule(ctx, dx, -12, dx - 1, -21, 1.6, '#d6b48a', null);
      celPoly(ctx, [[dx - 3, -19], [dx - 1, -25], [dx + 1.5, -19]], col, { ink: INK, lw: 1.3 });
    }
    ctx.restore();
  }

  // 3b. Cabelo longo caindo nas costas (personagem feminina)
  if (fem) {
    const sway = P.cape * 6;
    ctx.beginPath();
    ctx.moveTo(cx - 20, headY - 6);
    ctx.bezierCurveTo(cx - 30 - sway, shY + 4, cx - 26 - sway, shY + 20, cx - 16 - sway, shY + 26);
    ctx.lineTo(cx - 10 - sway * 0.6, shY + 20); ctx.lineTo(cx - 6, shY + 25); ctx.lineTo(cx - 2, shY + 12);
    ctx.lineTo(cx + 8, shY + 6); ctx.lineTo(cx + 12, headY + 4);
    ctx.closePath();
    ctx.fillStyle = shade(pal.hair, -0.18); ctx.fill();
    setInk(ctx, 2.4); ctx.stroke();
  }

  // 4. Braço distante + mão secundária
  const bHandX = cx + 11 + Math.sin(P.armB) * 12;
  const bHandY = shY + 13 + Math.cos(P.armB) * 3;
  capsule(ctx, cx + 6, shY + 3, bHandX, bHandY, 8, shade(pal.cloth, -0.3), INK, 2.1);
  celEllipse(ctx, bHandX, bHandY, 4.4, 4.4, shade(pal.boots, 0.1), { ink: INK, lw: 1.9, hi: 0 });
  if (base !== 'villager') drawOffhand(ctx, base, tier, pal, bHandX + 2, bHandY);

  // 5. Pernas curtas com botas de dobra
  const drawLeg = (ang: number, colPants: string, colBoots: string) => {
    const kx = cx + Math.sin(ang) * 10;
    const ky = footY - 3 - Math.abs(Math.sin(ang)) * 3;
    capsule(ctx, cx + (ang > 0 ? 3 : -3), hipY + 1, kx, ky - 7, 9, colPants, INK, 2.1);
    // bota: cano + pé arredondado + dobra clara
    roundRect(ctx, kx - 5.5, ky - 10, 11, 9, 3, colBoots, INK, 2);
    ctx.beginPath(); ctx.ellipse(kx + 2.5, ky - 1.5, 8, 4.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = colBoots; ctx.fill(); setInk(ctx, 2); ctx.stroke();
    roundRect(ctx, kx - 6.5, ky - 12, 13, 4, 2, shade(colBoots, 0.28), INK, 1.6);
  };
  drawLeg(P.legB, shade(pal.pants, -0.25), shade(pal.boots, -0.25));
  drawLeg(P.legA, pal.pants, pal.boots);

  // 6. Torso: túnica em camadas (saia da túnica abre abaixo do cinto)
  ctx.save();
  ctx.translate(cx, hipY);
  ctx.rotate(P.bodyTilt);
  const T = (pts: [number, number][], col: string, lw = 2.4) => {
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = shade(col, -0.24); ctx.fillRect(2, -40, 30, 60); // sombra cel do lado direito-baixo
    ctx.fillStyle = shade(col, 0.16); ctx.fillRect(-30, -40, 9, 60);   // rim light à esquerda
    ctx.restore();
    setInk(ctx, lw); ctx.stroke();
  };
  // saia da túnica
  T([[-11, -4], [11, -4], [15, 8], [5, 6], [0, 9], [-5, 6], [-15, 8]], pal.cloth);
  // peito
  T([[-12, -3], [12, -3], [10, -20], [-10, -20]], pal.cloth);
  // gola em V e colete/peitoral
  celPoly(ctx, [[-5, -20], [5, -20], [0, -12]], pal.skin, { ink: INK, lw: 1.6 });
  if (base === 'archer' || base === 'villager') {
    celPoly(ctx, [[-10, -19], [-4, -19], [-2, -5], [-9, -4]], pal.clothDark, { ink: INK, lw: 1.6 });
  }
  if (base === 'swordsman' || tier >= 2) {
    celPoly(ctx, [[-9, -19], [9, -19], [7, -8], [0, -5], [-7, -8]], tier >= 3 ? '#fde68a' : '#cbd5e1', { ink: INK, lw: 1.9, hiColor: '#ffffff' });
  }
  if (base === 'mage') {
    // faixa do manto
    celPoly(ctx, [[-2, -19], [2, -19], [3, 8], [-3, 8]], pal.trim, { ink: INK, lw: 1.4 });
  }
  // cinto, fivela e bolsinha
  roundRect(ctx, -13, -6, 26, 6, 2, '#5b3415', INK, 2);
  roundRect(ctx, -3.5, -6.8, 7, 7.5, 2, pal.trim === '#fff7ed' ? '#fbbf24' : '#fbbf24', INK, 1.7);
  roundRect(ctx, 6, -4, 7, 7, 2, '#7c4a1e', INK, 1.6);
  ctx.restore();

  // 7. Ombreiras
  if (tier >= 2 || (base === 'swordsman' && tier >= 1)) {
    const pCol = tier >= 5 ? '#fbbf24' : tier === 4 ? '#334155' : tier === 3 ? '#fbbf24' : '#cbd5e1';
    celEllipse(ctx, cx - 11, shY + 1, 8.5, 6, pCol, { ink: INK, lw: 2.1, rot: -0.25 });
    celEllipse(ctx, cx + 11, shY + 1, 8, 5.5, pCol, { ink: INK, lw: 2.1, rot: 0.25 });
  } else if (base === 'archer') {
    // capuz/gola de patrulheiro
    ctx.beginPath(); ctx.ellipse(cx - 1, shY + 1, 14, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.clothDark; ctx.fill(); setInk(ctx, 2.2); ctx.stroke();
  }

  // 8. Cabeça grande (chibi)
  // cabelo de trás
  ctx.beginPath();
  ctx.ellipse(cx - 3, headY - 1, HR + 2, HR + 1, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(pal.hair, -0.2); ctx.fill(); setInk(ctx, 2.6); ctx.stroke();
  // rosto
  const facePath = () => {
    ctx.beginPath();
    ctx.moveTo(cx - HR + 2, headY - 4);
    if (fem) {
      ctx.bezierCurveTo(cx - HR + 1, headY + 14, cx - 4, headY + HR + 1, cx + 6, headY + HR - 1);
      ctx.bezierCurveTo(cx + 16, headY + HR - 3, cx + HR + 1, headY + 8, cx + HR, headY - 4);
    } else {
      // maxilar mais marcado (masculino)
      ctx.bezierCurveTo(cx - HR + 1, headY + 12, cx - 6, headY + HR, cx + 4, headY + HR);
      ctx.lineTo(cx + 11, headY + HR - 1);
      ctx.bezierCurveTo(cx + 17, headY + HR - 3, cx + HR + 1, headY + 9, cx + HR, headY - 4);
    }
    ctx.bezierCurveTo(cx + HR - 2, headY - HR + 2, cx - HR + 4, headY - HR + 2, cx - HR + 2, headY - 4);
    ctx.closePath();
  };
  facePath();
  ctx.fillStyle = pal.skin; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = shade(pal.skin, -0.14);
  ctx.beginPath(); ctx.ellipse(cx - HR + 2, headY + 6, 9, HR, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  facePath();
  setInk(ctx, 2.6); ctx.stroke();
  // orelha
  if (!fem) celEllipse(ctx, cx - 12, headY + 4, 4.2, 5.6, pal.skin, { ink: INK, lw: 2, hi: 0 });
  // olhos, sobrancelhas, boca e bochecha
  const blink = false; // (piscar no quadro de respiração deixava o herói de olho fechado metade do tempo)
  if (fem) {
    animeEye(ctx, cx + 4, headY + 4, 4.8, 6.6, pal.eye, blink, true);
    animeEye(ctx, cx + 15.5, headY + 4, 4, 6.2, pal.eye, blink, true);
    // sobrancelhas finas e arqueadas
    setInk(ctx, 1.6, shade(pal.hair, -0.35));
    ctx.beginPath(); ctx.moveTo(cx - 0.5, headY - 5); ctx.quadraticCurveTo(cx + 4, headY - 8.5, cx + 8.5, headY - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 12.5, headY - 6.5); ctx.quadraticCurveTo(cx + 16, headY - 8.5, cx + 19, headY - 6); ctx.stroke();
    ellipse(ctx, 'rgba(244,114,182,0.45)', cx + 1, headY + 12, 4.2, 2.4);
    ellipse(ctx, 'rgba(244,114,182,0.35)', cx + 19, headY + 12, 2.6, 2);
    // lábios
    if (P.weapon === 'strike') { ellipse(ctx, '#be185d', cx + 11, headY + 14, 2.2, 1.7); }
    else { setInk(ctx, 1.8, '#be185d'); ctx.beginPath(); ctx.moveTo(cx + 9, headY + 13.5); ctx.quadraticCurveTo(cx + 11, headY + 15.3, cx + 13.5, headY + 13.3); ctx.stroke(); }
  } else {
    // olhos menores e mais estreitos, sobrancelhas grossas e retas (determinado)
    animeEye(ctx, cx + 4, headY + 4.5, 4.2, 5.2, pal.eye, blink);
    animeEye(ctx, cx + 15.5, headY + 4.5, 3.5, 5, pal.eye, blink);
    ctx.fillStyle = shade(pal.hair, -0.4);
    ctx.beginPath(); ctx.moveTo(cx - 1.5, headY - 4.5); ctx.lineTo(cx + 8.5, headY - 3); ctx.lineTo(cx + 8.5, headY - 0.6); ctx.lineTo(cx - 1, headY - 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 12.5, headY - 3); ctx.lineTo(cx + 19.5, headY - 4.5); ctx.lineTo(cx + 19.5, headY - 2.2); ctx.lineTo(cx + 12.5, headY - 0.8); ctx.closePath(); ctx.fill();
    // boca: meio sorriso confiante / grito no golpe
    setInk(ctx, 2, '#6b2a1a');
    ctx.beginPath();
    if (P.weapon === 'strike') { ctx.moveTo(cx + 8.5, headY + 13); ctx.lineTo(cx + 14, headY + 13); ctx.lineTo(cx + 11.5, headY + 16); ctx.closePath(); ctx.fillStyle = '#6b2a1a'; ctx.fill(); }
    else { ctx.moveTo(cx + 8.5, headY + 14); ctx.quadraticCurveTo(cx + 11.5, headY + 15, cx + 14.5, headY + 12.8); ctx.stroke(); }
  }
  // cabelo da frente: franja espetada
  const hairPts: [number, number][] = [
    [cx - HR - 2, headY + 4], [cx - HR - 1, headY - 9], [cx - HR + 4, headY - 17], [cx - 9, headY - HR - 3],
    [cx + 2, headY - HR - 2], [cx + 12, headY - HR + 1], [cx + HR, headY - 11], [cx + HR + 3, headY - 1],
    [cx + 15, headY - 7], [cx + 13, headY - 1], [cx + 8, headY - 8], [cx + 3, headY - 2],
    [cx - 1, headY - 9], [cx - 6, headY - 3], [cx - 9, headY - 6], [cx - 13, headY + 2], [cx - 16, headY + 10],
  ];
  celPoly(ctx, hairPts, pal.hair, { ink: INK, lw: 2.5 });
  ctx.save();
  ctx.beginPath(); hairPts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.clip();
  ctx.fillStyle = shade(pal.hair, 0.3);
  ctx.beginPath(); ctx.ellipse(cx - 4, headY - HR + 2, 11, 3.2, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(pal.hair, -0.22);
  ctx.fillRect(cx + 6, headY - HR - 6, 30, 30);
  ctx.restore();
  // mecha extra (topete)
  celPoly(ctx, [[cx - 6, headY - HR - 1], [cx - 1, headY - HR - 9], [cx + 3, headY - HR - 1]], pal.hair, { ink: INK, lw: 2.2 });

  if (fem) {
    // mechas laterais longas na frente da orelha
    celPoly(ctx, [[cx - HR - 1, headY - 8], [cx - 11, headY - 4], [cx - 9, headY + 12], [cx - 13, headY + 26], [cx - 19, headY + 22], [cx - HR - 2, headY + 8]], pal.hair, { ink: INK, lw: 2.3 });
  }
  // coroa / chapéu / acessórios de tier e skin
  if (base !== 'villager') drawTierHeadgear(ctx, base, tier, skinId, cx - 1, headY - HR + 3, pal);

  // 9. Braço frontal com luva + arma
  // mão da arma à frente do corpo, longe do rosto: em guarda (baixa e adiantada) ou estendida no golpe
  const atk = P.weapon !== 'rest';
  const fHandX = base === 'archer' ? cx + (atk ? 24 : 14) : cx + (atk ? 18 : 13) + Math.sin(P.armF) * 4;
  const fHandY = base === 'archer' ? shY + (atk ? 8 : 15) : shY + (atk ? 10 : 15) + Math.cos(P.armF) * 2;
  capsule(ctx, cx - 7, shY + 3, fHandX, fHandY, 8.4, pal.cloth, INK, 2.2);
  if (base !== 'villager') drawWeapon(ctx, base, tier, P.weapon, pal, skinId, fHandX, fHandY);
  celEllipse(ctx, fHandX, fHandY, 4.8, 4.8, base === 'villager' ? pal.skin : '#7c4a1e', { ink: INK, lw: 2, hi: 0.2 });

  return c;
}

// =====================================================================
//  Auras (animação suave vetorial em 8 frames)
// =====================================================================
export const AURA_FRAMES = 8;
const AW = 148, AH = 156;

export function drawAuraCanvas(def: CosmeticDef, frame: number) {
  const { c, ctx } = makeCanvas(AW, AH);
  const [, c1, c2, c3] = def.colors;
  const r = seeded(def.id.length * 97 + 13);
  const t = frame / AURA_FRAMES;
  const cx = AW / 2, baseY = AH - 14;

  // anéis luminosos no chão
  ctx.strokeStyle = c1; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(cx, baseY, 54 + Math.sin(t * Math.PI * 2) * 3, 13, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = c2; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, baseY, 40, 8.5, 0, 0, Math.PI * 2); ctx.stroke();

  // halo vertical suave
  const g = ctx.createRadialGradient(cx, baseY - 40, 8, cx, baseY - 40, 62);
  g.addColorStop(0, `${c2}44`);
  g.addColorStop(1, `${c1}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, AW, AH);

  // partículas de animação subindo em loop
  for (let i = 0; i < 18; i++) {
    const x0 = 24 + r() * (AW - 48), ph = r(), sz = 3 + r() * 4.5;
    const k = (ph + t) % 1;
    const y = baseY - k * (AH - 28);
    const x = x0 + Math.sin((k + ph) * Math.PI * 2) * 6;
    const col = k < 0.35 ? c1 : k < 0.75 ? c2 : c3;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.fillStyle = col;
    if (def.style === 'fire') {
      ctx.beginPath(); ctx.moveTo(x, y - sz * 1.4); ctx.quadraticCurveTo(x + sz, y, x, y + sz); ctx.quadraticCurveTo(x - sz, y, x, y - sz * 1.4); ctx.fill();
    } else if (def.style === 'frost') {
      starPath(ctx, x, y, sz * 1.2, sz * 0.45, 6, k * 2); ctx.fill();
    } else {
      starPath(ctx, x, y, sz * 1.1, sz * 0.45, 4, k * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return c;
}

export function buildCharacterFrames(classId: ClassId, skinId?: string, wingsId?: string | null) {
  const cls = CLASSES[classId];
  const resolvedSkin = SKIN_BY_ID[skinId ?? ''] ? skinId! : DEFAULT_SKIN[cls.base];
  const pal = (SKIN_BY_ID[resolvedSkin] ?? SKIN_BY_ID[DEFAULT_SKIN[cls.base]]).palette;
  const wings = wingsId ? COSMETIC_BY_ID[wingsId] : null;
  // Espadachim e Arqueiro são homens; a linha do Mago é feminina
  const fem = cls.base === 'mage';
  return POSES.map((_, f) => drawHumanoid(pal, cls.base, f as Pose, cls.tier, resolvedSkin, wings, fem));
}

export function buildVillagerFrames(i: number) {
  const pal = VILLAGER_PALETTES[i % VILLAGER_PALETTES.length];
  return ([0, 1] as const).map((f) => drawHumanoid(pal, 'villager', f, 0, '', null, i % 2 === 1));
}
