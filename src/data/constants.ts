import { RARITIES } from '../types';
import type { PlayerSaveState, Rarity, StatKey } from '../types';

/** Chave do save do antigo modo Normal (só lida para migrar). */
export const LEGACY_NORMAL_KEY = 'idle-roguelike-save-v1';
/** Save do modo único: `${LEGACY_NORMAL_KEY}-fast`. */
export const saveKeyFor = (mode: string) => `${LEGACY_NORMAL_KEY}-${mode}`;
export const SAVE_VERSION = 26;
/** segundos (reais) até recomeçar sozinho no modo correr sem parar */
export const AUTO_RESTART_DELAY = 2.5;

/** Cidade inicial: runs do 0% começam dentro dela e saem pelo portão (x = 0). */
export const TOWN = { startX: -24 };

export const SIM_STEP = 1 / 30;          // passo fixo da simulação
export const PACK_SPACING: [number, number] = [11, 16];
export const SPAWN_AHEAD = 30;
export const AGGRO_RANGE = 11;
export const OUT_OF_COMBAT_REGEN = 0.06; // % da vida máx/s andando
/** Mochila em abas estilo Diablo: 7x5 = 35 espaços por aba. VIP ganha abas extras. */
export const INVENTORY_TAB_SIZE = 35;
export const INVENTORY_TABS_FREE = 2;
export const INVENTORY_TABS_VIP_EXTRA = 2;
/** Abas que são sempre do jogador: as grátis + as compradas na Loja. */
export const ownTabs = (save: PlayerSaveState) => INVENTORY_TABS_FREE + (save.shop?.owned.bag_tab ?? 0);
export const inventoryTabs = (save: PlayerSaveState) => ownTabs(save) + (save.settings.vip ? INVENTORY_TABS_VIP_EXTRA : 0);
export const inventoryCapacity = (save: PlayerSaveState) => inventoryTabs(save) * INVENTORY_TAB_SIZE;
/**
 * Determinação (anti-parede): cada queda sem avançar dá +GRIT_PER de ATQ, ATQ Mág. e Vida, até GRIT_MAX
 * acúmulos. Zera ao liberar um checkpoint novo ou concluir um ato. Corta a bola de neve de quem empaca.
 */
export const GRIT_PER = 0.05;
export const GRIT_MAX = 10;
export const gritMult = (stacks: number | undefined) => 1 + GRIT_PER * Math.min(GRIT_MAX, Math.max(0, stacks ?? 0));
export const VIP_BONUS = 0.2;            // +20% XP e Gold
export const AUTOSAVE_SECONDS = 5;

// ---------- Itens / economia ----------
export const RARITY_INFO: Record<Rarity, {
  label: string; color: string; statMult: number; affixes: number; costMult: number;
}> = {
  // cada raridade vale ~1,35× a anterior; o nível do item (a fase em que caiu) pesa junto
  common:    { label: 'Comum',    color: '#d4d4d8', statMult: 1.0, affixes: 0, costMult: 1 },
  uncommon:  { label: 'Incomum',  color: '#22c55e', statMult: 1.3, affixes: 1, costMult: 1.4 },
  rare:      { label: 'Raro',     color: '#3b82f6', statMult: 1.75, affixes: 2, costMult: 2 },
  epic:      { label: 'Épico',    color: '#a855f7', statMult: 2.4, affixes: 3, costMult: 3 },
  legendary: { label: 'Lendário', color: '#f59e0b', statMult: 3.2, affixes: 4, costMult: 4.2 },
  mythic:    { label: 'Mítico',   color: '#f43f5e', statMult: 4.3, affixes: 5, costMult: 5.8 },
  // 5 afixos é o máximo que cabe (não há mais status); o Divino só rola tiers altos (items.ts → MIN_TIER)
  divine:    { label: 'Divino',   color: '#67e8f9', statMult: 5.8, affixes: 5, costMult: 8 },
};
export const rarityAtLeast = (r: Rarity, min: Rarity) => RARITIES.indexOf(r) >= RARITIES.indexOf(min);

/**
 * Drops: ~40 itens por hora a jogo inteiro (um a cada ~90 s). O que muda ao longo da jornada é a
 * raridade (acts.ts → DROPS), não a quantidade.
 */
export const DROP_CHANCE = 0.019;
export const ELITE_DROP_CHANCE = 0.35;
/** Chefe da fase (1–9) e chefe do ato: chance de 1 item. A 1ª vitória sempre dá. */
export const STAGE_BOSS_DROP = 0.35;
export const ACT_BOSS_DROP = 0.35;
/** Multiplicador global de XP dos monstros (antes 0,35: subir de nível era lento de propósito). */
export const XP_GAIN_MULT = 1;
/** Itens na 1ª vitória contra o chefe do ato. */
export const BOSS_DROPS = 2;
/**
 * Fúria: lutas de chefe devem durar 25–60 s. Depois de BOSS_ENRAGE_AFTER o chefe ganha
 * +BOSS_ENRAGE_RAMP de ataque por segundo (em 15 s já bate 2x): sem Poder, o chefe vira muro.
 */
export const BOSS_ENRAGE_AFTER = 45;
export const BOSS_ENRAGE_RAMP = 0.08;

export const CRAFT_COST = 5;      // materiais da PRÓPRIA raridade por craft
/**
 * Custo de materiais do craft em cascata: 5 da própria raridade e, das DUAS de baixo, 5 × a distância.
 *   Incomum = 5 verde + 5 cinza · Raro = 5 azul + 5 verde + 10 cinza · Épico = 5 roxo + 5 azul + 10 verde…
 * Só duas para baixo: no fim do jogo os materiais mais simples param de cair.
 */
export function craftMats(rarity: Rarity): { rarity: Rarity; n: number }[] {
  const i = RARITIES.indexOf(rarity);
  const out = [{ rarity, n: CRAFT_COST }];
  for (let j = i - 1; j >= Math.max(0, i - 2); j--) out.push({ rarity: RARITIES[j], n: CRAFT_COST * (i - j) });
  return out;
}
/** Quantos crafts dá para fazer só com os materiais. */
export const craftsByMats = (mats: Record<string, number>, rarity: Rarity) =>
  Math.min(...craftMats(rarity).map((c) => Math.floor((mats[c.rarity] ?? 0) / c.n)));
/** Chance de o item criado na forja sair 1 raridade acima (exceto a mais alta). */
export const CRAFT_RARITY_UP_CHANCE = 0.02; // playtest: era 5%
export const MAX_UPGRADE = 15; // teto absoluto; o teto real vem da promoção (items.ts → maxUpgrade)
export const UPGRADE_STAT_BONUS = 0.15; // +15% por +1 em ATQ, DEF e Vida (até +15 → ×3,25)
/** Status em % (crítico, velocidade, regeneração): +5% por +1, senão estouram os tetos. */
export const UPGRADE_PCT_BONUS = 0.05;

export const STAT_LABEL: Record<StatKey, string> = {
  maxHp: 'Vida', atk: 'ATQ', matk: 'ATQ Mág', def: 'DEF', hpRegen: 'Regen',
  atkSpeed: 'Vel. Atq', critChance: 'Crítico', critMult: 'Dano Crít', moveSpeed: 'Vel. Mov',
};
/** Stats percentuais/fracionários (não escalam com itemLevel, exibidos com %) */
export const PCT_STATS: StatKey[] = ['atkSpeed', 'critChance', 'critMult', 'moveSpeed', 'hpRegen'];
export const upgradeMult = (k: StatKey, upgrade: number) => 1 + upgrade * (PCT_STATS.includes(k) ? UPGRADE_PCT_BONUS : UPGRADE_STAT_BONUS);

/** Offline (jogo fechado): rende OFFLINE_RATE do ritmo online de ouro e XP, até OFFLINE_CAP_SECS fora. Sem itens, pets, atos ou chefes. */
export const OFFLINE_RATE = 0.5;
/** VIP: offline rende 75% do ritmo online (em vez de 50%). */
export const OFFLINE_RATE_VIP = 0.75;
export const offlineRate = (vip: boolean) => (vip ? OFFLINE_RATE_VIP : OFFLINE_RATE);
export const OFFLINE_CAP_SECS = 12 * 3600;
/** @deprecated stamina antiga (mantida só para saves antigos) */
export const OFFLINE_STAMINA_CAP = OFFLINE_CAP_SECS;
/** Tempo fora mínimo (s) para contar como offline. */
export const OFFLINE_MIN_AWAY = 60;
/** Sem ritmo medido (jogou menos que isso, em s): uma simulação curta do personagem estima o ritmo. */
export const OFFLINE_MIN_RATE = 60;
/** Duração (s de jogo) dessa simulação. */
export const OFFLINE_SIM_SECS = 180;
/** Janela (s de jogo) usada para medir o ritmo de ganhos. */
export const OFFLINE_RATE_WINDOW = 3600;
