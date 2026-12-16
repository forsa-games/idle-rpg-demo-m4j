// =====================================================================
//  Fases da jornada (ver data/stages.ts): 4 dificuldades × 10 atos × 10 fases.
//  O ATO (1..10) define o cenário; a POSIÇÃO da fase na sequência de 400 define
//  a força dos inimigos e as recompensas (XP, ouro, drops) — sobem a cada fase,
//  sem paredes entre atos. Fases 1–9: grupos + um chefe da fase (um elite do
//  cenário promovido); fase 10: só o chefe do ato, bem mais forte.
// =====================================================================
import type { ActDef, BaseClassId, ActProgress, BiomeId, PlayerSaveState, Rarity } from '../types';
import { BIOME_BY_ID, BIOMES, biomeForAct } from './biomes';
import { ATK_SCALE_PER_LEVEL, HP_SCALE_PER_LEVEL } from './monsters';
import { CP_SCALE, mitigation } from '../engine/stats';
import {
  clampStage, diffName, isStageUnlocked, maxStage, posLevel, posToStage, roman, stageInfo, stageLabel, stagePos, stageShort, STAGES_PER_ACT,
} from './stages';

export { roman } from './stages';
export const actShort = (g: number) => stageShort(g);

type DropTable = Record<Rarity, number>;
const T = (common: number, uncommon: number, rare: number, epic: number, legendary: number): DropTable => ({ common, uncommon, rare, epic, legendary });
/** Tabelas de raridade pela posição (antigos atos): sobem junto com a dificuldade. */
function dropsFor(pos: number): ActDef['drops'] {
  if (pos < 2) return { early: T(88, 12, 0, 0, 0), late: T(80, 19, 0.97, 0.03, 0), lateFrom: 60, boss: T(10, 52, 35, 3, 0) };
  if (pos < 3) return { early: T(70, 28.5, 1.5, 0, 0), late: T(45, 48, 6.5, 0.45, 0.05), lateFrom: 60, boss: T(0, 35, 55, 9, 1) };
  if (pos < 6) return { early: T(40, 52, 7.5, 0.5, 0), late: T(15, 62, 20, 2.7, 0.3), lateFrom: 60, boss: T(0, 15, 60, 22, 3) };
  if (pos < 11) return { early: T(10, 62, 24, 3.6, 0.4), late: T(0, 50, 40, 8.5, 1.5), lateFrom: 60, boss: T(0, 0, 45, 45, 10) };
  // Tormento (e o fim do Difícil): épicos e lendários mais comuns
  return { early: T(0, 50, 40, 8.5, 1.5), late: T(0, 30, 52, 15, 3), lateFrom: 60, boss: T(0, 0, 30, 52, 18) };
}

/**
 * XP do chefe = BOSS_XP_SCALE × pos^BOSS_XP_EXP. Calibrado junto com a curva de XP para o chefe valer ~1 nível.
 */
export const BOSS_XP_SCALE = 0.9;
export const BOSS_XP_EXP = 0.2;
/** Chefe em relação ao monstro comum do mesmo ponto (vida/ataque da definição × isto). */
export const BOSS_HP_K = 0.35;
export const BOSS_ATK_K = 2.5;
/**
 * Chefe da fase (1–9): um elite promovido, mais fraco que o chefe do ato. Como há um chefe a cada
 * fase (e a fase dura ~1 min), ouro e XP de chefe são bem menores que os do antigo chefe de ato —
 * senão o nível dispara (era ~1 nível por chefe).
 */
export const STAGE_BOSS = { hp: 0.45, atk: 0.75, reward: 0.06, xp: 0.04 };
/** Chefe do ato (fase 10, sozinho): bem mais forte (~1,7× o Poder de um chefe comum naquele ponto). */
export const ACT_BOSS = { hp: 2.2, atk: 1.3, reward: 0.6, xp: 0.4 };
/**
 * Saltos de vida entre os antigos atos (a escala contínua das fases passa por eles; entre um e outro
 * a vida sobe em progressão geométrica, então não há mais "muro" no começo de um ato).
 */
export const ACT_HP_STEPS = [1, 1, 60, 22, 6, 4, 3.2, 3.0, 3.0, 3.6, 3.6, 3.4, 3.2];
export const ACT_STEP_TAIL = 2.6; // Tormento (pos 13+)
export const ACT_ATK_SHARE = 1;
/**
 * Vida e ataque dos monstros comuns crescem como hp^MONSTER_SHARE (o Poder é o mesmo de antes,
 * quando a vida era hp^1 e o ataque hp^0,85). Antes, no fim do jogo um monstro comum ficava ~30×
 * mais "esponja" que no começo (1–4 min para matar um só, mais que um chefe); dividir igual mantém
 * as lutas rápidas a jogo inteiro.
 */
export const MONSTER_SHARE = 0.925;
/**
 * Força dos monstros das fases 1–9 (vida e ataque) — playtest: depois de vencer o chefe do ato,
 * as fases seguintes ficavam fáceis demais (Poder 3–5× o recomendado). O avanço continua travado
 * pelos chefes de ato, então o ritmo de progressão quase não muda.
 */
export const MONSTER_MULT = 2.2;
export const STAGE_BOSS_MULT = 1.5;
const hpScaleCache: number[] = [1, 1];
/** Multiplicador de vida do antigo Ato n (produto dos saltos). */
export function actHpScale(n: number) {
  for (let i = hpScaleCache.length; i <= n; i++) hpScaleCache[i] = hpScaleCache[i - 1] * (ACT_HP_STEPS[i] ?? ACT_STEP_TAIL);
  return hpScaleCache[Math.max(1, n)];
}
/** Vida numa posição contínua (interpolação geométrica entre os antigos atos). */
export function posHpScale(pos: number) {
  const n = Math.max(1, Math.floor(pos)), f = Math.max(0, pos - n);
  return Math.exp(Math.log(actHpScale(n)) * (1 - f) + Math.log(actHpScale(n + 1)) * f);
}
/**
 * Ritmo das recompensas por abate (XP, ouro, itens e pets) pela posição da fase.
 * Esticar TODAS as recompensas pelo mesmo fator equivale a esticar o tempo: o jogador chega a cada
 * fase com o mesmo nível e o mesmo equipamento, só que mais tarde. É o controle da duração total
 * (meta: Éter perto de 300 h) sem mexer na curva de dificuldade (que criaria muros).
 */
export const REWARD_PACE: [number, number][] = [[1, 0.62], [4.1, 0.62], [9.5, 0.45], [11.5, 0.27], [14, 0.17]];
export function rewardPace(pos: number) {
  const t = REWARD_PACE;
  if (pos <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (pos <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (pos - t[i - 1][0])) / (t[i][0] - t[i - 1][0]);
  return t[t.length - 1][1];
}
/** Ouro cresce ACT_GOLD_SHARE do salto de vida (em log). */
export const ACT_GOLD_SHARE = 0.55;

/**
 * Força "crua" dos grupos de uma fase (no nível dela): o pico, ao longo da fase, de
 * √(vida efetiva × DPS) do grupo médio da faixa de monstros + tamanho do grupo.
 * Cada fase pega uma faixa diferente da lista do cenário (os mais fortes no fim do ato) e o grupo
 * cresce — isso fazia um "serrote": as últimas fases do ato pediam bem mais Poder que o começo do
 * ato seguinte. A força é normalizada por isto, e a dificuldade passa a vir só da posição da fase
 * (sobe ~14% por fase, sem queda na virada de ato). A faixa e o tamanho do grupo continuam mudando
 * o visual e a variedade (mais monstros, mais fracos cada um).
 */
function poolStrength(monsters: ActDef['monsters'], from: number, to: number, n: number, defMul: number) {
  // pico da fase (o Poder recomendado olha o ponto mais difícil)
  let best = 0;
  for (let p = 0; p <= 100; p += 10) {
    const pp = from + (Math.min(99.9, p) / 100) * (to - from); // mesmo recorte de enemyPower()
    const inPool = monsters.filter((m) => pp >= m.minPct && pp <= m.maxPct);
    best = Math.max(best, listStrength(inPool.length ? inPool : monsters, defMul) * n);
  }
  return best;
}
function listStrength(list: ActDef['monsters'], defMul: number) {
  let ehp = 0, dps = 0;
  for (const m of list) { ehp += m.hp / mitigation(m.def * defMul); dps += m.atk * m.atkSpeed; }
  return Math.sqrt((ehp / list.length) * (dps / list.length));
}
const stagePack = (stage: number) => ((stage <= 3 ? 2 : stage <= 6 ? 3 : 4) + 1) / 2;
/** Grupo de referência: todos os monstros dos 10 cenários, 2 por grupo (o meio do ato). */
let refList: ActDef['monsters'] | null = null;
/** Correção medida no simulador (scripts/calibrate.ts): grupos de 3 (fases 4–6) pesavam ~15% a mais que o previsto. */
const STAGE_FIX = (stage: number) => (stage >= 4 && stage <= 6 ? 0.87 : 1);
function groupNorm(b: { monsters: ActDef['monsters'] }, stage: number, level: number) {
  if (!refList) refList = BIOMES.flatMap((x) => x.monsters);
  const defMul = 1 + (level - 1) * 0.15;
  return (STAGE_FIX(stage) * listStrength(refList, defMul) * 2) / poolStrength(b.monsters, (stage - 1) * 10, stage * 10, stagePack(stage), defMul);
}

const cache = new Map<string, ActDef>();
/** Monta a fase global `g` (1..400). O cenário é o do ato (1..10). */
export function actDef(gIn: number, biome?: BiomeId): ActDef {
  const g = clampStage(gIn);
  const info = stageInfo(g);
  const bio = biome ?? biomeForAct(info.act);
  const key = `${g}|${bio}`;
  let a = cache.get(key);
  if (a) return a;
  const b = BIOME_BY_ID[bio] ?? BIOME_BY_ID.floresta;
  const pos = stagePos(g);
  const posEnd = g < 400 ? stagePos(g + 1) : pos + (stagePos(2) - stagePos(1));
  const hp = posHpScale(pos);
  const atk = Math.pow(hp, ACT_ATK_SHARE);
  const gold = Math.pow(hp, ACT_GOLD_SHARE);
  const kind = info.isActBoss ? ACT_BOSS : STAGE_BOSS;
  // chefe da fase: um elite do cenário com status de chefe (alterna entre os elites do cenário)
  const e = b.elites[(info.stage - 1) % Math.max(1, b.elites.length)];
  const stageBoss = e
    ? { ...b.boss, id: `sb_${e.id}`, name: e.name, shape: e.shape, color: e.color, fly: e.fly,
        spriteScale: (e.spriteScale ?? 1) * 1.25, height: e.height * 1.25 }
    : b.boss;
  const boss = info.isActBoss ? b.boss : stageBoss;
  a = {
    id: g, diff: info.diff, actNo: info.act, stage: info.stage, isActBoss: info.isActBoss, pos,
    poolFrom: (info.stage - 1) * 10, poolTo: info.stage * 10,
    short: stageShort(g), name: `${diffName(info.diff)} · Ato ${roman(info.act)} — ${b.name}`,
    townName: b.townName, length: info.isActBoss ? 34 : 210,
    bossName: boss.name, boss, monsters: b.monsters, elites: b.elites, biome: b.id, theme: b.theme,
    levelRange: [posLevel(pos), posLevel(posEnd)],
    power: (() => { const k = info.isActBoss ? 1 : groupNorm(b, info.stage, (posLevel(pos) + posLevel(posEnd)) / 2); const h = Math.pow(hp, MONSTER_SHARE); return { hp: h * MONSTER_MULT * k, atk: h * MONSTER_MULT * k }; })(),
    bossPower: {
      hp: BOSS_HP_K * hp * kind.hp * (info.isActBoss ? 1 : STAGE_BOSS_MULT), atk: BOSS_ATK_K * atk * kind.atk * (info.isActBoss ? 1 : STAGE_BOSS_MULT), def: 1 + (pos - 1) * 1.2,
      reward: gold * kind.reward, xpReward: BOSS_XP_SCALE * Math.pow(pos, BOSS_XP_EXP) * kind.xp,
    },
    refBoss: { hp: BOSS_HP_K * hp, atk: BOSS_ATK_K * atk, def: 1 + (pos - 1) * 1.2, reward: gold, xpReward: BOSS_XP_SCALE * Math.pow(pos, BOSS_XP_EXP) },
    goldMult: gold,
    drops: dropsFor(pos),
  };
  cache.set(key, a);
  if (info.isActBoss) scaleActBoss(a);
  return a;
}

/**
 * Chefe do ato: um muro curto. Pede ACT_BOSS_OVER_NEXT × o Poder da 1ª fase do ato seguinte
 * (média das 3 classes) — vencê-lo deixa o jogador "Equilibrado" no ato novo, não sobrando.
 */
export const ACT_BOSS_OVER_NEXT = 1.15;
const CLASS_IDS: BaseClassId[] = ['swordsman', 'mage', 'archer'];
function scaleActBoss(a: ActDef) {
  const geo = (f: (c: BaseClassId) => number) => Math.exp(CLASS_IDS.reduce((t, c) => t + Math.log(Math.max(1e-9, f(c))), 0) / CLASS_IDS.length);
  let next: number;
  if (a.id < 400) next = geo((c) => recommendedStage(actDef(a.id + 1), c));
  else {
    const r1 = geo((c) => recommendedStage(actDef(399), c)), r2 = geo((c) => recommendedStage(actDef(398), c));
    next = r1 * (r1 / r2);
  }
  const boss = geo((c) => enemyPower(a, 100, true) * recClassK(c, a.pos, true));
  const k = (ACT_BOSS_OVER_NEXT * next) / boss;
  a.bossPower.hp *= k;
  a.bossPower.atk *= k;
}

/** Rótulo completo de uma fase: "Médio · Ato III · Fase 4". */
export const actLabel = (g: number) => stageLabel(g);

/**
 * De onde veio um item (só apresentação): o "nível do item" é a escala interna (posLevel) do ponto
 * em que ele caiu — a UI mostra a fase em vez de um número.
 */
export function itemOrigin(itemLevel: number) {
  const pos = 1 + (Math.max(1, itemLevel) - 1) / 10;
  const g = posToStage(pos);
  return { act: g, pct: 0, text: stageLabel(g) };
}

/** Escala interna (nível) de um ponto da fase: base de XP, ouro e itens. Não aparece na UI. */
export const actLevelAt = (act: ActDef, pct: number) =>
  act.levelRange[0] + (Math.min(100, Math.max(0, pct)) / 100) * (act.levelRange[1] - act.levelRange[0]);
/** Faixa (0..100) da lista de monstros do cenário para um ponto da fase. */
export const poolPctAt = (act: ActDef, pct: number) => act.poolFrom + (Math.min(100, Math.max(0, pct)) / 100) * (act.poolTo - act.poolFrom);
/** Tamanho dos grupos: começo do ato 1–2, meio 1–3, fim 1–4. */
export const packMax = (act: ActDef) => (act.stage <= 3 ? 2 : act.stage <= 6 ? 3 : 4); // mantenha igual a stagePack()
const packSize = (act: ActDef) => (packMax(act) + 1) / 2;

export const emptyProgress = (actId: number): ActProgress => ({ actId, bestProgress: 0, cleared: false, clears: 0 });

/** progresso da fase (cria vazio se ainda não existir) */
export function actProgress(save: PlayerSaveState, actId = save.currentAct): ActProgress {
  return save.acts[actId] ?? (save.acts[actId] = emptyProgress(actId));
}

/** Fase mais avançada liberada. */
export const maxUnlockedAct = (save: PlayerSaveState) => maxStage(save);
export const isActUnlocked = (save: PlayerSaveState, g: number) => isStageUnlocked(save, g);

// ---------------------------------------------------------------------
//  Poder recomendado: a mesma conta do Poder do jogador (engine/stats.ts),
//  feita para os inimigos da fase. 100% ≈ 50% de chance de passar.
// ---------------------------------------------------------------------
export const REC_K = 1;
export const BOSS_REC_K = 0.68;
/** Chefe: golpe sísmico (1,7x a cada 6 s) e onda de choque à distância somam ~12% ao dano médio. */
const BOSS_DPS_BONUS = 1.12;

/** √(vida efetiva × DPS) dos inimigos naquele ponto da fase (grupo comum ou chefe), na escala do CP. */
export function enemyPower(act: ActDef, pct: number, boss = false): number {
  if (boss) {
    const d = act.boss, bp = act.bossPower;
    const ehp = (d.hp * bp.hp) / mitigation(d.def * bp.def);
    const dps = d.atk * bp.atk * d.atkSpeed * BOSS_DPS_BONUS;
    return Math.sqrt(ehp * dps) * CP_SCALE * BOSS_REC_K;
  }
  if (act.isActBoss) return 0;
  const p = Math.min(99.9, Math.max(0, pct));
  const pp = poolPctAt(act, p);
  const pool = act.monsters.filter((m) => pp >= m.minPct && pp <= m.maxPct);
  const list = pool.length ? pool : act.monsters;
  const level = actLevelAt(act, p);
  const hpMul = (1 + (level - 1) * HP_SCALE_PER_LEVEL) * act.power.hp;
  const atkMul = (1 + (level - 1) * ATK_SCALE_PER_LEVEL) * act.power.atk;
  const defMul = 1 + (level - 1) * 0.15;
  let ehp = 0, dps = 0;
  for (const m of list) {
    ehp += (m.hp * hpMul) / mitigation(m.def * defMul);
    dps += m.atk * atkMul * m.atkSpeed;
  }
  const n = packSize(act);
  ehp = (ehp / list.length) * n;
  dps = (dps / list.length) * n;
  return Math.sqrt(ehp * dps) * CP_SCALE * REC_K;
}

// ---------------------------------------------------------------------
//  Correção por classe (calibrada no simulador, SIM_CAL + scripts/calfit.py).
//  A conta pura (√(DPS × VidaEf)) não enxerga alcance nem posicionamento: o corpo a corpo
//  apanha do grupo inteiro e, mais adiante, precisa de mais Poder que o número puro; o arqueiro
//  limpa grupos de longe com menos. Tabelas = (posição, fator); o fator é o Poder/Recomendado
//  que dava 50% de vitória. Entre os pontos: interpolação linear; fora deles: o valor da ponta.
// ---------------------------------------------------------------------
const REC_CAL: Record<BaseClassId, { seg: [number, number][]; boss: [number, number][] }> = {
  swordsman: { seg: [[1.1, 0.55], [1.7, 1.44], [2.4, 1.75], [3.5, 1.88], [4.3, 2.05], [7, 2.3], [10, 2.4], [13, 2.6]], boss: [[1.3, 0.71], [1.9, 1.23], [3, 1.13], [4, 1.4], [6, 1.35], [8.3, 1.55], [13, 1.5]] },
  mage: { seg: [[1.1, 0.56], [1.7, 1.22], [2.5, 1.5], [4.5, 1.45], [6.8, 1.85], [8.4, 1.95], [10, 1.9], [11.5, 2.2], [12.8, 2.4], [13.6, 2.7]], boss: [[1.3, 0.87], [1.9, 1.35], [3, 1.2], [4, 1.38], [6.7, 1.38], [8.3, 1.55], [10, 1.47], [13.7, 1.45]] },
  archer: { seg: [[1.1, 0.58], [1.7, 1.48], [2.5, 1.75], [4, 1.85], [5.5, 2.05], [7, 2.3], [10, 2.4], [12, 2.55], [13.5, 2.7]], boss: [[1.3, 0.65], [1.9, 1.45], [3, 1.3], [5, 1.3], [8.3, 1.6], [10, 1.55], [12.6, 1.5]] },
};
function lerpTable(t: [number, number][], x: number): number {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    const [x1, y1] = t[i], [x0, y0] = t[i - 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return t[t.length - 1][1];
}
/** Fator da classe naquela posição (1 sem classe = conta pura). */
export const recClassK = (base: BaseClassId | undefined, pos: number, boss: boolean) =>
  base && REC_CAL[base] ? lerpTable(boss ? REC_CAL[base].boss : REC_CAL[base].seg, pos) : 1;

/** Poder recomendado só do chefe da fase. */
export const recommendedBoss = (act: ActDef, base?: BaseClassId) =>
  Math.round(enemyPower(act, 100, true) * recClassK(base, act.pos, true));

/** Poder recomendado para vencer a fase inteira (grupos + chefe), ajustado à classe quando informada. */
export function recommendedStage(act: ActDef, base?: BaseClassId): number {
  let best = 0;
  if (!act.isActBoss) {
    for (let p = 0; p <= 100; p += 10) best = Math.max(best, enemyPower(act, p));
    // STAGE_FIX deixou os grupos de 3 mais fracos na conta para a dificuldade REAL ficar contínua;
    // o recomendado mostra a dificuldade real (o K da classe foi medido com ela)
    best *= recClassK(base, act.pos, false) / STAGE_FIX(act.stage);
  }
  return Math.round(Math.max(best, recommendedBoss(act, base)));
}

/** Poder ÷ Recomendado → rótulo de risco. */
export function powerRisk(power: number, rec: number) {
  const r = power / Math.max(1, rec);
  if (r >= 1.5) return { label: 'Tranquilo', color: '#4ade80', ratio: r };
  if (r >= 1) return { label: 'Equilibrado', color: '#facc15', ratio: r };
  if (r >= 0.7) return { label: 'Perigoso', color: '#fb923c', ratio: r };
  return { label: 'Mortal', color: '#f87171', ratio: r };
}

export { STAGES_PER_ACT };
