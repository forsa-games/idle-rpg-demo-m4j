import type { BaseClassId } from '../types';

export interface SkinPalette {
  hair: string; skin: string; eye: string;
  cloth: string; clothDark: string; trim: string;
  pants: string; boots: string;
  orb?: string; // cor do orbe do cajado (mago)
}

export type SkinUnlock = 'free' | 'level8' | 'progress40' | 'progress60' | 'clear' | 'vip' | 'shop' | 'login' | 'tower';

export interface SkinDef {
  id: string;
  base: BaseClassId;   // a skin vale para a classe base e a ascensão dela
  name: string;
  unlock: SkinUnlock;
  /** unlock 'tower': andar que libera */
  floor?: number;
  palette: SkinPalette;
}

export const SKIN_UNLOCK_LABEL: Record<SkinUnlock, string> = {
  free: 'Grátis',
  level8: 'Alcance o nível 8',
  progress40: 'Vença a Fase I-4 (Fácil)',
  progress60: 'Vença a Fase I-6 (Fácil)',
  clear: 'Derrote o chefe do Ato I (Fácil)',
  vip: 'Exclusivo VIP',
  shop: 'À venda na Loja',
  login: 'Login diário do mês',
  tower: 'Torre Infinita',
};
/** Onde conseguir (com o andar, nos visuais da Torre). */
export const unlockLabel = (d: { unlock: SkinUnlock; floor?: number }) => (d.unlock === 'tower' ? `Torre · Andar ${d.floor}` : SKIN_UNLOCK_LABEL[d.unlock]);

const S = '#f6c9a0';

export const SKINS: SkinDef[] = [
  // Espadachim / Cavaleiro
  { id: 'sw_recruit', base: 'swordsman', name: 'Recruta', unlock: 'free',
    palette: { hair: '#6b3f1f', skin: S, eye: '#1e3a8a', cloth: '#dc2626', clothDark: '#7f1d1d', trim: '#fbbf24', pants: '#374151', boots: '#422006' } },
  { id: 'sw_shadow', base: 'swordsman', name: 'Lâmina Sombria', unlock: 'progress60',
    palette: { hair: '#e5e7eb', skin: '#f3d1b5', eye: '#dc2626', cloth: '#3730a3', clothDark: '#1e1b4b', trim: '#a78bfa', pants: '#111827', boots: '#0b0b10' } },
  { id: 'sw_gold', base: 'swordsman', name: 'Herói Dourado', unlock: 'clear',
    palette: { hair: '#facc15', skin: S, eye: '#0ea5e9', cloth: '#f8fafc', clothDark: '#94a3b8', trim: '#f59e0b', pants: '#1e3a8a', boots: '#78350f' } },
  { id: 'sw_crimson', base: 'swordsman', name: 'Cavaleiro Rubro', unlock: 'shop',
    palette: { hair: '#f1e4d4', skin: S, eye: '#dc2626', cloth: '#d92f3f', clothDark: '#7f1226', trim: '#ffd166', pants: '#5b1020', boots: '#2b0a12' } },
  { id: 'sw_glacier', base: 'swordsman', name: 'Guardião Glacial', unlock: 'shop',
    palette: { hair: '#7fd4ff', skin: '#f3d1b5', eye: '#0ea5e9', cloth: '#5fb6ea', clothDark: '#1d4f91', trim: '#f0fbff', pants: '#1e3a5f', boots: '#12263f' } },
  // skins do login diário: a do mês é entregue no dia 28 (data/dailyLogin.ts)
  { id: 'sw_newyear', base: 'swordsman', name: 'Cavaleiro do Ano-Novo', unlock: 'login',
    palette: { hair: '#f7e7b0', skin: S, eye: '#b45309', cloth: '#f8fafc', clothDark: '#c9992e', trim: '#ffd84d', pants: '#e2e8f0', boots: '#8a6420' } },
  { id: 'sw_carnival', base: 'swordsman', name: 'Cavaleiro da Folia', unlock: 'login',
    palette: { hair: '#facc15', skin: S, eye: '#16a34a', cloth: '#8b2fd6', clothDark: '#0f9d58', trim: '#ffe23d', pants: '#4c1d95', boots: '#064e3b' } },
  { id: 'sw_autumn', base: 'swordsman', name: 'Guardião do Outono', unlock: 'login',
    palette: { hair: '#8a3b12', skin: S, eye: '#7c2d12', cloth: '#d9772b', clothDark: '#6b3410', trim: '#f4c95d', pants: '#5b4636', boots: '#3b2417' } },
  // Mago / Arquimago
  { id: 'mg_apprentice', base: 'mage', name: 'Aprendiz', unlock: 'free',
    palette: { hair: '#3b82f6', skin: S, eye: '#7c3aed', cloth: '#4f46e5', clothDark: '#312e81', trim: '#e0e7ff', pants: '#1e1b4b', boots: '#3f2a1d', orb: '#a5b4fc' } },
  { id: 'mg_flame', base: 'mage', name: 'Bruxa da Chama', unlock: 'progress60',
    palette: { hair: '#f472b6', skin: '#f8d6bd', eye: '#f97316', cloth: '#b91c1c', clothDark: '#450a0a', trim: '#1f2937', pants: '#1f2937', boots: '#111827', orb: '#fb923c' } },
  { id: 'mg_star', base: 'mage', name: 'Sábia Estelar', unlock: 'clear',
    palette: { hair: '#e2e8f0', skin: S, eye: '#38bdf8', cloth: '#1e293b', clothDark: '#020617', trim: '#fde047', pants: '#0f172a', boots: '#0f172a', orb: '#fde047' } },
  { id: 'mg_void', base: 'mage', name: 'Feiticeira do Vazio', unlock: 'shop',
    palette: { hair: '#d8b4fe', skin: '#f3d9cf', eye: '#a855f7', cloth: '#6d28d9', clothDark: '#1b0b3a', trim: '#7df9ff', pants: '#1b0b3a', boots: '#120726', orb: '#4ff0ff' } },
  { id: 'mg_rose', base: 'mage', name: 'Maga das Rosas', unlock: 'shop',
    palette: { hair: '#7a2e3a', skin: S, eye: '#be185d', cloth: '#ec6aa5', clothDark: '#9d174d', trim: '#fff1d6', pants: '#831843', boots: '#4a1030', orb: '#ff9ed2' } },
  { id: 'mg_newyear', base: 'mage', name: 'Maga do Ano-Novo', unlock: 'login',
    palette: { hair: '#f7e7b0', skin: S, eye: '#b45309', cloth: '#f8fafc', clothDark: '#c9992e', trim: '#ffd84d', pants: '#e2e8f0', boots: '#8a6420', orb: '#fff3b0' } },
  { id: 'mg_carnival', base: 'mage', name: 'Maga da Folia', unlock: 'login',
    palette: { hair: '#facc15', skin: S, eye: '#16a34a', cloth: '#8b2fd6', clothDark: '#0f9d58', trim: '#ffe23d', pants: '#4c1d95', boots: '#064e3b', orb: '#4ade80' } },
  { id: 'mg_autumn', base: 'mage', name: 'Maga do Outono', unlock: 'login',
    palette: { hair: '#8a3b12', skin: S, eye: '#7c2d12', cloth: '#d9772b', clothDark: '#6b3410', trim: '#f4c95d', pants: '#5b4636', boots: '#3b2417', orb: '#ff9d3c' } },
  // Arqueiro / Caçador
  { id: 'ar_ranger', base: 'archer', name: 'Patrulheiro', unlock: 'free',
    palette: { hair: '#a16207', skin: S, eye: '#166534', cloth: '#16a34a', clothDark: '#14532d', trim: '#d9f99d', pants: '#57534e', boots: '#44403c' } },
  { id: 'ar_fox', base: 'archer', name: 'Raposa', unlock: 'progress60',
    palette: { hair: '#ea580c', skin: '#f8d6bd', eye: '#78350f', cloth: '#fb923c', clothDark: '#9a3412', trim: '#fff7ed', pants: '#44403c', boots: '#292524' } },
  { id: 'ar_moon', base: 'archer', name: 'Sombra da Lua', unlock: 'clear',
    palette: { hair: '#cbd5e1', skin: '#f3d1b5', eye: '#a78bfa', cloth: '#0f766e', clothDark: '#134e4a', trim: '#e2e8f0', pants: '#1f2937', boots: '#111827' } },
  { id: 'ar_ember', base: 'archer', name: 'Caçador das Brasas', unlock: 'shop',
    palette: { hair: '#ff4d1f', skin: S, eye: '#b45309', cloth: '#3a3542', clothDark: '#e0401c', trim: '#ffb52e', pants: '#451a0a', boots: '#2a0f06' } },
  { id: 'ar_polar', base: 'archer', name: 'Arqueiro Polar', unlock: 'shop',
    palette: { hair: '#f4f7fb', skin: '#f3d1b5', eye: '#0284c7', cloth: '#dbe7f3', clothDark: '#3b82c4', trim: '#9ee7ff', pants: '#64748b', boots: '#334155' } },
  { id: 'ar_newyear', base: 'archer', name: 'Arqueiro do Ano-Novo', unlock: 'login',
    palette: { hair: '#f7e7b0', skin: S, eye: '#b45309', cloth: '#f8fafc', clothDark: '#c9992e', trim: '#ffd84d', pants: '#e2e8f0', boots: '#8a6420' } },
  { id: 'ar_carnival', base: 'archer', name: 'Arqueiro da Folia', unlock: 'login',
    palette: { hair: '#facc15', skin: S, eye: '#16a34a', cloth: '#8b2fd6', clothDark: '#0f9d58', trim: '#ffe23d', pants: '#4c1d95', boots: '#064e3b' } },
  { id: 'ar_autumn', base: 'archer', name: 'Arqueiro do Outono', unlock: 'login',
    palette: { hair: '#8a3b12', skin: S, eye: '#7c2d12', cloth: '#d9772b', clothDark: '#6b3410', trim: '#f4c95d', pants: '#5b4636', boots: '#3b2417' } },
  // Torre Infinita (o andar vale para as 3 classes; conjuntos em data/codex.ts)
  { id: 'sw_sentinel', base: 'swordsman', name: 'Sentinela da Torre', unlock: 'tower', floor: 60,
    palette: { hair: '#cbd5e1', skin: S, eye: '#38bdf8', cloth: '#64748b', clothDark: '#334155', trim: '#7dd3fc', pants: '#475569', boots: '#1e293b' } },
  { id: 'mg_sentinel', base: 'mage', name: 'Vigia Rúnica', unlock: 'tower', floor: 60,
    palette: { hair: '#cbd5e1', skin: S, eye: '#38bdf8', cloth: '#64748b', clothDark: '#334155', trim: '#7dd3fc', pants: '#475569', boots: '#1e293b', orb: '#7dd3fc' } },
  { id: 'ar_sentinel', base: 'archer', name: 'Atalaia da Torre', unlock: 'tower', floor: 60,
    palette: { hair: '#cbd5e1', skin: S, eye: '#38bdf8', cloth: '#64748b', clothDark: '#334155', trim: '#7dd3fc', pants: '#475569', boots: '#1e293b' } },
  { id: 'sw_storm', base: 'swordsman', name: 'Lorde da Tempestade', unlock: 'tower', floor: 120,
    palette: { hair: '#fef08a', skin: S, eye: '#facc15', cloth: '#1e3a8a', clothDark: '#172554', trim: '#fde047', pants: '#1e293b', boots: '#0f172a' } },
  { id: 'mg_storm', base: 'mage', name: 'Tempestária', unlock: 'tower', floor: 120,
    palette: { hair: '#fef08a', skin: S, eye: '#facc15', cloth: '#1e3a8a', clothDark: '#172554', trim: '#fde047', pants: '#1e293b', boots: '#0f172a', orb: '#fde047' } },
  { id: 'ar_storm', base: 'archer', name: 'Caça-Trovões', unlock: 'tower', floor: 120,
    palette: { hair: '#fef08a', skin: S, eye: '#facc15', cloth: '#1e3a8a', clothDark: '#172554', trim: '#fde047', pants: '#1e293b', boots: '#0f172a' } },
  { id: 'sw_void', base: 'swordsman', name: 'Cavaleiro do Abismo Estelar', unlock: 'tower', floor: 200,
    palette: { hair: '#a78bfa', skin: S, eye: '#f0abfc', cloth: '#2e1065', clothDark: '#14062e', trim: '#e879f9', pants: '#1e1b4b', boots: '#0b0420' } },
  { id: 'mg_void', base: 'mage', name: 'Tecelã de Estrelas', unlock: 'tower', floor: 200,
    palette: { hair: '#a78bfa', skin: S, eye: '#f0abfc', cloth: '#2e1065', clothDark: '#14062e', trim: '#e879f9', pants: '#1e1b4b', boots: '#0b0420', orb: '#e879f9' } },
  { id: 'ar_void', base: 'archer', name: 'Arqueiro das Constelações', unlock: 'tower', floor: 200,
    palette: { hair: '#a78bfa', skin: S, eye: '#f0abfc', cloth: '#2e1065', clothDark: '#14062e', trim: '#e879f9', pants: '#1e1b4b', boots: '#0b0420' } },
  { id: 'sw_zenith', base: 'swordsman', name: 'Soberano do Infinito', unlock: 'tower', floor: 300,
    palette: { hair: '#ffffff', skin: S, eye: '#fb7185', cloth: '#fff7ed', clothDark: '#be123c', trim: '#fbbf24', pants: '#881337', boots: '#4c0519' } },
  { id: 'mg_zenith', base: 'mage', name: 'Imperatriz do Infinito', unlock: 'tower', floor: 300,
    palette: { hair: '#ffffff', skin: S, eye: '#fb7185', cloth: '#fff7ed', clothDark: '#be123c', trim: '#fbbf24', pants: '#881337', boots: '#4c0519', orb: '#fb7185' } },
  { id: 'ar_zenith', base: 'archer', name: 'Olho do Infinito', unlock: 'tower', floor: 300,
    palette: { hair: '#ffffff', skin: S, eye: '#fb7185', cloth: '#fff7ed', clothDark: '#be123c', trim: '#fbbf24', pants: '#881337', boots: '#4c0519' } },
];

export const SKIN_BY_ID = Object.fromEntries(SKINS.map((s) => [s.id, s])) as Record<string, SkinDef>;
export const DEFAULT_SKIN: Record<BaseClassId, string> = { swordsman: 'sw_recruit', mage: 'mg_apprentice', archer: 'ar_ranger' };

/** Paletas dos NPCs da cidade (sem arma). */
export const VILLAGER_PALETTES: SkinPalette[] = [
  { hair: '#7c2d12', skin: S, eye: '#1f2937', cloth: '#0e7490', clothDark: '#164e63', trim: '#fef3c7', pants: '#57534e', boots: '#292524' },
  { hair: '#fde68a', skin: '#f8d6bd', eye: '#1d4ed8', cloth: '#be185d', clothDark: '#831843', trim: '#fce7f3', pants: '#4c1d95', boots: '#3f2a1d' },
  { hair: '#9ca3af', skin: '#e9b48f', eye: '#1f2937', cloth: '#78716c', clothDark: '#44403c', trim: '#d6d3d1', pants: '#3f3f46', boots: '#27272a' },
  { hair: '#1f2937', skin: '#c68b62', eye: '#1f2937', cloth: '#ca8a04', clothDark: '#854d0e', trim: '#fef9c3', pants: '#365314', boots: '#3f2a1d' },
];
