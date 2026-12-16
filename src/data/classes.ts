import type { BaseClassId, ClassDef, ClassId } from '../types';

const swordsman: ClassDef = {
  id: 'swordsman', base: 'swordsman', tier: 0, name: 'Espadachim', role: 'Físico / Tanque / AoE',
  ascendsTo: 'knight', ascendLevel: 28,
  damageType: 'physical', mainAttr: 'str', attackRange: 1.6, ranged: false,
  baseStats: { maxHp: 130, atk: 12, matk: 2, def: 8, hpRegen: 1.5, atkSpeed: 1.0, critChance: 0.05, critMult: 1.5, moveSpeed: 3.6 },
  growth: { maxHp: 22, atk: 3.5, def: 1.7, hpRegen: 0.4 },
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
  ascendsTo: 'paladin', ascendLevel: 75,
  baseStats: { ...swordsman.baseStats, maxHp: 200, def: 14, atk: 16 },
  growth: { maxHp: 34, atk: 5.2, def: 2.7, hpRegen: 0.8 },
  skills: [
    { id: 'holy', name: 'Impacto Sagrado', description: '360% ATQ em um alvo.', kind: 'strike', damageType: 'physical', multiplier: 3.6, cooldown: 4, color: '#fde68a' },
    { id: 'quake', name: 'Terremoto', description: '220% ATQ em área (raio 3.5).', kind: 'aoe', damageType: 'physical', multiplier: 2.2, cooldown: 6, radius: 3.5, color: '#f97316' },
  ],
  passive: { id: 'bastion', name: 'Bastião', description: '+40% Vida, +35% DEF, +40% ATQ.', bonusPct: { maxHp: 0.4, def: 0.35, atk: 0.4 } },
  color: '#dc2626',
};

const mage: ClassDef = {
  id: 'mage', base: 'mage', tier: 0, name: 'Mago', role: 'Dano Mágico / Explosão',
  ascendsTo: 'archmage', ascendLevel: 28,
  damageType: 'magic', mainAttr: 'int', attackRange: 6.5, ranged: true,
  baseStats: { maxHp: 120, atk: 3, matk: 15, def: 7, hpRegen: 1, atkSpeed: 0.9, critChance: 0.05, critMult: 1.5, moveSpeed: 3.8 },
  growth: { maxHp: 18, matk: 3.6, def: 1.1, hpRegen: 0.3 },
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
  ascendsTo: 'arcanist', ascendLevel: 75,
  baseStats: { ...mage.baseStats, maxHp: 135, matk: 22, def: 7 },
  growth: { maxHp: 28, matk: 4.9, def: 1.8, hpRegen: 0.6 },
  skills: [
    { id: 'meteor', name: 'Meteoro', description: '350% ATQ Mág em área (raio 3).', kind: 'aoe', damageType: 'magic', multiplier: 3.5, cooldown: 6, radius: 3, color: '#ef4444' },
    { id: 'storm', name: 'Tempestade Arcana', description: '200% ATQ Mág em área (raio 4.5).', kind: 'aoe', damageType: 'magic', multiplier: 2.0, cooldown: 8, radius: 4.5, color: '#c084fc' },
  ],
  passive: { id: 'archmind', name: 'Sabedoria Ancestral', description: '+45% ATQ Mág, +10% Crítico, +30% Vida, +30% DEF.', bonusPct: { matk: 0.45, critChance: 0.1, maxHp: 0.3, def: 0.3 } },
  color: '#4f46e5',
};

const archer: ClassDef = {
  id: 'archer', base: 'archer', tier: 0, name: 'Arqueiro', role: 'Vel. de Ataque / Crítico',
  ascendsTo: 'hunter', ascendLevel: 28,
  damageType: 'physical', mainAttr: 'dex', attackRange: 7, ranged: true,
  baseStats: { maxHp: 100, atk: 10, matk: 2, def: 5, hpRegen: 1, atkSpeed: 1.3, critChance: 0.12, critMult: 1.6, moveSpeed: 3.8 },
  growth: { maxHp: 18, atk: 2.0, def: 1.3, hpRegen: 0.2 },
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
  ascendsTo: 'sharpshooter', ascendLevel: 75,
  baseStats: { ...archer.baseStats, maxHp: 140, atk: 14, def: 7, atkSpeed: 1.3, critChance: 0.15 },
  growth: { maxHp: 22, atk: 2.7, def: 1.6, hpRegen: 0.3 },
  skills: [
    { id: 'snipe', name: 'Tiro Certeiro', description: '250% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 2.5, cooldown: 3, guaranteedCrit: true, color: '#facc15' },
    { id: 'frenzy', name: 'Rajada', description: '+40% Vel. Atq por 4s.', kind: 'buff', damageType: 'physical', multiplier: 0, cooldown: 10, buff: { stat: 'atkSpeed', pct: 0.4, duration: 4 }, color: '#fb7185' },
  ],
  passive: { id: 'predator', name: 'Predador', description: '+15% Crítico, +5% Dano Crít, +12% Vel. Atq, +5% ATQ, +15% Vida, +10% DEF.', bonusPct: { critChance: 0.15, critMult: 0.05, atkSpeed: 0.12, atk: 0.05, maxHp: 0.15, def: 0.1 } },
  color: '#16a34a',
};

// ---------------------------------------------------------------------
//  Ascensões de Nv 50 (tier 2) e Nv 100 (tier 3).
//  Mantêm os status base da linha e sobem o crescimento por nível, as
//  habilidades e a passiva — o salto é forte, mas sem quebrar o jogo.
// ---------------------------------------------------------------------
const paladin: ClassDef = {
  ...knight, id: 'paladin', tier: 2, name: 'Paladino', role: 'Tanque sagrado / AoE',
  ascendsTo: 'sovereign', ascendLevel: 150,
  growth: { maxHp: 40, atk: 5.8, def: 3.0, hpRegen: 1.0 },
  skills: [
    { id: 'hammer', name: 'Martelo Divino', description: '450% ATQ em um alvo.', kind: 'strike', damageType: 'physical', multiplier: 4.5, cooldown: 4, color: '#fef08a' },
    { id: 'consecrate', name: 'Consagração', description: '270% ATQ em área (raio 4).', kind: 'aoe', damageType: 'physical', multiplier: 2.7, cooldown: 6, radius: 4, color: '#fde047' },
  ],
  passive: { id: 'holyaura', name: 'Aura Sagrada', description: '+50% Vida, +40% DEF, +50% ATQ, +50% Regen.', bonusPct: { maxHp: 0.5, def: 0.4, atk: 0.5, hpRegen: 0.5 } },
  color: '#facc15',
};
const sovereign: ClassDef = {
  ...paladin, id: 'sovereign', tier: 3, name: 'Soberano', role: 'Rei da linha de frente',
  ascendsTo: 'warlord', ascendLevel: 250,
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
  ascendsTo: 'etherlord', ascendLevel: 150,
  growth: { maxHp: 27, matk: 5.2, def: 1.8, hpRegen: 0.6 },
  skills: [
    { id: 'comet', name: 'Cometa', description: '440% ATQ Mág em área (raio 3.5).', kind: 'aoe', damageType: 'magic', multiplier: 4.4, cooldown: 6, radius: 3.5, color: '#38bdf8' },
    { id: 'prism', name: 'Tempestade Prismática', description: '260% ATQ Mág em área (raio 5).', kind: 'aoe', damageType: 'magic', multiplier: 2.6, cooldown: 7, radius: 5, color: '#e879f9' },
  ],
  passive: { id: 'arcaneflow', name: 'Fluxo Arcano', description: '+70% ATQ Mág, +12% Crítico, +35% Vida, +35% DEF.', bonusPct: { matk: 0.7, critChance: 0.12, maxHp: 0.35, def: 0.35 } },
  color: '#0ea5e9',
};
const etherlord: ClassDef = {
  ...arcanist, id: 'etherlord', tier: 3, name: 'Senhor do Éter', role: 'Domínio do éter',
  ascendsTo: 'primordial', ascendLevel: 250,
  growth: { maxHp: 30, matk: 5.9, def: 2.0, hpRegen: 0.7 },
  skills: [
    { id: 'starfall', name: 'Colapso Estelar', description: '560% ATQ Mág em área (raio 4).', kind: 'aoe', damageType: 'magic', multiplier: 5.6, cooldown: 6, radius: 4, color: '#a78bfa' },
    { id: 'rift', name: 'Fenda do Éter', description: '320% ATQ Mág em área (raio 5.5).', kind: 'aoe', damageType: 'magic', multiplier: 3.2, cooldown: 7, radius: 5.5, color: '#c084fc' },
  ],
  passive: { id: 'ether', name: 'Mente Etérea', description: '+85% ATQ Mág, +15% Crítico, +20% Dano Crít, +40% Vida, +40% DEF.', bonusPct: { matk: 0.85, critChance: 0.15, critMult: 0.2, maxHp: 0.4, def: 0.4 } },
  color: '#8b5cf6',
};

const sharpshooter: ClassDef = {
  ...hunter, id: 'sharpshooter', tier: 2, name: 'Atirador de Elite', role: 'Precisão letal',
  ascendsTo: 'shadow', ascendLevel: 150,
  growth: { maxHp: 25, atk: 3.1, def: 1.8, hpRegen: 0.4 },
  skills: [
    { id: 'pierceshot', name: 'Disparo Perfurante', description: '320% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 3.2, cooldown: 3, guaranteedCrit: true, color: '#fde047' },
    { id: 'volley', name: 'Saraivada', description: '180% ATQ em área (raio 3).', kind: 'aoe', damageType: 'physical', multiplier: 1.8, cooldown: 6, radius: 3, color: '#84cc16' },
  ],
  passive: { id: 'deadeye', name: 'Olho Mortal', description: '+17% Crítico, +10% Dano Crít, +14% Vel. Atq, +10% ATQ, +40% Vida, +20% DEF.', bonusPct: { critChance: 0.17, critMult: 0.1, atkSpeed: 0.14, atk: 0.1, maxHp: 0.4, def: 0.2 } },
  color: '#65a30d',
};
const shadow: ClassDef = {
  ...sharpshooter, id: 'shadow', tier: 3, name: 'Sombra Letal', role: 'Assassino à distância',
  ascendsTo: 'reaper', ascendLevel: 250,
  growth: { maxHp: 28, atk: 3.5, def: 2.0, hpRegen: 0.5 },
  skills: [
    { id: 'deathmark', name: 'Marca da Morte', description: '420% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 4.2, cooldown: 3, guaranteedCrit: true, color: '#f43f5e' },
    { id: 'shadowrain', name: 'Chuva Sombria', description: '240% ATQ em área (raio 3.5).', kind: 'aoe', damageType: 'physical', multiplier: 2.4, cooldown: 6, radius: 3.5, color: '#7c3aed' },
  ],
  passive: { id: 'umbra', name: 'Umbra', description: '+20% Crítico, +15% Dano Crít, +16% Vel. Atq, +15% ATQ, +50% Vida, +25% DEF.', bonusPct: { critChance: 0.2, critMult: 0.15, atkSpeed: 0.16, atk: 0.15, maxHp: 0.5, def: 0.25 } },
  color: '#4c1d95',
};

// ---------------------------------------------------------------------
//  Ascensões de Nv 150 (tier 4) e Nv 250 (tier 5) — para depois do Nv 100,
//  agora que o nível não tem teto. Mesmo padrão das anteriores: crescimento
//  por nível ~+12%, habilidades ~+25% e passiva maior a cada passo. O Arqueiro
//  (já a classe mais forte) ganha um pouco menos de dano por passo.
// ---------------------------------------------------------------------
const warlord: ClassDef = {
  ...sovereign, id: 'warlord', tier: 4, name: 'Imperador da Guerra', role: 'Conquistador imparável',
  ascendsTo: 'wargod', ascendLevel: 400,
  growth: { maxHp: 52, atk: 6.5, def: 3.8, hpRegen: 1.4 },
  skills: [
    { id: 'conquest', name: 'Golpe do Conquistador', description: '750% ATQ em um alvo, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 7.5, cooldown: 4, guaranteedCrit: true, color: '#fb923c' },
    { id: 'warcry', name: 'Rugido de Guerra', description: '420% ATQ em área (raio 5).', kind: 'aoe', damageType: 'physical', multiplier: 4.2, cooldown: 6, radius: 5, color: '#ef4444' },
  ],
  passive: { id: 'empire', name: 'Império', description: '+70% Vida, +60% DEF, +80% ATQ, +12% Crítico, +20% Dano Crít.', bonusPct: { maxHp: 0.7, def: 0.6, atk: 0.8, critChance: 0.12, critMult: 0.2 } },
  color: '#ea580c',
};
const wargod: ClassDef = {
  ...warlord, id: 'wargod', tier: 5, name: 'Deus da Guerra', role: 'Lenda viva do campo de batalha',
  ascendsTo: undefined, ascendLevel: undefined,
  growth: { maxHp: 60, atk: 7.4, def: 4.3, hpRegen: 1.6 },
  skills: [
    { id: 'divinewrath', name: 'Ira Divina', description: '950% ATQ em um alvo, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 9.5, cooldown: 4, guaranteedCrit: true, color: '#fde047' },
    { id: 'ragnarok', name: 'Ragnarok', description: '520% ATQ em área (raio 5.5).', kind: 'aoe', damageType: 'physical', multiplier: 5.2, cooldown: 6, radius: 5.5, color: '#f43f5e' },
  ],
  passive: { id: 'godhood', name: 'Divindade', description: '+85% Vida, +70% DEF, +100% ATQ, +15% Crítico, +30% Dano Crít.', bonusPct: { maxHp: 0.85, def: 0.7, atk: 1.0, critChance: 0.15, critMult: 0.3 } },
  color: '#b91c1c',
};

const primordial: ClassDef = {
  ...etherlord, id: 'primordial', tier: 4, name: 'Arcano Primordial', role: 'Magia da origem',
  ascendsTo: 'cosmic', ascendLevel: 400,
  growth: { maxHp: 34, matk: 6.6, def: 2.3, hpRegen: 0.8 },
  skills: [
    { id: 'genesis', name: 'Gênese', description: '700% ATQ Mág em área (raio 4.5).', kind: 'aoe', damageType: 'magic', multiplier: 7.0, cooldown: 6, radius: 4.5, color: '#2dd4bf' },
    { id: 'voidstorm', name: 'Tempestade do Vazio', description: '400% ATQ Mág em área (raio 6).', kind: 'aoe', damageType: 'magic', multiplier: 4.0, cooldown: 7, radius: 6, color: '#818cf8' },
  ],
  passive: { id: 'origin', name: 'Origem', description: '+105% ATQ Mág, +17% Crítico, +25% Dano Crít, +50% Vida, +45% DEF.', bonusPct: { matk: 1.05, critChance: 0.17, critMult: 0.25, maxHp: 0.5, def: 0.45 } },
  color: '#14b8a6',
};
const cosmic: ClassDef = {
  ...primordial, id: 'cosmic', tier: 5, name: 'Avatar Cósmico', role: 'O universo em pessoa',
  ascendsTo: undefined, ascendLevel: undefined,
  growth: { maxHp: 38, matk: 7.5, def: 2.6, hpRegen: 0.9 },
  skills: [
    { id: 'supernova', name: 'Supernova', description: '880% ATQ Mág em área (raio 5).', kind: 'aoe', damageType: 'magic', multiplier: 8.8, cooldown: 6, radius: 5, color: '#fbbf24' },
    { id: 'blackhole', name: 'Buraco Negro', description: '500% ATQ Mág em área (raio 6.5).', kind: 'aoe', damageType: 'magic', multiplier: 5.0, cooldown: 7, radius: 6.5, color: '#6d28d9' },
  ],
  passive: { id: 'cosmos', name: 'Cosmos', description: '+130% ATQ Mág, +20% Crítico, +35% Dano Crít, +60% Vida, +50% DEF.', bonusPct: { matk: 1.3, critChance: 0.2, critMult: 0.35, maxHp: 0.6, def: 0.5 } },
  color: '#60a5fa',
};

const reaper: ClassDef = {
  ...shadow, id: 'reaper', tier: 4, name: 'Ceifador Fantasma', role: 'Morte silenciosa',
  ascendsTo: 'eclipse', ascendLevel: 400,
  growth: { maxHp: 31, atk: 3.9, def: 2.2, hpRegen: 0.55 },
  skills: [
    { id: 'soulreap', name: 'Ceifar Almas', description: '520% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 5.2, cooldown: 3, guaranteedCrit: true, color: '#94a3b8' },
    { id: 'phantomvolley', name: 'Saraivada Fantasma', description: '300% ATQ em área (raio 4).', kind: 'aoe', damageType: 'physical', multiplier: 3.0, cooldown: 6, radius: 4, color: '#a78bfa' },
  ],
  passive: { id: 'phantom', name: 'Fantasma', description: '+22% Crítico, +20% Dano Crít, +18% Vel. Atq, +60% Vida, +30% DEF, +20% ATQ.', bonusPct: { critChance: 0.22, critMult: 0.2, atkSpeed: 0.18, maxHp: 0.6, def: 0.3, atk: 0.2 } },
  color: '#94a3b8',
};
const eclipse: ClassDef = {
  ...reaper, id: 'eclipse', tier: 5, name: 'Eclipse', role: 'A flecha que apaga o sol',
  ascendsTo: undefined, ascendLevel: undefined,
  growth: { maxHp: 35, atk: 4.4, def: 2.4, hpRegen: 0.6 },
  skills: [
    { id: 'eclipseshot', name: 'Tiro do Eclipse', description: '650% ATQ, sempre crítico.', kind: 'strike', damageType: 'physical', multiplier: 6.5, cooldown: 3, guaranteedCrit: true, color: '#fcd34d' },
    { id: 'darksun', name: 'Sol Negro', description: '380% ATQ em área (raio 4.5).', kind: 'aoe', damageType: 'physical', multiplier: 3.8, cooldown: 6, radius: 4.5, color: '#1e1b4b' },
  ],
  passive: { id: 'totality', name: 'Totalidade', description: '+25% Crítico, +30% Dano Crít, +20% Vel. Atq, +70% Vida, +35% DEF, +30% ATQ.', bonusPct: { critChance: 0.25, critMult: 0.3, atkSpeed: 0.2, maxHp: 0.7, def: 0.35, atk: 0.3 } },
  color: '#e2e8f0',
};

export const CLASSES: Record<ClassId, ClassDef> = {
  swordsman, knight, paladin, sovereign, warlord, wargod,
  mage, archmage, arcanist, etherlord, primordial, cosmic,
  archer, hunter, sharpshooter, shadow, reaper, eclipse,
};

/** Nível de cada ascensão por tier (0 = classe base). */
/** Nível de cada ascensão (playtest: mais espaçadas — antes 8/50/100/150/250). */
/**
 * Ajuste fino por classe (balanceamento no simulador): Dano (ATQ e ATQ Mág.) e Vida.
 * O Poder fica parecido entre as classes; o que muda é o ritmo de farm — o Mago (só área) limpa
 * os grupos rápido demais e o Espadachim (tanque) devagar demais. Aplicado no fim dos stats.
 */
export const CLASS_TUNE: Record<BaseClassId, { dmg: readonly number[]; hp: number }> = {
  // dano por tier (0 = base, 1..5 = ascensões)
  swordsman: { dmg: [1.35, 1.35, 1.45, 1.45, 1.05, 1.05], hp: 0.9 },
  mage: { dmg: [0.85, 0.85, 0.85, 0.9, 1.2, 1.2], hp: 1 },
  archer: { dmg: [1.25, 1.25, 1.25, 1.35, 1.4, 1.4], hp: 1 },
};

export const TIER_LEVEL = [0, 28, 75, 150, 250, 400] as const;

/** Linha de evolução completa de uma classe base (base → Nv 8 → 50 → 100 → 150 → 250). */
export function classLine(base: BaseClassId): ClassDef[] {
  const out: ClassDef[] = [];
  let c: ClassDef | undefined = CLASSES[base];
  while (c) { out.push(c); c = c.ascendsTo ? CLASSES[c.ascendsTo] : undefined; }
  return out;
}
export const BASE_CLASSES: BaseClassId[] = ['swordsman', 'mage', 'archer'];
