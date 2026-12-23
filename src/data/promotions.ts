// =====================================================================
//  Promoções (ranks): desafio de chefe CRONOMETRADO (estilo Slayer Legend).
//  Cada rank exige um nível mínimo e libera um desafio: derrotar o chefe da
//  promoção em PROMO_TIME segundos. Vencer = sobe de rank e ganha um
//  multiplicador PERMANENTE de ATQ / ATQ Mág. e Vida. Perder ou acabar o
//  tempo = volta para a run de onde saiu, sem punição (pode tentar de novo).
// =====================================================================
import { actDef } from './acts';
import { PROMO_BOSS } from './curve';
import { bossDefMul } from './monsters';
import { actBossStage, globalActLabel, globalActReached } from './stages';
import type { BaseClassId, MonsterDef, PlayerSaveState } from '../types';

export interface PromotionDef {
  rank: number;       // 1..N (0 = sem promoção)
  name: string;
  icon: string;
  color: string;
  level: number;      // nível mínimo para desafiar
  act: number;        // ato GLOBAL exigido (1..40: Fácil I..X, Médio I..X, Difícil I..X, Tormento I..X)
}

/**
 * 15 ranks espalhados pela jornada inteira: 5 no Fácil, 4 no Médio, 3 no Difícil e 3 no Tormento. O nível exigido fica
 * ~8% abaixo do nível com que se chega ao ato (pace.ts): quem trava é o ato, nunca a espera por nível.
 * A força do desafio é medida em scripts/curve.ts: vence quem está no meio do ato exigido.
 */
export const PROMOTIONS: PromotionDef[] = [
  { rank: 1, name: 'Ferro', icon: '⚙️', color: '#a8a29e', level: 12, act: 1 },
  { rank: 2, name: 'Bronze', icon: '🥉', color: '#d97706', level: 28, act: 3 },
  { rank: 3, name: 'Prata', icon: '🥈', color: '#cbd5e1', level: 45, act: 5 },
  { rank: 4, name: 'Ouro', icon: '🥇', color: '#facc15', level: 62, act: 7 },
  { rank: 5, name: 'Platina', icon: '💠', color: '#67e8f9', level: 79, act: 9 },
  { rank: 6, name: 'Esmeralda', icon: '💚', color: '#34d399', level: 104, act: 12 },
  { rank: 7, name: 'Safira', icon: '🔹', color: '#60a5fa', level: 120, act: 14 },
  { rank: 8, name: 'Rubi', icon: '♦️', color: '#f87171', level: 145, act: 17 },
  { rank: 9, name: 'Diamante', icon: '💎', color: '#93c5fd', level: 170, act: 20 },
  { rank: 10, name: 'Mithril', icon: '🔷', color: '#818cf8', level: 195, act: 23 },
  { rank: 11, name: 'Oricalco', icon: '🟠', color: '#fb923c', level: 215, act: 25 },
  { rank: 12, name: 'Adamante', icon: '🛡️', color: '#f472b6', level: 248, act: 29 },
  { rank: 13, name: 'Astral', icon: '✴️', color: '#a78bfa', level: 278, act: 32 },
  { rank: 14, name: 'Celestial', icon: '☀️', color: '#fde68a', level: 308, act: 35 },
  { rank: 15, name: 'Éter', icon: '🌌', color: '#c084fc', level: 338, act: 38 },
];
export const MAX_PROMOTION = PROMOTIONS.length;

/** Segundos para derrotar o chefe da promoção. */
export const PROMO_TIME = 30;
/** Bônus permanente por rank (multiplica ATQ, ATQ Mág. e Vida): Ferro ×1,18 … Éter ×1,34 (total ~×34). */
export const PROMO_MULTS = Array.from({ length: 15 }, (_, i) => +(1.18 + (0.16 * i) / 14).toFixed(3));
/** salto do próximo rank (compatibilidade com a UI) */
export const PROMO_MULT = PROMO_MULTS[0];
export const promotionRank = (save: PlayerSaveState) => save.promotionRank ?? 0;
export const currentPromotion = (save: PlayerSaveState) => PROMOTIONS[promotionRank(save) - 1] ?? null;
export const nextPromotion = (save: PlayerSaveState) => PROMOTIONS[promotionRank(save)] ?? null;
/** Multiplicador total (ATQ / ATQ Mág. / Vida) do rank atual. */
export const promotionMult = (rank: number) => PROMO_MULTS.slice(0, Math.max(0, rank)).reduce((a, b) => a * b, 1);
/** Salto do rank `rank` (1..10). */
export const promoStep = (rank: number) => PROMO_MULTS[rank - 1] ?? 1;
export const canChallenge = (save: PlayerSaveState) => { const n = nextPromotion(save); return !!n && save.level >= n.level && globalActReached(save) >= n.act; };
/** "Médio · Ato III" */
export const promoActLabel = (p: PromotionDef) => globalActLabel(p.act);

/** Status do chefe do desafio (vida e ataque medidos no simulador: data/curve.ts → PROMO_BOSS). */
export function trialBoss(p: PromotionDef): { def: MonsterDef; hp: number; atk: number; armor: number; level: number } {
  const g = actBossStage(p.act), a = actDef(g), [hp, atk] = PROMO_BOSS[p.rank - 1];
  return { def: a.boss, hp: a.boss.hp * Math.exp(hp), atk: a.boss.atk * Math.exp(atk), armor: a.boss.def * bossDefMul(g), level: g };
}

/** Poder recomendado para o desafio (~50% de vitória dentro do tempo), por classe ou na média das três. */
export function trialPower(p: PromotionDef, base?: BaseClassId) {
  const r = PROMO_BOSS[p.rank - 1].slice(2);
  return Math.round(Math.exp(base ? r[['swordsman', 'mage', 'archer'].indexOf(base)] : (r[0] + r[1] + r[2]) / 3));
}
