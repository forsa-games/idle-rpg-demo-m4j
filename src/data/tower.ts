// =====================================================================
//  Torre Infinita: andar por andar, sem teto, uma luta cronometrada por andar.
//  - Andares comuns: ondas de monstros + 1 elite. Múltiplos de 10: um chefe.
//  - Cada bloco de 10 andares usa um cenário (na ordem de BIOMES_IDS) e o chefe dele.
//  - Recompensa só na 1ª vitória de cada andar. Perder não custa nada.
//  - A força vem do ANDAR (igual para todos), não do seu ato: segue a jornada até o andar 150
//    (fim do Tormento) e depois cresce TOWER_GROWTH por andar, para sempre.
//  Os monstros de cada andar são fixos (sorteio com semente), então o Poder recomendado é exato.
// =====================================================================
import { actDef, lerpTable, recommendedStage } from './acts';
import { BIOME_BY_ID } from './biomes';
import { towerCores } from './talents';
import { posLevel, stagePos } from './stages';
import { farmGold, farmXp } from './pace';
import { bossDefMul, monsterDefMul } from './monsters';
import { CP_SCALE, mitigation } from '../engine/stats';
import { BIOMES_IDS, RARITIES } from '../types';
import type { BaseClassId, BiomeId, MonsterDef, PlayerSaveState, Rarity } from '../types';

export const TOWER_TIME = 30;
export const TOWER_BOSS_TIME = 45;
export const TOWER_COLOR = '#7dd3fc';

export const towerBest = (save: Pick<PlayerSaveState, 'tower'>) => save.tower?.best ?? 0;
export const isTowerBoss = (floor: number) => floor % 10 === 0;
export const towerTime = (floor: number) => (isTowerBoss(floor) ? TOWER_BOSS_TIME : TOWER_TIME);
export const towerBiome = (floor: number): BiomeId => BIOMES_IDS[Math.floor((floor - 1) / 10) % BIOMES_IDS.length];

// ---------------------------------------------------------------------
//  Dificuldade
// ---------------------------------------------------------------------
/** Andar → fase da jornada de mesma força (1–35 Fácil · 36–65 Médio · 66–105 Difícil · 106–150 Tormento). */
export const TOWER_KNOTS: [number, number][] = [[1, 4], [35, 100], [65, 200], [105, 300], [150, 399]];
/** Último andar que acompanha a jornada; dele em diante, +2% de Poder por andar (200 ≈ 2,7×, 250 ≈ 7×, 300 ≈ 20× o fim do Tormento). */
export const TOWER_END = 150;
export const TOWER_GROWTH = 1.02;
export const towerStage = (floor: number) => Math.min(399, lerpTable(TOWER_KNOTS, floor));
const towerPos = (floor: number) => stagePos(towerStage(floor));

const CLASS_IDS: BaseClassId[] = ['swordsman', 'mage', 'archer'];
/** Poder recomendado da jornada (média das 3 classes) numa fase comum. */
function journeyPower(stage: number) {
  const at = (g: number) => {
    const n = g % 10 === 0 ? g - 1 : g; // a fase 10 é só o chefe do ato
    return CLASS_IDS.reduce((t, c) => t + Math.log(recommendedStage(actDef(n), c)), 0) / CLASS_IDS.length;
  };
  // média de fases vizinhas: a curva da Torre fica lisa
  const lo = Math.floor(stage), f = stage - lo;
  const smooth = (g: number) => (at(Math.max(1, g - 3)) + at(g) + at(Math.min(399, g + 3))) / 3;
  return Math.exp(smooth(lo) * (1 - f) + smooth(Math.min(399, lo + 1)) * f);
}
/** Força-alvo do andar, na escala do Poder. */
const target = (floor: number) => journeyPower(towerStage(floor)) * Math.pow(TOWER_GROWTH, Math.max(0, floor - TOWER_END));

/** √(Vida efetiva ÷ DPS) típico do jogador em cada posição: dosa vida × ataque para a luta caber no tempo. */
const TAU: [number, number][] = [[1, 1.4], [5, 1.5], [8, 2], [14, 2], [20, 1.8], [29, 1.5], [41, 1.35]];
/** Segundos para o jogador de Poder igual matar tudo (sobra tempo para andar entre as ondas). */
const KILL_SECS = { wave: 11, boss: 24 };
/** Dureza: força crua dos inimigos ÷ Poder alvo. Andar comum ≈ a fase equivalente; chefe pede ~30% mais. */
export const TOWER_RAW = { wave: 1.7, boss: 1.85 };
/**
 * Poder que cada classe precisa ÷ Poder alvo, por posição: 100% ≈ metade das tentativas vence. Medido em
 * scripts/towercal.ts + towerfit.py (com esta tabela em 1) — refaça se mudar TOWER_RAW, KILL_SECS ou TAU.
 */
export const TOWER_CAL: Record<BaseClassId, { wave: [number, number][]; boss: [number, number][] }> = {
  swordsman: {
    wave: [[2.7, 1.21], [5.7, 1.29], [8.2, 1.23], [13.2, 1.11], [17.4, 1.12], [22.0, 1.04], [27.5, 1.02], [33.2, 0.99], [39.6, 1.01]],
    boss: [[12.6, 1.23], [17.6, 1.26], [24.6, 1.05], [28.4, 0.95], [33.1, 0.97], [39.7, 0.92]],
  },
  mage: {
    wave: [[2.4, 1.17], [5.4, 0.95], [9.1, 1.01], [12.9, 0.96], [18.1, 0.93], [22.5, 0.8], [26.8, 0.94], [32.9, 0.79], [39.0, 0.85]],
    boss: [[6.7, 1.54], [9.5, 1.31], [12.6, 1.28], [17.6, 1.26], [23.4, 1.17], [27.1, 1.22], [33.1, 1.16], [38.6, 1.22]],
  },
  archer: {
    wave: [[2.6, 1.13], [5.4, 0.99], [9.3, 1.04], [12.9, 1.03], [18.4, 1.02], [23.0, 0.83], [27.1, 0.77], [33.3, 0.9], [39.2, 0.89]],
    boss: [[9.5, 1.53], [12.6, 1.51], [17.6, 1.5], [23.4, 1.22], [29.6, 1.27], [33.1, 1.22], [39.7, 1.26]],
  },
};

export interface TowerFoe { def: MonsterDef; hp: number; atk: number; armor: number; level: number; elite: boolean; boss: boolean }
export interface TowerFloor { floor: number; biome: BiomeId; boss: boolean; waves: TowerFoe[][] }

/** Sorteio com semente (o mesmo andar tem sempre os mesmos monstros). */
function seeded(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const cache = new Map<number, TowerFloor>();
export function towerFloor(floor: number): TowerFloor {
  const hit = cache.get(floor);
  if (hit) return hit;
  const biome = towerBiome(floor), b = BIOME_BY_ID[biome], boss = isTowerBoss(floor);
  const pos = towerPos(floor), level = Math.round(posLevel(pos));
  const rnd = seeded(floor), pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  let waves: { def: MonsterDef; elite: boolean }[][];
  if (boss) waves = [[{ def: { ...b.boss, id: `tower_${b.boss.id}` }, elite: false }]];
  else {
    const pct = ((floor - 1) % 10) * 10 + 5;
    const inPool = b.monsters.filter((m) => pct >= m.minPct && pct <= m.maxPct);
    const pool = inPool.length ? inPool : b.monsters;
    const mob = () => ({ def: pick(pool), elite: false });
    const last = b.elites.length ? { def: pick(b.elites), elite: true } : mob();
    waves = [[mob(), mob(), mob()], [mob(), mob(), mob()], [mob(), mob(), last]];
  }
  // escala vida e ataque para a soma do andar bater com o alvo
  const defMul = boss ? bossDefMul(level) : monsterDefMul(level);
  const all = waves.flat();
  const ehp = all.reduce((t, f) => t + f.def.hp / mitigation(f.def.def * defMul), 0);
  const dps = all.reduce((t, f) => t + f.def.atk * f.def.atkSpeed, 0) / waves.length * (boss ? 1.12 : 1);
  const kind = boss ? 'boss' : 'wave';
  const e = (target(floor) * TOWER_RAW[kind]) / CP_SCALE;
  const x = KILL_SECS[kind] / lerpTable(TAU, pos);
  const kh = (e * x) / ehp, ka = e / x / dps;
  const out: TowerFloor = {
    floor, biome, boss,
    waves: waves.map((w) => w.map((f) => ({ ...f, boss, level, hp: f.def.hp * kh, atk: f.def.atk * ka, armor: f.def.def * defMul }))),
  };
  if (cache.size > 400) cache.clear();
  cache.set(floor, out);
  return out;
}

/** Poder recomendado do andar para a classe (100% ≈ metade das tentativas vence). */
export const towerPower = (floor: number, base: BaseClassId) =>
  Math.round(target(floor) * lerpTable(TOWER_CAL[base][isTowerBoss(floor) ? 'boss' : 'wave'], towerPos(floor)));

// ---------------------------------------------------------------------
//  Recompensas (só na 1ª vitória do andar)
// ---------------------------------------------------------------------
export interface TowerReward {
  gold?: number; xp?: number;
  mats?: { rarity: Rarity; n: number };
  item?: Rarity;
  cores?: number;
  /** pet do cenário (repetido = +1★) */
  pet?: BiomeId;
}
export const towerMatRarity = (floor: number): Rarity =>
  (floor <= 35 ? 'uncommon' : floor <= 65 ? 'rare' : floor <= 100 ? 'epic' : floor <= 150 ? 'legendary' : floor <= 200 ? 'mythic' : 'divine');
const MAT_N: Record<Rarity, number> = { common: 30, uncommon: 20, rare: 15, epic: 10, legendary: 5, mythic: 3, divine: 2 };
export const towerItemRarity = (floor: number): Rarity =>
  (floor <= 20 ? 'uncommon' : floor <= 40 ? 'rare' : floor <= 75 ? 'epic' : floor <= 125 ? 'legendary' : floor <= 180 ? 'mythic' : 'divine');
/** Item dos chefes 40, 80, 120…: uma raridade acima do normal do bloco. */
const towerBossItem = (floor: number): Rarity => RARITIES[Math.min(RARITIES.length - 1, RARITIES.indexOf(towerItemRarity(floor)) + 1)];
/** Nível dos itens do andar (o da fase equivalente). */
export const towerItemLevel = (floor: number) => Math.round(posLevel(towerPos(floor)));

/** Depois do TOWER_END a fase equivalente não sobe mais: ouro e XP crescem 1,5% por andar. */
const beyond = (floor: number) => Math.pow(1.015, Math.max(0, floor - TOWER_END));
/** Ouro / XP de `mins` minutos de farm na fase equivalente ao andar. */
const goldFor = (floor: number, mins: number) => Math.round(farmGold(towerStage(floor), mins) * beyond(floor));
const xpFor = (floor: number, mins: number) => Math.round(farmXp(towerStage(floor), mins) * beyond(floor));

export function towerReward(floor: number): TowerReward {
  const mat = towerMatRarity(floor);
  if (isTowerBoss(floor)) {
    const mark = floor % 40; // 20, 60, 100…: pet · 40, 80, 120…: item uma raridade acima
    return {
      gold: goldFor(floor, 60),
      mats: { rarity: mat, n: Math.round(MAT_N[mat] * 2.5) },
      cores: towerCores(floor) - towerCores(floor - 1),
      ...(mark === 20 ? { pet: towerBiome(floor) } : mark === 0 ? { item: towerBossItem(floor) } : {}),
    };
  }
  switch (floor % 10) {
    case 5: return { item: towerItemRarity(floor) };
    case 2: case 6: case 9: return { mats: { rarity: mat, n: MAT_N[mat] } };
    case 3: case 7: return { xp: xpFor(floor, 20) };
    default: return { gold: goldFor(floor, 20) };
  }
}
