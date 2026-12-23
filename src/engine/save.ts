import { LEGACY_NORMAL_KEY, SAVE_VERSION, saveKeyFor } from '../data/constants';
import { EQUIP_SLOTS } from '../types';
import type { BaseClassId, BiomeId, Equipment, GameMode, Item, PlayerSaveState, Rarity } from '../types';
import { generateItem, rescaleItem } from './items';
import { allocatePerks, AUTO_PERKS, emptyPerks, PERK_BY_ID, perkMaxRank, PERKS } from '../data/talents';
import { CLASSES } from '../data/classes';
import { legacyAttrCostAt } from '../data/attributes';
import { dayKey, weekKey } from '../data/time';
import { WB_RESET_WEEKDAY } from '../data/worldBoss';
import { emptyPets } from '../data/pets';
import { legacyItemStage, legacyPosToStage } from '../data/stages';
import { legacyEcoRefund } from '../data/attributes';

/**
 * v15: 3 atributos (Principal / Agilidade / Vitalidade) e raridades novas.
 * - Força + Inteligência + Destreza → Principal; Agilidade fica; Vitalidade + Movimento → Vitalidade
 *   (o total de pontos comprados é preservado, então o preço do próximo ponto não muda).
 * - Raridades: Normal → Comum, Comum → Incomum (itens, materiais e auto-quebrar).
 */
function migrateV15(save: PlayerSaveState) {
  const old = save.attributes as unknown as Record<string, number>;
  const n = (k: string) => Math.max(0, Math.floor(old?.[k] ?? 0));
  (save as unknown as { attributes: Record<string, number> }).attributes = { main: n('str') + n('int') + n('dex'), agi: n('agi'), vit: n('vit') + n('spd') };
  const ren = (r: string): Rarity => (r === 'normal' ? 'common' : r === 'common' ? 'uncommon' : r) as Rarity;
  for (const it of save.inventory) it.rarity = ren(it.rarity);
  for (const it of Object.values(save.equipment)) if (it) it.rarity = ren(it.rarity);
  const m = save.materials as unknown as Record<string, number>;
  save.materials = { common: m.normal ?? 0, uncommon: m.common ?? 0, rare: m.rare ?? 0, epic: m.epic ?? 0, legendary: m.legendary ?? 0, mythic: 0, divine: 0 };
  save.settings.autoSalvage = (save.settings.autoSalvage ?? []).map(ren);
  // Viajar: ao morrer, o padrão passa a ser 🏠 Início do ato
  (save.settings as unknown as { idle: unknown }).idle = { ...(save.settings.idle ?? { onBoss: 'advance' }), onDeath: 'actStart' };
}

/**
 * v22: jornada em fases. O antigo "Ato n a x%" vira a fase global de mesma dificuldade
 * (posição contínua n + x/100): todas as fases antes dela ficam vencidas.
 */
function migrateV22(save: PlayerSaveState) {
  const old = save.acts as unknown as Record<number, { cleared?: boolean; clears?: number; bestProgress?: number }>;
  let n = 1;
  while ((old[n]?.clears ?? 0) > 0) n++;
  const pos = n + Math.min(99, old[n]?.bestProgress ?? 0) / 100;
  const reached = legacyPosToStage(pos);
  const acts: PlayerSaveState['acts'] = {};
  for (let g = 1; g < reached; g++) acts[g] = { actId: g, bestProgress: 100, cleared: true, clears: 1 };
  acts[reached] = { actId: reached, bestProgress: 0, cleared: false, clears: 0 };
  save.acts = acts;
  save.currentAct = Math.max(1, reached - 1);
  save.run = null;
  save.grit = 0;
  const idle = save.settings.idle as unknown as { onBoss?: 'advance' | 'farm' } | undefined;
  save.settings.idle = { onBoss: idle?.onBoss ?? 'advance', onDeath: 'back' };
}

/** Id único do jogador (para rankings/guildas). */
export const newPlayerId = () => {
  try { return crypto.randomUUID(); } catch { return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }
};
/** Campos sociais de um save novo (modo Rápido). */
export const socialDefaults = (): Pick<PlayerSaveState, 'profile' | 'daily' | 'worldBoss' | 'guild'> => ({
  profile: { id: newPlayerId(), nickname: '' },
  daily: { day: dayKey(), used: { gold: 0, xp: 0 }, best: { gold: 0, xp: 0 }, bestEver: { gold: 0, xp: 0 } },
  worldBoss: { week: weekKey(WB_RESET_WEEKDAY), day: dayKey(), usedToday: 0, damage: 0, bars: 0, bestBars: 0, attempts: 0, milestones: 0, pending: null },
  guild: null,
});

function migrateV18(save: PlayerSaveState) {
  save.perks = emptyPerks();
}

/** v20: atributos antigos (Principal/Agilidade/Vitalidade) viram ouro devolvido; o treino começa do zero. */
function migrateV20(save: PlayerSaveState) {
  const old = save.attributes as unknown as Record<string, number>;
  let refund = 0;
  for (const k of ['main', 'agi', 'vit']) for (let i = 0; i < (old?.[k] ?? 0); i++) refund += legacyAttrCostAt(i);
  save.gold += refund;
  save.attributes = { atk: 0, hp: 0, def: 0, critDmg: 0, atkSpeed: 0, gold: 0, xp: 0 };
  save.perks = emptyPerks(); // perks novos (combate/utilidade + maestrias): todos os pontos voltam
}

/**
 * v21: Perks por marcos (núcleos), sem presets nem Maestrias. Os núcleos são recalculados pelos
 * marcos já alcançados (nível, atos, promoções) e redistribuídos respeitando as escolhas antigas:
 * os perks de combate que estavam nos slots continuam neles, e as passivas que tinham rank recebem núcleos.
 */
export function migrateV21(save: PlayerSaveState) {
  const old = (save.perks ?? {}) as unknown as { combat?: (string | null)[]; utility?: (string | null)[]; ranks?: Record<string, number> };
  const base = CLASSES[save.classId]?.base ?? 'swordsman';
  const plan = AUTO_PERKS[base as keyof typeof AUTO_PERKS] ?? AUTO_PERKS.swordsman;
  const keptCombat = (old.combat ?? []).filter((id): id is string => !!id && PERK_BY_ID[id]?.kind === 'combat');
  const keptPassive = Object.keys(old.ranks ?? {}).filter((id) => PERK_BY_ID[id]?.kind === 'passive' && (old.ranks![id] ?? 0) > 0);
  const passiveW = keptPassive.length ? Object.fromEntries(keptPassive.map((id) => [id, plan.passive[id] ?? 0.3])) : plan.passive;
  save.perks = emptyPerks();
  allocatePerks(save, [...keptCombat, ...plan.combat], passiveW);
}

/**
 * v26: o progresso continua (fase, nível, promoções, pets), mas os números dos itens mudaram de escala:
 * o nível vira a fase equivalente e os status são recalculados com os mesmos Tiers.
 */
function migrateV26(save: PlayerSaveState) {
  save.materials.mythic ??= 0; save.materials.divine ??= 0;
  const seen = new Set<Item>();
  for (const it of [...save.inventory, ...Object.values(save.equipment), ...(save.market?.ops ?? []).map((o) => o.item)]) if (it && !seen.has(it)) { seen.add(it); rescaleItem(it, legacyItemStage(it.itemLevel)); }
  save.offline = newOffline(); // o ritmo medido era o antigo
  save.run = null;
}

/** Modo único: o jogo só tem o 'fast'. */
export const getActiveMode = (): GameMode => 'fast';

const newOffline = () => ({ stamina: 0, lastSeen: Date.now(), rate: { secs: 0, gold: 0, xp: 0, kills: 0, drops: 0 } });

export function createNewSave(classId: BaseClassId, mode: GameMode = 'fast'): PlayerSaveState {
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
    materials: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, mythic: 0, divine: 0 },
    inventory: [],
    equipment,
    attributes: { atk: 0, hp: 0, def: 0, critDmg: 0, atkSpeed: 0, gold: 0, xp: 0 },
    acts: { 1: { actId: 1, bestProgress: 0, cleared: false, clears: 0 } },
    currentAct: 1,
    run: null,
    lastBiome: null,
    perks: emptyPerks(),
    pets: emptyPets(),
    promotionRank: 0,
    tower: { best: 0, auto: true },
    ...socialDefaults(),
    settings: { viewMode: '2.5d', speed: 1, vip: false, autoRun: true, autoEquipOnRestart: true, autoEquipAlways: false, idle: { onBoss: 'advance', onDeath: 'back' }, autoSalvage: [], autoSalvageKeepUpgrades: true },
    skins: {},
    wings: null,
    aura: null,
    debugAllSkins: false,
    stats: { kills: 0, deaths: 0, itemsLooted: 0 },
    offline: newOffline(),
  };
}

export function loadSave(): PlayerSaveState | null {
  try {
    // save do modo único; se não existir, migra o do antigo modo Normal (chave antiga)
    const raw = localStorage.getItem(saveKeyFor('fast')) ?? localStorage.getItem(LEGACY_NORMAL_KEY);
    if (!raw) return null;
    return migrateSave(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Atualiza um save de qualquer versão antiga para a atual (null se não der). Usado também no save da conta. */
export function migrateSave(input: unknown): PlayerSaveState | null {
  try {
    if (!input || typeof input !== 'object') return null;
    const data = structuredClone(input) as PlayerSaveState;
    data.mode = 'fast';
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
    if (data.version === 12) { data.talents = {}; data.version = 13; }
    if (data.version === 13) {
      // Viajar simplificado (sem ⭐ partida / 🏁 destino) e atributos só por ouro:
      // os pontos de atributo já distribuídos ficam como comprados.
      const st = data.settings as unknown as Record<string, unknown>;
      const route = st.route as { onDeath?: string } | undefined;
      (data.settings as unknown as { idle: unknown }).idle = { onBoss: 'advance', onDeath: route?.onDeath === 'start' ? 'actStart' : 'checkpoint' };
      delete st.route; delete st.respawn;
      data.version = 14;
    }
    if (data.version === 14) { migrateV15(data); data.version = 15; }
    // v16: progresso offline (stamina)
    if (data.version === 15) { data.offline = newOffline(); data.version = 16; }
    // v17: árvore de talentos → perks equipáveis (todos os pontos voltam, pois vêm do nível)
    if (data.version === 16) { delete data.talents; data.perks = emptyPerks(); data.pets = emptyPets(); data.promotionRank = 0; data.version = 17; }
    // v18: perks com desbloqueio (sem Maestrias) e teto de atributos — devolve pontos e o ouro acima do teto
    if (data.version === 17) { migrateV18(data); data.version = 18; }
    // v19: perfil (nickname), bosses diários, World Boss e guilda
    if (data.version === 18) { Object.assign(data, socialDefaults()); data.version = 19; }
    // v20: treino com ouro (7 trilhas) no lugar dos 3 atributos — o ouro gasto volta
    if (data.version === 19) { migrateV20(data); data.version = 20; }
    // v21: perks por marcos (núcleos), sem presets nem Maestrias — escolhas antigas viram a nova build
    if (data.version === 20) { migrateV21(data); data.version = 21; }
    // v22: 4 dificuldades × 10 atos × 10 fases (sem checkpoints) — o progresso vira a fase equivalente
    if (data.version === 21) { migrateV22(data); data.version = 22; }
    // v23: trilhas de ouro/XP saíram do treino — devolve o ouro gasto nelas
    if (data.version === 22) {
      data.gold = (data.gold ?? 0) + legacyEcoRefund(data);
      if (data.attributes) { data.attributes.gold = 0; data.attributes.xp = 0; }
      data.version = 23;
    }
    // v24: Fortuna e Sabedoria com teto de 10% — ranks acima do máximo voltam como núcleos
    if (data.version === 23) {
      for (const p of PERKS) {
        const max = perkMaxRank(p);
        if (data.perks?.ranks && (data.perks.ranks[p.id] ?? 0) > max) data.perks.ranks[p.id] = max;
      }
      data.version = 24;
    }
    // v25: Torre Infinita
    if (data.version === 24) { data.tower = { best: 0, auto: true }; data.version = 25; }
    // v26: balanceamento novo — 7 raridades, nível do item = fase em que caiu, regeneração em % da vida
    if (data.version === 25) { migrateV26(data); data.version = 26; }
    if (data.version !== SAVE_VERSION) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(save: PlayerSaveState) {
  save.updatedAt = Date.now();
  try {
    localStorage.setItem(saveKeyFor('fast'), JSON.stringify(save));
  } catch {
    /* storage cheio/bloqueado: ignora no protótipo */
  }
}

/** Apaga só o save do modo indicado (o outro modo fica intacto). */
export const clearSave = () => {
  try { localStorage.removeItem(saveKeyFor('fast')); localStorage.removeItem(LEGACY_NORMAL_KEY); } catch { /* storage bloqueado */ }
};
