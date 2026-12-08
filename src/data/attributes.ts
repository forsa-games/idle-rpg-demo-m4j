// Atributos: comprados SÓ com ouro (o nível dá apenas talentos e ascensões).
import type { AttrKey, BaseClassId, PlayerSaveState, StatBlock } from '../types';

/** Total de pontos de atributo já comprados (todos somados — só para exibição). */
export const attrBought = (save: PlayerSaveState) => Object.values(save.attributes ?? {}).reduce((a, b) => a + b, 0);

/**
 * Preço INDIVIDUAL por atributo: só sobe com os pontos comprados naquele atributo
 * (comprar Principal não encarece a Vitalidade, e vice-versa).
 * Antes: 15·(1 + 0,22n)^1,9 → 1º = 15 · 10º ≈ 140 · 20º ≈ 420 · 50º ≈ 1.500 · 100º ≈ 5.400.
 * Agora: ATTR_COST_BASE·(1 + 0,18n)^ATTR_COST_EXP → 1º = 10 · 10º ≈ 120 · 20º ≈ 390 · 50º ≈ 2.500 · 100º ≈ 11.700.
 * Mais barato nos primeiros ~25 pontos de cada atributo e mais caro depois: cada ponto de Principal/Agilidade
 * soma +1%/+1,5% sem teto, e com o ouro crescendo ~n³ por ato o dano chegava a 12x só de atributos no Ato XII.
 */
export const ATTR_COST_BASE = 10;
export const ATTR_COST_EXP = 2.4;
export const attrCostAt = (n: number) => Math.round(ATTR_COST_BASE * Math.pow(1 + 0.18 * n, ATTR_COST_EXP));
/** Custo de comprar `k` pontos no atributo `attr` a partir do que ele já tem. */
export function attrCost(save: PlayerSaveState, attr: AttrKey, k = 1) {
  const n0 = save.attributes?.[attr] ?? 0;
  let c = 0;
  for (let i = 0; i < k; i++) c += attrCostAt(n0 + i);
  return c;
}
/** Quantos pontos o ouro atual compra nesse atributo (botão "Máx") e quanto custam. */
export function attrMaxAffordable(save: PlayerSaveState, attr: AttrKey) {
  let n = save.attributes?.[attr] ?? 0, gold = save.gold, k = 0, cost = 0;
  while (k < 10000) {
    const c = attrCostAt(n);
    if (c > gold) break;
    gold -= c; cost += c; n++; k++;
  }
  return { k, cost };
}
/** +1% de dano (ATQ ou ATQ Mág da classe) por ponto no atributo Principal */
export const MAIN_ATTR_DMG_PCT = 0.01;

export interface AttrInfo {
  label: string;
  icon: string;
  color: string;
  desc: string;
  flat: StatBlock;  // somado ao status por ponto
  pct: StatBlock;   // % somado por ponto
}

/** Nome/ícone do atributo Principal de cada linha de classe. */
const MAIN_BY_CLASS: Record<BaseClassId, { label: string; icon: string; color: string }> = {
  swordsman: { label: 'Força', icon: '💪', color: '#f87171' },
  mage: { label: 'Inteligência', icon: '🔮', color: '#a5b4fc' },
  archer: { label: 'Destreza', icon: '🎯', color: '#4ade80' },
};

/**
 * Os 3 atributos, adaptados à classe:
 *  Principal  → +2 ATQ (físicos) ou +2 ATQ Mág (mago) e +1% de dano
 *  Agilidade  → +1,5% Vel. Atq e +1,5% Dano Crítico (NÃO dá chance de crítico)
 *  Vitalidade → +15 Vida, +0,8 DEF, +0,2 Regen
 */
export function attrInfo(attr: AttrKey, base: BaseClassId): AttrInfo {
  if (attr === 'main') {
    const m = MAIN_BY_CLASS[base];
    const magic = base === 'mage';
    return { ...m, desc: magic ? '+2 ATQ Mág' : '+2 ATQ', flat: magic ? { matk: 2 } : { atk: 2 }, pct: {} };
  }
  if (attr === 'agi') return { label: 'Agilidade', icon: '⚡', color: '#fde047', desc: '+1,5% Vel. Atq, +1,5% Dano Crít', flat: { critMult: 0.015 }, pct: { atkSpeed: 0.015 } };
  return { label: 'Vitalidade', icon: '❤️', color: '#f9a8d4', desc: '+15 Vida, +0,8 DEF, +0,2 Regen', flat: { maxHp: 15, def: 0.8, hpRegen: 0.2 }, pct: {} };
}

/** Distribuição recomendada (pesos) usada pela compra automática (simulador). */
export const AUTO_BUILD: Record<BaseClassId, Partial<Record<AttrKey, number>>> = {
  swordsman: { main: 5, vit: 3, agi: 2 },
  mage: { main: 6, vit: 3, agi: 1 },
  archer: { main: 5, agi: 3, vit: 2 },
};
