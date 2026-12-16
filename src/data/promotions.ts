// =====================================================================
//  Promoções (ranks): desafio de chefe CRONOMETRADO (estilo Slayer Legend).
//  Cada rank exige um nível mínimo e libera um desafio: derrotar o chefe da
//  promoção em PROMO_TIME segundos. Vencer = sobe de rank e ganha um
//  multiplicador PERMANENTE de ATQ / ATQ Mág. e Vida. Perder ou acabar o
//  tempo = volta para a run de onde saiu, sem punição (pode tentar de novo).
//  O chefe do desafio usa a força do chefe do ato global `act` (vida reduzida por
//  PROMO_HP para caber no tempo). `act` foi escolhido pela simulação do modo
//  Rápido: no nível exigido, o Mago (a classe de menor Poder) chega com
//  ~120% do recomendado (recalibrado com os tetos de atributo/upgrade/pet).
// =====================================================================
import { actDef, BOSS_REC_K } from './acts';
import { actBossStage, globalActLabel, globalActReached } from './stages';
import { CP_SCALE, mitigation } from '../engine/stats';
import type { MonsterDef, PlayerSaveState } from '../types';

export interface PromotionDef {
  rank: number;       // 1..N (0 = sem promoção)
  name: string;
  icon: string;
  color: string;
  level: number;      // nível mínimo para desafiar
  act: number;        // ato GLOBAL exigido (1..40: Fácil I..X, Médio I..X, Difícil I..X, Tormento I..X)
  /** força do chefe do desafio (× o chefe comum do ato). Calibrado no simulador para o jogador chegar com ~130% do recomendado. */
  trialK: number;
}

/**
 * 15 ranks (playtest: mais ranks; o nível exigido fica perto do nível com que a classe que sobe de nível
 * mais devagar chega naquele ato — tirado do simulador com XP 8,5×, então o ato é o que costuma travar). Nomes 11+ provisórios. O Éter continua sendo o último.
 * Adamante/Astral/Celestial liberam 1–2 atos ANTES dos muros do Difícil (VII e X): sem isso a classe que trava
 * no muro não chegava ao ato do desafio, e sem a promoção não passava do muro.
 */
export const PROMOTIONS: PromotionDef[] = [
  { rank: 1, name: 'Ferro', icon: '⚙️', color: '#a8a29e', level: 15, act: 1, trialK: 1.0 },
  { rank: 2, name: 'Bronze', icon: '🥉', color: '#d97706', level: 35, act: 3, trialK: 1.17 },
  { rank: 3, name: 'Prata', icon: '🥈', color: '#cbd5e1', level: 55, act: 5, trialK: 1.15 },
  { rank: 4, name: 'Ouro', icon: '🥇', color: '#facc15', level: 75, act: 7, trialK: 1.09 },
  { rank: 5, name: 'Platina', icon: '💠', color: '#67e8f9', level: 95, act: 9, trialK: 1.65 },
  { rank: 6, name: 'Esmeralda', icon: '💚', color: '#34d399', level: 115, act: 11, trialK: 1.71 },
  { rank: 7, name: 'Safira', icon: '🔹', color: '#60a5fa', level: 130, act: 13, trialK: 1.37 },
  { rank: 8, name: 'Rubi', icon: '♦️', color: '#f87171', level: 140, act: 15, trialK: 2.08 },
  { rank: 9, name: 'Diamante', icon: '💎', color: '#93c5fd', level: 155, act: 17, trialK: 1.58 },
  { rank: 10, name: 'Mithril', icon: '🔷', color: '#818cf8', level: 170, act: 19, trialK: 1.39 },
  { rank: 11, name: 'Oricalco', icon: '🟠', color: '#fb923c', level: 195, act: 22, trialK: 2.26 },
  { rank: 12, name: 'Adamante', icon: '🛡️', color: '#f472b6', level: 210, act: 24, trialK: 2.7 },
  { rank: 13, name: 'Astral', icon: '✴️', color: '#a78bfa', level: 225, act: 26, trialK: 3.33 },
  { rank: 14, name: 'Celestial', icon: '☀️', color: '#fde68a', level: 240, act: 29, trialK: 3.12 },
  { rank: 15, name: 'Éter', icon: '🌌', color: '#c084fc', level: 260, act: 35, trialK: 2.15 },
];
export const MAX_PROMOTION = PROMOTIONS.length;

/** Segundos para derrotar o chefe da promoção. */
export const PROMO_TIME = 30;
/** Vida e ataque do chefe do desafio em relação ao chefe normal do ato. */
export const PROMO_HP = 0.3;
export const PROMO_ATK = 1;
/** Bônus permanente por rank (multiplica ATQ, ATQ Mág. e Vida). */
/** Salto de cada rank (crescente): Ferro ×1,36 … Éter ×1,66 — o total (~×450) é o mesmo dos antigos 10 ranks. */
export const PROMO_MULTS = Array.from({ length: 15 }, (_, i) => +(1.36 + (0.3 * i) / 14).toFixed(3));
/** salto do próximo rank (compatibilidade com a UI) */
export const PROMO_MULT = PROMO_MULTS[0];
/**
 * Calibração do Poder recomendado do desafio pela simulação (o tempo-limite pesa mais que a conta
 * de "duelo"): sem ela, as derrotas iam até 1,5–1,7x e as vitórias começavam em 1,45x.
 * Com 1,5 → 100% ≈ 50% de chance de vencer dentro do tempo.
 */
export const PROMO_REC_K = 1.5;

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

/** Status do chefe do desafio. */
export function trialBoss(p: PromotionDef): { def: MonsterDef; hp: number; atk: number; armor: number; level: number } {
  // força de um chefe "comum" no ponto do chefe desse ato (sem o bônus de chefe de ato da fase 10)
  const a = actDef(actBossStage(p.act));
  const bp = a.refBoss;
  return { def: a.boss, hp: a.boss.hp * bp.hp * PROMO_HP * p.trialK, atk: a.boss.atk * bp.atk * PROMO_ATK * p.trialK, armor: a.boss.def * bp.def, level: a.levelRange[1] };
}

/** Poder recomendado para o desafio (mesma escala do Poder do jogador). */
/**
 * O desafio tem tempo (PROMO_TIME): nos ranks altos o chefe tem mais vida em relação ao dano e o tempo
 * pesa mais que a conta de "duelo". Medido no simulador: a 1ª vitória vinha a ~100–125% (ranks 1–5) e
 * a ~150–175% (ranks 9+) do recomendado antigo — este fator deixa 100% ≈ 50% de chance em todos.
 */
const PROMO_TIME_K = (rank: number) => (rank <= 5 ? 1 : Math.min(1.6, 1 + 0.15 * (rank - 5)));
export function trialPower(p: PromotionDef) {
  const b = trialBoss(p);
  const ehp = b.hp / mitigation(b.armor);
  const dps = b.atk * b.def.atkSpeed * 1.12;
  return Math.round(Math.sqrt(ehp * dps) * CP_SCALE * BOSS_REC_K * PROMO_REC_K * PROMO_TIME_K(p.rank));
}
