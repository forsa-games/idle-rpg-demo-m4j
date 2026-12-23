// =====================================================================
//  Fases da jornada (ver data/stages.ts): 4 dificuldades × 10 atos × 10 fases.
//  O ATO (1..10) define o cenário; a POSIÇÃO da fase na sequência de 400 define
//  a força dos inimigos e as recompensas (XP, ouro, drops) — sobem a cada fase,
//  sem paredes entre atos. Fases 1–9: grupos + um chefe da fase (um elite do
//  cenário promovido); fase 10: só o chefe do ato, bem mais forte.
// =====================================================================
import { RARITIES } from '../types';
import type { ActDef, BaseClassId, ActProgress, BiomeId, PlayerSaveState, Rarity } from '../types';
import { enemyCurve, goldScale, lerpTable, xpScale } from './pace';
import { BIOME_BY_ID, BIOMES, biomeForAct } from './biomes';
import { bossDefMul, monsterDefMul } from './monsters';
import { mitigation } from '../engine/stats';
import { REC } from './curve';
import {
  clampStage, diffName, isStageUnlocked, maxStage, posLevel, roman, stageInfo, stageLabel, stagePos, stageShort, STAGES_PER_ACT,
} from './stages';

export { roman } from './stages';
export { lerpTable } from './pace';
export const actShort = (g: number) => stageShort(g);

type DropTable = Record<Rarity, number>;
/**
 * Chance de cada raridade (%) nos abates comuns, por fase. Entre os pontos: interpolação linear.
 * Cada raridade estreia primeiro nos chefes (BOSS_AHEAD fases antes) e só depois cai dos monstros:
 * Raro no Fácil V · Épico no Médio II · Lendário no Médio IX · Mítico no Difícil VI · Divino no Tormento IV.
 */
const DROPS: [number, number[]][] = [
  //      Com  Inc   Raro  Épico  Lend  Mít   Div
  [1,   [92,   8,    0,    0,     0,    0,    0]],
  [10,  [80,   20,   0,    0,     0,    0,    0]],
  [50,  [56,   44,   0,    0,     0,    0,    0]],
  [100, [30,   56,   14,   0,     0,    0,    0]],
  [121, [22,   57,   21,   0,     0,    0,    0]],
  [160, [8,    50,   39.5, 2.5,   0,    0,    0]],
  [190, [2,    41,   51,   6,     0,    0,    0]],
  [230, [0,    26,   60,   13,    1,    0,    0]],
  [260, [0,    17,   60,   20.5,  2.5,  0,    0]],
  [300, [0,    8,    55,   31,    5.7,  0.3,  0]],
  [340, [0,    3,    45,   40,    11,   1,    0]],
  [370, [0,    1,    38,   43,    15.6, 2.3,  0.1]],
  [400, [0,    0,    31,   45,    20,   3.7,  0.3]],
];
/** Fase em que cada raridade começa a existir. Nada cai acima dela antes disso. */
export const RARITY_FROM: Record<Rarity, number> = { common: 1, uncommon: 1, rare: 41, epic: 111, legendary: 181, mythic: 251, divine: 331 };
/** Fim da fase (elites e chefes 1–9) e chefe do ato rolam como se estivessem esta quantidade de fases à frente. */
const LATE_AHEAD = 12, BOSS_AHEAD = 45;
function dropsAt(g: number, ahead: number): DropTable {
  const row = RARITIES.map((_, i) => lerpTable(DROPS.map(([x, t]) => [x, t[i]] as [number, number]), Math.min(400, g + ahead)));
  // raridade que ainda não existe nesta fase vira a de baixo
  for (let i = RARITIES.length - 1; i > 0; i--) if (g < RARITY_FROM[RARITIES[i]]) { row[i - 1] += row[i]; row[i] = 0; }
  return Object.fromEntries(RARITIES.map((r, i) => [r, row[i]])) as DropTable;
}
const dropsFor = (g: number): ActDef['drops'] => ({ early: dropsAt(g, 0), late: dropsAt(g, LATE_AHEAD), lateFrom: 60, boss: dropsAt(g, BOSS_AHEAD) });

/** Ouro e XP dos chefes (× a definição do chefe): da fase ≈ 5 monstros; do ato ≈ o tempo da luta. A 1ª vitória no chefe do ato vale FIRST_CLEAR_K vezes. */
export const STAGE_BOSS_REWARD = 0.1;
export const ACT_BOSS_REWARD = 0.12;
export const FIRST_CLEAR_K = 12;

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
/** Correção medida no simulador: grupos de 3 (fases 4–6) pesavam ~15% a mais que o previsto. */
const STAGE_FIX = (stage: number) => (stage >= 4 && stage <= 6 ? 0.87 : 1);
function groupNorm(b: { monsters: ActDef['monsters'] }, stage: number, level: number) {
  if (!refList) refList = BIOMES.flatMap((x) => x.monsters);
  const defMul = monsterDefMul(level);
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
  const posEnd = pos + 1 / STAGES_PER_ACT;
  const { hp, atk, boss: sb, actBoss: ab } = enemyCurve(g);
  const gold = goldScale(g), xp = xpScale(g), def = bossDefMul(g);
  const reward = info.isActBoss ? ACT_BOSS_REWARD : STAGE_BOSS_REWARD;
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
    power: (() => { const k = info.isActBoss ? 1 : groupNorm(b, info.stage, (posLevel(pos) + posLevel(posEnd)) / 2); return { hp: hp * k, atk: atk * k }; })(),
    bossPower: { ...(info.isActBoss ? ab : sb), def, reward, xpReward: reward },
    refBoss: { ...sb, def },
    goldMult: gold, xpMult: xp,
    drops: dropsFor(g),
  };
  cache.set(key, a);
  return a;
}

/** Rótulo completo de uma fase: "Médio · Ato III · Fase 4". */
export const actLabel = (g: number) => stageLabel(g);

/**
 * De onde veio um item (só apresentação): o "nível do item" é a escala interna (posLevel) do ponto
 * em que ele caiu — a UI mostra a fase em vez de um número.
 */
export function itemOrigin(itemLevel: number) {
  const g = clampStage(itemLevel);
  return { act: g, pct: 0, text: stageLabel(g) };
}

/** Escala interna (nível) de um ponto da fase: base de XP, ouro e itens. Não aparece na UI. */
export const actLevelAt = (act: ActDef, pct: number) =>
  act.levelRange[0] + (Math.min(100, Math.max(0, pct)) / 100) * (act.levelRange[1] - act.levelRange[0]);
/** Faixa (0..100) da lista de monstros do cenário para um ponto da fase. */
export const poolPctAt = (act: ActDef, pct: number) => act.poolFrom + (Math.min(100, Math.max(0, pct)) / 100) * (act.poolTo - act.poolFrom);
/** Tamanho dos grupos: começo do ato 1–2, meio 1–3, fim 1–4. */
export const packMax = (act: ActDef) => (act.stage <= 3 ? 2 : act.stage <= 6 ? 3 : 4); // mantenha igual a stagePack()

export const emptyProgress = (actId: number): ActProgress => ({ actId, bestProgress: 0, cleared: false, clears: 0 });

/** progresso da fase (cria vazio se ainda não existir) */
export function actProgress(save: PlayerSaveState, actId = save.currentAct): ActProgress {
  return save.acts[actId] ?? (save.acts[actId] = emptyProgress(actId));
}

/** Fase mais avançada liberada. */
export const maxUnlockedAct = (save: PlayerSaveState) => maxStage(save);
export const isActUnlocked = (save: PlayerSaveState, g: number) => isStageUnlocked(save, g);

// ---------------------------------------------------------------------
//  Poder recomendado: o Poder com que cada classe vence ~50% das tentativas, medido no combate de verdade
//  (scripts/curve.ts → data/curve.ts). Sem classe: a média das três.
// ---------------------------------------------------------------------
const CLASS_IDS: BaseClassId[] = ['swordsman', 'mage', 'archer'];
/** Poder recomendado na posição contínua `pos` (ato global com fração). */
export function recommendedAt(pos: number, base?: BaseClassId): number {
  const ln = (c: BaseClassId) => lerpTable(REC[c], pos);
  return Math.round(Math.exp(base ? ln(base) : CLASS_IDS.reduce((t, c) => t + ln(c), 0) / CLASS_IDS.length));
}
/** Poder recomendado para vencer a fase. O chefe do ato pede o Poder da 1ª fase do ato seguinte: vencê-lo deixa você pronto para ela. */
export const recommendedStage = (act: ActDef, base?: BaseClassId) => recommendedAt(act.isActBoss ? stageInfo(act.id).globalAct + 1 : act.pos, base);
export const recommendedBoss = recommendedStage;

/** Poder ÷ Recomendado → rótulo de risco. */
export function powerRisk(power: number, rec: number) {
  const r = power / Math.max(1, rec);
  if (r >= 1.5) return { label: 'Tranquilo', color: '#4ade80', ratio: r };
  if (r >= 1) return { label: 'Equilibrado', color: '#facc15', ratio: r };
  if (r >= 0.7) return { label: 'Perigoso', color: '#fb923c', ratio: r };
  return { label: 'Mortal', color: '#f87171', ratio: r };
}

export { STAGES_PER_ACT };
