import { attrInfo, MAIN_ATTR_DMG_PCT } from '../data/attributes';
import { CLASSES } from '../data/classes';
import { PCT_STATS, UPGRADE_STAT_BONUS } from '../data/constants';
import { talent } from '../data/talents';
import { ATTRIBUTES } from '../types';
import type { Buff, ClassId, Item, PlayerSaveState, StatBlock, StatKey, Stats } from '../types';

/** Teto da chance de crítico e conversão do excesso em Dano Crítico. */
export const CRIT_CAP = 0.75;
export const CRIT_OVERFLOW_TO_DMG = 1.5;

export const STAT_KEYS: StatKey[] = ['maxHp', 'atk', 'matk', 'def', 'hpRegen', 'atkSpeed', 'critChance', 'critMult', 'moveSpeed'];

/** Stats finais do item já com o bônus de upgrade (+10% por nível). */
export function itemFinalStats(item: Item): StatBlock {
  const mult = 1 + item.upgrade * UPGRADE_STAT_BONUS;
  const out: StatBlock = {};
  for (const k of STAT_KEYS) {
    const v = item.stats[k];
    if (v === undefined) continue;
    out[k] = PCT_STATS.includes(k) ? +(v * mult).toFixed(3) : Math.round(v * mult);
  }
  return out;
}

export function computePlayerStats(save: PlayerSaveState, buffs: Buff[] = []): Stats {
  const cls = CLASSES[save.classId];
  const s: Stats = { ...cls.baseStats };
  const lv = save.level - 1;
  for (const k of STAT_KEYS) s[k] += (cls.growth[k] ?? 0) * lv;

  for (const item of Object.values(save.equipment)) {
    if (!item) continue;
    const st = itemFinalStats(item);
    for (const k of STAT_KEYS) s[k] += st[k] ?? 0;
  }

  const pct: StatBlock = { ...cls.passive.bonusPct };
  // atributos comprados com ouro: Principal, Agilidade, Vitalidade
  const attrs = save.attributes;
  if (attrs) {
    for (const a of ATTRIBUTES) {
      const n = attrs[a] ?? 0;
      if (!n) continue;
      const info = attrInfo(a, cls.base);
      for (const [k, v] of Object.entries(info.flat)) s[k as StatKey] += (v as number) * n;
      for (const [k, v] of Object.entries(info.pct)) pct[k as StatKey] = (pct[k as StatKey] ?? 0) + (v as number) * n;
    }
    const dmgStat: StatKey = cls.damageType === 'physical' ? 'atk' : 'matk';
    pct[dmgStat] = (pct[dmgStat] ?? 0) + (attrs.main ?? 0) * MAIN_ATTR_DMG_PCT;
  }
  // talentos
  const addPct = (k: StatKey, v: number) => { if (v) pct[k] = (pct[k] ?? 0) + v; };
  const tDmg = talent(save, 'dmgPct');
  addPct('atk', tDmg); addPct('matk', tDmg);
  addPct('critChance', talent(save, 'critChance'));
  addPct('atkSpeed', talent(save, 'atkSpeedPct'));
  addPct('maxHp', talent(save, 'hpPct'));
  addPct('def', talent(save, 'defPct'));
  addPct('moveSpeed', talent(save, 'moveSpeedPct'));
  s.critMult += talent(save, 'critDmg');
  for (const b of buffs) pct[b.stat] = (pct[b.stat] ?? 0) + b.pct;
  for (const k of STAT_KEYS) {
    const p = pct[k];
    if (!p) continue;
    // percentuais "de chance" somam direto; o resto multiplica
    if (k === 'critChance') s[k] += p;
    else s[k] *= 1 + p;
  }

  // crítico: teto de 75%; cada 1% acima vira +1,5% de Dano Crítico
  if (s.critChance > CRIT_CAP) {
    s.critMult += (s.critChance - CRIT_CAP) * CRIT_OVERFLOW_TO_DMG;
    s.critChance = CRIT_CAP;
  }
  s.atkSpeed = Math.max(0.2, s.atkSpeed);
  s.maxHp = Math.round(s.maxHp);
  s.hpRegen += s.maxHp * talent(save, 'regenPct');
  return s;
}

/** Pontuação do item para a classe (auto-equipar e setas ▲▼ da UI). */
export function itemScore(item: Item | null, classId: ClassId): number {
  if (!item) return 0;
  const w = CLASSES[classId].statWeights;
  const st = itemFinalStats(item);
  let score = 0;
  for (const k of STAT_KEYS) score += (st[k] ?? 0) * (w[k] ?? 0);
  return Math.round(score);
}

/** Redução por defesa: 50 DEF = 50% de dano. */
export const mitigation = (def: number) => 50 / (50 + Math.max(0, def));
