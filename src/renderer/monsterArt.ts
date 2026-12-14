// Arte vetorial 2D cel-shaded para todos os Monstros (40), Elites (20), Chefes (10),
// Bosses Diários (2), World Bosses (10) e Pets (10), com detalhes próprios por ID.
import type { MonsterDef, MonsterShape } from '../types';
import { capsule, celEllipse, celPoly, drawEye, ellipse, INK, makeCanvas, roundRect, setInk, seeded, shade, starPath } from './pixel';

type MonsterDrawer = {
  w: number; h: number; scale?: number;
  draw: (ctx: CanvasRenderingContext2D, f: number, col: string, id: string) => void;
};

const isPet = (id: string) => id.startsWith('pet_');
const isElite = (id: string) => id.startsWith('e_');
const isWorld = (id: string) => id.startsWith('world_');
const isBossLike = (id: string) => id.startsWith('b_') || id.startsWith('daily_') || isWorld(id);

/** Coroa ou marca de elite/chefe/pet reutilizável. */
function drawRankAccessory(ctx: CanvasRenderingContext2D, cx: number, topY: number, id: string, col: string) {
  if (isPet(id)) {
    // coleira/laço fofo de pet
    starPath(ctx, cx, topY - 4, 6, 2.5, 4);
    ctx.fillStyle = '#fef08a'; ctx.fill();
    return;
  }
  if (isElite(id)) {
    celPoly(ctx, [[cx - 10, topY + 2], [cx - 8, topY - 8], [cx - 2, topY - 2], [cx + 2, topY - 10], [cx + 7, topY - 2], [cx + 11, topY - 7], [cx + 10, topY + 2]], '#fbbf24', { ink: INK, lw: 1.8 });
  } else if (isWorld(id)) {
    celPoly(ctx, [[cx - 18, topY + 3], [cx - 16, topY - 14], [cx - 6, topY - 3], [cx, topY - 18], [cx + 6, topY - 3], [cx + 16, topY - 14], [cx + 18, topY + 3]], '#fde047', { ink: INK, lw: 2.2 });
    ellipse(ctx, col, cx, topY - 4, 4, 4);
  }
}

const ART: Record<MonsterShape, MonsterDrawer> = {
  // ---------------- SLIME (comum, biomas e pets) ----------------
  slime: { w: 96, h: 76, draw: (ctx, f, col, id) => {
    const sq = f === 1;
    const cx = 48, cy = sq ? 50 : 46, rx = sq ? 35 : 31, ry = sq ? 20 : 25;
    // aura tóxica / fogo antes do corpo
    if (id === 'toxslime' || id === 'sewerslime') {
      ellipse(ctx, '#a3e63555', cx - 18, 22 - f * 4, 6, 6);
      ellipse(ctx, '#a3e63555', cx + 16, 16 - f * 3, 4.5, 4.5);
    } else if (id === 'magmaslime') {
      celPoly(ctx, [[cx - 10, cy - ry + 6], [cx - 4, cy - ry - 12], [cx + 4, cy - ry + 2], [cx + 10, cy - ry - 10], [cx + 14, cy - ry + 6]], '#f97316', { ink: INK, lw: 1.8 });
    }
    // corpo gelatinoso: domo de base achatada, gradiente, sombra cel, bolhas e brilho vítreo
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy + ry * 0.72);
      ctx.bezierCurveTo(cx - rx - 2, cy - ry * 0.4, cx - rx * 0.55, cy - ry * 1.12, cx + 2, cy - ry * 1.08);
      ctx.bezierCurveTo(cx + rx * 0.62, cy - ry * 1.05, cx + rx + 3, cy - ry * 0.35, cx + rx, cy + ry * 0.72);
      ctx.quadraticCurveTo(cx, cy + ry * 1.02, cx - rx, cy + ry * 0.72);
      ctx.closePath();
    };
    body();
    const gb = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    gb.addColorStop(0, shade(col, 0.32)); gb.addColorStop(0.55, col); gb.addColorStop(1, shade(col, -0.18));
    ctx.fillStyle = gb; ctx.fill();
    ctx.save(); body(); ctx.clip();
    ctx.fillStyle = shade(col, -0.22);
    ctx.beginPath(); ctx.ellipse(cx + rx * 0.35, cy + ry * 0.55, rx * 0.95, ry * 0.42, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(col, 0.42);
    for (const [bx, by, br] of [[cx + rx * 0.45, cy + ry * 0.1, 3.2], [cx + rx * 0.3, cy + ry * 0.42, 2.2], [cx - rx * 0.55, cy + ry * 0.35, 2.6]] as const) {
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    body(); setInk(ctx, 2.7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(cx - rx * 0.45, cy - ry * 0.62, rx * 0.26, ry * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - rx * 0.16, cy - ry * 0.85, 2.4, 0, Math.PI * 2); ctx.fill();
    // inclusões temáticas por bioma
    if (id === 'iceslime' || id === 'pet_p_neve') {
      celPoly(ctx, [[cx + 10, cy - ry + 4], [cx + 17, cy - ry - 10], [cx + 22, cy - ry + 6]], '#bae6fd', { ink: INK, lw: 1.8 });
      celPoly(ctx, [[cx - 16, cy - ry + 8], [cx - 21, cy - ry - 6], [cx - 9, cy - ry + 5]], '#7dd3fc', { ink: INK, lw: 1.6 });
    } else if (id === 'goldslime') {
      ellipse(ctx, '#fef08a', cx + 8, cy + 4, 6, 5);
      drawRankAccessory(ctx, cx, cy - ry, 'e_gold', col);
    } else if (id === 'cloudslime') {
      ellipse(ctx, '#ffffff', cx - 16, cy - 10, 12, 9);
      ellipse(ctx, '#ffffff', cx + 14, cy - 8, 10, 8);
    } else if (id === 'toxslime') {
      ellipse(ctx, '#ecfccb', cx + 12, cy + 4, 6, 5);
    }
    // olhos
    const ey = cy - 1;
    if (isPet(id)) {
      drawEye(ctx, cx - 11, ey, 4.5, 5.2, '#1e293b');
      drawEye(ctx, cx + 3, ey, 4.5, 5.2, '#1e293b');
      ellipse(ctx, '#f472b688', cx - 17, ey + 6, 4, 2.2);
      ellipse(ctx, '#f472b688', cx + 9, ey + 6, 4, 2.2);
    } else {
      // carranca: olhos grandes, sobrancelhas em V e boquinha brava
      drawEye(ctx, cx - 12, ey, 5, 5.8, '#111827');
      drawEye(ctx, cx + 4, ey, 5, 5.8, '#111827');
      setInk(ctx, 3, INK);
      ctx.beginPath(); ctx.moveTo(cx - 19, ey - 9); ctx.lineTo(cx - 7, ey - 5); ctx.moveTo(cx + 11, ey - 9); ctx.lineTo(cx - 1, ey - 5); ctx.stroke();
      setInk(ctx, 2.2, INK);
      ctx.beginPath(); ctx.moveTo(cx - 8, ey + 11); ctx.quadraticCurveTo(cx - 4, ey + 8, cx, ey + 11); ctx.stroke();
    }
  } },

  // ---------------- GOBLIN ----------------
  goblin: { w: 96, h: 100, draw: (ctx, f, col, id) => {
    const cx = 48, bob = f === 1 ? -3 : 0;
    const step = f === 1 ? 5 : -5;
    // orelhas pontudas
    celPoly(ctx, [[cx - 12, 34 + bob], [cx - 32, 22 + bob], [cx - 14, 42 + bob]], col, { ink: INK, lw: 2.2 });
    celPoly(ctx, [[cx + 12, 34 + bob], [cx + 32, 22 + bob], [cx + 14, 42 + bob]], col, { ink: INK, lw: 2.2 });
    // pernas e pés
    capsule(ctx, cx - 7, 74, cx - 9 + step, 92, 7.5, col, INK, 2);
    capsule(ctx, cx + 7, 74, cx + 9 - step, 92, 7.5, shade(col, -0.2), INK, 2);
    // corpo com colete/capa
    if (id === 'e_raidcaptain' || id === 'e_thiefboss') {
      celPoly(ctx, [[cx + 6, 48 + bob], [cx + 28, 82], [cx + 6, 82]], id === 'e_thiefboss' ? '#1e293b' : '#b91c1c', { ink: INK, lw: 2.2 });
    }
    roundRect(ctx, cx - 14, 48 + bob, 28, 28, 7, id === 'thief' || id === 'e_thiefboss' ? '#334155' : '#7c4a1e', INK, 2.4);
    // arma
    if (id === 'e_goblinchief') {
      capsule(ctx, cx - 15, 58 + bob, cx - 28, 36 + bob, 5, '#78350f', INK, 2);
      celPoly(ctx, [[cx - 32, 22 + bob], [cx - 18, 28 + bob], [cx - 24, 42 + bob], [cx - 36, 36 + bob]], '#e2e8f0', { ink: INK, lw: 2.2 });
    } else {
      capsule(ctx, cx - 14, 58 + bob, cx - 24, 44 + bob, 4, '#78350f', INK, 2);
      celPoly(ctx, [[cx - 26, 30 + bob], [cx - 20, 44 + bob], [cx - 28, 45 + bob]], '#cbd5e1', { ink: INK, lw: 2 });
    }
    // cabeça
    celEllipse(ctx, cx, 34 + bob, 18, 15, col, { ink: INK, lw: 2.5 });
    if (id === 'thief' || id === 'e_thiefboss') {
      roundRect(ctx, cx - 16, 35 + bob, 30, 11, 4, '#1f2937', INK, 2);
    }
    if (id === 'looter' || id === 'e_raidcaptain') {
      celEllipse(ctx, cx, 23 + bob, 19, 8, '#64748b', { ink: INK, lw: 2.2 });
    }
    drawEye(ctx, cx - 8, 33 + bob, 4.2, 4.4, '#fde047', true);
    drawEye(ctx, cx + 4, 33 + bob, 4.2, 4.4, '#fde047', true);
    drawRankAccessory(ctx, cx, 19 + bob, id, col);
  } },

  // ---------------- LOBO / CHACAL / CÉRBERO ----------------
  wolf: { w: 124, h: 86, draw: (ctx, f, col, id) => {
    const stride = f === 1 ? 7 : -5;
    // asas celestes para Lobo Alado / Alfa Celeste
    if (id === 'skywolf' || id === 'e_skyalpha') {
      celPoly(ctx, [[58, 38], [84, 8], [98, 22], [72, 42]], '#e0f2fe', { ink: INK, lw: 2.2 });
      celPoly(ctx, [[58, 42], [78, 18], [88, 32], [68, 44]], '#bae6fd', { ink: INK, lw: 2 });
    }
    const dark = shade(col, -0.22), light = shade(col, 0.28);
    // pelo: elipse com contorno de tufos (picos) e sombra cel embaixo
    const fur = (fx: number, fy: number, rx: number, ry: number, c: string, n: number, spike: number) => {
      const path = () => {
        ctx.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2;
          const rr = i % 2 ? 1 : 1 + spike / Math.max(rx, ry);
          const x = fx + Math.cos(a) * rx * rr, y = fy + Math.sin(a) * ry * rr;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      };
      path(); ctx.fillStyle = c; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = shade(c, -0.2); ctx.beginPath(); ctx.ellipse(fx + rx * 0.15, fy + ry * 0.75, rx * 1.1, ry * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(c, 0.22); ctx.beginPath(); ctx.ellipse(fx - rx * 0.25, fy - ry * 0.65, rx * 0.6, ry * 0.3, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      path(); setInk(ctx, 2.4); ctx.stroke();
    };
    // cauda peluda
    ctx.save(); ctx.translate(96, 46); ctx.rotate(-0.55 - f * 0.12);
    fur(12, 0, 16, 7, dark, 10, 3);
    ctx.restore();
    // patas traseiras (distantes)
    capsule(ctx, 82, 56, 86 - stride, 79, 8, dark, INK, 2);
    capsule(ctx, 44, 56, 40 + stride, 79, 8, dark, INK, 2);
    // tronco peludo
    fur(66, 48, 30, 16, col, 16, 2.8);
    // juba/armadura
    if (id === 'hellhound' || id === 'e_cerberus') {
      celPoly(ctx, [[40, 36], [52, 22], [58, 36], [68, 24], [74, 38]], '#f97316', { ink: INK, lw: 2 });
    } else if (id === 'wardog') {
      roundRect(ctx, 46, 36, 26, 20, 6, '#64748b', INK, 2.2);
    } else {
      fur(44, 42, 15, 15, light, 12, 3); // juba do pescoço
    }
    // patas dianteiras com patinhas
    capsule(ctx, 40, 56, 34 - stride, 80, 8.5, col, INK, 2.1);
    capsule(ctx, 76, 56, 78 + stride, 80, 8.5, col, INK, 2.1);
    celEllipse(ctx, 32 - stride, 81, 6, 3.4, light, { ink: INK, lw: 1.8, hi: 0 });
    celEllipse(ctx, 80 + stride, 81, 6, 3.4, light, { ink: INK, lw: 1.8, hi: 0 });

    // cabeça (3 cabeças se for Cérbero!)
    const drawHead = (hx: number, hy: number, sc = 1) => {
      ctx.save(); ctx.translate(hx, hy); ctx.scale(sc, sc);
      const earH = id === 'jackal' ? -24 : -17;
      celPoly(ctx, [[-2, -8], [1, earH], [9, -7]], dark, { ink: INK, lw: 2 });
      celPoly(ctx, [[6, -8], [12, earH - 2], [16, -4]], col, { ink: INK, lw: 2 });
      celPoly(ctx, [[8, -8], [11, earH + 4], [13, -6]], '#f9a8d4', { ink: null });
      fur(2, 0, 14, 12, col, 12, 2);
      // focinho alongado
      celPoly(ctx, [[-8, -5], [-26, -1], [-27, 5], [-20, 9], [-6, 9]], light, { ink: INK, lw: 2.2 });
      ellipse(ctx, '#111827', -26, 0.5, 3, 2.4);
      if (isPet(id)) {
        drawEye(ctx, -4, -3, 4.2, 4.8, '#38bdf8');
        setInk(ctx, 1.8); ctx.beginPath(); ctx.moveTo(-18, 7); ctx.quadraticCurveTo(-14, 10, -10, 7); ctx.stroke();
      } else {
        drawEye(ctx, -4, -3, 3.6, 3.8, id === 'hellhound' || id === 'e_cerberus' ? '#fde047' : '#ef4444', true);
        // rosnado com presas
        celPoly(ctx, [[-24, 6], [-8, 8], [-9, 12], [-22, 11]], '#7f1d1d', { ink: INK, lw: 1.8 });
        for (const tx of [-21, -17, -13]) celPoly(ctx, [[tx, 6.5], [tx + 2.4, 6.8], [tx + 1.2, 10]], '#ffffff', { ink: INK, lw: 1 });
      }
      ctx.restore();
    };
    if (id === 'e_cerberus') {
      drawHead(38, 24, 0.85);
      drawHead(26, 46, 0.85);
      drawHead(32, 36, 1.0);
    } else {
      drawHead(32, 36, 1);
    }
    if (id === 'pet_p_floresta') {
      roundRect(ctx, 35, 42, 10, 8, 3, '#ef4444', INK, 1.6);
    }
    drawRankAccessory(ctx, 32, 20, id, col);
  } },

  // ---------------- ORC / YETI / OGRO / DEMÔNIO BRUTAMONTES ----------------
  orc: { w: 112, h: 118, draw: (ctx, f, col, id) => {
    const cx = 56, armUp = f === 1 ? -14 : 4;
    const isYeti = id === 'yeti' || id === 'e_elderyeti';
    const isDemon = id === 'demonbrute';
    // pernas pesadas
    capsule(ctx, cx - 12, 84, cx - 15, 108, 13, '#44403c', INK, 2.4);
    capsule(ctx, cx + 12, 84, cx + 15, 108, 13, '#44403c', INK, 2.4);
    // tronco largo
    celEllipse(ctx, cx, 64, 28, 24, isYeti ? col : '#57534e', { ink: INK, lw: 2.6 });
    if (!isYeti) roundRect(ctx, cx - 24, 72, 48, 9, 3, '#3b2414', INK, 2);
    // ombreiras / pelo nos ombros
    celEllipse(ctx, cx - 24, 52, 13, 10, isYeti ? shade(col, -0.1) : '#78716c', { ink: INK, lw: 2.3 });
    celEllipse(ctx, cx + 24, 52, 13, 10, isYeti ? shade(col, -0.1) : '#78716c', { ink: INK, lw: 2.3 });
    // braços + clava/machado
    capsule(ctx, cx - 24, 54, cx - 34, 72 + armUp * 0.6, 12, col, INK, 2.3);
    capsule(ctx, cx + 24, 54, cx + 32, 74, 12, col, INK, 2.3);
    // clava / machado na mão esquerda
    capsule(ctx, cx - 34, 72 + armUp * 0.6, cx - 34, 34 + armUp, 6, '#78350f', INK, 2);
    if (isDemon) {
      celPoly(ctx, [[cx - 46, 20 + armUp], [cx - 26, 26 + armUp], [cx - 28, 44 + armUp], [cx - 46, 38 + armUp]], '#f97316', { ink: INK, lw: 2.2 });
    } else if (!isYeti) {
      celEllipse(ctx, cx - 34, 28 + armUp, 11, 14, '#6b4423', { ink: INK, lw: 2.3 });
    }
    // cabeça + presas / chifres
    celEllipse(ctx, cx, 32, 20, 17, col, { ink: INK, lw: 2.5 });
    if (isYeti || isDemon) {
      const hCol = isDemon ? '#1c1917' : '#94a3b8';
      celPoly(ctx, [[cx - 14, 22], [cx - 28, 6], [cx - 20, 24]], hCol, { ink: INK, lw: 2.2 });
      celPoly(ctx, [[cx + 14, 22], [cx + 28, 6], [cx + 20, 24]], hCol, { ink: INK, lw: 2.2 });
    }
    drawEye(ctx, cx - 9, 30, 4.2, 4.2, isYeti ? '#38bdf8' : '#ef4444', true);
    drawEye(ctx, cx + 6, 30, 4.2, 4.2, isYeti ? '#38bdf8' : '#ef4444', true);
    // boca + presas
    roundRect(ctx, cx - 9, 39, 18, 6, 2, '#1c1917', INK, 1.5);
    celPoly(ctx, [[cx - 8, 44], [cx - 6, 36], [cx - 3, 44]], '#ffffff', { ink: INK, lw: 1.4 });
    celPoly(ctx, [[cx + 3, 44], [cx + 6, 36], [cx + 8, 44]], '#ffffff', { ink: INK, lw: 1.4 });
    drawRankAccessory(ctx, cx, 14, id, col);
  } },

  // ---------------- ESQUELETO / MÚMIA / CAVALEIRO DA MORTE ----------------
  skeleton: { w: 100, h: 118, draw: (ctx, f, col, id) => {
    const cx = 50, swing = f === 1 ? -10 : 0;
    const isMummy = id === 'mummy' || id === 'e_pharaoh' || id === 'e_highmummy';
    const isDK = id === 'e_deathknight';
    const isNecro = id === 'e_necro' || id === 'priest';
    // pernas
    capsule(ctx, cx - 8, 78, cx - 10, 108, 6.5, col, INK, 2);
    capsule(ctx, cx + 8, 78, cx + 10, 108, 6.5, col, INK, 2);
    // tronco
    if (isDK) {
      celPoly(ctx, [[cx - 17, 46], [cx + 17, 46], [cx + 14, 78], [cx - 14, 78]], '#312e81', { ink: INK, lw: 2.4 });
      celEllipse(ctx, cx - 18, 48, 10, 6, '#6d28d9', { ink: INK, lw: 2 });
      celEllipse(ctx, cx + 18, 48, 10, 6, '#6d28d9', { ink: INK, lw: 2 });
    } else if (isNecro) {
      celPoly(ctx, [[cx - 16, 44], [cx + 16, 44], [cx + 22, 92], [cx - 22, 92]], id === 'priest' ? '#92400e' : '#365314', { ink: INK, lw: 2.4 });
    } else {
      capsule(ctx, cx, 46, cx, 76, 6, col, INK, 2);
      for (let y = 50; y <= 68; y += 7) capsule(ctx, cx - 13, y, cx + 13, y, 4.5, col, INK, 1.8);
      roundRect(ctx, cx - 12, 72, 24, 9, 3, col, INK, 2);
    }
    // braços + arma
    capsule(ctx, cx - 14, 48, cx - 24, 68 + swing * 0.5, 6, col, INK, 2);
    capsule(ctx, cx + 14, 48, cx + 22, 68, 6, col, INK, 2);
    if (isNecro) {
      capsule(ctx, cx - 24, 88, cx - 24, 30 + swing, 4.5, '#78350f', INK, 2);
      celEllipse(ctx, cx - 24, 26 + swing, 8, 8, id === 'priest' ? '#facc15' : '#84cc16', { ink: INK, lw: 2 });
    } else {
      capsule(ctx, cx - 24, 68 + swing * 0.5, cx - 24, 30 + swing, 4.5, isDK ? '#a855f7' : '#94a3b8', INK, 2);
    }
    if (id === 'soldier') {
      celEllipse(ctx, cx + 22, 62, 10, 14, '#64748b', { ink: INK, lw: 2.2 });
    }
    // crânio
    celEllipse(ctx, cx, 28, 16, 15, col, { ink: INK, lw: 2.5 });
    if (isMummy) {
      // bandagens + adorno de faraó
      for (const y of [22, 29, 35]) capsule(ctx, cx - 14, y, cx + 14, y + 2, 3.2, '#fef3c7', '#92400e', 1.4);
      if (id === 'e_pharaoh' || id === 'e_highmummy') {
        celPoly(ctx, [[cx - 20, 32], [cx - 15, 10], [cx, 6], [cx + 15, 10], [cx + 20, 32]], '#facc15', { ink: INK, lw: 2.2 });
      }
    }
    if (isDK) {
      celPoly(ctx, [[cx - 14, 18], [cx - 24, 4], [cx - 12, 12]], '#4c1d95', { ink: INK, lw: 2 });
      celPoly(ctx, [[cx + 14, 18], [cx + 24, 4], [cx + 12, 12]], '#4c1d95', { ink: INK, lw: 2 });
    }
    drawEye(ctx, cx - 6, 27, 4.2, 4.4, isDK ? '#a855f7' : isNecro ? '#84cc16' : '#ef4444', true);
    drawEye(ctx, cx + 5, 27, 4.2, 4.4, isDK ? '#a855f7' : isNecro ? '#84cc16' : '#ef4444', true);
    drawRankAccessory(ctx, cx, 12, id, col);
  } },

  // ---------------- MORCEGO ----------------
  bat: { w: 108, h: 72, draw: (ctx, f, col, id) => {
    const cx = 54, cy = 38, up = f === 0;
    const wy = up ? 10 : 58;
    celPoly(ctx, [[cx - 8, cy], [10, wy], [18, wy + (up ? 14 : -10)], [6, cy + 8], [cx - 8, cy + 8]], shade(col, -0.22), { ink: INK, lw: 2.3 });
    celPoly(ctx, [[cx + 8, cy], [98, wy], [90, wy + (up ? 14 : -10)], [102, cy + 8], [cx + 8, cy + 8]], shade(col, -0.22), { ink: INK, lw: 2.3 });
    celPoly(ctx, [[cx - 9, cy - 8], [cx - 12, cy - 22], [cx - 2, cy - 12]], col, { ink: INK, lw: 2 });
    celPoly(ctx, [[cx + 9, cy - 8], [cx + 12, cy - 22], [cx + 2, cy - 12]], col, { ink: INK, lw: 2 });
    celEllipse(ctx, cx, cy, 15, 13, col, { ink: INK, lw: 2.5 });
    drawEye(ctx, cx - 6, cy - 2, 3.6, 3.6, id === 'templebat' ? '#fde047' : '#f87171', true);
    drawEye(ctx, cx + 4, cy - 2, 3.6, 3.6, id === 'templebat' ? '#fde047' : '#f87171', true);
  } },

  // ---------------- GOLEM (Gelo, Obsidiana, Guerra, Celestial, Colosso) ----------------
  golem: { w: 118, h: 122, draw: (ctx, f, col, id) => {
    const cx = 59, lift = f === 1 ? -12 : 0;
    const isIce = id === 'icegolem' || id === 'e_frostgolem' || id === 'b_neve';
    const isWar = id === 'wargolem' || id === 'e_armorgolem' || id === 'b_cidade' || id === 'pet_p_cidade';
    const isCelestial = id === 'celestial' || id === 'world_templo';
    const isGold = id === 'daily_gold' || id === 'e_goldguard';
    const rock = isIce ? '#93c5fd' : isGold ? '#facc15' : isWar ? '#78716c' : isCelestial ? '#e2e8f0' : '#475569';
    const core = isIce ? '#22d3ee' : col;

    if (isCelestial) {
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, 54, 42, 16, -0.15, 0, Math.PI * 2); ctx.stroke();
    }
    // pernas em bloco
    roundRect(ctx, cx - 24, 88, 18, 26, 6, shade(rock, -0.22), INK, 2.5);
    roundRect(ctx, cx + 6, 88, 18, 26, 6, shade(rock, -0.22), INK, 2.5);
    // tronco maciço
    celPoly(ctx, [[cx - 32, 42], [cx + 32, 42], [cx + 24, 92], [cx - 24, 92]], rock, { ink: INK, lw: 2.8, hiColor: shade(rock, 0.2) });
    // cristais no ombro (Golem de gelo) ou canhões/chaminés (Golem de guerra)
    if (isIce) {
      celPoly(ctx, [[cx - 26, 42], [cx - 36, 16], [cx - 14, 34]], '#bae6fd', { ink: INK, lw: 2.2 });
      celPoly(ctx, [[cx + 26, 42], [cx + 36, 16], [cx + 14, 34]], '#bae6fd', { ink: INK, lw: 2.2 });
    } else if (isWar) {
      roundRect(ctx, cx - 26, 22, 11, 22, 3, '#44403c', INK, 2.2);
      roundRect(ctx, cx + 15, 22, 11, 22, 3, '#44403c', INK, 2.2);
    }
    // braços enormes
    celEllipse(ctx, cx - 40, 66 + lift, 14, 20, rock, { ink: INK, lw: 2.5 });
    celEllipse(ctx, cx + 40, 66 + lift, 14, 20, rock, { ink: INK, lw: 2.5 });
    // núcleo brilhante no peito
    celPoly(ctx, [[cx, 50], [cx + 12, 64], [cx, 78], [cx - 12, 64]], core, { ink: INK, lw: 2.2, hiColor: '#ffffff' });
    // cabeça
    roundRect(ctx, cx - 18, 16, 36, 26, 9, rock, INK, 2.6);
    ellipse(ctx, core, cx - 7, 29, 4.5, 3);
    ellipse(ctx, core, cx + 7, 29, 4.5, 3);
    drawRankAccessory(ctx, cx, 14, id, col);
  } },

  // ---------------- ESCORPIÃO ----------------
  scorpion: { w: 120, h: 78, draw: (ctx, f, col, id) => {
    const sting = f === 1 ? -10 : 0;
    const isRoyal = id === 'b_deserto' || id === 'e_goldscorpion';
    // cauda segmentada curvada com ferrão brilhante
    celEllipse(ctx, 90, 44, 10, 8, col, { ink: INK, lw: 2.2 });
    celEllipse(ctx, 98, 28 + sting * 0.5, 9, 10, col, { ink: INK, lw: 2.2 });
    celEllipse(ctx, 90, 14 + sting, 8, 8, isRoyal ? '#fbbf24' : col, { ink: INK, lw: 2.2 });
    celPoly(ctx, [[86, 12 + sting], [72, 16 + sting], [84, 20 + sting]], '#a3e635', { ink: INK, lw: 2 });
    // pernas
    for (const x of [44, 58, 72]) capsule(ctx, x, 50, x + (f ? 4 : -4), 68, 5, shade(col, -0.3), INK, 1.8);
    // corpo segmentado
    celEllipse(ctx, 60, 44, 28, 15, col, { ink: INK, lw: 2.5 });
    if (isRoyal) celEllipse(ctx, 60, 38, 18, 7, '#fbbf24', { ink: INK, lw: 1.8 });
    // pinças dianteiras
    capsule(ctx, 36, 46, 16, 38, 7, col, INK, 2);
    celPoly(ctx, [[18, 34], [4, 26], [14, 42]], col, { ink: INK, lw: 2 });
    celPoly(ctx, [[18, 42], [4, 50], [14, 34]], col, { ink: INK, lw: 2 });
    drawEye(ctx, 38, 39, 3.2, 3.2, '#fde047', !isPet(id));
    drawRankAccessory(ctx, 52, 27, id, col);
  } },

  // ---------------- RATO ----------------
  rat: { w: 108, h: 72, draw: (ctx, f, col, id) => {
    const isKing = id === 'b_esgoto' || id === 'world_esgoto';
    // rabo longo curvado
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(80, 48); ctx.quadraticCurveTo(100, 38 - f * 6, 102, 22); ctx.stroke();
    ctx.strokeStyle = '#f9a8d4'; ctx.lineWidth = 4; ctx.stroke();
    if (isKing) celPoly(ctx, [[48, 30], [92, 46], [84, 62], [48, 58]], '#9f1239', { ink: INK, lw: 2.2 });
    capsule(ctx, 42, 54, 38 + f * 6, 65, 6, shade(col, -0.25), INK, 2);
    capsule(ctx, 72, 54, 76 - f * 6, 65, 6, shade(col, -0.25), INK, 2);
    celEllipse(ctx, 58, 45, 25, 16, col, { ink: INK, lw: 2.5 });
    if (id === 'e_plaguerat') {
      ellipse(ctx, '#84cc16', 54, 36, 5, 4);
      ellipse(ctx, '#a3e635', 68, 42, 4, 3.5);
    }
    // orelha e focinho
    celEllipse(ctx, 38, 22, 9, 10, '#f9a8d4', { ink: INK, lw: 2.2 });
    celEllipse(ctx, 30, 38, 15, 11, col, { ink: INK, lw: 2.4 });
    ellipse(ctx, '#f472b6', 16, 40, 3.5, 3);
    drawEye(ctx, 27, 34, 3.5, 3.5, isPet(id) ? '#111827' : '#ef4444', !isPet(id));
    if (isKing || isElite(id)) drawRankAccessory(ctx, 32, 22, isKing ? 'world_r' : id, '#fde047');
  } },

  // ---------------- FANTASMA / BANSHEE / REI ESPECTRAL ----------------
  ghost: { w: 96, h: 110, draw: (ctx, f, col, id) => {
    const cx = 48, sway = f === 1 ? 4 : -4;
    const isKing = id === 'b_submundo' || id === 'world_submundo';
    const isBanshee = id === 'e_banshee';
    // manto translúcido cel-shaded
    ctx.save();
    ctx.globalAlpha = 0.92;
    celPoly(ctx, [
      [cx, 16], [cx + 24, 32], [cx + 28 + sway, 92], [cx + 14 + sway, 80],
      [cx + sway, 96], [cx - 14 + sway, 80], [cx - 28 + sway, 92], [cx - 24, 32],
    ], col, { ink: INK, lw: 2.5, hiColor: shade(col, 0.35) });
    ctx.restore();
    if (isKing) {
      capsule(ctx, cx - 26, 62, cx - 32, 22, 5, '#38bdf8', INK, 2);
      drawRankAccessory(ctx, cx, 14, 'world_g', '#c084fc');
    } else if (isBanshee) {
      drawRankAccessory(ctx, cx, 14, id, '#f0abfc');
    }
    drawEye(ctx, cx - 9, 42, 4.8, 5.8, '#1e1b4b');
    drawEye(ctx, cx + 6, 42, 4.8, 5.8, '#1e1b4b');
    if (!isPet(id)) ellipse(ctx, '#1e1b4b', cx - 1, 57, 6, 7);
    else ellipse(ctx, '#f472b688', cx - 14, 49, 4, 2.5);
  } },

  // ---------------- DIABRETE / SENHOR DEMÔNIO ----------------
  imp: { w: 104, h: 112, draw: (ctx, f, col, id) => {
    const cx = 52, isLord = id === 'b_inferno' || id === 'world_inferno';
    const wy = f === 0 ? 34 : 62;
    // asas demoníacas
    celPoly(ctx, [[cx - 10, 50], [10, wy], [16, wy + 20], [cx - 8, 62]], shade(col, -0.35), { ink: INK, lw: 2.2 });
    celPoly(ctx, [[cx + 10, 50], [94, wy], [88, wy + 20], [cx + 8, 62]], shade(col, -0.35), { ink: INK, lw: 2.2 });
    // pernas e tronco
    capsule(ctx, cx - 8, 76, cx - 10, 102, 7.5, col, INK, 2);
    capsule(ctx, cx + 8, 76, cx + 10, 102, 7.5, col, INK, 2);
    roundRect(ctx, cx - 14, 48, 28, 30, 8, isLord ? '#450a0a' : col, INK, 2.4);
    if (isLord) {
      // rachaduras de lava no peito + espadão flamejante
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 5, 54); ctx.lineTo(cx, 66); ctx.lineTo(cx + 6, 56); ctx.stroke();
      celPoly(ctx, [[cx - 32, 22], [cx - 24, 22], [cx - 24, 68], [cx - 32, 68]], '#f97316', { ink: INK, lw: 2.2 });
    } else if (!isPet(id)) {
      capsule(ctx, cx - 22, 86, cx - 22, 34, 4, '#78350f', INK, 2);
      celPoly(ctx, [[cx - 28, 36], [cx - 22, 22], [cx - 16, 36]], '#cbd5e1', { ink: INK, lw: 1.8 });
    }
    // cabeça + chifres
    celPoly(ctx, [[cx - 12, 24], [cx - (isLord ? 26 : 18), 6], [cx - 6, 20]], '#fde68a', { ink: INK, lw: 2.2 });
    celPoly(ctx, [[cx + 12, 24], [cx + (isLord ? 26 : 18), 6], [cx + 6, 20]], '#fde68a', { ink: INK, lw: 2.2 });
    celEllipse(ctx, cx, 34, 17, 15, col, { ink: INK, lw: 2.4 });
    drawEye(ctx, cx - 7, 33, 4, 4, '#fde047', !isPet(id));
    drawEye(ctx, cx + 5, 33, 4, 4, '#fde047', !isPet(id));
    if (isLord) drawRankAccessory(ctx, cx, 18, 'world_d', '#f97316');
  } },

  // ---------------- HARPIA / RAINHA HARPIA ----------------
  harpy: { w: 120, h: 100, draw: (ctx, f, col, id) => {
    const cx = 60, up = f === 0, isQueen = id === 'b_ceu' || id === 'world_ceu';
    const wy = up ? 14 : 66;
    // asas emplumadas
    celPoly(ctx, [[cx - 10, 48], [10, wy], [14, wy + (up ? 28 : -16)], [cx - 8, 60]], shade(col, -0.2), { ink: INK, lw: 2.4, hiColor: '#ffffff44' });
    celPoly(ctx, [[cx + 10, 48], [110, wy], [106, wy + (up ? 28 : -16)], [cx + 8, 60]], shade(col, -0.2), { ink: INK, lw: 2.4, hiColor: '#ffffff44' });
    // garras douradas
    capsule(ctx, cx - 7, 68, cx - 9, 88, 5, '#fbbf24', INK, 1.8);
    capsule(ctx, cx + 7, 68, cx + 9, 88, 5, '#fbbf24', INK, 1.8);
    // corpo + cabeça expressiva
    celEllipse(ctx, cx, 56, 16, 18, col, { ink: INK, lw: 2.4 });
    celEllipse(ctx, cx, 31, 14, 13, '#f6c9a0', { ink: INK, lw: 2.4 });
    celPoly(ctx, [[cx - 15, 28], [cx - 10, 14], [cx + 10, 14], [cx + 15, 28], [cx + 6, 22], [cx - 6, 22]], isQueen ? '#fde047' : '#7c2d12', { ink: INK, lw: 2.2 });
    drawEye(ctx, cx - 6, 31, 3.4, 3.8, isQueen ? '#38bdf8' : '#1e1b4b', !isPet(id));
    drawEye(ctx, cx + 4, 31, 3.4, 3.8, isQueen ? '#38bdf8' : '#1e1b4b', !isPet(id));
    if (isQueen || isElite(id)) drawRankAccessory(ctx, cx, 13, isQueen ? 'world_h' : id, col);
  } },

  // ---------------- LICH / ORÁCULO / SUMO SACERDOTE ----------------
  lich: { w: 140, h: 176, scale: 1.4, draw: (ctx, f, col, id) => {
    const cx = 70, bob = f === 1 ? -5 : 0;
    const isPriest = id === 'b_templo' || id === 'daily_xp' || id === 'world_templo';
    const robe = isPriest ? '#7c2d12' : '#4c1d95';
    const trim = '#fbbf24';
    // cajado
    capsule(ctx, cx + 38, 166, cx + 38, 36 + bob, 6, '#78350f', INK, 2.2);
    if (f === 1) ellipse(ctx, `${col}55`, cx + 38, 28 + bob, 18, 18);
    celEllipse(ctx, cx + 38, 28 + bob, 11, 11, col, { ink: INK, lw: 2.4, hi: 0.5 });
    // manto flutuante
    celPoly(ctx, [[cx - 28, 166], [cx - 20, 74 + bob], [cx + 20, 74 + bob], [cx + 30, 166], [cx + 12, 154], [cx, 168], [cx - 12, 154]], robe, { ink: INK, lw: 2.8 });
    roundRect(ctx, cx - 5, 78 + bob, 10, 76, 3, trim, INK, 1.8);
    // capuz + crânio
    celPoly(ctx, [[cx - 26, 76 + bob], [cx, 14 + bob], [cx + 26, 76 + bob]], shade(robe, -0.3), { ink: INK, lw: 2.5 });
    celEllipse(ctx, cx, 54 + bob, 17, 17, '#ede9fe', { ink: INK, lw: 2.4 });
    drawEye(ctx, cx - 7, 52 + bob, 4.5, 4.5, col, true);
    drawEye(ctx, cx + 7, 52 + bob, 4.5, 4.5, col, true);
    if (isPriest) {
      // disco solar atrás da coroa
      celEllipse(ctx, cx, 24 + bob, 16, 16, '#fde047', { ink: INK, lw: 2.2 });
    } else {
      drawRankAccessory(ctx, cx, 22 + bob, 'world_l', col);
    }
  } },

  // ---------------- GUARDIÃO DO BOSQUE / ENT ANCESTRAL / HIDRA ----------------
  boss: { w: 156, h: 176, scale: 1.45, draw: (ctx, f, col, id) => {
    const cx = 78, armY = f === 1 ? -26 : 6;
    // raízes
    celPoly(ctx, [[cx - 34, 172], [cx - 18, 140], [cx - 6, 172]], '#4a2f18', { ink: INK, lw: 2.4 });
    celPoly(ctx, [[cx + 6, 172], [cx + 18, 140], [cx + 34, 172]], '#4a2f18', { ink: INK, lw: 2.4 });
    // braços de galhos
    capsule(ctx, cx - 26, 92, cx - 60, 104 + armY, 15, '#6b4423', INK, 2.6);
    capsule(ctx, cx + 26, 92, cx + 60, 104 + armY, 15, '#6b4423', INK, 2.6);
    // tronco antigo
    roundRect(ctx, cx - 30, 62, 60, 96, 16, '#6b4423', INK, 2.8);
    // olhos brilhantes e boca
    ellipse(ctx, '#fde047', cx - 12, 96, 6, 4.5);
    ellipse(ctx, '#fde047', cx + 12, 96, 6, 4.5);
    ellipse(ctx, '#ef4444', cx - 12, 96, 2.5, 2.5);
    ellipse(ctx, '#ef4444', cx + 12, 96, 2.5, 2.5);
    roundRect(ctx, cx - 15, 114, 30, 11, 4, '#1a0f0a', INK, 2);
    // copa frondosa cel-shaded + flores/runas
    celEllipse(ctx, cx - 26, 44, 28, 22, '#166534', { ink: INK, lw: 2.5 });
    celEllipse(ctx, cx + 26, 44, 28, 22, '#166534', { ink: INK, lw: 2.5 });
    celEllipse(ctx, cx, 32, 36, 26, '#15803d', { ink: INK, lw: 2.6 });
    const r = seeded(9 + id.length);
    for (let i = 0; i < 8; i++) ellipse(ctx, isBossLike(id) ? col : '#f472b6', cx - 32 + r() * 64, 18 + r() * 34, 4.5, 4.5);
  } },
};

export function buildMonsterFrames(def: MonsterDef) {
  const art = ART[def.shape] ?? ART.slime;
  const frames = [0, 1].map((f) => {
    const { c, ctx } = makeCanvas(art.w, art.h);
    art.draw(ctx, f, def.color, def.id);
    return c;
  });
  const scale = (art.scale ?? 1) * (def.spriteScale ?? 1) / 54;
  return { frames, w: art.w * scale, h: art.h * scale };
}
