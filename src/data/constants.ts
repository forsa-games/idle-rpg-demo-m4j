import type { Rarity, StatKey } from '../types';

export const SAVE_KEY = 'idle-roguelike-save-v1';
export const SAVE_VERSION = 9;
/** segundos (reais) até recomeçar sozinho no modo correr sem parar */
export const AUTO_RESTART_DELAY = 2.5;

/** Cidade inicial: runs do 0% começam dentro dela e saem pelo portão (x = 0). */
export const TOWN = { startX: -24 };

export const SIM_STEP = 1 / 30;          // passo fixo da simulação
export const PACK_SPACING: [number, number] = [11, 16];
export const SPAWN_AHEAD = 30;
export const AGGRO_RANGE = 11;
export const OUT_OF_COMBAT_REGEN = 0.06; // % da vida máx/s andando
export const LEVEL_CAP = 50;
/** Mochila em abas estilo Diablo: 7x5 = 35 espaços por aba. VIP ganha abas extras. */
export const INVENTORY_TAB_SIZE = 35;
export const INVENTORY_TABS_FREE = 2;
export const INVENTORY_TABS_VIP_EXTRA = 2;
export const inventoryTabs = (vip: boolean) => INVENTORY_TABS_FREE + (vip ? INVENTORY_TABS_VIP_EXTRA : 0);
export const inventoryCapacity = (vip: boolean) => inventoryTabs(vip) * INVENTORY_TAB_SIZE;
export const VIP_BONUS = 0.2;            // +20% XP e Gold
export const AUTOSAVE_SECONDS = 5;

// ---------- Itens / economia ----------
export const RARITY_INFO: Record<Rarity, {
  label: string; color: string; statMult: number; affixes: number; costMult: number;
}> = {
  normal:    { label: 'Normal',   color: '#a1a1aa', statMult: 1.0, affixes: 0, costMult: 1 },
  common:    { label: 'Comum',    color: '#f4f4f5', statMult: 1.3, affixes: 1, costMult: 1.5 },
  rare:      { label: 'Raro',     color: '#3b82f6', statMult: 1.8, affixes: 2, costMult: 3 },
  epic:      { label: 'Épico',    color: '#a855f7', statMult: 2.6, affixes: 3, costMult: 6 },
  legendary: { label: 'Lendário', color: '#f59e0b', statMult: 4.0, affixes: 4, costMult: 12 },
};

export const DROP_CHANCE = 0.22;
export const BOSS_DROPS = 3;
/** Fúria: após X s o chefe ganha +3% de ataque por segundo (evita lutas infinitas). */
export const BOSS_ENRAGE_AFTER = 120;

export const CRAFT_COST = 5;      // materiais da raridade X -> item aleatório raridade X
export const MAX_UPGRADE = 10;
export const UPGRADE_STAT_BONUS = 0.1; // +10% stats por +1

export const STAT_LABEL: Record<StatKey, string> = {
  maxHp: 'Vida', atk: 'ATQ', matk: 'ATQ Mág', def: 'DEF', hpRegen: 'Regen',
  atkSpeed: 'Vel. Atq', critChance: 'Crítico', critMult: 'Dano Crít', moveSpeed: 'Vel. Mov',
};
/** Stats percentuais/fracionários (não escalam com itemLevel, exibidos com %) */
export const PCT_STATS: StatKey[] = ['atkSpeed', 'critChance', 'critMult', 'moveSpeed'];
