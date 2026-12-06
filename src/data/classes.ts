import type { BaseClassId, ClassDef, ClassId } from '../types';

const swordsman: ClassDef = {
  id: 'swordsman', base: 'swordsman', tier: 0, name: 'Espadachim', role: 'Físico / Tanque / AoE',
  ascendsTo: 'knight', ascendLevel: 8,
  damageType: 'physical', mainAttr: 'str', attackRange: 1.6, ranged: false,
  baseStats: { maxHp: 130, atk: 12, matk: 2, def: 8, hpRegen: 1.5, atkSpeed: 1.0, critChance: 0.05, critMult: 1.5, moveSpeed: 3.6 },
  growth: { maxHp: 20, atk: 3.0, def: 1.6, hpRegen: 0.3 },
  skills: [
    { id: 'bash', name: 'Golpe Brutal', description: '220% ATQ em um alvo.', kind: 'strike', damageType: 'physical', multiplier: 2.2, cooldown: 4, color: '#fbbf24' },
    { id: 'whirl', name: 'Giro de Lâmina', description: '120% ATQ em área (raio 2.5).', kind: 'aoe', damageType: 'physical', multiplier: 1.2, cooldown: 7, radius: 2.5, color: '#e5e7eb' },
  ],
  passive: { id: 'iron', name: 'Pele de Ferro', description: '+10% Vida, +15% DEF.', bonusPct: { maxHp: 0.1, def: 0.15 } },
  statWeights: { atk: 3, def: 1.5, maxHp: 0.25, critChance: 60, atkSpeed: 40, hpRegen: 1, matk: 0, moveSpeed: 5 },
  color: '#ef4444',
};

const knight: ClassDef = {
  ...swordsman, id: 'knight', tier: 1, name: 'Cavaleiro', role: 'Tanque / AoE pesado',
  ascendsTo: undefined, ascendLevel: undefined,
  baseStats: { ...swordsman.baseStats, maxHp: 200, def: 14, atk: 16 },
  growth: { maxHp: 28, atk: 3.9, def: 2.4, hpRegen: 0.5 },
  skills: [
    { id: 'holy', name: 'Impacto Sagrado', description: '360% ATQ em um alvo.', kind: 'strike', damageType: 'physical', multiplier: 3.6, cooldown: 4, color: '#fde68a' },
    { id: 'quake', name: 'Terremoto', description: '220% ATQ em área (raio 3.5).', kind: 'aoe', damageType: 'physical', multiplier: 2.2, cooldown: 6, radius: 3.5, color: '#f97316' },
  ],
  passive: { id: 'bastion', name: 'Bastião', description: '+30% Vida, +25% DEF, +20% ATQ.', bonusPct: { maxHp: 0.3, def: 0.25, atk: 0.2 } },
  color: '#dc2626',
};

const mage: ClassDef = {
  id: 'mage', base: 'mage', tier: 0, name: 'Mago', role: 'Dano Mágico / Explosão',
  ascendsTo: 'archmage', ascendLevel: 8,
  damageType: 'magic', mainAttr: 'int', attackRange: 6.5, ranged: true,
  baseStats: { maxHp: 85, atk: 3, matk: 15, def: 4, hpRegen: 1, atkSpeed: 0.8, critChance: 0.05, critMult: 1.5, moveSpeed: 3.6 },
  growth: { maxHp: 12, matk: 3.3, def: 0.8, hpRegen: 0.2 },
  skills: [
    { id: 'fireball', name: 'Bola de Fogo', description: '230% ATQ Mág em um alvo.', kind: 'strike', damageType: 'magic', multiplier: 2.3, cooldown: 3, color: '#f97316' },
    { id: 'frostnova', name: 'Nova de Gelo', description: '140% ATQ Mág em área (raio 3).', kind: 'aoe', damageType: 'magic', multiplier: 1.4, cooldown: 6, radius: 3, color: '#67e8f9' },
  ],
  passive: { id: 'arcane', name: 'Mente Arcana', description: '+20% ATQ Mág.', bonusPct: { matk: 0.2 } },
  statWeights: { matk: 3, def: 1, maxHp: 0.2, critChance: 60, atkSpeed: 40, hpRegen: 1, atk: 0, moveSpeed: 5 },
  color: '#6366f1',
};

const archmage: ClassDef = {
  ...mage, id: 'archmage', tier: 1, name: 'Arquimago', role: 'Explosão em área',
  ascendsTo: undefined, ascendLevel: undefined,
  baseStats: { ...mage.baseStats, maxHp: 120, matk: 22, def: 6 },
  growth: { maxHp: 16, matk: 4.4, def: 1.1, hpRegen: 0.3 },
  skills: [
    { id: 'meteor', name: 'Meteoro', description: '350% ATQ Mág em área (raio 3).', kind: 'aoe', damageType: 'magic', multiplier: 3.5, cooldown: 6, radius: 3, color: '#ef4444' },
    { id: 'storm', name: 'Tempestade Arcana', description: '200% ATQ Mág em área (raio 4.5).', kind: 'aoe', damageType: 'magic', multiplier: 2.0, cooldown: 8, radius: 4.5, color: '#c084fc' },
  ],
  passive: { id: 'archmind', name: 'Sabedoria Ancestral', description: '+40% ATQ Mág, +10% Crítico.', bonusPct: { matk: 0.4, critChance: 0.1 } },
  color: '#4f46e5',
};

const archer: ClassDef = {
  id: 'archer', base: 'archer', tier: 0, name: 'Arqueiro', role: 'Vel. de Ataque / Crítico',
  ascendsTo: 'hunter', ascendLevel: 8,
  damageType: 'physical', mainAttr: 'dex', attackRange: 7, ranged: true,
  baseStats: { maxHp: 100, atk: 10, matk: 2, def: 5, hpRegen: 1, atkSpeed: 1.3, critChance: 0.12, critMult: 1.6, moveSpeed: 3.8 },
  growth: { maxHp: 14, atk: 2.2, def: 1.0, hpRegen: 0.2 },
  skills: [
    { id: 'double', name: 'Tiro Duplo', description: '180% ATQ em um alvo.', kind: 'strike', damageType: 'physical', multiplier: 1.8, cooldown: 2.5, color: '#a3e635' },
    { id: 'rain', name: 'Chuva de Flechas', description: '100% ATQ em área (raio 2.5).', kind: 'aoe', damageType: 'physical', multiplier: 1.0, cooldown: 6, radius: 2.5, color: '#84cc16' },
  ],
  passive: { id: 'eagle', name: 'Olho de Águia', description: '+10% Crítico, +15% Vel. Atq.', bonusPct: { critChance: 0.1, atkSpeed: 0.15 } },
  statWeights: { atk: 3, critChance: 90, atkSpeed: 60, def: 1, maxHp: 0.2, hpRegen: 1, matk: 0, moveSpeed: 5 },
  color: '#22c55e',
};

const hunter: ClassDef = {
  ...archer, id: 'hunter', tier: 1, name: 'Caçador', role: 'Crítico extremo',
  ascendsTo: undefined, ascendLevel: undefined,
  baseStats: { ...archer.baseStats, maxHp: 140, atk: 15, def: 7, atkSpeed: 1.5, critChance: 0.18 },
  growth: { maxHp: 18, atk: 3.0, def: 1.3, hpRegen: 0.3 },
  skills: [
    { id: 'snipe', name: 'Tiro Certeiro', description: '300% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 3.0, cooldown: 3, guaranteedCrit: true, color: '#facc15' },
    { id: 'frenzy', name: 'Rajada', description: '+60% Vel. Atq por 4s.', kind: 'buff', damageType: 'physical', multiplier: 0, cooldown: 10, buff: { stat: 'atkSpeed', pct: 0.6, duration: 4 }, color: '#fb7185' },
  ],
  passive: { id: 'predator', name: 'Predador', description: '+20% Crítico, +30% Dano Crít, +25% Vel. Atq.', bonusPct: { critChance: 0.2, critMult: 0.3, atkSpeed: 0.25 } },
  color: '#16a34a',
};

export const CLASSES: Record<ClassId, ClassDef> = { swordsman, knight, mage, archmage, archer, hunter };
export const BASE_CLASSES: BaseClassId[] = ['swordsman', 'mage', 'archer'];
