import { priceMult } from './talents';
// =====================================================================
//  Atos: o NÚMERO do ato (1, 2, 3, ...) define a dificuldade e as
//  recompensas; cada ato tem um CENÁRIO fixo (biomeForAct), em ordem.
// =====================================================================
import type { ActDef, ActProgress, BiomeId, CheckpointPct, PlayerSaveState, Rarity, StartPoint } from '../types';
import { BIOME_BY_ID, biomeForAct } from './biomes';

const ROMAN: [number, string][] = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function roman(n: number) {
  let out = '';
  for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v; }
  return out;
}
export const actShort = (n: number) => `Ato ${roman(n)}`;

type DropTable = Record<Rarity, number>;
/** Tabelas rígidas por número do ato (anti-gamba: sem fusão, raridade só por drop/craft). */
function dropsFor(n: number): ActDef['drops'] {
  const T = (common: number, uncommon: number, rare: number, epic: number, legendary: number): DropTable => ({ common, uncommon, rare, epic, legendary });
  // Raro/Épico/Lendário são raros de verdade: a forja é o caminho garantido.
  if (n <= 1) return { early: T(88, 12, 0, 0, 0), late: T(80, 19, 0.97, 0.03, 0), lateFrom: 80, boss: T(10, 52, 35, 3, 0) };
  if (n === 2) return { early: T(70, 28.5, 1.5, 0, 0), late: T(45, 48, 6.5, 0.45, 0.05), lateFrom: 80, boss: T(0, 35, 55, 9, 1) };
  if (n <= 5) return { early: T(40, 52, 7.5, 0.5, 0), late: T(15, 62, 20, 2.7, 0.3), lateFrom: 80, boss: T(0, 15, 60, 22, 3) };
  return { early: T(10, 62, 24, 3.6, 0.4), late: T(0, 50, 40, 8.5, 1.5), lateFrom: 80, boss: T(0, 0, 45, 45, 10) };
}

const cache = new Map<string, ActDef>();
/** Monta o Ato `n` com o cenário sorteado `biome`. */
export function actDef(n: number, biome: BiomeId = biomeForAct(n)): ActDef {
  const key = `${n}|${biome}`;
  let a = cache.get(key);
  if (a) return a;
  const b = BIOME_BY_ID[biome] ?? BIOME_BY_ID.floresta;
  a = {
    id: n, short: actShort(n), name: `${actShort(n)} — ${b.name}`, townName: b.townName, length: 600,
    bossName: b.boss.name, boss: b.boss, monsters: b.monsters, elites: b.elites, biome: b.id, theme: b.theme,
    levelRange: [1 + (n - 1) * 10, 10 + (n - 1) * 10],
    power: { hp: 1 + (n - 1) * 1.8, atk: 1 + (n - 1) * 1.05 },
    bossPower: { hp: Math.pow(n, 3.3), atk: Math.pow(n, 2.5), def: 1 + (n - 1) * 1.2, reward: Math.pow(n, 1.5) }, // recompensa do chefe: antes n^2,6 (Ato 4 = ×37), agora n^1,5 (Ato 4 = ×8)
    goldMult: 1 + (n - 1) * 0.5, // avançar de ato dá um salto real de ouro/minuto
    drops: dropsFor(n),
  };
  cache.set(key, a);
  return a;
}

/**
 * Nível de PODER do monstro/item (escala interna: +10 por ato). É o que define força,
 * recompensas e nível do item. Para o jogador, mostramos o nível alinhado (shownLevel).
 */
export const actLevelAt = (act: ActDef, pct: number) =>
  act.levelRange[0] + (Math.min(100, Math.max(0, pct)) / 100) * (act.levelRange[1] - act.levelRange[0]);

/**
 * Nível exibido, alinhado com o ritmo do personagem (+5 por ato):
 * Ato 1 = Nv 1–5, Ato 10 = Nv 46–50, Ato 20 = Nv 96–100. Vale para monstros e itens.
 */
export const shownLevel = (power: number) => Math.max(1, Math.ceil(power / 2));
export const shownRange = (act: ActDef): [number, number] => [shownLevel(act.levelRange[0]), shownLevel(act.levelRange[1])];

export const emptyProgress = (actId: number): ActProgress =>
  ({ actId, checkpointsUnlocked: [], bestProgress: 0, cleared: false, clears: 0 });

/** progresso do ato (cria vazio se ainda não existir) */
export function actProgress(save: PlayerSaveState, actId = save.currentAct): ActProgress {
  return save.acts[actId] ?? (save.acts[actId] = emptyProgress(actId));
}

/** Maior ato liberado: o seguinte ao último chefe vencido em sequência. */
export function maxUnlockedAct(save: PlayerSaveState) {
  let n = 1;
  while ((save.acts[n]?.clears ?? 0) > 0) n++;
  return n;
}
export const isActUnlocked = (save: PlayerSaveState, actId: number) => actId >= 1 && actId <= maxUnlockedAct(save);

/**
 * Preço em ouro para recomeçar num ponto da jornada. Só o início do Ato I é grátis.
 * O preço cresce com a distância total percorrida (Ato I 20% < ... < Ato II início < ...).
 */
export const CHECKPOINT_COST_K = 0.2; // mais barato: o ouro agora também compra atributos
export function checkpointCost(act: ActDef | number, start: StartPoint | CheckpointPct, save?: PlayerSaveState): number {
  const n = typeof act === 'number' ? act : act.id;
  const g = (n - 1) * 100 + start; // posição global na jornada
  if (g === 0) return 0;
  return Math.round(CHECKPOINT_COST_K * Math.pow(g, 1.6) * priceMult(save));
}

/** Um ponto de partida está liberado? (ato liberado + checkpoint alcançado; início do ato sempre) */
export const isPointUnlocked = (save: PlayerSaveState, actId: number, start: StartPoint) =>
  isActUnlocked(save, actId) && (start === 0 || actProgress(save, actId).checkpointsUnlocked.includes(start));
