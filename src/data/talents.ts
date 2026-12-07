// =====================================================================
//  Talentos: 3 ramos (Ofensivo / Defensivo / Utilidade) com 9 nós e
//  EXATAMENTE 33 pontos cada = 99 pontos.
//  Pontos: 1 por nível do 1 ao 99 (99 pontos, nunca sobra nem falta).
//  Nível 100: 1 Ponto Supremo para o nó especial "Ascensão Suprema".
//  Pré-requisito: o nó de cima precisa ter `reqRank` pontos.
// =====================================================================
import type { PlayerSaveState } from '../types';

export type TalentBranch = 'off' | 'def' | 'util';

/** Efeitos que os talentos podem dar (somados por rank). */
export type TalentEffect =
  // ofensivo
  | 'dmgPct' | 'critChance' | 'atkSpeedPct' | 'critDmg' | 'armorPen' | 'bossDmg' | 'skillDmg' | 'cdr' | 'execute'
  // defensivo
  | 'hpPct' | 'defPct' | 'regenPct' | 'block' | 'thorns' | 'leech' | 'bossGuard' | 'dmgReduction' | 'secondChance'
  // utilidade
  | 'goldPct' | 'xpPct' | 'moveSpeedPct' | 'discount' | 'salvageBonus' | 'dropPct' | 'eliteGold' | 'bossExtraDrop' | 'luck';

export interface TalentDef {
  id: string;
  branch: TalentBranch;
  tier: 0 | 1 | 2 | 3 | 4;
  col: 0 | 1 | 2;          // posição na grade do ramo (0 = esquerda, 1 = centro, 2 = direita)
  name: string;
  icon: string;
  max: number;             // ranks
  effect: TalentEffect;
  per: number;             // valor por rank
  desc: (v: number) => string;
  req?: string;            // id do nó de cima
  keystone?: boolean;
}

const pct = (v: number) => `${(Math.round(v * 1000) / 10).toString().replace('.', ',')}%`;

export const BRANCHES: { id: TalentBranch; name: string; icon: string; color: string }[] = [
  { id: 'off', name: 'Ofensivo', icon: '⚔️', color: '#f87171' },
  { id: 'def', name: 'Defensivo', icon: '🛡️', color: '#60a5fa' },
  { id: 'util', name: 'Utilidade', icon: '💰', color: '#fbbf24' },
];

// Cada ramo: 5 + (5+5) + (5+3+5) + (2+2) + 1 = 33 pontos
export const TALENTS: TalentDef[] = [
  // ---------------- Ofensivo ----------------
  { id: 'sharp', branch: 'off', tier: 0, col: 1, name: 'Lâmina Afiada', icon: '🗡️', max: 5, effect: 'dmgPct', per: 0.03, desc: (v) => `+${pct(v)} de dano` },
  { id: 'eye', branch: 'off', tier: 1, col: 0, name: 'Olho Certeiro', icon: '🎯', max: 5, effect: 'critChance', per: 0.015, desc: (v) => `+${pct(v)} de chance de crítico`, req: 'sharp' },
  { id: 'fury', branch: 'off', tier: 1, col: 2, name: 'Fúria', icon: '💢', max: 5, effect: 'atkSpeedPct', per: 0.025, desc: (v) => `+${pct(v)} de velocidade de ataque`, req: 'sharp' },
  { id: 'brutal', branch: 'off', tier: 2, col: 0, name: 'Golpe Brutal', icon: '💥', max: 5, effect: 'critDmg', per: 0.07, desc: (v) => `+${pct(v)} de dano crítico`, req: 'eye' },
  { id: 'pierce', branch: 'off', tier: 2, col: 1, name: 'Perfurar', icon: '🔱', max: 3, effect: 'armorPen', per: 0.08, desc: (v) => `Ignora ${pct(v)} da defesa dos inimigos`, req: 'sharp' },
  { id: 'hunter', branch: 'off', tier: 2, col: 2, name: 'Caçador de Chefes', icon: '👑', max: 5, effect: 'bossDmg', per: 0.05, desc: (v) => `+${pct(v)} de dano contra chefes`, req: 'fury' },
  { id: 'technique', branch: 'off', tier: 3, col: 0, name: 'Mestre das Técnicas', icon: '📜', max: 2, effect: 'skillDmg', per: 0.08, desc: (v) => `+${pct(v)} de dano das habilidades`, req: 'brutal' },
  { id: 'haste', branch: 'off', tier: 3, col: 2, name: 'Mente Ágil', icon: '⏳', max: 2, effect: 'cdr', per: 0.06, desc: (v) => `−${pct(v)} de recarga das habilidades`, req: 'hunter' },
  { id: 'execute', branch: 'off', tier: 4, col: 1, name: 'Executor', icon: '☠️', max: 1, effect: 'execute', per: 0.35, keystone: true, desc: (v) => `+${pct(v)} de dano em inimigos abaixo de 30% de vida`, req: 'technique' },
  // ---------------- Defensivo ----------------
  { id: 'iron', branch: 'def', tier: 0, col: 1, name: 'Vigor', icon: '❤️', max: 5, effect: 'hpPct', per: 0.04, desc: (v) => `+${pct(v)} de vida máxima` },
  { id: 'plate', branch: 'def', tier: 1, col: 0, name: 'Couraça', icon: '🛡️', max: 5, effect: 'defPct', per: 0.05, desc: (v) => `+${pct(v)} de defesa`, req: 'iron' },
  { id: 'regen', branch: 'def', tier: 1, col: 2, name: 'Regeneração', icon: '🌿', max: 5, effect: 'regenPct', per: 0.0015, desc: (v) => `Regenera ${pct(v)} da vida máx. por segundo`, req: 'iron' },
  { id: 'block', branch: 'def', tier: 2, col: 0, name: 'Bloqueio', icon: '🧱', max: 5, effect: 'block', per: 0.025, desc: (v) => `${pct(v)} de chance de bloquear um golpe inteiro`, req: 'plate' },
  { id: 'thorns', branch: 'def', tier: 2, col: 1, name: 'Espinhos', icon: '🌵', max: 3, effect: 'thorns', per: 0.1, desc: (v) => `Devolve ${pct(v)} do dano recebido ao atacante`, req: 'iron' },
  { id: 'leech', branch: 'def', tier: 2, col: 2, name: 'Vampirismo', icon: '🩸', max: 5, effect: 'leech', per: 0.01, desc: (v) => `Cura ${pct(v)} do dano causado`, req: 'regen' },
  { id: 'bossguard', branch: 'def', tier: 3, col: 0, name: 'Muralha', icon: '🏰', max: 2, effect: 'bossGuard', per: 0.06, desc: (v) => `−${pct(v)} de dano recebido de chefes`, req: 'block' },
  { id: 'tough', branch: 'def', tier: 3, col: 2, name: 'Pele Grossa', icon: '🦏', max: 2, effect: 'dmgReduction', per: 0.03, desc: (v) => `−${pct(v)} de todo dano recebido`, req: 'leech' },
  { id: 'second', branch: 'def', tier: 4, col: 1, name: 'Segunda Chance', icon: '✨', max: 1, effect: 'secondChance', per: 0.3, keystone: true, desc: (v) => `1x por run: um golpe fatal te deixa com ${pct(v)} de vida`, req: 'bossguard' },
  // ---------------- Utilidade / Economia ----------------
  { id: 'greed', branch: 'util', tier: 0, col: 1, name: 'Ganância', icon: '🪙', max: 5, effect: 'goldPct', per: 0.05, desc: (v) => `+${pct(v)} de ouro` },
  { id: 'wisdom', branch: 'util', tier: 1, col: 0, name: 'Sabedoria', icon: '📘', max: 5, effect: 'xpPct', per: 0.04, desc: (v) => `+${pct(v)} de experiência`, req: 'greed' },
  { id: 'boots', branch: 'util', tier: 1, col: 2, name: 'Passos Leves', icon: '👟', max: 5, effect: 'moveSpeedPct', per: 0.03, desc: (v) => `+${pct(v)} de velocidade de movimento`, req: 'greed' },
  { id: 'bargain', branch: 'util', tier: 2, col: 0, name: 'Barganha', icon: '🤝', max: 5, effect: 'discount', per: 0.04, desc: (v) => `−${pct(v)} no ouro da forja, upgrades e viagens`, req: 'wisdom' },
  { id: 'recycle', branch: 'util', tier: 2, col: 1, name: 'Reciclagem', icon: '♻️', max: 3, effect: 'salvageBonus', per: 0.1, desc: (v) => `+${pct(v)} de materiais ao quebrar itens`, req: 'greed' },
  { id: 'scavenger', branch: 'util', tier: 2, col: 2, name: 'Faro de Tesouro', icon: '🎁', max: 5, effect: 'dropPct', per: 0.08, desc: (v) => `+${pct(v)} de chance de drop`, req: 'boots' },
  { id: 'bounty', branch: 'util', tier: 3, col: 0, name: 'Recompensa', icon: '💎', max: 2, effect: 'eliteGold', per: 0.15, desc: (v) => `+${pct(v)} de ouro de elites e chefes`, req: 'bargain' },
  { id: 'chest', branch: 'util', tier: 3, col: 2, name: 'Baú do Chefe', icon: '🧰', max: 2, effect: 'bossExtraDrop', per: 0.15, desc: (v) => `${pct(v)} de chance do chefe dar 1 item a mais`, req: 'scavenger' },
  { id: 'luck', branch: 'util', tier: 4, col: 1, name: 'Sorte Grande', icon: '🍀', max: 1, effect: 'luck', per: 0.25, keystone: true, desc: (v) => `${pct(v)} de chance de rolar a raridade 2x e ficar com a melhor (mesma tabela do ato)`, req: 'chest' },
];

export const TALENT_BY_ID: Record<string, TalentDef> = Object.fromEntries(TALENTS.map((t) => [t.id, t]));

/** Pontos de cada ramo e da árvore inteira (33 x 3 = 99). */
export const branchPoints = (b: TalentBranch) => TALENTS.filter((t) => t.branch === b).reduce((a, t) => a + t.max, 0);
export const TREE_POINTS = TALENTS.reduce((a, t) => a + t.max, 0);

/** Pontos exigidos no nó de cima para liberar este. */
export const reqRank = (t: TalentDef) => {
  const parent = t.req ? TALENT_BY_ID[t.req] : null;
  return parent ? Math.min(3, parent.max) : 0;
};

export const talentRank = (save: PlayerSaveState, id: string) => save.talents?.[id] ?? 0;

/** Soma de um efeito em todos os talentos. */
export function talent(save: PlayerSaveState, effect: TalentEffect) {
  let v = 0;
  for (const t of TALENTS) if (t.effect === effect) v += talentRank(save, t.id) * t.per;
  return v;
}

/** Nível que fecha a árvore e nível do Ponto Supremo. */
export const TREE_MAX_LEVEL = 99;
export const SUPREME_LEVEL = 100;

/** Pontos da árvore: 1 por nível do 1 ao 99 (nível 99 = 99 pontos = árvore completa). */
export const talentPointsEarned = (save: PlayerSaveState) => Math.min(save.level, TREE_MAX_LEVEL);
export const talentPointsSpent = (save: PlayerSaveState) => TALENTS.reduce((a, t) => a + talentRank(save, t.id), 0);
export const freeTalentPoints = (save: PlayerSaveState) => talentPointsEarned(save) - talentPointsSpent(save);

export type TalentState = 'locked' | 'available' | 'partial' | 'maxed';
export function talentState(save: PlayerSaveState, t: TalentDef): TalentState {
  const r = talentRank(save, t.id);
  if (r >= t.max) return 'maxed';
  if (t.req && talentRank(save, t.req) < reqRank(t)) return 'locked';
  return r > 0 ? 'partial' : 'available';
}

// ---------------------------------------------------------------------
//  Ascensão Suprema (nível 100): 1 Ponto Supremo, 3 efeitos juntos.
// ---------------------------------------------------------------------
export const SUPREME_ID = 'supreme';
export const SUPREME = {
  doubleHit: 0.05,        // ⚔️ 5% de chance de o ataque acertar 2 vezes
  lowHpThreshold: 0.4,    // 🛡️ abaixo de 40% de vida:
  lowHpDmgTaken: 0.1,     //     −10% de dano recebido
  lowHpRegen: 0.5,        //     +50% de regeneração
  rarityUp: 0.05,         // 👑 5% de chance de um drop subir +1 raridade (exceto Lendário)
  goldBonus: 0.05,        //     +5% de ouro
  salvageBonus: 0.05,     //     +5% de materiais ao quebrar na forja
};
export const hasSupreme = (save: PlayerSaveState) => talentRank(save, SUPREME_ID) > 0;
export const supremeAvailable = (save: PlayerSaveState) => save.level >= SUPREME_LEVEL && !hasSupreme(save);

/** Multiplicador de preço em ouro (Barganha). */
export const priceMult = (save?: PlayerSaveState) => (save ? 1 - talent(save, 'discount') : 1);

/** Bônus total de materiais ao quebrar (Reciclagem + Ascensão Suprema). */
export const salvageBonus = (save: PlayerSaveState) => talent(save, 'salvageBonus') + (hasSupreme(save) ? SUPREME.salvageBonus : 0);
