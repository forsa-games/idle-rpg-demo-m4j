import type { MonsterDef } from '../types';

type M = Omit<MonsterDef, 'id'>;
const m = (id: string, d: M): MonsterDef => ({ id, ...d });

// ---------------- Ato I — Bosque Sombrio ----------------
export const ACT1_MONSTERS: MonsterDef[] = [
  m('slime', { name: 'Slime', shape: 'slime', color: '#4ade80', height: 1.25, hp: 30, atk: 5, def: 2, atkSpeed: 0.8, speed: 2.2, xp: 6, gold: 3, minPct: 0, maxPct: 45 }),
  m('goblin', { name: 'Goblin', shape: 'goblin', color: '#8fb339', height: 1.7, hp: 45, atk: 8, def: 4, atkSpeed: 1.0, speed: 2.8, xp: 9, gold: 5, minPct: 15, maxPct: 85 }),
  m('wolf', { name: 'Lobo', shape: 'wolf', color: '#94a3b8', height: 1.25, hp: 40, atk: 10, def: 3, atkSpeed: 1.2, speed: 4, xp: 10, gold: 4, minPct: 35, maxPct: 100 }),
  m('orc', { name: 'Orc', shape: 'orc', color: '#65a30d', height: 2.0, hp: 90, atk: 14, def: 8, atkSpeed: 0.8, speed: 2.2, xp: 16, gold: 8, minPct: 60, maxPct: 100 }),
];
export const ACT1_BOSS = m('boss1', {
  name: 'Guardião do Bosque', shape: 'boss', color: '#be123c', height: 4.9,
  hp: 2600, atk: 34, def: 18, atkSpeed: 0.7, speed: 1.5, xp: 400, gold: 300, minPct: 100, maxPct: 100,
});

// ---------------- Ato II — Pântano Maldito ----------------
export const ACT2_MONSTERS: MonsterDef[] = [
  m('toxslime', { name: 'Lodo Tóxico', shape: 'slime', color: '#a3e635', height: 1.25, hp: 36, atk: 6, def: 3, atkSpeed: 0.9, speed: 2.4, xp: 7, gold: 4, minPct: 0, maxPct: 50 }),
  m('skeleton', { name: 'Esqueleto', shape: 'skeleton', color: '#e7e0cf', height: 1.9, hp: 48, atk: 9, def: 6, atkSpeed: 1.0, speed: 2.6, xp: 10, gold: 6, minPct: 0, maxPct: 100 }),
  m('bat', { name: 'Morcego', shape: 'bat', color: '#5b21b6', height: 1.0, hp: 26, atk: 8, def: 2, atkSpeed: 1.4, speed: 4.5, xp: 8, gold: 4, minPct: 20, maxPct: 100, fly: 1.1 }),
  m('ogre', { name: 'Ogro do Brejo', shape: 'orc', color: '#6b8e23', height: 2.0, hp: 100, atk: 14, def: 9, atkSpeed: 0.8, speed: 2.2, xp: 18, gold: 9, minPct: 55, maxPct: 100 }),
];
export const ACT2_BOSS = m('boss2', {
  name: 'Lich do Pântano', shape: 'lich', color: '#22d3ee', height: 5.0,
  hp: 8000, atk: 80, def: 34, atkSpeed: 0.75, speed: 1.4, xp: 2200, gold: 1500, minPct: 100, maxPct: 100,
});

// ---------------- Ato III — Picos Gélidos ----------------
export const ACT3_MONSTERS: MonsterDef[] = [
  m('iceslime', { name: 'Slime de Gelo', shape: 'slime', color: '#67e8f9', height: 1.25, hp: 38, atk: 7, def: 4, atkSpeed: 0.9, speed: 2.3, xp: 8, gold: 5, minPct: 0, maxPct: 45 }),
  m('whitewolf', { name: 'Lobo Branco', shape: 'wolf', color: '#e2e8f0', height: 1.25, hp: 44, atk: 10, def: 4, atkSpeed: 1.25, speed: 4.2, xp: 11, gold: 5, minPct: 0, maxPct: 100 }),
  m('frostskel', { name: 'Esqueleto Congelado', shape: 'skeleton', color: '#bae6fd', height: 1.9, hp: 52, atk: 10, def: 7, atkSpeed: 1.0, speed: 2.6, xp: 11, gold: 6, minPct: 20, maxPct: 90 }),
  m('icegolem', { name: 'Golem de Gelo', shape: 'golem', color: '#38bdf8', height: 2.0, hp: 110, atk: 13, def: 13, atkSpeed: 0.7, speed: 1.9, xp: 18, gold: 10, minPct: 40, maxPct: 100 }),
  m('yeti', { name: 'Yeti', shape: 'orc', color: '#e5e7eb', height: 2.0, hp: 120, atk: 16, def: 10, atkSpeed: 0.85, speed: 2.4, xp: 20, gold: 11, minPct: 65, maxPct: 100 }),
];
export const ACT3_BOSS = m('boss3', {
  name: 'Colosso de Gelo', shape: 'golem', color: '#22d3ee', height: 4.6, spriteScale: 2.2,
  hp: 22000, atk: 175, def: 58, atkSpeed: 0.6, speed: 1.2, xp: 7000, gold: 5000, minPct: 100, maxPct: 100,
});

export const HP_SCALE_PER_LEVEL = 0.35;
export const ATK_SCALE_PER_LEVEL = 0.25;
