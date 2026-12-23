// =====================================================================
//  Ritmo do jogo: o cronograma-alvo e as curvas que saem dele.
//  Tudo aqui é por FASE (1..400) e não importa nada do jogo.
//
//  Como o balanceamento funciona
//  1. TARGET_HOURS diz em quantas horas de jogo ativo cada ato deve ser vencido.
//  2. scripts/econ.ts joga esse cronograma (sem combate) e mede a força do personagem em cada ato.
//  3. scripts/curve.ts acha, no combate de verdade, a força dos inimigos que essa força vence; scripts/curvefit.py
//     junta as 3 classes e escreve data/curve.ts (inimigos, Poder recomendado, promoções, XP por nível, ajuste de classe).
//  4. scripts/sim.ts joga do zero, com combate, e confirma as horas.
//  Para deixar o jogo mais lento ou mais rápido: mude TARGET_HOURS e refaça os passos 2–4.
// =====================================================================

import { CURVE, XP_KNOTS } from './curve';

/** Horas (jogo aberto, sem bosses diários nem offline) no fim de cada dificuldade. */
export const DIFF_HOURS = [70, 250, 700, 1500];
/** Horas acumuladas ao vencer o ato global `a` (0..40). O Ato I do Fácil leva ~40 min. */
export function targetHours(a: number): number {
  if (a <= 0) return 0;
  if (a <= 10) return DIFF_HOURS[0] * Math.pow(a / 10, 2);
  const d = Math.min(3, Math.floor((a - 1e-9) / 10)), x = (a - d * 10) / 10;
  const span = DIFF_HOURS[d] - DIFF_HOURS[d - 1];
  // cada ato demora um pouco mais que o anterior (do 1º ao 10º: ~0,72× a ~1,28× da média)
  return DIFF_HOURS[d - 1] + span * (0.72 * x + 0.28 * x * x);
}

/** Nível esperado ao vencer o ato global `a` (0..40): Fácil 100 · Médio 190 · Difícil 290 · Tormento 410. */
export function targetLevel(a: number): number {
  if (a <= 1) return 1 + 17 * Math.max(0, a);
  if (a <= 10) return 18 + (82 * (a - 1)) / 9;
  return a <= 20 ? 100 + 9 * (a - 10) : a <= 30 ? 190 + 10 * (a - 20) : 290 + 12 * (a - 30);
}

/** Interpolação linear numa tabela [x, y]; fora dela, o valor da ponta. */
export function lerpTable(t: [number, number][], x: number): number {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    const [x1, y1] = t[i], [x0, y0] = t[i - 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return t[t.length - 1][1];
}

// ---------- recompensas por abate ----------
/** Ouro e XP por abate crescem isto por fase: fase mais alta sempre rende mais por hora. */
export const GOLD_GROWTH = 0.033;
export const XP_GROWTH = 0.015;
/** × o ouro / XP da definição do monstro, na fase 1. */
export const KILL_GOLD = 8.1;
export const KILL_XP = 4.6;
export const goldScale = (g: number) => Math.exp(GOLD_GROWTH * (Math.max(1, g) - 1));
export const xpScale = (g: number) => Math.exp(XP_GROWTH * (Math.max(1, g) - 1));

/**
 * Ouro e XP que 1 minuto de farm rende na fase 1 (medido em scripts/econ.ts, sem bônus). É a moeda comum
 * dos custos e das recompensas fora da jornada: "15 minutos de farm" vale o mesmo no Ato I e no Tormento.
 */
export const GOLD_PER_MIN = 1000;
export const XP_PER_MIN = 920;
export const farmGold = (g: number, mins: number) => Math.round(GOLD_PER_MIN * mins * goldScale(g));
export const farmXp = (g: number, mins: number) => Math.round(XP_PER_MIN * mins * xpScale(g));

// ---------- itens ----------
/**
 * Crescimento dos status pelo nível do item (= a fase em que ele caiu, 1..400). Sobe rápido no começo e
 * nunca para: um item 100 fases mais novo vale ×3 no Fácil→Médio e ×2 no Tormento. A mesma conta está no
 * banco (market_stat_cap): se mudar aqui, mude lá.
 */
export const itemGrowth = (itemLevel: number) => (1 + 0.12 * (itemLevel - 1)) * Math.exp(0.004 * (itemLevel - 1));

/** Acelerador do simulador (1 no jogo): multiplica todas as recompensas para simular 1.500 h em menos tempo. */
export const SIM = { k: 1 };

// ---------- força dos inimigos ----------
/** × a vida e o ataque da definição do monstro, na fase `g` (1..400): inimigo comum, chefe da fase e chefe do ato. */
export function enemyCurve(g: number) {
  const at = (a: number, k: number) => Math.exp(lerpTable(CURVE.map((c) => [c[0], c[k]] as [number, number]), a));
  const a = 1 + (g - 1) / 10, end = Math.floor((g - 1) / 10) + 2; // o chefe do ato mede o jogador que vai entrar no próximo
  return { hp: at(a, 1), atk: at(a, 2), boss: { hp: at(a, 3), atk: at(a, 4) }, actBoss: { hp: at(end, 5), atk: at(end, 6) } };
}

// ---------- nível ----------
export function xpForLevel(level: number): number {
  const K = XP_KNOTS, x = Math.log(Math.max(1, level));
  let i = 1;
  while (i < K.length - 1 && level > K[i][0]) i++;
  const [l0, y0] = K[i - 1], [l1, y1] = K[i];
  const f = (x - Math.log(l0)) / (Math.log(l1) - Math.log(l0));
  return Math.round(Math.exp(Math.log(y0) + f * (Math.log(y1) - Math.log(y0)))); // depois do último ponto segue a mesma inclinação
}
