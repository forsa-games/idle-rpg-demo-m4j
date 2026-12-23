// =====================================================================
//  World Boss semanal (só modo Rápido).
//  - Aberto a semana toda; reseta na SEGUNDA-FEIRA 00:00 (Brasília).
//  - Vida infinita: barras com vida crescendo ×WB_BAR_HP_GROWTH. A 1ª barra é
//    IGUAL para todos (o ranking compara dano de verdade).
//  - 2 tentativas por dia (WB_ATTEMPTS_PER_DAY), 60 s cada.
//  - Durante a semana: cada tentativa dá ouro + XP pelo avanço, e os MARCOS
//    (barras somadas na semana) dão materiais de forja e um bônus.
//  - No reset: fecha o ranking semanal (Top 1 / Top 10 / Top 50 / Participação)
//    e libera o resgate da recompensa de classificação.
// =====================================================================
import type { BiomeId, Rarity } from '../types';

/** Dia do reset (0 = domingo, 1 = segunda…). */
export const WB_RESET_WEEKDAY = 1;
export const WB_ATTEMPTS_PER_DAY = 2;
export const WB_TIME = 60;
/** 1ª barra (igual para todos) e crescimento por barra. */
export const WB_BAR1_HP = 6000;
export const WB_BAR1_ATK = 40;
export const WB_BAR_HP_GROWTH = 1.6;
export const WB_BAR_ATK_GROWTH = 1.35;
/** Tentativa: minutos de farm (ouro e XP) pela raiz das barras, até WB_MAX_MINS. */
export const WB_BAR_MINS = 2.5;
export const WB_MAX_MINS = 20;
export const wbAttemptMins = (bars: number) => Math.min(WB_MAX_MINS, WB_BAR_MINS * Math.sqrt(Math.max(0, bars)));

/** Chefe da semana: gira entre os cenários (semana nº % 10). */
const WB_ROTATION: { biome: BiomeId; name: string; color: string }[] = [
  { biome: 'inferno', name: 'Behemoth Infernal', color: '#ef4444' },
  { biome: 'neve', name: 'Wyrm Glacial', color: '#7dd3fc' },
  { biome: 'submundo', name: 'Devorador do Abismo', color: '#a78bfa' },
  { biome: 'deserto', name: 'Faraó Eterno', color: '#fbbf24' },
  { biome: 'pantano', name: 'Hidra do Brejo', color: '#84cc16' },
  { biome: 'ceu', name: 'Titã das Nuvens', color: '#f472b6' },
  { biome: 'cidade', name: 'Golem Colossal', color: '#f97316' },
  { biome: 'templo', name: 'Guardião Celeste', color: '#facc15' },
  { biome: 'esgoto', name: 'Rei Rato Supremo', color: '#a16207' },
  { biome: 'floresta', name: 'Ent Ancestral', color: '#4ade80' },
];
export const wbBossOf = (weekKey: string) => {
  const weeks = Math.floor(Date.parse(weekKey + 'T00:00:00Z') / (7 * 86_400_000));
  return WB_ROTATION[((weeks % WB_ROTATION.length) + WB_ROTATION.length) % WB_ROTATION.length];
};

/** Marcos da semana: barras SOMADAS em todas as tentativas. gold / xp = minutos de farm. */
export interface WbMilestone { bars: number; gold: number; xp: number; mats: { rarity: Rarity; n: number }[] }
export const WB_MILESTONES: WbMilestone[] = [
  { bars: 1, gold: 5, xp: 5, mats: [{ rarity: 'uncommon', n: 5 }] },
  { bars: 30, gold: 8, xp: 8, mats: [{ rarity: 'uncommon', n: 10 }] },
  { bars: 80, gold: 10, xp: 10, mats: [{ rarity: 'uncommon', n: 15 }] },
  { bars: 150, gold: 12, xp: 12, mats: [{ rarity: 'rare', n: 5 }] },
  { bars: 230, gold: 15, xp: 15, mats: [{ rarity: 'rare', n: 10 }] },
  { bars: 310, gold: 15, xp: 15, mats: [{ rarity: 'rare', n: 15 }] },
  { bars: 390, gold: 20, xp: 20, mats: [{ rarity: 'epic', n: 8 }] },
  { bars: 470, gold: 20, xp: 20, mats: [{ rarity: 'legendary', n: 5 }] },
  { bars: 550, gold: 25, xp: 25, mats: [{ rarity: 'legendary', n: 8 }, { rarity: 'mythic', n: 2 }] },
  { bars: 640, gold: 30, xp: 30, mats: [{ rarity: 'mythic', n: 4 }, { rarity: 'divine', n: 1 }] },
];

/** Recompensa de classificação (no reset). gold / xp = minutos de farm. */
export type WbTier = 'top1' | 'top10' | 'top50' | 'part';
export const WB_TIERS: Record<WbTier, { label: string; icon: string; color: string; gold: number; xp: number; mats: { rarity: Rarity; n: number }[] }> = {
  top1: { label: 'Top 1', icon: '🥇', color: '#fde047', gold: 180, xp: 180, mats: [{ rarity: 'legendary', n: 10 }, { rarity: 'epic', n: 20 }] },
  top10: { label: 'Top 10', icon: '🥈', color: '#cbd5e1', gold: 120, xp: 120, mats: [{ rarity: 'legendary', n: 4 }, { rarity: 'epic', n: 12 }] },
  top50: { label: 'Top 50', icon: '🥉', color: '#d97706', gold: 60, xp: 60, mats: [{ rarity: 'epic', n: 8 }, { rarity: 'rare', n: 10 }] },
  part: { label: 'Participação', icon: '🎖️', color: '#93c5fd', gold: 30, xp: 30, mats: [{ rarity: 'rare', n: 6 }, { rarity: 'uncommon', n: 10 }] },
};
export const tierFor = (rank: number): WbTier => (rank <= 1 ? 'top1' : rank <= 10 ? 'top10' : rank <= 50 ? 'top50' : 'part');

export const wbBarHp = (bar: number) => WB_BAR1_HP * Math.pow(WB_BAR_HP_GROWTH, bar - 1);
export const wbBarAtk = (bar: number) => WB_BAR1_ATK * Math.pow(WB_BAR_ATK_GROWTH, bar - 1);
/** Dano total para chegar ao começo da barra `bar` (soma das barras anteriores). */
export const wbDamageToBar = (bar: number) => (WB_BAR1_HP * (Math.pow(WB_BAR_HP_GROWTH, bar - 1) - 1)) / (WB_BAR_HP_GROWTH - 1);
/** Barras (com fração) que um dano total derruba numa tentativa. */
export const wbBarsFromDamage = (dmg: number) => Math.log(1 + (dmg * (WB_BAR_HP_GROWTH - 1)) / WB_BAR1_HP) / Math.log(WB_BAR_HP_GROWTH);
