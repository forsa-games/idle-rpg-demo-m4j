// Cosméticos globais (valem para qualquer classe): asas e auras. Equipar não dá bônus; ter o conjunto conta no Códex (data/codex.ts).
import type { BaseClassId, PlayerSaveState } from '../types';
import { SKINS, type SkinUnlock } from './skins';

export type WingStyle = 'bat';
export type AuraStyle = 'gold' | 'frost' | 'arcane' | 'fire';

export interface CosmeticDef {
  id: string;
  kind: 'wings' | 'aura';
  name: string;
  unlock: SkinUnlock;
  /** unlock 'tower': andar que libera */
  floor?: number;
  style: WingStyle | AuraStyle;
  colors: string[]; // paleta (base → brilho)
  /** desenho da asa, quando não é o padrão do id */
  shape?: 'feather' | 'blade';
}

export const COSMETICS: CosmeticDef[] = [
  // asas de osso + membrana (cores: osso, brilho do osso, garra, membrana, membrana escura)
  { id: 'wing_demon', kind: 'wings', name: 'Asas Demoníacas', unlock: 'free', style: 'bat', colors: ['#c22a3d', '#f26b77', '#5c0a17', '#4f2326', '#2b1416'] },
  { id: 'wing_abyss', kind: 'wings', name: 'Asas do Abismo', unlock: 'progress40', style: 'bat', colors: ['#8b5cf6', '#c4b5fd', '#2e1065', '#2d1b4a', '#170e28'] },
  { id: 'wing_bone', kind: 'wings', name: 'Asas Ósseas', unlock: 'vip', style: 'bat', colors: ['#e7e0cf', '#ffffff', '#6b6458', '#2a2a30', '#141417'] },
  { id: 'wing_inferno', kind: 'wings', name: 'Asas Infernais', unlock: 'clear', style: 'bat', colors: ['#f59e0b', '#fde68a', '#7c2d12', '#8a2c0c', '#3d1208'] },
  { id: 'wing_seraph', kind: 'wings', name: 'Asas Celestiais', unlock: 'shop', style: 'bat', shape: 'feather', colors: ['#ffe08a', '#ffffff', '#b98a2c', '#ffffff', '#dfe9f7'] },
  { id: 'wing_jade', kind: 'wings', name: 'Asas de Jade', unlock: 'shop', style: 'bat', colors: ['#34d399', '#a7f3d0', '#064e3b', '#0f766e', '#0a4a45'] },
  { id: 'aura_gold', kind: 'aura', name: 'Aura Dourada', unlock: 'free', style: 'gold', colors: ['#b45309', '#f59e0b', '#fde047', '#fffbeb'] },
  { id: 'aura_frost', kind: 'aura', name: 'Aura Gélida', unlock: 'progress40', style: 'frost', colors: ['#0e7490', '#22d3ee', '#a5f3fc', '#ffffff'] },
  { id: 'aura_arcane', kind: 'aura', name: 'Aura Arcana', unlock: 'progress60', style: 'arcane', colors: ['#581c87', '#9333ea', '#c084fc', '#f5d0fe'] },
  { id: 'aura_fire', kind: 'aura', name: 'Aura Infernal', unlock: 'vip', style: 'fire', colors: ['#7f1d1d', '#dc2626', '#f97316', '#fde047'] },
  { id: 'aura_sakura', kind: 'aura', name: 'Aura de Sakura', unlock: 'shop', style: 'arcane', colors: ['#9d174d', '#f472b6', '#fbcfe8', '#ffffff'] },
  { id: 'aura_jade', kind: 'aura', name: 'Aura de Jade', unlock: 'shop', style: 'frost', colors: ['#065f46', '#10b981', '#6ee7b7', '#ecfdf5'] },
  // Torre Infinita
  { id: 'aura_sentinel', kind: 'aura', name: 'Aura do Sentinela', unlock: 'tower', floor: 30, style: 'frost', colors: ['#334155', '#64748b', '#bae6fd', '#ffffff'] },
  { id: 'wing_sentinel', kind: 'wings', name: 'Asas do Sentinela', unlock: 'tower', floor: 50, style: 'bat', shape: 'feather', colors: ['#94a3b8', '#e0f2fe', '#334155', '#7dd3fc', '#475569'] },
  { id: 'aura_storm', kind: 'aura', name: 'Aura da Tempestade', unlock: 'tower', floor: 80, style: 'arcane', colors: ['#1e3a8a', '#3b82f6', '#fde047', '#ffffff'] },
  { id: 'wing_storm', kind: 'wings', name: 'Asas da Tempestade', unlock: 'tower', floor: 100, style: 'bat', shape: 'blade', colors: ['#fde047', '#fef9c3', '#1e3a8a', '#3b82f6', '#1e40af'] },
  { id: 'aura_void', kind: 'aura', name: 'Aura Estelar', unlock: 'tower', floor: 150, style: 'arcane', colors: ['#2e1065', '#a21caf', '#e879f9', '#ffffff'] },
  { id: 'wing_void', kind: 'wings', name: 'Asas Estelares', unlock: 'tower', floor: 180, style: 'bat', shape: 'feather', colors: ['#e879f9', '#f5d0fe', '#2e1065', '#6d28d9', '#2e1065'] },
  { id: 'aura_zenith', kind: 'aura', name: 'Aura do Infinito', unlock: 'tower', floor: 220, style: 'fire', colors: ['#9f1239', '#fb7185', '#fbbf24', '#ffffff'] },
  { id: 'wing_zenith', kind: 'wings', name: 'Asas do Infinito', unlock: 'tower', floor: 250, style: 'bat', shape: 'blade', colors: ['#fbbf24', '#ffffff', '#9f1239', '#fff7ed', '#fb7185'] },
];

export const COSMETIC_BY_ID = Object.fromEntries(COSMETICS.map((c) => [c.id, c])) as Record<string, CosmeticDef>;

export function isUnlocked({ id, unlock: u, floor }: { id: string; unlock: SkinUnlock; floor?: number }, save: PlayerSaveState): boolean {
  if (u === 'shop' || u === 'login') return !!save.shop?.owned[id]; // da conta: comprado na Loja (nem o painel de teste libera)
  if (save.debugAllSkins || u === 'free') return true;
  switch (u) {
    case 'level8': return save.level >= 8;
    // jornada em fases: I-4, I-6 e o chefe do Ato I (fase 10) no Fácil
    case 'progress40': return (save.acts[4]?.clears ?? 0) > 0;
    case 'progress60': return (save.acts[6]?.clears ?? 0) > 0;
    case 'clear': return (save.acts[10]?.clears ?? 0) > 0;
    case 'vip': return save.settings.vip;
    case 'tower': return (save.tower?.best ?? 0) >= (floor ?? Infinity);
  }
}

/** Visuais da Torre liberados exatamente no andar `floor` (a roupa, na versão da classe `base`). */
export const towerLooks = (floor: number, base: BaseClassId) => [
  ...SKINS.filter((s) => s.unlock === 'tower' && s.floor === floor && s.base === base),
  ...COSMETICS.filter((c) => c.unlock === 'tower' && c.floor === floor),
];
/** Andares com visual, em ordem. */
export const TOWER_LOOK_FLOORS = [...new Set([...SKINS, ...COSMETICS].filter((x) => x.unlock === 'tower').map((x) => x.floor!))].sort((a, b) => a - b);
