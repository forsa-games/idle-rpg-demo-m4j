// Definição dos Atos: monstros, chefe, faixa de nível, drops (anti-gamba por ato) e tema visual.
import type { ActDef, ActProgress, CheckpointPct, PlayerSaveState, StartPoint } from '../types';
import { ACT1_BOSS, ACT1_MONSTERS, ACT2_BOSS, ACT2_MONSTERS, ACT3_BOSS, ACT3_MONSTERS } from './monsters';

export const ACTS: ActDef[] = [
  {
    id: 1, short: 'Ato I', name: 'Ato I — Bosque Sombrio', townName: 'Vila Aurora', length: 600,
    bossName: ACT1_BOSS.name, boss: ACT1_BOSS, monsters: ACT1_MONSTERS, levelRange: [1, 10], power: { hp: 1, atk: 1 },
    drops: {
      // regra do protótipo: 0–79% só normal/common; 80%+ libera rare 5%; epic/legendary mínimos ou no boss
      early: { normal: 70, common: 30, rare: 0, epic: 0, legendary: 0 },
      late: { normal: 59.65, common: 35, rare: 5, epic: 0.3, legendary: 0.05 },
      lateFrom: 80,
      boss: { normal: 0, common: 0, rare: 70, epic: 25, legendary: 5 },
    },
    theme: {
      ground: 'grass', tints: ['#ffffff', '#dcebc8', '#c2d6ab', '#aeb894', '#a39586'], arenaTint: '#8a7070', pathTint: '#ffffff',
      trees: [['oak', 'pine'], ['pineDark', 'pineDark', 'pine'], ['deadTree', 'deadTree', 'pineDark']],
      smalls: ['tuft', 'flowers', 'rock', 'bush', 'mushroom'],
      sky: ['#24183f', '#6a4a8c', '#e48a72', '#ffd49a'], fog: '#c9909c', mountains: ['#7d5f96', '#5b4677'],
    },
  },
  {
    id: 2, short: 'Ato II', name: 'Ato II — Pântano Maldito', townName: 'Acampamento do Brejo', length: 600,
    bossName: ACT2_BOSS.name, boss: ACT2_BOSS, monsters: ACT2_MONSTERS, levelRange: [11, 20], power: { hp: 2.8, atk: 2.0 },
    drops: {
      early: { normal: 35, common: 55, rare: 9.5, epic: 0.5, legendary: 0 },
      late: { normal: 0, common: 60, rare: 35, epic: 4.5, legendary: 0.5 },
      lateFrom: 80,
      boss: { normal: 0, common: 0, rare: 30, epic: 55, legendary: 15 },
    },
    theme: {
      ground: 'grass', tints: ['#a9c08f', '#93ab80', '#7f9772', '#6f8466', '#5f6e5c'], arenaTint: '#4a3f55', pathTint: '#8a8a66',
      trees: [['swampTree', 'deadTree'], ['swampTree', 'deadTree', 'deadTree'], ['deadTree', 'swampTree']],
      smalls: ['reeds', 'reeds', 'mushroom', 'rock', 'tuft'],
      sky: ['#121a26', '#2f3d4f', '#5f7a6a', '#b4cf9e'], fog: '#7d9a86', mountains: ['#41566a', '#2c3b4a'],
    },
  },
  {
    id: 3, short: 'Ato III', name: 'Ato III — Picos Gélidos', townName: 'Forte Glacial', length: 600,
    bossName: ACT3_BOSS.name, boss: ACT3_BOSS, monsters: ACT3_MONSTERS, levelRange: [21, 32], power: { hp: 4.5, atk: 3 },
    drops: {
      early: { normal: 0, common: 55, rare: 38, epic: 6.5, legendary: 0.5 },
      late: { normal: 0, common: 30, rare: 50, epic: 17, legendary: 3 },
      lateFrom: 80,
      boss: { normal: 0, common: 0, rare: 0, epic: 65, legendary: 35 },
    },
    theme: {
      ground: 'snow', tints: ['#ffffff', '#f1f5ff', '#e4ecfb', '#d6e1f5', '#c6d2ea'], arenaTint: '#9fb2cf', pathTint: '#b9c6d8',
      trees: [['snowPine', 'snowPine', 'pineDark'], ['snowPine'], ['snowPine', 'deadTree']],
      smalls: ['iceCrystal', 'rock', 'iceCrystal', 'tuft'],
      sky: ['#13223f', '#3d5a8a', '#9cc3e6', '#eef6ff'], fog: '#c3d6ea', mountains: ['#8fa8cc', '#6b84aa'],
    },
  },
];

export const ACT_BY_ID = Object.fromEntries(ACTS.map((a) => [a.id, a])) as Record<number, ActDef>;
export const actDef = (id: number) => ACT_BY_ID[id] ?? ACTS[0];

/** nível do monstro conforme o progresso dentro do ato */
export const actLevelAt = (act: ActDef, pct: number) =>
  act.levelRange[0] + (Math.min(100, Math.max(0, pct)) / 100) * (act.levelRange[1] - act.levelRange[0]);

export const emptyProgress = (actId: number): ActProgress =>
  ({ actId, checkpointsUnlocked: [], bestProgress: 0, cleared: false, clears: 0 });

/** progresso do ato (cria vazio se ainda não existir) */
export function actProgress(save: PlayerSaveState, actId = save.currentAct): ActProgress {
  return save.acts[actId] ?? (save.acts[actId] = emptyProgress(actId));
}

export const isActUnlocked = (save: PlayerSaveState, actId: number) =>
  actId === 1 || (save.acts[actId - 1]?.clears ?? 0) > 0;

/**
 * Preço em ouro para recomeçar num ponto da jornada. Só o início do Ato I é grátis.
 * O preço cresce com a distância total percorrida: Ato I 20% < ... < Ato II início < ... < Ato III 80%.
 */
export const CHECKPOINT_COST_K = 0.4;
export function checkpointCost(act: ActDef, start: StartPoint | CheckpointPct): number {
  const g = (act.id - 1) * 100 + start; // posição global na jornada (0..300)
  if (g === 0) return 0;
  return Math.round(CHECKPOINT_COST_K * Math.pow(g, 1.6));
}

/** Um ponto de partida está liberado? (ato liberado + checkpoint alcançado; início do ato sempre) */
export const isPointUnlocked = (save: PlayerSaveState, actId: number, start: StartPoint) =>
  isActUnlocked(save, actId) && (start === 0 || actProgress(save, actId).checkpointsUnlocked.includes(start));
