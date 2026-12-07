import type { BaseClassId, ClassDef, ClassId } from '../types';

const swordsman: ClassDef = {
  id: 'swordsman', base: 'swordsman', tier: 0, name: 'Espadachim', role: 'Físico / Tanque / AoE',
  ascendsTo: 'knight', ascendLevel: 8,
  damageType: 'physical', mainAttr: 'str', attackRange: 1.6, ranged: false,
  baseStats: { maxHp: 130, atk: 12, matk: 2, def: 8, hpRegen: 1.5, atkSpeed: 1.0, critChance: 0.05, critMult: 1.5, moveSpeed: 3.6 },
  growth: { maxHp: 22, atk: 3.2, def: 1.7, hpRegen: 0.4 },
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
  ascendsTo: 'paladin', ascendLevel: 50,
  baseStats: { ...swordsman.baseStats, maxHp: 200, def: 14, atk: 16 },
  growth: { maxHp: 34, atk: 4.5, def: 2.7, hpRegen: 0.8 },
  skills: [
    { id: 'holy', name: 'Impacto Sagrado', description: '360% ATQ em um alvo.', kind: 'strike', damageType: 'physical', multiplier: 3.6, cooldown: 4, color: '#fde68a' },
    { id: 'quake', name: 'Terremoto', description: '220% ATQ em área (raio 3.5).', kind: 'aoe', damageType: 'physical', multiplier: 2.2, cooldown: 6, radius: 3.5, color: '#f97316' },
  ],
  passive: { id: 'bastion', name: 'Bastião', description: '+40% Vida, +35% DEF, +40% ATQ.', bonusPct: { maxHp: 0.4, def: 0.35, atk: 0.4 } },
  color: '#dc2626',
};

const mage: ClassDef = {
  id: 'mage', base: 'mage', tier: 0, name: 'Mago', role: 'Dano Mágico / Explosão',
  ascendsTo: 'archmage', ascendLevel: 8,
  damageType: 'magic', mainAttr: 'int', attackRange: 6.5, ranged: true,
  baseStats: { maxHp: 105, atk: 3, matk: 15, def: 6, hpRegen: 1, atkSpeed: 0.8, critChance: 0.05, critMult: 1.5, moveSpeed: 3.6 },
  growth: { maxHp: 14, matk: 3.4, def: 0.9, hpRegen: 0.25 },
  skills: [
    { id: 'fireball', name: 'Bola de Fogo', description: '230% ATQ Mág em um alvo.', kind: 'strike', damageType: 'magic', multiplier: 2.3, cooldown: 3, color: '#f97316' },
    { id: 'frostnova', name: 'Nova de Gelo', description: '140% ATQ Mág em área (raio 3).', kind: 'aoe', damageType: 'magic', multiplier: 1.4, cooldown: 6, radius: 3, color: '#67e8f9' },
  ],
  passive: { id: 'arcane', name: 'Mente Arcana', description: '+20% ATQ Mág, +15% Vida.', bonusPct: { matk: 0.2, maxHp: 0.15 } },
  statWeights: { matk: 3, def: 1, maxHp: 0.2, critChance: 60, atkSpeed: 40, hpRegen: 1, atk: 0, moveSpeed: 5 },
  color: '#6366f1',
};

const archmage: ClassDef = {
  ...mage, id: 'archmage', tier: 1, name: 'Arquimago', role: 'Explosão em área',
  ascendsTo: 'arcanist', ascendLevel: 50,
  baseStats: { ...mage.baseStats, maxHp: 135, matk: 22, def: 7 },
  growth: { maxHp: 24, matk: 4.6, def: 1.6, hpRegen: 0.5 },
  skills: [
    { id: 'meteor', name: 'Meteoro', description: '350% ATQ Mág em área (raio 3).', kind: 'aoe', damageType: 'magic', multiplier: 3.5, cooldown: 6, radius: 3, color: '#ef4444' },
    { id: 'storm', name: 'Tempestade Arcana', description: '200% ATQ Mág em área (raio 4.5).', kind: 'aoe', damageType: 'magic', multiplier: 2.0, cooldown: 8, radius: 4.5, color: '#c084fc' },
  ],
  passive: { id: 'archmind', name: 'Sabedoria Ancestral', description: '+50% ATQ Mág, +10% Crítico, +30% Vida, +30% DEF.', bonusPct: { matk: 0.5, critChance: 0.1, maxHp: 0.3, def: 0.3 } },
  color: '#4f46e5',
};

const archer: ClassDef = {
  id: 'archer', base: 'archer', tier: 0, name: 'Arqueiro', role: 'Vel. de Ataque / Crítico',
  ascendsTo: 'hunter', ascendLevel: 8,
  damageType: 'physical', mainAttr: 'dex', attackRange: 7, ranged: true,
  baseStats: { maxHp: 100, atk: 10, matk: 2, def: 5, hpRegen: 1, atkSpeed: 1.3, critChance: 0.12, critMult: 1.6, moveSpeed: 3.8 },
  growth: { maxHp: 14, atk: 2.0, def: 1.0, hpRegen: 0.2 },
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
  ascendsTo: 'sharpshooter', ascendLevel: 50,
  baseStats: { ...archer.baseStats, maxHp: 140, atk: 14, def: 7, atkSpeed: 1.3, critChance: 0.15 },
  growth: { maxHp: 18, atk: 2.7, def: 1.3, hpRegen: 0.3 },
  skills: [
    { id: 'snipe', name: 'Tiro Certeiro', description: '250% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 2.5, cooldown: 3, guaranteedCrit: true, color: '#facc15' },
    { id: 'frenzy', name: 'Rajada', description: '+40% Vel. Atq por 4s.', kind: 'buff', damageType: 'physical', multiplier: 0, cooldown: 10, buff: { stat: 'atkSpeed', pct: 0.4, duration: 4 }, color: '#fb7185' },
  ],
  passive: { id: 'predator', name: 'Predador', description: '+15% Crítico, +20% Dano Crít, +20% Vel. Atq.', bonusPct: { critChance: 0.15, critMult: 0.2, atkSpeed: 0.2 } },
  color: '#16a34a',
};

// ---------------------------------------------------------------------
//  Ascensões de Nv 50 (tier 2) e Nv 100 (tier 3).
//  Mantêm os status base da linha e sobem o crescimento por nível, as
//  habilidades e a passiva — o salto é forte, mas sem quebrar o jogo.
// ---------------------------------------------------------------------
const paladin: ClassDef = {
  ...knight, id: 'paladin', tier: 2, name: 'Paladino', role: 'Tanque sagrado / AoE',
  ascendsTo: 'sovereign', ascendLevel: 100,
  growth: { maxHp: 40, atk: 5.1, def: 3.0, hpRegen: 1.0 },
  skills: [
    { id: 'hammer', name: 'Martelo Divino', description: '450% ATQ em um alvo.', kind: 'strike', damageType: 'physical', multiplier: 4.5, cooldown: 4, color: '#fef08a' },
    { id: 'consecrate', name: 'Consagração', description: '270% ATQ em área (raio 4).', kind: 'aoe', damageType: 'physical', multiplier: 2.7, cooldown: 6, radius: 4, color: '#fde047' },
  ],
  passive: { id: 'holyaura', name: 'Aura Sagrada', description: '+50% Vida, +40% DEF, +50% ATQ, +50% Regen.', bonusPct: { maxHp: 0.5, def: 0.4, atk: 0.5, hpRegen: 0.5 } },
  color: '#facc15',
};
const sovereign: ClassDef = {
  ...paladin, id: 'sovereign', tier: 3, name: 'Soberano', role: 'Rei da linha de frente',
  ascendsTo: undefined, ascendLevel: undefined,
  growth: { maxHp: 46, atk: 5.8, def: 3.4, hpRegen: 1.2 },
  skills: [
    { id: 'judgment', name: 'Julgamento do Rei', description: '600% ATQ em um alvo, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 6, cooldown: 4, guaranteedCrit: true, color: '#fbbf24' },
    { id: 'cataclysm', name: 'Cataclismo', description: '340% ATQ em área (raio 4.5).', kind: 'aoe', damageType: 'physical', multiplier: 3.4, cooldown: 6, radius: 4.5, color: '#f97316' },
  ],
  passive: { id: 'majesty', name: 'Majestade', description: '+60% Vida, +50% DEF, +65% ATQ, +10% Crítico.', bonusPct: { maxHp: 0.6, def: 0.5, atk: 0.65, critChance: 0.1 } },
  color: '#f59e0b',
};

const arcanist: ClassDef = {
  ...archmage, id: 'arcanist', tier: 2, name: 'Arcanista', role: 'Devastação arcana',
  ascendsTo: 'etherlord', ascendLevel: 100,
  growth: { maxHp: 27, matk: 5.2, def: 1.8, hpRegen: 0.6 },
  skills: [
    { id: 'comet', name: 'Cometa', description: '440% ATQ Mág em área (raio 3.5).', kind: 'aoe', damageType: 'magic', multiplier: 4.4, cooldown: 6, radius: 3.5, color: '#38bdf8' },
    { id: 'prism', name: 'Tempestade Prismática', description: '260% ATQ Mág em área (raio 5).', kind: 'aoe', damageType: 'magic', multiplier: 2.6, cooldown: 7, radius: 5, color: '#e879f9' },
  ],
  passive: { id: 'arcaneflow', name: 'Fluxo Arcano', description: '+65% ATQ Mág, +12% Crítico, +35% Vida, +35% DEF.', bonusPct: { matk: 0.65, critChance: 0.12, maxHp: 0.35, def: 0.35 } },
  color: '#0ea5e9',
};
const etherlord: ClassDef = {
  ...arcanist, id: 'etherlord', tier: 3, name: 'Senhor do Éter', role: 'Domínio do éter',
  ascendsTo: undefined, ascendLevel: undefined,
  growth: { maxHp: 30, matk: 5.9, def: 2.0, hpRegen: 0.7 },
  skills: [
    { id: 'starfall', name: 'Colapso Estelar', description: '560% ATQ Mág em área (raio 4).', kind: 'aoe', damageType: 'magic', multiplier: 5.6, cooldown: 6, radius: 4, color: '#a78bfa' },
    { id: 'rift', name: 'Fenda do Éter', description: '320% ATQ Mág em área (raio 5.5).', kind: 'aoe', damageType: 'magic', multiplier: 3.2, cooldown: 7, radius: 5.5, color: '#c084fc' },
  ],
  passive: { id: 'ether', name: 'Mente Etérea', description: '+80% ATQ Mág, +15% Crítico, +20% Dano Crít, +40% Vida, +40% DEF.', bonusPct: { matk: 0.8, critChance: 0.15, critMult: 0.2, maxHp: 0.4, def: 0.4 } },
  color: '#8b5cf6',
};

const sharpshooter: ClassDef = {
  ...hunter, id: 'sharpshooter', tier: 2, name: 'Atirador de Elite', role: 'Precisão letal',
  ascendsTo: 'shadow', ascendLevel: 100,
  growth: { maxHp: 21, atk: 3.1, def: 1.5, hpRegen: 0.4 },
  skills: [
    { id: 'pierceshot', name: 'Disparo Perfurante', description: '320% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 3.2, cooldown: 3, guaranteedCrit: true, color: '#fde047' },
    { id: 'volley', name: 'Saraivada', description: '180% ATQ em área (raio 3).', kind: 'aoe', damageType: 'physical', multiplier: 1.8, cooldown: 6, radius: 3, color: '#84cc16' },
  ],
  passive: { id: 'deadeye', name: 'Olho Mortal', description: '+17% Crítico, +25% Dano Crít, +22% Vel. Atq, +20% Vida.', bonusPct: { critChance: 0.17, critMult: 0.25, atkSpeed: 0.22, maxHp: 0.2 } },
  color: '#65a30d',
};
const shadow: ClassDef = {
  ...sharpshooter, id: 'shadow', tier: 3, name: 'Sombra Letal', role: 'Assassino à distância',
  ascendsTo: undefined, ascendLevel: undefined,
  growth: { maxHp: 24, atk: 3.5, def: 1.7, hpRegen: 0.5 },
  skills: [
    { id: 'deathmark', name: 'Marca da Morte', description: '420% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 4.2, cooldown: 3, guaranteedCrit: true, color: '#f43f5e' },
    { id: 'shadowrain', name: 'Chuva Sombria', description: '240% ATQ em área (raio 3.5).', kind: 'aoe', damageType: 'physical', multiplier: 2.4, cooldown: 6, radius: 3.5, color: '#7c3aed' },
  ],
  passive: { id: 'umbra', name: 'Umbra', description: '+20% Crítico, +35% Dano Crít, +25% Vel. Atq, +25% Vida.', bonusPct: { critChance: 0.2, critMult: 0.35, atkSpeed: 0.25, maxHp: 0.25 } },
  color: '#4c1d95',
};

export const CLASSES: Record<ClassId, ClassDef> = {
  swordsman, knight, paladin, sovereign,
  mage, archmage, arcanist, etherlord,
  archer, hunter, sharpshooter, shadow,
};

/** Linha de evolução completa de uma classe base (base → Nv 8 → Nv 50 → Nv 100). */
export function classLine(base: BaseClassId): ClassDef[] {
  const out: ClassDef[] = [];
  let c: ClassDef | undefined = CLASSES[base];
  while (c) { out.push(c); c = c.ascendsTo ? CLASSES[c.ascendsTo] : undefined; }
  return out;
}
export const BASE_CLASSES: BaseClassId[] = ['swordsman', 'mage', 'archer'];
