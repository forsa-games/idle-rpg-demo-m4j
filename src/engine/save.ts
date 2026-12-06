import { SAVE_KEY, SAVE_VERSION } from '../data/constants';
import { EQUIP_SLOTS } from '../types';
import type { BaseClassId, Equipment, PlayerSaveState } from '../types';
import { generateItem } from './items';

export function createNewSave(classId: BaseClassId): PlayerSaveState {
  const equipment = Object.fromEntries(EQUIP_SLOTS.map((s) => [s, null])) as Equipment;
  // arma inicial normal de acordo com a classe
  const starter = generateItem('normal', 1, 'mainHand');
  starter.baseId = classId === 'mage' ? 'staff' : classId === 'archer' ? 'bow' : 'sword';
  starter.name = classId === 'mage' ? 'Cajado' : classId === 'archer' ? 'Arco' : 'Espada';
  starter.stats = classId === 'mage' ? { matk: 7 } : classId === 'archer' ? { atk: 5, critChance: 0.02 } : { atk: 7 };
  equipment.mainHand = starter;

  return {
    version: SAVE_VERSION,
    updatedAt: Date.now(),
    classId,
    level: 1,
    xp: 0,
    gold: 0,
    materials: { normal: 0, common: 0, rare: 0, epic: 0, legendary: 0 },
    inventory: [],
    equipment,
    attributes: { str: 0, int: 0, dex: 0, vit: 0, agi: 0, spd: 0 },
    acts: { 1: { actId: 1, checkpointsUnlocked: [], bestProgress: 0, cleared: false, clears: 0 } },
    currentAct: 1,
    run: null,
    settings: { viewMode: '2.5d', speed: 1, vip: false, autoRun: false, autoEquipOnRestart: true, respawn: { actId: 1, start: 0 }, autoSalvage: [], autoSalvageKeepUpgrades: true },
    skins: {},
    wings: null,
    aura: null,
    debugAllSkins: false,
    stats: { kills: 0, deaths: 0, itemsLooted: 0 },
  };
}

export function loadSave(): PlayerSaveState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as PlayerSaveState;
    // migração v1 -> v2 (skins)
    if (data.version === 1) { data.skins = {}; data.debugAllSkins = false; data.version = 2; }
    if (data.version === 2) { data.wings = null; data.aura = null; data.version = 3; }
    if (data.version === 3) {
      const old = data as unknown as { act: PlayerSaveState['acts'][number] };
      data.acts = { 1: old.act };
      data.currentAct = 1;
      delete (data as unknown as { act?: unknown }).act;
      if (data.wings && !data.wings.startsWith('wing_demon') && !['wing_abyss', 'wing_bone', 'wing_inferno'].includes(data.wings)) data.wings = null;
      data.version = 4;
    }
    if (data.version === 4) { data.attributes = { str: 0, int: 0, dex: 0, vit: 0, agi: 0, spd: 0 }; data.version = 5; }
    if (data.version === 5) { Object.assign(data.settings, { autoRun: false, autoEquipOnRestart: true }); data.version = 6; }
    if (data.version === 6) { data.version = 7; }
    if (data.version === 7) {
      const st = data.settings as unknown as Record<string, unknown>;
      delete st.autoNextAct; delete st.autoUseCheckpoint;
      data.settings.respawn = { actId: 1, start: 0 };
      data.version = 8;
    }
    if (data.version === 8) { data.settings.autoSalvage = []; data.settings.autoSalvageKeepUpgrades = true; data.version = 9; }
    if (data.version !== SAVE_VERSION) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(save: PlayerSaveState) {
  save.updatedAt = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage cheio/bloqueado: ignora no protótipo */
  }
}

export const clearSave = () => {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* storage bloqueado */ }
};
