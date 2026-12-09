// =====================================================================
//  Os 10 cenários. Cada um tem tema visual, ponto de partida, 4 inimigos
//  temáticos e um chefe. A DIFICULDADE não vem do cenário e sim do número
//  do Ato (Ato 1, 2, 3...) — ver data/acts.ts.
// =====================================================================
import type { ActTheme, BiomeId, MonsterDef, MonsterShape } from '../types';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  townName: string;
  icon: string;
  theme: ActTheme;
  monsters: MonsterDef[];
  elites: MonsterDef[];
  boss: MonsterDef;
}

// arquétipos de status base (nível 1, escalados depois pelo nível e pelo número do ato)
const ARCH = {
  small: { hp: 32, atk: 5, def: 2, atkSpeed: 0.85, speed: 2.3, xp: 6, gold: 3 },
  mid: { hp: 46, atk: 8, def: 4, atkSpeed: 1.0, speed: 2.7, xp: 9, gold: 5 },
  fast: { hp: 40, atk: 10, def: 3, atkSpeed: 1.2, speed: 4.0, xp: 10, gold: 4 },
  flyer: { hp: 28, atk: 8, def: 2, atkSpeed: 1.4, speed: 4.4, xp: 8, gold: 4 },
  brute: { hp: 92, atk: 14, def: 8, atkSpeed: 0.8, speed: 2.2, xp: 16, gold: 8 },
  tank: { hp: 108, atk: 13, def: 12, atkSpeed: 0.7, speed: 1.9, xp: 18, gold: 10 },
};
// altura (p/ barra de vida) por formato
const HEIGHT: Record<MonsterShape, number> = {
  slime: 1.25, goblin: 1.7, wolf: 1.25, orc: 2.0, skeleton: 2.0, bat: 1.05, golem: 2.0, boss: 4.9, lich: 4.7,
  scorpion: 1.15, rat: 1.0, ghost: 1.75, imp: 1.7, harpy: 1.55,
};
const FLY: Partial<Record<MonsterShape, number>> = { bat: 1.1, ghost: 0.45, harpy: 1.0 };

function mob(id: string, name: string, shape: MonsterShape, color: string, arch: keyof typeof ARCH, minPct: number, maxPct: number): MonsterDef {
  return { id, name, shape, color, height: HEIGHT[shape], fly: FLY[shape], minPct, maxPct, ...ARCH[arch] };
}
/** Elite: versão maior e bem mais forte, com nome próprio (aparece de vez em quando no meio dos grupos). */
function elite(id: string, name: string, shape: MonsterShape, color: string, scale: number, minPct = 15): MonsterDef {
  return {
    id, name, shape, color, height: HEIGHT[shape] * scale, spriteScale: scale, fly: FLY[shape], minPct, maxPct: 100,
    hp: 300, atk: 20, def: 10, atkSpeed: 0.9, speed: 2.3, xp: 70, gold: 40,
  };
}
/** Chefe: status base iguais para todos; o número do ato escala tudo. */
function boss(id: string, name: string, shape: MonsterShape, color: string, spriteScale = 1): MonsterDef {
  const h = shape === 'boss' || shape === 'lich' ? HEIGHT[shape] : HEIGHT[shape] * spriteScale + 0.3;
  return {
    id, name, shape, color, height: h, spriteScale: spriteScale === 1 ? undefined : spriteScale,
    fly: shape === 'ghost' || shape === 'harpy' ? 0.6 : undefined,
    hp: 5000, atk: 44, def: 22, atkSpeed: 0.7, speed: 1.5, xp: 400, gold: 300, minPct: 100, maxPct: 100,
  };
}
const tints = (a: string, b: string, c: string, d: string, e: string): ActTheme['tints'] => [a, b, c, d, e];

export const BIOMES: BiomeDef[] = [
  {
    id: 'floresta', name: 'Floresta Sombria', townName: 'Vila Aurora', icon: '🌲',
    theme: {
      ground: 'grass', path: 'dirt', town: 'village', tints: tints('#ffffff', '#dcebc8', '#c2d6ab', '#aeb894', '#a39586'), arenaTint: '#8a7070', pathTint: '#ffffff',
      trees: [['oak', 'pine'], ['pineDark', 'pineDark', 'pine'], ['deadTree', 'deadTree', 'pineDark']], smalls: ['tuft', 'flowers', 'rock', 'bush', 'mushroom'],
      sky: ['#24183f', '#6a4a8c', '#e48a72', '#ffd49a'], fog: '#c9909c', mountains: ['#7d5f96', '#5b4677'], treeline: '#2c3a3a',
      light: { ambient: '#ffffff', sun: '#ffe2c4', intensity: 1 },
    },
    monsters: [
      mob('slime', 'Slime', 'slime', '#4ade80', 'small', 0, 45), mob('goblin', 'Goblin', 'goblin', '#8fb339', 'mid', 15, 85),
      mob('wolf', 'Lobo', 'wolf', '#94a3b8', 'fast', 35, 100), mob('orc', 'Orc', 'orc', '#65a30d', 'brute', 60, 100),
    ],
    elites: [elite('e_goblinchief', 'Chefe Goblin', 'goblin', '#d4a017', 1.5), elite('e_alphawolf', 'Lobo Alfa', 'wolf', '#475569', 1.6, 30)],
    boss: boss('b_floresta', 'Guardião do Bosque', 'boss', '#be123c'),
  },
  {
    id: 'neve', name: 'Picos Gélidos', townName: 'Forte Glacial', icon: '❄️',
    theme: {
      ground: 'snow', path: 'dirt', town: 'village', tints: tints('#ffffff', '#f1f5ff', '#e4ecfb', '#d6e1f5', '#c6d2ea'), arenaTint: '#9fb2cf', pathTint: '#b9c6d8',
      trees: [['snowPine', 'snowPine', 'pineDark'], ['snowPine'], ['snowPine', 'deadTree']], smalls: ['iceCrystal', 'rock', 'iceCrystal'],
      sky: ['#13223f', '#3d5a8a', '#9cc3e6', '#eef6ff'], fog: '#c3d6ea', mountains: ['#8fa8cc', '#6b84aa'], treeline: '#3b4f66',
      light: { ambient: '#e6f0ff', sun: '#ffffff', intensity: 1.05 },
    },
    monsters: [
      mob('iceslime', 'Slime de Gelo', 'slime', '#67e8f9', 'small', 0, 45), mob('whitewolf', 'Lobo Branco', 'wolf', '#e2e8f0', 'fast', 0, 100),
      mob('icegolem', 'Golem de Gelo', 'golem', '#38bdf8', 'tank', 40, 100), mob('yeti', 'Yeti', 'orc', '#e5e7eb', 'brute', 60, 100),
    ],
    elites: [elite('e_elderyeti', 'Yeti Ancião', 'orc', '#cbd5e1', 1.45), elite('e_frostgolem', 'Golem do Gelo Eterno', 'golem', '#0ea5e9', 1.4, 35)],
    boss: boss('b_neve', 'Colosso de Gelo', 'golem', '#22d3ee', 2.2),
  },
  {
    id: 'deserto', name: 'Dunas Escaldantes', townName: 'Oásis de Sahra', icon: '🏜️',
    theme: {
      ground: 'sand', path: 'dirt', town: 'village', tints: tints('#ffffff', '#fbf1dd', '#f5e2c0', '#eed3a6', '#e2bf8c'), arenaTint: '#b98a5a', pathTint: '#d9b98a',
      trees: [['cactus', 'palm'], ['cactus', 'cactus', 'palm'], ['cactus', 'bones']], smalls: ['sandRock', 'bones', 'cactusSmall', 'sandRock'],
      sky: ['#3b2a63', '#c2557a', '#f6a35b', '#ffe3a3'], fog: '#f2c48c', mountains: ['#d39b6a', '#b67a4e'], treeline: '#9c6b43',
      light: { ambient: '#fff3e0', sun: '#ffd39a', intensity: 1.15 },
    },
    monsters: [
      mob('sandslime', 'Slime de Areia', 'slime', '#e9c46a', 'small', 0, 45), mob('scorpion', 'Escorpião', 'scorpion', '#c2410c', 'mid', 10, 100),
      mob('jackal', 'Chacal', 'wolf', '#c2a878', 'fast', 30, 100), mob('mummy', 'Múmia', 'skeleton', '#d6c7a1', 'brute', 55, 100),
    ],
    elites: [elite('e_goldscorpion', 'Escorpião Dourado', 'scorpion', '#eab308', 1.6), elite('e_pharaoh', 'Faraó Mumificado', 'skeleton', '#fbbf24', 1.45, 35)],
    boss: boss('b_deserto', 'Escorpião Rei', 'scorpion', '#b45309', 2.7),
  },
  {
    id: 'pantano', name: 'Pântano Maldito', townName: 'Acampamento do Brejo', icon: '🐸',
    theme: {
      ground: 'grass', path: 'dirt', town: 'camp', tints: tints('#a9c08f', '#93ab80', '#7f9772', '#6f8466', '#5f6e5c'), arenaTint: '#4a3f55', pathTint: '#8a8a66',
      trees: [['swampTree', 'deadTree'], ['swampTree', 'deadTree', 'deadTree'], ['deadTree', 'swampTree']], smalls: ['reeds', 'reeds', 'mushroom', 'rock', 'tuft'],
      sky: ['#121a26', '#2f3d4f', '#5f7a6a', '#b4cf9e'], fog: '#7d9a86', mountains: ['#41566a', '#2c3b4a'], treeline: '#24332c',
      light: { ambient: '#d9f0d4', sun: '#cfe8b8', intensity: 0.9 },
    },
    monsters: [
      mob('toxslime', 'Lodo Tóxico', 'slime', '#a3e635', 'small', 0, 50), mob('skeleton', 'Esqueleto', 'skeleton', '#e7e0cf', 'mid', 0, 100),
      mob('bat', 'Morcego', 'bat', '#5b21b6', 'flyer', 20, 100), mob('ogre', 'Ogro do Brejo', 'orc', '#6b8e23', 'brute', 55, 100),
    ],
    elites: [elite('e_necro', 'Necromante do Brejo', 'skeleton', '#84cc16', 1.45), elite('e_pustogre', 'Ogro Pustulento', 'orc', '#4d7c0f', 1.5, 35)],
    boss: boss('b_pantano', 'Lich do Pântano', 'lich', '#22d3ee'),
  },
  {
    id: 'esgoto', name: 'Esgotos Profundos', townName: 'Portão do Esgoto', icon: '🐀',
    theme: {
      ground: 'stone', path: 'cobble', town: 'camp', tints: tints('#9fb3a4', '#8fa595', '#829887', '#768a7a', '#6a7c6e'), arenaTint: '#4b5a4e', pathTint: '#7c9283',
      trees: [['pipe', 'pipe', 'grate'], ['pipe', 'grate', 'pipe'], ['pipe', 'grate']], smalls: ['sludge', 'barrel', 'rock', 'sludge', 'crate'],
      sky: ['#0b1210', '#1b2a24', '#2f4a3e', '#5a7a63'], fog: '#3f5a4a', mountains: ['#2f3d36', '#22302a'], treeline: '#1d2a24',
      light: { ambient: '#c8e0cf', sun: '#a7d3b0', intensity: 0.8 },
    },
    monsters: [
      mob('rat', 'Rato Gigante', 'rat', '#8b7d6b', 'fast', 0, 100), mob('sewerslime', 'Lodo de Esgoto', 'slime', '#4d7c0f', 'small', 0, 50),
      mob('sewerbat', 'Morcego do Esgoto', 'bat', '#3f3f46', 'flyer', 25, 100), mob('thief', 'Goblin Ladrão', 'goblin', '#6b7280', 'mid', 40, 100),
    ],
    elites: [elite('e_plaguerat', 'Ratazana da Praga', 'rat', '#65a30d', 1.8), elite('e_thiefboss', 'Chefe dos Ladrões', 'goblin', '#374151', 1.5, 30)],
    boss: boss('b_esgoto', 'Rei Rato', 'rat', '#7c2d12', 3.0),
  },
  {
    id: 'submundo', name: 'Submundo', townName: 'Última Luz', icon: '💀',
    theme: {
      ground: 'ash', path: 'dirt', town: 'camp', tints: tints('#b9a7d6', '#a593c8', '#9282b8', '#8072a6', '#6f6294'), arenaTint: '#3d2d5c', pathTint: '#7a6a9a',
      trees: [['stalagmite', 'crystalPurple'], ['stalagmite', 'crystalPurple', 'stalagmite'], ['crystalPurple', 'stalagmite']], smalls: ['skull', 'mushroom', 'rock', 'crystalSmall'],
      sky: ['#05030a', '#140a24', '#2a1748', '#4c2f7a'], fog: '#2a1d45', mountains: ['#2a1d45', '#1b1230'], treeline: '#140d22',
      light: { ambient: '#c4b5fd', sun: '#a78bfa', intensity: 0.75 },
    },
    monsters: [
      mob('ghost', 'Fantasma', 'ghost', '#c4b5fd', 'flyer', 0, 100), mob('shadowskel', 'Esqueleto Sombrio', 'skeleton', '#a1a1aa', 'mid', 0, 100),
      mob('shadowbat', 'Morcego Sombrio', 'bat', '#1e1b4b', 'flyer', 20, 100), mob('obsidian', 'Golem de Obsidiana', 'golem', '#a855f7', 'tank', 50, 100),
    ],
    elites: [elite('e_banshee', 'Banshee', 'ghost', '#f0abfc', 1.45), elite('e_deathknight', 'Cavaleiro da Morte', 'skeleton', '#6d28d9', 1.5, 35)],
    boss: boss('b_submundo', 'Rei Espectral', 'ghost', '#a78bfa', 2.6),
  },
  {
    id: 'inferno', name: 'Inferno', townName: 'Portal Profano', icon: '🔥',
    theme: {
      ground: 'lava', path: 'dirt', town: 'camp', tints: tints('#ffffff', '#f3e1dc', '#e8cbc3', '#dcb4a9', '#cf9d8f'), arenaTint: '#6b1d1d', pathTint: '#8a3b2a',
      trees: [['lavaRock', 'firePillar'], ['lavaRock', 'firePillar', 'lavaRock'], ['firePillar', 'lavaRock']], smalls: ['skull', 'lavaRockSmall', 'bones', 'lavaRockSmall'],
      sky: ['#120202', '#3d0707', '#8c1a0e', '#f2661d'], fog: '#7a2210', mountains: ['#4a0f0f', '#2e0808'], treeline: '#2a0606',
      light: { ambient: '#ffc2a8', sun: '#ff7a45', intensity: 1.05 },
    },
    monsters: [
      mob('imp', 'Diabrete', 'imp', '#dc2626', 'mid', 0, 100), mob('hellhound', 'Cão Infernal', 'wolf', '#991b1b', 'fast', 0, 100),
      mob('magmaslime', 'Slime de Magma', 'slime', '#f97316', 'small', 0, 50), mob('demonbrute', 'Demônio Brutamontes', 'orc', '#7f1d1d', 'brute', 50, 100),
    ],
    elites: [elite('e_greaterimp', 'Diabrete Maior', 'imp', '#f97316', 1.5), elite('e_cerberus', 'Cérbero', 'wolf', '#450a0a', 1.65, 35)],
    boss: boss('b_inferno', 'Senhor Demônio', 'imp', '#b91c1c', 2.8),
  },
  {
    id: 'cidade', name: 'Cidade Destruída', townName: 'Abrigo dos Sobreviventes', icon: '🏚️',
    theme: {
      ground: 'stone', path: 'cobble', town: 'village', tints: tints('#c9c3bb', '#bab3aa', '#aca49a', '#9d958b', '#8f877d'), arenaTint: '#5a524a', pathTint: '#a39a90',
      trees: [['ruinWall', 'brokenPillar', 'deadTree'], ['ruinWall', 'brokenPillar', 'fireBarrel'], ['ruinWall', 'brokenPillar', 'deadTree']], smalls: ['rubble', 'rubble', 'crate', 'barrel', 'skull'],
      sky: ['#1c1a1f', '#3d3436', '#7a4f3a', '#c98a55'], fog: '#6e5a4e', mountains: ['#3f3a3c', '#2c2829'], treeline: '#2a2627',
      light: { ambient: '#efe3d6', sun: '#ffb27a', intensity: 0.95 },
    },
    monsters: [
      mob('looter', 'Saqueador', 'goblin', '#78716c', 'mid', 0, 100), mob('soldier', 'Esqueleto Soldado', 'skeleton', '#d4d4d8', 'mid', 0, 100),
      mob('wardog', 'Cão de Guerra', 'wolf', '#44403c', 'fast', 25, 100), mob('wargolem', 'Golem de Guerra', 'golem', '#f59e0b', 'tank', 50, 100),
    ],
    elites: [elite('e_raidcaptain', 'Capitão Saqueador', 'goblin', '#b45309', 1.5), elite('e_armorgolem', 'Golem Blindado', 'golem', '#57534e', 1.4, 35)],
    boss: boss('b_cidade', 'Golem Titã', 'golem', '#f97316', 2.3),
  },
  {
    id: 'templo', name: 'Templo Ancestral', townName: 'Átrio Sagrado', icon: '🏛️',
    theme: {
      ground: 'stone', path: 'cobble', town: 'village', tints: tints('#fff2d1', '#f7e6bf', '#efd9ac', '#e6cb98', '#dcbd86'), arenaTint: '#a3824a', pathTint: '#e8c97c',
      trees: [['column', 'statue', 'brazier'], ['column', 'statue', 'column'], ['brokenPillar', 'statue', 'brazier']], smalls: ['vase', 'rubble', 'vase', 'flowers'],
      sky: ['#0c2a33', '#1f5c66', '#5fa8a0', '#f3e2a8'], fog: '#a7cfc2', mountains: ['#4e8a86', '#336461'], treeline: '#2e5552',
      light: { ambient: '#fff5d6', sun: '#ffe7a0', intensity: 1.1 },
    },
    monsters: [
      mob('stoneguard', 'Guardião de Pedra', 'golem', '#d6c7a1', 'tank', 30, 100), mob('priest', 'Sacerdote Esqueleto', 'skeleton', '#fde68a', 'mid', 0, 100),
      mob('goldslime', 'Slime Dourado', 'slime', '#facc15', 'small', 0, 50), mob('templebat', 'Morcego do Templo', 'bat', '#92400e', 'flyer', 20, 100),
    ],
    elites: [elite('e_goldguard', 'Guardião Dourado', 'golem', '#eab308', 1.4), elite('e_highmummy', 'Múmia Sacerdotal', 'skeleton', '#fef3c7', 1.5, 30)],
    boss: boss('b_templo', 'Sumo Sacerdote', 'lich', '#facc15'),
  },
  {
    id: 'ceu', name: 'Reino Celeste', townName: 'Portões do Céu', icon: '☁️',
    theme: {
      ground: 'cloud', path: 'cobble', town: 'camp', tints: tints('#ffffff', '#f7fbff', '#eef6ff', '#e6f0ff', '#dde9ff'), arenaTint: '#c7d2fe', pathTint: '#fde68a',
      trees: [['goldPillar', 'cloudPuff'], ['cloudPuff', 'goldPillar', 'cloudPuff'], ['goldPillar', 'cloudPuff']], smalls: ['cloudPuffSmall', 'crystalSmall', 'flowers'],
      sky: ['#5b8def', '#8fb7ff', '#ffd1e8', '#fff6e0'], fog: '#e6efff', mountains: ['#ffffff', '#e6efff'], treeline: '#ffffff',
      light: { ambient: '#ffffff', sun: '#fff1c7', intensity: 1.2 },
    },
    monsters: [
      mob('harpy', 'Harpia', 'harpy', '#f9a8d4', 'flyer', 0, 100), mob('cloudslime', 'Slime de Nuvem', 'slime', '#e0f2fe', 'small', 0, 50),
      mob('celestial', 'Golem Celestial', 'golem', '#93c5fd', 'tank', 40, 100), mob('skywolf', 'Lobo Alado', 'wolf', '#f0f9ff', 'fast', 20, 100),
    ],
    elites: [elite('e_stormharpy', 'Harpia da Tempestade', 'harpy', '#a5b4fc', 1.5), elite('e_skyalpha', 'Lobo Celeste Alfa', 'wolf', '#bae6fd', 1.6, 30)],
    boss: boss('b_ceu', 'Rainha Harpia', 'harpy', '#f472b6', 2.6),
  },
];

export const BIOME_BY_ID = Object.fromEntries(BIOMES.map((b) => [b.id, b])) as Record<BiomeId, BiomeDef>;

/**
 * Cenário FIXO de cada ato, na ordem da lista acima (Ato I = Floresta, Ato II = Picos Gélidos, ...).
 * Depois do Ato X a sequência recomeça (Ato XI = Floresta de novo, mais difícil).
 * Assim todo mundo "desbrava" os mesmos cenários na mesma ordem, e o cenário só muda
 * quando você passa de ato — morrer e recomeçar mantém o mesmo cenário.
 */
export const biomeForAct = (actId: number): BiomeId => BIOMES[(Math.max(1, actId) - 1) % BIOMES.length].id;
