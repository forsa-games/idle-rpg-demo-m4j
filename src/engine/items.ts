import { MAX_UPGRADE, PCT_STATS, RARITY_INFO } from '../data/constants';
import { farmGold, itemGrowth } from '../data/pace';
import { CLASSES } from '../data/classes';
import { AFFIX_POOL, ITEM_BASE_BY_ID, ITEM_BASES } from '../data/items';
import type { ActDef, BaseClassId, ClassId, Item, ItemType, PlayerSaveState, Rarity, StatBlock, StatKey, StatRoll } from '../types';
import { RARITIES } from '../types';
import { priceMult } from '../data/talents';
import { actLevelAt } from '../data/acts';
import { legacyItemStage, maxStage } from '../data/stages';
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

/**
 * Fase que libera o uso do item: até EQUIP_AHEAD fases antes daquela em que ele caiu. O que você mesmo acha sempre
 * serve; a regra é para itens comprados no mercado não pularem semanas de jogo.
 */
export const EQUIP_AHEAD = 10;
export const equipStage = (item: Item) => Math.max(1, item.itemLevel - EQUIP_AHEAD);
/** Pode vestir agora? (classe + fase) */
export const canWear = (item: Item, save: PlayerSaveState) => canUse(item, save.classId) && maxStage(save) >= equipStage(item);

/** Classes que podem usar o item (undefined = todas). */
export const itemClasses = (item: Item) => ITEM_BASE_BY_ID[item.baseId]?.classes;

// ---------------------------------------------------------------------
//  Tiers dos status (T1–T5)
//  - o NÍVEL do item libera os tiers: T1 início · T2 Fácil IV · T3 Médio I · T4 Difícil I · T5 Tormento I
//  - a RARIDADE dá mais afixos, multiplica os status base e pesa a favor de tiers altos
//  - cada tier tem uma faixa (min–max) mostrada no tooltip
// ---------------------------------------------------------------------
export const TIER_MIN_LEVEL = [1, 31, 101, 201, 301];
/** Tier mínimo de cada raridade (se o nível do item já permitir): o Divino não sai com status fraco. */
const MIN_TIER: Partial<Record<Rarity, number>> = { mythic: 2, divine: 4 };
// T1 fica em torno do valor-base antigo (~0,95x); cada tier acima soma ~15%
export const TIER_RANGE: [number, number][] = [[0.85, 1.05], [1.0, 1.2], [1.15, 1.35], [1.3, 1.5], [1.45, 1.7]];
const TIER_WEIGHT = [50, 30, 15, 4, 1];
export const maxTierFor = (itemLevel: number) => TIER_MIN_LEVEL.filter((l) => itemLevel >= l).length;

export function rollTier(rarity: Rarity, itemLevel: number, boost = 0): number {
  const r = RARITIES.indexOf(rarity);
  const avail = maxTierFor(itemLevel);
  const w = Array.from({ length: avail }, (_, i) => TIER_WEIGHT[i] * Math.pow(1 + r * 0.6, i));
  const lo = Math.min(avail, MIN_TIER[rarity] ?? 1);
  for (let i = 0; i < lo - 1; i++) w[i] = 0;
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = lo - 1; i < avail; i++) { x -= w[i]; if (x <= 0) return Math.min(avail, i + 1 + boost); }
  return avail;
}

/** Upgrade: ouro = estes minutos de farm (na fase do item) × raridade × UPGRADE_GROWTH^nível. Ir de +0 a +15 num Épico ≈ 80 min. */
export const UPGRADE_MINS = 0.25;
export const UPGRADE_GROWTH = 1.25;
/** Passar os upgrades para o item novo custa esta parte do ouro que eles custariam nele (sem materiais). */
export const TRANSFER_K = 0.3;

/** Valor final de um status: escala por nível do item, raridade e o multiplicador do tier. */
export function scaleStat(k: StatKey, v: number, rarity: Rarity, itemLevel: number, m = 1) {
  const r = RARITY_INFO[rarity];
  if (PCT_STATS.includes(k)) return +(v * Math.sqrt(r.statMult) * m).toFixed(4);
  return Math.max(1, Math.round(v * itemGrowth(itemLevel) * r.statMult * m));
}

/** Rola um status num tier: devolve o valor e a faixa do tier. */
function rollStat(k: StatKey, base: number, rarity: Rarity, itemLevel: number, boost = 0): { value: number; roll: StatRoll } {
  const tier = rollTier(rarity, itemLevel, boost);
  const [lo, hi] = TIER_RANGE[tier - 1];
  const min = scaleStat(k, base, rarity, itemLevel, lo);
  const max = scaleStat(k, base, rarity, itemLevel, hi);
  const value = Math.min(max, Math.max(min, scaleStat(k, base, rarity, itemLevel, rand(lo, hi))));
  return { value, roll: { tier, min, max } };
}

/** Sem atributo morto: classes físicas nunca têm ATQ Mág, o mago nunca tem ATQ físico. */
export function classStat(k: StatKey, cls: BaseClassId): StatKey {
  const magic = CLASSES[cls].damageType === 'magic';
  if (!magic && k === 'matk') return 'atk';
  if (magic && k === 'atk') return 'matk';
  return k;
}
const deadStat = (cls: BaseClassId): StatKey => (CLASSES[cls].damageType === 'magic' ? 'atk' : 'matk');

/** Bases que a classe pode usar (armas e mão secundária só da classe). */
export const basesFor = (cls: BaseClassId, type?: ItemType) =>
  ITEM_BASES.filter((b) => (!b.classes || b.classes.includes(cls)) && (!type || b.type === type));

/**
 * Gera um item SEMPRE útil para a classe `cls`: base compatível, status convertidos
 * (sem ATQ Mág em físico / ATQ em mago), afixos sem repetir os status da base, e Tiers T1–T5.
 */
export function generateItem(rarity: Rarity, itemLevel: number, cls: BaseClassId, opts: { type?: ItemType; baseId?: string; tierBoost?: number } = {}): Item {
  const base = opts.baseId ? ITEM_BASE_BY_ID[opts.baseId] : pick(basesFor(cls, opts.type));
  const stats: StatBlock = {};
  const rolls: Partial<Record<StatKey, StatRoll>> = {};
  // status base convertidos para a classe e somados (ex.: anel ATQ + ATQ Mág → ATQ)
  const baseVals: Partial<Record<StatKey, number>> = {};
  for (const [k, v] of Object.entries(base.stats)) {
    const ck = classStat(k as StatKey, cls);
    baseVals[ck] = (baseVals[ck] ?? 0) + (v as number);
  }
  const put = (k: StatKey, v: number) => {
    const { value, roll } = rollStat(k, v, rarity, itemLevel, opts.tierBoost ?? 0);
    stats[k] = value;
    rolls[k] = roll;
  };
  for (const [k, v] of Object.entries(baseVals)) put(k as StatKey, v as number);
  // afixos: quantidade pela raridade, sem status morto e sem repetir os da base
  const dead = deadStat(cls);
  const pool = AFFIX_POOL.filter((a) => a.stat !== dead && stats[a.stat] === undefined);
  const affixes = [...pool].sort(() => Math.random() - 0.5).slice(0, RARITY_INFO[rarity].affixes);
  for (const a of affixes) put(a.stat, a.base);

  return { id: uid(), baseId: base.id, name: base.name, type: base.type, rarity, itemLevel, upgrade: 0, stats, rolls };
}

/** Item de antes do save v26 (outra escala)? Pega pela faixa do Tier, que não bate com a conta de hoje. */
export function modernizeItem(item: Item) {
  const base = ITEM_BASE_BY_ID[item.baseId];
  const old = base && (Object.entries(item.rolls ?? {}) as [StatKey, StatRoll][]).some(([k, r]) => {
    const v = (k === 'atk' || k === 'matk' ? (base.stats.atk ?? 0) + (base.stats.matk ?? 0) : base.stats[k]) || AFFIX_POOL.find((a) => a.stat === k)?.base || 0;
    return !PCT_STATS.includes(k) && r.max !== scaleStat(k, v, item.rarity, item.itemLevel, TIER_RANGE[r.tier - 1]?.[1] ?? 1);
  });
  if (old) rescaleItem(item, legacyItemStage(item.itemLevel));
  return item;
}

/** Recalcula os status de um item de antes do save v26 no nível `itemLevel`, mantendo raridade, Tiers e upgrade. */
export function rescaleItem(item: Item, itemLevel: number) {
  const base = ITEM_BASE_BY_ID[item.baseId];
  if (!base) return;
  item.itemLevel = itemLevel;
  const power = (base.stats.atk ?? 0) + (base.stats.matk ?? 0);
  for (const key of Object.keys(item.stats) as StatKey[]) {
    const v = (key === 'atk' || key === 'matk' ? power : base.stats[key]) || AFFIX_POOL.find((a) => a.stat === key)?.base;
    if (!v) { delete item.stats[key]; continue; }
    const [lo, hi] = TIER_RANGE[(item.rolls?.[key]?.tier ?? 1) - 1] ?? TIER_RANGE[0];
    const min = scaleStat(key, v, item.rarity, itemLevel, lo), max = scaleStat(key, v, item.rarity, itemLevel, hi);
    item.stats[key] = scaleStat(key, v, item.rarity, itemLevel, (lo + hi) / 2);
    item.rolls = { ...item.rolls, [key]: { tier: item.rolls?.[key]?.tier ?? 1, min, max } };
  }
}

/**
 * O item poderia ter saído do jogo? Confere base, quantidade de afixos e o teto de cada atributo
 * para a raridade e o nível. O mercado só anuncia e só entrega itens que passam aqui.
 */
export function isLegitItem(item: Item): boolean {
  const base = ITEM_BASE_BY_ID[item?.baseId];
  if (!base || base.type !== item.type || !RARITIES.includes(item.rarity) || !item.stats) return false;
  if (!Number.isInteger(item.itemLevel) || item.itemLevel < 1 || item.itemLevel > 400 || !Number.isInteger(item.upgrade) || item.upgrade < 0 || item.upgrade > MAX_UPGRADE) return false;
  // ATQ e ATQ Mág da base são somados e convertidos para a classe
  const power = (base.stats.atk ?? 0) + (base.stats.matk ?? 0);
  let affixes = 0;
  for (const [key, v] of Object.entries(item.stats)) {
    const k = key as StatKey;
    const fromBase = k === 'atk' || k === 'matk' ? power : base.stats[k] ?? 0;
    const affix = AFFIX_POOL.find((a) => a.stat === k)?.base ?? 0;
    if (!fromBase) affixes++;
    const cap = scaleStat(k, Math.max(fromBase, affix), item.rarity, item.itemLevel, TIER_RANGE[TIER_RANGE.length - 1][1]);
    if (!(fromBase || affix) || typeof v !== 'number' || !(v >= 0) || v > cap * 1.01) return false;
  }
  return affixes <= RARITY_INFO[item.rarity].affixes;
}

/** Tipos que a forja pode sortear (anel conta uma vez). */
export const CRAFT_TYPES: ItemType[] = ['mainHand', 'offHand', 'helmet', 'shoulders', 'armor', 'gloves', 'pants', 'boots', 'amulet', 'ring'];

/** Base de item que a forja cria para esse tipo e classe (arma/mão secundária = da classe). */
export function craftBaseFor(type: ItemType, classId: ClassId) {
  const cls = CLASSES[classId].base;
  return ITEM_BASES.find((b) => b.type === type && (!b.classes || b.classes.includes(cls)))!;
}

/** Custo em gold do craft (além de CRAFT_COST materiais da raridade). Base 40 → 25. */
export const craftGold = (rarity: Rarity, itemLevel: number, save?: PlayerSaveState) =>
  Math.round(farmGold(itemLevel, 0.6 * RARITY_INFO[rarity].costMult) * priceMult(save));

/** Salvage: item vira material da MESMA raridade. */
/** Materiais ao quebrar: 1 por item (+1 a cada 2 upgrades). Forjar custa 5: quebrar e forjar de novo não pode se pagar. */
export const SALVAGE_BASE = 1;
export const salvageYield = (item: Item) => SALVAGE_BASE + Math.floor(item.upgrade / 2);
/** Quebra com bônus (Reciclagem / Ascensão Suprema): a parte fracionária vira chance de +1. */
export function salvageRoll(item: Item, bonus = 0) {
  const v = salvageYield(item) * (1 + bonus);
  const n = Math.floor(v);
  return n + (Math.random() < v - n ? 1 : 0);
}

/** Teto de upgrade: +5 de base e +2 a cada 3 promoções (+15 só na última) — equipamento forte depende de promoção. */
export const maxUpgrade = (save?: PlayerSaveState) => Math.min(MAX_UPGRADE, 5 + Math.floor(((save?.promotionRank ?? 0) * 2) / 3));

/** Upgrade (+1): Gold + Material da mesma raridade. */
/** Material usado no upgrade: de Épico para cima usa o da raridade de baixo (o dobro), senão ficavam em +0 por falta de material. */
export const upgradeMatRarity = (r: Rarity): Rarity => { const i = RARITIES.indexOf(r); return i >= 3 ? RARITIES[i - 1] : r; };

/** Ouro do upgrade `u` → `u+1` deste item. */
const upgradeGold = (item: Item, u: number) => farmGold(item.itemLevel, UPGRADE_MINS * RARITY_INFO[item.rarity].costMult * Math.pow(UPGRADE_GROWTH, u));
/** Ouro para passar os upgrades de `from` para `to` (0 = não há o que passar). `from` volta a +0. */
export function transferCost(from: Item | null | undefined, to: Item): number {
  if (!from || from.type !== to.type || from.upgrade <= to.upgrade) return 0;
  let g = 0;
  for (let u = to.upgrade; u < from.upgrade; u++) g += upgradeGold(to, u);
  return Math.round(g * TRANSFER_K);
}

export function upgradeCost(item: Item, save?: PlayerSaveState): { gold: number; mats: number; rarity: Rarity } | null {
  if (item.upgrade >= maxUpgrade(save)) return null;
  const rarity = upgradeMatRarity(item.rarity);
  // material: 1 + upgrade/3 (×2 quando usa a raridade de baixo)
  return {
    gold: Math.round(upgradeGold(item, item.upgrade) * priceMult(save)),
    mats: (1 + Math.floor(item.upgrade / 3)) * (rarity === item.rarity ? 1 : 2),
    rarity,
  };
}
