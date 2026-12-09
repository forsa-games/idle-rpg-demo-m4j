import type { Rarity, StatKey } from '../types';

export const SAVE_KEY = 'idle-roguelike-save-v1';
export const SAVE_VERSION = 16;
/** segundos (reais) até recomeçar sozinho no modo correr sem parar */
export const AUTO_RESTART_DELAY = 2.5;

/** Cidade inicial: runs do 0% começam dentro dela e saem pelo portão (x = 0). */
export const TOWN = { startX: -24 };

export const SIM_STEP = 1 / 30;          // passo fixo da simulação
export const PACK_SPACING: [number, number] = [11, 16];
export const SPAWN_AHEAD = 30;
export const AGGRO_RANGE = 11;
export const OUT_OF_COMBAT_REGEN = 0.06; // % da vida máx/s andando
export const LEVEL_CAP = 100;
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
  common:    { label: 'Comum',    color: '#d4d4d8', statMult: 1.0, affixes: 0, costMult: 1 },
  uncommon:  { label: 'Incomum',  color: '#22c55e', statMult: 1.3, affixes: 1, costMult: 1.5 },
  rare:      { label: 'Raro',     color: '#3b82f6', statMult: 1.8, affixes: 2, costMult: 3 },
  epic:      { label: 'Épico',    color: '#a855f7', statMult: 2.6, affixes: 3, costMult: 6 },
  legendary: { label: 'Lendário', color: '#f59e0b', statMult: 4.0, affixes: 4, costMult: 12 },
};

export const DROP_CHANCE = 0.06;
/** Elites: chance de drop (antes era garantido). */
export const ELITE_DROP_CHANCE = 0.5;
/** Multiplicador global de XP dos monstros (subir de nível é lento de propósito). */
export const XP_GAIN_MULT = 0.35;
/** Stamina offline máxima (s): 12 h jogando = até 12 h de progresso com o jogo fechado. */
export const OFFLINE_STAMINA_CAP = 12 * 3600;
/** Tempo fora mínimo (s) para contar como offline. */
export const OFFLINE_MIN_AWAY = 60;
/** Janela (s de jogo) usada para medir o ritmo de ganhos. */
export const OFFLINE_RATE_WINDOW = 3600;
/** XP máximo do chefe, em fração do nível atual do jogador (nunca sobe vários níveis de uma vez). */
export const BOSS_XP_CAP_LEVELS = 0.9;
export const BOSS_DROPS = 1;
/** Recarga (s) da Investida do chefe. */
export const BOSS_CHARGE_CD = 7;
/** Fúria: após X s o chefe ganha +3% de ataque por segundo (evita lutas infinitas). */
/** Fúria do chefe: depois de X s de luta, todo dano dele cresce +ENRAGE_RAMP por segundo (luta vira teste de dano). */
export const BOSS_ENRAGE_AFTER = 75;
export const BOSS_ENRAGE_RAMP = 0.06;

export const CRAFT_COST = 5;
/** Chance de a forja entregar 1 raridade acima da escolhida. */
export const CRAFT_RARITY_UP_CHANCE = 0.05;      // materiais da raridade X -> item aleatório raridade X
export const MAX_UPGRADE = 10;
export const UPGRADE_STAT_BONUS = 0.1; // +10% stats por +1

export const STAT_LABEL: Record<StatKey, string> = {
  maxHp: 'Vida', atk: 'ATQ', matk: 'ATQ Mág', def: 'DEF', hpRegen: 'Regen',
  atkSpeed: 'Vel. Atq', critChance: 'Crítico', critMult: 'Dano Crít', moveSpeed: 'Vel. Mov',
};
/** Stats percentuais/fracionários (não escalam com itemLevel, exibidos com %) */
export const PCT_STATS: StatKey[] = ['atkSpeed', 'critChance', 'critMult', 'moveSpeed'];
