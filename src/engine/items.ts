import { MAX_UPGRADE, PCT_STATS, RARITY_INFO } from '../data/constants';
import { CLASSES } from '../data/classes';
import { AFFIX_POOL, ITEM_BASE_BY_ID, ITEM_BASES } from '../data/items';
import type { ActDef, BaseClassId, ClassId, Item, ItemType, Rarity, StatBlock } from '../types';
import { actLevelAt } from '../data/acts';
import { pick, rand, uid, weighted } from './rng';

/** Regra Anti-Gamba: cada ato tem tabelas rígidas (início / final / boss). Sem fusão. */
export function rollRarity(act: ActDef, progressPct: number, isBoss = false): Rarity {
  if (isBoss) return weighted(act.drops.boss);
  return weighted(progressPct >= act.drops.lateFrom ? act.drops.late : act.drops.early);
}

/** nível do item = nível dos monstros naquele ponto do ato */
export const itemLevelAt = (act: ActDef, progressPct: number) => Math.max(1, Math.round(actLevelAt(act, progressPct)));

/** A classe pode equipar este item? (arma/mão secundária são exclusivas da classe) */
export function canUse(item: Item, classId: ClassId) {
  const req = ITEM_BASE_BY_ID[item.baseId]?.classes;
  return !req || req.includes(CLASSES[classId].base);
}

/** Classes que podem usar o item (undefined = todas). */
export const itemClasses = (item: Item) => ITEM_BASE_BY_ID[item.baseId]?.classes;

/**
 * Gera um item aleatório. `favor`: quando sai arma/mão secundária de outra classe,
 * 60% de chance de trocar por uma da classe do jogador (menos drop inútil).
 */
export function generateItem(rarity: Rarity, itemLevel: number, type?: ItemType, favor?: BaseClassId, baseId?: string): Item {
  const pool = type ? ITEM_BASES.filter((b) => b.type === type) : ITEM_BASES;
  let base = baseId ? ITEM_BASE_BY_ID[baseId] : pick(pool);
  if (!baseId && favor && base.classes && !base.classes.includes(favor) && Math.random() < 0.6) {
    base = ITEM_BASES.find((b) => b.type === base.type && b.classes?.includes(favor)) ?? base;
  }
  const r = RARITY_INFO[rarity];
  const stats: StatBlock = {};
  const add = (k: keyof StatBlock, v: number) => {
    stats[k] = (stats[k] ?? 0) + scaleStat(k, v, rarity, itemLevel);
  };

  for (const [k, v] of Object.entries(base.stats)) add(k as keyof StatBlock, v as number);

  const affixes = [...AFFIX_POOL].sort(() => Math.random() - 0.5).slice(0, r.affixes);
  for (const a of affixes) add(a.stat, a.base * rand(0.6, 1.2));

  return { id: uid(), baseId: base.id, name: base.name, type: base.type, rarity, itemLevel, upgrade: 0, stats };
}

/** Escala um valor de atributo pela raridade e nível do item (mesma fórmula do drop). */
export function scaleStat(k: keyof StatBlock, v: number, rarity: Rarity, itemLevel: number) {
  const r = RARITY_INFO[rarity];
  if (PCT_STATS.includes(k)) return +(v * Math.sqrt(r.statMult)).toFixed(3);
  return Math.max(1, Math.round(v * (1 + (itemLevel - 1) * 0.25) * r.statMult));
}

/** Atributos garantidos (base) de um item criado: usado na prévia da forja. */
export function baseStatsPreview(baseId: string, rarity: Rarity, itemLevel: number): StatBlock {
  const out: StatBlock = {};
  for (const [k, v] of Object.entries(ITEM_BASE_BY_ID[baseId].stats)) out[k as keyof StatBlock] = scaleStat(k as keyof StatBlock, v as number, rarity, itemLevel);
  return out;
}

/** Base de item que a forja cria para esse tipo e classe (arma/mão secundária = da classe). */
export function craftBaseFor(type: ItemType, classId: ClassId) {
  const cls = CLASSES[classId].base;
  return ITEM_BASES.find((b) => b.type === type && (!b.classes || b.classes.includes(cls)))!;
}

/** Custo em gold do craft (além de CRAFT_COST materiais da raridade). */
export const craftGold = (rarity: Rarity, itemLevel: number) =>
  Math.round(40 * RARITY_INFO[rarity].costMult * (1 + itemLevel * 0.15));

/** Salvage: item vira material da MESMA raridade. */
export const salvageYield = (item: Item) => 1 + Math.floor(item.upgrade / 2);

/** Upgrade (+1): Gold + Material da mesma raridade. */
export function upgradeCost(item: Item): { gold: number; mats: number } | null {
  if (item.upgrade >= MAX_UPGRADE) return null;
  const m = RARITY_INFO[item.rarity].costMult;
  return {
    gold: Math.round(25 * (item.upgrade + 1) * m * (1 + item.itemLevel * 0.1)),
    mats: 1 + Math.floor(item.upgrade / 2),
  };
}
