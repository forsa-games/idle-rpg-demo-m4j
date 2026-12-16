// =====================================================================
//  Jornada: 4 dificuldades × 10 atos × 10 fases = 400 fases em sequência.
//  Cada fase tem um número GLOBAL (1..400): Fácil I-1 = 1 … Fácil X-10 = 100,
//  Médio I-1 = 101 … Tormento X-10 = 400. Vencer o chefe de uma fase libera a seguinte;
//  zerar o X-10 de uma dificuldade libera a próxima. Sem checkpoints: o jogador
//  escolhe qualquer fase liberada para farmar.
//  Este módulo não importa nada do jogo (talents/promotions/acts usam ele sem ciclo).
// =====================================================================
import type { PlayerSaveState } from '../types';

export const STAGES_PER_ACT = 10;
export const ACTS_PER_DIFF = 10;
export const DIFFS = [
  { id: 0, name: 'Fácil', color: '#4ade80' },
  { id: 1, name: 'Médio', color: '#facc15' },
  { id: 2, name: 'Difícil', color: '#fb923c' },
  { id: 3, name: 'Tormento', color: '#f43f5e' },
] as const;
export const STAGES_PER_DIFF = STAGES_PER_ACT * ACTS_PER_DIFF;
export const TOTAL_STAGES = STAGES_PER_DIFF * DIFFS.length;
export const TOTAL_ACTS = ACTS_PER_DIFF * DIFFS.length;

const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function roman(n: number) {
  let out = '';
  for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v; }
  return out;
}

export const clampStage = (g: number) => Math.max(1, Math.min(TOTAL_STAGES, Math.round(g) || 1));

/** Fase global → dificuldade (0..3), ato (1..10), fase (1..10) e ato global (1..40). */
export function stageInfo(g: number) {
  const i = clampStage(g) - 1;
  const diff = Math.floor(i / STAGES_PER_DIFF);
  const act = Math.floor((i % STAGES_PER_DIFF) / STAGES_PER_ACT) + 1;
  const stage = (i % STAGES_PER_ACT) + 1;
  return { g: i + 1, diff, act, stage, globalAct: diff * ACTS_PER_DIFF + act, isActBoss: stage === STAGES_PER_ACT };
}
export const stageIndex = (diff: number, act: number, stage: number) => diff * STAGES_PER_DIFF + (act - 1) * STAGES_PER_ACT + stage;
/** 1ª fase / fase do chefe de um ato global (1..40). */
export const actFirstStage = (globalAct: number) => (globalAct - 1) * STAGES_PER_ACT + 1;
export const actBossStage = (globalAct: number) => globalAct * STAGES_PER_ACT;

export const diffName = (d: number) => DIFFS[Math.max(0, Math.min(DIFFS.length - 1, d))].name;
export const diffColor = (d: number) => DIFFS[Math.max(0, Math.min(DIFFS.length - 1, d))].color;
/** "III-4" */
export const stageShort = (g: number) => { const s = stageInfo(g); return `${roman(s.act)}-${s.stage}`; };
/** "Médio III-4" */
export const stageCompact = (g: number) => `${diffName(stageInfo(g).diff)} ${stageShort(g)}`;
/** "Médio · Ato III · Fase 4" */
export const stageLabel = (g: number) => { const s = stageInfo(g); return `${diffName(s.diff)} · Ato ${roman(s.act)} · Fase ${s.stage}`; };
/** Ato global (1..40) → "Médio · Ato III" */
export const globalActLabel = (a: number) => {
  const d = Math.floor((Math.max(1, a) - 1) / ACTS_PER_DIFF);
  return `${diffName(d)} · Ato ${roman(((Math.max(1, a) - 1) % ACTS_PER_DIFF) + 1)}`;
};

/** Já venceu o chefe da fase g? */
export const stageCleared = (save: PlayerSaveState, g: number) => (save.acts[g]?.clears ?? 0) > 0;
/** Fase mais avançada liberada (a seguinte à última vencida em sequência). */
export function maxStage(save: PlayerSaveState) {
  let g = 1;
  while (g < TOTAL_STAGES && stageCleared(save, g)) g++;
  return g;
}
export const isStageUnlocked = (save: PlayerSaveState, g: number) => g >= 1 && g <= maxStage(save);
/** Ato global alcançado (o da fase mais avançada liberada): base dos desbloqueios "Ato N". */
export const globalActReached = (save: PlayerSaveState) => stageInfo(maxStage(save)).globalAct;
/** Atos concluídos = chefes de ato (fase 10) vencidos, somando as dificuldades (0..40). */
export function actsCleared(save: PlayerSaveState) {
  let n = 0;
  for (let a = 1; a <= TOTAL_ACTS; a++) if (stageCleared(save, actBossStage(a))) n++;
  return n;
}
/** Dificuldades liberadas (0 = só Fácil). */
export const diffUnlocked = (save: PlayerSaveState, d: number) => d === 0 || stageCleared(save, d * STAGES_PER_DIFF);

/**
 * Posição na escala de dificuldade "contínua" (a mesma dos antigos Atos): monstros, chefes, XP, ouro
 * e drops saem daqui, então cada fase (e cada dificuldade) paga um pouco mais que a anterior, sem
 * paredes de ato. Curva por trechos, calibrada no simulador depois do playtest (XP 8,5×, sem trilhas de
 * economia, monstros 2,2× mais fortes, 15 promoções): Fácil ~7–9 h · Difícil I ~50–85 h ·
 * Éter (Nv 260 + Tormento V) ~250–280 h para Arqueiro/Espadachim (o Mago ainda chega bem antes, ~100 h).
 */
export const POS_KNOTS: [number, number][] = [[1, 1], [101, 4.1], [201, 9.5], [301, 11.5], [341, 12.3], [400, 14]];
export function stagePos(gIn: number) {
  const g = Math.max(1, Math.min(TOTAL_STAGES, gIn));
  for (let i = 1; i < POS_KNOTS.length; i++) {
    const [g0, p0] = POS_KNOTS[i - 1], [g1, p1] = POS_KNOTS[i];
    if (g <= g1) return p0 + ((g - g0) * (p1 - p0)) / (g1 - g0);
  }
  return POS_KNOTS[POS_KNOTS.length - 1][1];
}
/** Inverso de stagePos (para converter saves, itens e bots). */
export function posToStage(pos: number) {
  for (let i = 1; i < POS_KNOTS.length; i++) {
    const [g0, p0] = POS_KNOTS[i - 1], [g1, p1] = POS_KNOTS[i];
    if (pos <= p1) return clampStage(g0 + ((Math.max(p0, pos) - p0) * (g1 - g0)) / (p1 - p0));
  }
  return TOTAL_STAGES;
}
/** Nível interno dos monstros numa posição (base de XP, ouro e nível dos itens). */
export const posLevel = (pos: number) => 1 + (pos - 1) * 10;
