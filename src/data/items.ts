import type { BaseClassId, ItemType, StatBlock, StatKey } from '../types';

/** `classes`: só essas classes (e suas ascensões) podem equipar. Sem `classes` = qualquer classe. */
export interface ItemBase { id: string; name: string; type: ItemType; stats: StatBlock; classes?: BaseClassId[] }

/** Itens base (sem classe obrigatória — o auto-equipar usa os pesos da classe). */
export const ITEM_BASES: ItemBase[] = [
  { id: 'sword', name: 'Espada', type: 'mainHand', stats: { atk: 7 }, classes: ['swordsman'] },
  { id: 'staff', name: 'Cajado', type: 'mainHand', stats: { matk: 7 }, classes: ['mage'] },
  { id: 'bow', name: 'Arco', type: 'mainHand', stats: { atk: 5, critChance: 0.02 }, classes: ['archer'] },
  { id: 'shield', name: 'Escudo', type: 'offHand', stats: { def: 5, maxHp: 20 }, classes: ['swordsman'] },
  { id: 'tome', name: 'Grimório', type: 'offHand', stats: { matk: 4 }, classes: ['mage'] },
  { id: 'quiver', name: 'Aljava', type: 'offHand', stats: { atk: 3, atkSpeed: 0.03 }, classes: ['archer'] },
  { id: 'helm', name: 'Elmo', type: 'helmet', stats: { def: 3, maxHp: 15 } },
  { id: 'pauldrons', name: 'Ombreiras', type: 'shoulders', stats: { def: 3, maxHp: 10 } },
  { id: 'chest', name: 'Armadura', type: 'armor', stats: { def: 6, maxHp: 30 } },
  { id: 'gauntlets', name: 'Luvas', type: 'gloves', stats: { atk: 2, atkSpeed: 0.03 } },
  { id: 'greaves', name: 'Calças', type: 'pants', stats: { def: 4, maxHp: 20 } },
  { id: 'boots', name: 'Botas', type: 'boots', stats: { def: 2, moveSpeed: 0.15 } },
  { id: 'amulet', name: 'Amuleto', type: 'amulet', stats: { matk: 3, maxHp: 15 } },
  { id: 'ring', name: 'Anel', type: 'ring', stats: { atk: 1, matk: 1, critChance: 0.02 } },
];

/** Afixos aleatórios (quantidade depende da raridade). */
export const AFFIX_POOL: { stat: StatKey; base: number }[] = [
  { stat: 'atk', base: 3 },
  { stat: 'matk', base: 3 },
  { stat: 'def', base: 3 },
  { stat: 'maxHp', base: 15 },
  { stat: 'hpRegen', base: 0.0006 },
  { stat: 'critChance', base: 0.02 },
  { stat: 'critMult', base: 0.035 },
  { stat: 'atkSpeed', base: 0.03 },
];

export const SLOT_LABEL: Record<string, string> = {
  mainHand: 'Mão Principal', offHand: 'Mão Secundária', helmet: 'Elmo', shoulders: 'Ombros',
  armor: 'Armadura', gloves: 'Luvas', pants: 'Calças', boots: 'Botas', amulet: 'Amuleto',
  ring1: 'Anel 1', ring2: 'Anel 2', ring: 'Anel',
};

export const ITEM_BASE_BY_ID = Object.fromEntries(ITEM_BASES.map((b) => [b.id, b])) as Record<string, ItemBase>;
export const CLASS_LABEL_SHORT: Record<BaseClassId, string> = { swordsman: 'Espadachim', mage: 'Mago', archer: 'Arqueiro' };
