// =====================================================================
//  Treino com ouro (antigo "Atributos"): 7 trilhas de upgrade contínuo,
//  SEM teto por nível. O custo de cada trilha cresce geometricamente
//  (×growth por nível), então o ouro é gasto o tempo todo e nunca sobra
//  parado aos bilhões; marcos a cada 25 e 100 níveis da trilha dão saltos.
//  Trilhas: Ataque/Magia · Vida · Defesa · Dano Crítico · Vel. Ataque ·
//  +Ouro% · +XP%. Cada trilha tem preço próprio (comprar uma não encarece outra).
// =====================================================================
import type { AttrKey, BaseClassId, PlayerSaveState } from '../types';

export interface TrackDef {
  key: AttrKey;
  icon: string;
  color: string;
  /** custo do 1º nível e crescimento por nível */
  base: number;
  growth: number;
  /** teto da trilha (só Vel. Ataque) */
  max?: number;
  /** 'mult' = multiplica um status; 'add' = soma; 'eco' = ouro/XP */
  kind: 'mult' | 'add' | 'eco';
  /** valor por nível */
  per: number;
  /** marco a cada 25 níveis: ×(1+m25) para 'mult', +m25 para os outros; a cada 100: ×1,25 extra ('mult') */
  m25: number;
}

export const TRACKS: TrackDef[] = [
  { key: 'atk', icon: '⚔️', color: '#f87171', base: 25, growth: 1.075, kind: 'mult', per: 0.013, m25: 0.045 },
  { key: 'hp', icon: '❤️', color: '#f9a8d4', base: 25, growth: 1.075, kind: 'mult', per: 0.013, m25: 0.045 },
  { key: 'def', icon: '🛡️', color: '#93c5fd', base: 30, growth: 1.075, kind: 'mult', per: 0.015, m25: 0.05 },
  { key: 'critDmg', icon: '💥', color: '#fbbf24', base: 50, growth: 1.08, kind: 'add', per: 0.006, m25: 0.02 },
  { key: 'atkSpeed', icon: '⚡', color: '#fde047', base: 80, growth: 1.1, max: 100, kind: 'add', per: 0.005, m25: 0.025 },
];
/**
 * Trilhas de economia (ouro/XP) foram REMOVIDAS do treino (playtest: deixavam o VIP e os perks sem graça).
 * Ficam aqui só para calcular o reembolso dos níveis já comprados (save v23).
 */
const LEGACY_ECO: TrackDef[] = [
  { key: 'gold', icon: '🪙', color: '#facc15', base: 60, growth: 1.085, kind: 'eco', per: 0.03, m25: 0.15 },
  { key: 'xp', icon: '📚', color: '#c4b5fd', base: 90, growth: 1.09, kind: 'eco', per: 0.02, m25: 0.1 },
];
export const TRACK_BY_KEY = Object.fromEntries([...TRACKS, ...LEGACY_ECO].map((t) => [t.key, t])) as Record<AttrKey, TrackDef>;
/** Ouro gasto nas antigas trilhas de economia (devolvido na migração). */
export function legacyEcoRefund(save: PlayerSaveState) {
  let gold = 0;
  for (const t of LEGACY_ECO) for (let i = 0; i < (save.attributes?.[t.key] ?? 0); i++) gold += Math.round(t.base * Math.pow(t.growth, i));
  return gold;
}

export function trackLabel(key: AttrKey, base: BaseClassId) {
  return ({ atk: base === 'mage' ? 'Magia' : 'Ataque', hp: 'Vida', def: 'Defesa', critDmg: 'Dano Crítico', atkSpeed: 'Vel. Ataque', gold: 'Fortuna (+Ouro)', xp: 'Sabedoria (+XP)' } as const)[key];
}

/** Total de níveis de treino (todas as trilhas). */
export const attrBought = (save: PlayerSaveState) => Object.values(save.attributes ?? {}).reduce((a, b) => a + (b ?? 0), 0);
export const trackLevel = (save: PlayerSaveState, key: AttrKey) => save.attributes?.[key] ?? 0;

/** Custo do nível n → n+1. */
export const trackCostAt = (key: AttrKey, n: number) => { const t = TRACK_BY_KEY[key]; return Math.round(t.base * Math.pow(t.growth, n)); };
/** Custo de comprar `k` níveis a partir do atual. */
export function attrCost(save: PlayerSaveState, key: AttrKey, k = 1) {
  const t = TRACK_BY_KEY[key];
  const n0 = trackLevel(save, key);
  const kk = t.max !== undefined ? Math.min(k, t.max - n0) : k;
  if (kk <= 0) return Infinity;
  return Math.round(t.base * Math.pow(t.growth, n0) * (Math.pow(t.growth, kk) - 1) / (t.growth - 1));
}
/** Quantos níveis o ouro atual compra (botão "Máx") e quanto custam. */
export function attrMaxAffordable(save: PlayerSaveState, key: AttrKey, gold = save.gold) {
  const t = TRACK_BY_KEY[key];
  const n0 = trackLevel(save, key);
  const c0 = t.base * Math.pow(t.growth, n0);
  let k = Math.floor(Math.log(1 + (gold * (t.growth - 1)) / c0) / Math.log(t.growth));
  if (t.max !== undefined) k = Math.min(k, t.max - n0);
  k = Math.max(0, k);
  while (k > 0 && attrCost(save, key, k) > gold) k--;
  return { k, cost: k > 0 ? attrCost(save, key, k) : 0 };
}

/** Efeito total de uma trilha com `n` níveis. */
export function trackValue(key: AttrKey, n: number) {
  const t = TRACK_BY_KEY[key];
  const m25 = Math.floor(n / 25), m100 = Math.floor(n / 100);
  if (t.kind === 'mult') return (1 + t.per * n) * Math.pow(1 + t.m25, m25) * Math.pow(1.1, m100); // multiplicador
  return t.per * n + t.m25 * m25; // soma (Dano Crít / Vel. Atq / Ouro% / XP%)
}

/** Texto do efeito (atual) para a UI. */
export function trackText(key: AttrKey, n: number) {
  const v = trackValue(key, n);
  const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString('pt-BR')}%`;
  if (TRACK_BY_KEY[key].kind === 'mult') return `×${v.toFixed(2).replace('.', ',')}`;
  return `+${pct(v)}`;
}
export function trackDesc(key: AttrKey, base: BaseClassId) {
  const t = TRACK_BY_KEY[key];
  const p = (x: number) => `${(x * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  const m = (1 + t.m25).toLocaleString('pt-BR');
  switch (key) {
    case 'atk': return `+${p(t.per)} ${base === 'mage' ? 'ATQ Mág' : 'ATQ'} por nível · ×${m} a cada 25 · ×1,1 a cada 100`;
    case 'hp': return `+${p(t.per)} Vida por nível · ×${m} a cada 25 · ×1,1 a cada 100`;
    case 'def': return `+${p(t.per)} DEF por nível · ×${m} a cada 25 · ×1,1 a cada 100`;
    case 'critDmg': return `+${p(t.per)} Dano Crítico por nível · +${p(t.m25)} a cada 25`;
    case 'atkSpeed': return `+${p(t.per)} Vel. Ataque por nível (máx. ${t.max}) · +${p(t.m25)} a cada 25`;
    case 'gold': return `+${p(t.per)} de ouro por nível · +15% a cada 25`;
    case 'xp': return `+${p(t.per)} de XP por nível · +10% a cada 25`;
  }
}


/** Pesos da compra automática (simulador / botão Auto): custo ÷ peso decide a próxima trilha. */
export const AUTO_BUILD: Record<BaseClassId, Partial<Record<AttrKey, number>>> = {
  swordsman: { atk: 3, hp: 2.2, def: 1.6, critDmg: 1.2, atkSpeed: 1 },
  mage: { atk: 3.2, hp: 2, def: 1.2, critDmg: 1.4, atkSpeed: 0.8 },
  archer: { atk: 3, hp: 2, def: 1.2, critDmg: 1.6, atkSpeed: 1.2 },
};

/** Custo do sistema ANTIGO de atributos (só para devolver o ouro na migração v20). */
export const legacyAttrCostAt = (n: number) => Math.round(10 * Math.pow(1 + 0.18 * n, 2.4));
