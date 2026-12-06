// Atributos estilo RPG clássico: o jogador ganha pontos ao subir de nível e distribui.
import type { AttrKey, BaseClassId, StatBlock } from '../types';

export const POINTS_PER_LEVEL = 3;
/** +1% de dano (ATQ ou ATQ Mág da classe) por ponto no atributo principal */
export const MAIN_ATTR_DMG_PCT = 0.01;

export interface AttrInfo {
  label: string;
  icon: string;
  color: string;
  desc: string;
  flat: StatBlock;  // somado ao status por ponto
  pct: StatBlock;   // % somado por ponto
}

export const ATTR_INFO: Record<AttrKey, AttrInfo> = {
  str: { label: 'Força', icon: '💪', color: '#f87171', desc: '+2 ATQ, +3 Vida', flat: { atk: 2, maxHp: 3 }, pct: {} },
  int: { label: 'Inteligência', icon: '🔮', color: '#a5b4fc', desc: '+2 ATQ Mág, +0.1 Regen', flat: { matk: 2, hpRegen: 0.1 }, pct: {} },
  dex: { label: 'Destreza', icon: '🎯', color: '#4ade80', desc: '+1 ATQ, +0.4% Crítico, +1% Dano Crít', flat: { atk: 1, critChance: 0.004, critMult: 0.01 }, pct: {} },
  vit: { label: 'Vitalidade', icon: '❤️', color: '#f9a8d4', desc: '+15 Vida, +0.5 DEF, +0.2 Regen', flat: { maxHp: 15, def: 0.5, hpRegen: 0.2 }, pct: {} },
  agi: { label: 'Agilidade', icon: '⚡', color: '#fde047', desc: '+1.5% Velocidade de Ataque', flat: {}, pct: { atkSpeed: 0.015 } },
  spd: { label: 'Movimento', icon: '👟', color: '#7dd3fc', desc: '+1% Velocidade de Movimento', flat: {}, pct: { moveSpeed: 0.01 } },
};

/** Distribuição recomendada (pesos) usada no "Auto-distribuir". */
export const AUTO_BUILD: Record<BaseClassId, Partial<Record<AttrKey, number>>> = {
  swordsman: { str: 5, vit: 3, agi: 2 },
  mage: { int: 6, vit: 2, agi: 1, dex: 1 },
  archer: { dex: 5, agi: 3, vit: 2 },
};
