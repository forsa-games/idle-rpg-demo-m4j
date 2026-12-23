// =====================================================================
//  Perks (v21) — mecânicas de build com progressão infinita.
//  - O Treino (ouro) é a base numérica; os Perks são mecânicas e sinergias.
//  - Núcleos de Perk vêm de MARCOS, não de nível pingado:
//      a cada 5 níveis (+1) · 1ª conclusão de cada Ato (+1) · cada Promoção (+2).
//    Tudo isso continua ao infinito.
//  - Perks de COMBATE vão em slots (até 4). Foram desenhados para valer no farm
//    e nos chefes ao mesmo tempo: não há presets nem troca antes de luta.
//  - PASSIVAS (ouro, XP, materiais, baú, sorte) não ocupam slot: ficam sempre ativas.
//  - Sem rank máximo. A cada 5 ranks o perk DESPERTA (I, II, III…): todos os
//    efeitos ganham +25% e alguns perks ganham uma mecânica nova.
//    Custo do próximo rank: 1 + ⌊rank/5⌋ núcleos.
// =====================================================================
import type { PlayerSaveState } from '../types';
import { actsCleared, globalActLabel, globalActReached } from './stages';

export type TalentEffect =
  // combate
  | 'execute' | 'executeRamp' | 'secondChance' | 'leech' | 'frenzy' | 'bossDmg' | 'bossGuard' | 'cdr' | 'skillDmg'
  | 'doubleHit' | 'block' | 'thorns' | 'journey' | 'petBoost'
  // passivas
  | 'salvageBonus' | 'bossExtraDrop' | 'luck' | 'goldPct' | 'xpPct';

export type PerkKind = 'combat' | 'passive';
export interface PerkUnlock { level?: number; act?: number; promo?: number }

export interface PerkDef {
  id: string;
  kind: PerkKind;
  name: string;
  icon: string;
  color: string;
  /** efeito base por rank (antes do Despertar) e teto opcional */
  effects: { effect: TalentEffect; per: number; cap?: number }[];
  /** descrição com os valores atuais (v = valor do efeito i já com Despertar) */
  desc: (v: number[], save: PlayerSaveState) => string;
  /** mecânica extra liberada em cada Despertar (índice 1 = Despertar I) */
  awaken?: Record<number, string>;
  /** para de subir quando todos os efeitos batem o teto (não gasta núcleo à toa) */
  maxAtCap?: boolean;
  flavor: string;
  unlock: PerkUnlock;
}

const pct = (v: number) => `${(Math.round(v * 1000) / 10).toString().replace('.', ',')}%`;

/** Atos concluídos = chefes de ato (fase 10) vencidos em todas as dificuldades (0..40). */
export { actsCleared };

export const PERKS: PerkDef[] = [
  // ---------------- combate (slots) ----------------
  { id: 'frenzy', kind: 'combat', name: 'Frenesi', icon: '💢', color: '#fb923c', unlock: { level: 1 },
    effects: [{ effect: 'frenzy', per: 0.05 }],
    desc: (v) => `+${pct(v[0])} Vel. Ataque por alguns segundos ao abater OU a cada 8 acertos no mesmo alvo`,
    awaken: { 1: 'o Frenesi dura 6 s (antes 4 s)' }, flavor: 'Embala em grupos e em lutas longas.' },
  { id: 'vamp', kind: 'combat', name: 'Vampirismo', icon: '🩸', color: '#e11d48', unlock: { level: 5 },
    effects: [{ effect: 'leech', per: 0.0005, cap: 0.01 }],
    desc: (v) => `Cada ataque básico que acerta cura ${pct(v[0])} da vida máxima`, flavor: 'Quanto mais rápido bate, mais aguenta.' },
  { id: 'haste', kind: 'combat', name: 'Mente Ágil', icon: '⏳', color: '#38bdf8', unlock: { act: 2 },
    effects: [{ effect: 'cdr', per: 0.03, cap: 0.5 }, { effect: 'skillDmg', per: 0.05 }],
    desc: (v) => `−${pct(v[0])} recarga e +${pct(v[1])} dano das habilidades`, flavor: 'Build de habilidades (Mago adora).' },
  { id: 'bosshunter', kind: 'combat', name: 'Caçador de Chefes', icon: '👑', color: '#f5c451', unlock: { act: 3 },
    effects: [{ effect: 'bossDmg', per: 0.06 }, { effect: 'bossGuard', per: 0.025, cap: 0.6 }],
    desc: (v) => `+${pct(v[0])} dano e −${pct(v[1])} dano recebido de chefes, elites e arenas`, flavor: 'Para o chefe que te barra.' },
  { id: 'bastion', kind: 'combat', name: 'Bastião', icon: '🛡️', color: '#93c5fd', unlock: { act: 4 },
    effects: [{ effect: 'block', per: 0.02, cap: 0.4 }, { effect: 'thorns', per: 0.3 }],
    desc: (v) => `${pct(v[0])} de chance de bloquear um golpe e devolve ${pct(v[1])} da sua DEF como dano`, flavor: 'Tanque que machuca.' },
  { id: 'journey', kind: 'combat', name: 'Marca da Jornada', icon: '🧭', color: '#a3e635', unlock: { act: 5 },
    effects: [{ effect: 'journey', per: 0.0012 }], // 40 atos na jornada (antes ~16): mesmo teto
    desc: (v, s) => `+${pct(v[0])} de dano e de vida POR ATO concluído (agora: +${pct(v[0] * actsCleared(s))})`,
    flavor: 'Cresce sozinho a cada ato novo, para sempre.' },
  { id: 'double', kind: 'combat', name: 'Ataque Duplo', icon: '⚔️', color: '#e5e7eb', unlock: { promo: 2 },
    effects: [{ effect: 'doubleHit', per: 0.025, cap: 1 }],
    desc: (v) => `${pct(v[0])} de chance de o ataque básico acertar 2 vezes`, flavor: 'Mais dano sem mexer no crítico.' },
  { id: 'bond', kind: 'combat', name: 'Elo Selvagem', icon: '🐾', color: '#2dd4bf', unlock: { promo: 2 },
    effects: [{ effect: 'petBoost', per: 0.06 }],
    desc: (v) => `+${pct(v[0])} na força das passivas e das habilidades dos pets equipados`, flavor: 'Seus pets lutam como chefes.' },
  { id: 'executor', kind: 'combat', name: 'Executor', icon: '☠️', color: '#f87171', unlock: { promo: 3 },
    effects: [{ effect: 'execute', per: 0.08 }, { effect: 'executeRamp', per: 0.008 }],
    desc: (v) => `+${pct(v[0])} dano em inimigos com pouca vida; contra o mesmo chefe, +${pct(v[1])} a cada 5 s ou barra (máx. 10x)`,
    awaken: { 1: 'o bônus de execução vale abaixo de 40% de vida (antes 30%)' }, flavor: 'Termina lutas longas.' },
  { id: 'second', kind: 'combat', name: 'Segunda Chance', icon: '✨', color: '#fde68a', unlock: { promo: 4 },
    effects: [{ effect: 'secondChance', per: 0.08, cap: 1 }],
    desc: (v) => `Um golpe fatal te deixa com ${pct(v[0])} de vida, 1,5 s invulnerável e +30% ATQ por 5 s`,
    awaken: { 2: 'salva você 2 vezes por run (antes 1)' }, flavor: 'Sobrevive a um erro por run.' },
  // ---------------- passivas (sem slot, sempre ativas) ----------------
  { id: 'fortune', kind: 'passive', name: 'Fortuna', icon: '💰', color: '#facc15', unlock: { level: 1 },
    effects: [{ effect: 'goldPct', per: 0.015, cap: 0.1 }], maxAtCap: true, // teto 10% (rank 6)
    desc: (v) => `+${pct(v[0])} de ouro${v[0] >= 0.1 ? ' (máx.)' : ''}`, flavor: 'Mais treino por minuto.' },
  { id: 'wisdom', kind: 'passive', name: 'Sabedoria', icon: '📚', color: '#c4b5fd', unlock: { level: 10 },
    effects: [{ effect: 'xpPct', per: 0.01, cap: 0.1 }], maxAtCap: true, // teto 10% (rank 8)
    desc: (v) => `+${pct(v[0])} de XP${v[0] >= 0.1 ? ' (máx.)' : ''}`, flavor: 'Níveis (e núcleos) mais rápido.' },
  { id: 'recycle', kind: 'passive', name: 'Reciclagem', icon: '♻️', color: '#34d399', unlock: { act: 2 },
    effects: [{ effect: 'salvageBonus', per: 0.05 }],
    desc: (v) => `+${pct(v[0])} de materiais ao quebrar itens`, flavor: 'Mais upgrades e forja.' },
  { id: 'chest', kind: 'passive', name: 'Baú do Chefe', icon: '🧰', color: '#c084fc', unlock: { act: 3 },
    effects: [{ effect: 'bossExtraDrop', per: 0.06, cap: 1 }],
    desc: (v) => `${pct(v[0])} de chance do chefe dar 1 item a mais`, flavor: 'Farmar chefe rende mais.' },
  { id: 'luck', kind: 'passive', name: 'Sorte Grande', icon: '🍀', color: '#4ade80', unlock: { promo: 2 },
    effects: [{ effect: 'luck', per: 0.04, cap: 0.75 }],
    desc: (v) => `${pct(v[0])} de chance de rolar a raridade 2x (fica a melhor) e de subir 1 Tier nos status do item`, flavor: 'Itens melhores, mesma tabela do ato.' },
];
export const PERK_BY_ID: Record<string, PerkDef> = Object.fromEntries(PERKS.map((p) => [p.id, p]));
export const COMBAT_PERKS = PERKS.filter((p) => p.kind === 'combat');
export const PASSIVE_PERKS = PERKS.filter((p) => p.kind === 'passive');

/** Slots de combate e o que abre cada um. */
export const COMBAT_SLOTS: PerkUnlock[] = [{ level: 1 }, { level: 25 }, { level: 70 }, { promo: 5 }];

// ---------------- núcleos (pontos) por marcos ----------------
export const CORE_LEVEL_STEP = 5;
export const CORES_PER_ACT = 1;
export const CORES_PER_PROMO = 2;

/** Núcleos dos chefes da Torre vencidos: +1 por chefe até o andar 90, +2 do 100 em diante. */
export function towerCores(best: number) {
  const bosses = Math.floor(best / 10);
  return bosses + Math.max(0, bosses - 9);
}

export const coresFromLevel = (save: PlayerSaveState) => Math.floor(save.level / CORE_LEVEL_STEP);
export const talentPointsEarned = (save: PlayerSaveState) =>
  coresFromLevel(save) + actsCleared(save) * CORES_PER_ACT + (save.promotionRank ?? 0) * CORES_PER_PROMO + towerCores(save.tower?.best ?? 0);

/** Custo do próximo rank (rank atual r → r+1). */
export const rankCost = (r: number) => 1 + Math.floor(r / 5);
export const rankTotalCost = (r: number) => { let t = 0; for (let i = 0; i < r; i++) t += rankCost(i); return t; };
/** Despertar: 0 (nenhum), I no rank 5, II no 10… */
export const awakenTier = (r: number) => Math.floor(r / 5);
export const awakenMult = (r: number) => 1 + 0.25 * awakenTier(r);
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const roman = (n: number) => ROMAN[n] ?? String(n);

export type PerksState = PlayerSaveState['perks'];
export const emptyPerks = (): PerksState => ({ ranks: {}, slots: [null, null, null, null] });
const perksOf = (save: PlayerSaveState) => save.perks ?? emptyPerks();

/** Ato global alcançado (1..40: Fácil I..X, Médio I..X, ...). Os desbloqueios "Ato N" usam esta escala. */
const actReached = (save: PlayerSaveState) => globalActReached(save);
export const unlockMet = (save: PlayerSaveState, u: PerkUnlock) =>
  save.level >= (u.level ?? 1) && actReached(save) >= (u.act ?? 1) && (save.promotionRank ?? 0) >= (u.promo ?? 0);
export const perkUnlocked = (save: PlayerSaveState, p: PerkDef) => unlockMet(save, p.unlock);
const PROMO_NAMES = ['', 'Ferro', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Esmeralda', 'Diamante', 'Mithril', 'Adamante', 'Éter'];
export function unlockText(u: PerkUnlock) {
  return [u.level && u.level > 1 ? `Nv ${u.level}` : '', u.act ? globalActLabel(u.act) : '', u.promo ? `Promoção ${PROMO_NAMES[u.promo]}` : ''].filter(Boolean).join(' · ') || 'desde o início';
}

export const perkRank = (save: PlayerSaveState, id: string) => perksOf(save).ranks[id] ?? 0;
export const openCombatSlots = (save: PlayerSaveState) => COMBAT_SLOTS.filter((u) => unlockMet(save, u)).length;

/** Valor de cada efeito do perk num rank (com Despertar e teto). */
export function perkValues(p: PerkDef, r: number): number[] {
  const m = awakenMult(r);
  return p.effects.map((e) => (e.cap !== undefined ? Math.min(e.cap, e.per * r * m) : e.per * r * m));
}

/** Rank máximo do perk (Infinity = sem limite): o primeiro rank em que todos os efeitos batem o teto. */
export function perkMaxRank(p: PerkDef): number {
  if (!p.maxAtCap) return Infinity;
  for (let r = 1; r <= 500; r++) if (p.effects.every((e, i) => e.cap !== undefined && perkValues(p, r)[i] >= e.cap - 1e-9)) return r;
  return Infinity;
}
export const perkMaxed = (save: PlayerSaveState, p: PerkDef) => perkRank(save, p.id) >= perkMaxRank(p);

/** Perks valendo agora: combate nos slots abertos + todas as passivas aprendidas. */
export function activePerks(save: PlayerSaveState): string[] {
  const p = perksOf(save);
  const combat = (p.slots ?? []).slice(0, openCombatSlots(save)).filter((x): x is string => !!x);
  const passive = PASSIVE_PERKS.filter((d) => (p.ranks[d.id] ?? 0) > 0).map((d) => d.id);
  return [...combat, ...passive];
}
export const isEquipped = (save: PlayerSaveState, id: string) => (perksOf(save).slots ?? []).slice(0, openCombatSlots(save)).includes(id);

export const talentPointsSpent = (save: PlayerSaveState) => Object.values(perksOf(save).ranks).reduce((a, r) => a + rankTotalCost(r), 0);
export const freeTalentPoints = (save: PlayerSaveState) => talentPointsEarned(save) - talentPointsSpent(save);

/** Há algo em que gastar os núcleos agora? (badge) */
export function canSpendPerks(save: PlayerSaveState) {
  const free = freeTalentPoints(save);
  return free > 0 && PERKS.some((p) => perkUnlocked(save, p) && rankCost(perkRank(save, p.id)) <= free);
}

/** Próximos marcos que dão núcleos (para a UI). */
export function nextCoreMilestones(save: PlayerSaveState) {
  const nextLv = (Math.floor(save.level / CORE_LEVEL_STEP) + 1) * CORE_LEVEL_STEP;
  return { level: nextLv, act: actReached(save), promo: (save.promotionRank ?? 0) + 1 };
}

/** Soma de um efeito dos perks valendo agora. */
export function talent(save: PlayerSaveState, effect: TalentEffect) {
  let v = 0;
  for (const id of activePerks(save)) {
    const p = PERK_BY_ID[id];
    if (!p || !perkUnlocked(save, p)) continue;
    const vals = perkValues(p, perkRank(save, id));
    p.effects.forEach((e, i) => { if (e.effect === effect) v += vals[i]; });
  }
  return v;
}
/** Despertar atual de um perk SE ele estiver valendo (0 se não). */
export function activeAwaken(save: PlayerSaveState, id: string) {
  return activePerks(save).includes(id) ? awakenTier(perkRank(save, id)) : 0;
}

export const doubleHitChance = (save: PlayerSaveState) => talent(save, 'doubleHit');
/**
 * Maestria: cada rank dos perks de COMBATE em uso dá também +MASTERY_PER de ATQ e Vida. Assim todo núcleo
 * gasto na build aparece no Poder, qualquer que seja o perk.
 */
export const MASTERY_PER = 0.03;
export function masteryBonus(save: PlayerSaveState) {
  const p = perksOf(save);
  return (p.slots ?? []).slice(0, openCombatSlots(save)).reduce((t, id) => t + (id && PERK_BY_ID[id] && perkUnlocked(save, PERK_BY_ID[id]) ? perkRank(save, id) : 0), 0) * MASTERY_PER;
}
/** Marca da Jornada: bônus total de dano/vida. */
export const journeyBonus = (save: PlayerSaveState) => talent(save, 'journey') * actsCleared(save);
export const petBoost = (save: PlayerSaveState) => talent(save, 'petBoost');
/** Multiplicador de preço (sem desconto hoje; mantido para as contas). */
export const priceMult = (_save?: PlayerSaveState) => 1;
export const salvageBonus = (save: PlayerSaveState) => talent(save, 'salvageBonus');

// ---------------- distribuição automática ----------------
type BaseId = 'swordsman' | 'mage' | 'archer';
/** Ordem de combate por classe + peso das passivas. */
export const AUTO_PERKS: Record<BaseId, { combat: string[]; passive: Record<string, number> }> = {
  swordsman: { combat: ['second', 'journey', 'executor', 'bosshunter', 'bastion', 'vamp', 'frenzy', 'bond', 'double', 'haste'], passive: { fortune: 0.5, wisdom: 0.3, recycle: 0.2, chest: 0.2, luck: 0.3 } },
  mage: { combat: ['second', 'haste', 'journey', 'executor', 'bosshunter', 'bond', 'frenzy', 'double', 'vamp', 'bastion'], passive: { fortune: 0.5, wisdom: 0.3, recycle: 0.2, chest: 0.2, luck: 0.3 } },
  archer: { combat: ['second', 'journey', 'executor', 'double', 'frenzy', 'bosshunter', 'vamp', 'bond', 'haste', 'bastion'], passive: { fortune: 0.5, wisdom: 0.3, recycle: 0.2, chest: 0.2, luck: 0.3 } },
};

/**
 * Distribui os núcleos livres (função pura, usada pelo botão Auto, pelo simulador e pela migração):
 * 1) preenche os slots abertos com `combatOrder` (só liberados), mantendo o que já está lá se `keepSlots`;
 * 2) gasta: sobe sempre o candidato com menor rank/peso (combate peso 1, passivas pelo peso dado).
 */
export function allocatePerks(save: PlayerSaveState, combatOrder: string[], passiveW: Record<string, number>, keepSlots = false) {
  const p = save.perks;
  const open = openCombatSlots(save);
  const want = combatOrder.filter((id) => PERK_BY_ID[id]?.kind === 'combat' && perkUnlocked(save, PERK_BY_ID[id]));
  if (!keepSlots) {
    const pick = want.slice(0, open);
    p.slots = [0, 1, 2, 3].map((i) => pick[i] ?? null);
  } else {
    for (const id of want) {
      if (p.slots.slice(0, open).includes(id)) continue;
      const i = p.slots.slice(0, open).indexOf(null);
      if (i < 0) break;
      p.slots[i] = id;
    }
  }
  const cands: { id: string; w: number }[] = [
    ...p.slots.slice(0, open).filter((x): x is string => !!x).map((id) => ({ id, w: 1 })),
    ...Object.entries(passiveW).filter(([id]) => PERK_BY_ID[id] && perkUnlocked(save, PERK_BY_ID[id])).map(([id, w]) => ({ id, w })),
  ];
  for (let guard = 0; guard < 2000; guard++) {
    const free = freeTalentPoints(save);
    const best = cands.filter((c) => rankCost(perkRank(save, c.id)) <= free && !perkMaxed(save, PERK_BY_ID[c.id]))
      .sort((a, b) => (perkRank(save, a.id) + 1) / a.w - (perkRank(save, b.id) + 1) / b.w)[0];
    if (!best) break;
    p.ranks[best.id] = perkRank(save, best.id) + 1;
  }
}
