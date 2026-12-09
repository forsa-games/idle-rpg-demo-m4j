import { ACTIVE_MODE_KEY, SAVE_VERSION, saveKeyFor } from '../data/constants';
import { MODES } from '../data/modes';
import { EQUIP_SLOTS } from '../types';
import type { BaseClassId, BiomeId, Equipment, GameMode, PlayerSaveState, Rarity } from '../types';
import { generateItem } from './items';
import { reqRank, SUPREME_ID, TALENT_BY_ID, talentPointsEarned } from '../data/talents';

/**
 * v15: 3 atributos (Principal / Agilidade / Vitalidade) e raridades novas.
 * - Força + Inteligência + Destreza → Principal; Agilidade fica; Vitalidade + Movimento → Vitalidade
 *   (o total de pontos comprados é preservado, então o preço do próximo ponto não muda).
 * - Raridades: Normal → Comum, Comum → Incomum (itens, materiais e auto-quebrar).
 */
function migrateV15(save: PlayerSaveState) {
  const old = save.attributes as unknown as Record<string, number>;
  const n = (k: string) => Math.max(0, Math.floor(old?.[k] ?? 0));
  save.attributes = { main: n('str') + n('int') + n('dex'), agi: n('agi'), vit: n('vit') + n('spd') };
  const ren = (r: string): Rarity => (r === 'normal' ? 'common' : r === 'common' ? 'uncommon' : r) as Rarity;
  for (const it of save.inventory) it.rarity = ren(it.rarity);
  for (const it of Object.values(save.equipment)) if (it) it.rarity = ren(it.rarity);
  const m = save.materials as unknown as Record<string, number>;
  save.materials = { common: m.normal ?? 0, uncommon: m.common ?? 0, rare: m.rare ?? 0, epic: m.epic ?? 0, legendary: m.legendary ?? 0 };
  save.settings.autoSalvage = (save.settings.autoSalvage ?? []).map(ren);
  // Viajar: ao morrer, o padrão passa a ser 🏠 Início do ato
  save.settings.idle = { ...(save.settings.idle ?? { onBoss: 'advance' }), onDeath: 'actStart' };
}

/**
 * v13: árvore nova (33 pontos por ramo), sem Maestria e sem pontos por chefe.
 * Mantém os ranks que continuam válidos; se algo não fecha (pré-requisito ou
 * pontos acima do nível), devolve todos os pontos — nada se perde.
 */
function migrateTalents(save: PlayerSaveState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, r] of Object.entries(save.talents ?? {})) {
    const t = TALENT_BY_ID[id];
    if (t && r > 0) out[id] = Math.min(r, t.max);
  }
  const spent = Object.values(out).reduce((a, b) => a + b, 0);
  const reqOk = Object.keys(out).every((id) => { const t = TALENT_BY_ID[id]; return !t.req || (out[t.req] ?? 0) >= reqRank(t); });
  const valid = reqOk && spent <= talentPointsEarned(save);
  const result = valid ? out : {};
  if (save.level >= 100 && save.talents?.[SUPREME_ID]) result[SUPREME_ID] = 1;
  return result;
}

/** Modo ativo neste navegador (o save carregado é o desse modo). */
export function getActiveMode(): GameMode {
  try {
    const m = localStorage.getItem(ACTIVE_MODE_KEY) as GameMode | null;
    return m && m in MODES ? m : 'normal';
  } catch { return 'normal'; }
}
export function setActiveMode(mode: GameMode) {
  try { localStorage.setItem(ACTIVE_MODE_KEY, mode); } catch { /* storage bloqueado */ }
}

export function createNewSave(classId: BaseClassId, mode: GameMode = 'normal'): PlayerSaveState {
  const equipment = Object.fromEntries(EQUIP_SLOTS.map((s) => [s, null])) as Equipment;
  // arma inicial comum da classe (Espada / Cajado / Arco)
  equipment.mainHand = generateItem('common', 1, classId, { baseId: classId === 'mage' ? 'staff' : classId === 'archer' ? 'bow' : 'sword' });

  return {
    version: SAVE_VERSION,
    updatedAt: Date.now(),
    mode,
    classId,
    level: 1,
    xp: 0,
    gold: 0,
    materials: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 },
    inventory: [],
    equipment,
    attributes: { main: 0, agi: 0, vit: 0 },
    acts: { 1: { actId: 1, checkpointsUnlocked: [], bestProgress: 0, cleared: false, clears: 0 } },
    currentAct: 1,
    run: null,
    lastBiome: null,
    talents: {},
    settings: { viewMode: '2.5d', speed: 1, vip: false, autoRun: true, autoEquipOnRestart: true, autoEquipAlways: false, idle: { onBoss: 'advance', onDeath: 'actStart' }, autoSalvage: [], autoSalvageKeepUpgrades: true },
    skins: {},
    wings: null,
    aura: null,
    debugAllSkins: false,
    stats: { kills: 0, deaths: 0, itemsLooted: 0 },
  };
}

export function loadSave(mode: GameMode = getActiveMode()): PlayerSaveState | null {
  try {
    const raw = localStorage.getItem(saveKeyFor(mode));
    if (!raw) return null;
    const data = JSON.parse(raw) as PlayerSaveState;
    data.mode = mode;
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
    if (data.version === 4) { (data as unknown as { attributes: unknown }).attributes = { str: 0, int: 0, dex: 0, vit: 0, agi: 0, spd: 0 }; data.version = 5; }
    if (data.version === 5) { Object.assign(data.settings, { autoRun: false, autoEquipOnRestart: true }); data.version = 6; }
    if (data.version === 6) { data.version = 7; }
    if (data.version === 7) {
      const st = data.settings as unknown as Record<string, unknown>;
      delete st.autoNextAct; delete st.autoUseCheckpoint;
      st.respawn = { actId: 1, start: 0 };
      data.version = 8;
    }
    if (data.version === 8) { data.settings.autoSalvage = []; data.settings.autoSalvageKeepUpgrades = true; data.version = 9; }
    if (data.version === 9) {
      // atos agora são numerados e o cenário é sorteado: mantém o cenário que a run em andamento tinha
      const old: Record<number, BiomeId> = { 1: 'floresta', 2: 'pantano', 3: 'neve' };
      data.lastBiome = old[data.currentAct] ?? 'floresta';
      if (data.run) data.run.biome = data.lastBiome;
      data.version = 10;
    }
    if (data.version === 10) { data.talents = {}; data.version = 11; }
    if (data.version === 11) { (data.settings as unknown as Record<string, unknown>).route = { onDeath: 'checkpoint', to: null }; data.version = 12; }
    if (data.version === 12) { data.talents = migrateTalents(data); data.version = 13; }
    if (data.version === 13) {
      // Viajar simplificado (sem ⭐ partida / 🏁 destino) e atributos só por ouro:
      // os pontos de atributo já distribuídos ficam como comprados.
      const st = data.settings as unknown as Record<string, unknown>;
      const route = st.route as { onDeath?: string } | undefined;
      data.settings.idle = { onBoss: 'advance', onDeath: route?.onDeath === 'start' ? 'actStart' : 'checkpoint' };
      delete st.route; delete st.respawn;
      data.version = 14;
    }
    if (data.version === 14) { migrateV15(data); data.version = 15; }
    if (data.version !== SAVE_VERSION) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(save: PlayerSaveState) {
  save.updatedAt = Date.now();
  try {
    localStorage.setItem(saveKeyFor(save.mode ?? 'normal'), JSON.stringify(save));
  } catch {
    /* storage cheio/bloqueado: ignora no protótipo */
  }
}

/** Apaga só o save do modo indicado (o outro modo fica intacto). */
export const clearSave = (mode: GameMode = getActiveMode()) => {
  try { localStorage.removeItem(saveKeyFor(mode)); } catch { /* storage bloqueado */ }
};
