// =====================================================================
//  Bosses Diários (só modo Rápido): 2 bosses independentes, reset diário.
//  - Ouro: recompensa SÓ ouro. XP: recompensa SÓ XP.
//  - Vida infinita: cada barra zerada abre a próxima (xN), com mais vida e ataque.
//  - Luta cronometrada (DAILY_TIME). Ao acabar o tempo ou cair, você recebe o
//    que acumulou e volta para a run de onde saiu (sem perder nada).
//  - Força da 1ª barra: chefe do ATO MAIS AVANÇADO que você liberou (vida reduzida),
//    então o boss acompanha a sua progressão.
// =====================================================================
import type { BiomeId } from '../types';

export type DailyKind = 'gold' | 'xp';

export interface DailyBossDef {
  kind: DailyKind;
  name: string;
  icon: string;
  color: string;
  /** cenário/visual do chefe */
  biome: BiomeId;
  desc: string;
}

export const DAILY_BOSSES: Record<DailyKind, DailyBossDef> = {
  gold: { kind: 'gold', name: 'Colosso Dourado', icon: '💰', color: '#facc15', biome: 'deserto', desc: 'Só dá OURO. Quanto mais barras você tirar, mais ouro.' },
  xp: { kind: 'xp', name: 'Oráculo Ancestral', icon: '📚', color: '#a78bfa', biome: 'templo', desc: 'Só dá XP. Quanto mais barras você tirar, mais experiência.' },
};
export const DAILY_KINDS: DailyKind[] = ['gold', 'xp'];

/** Duração da luta (s). */
export const DAILY_TIME = 60;
/** Tentativas por boss por dia. */
export const DAILY_ATTEMPTS = 3;
/** 1ª barra: vida e ataque em relação ao chefe de referência do seu ato mais avançado (~4–6 barras para quem está no Poder do próprio ato). */
export const DAILY_BAR1_HP = 0.25;
export const DAILY_BAR1_ATK = 0.4;
/** Crescimento por barra. */
export const BAR_HP_GROWTH = 1.25;
export const BAR_ATK_GROWTH = 1.15;
/** Cada barra vale um pouco mais que a anterior (recompensa). */
export const BAR_REWARD_GROWTH = 1.15;
/** Cada unidade (ver barUnits) vale estes minutos de farm; uma tentativa dá no máximo DAILY_MAX_MINS. */
export const DAILY_UNIT_MINS = 1.6;
export const DAILY_MAX_MINS = 20;
export const dailyMins = (units: number) => Math.min(DAILY_MAX_MINS, units * DAILY_UNIT_MINS);

/**
 * Unidades de recompensa de uma tentativa: barras inteiras (cada uma vale ×1,25 a anterior)
 * + a fração de vida tirada da barra em que você parou.
 */
export function barUnits(barsBroken: number, partial: number) {
  let u = 0;
  for (let i = 0; i < barsBroken; i++) u += Math.pow(BAR_REWARD_GROWTH, i);
  return u + Math.max(0, Math.min(1, partial)) * Math.pow(BAR_REWARD_GROWTH, barsBroken);
}
