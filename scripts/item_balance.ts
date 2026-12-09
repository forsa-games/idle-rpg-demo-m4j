// Mede a força média dos itens (Poder = itemScore) por raridade e nível do item.
// Uso: npx tsx scripts/item_balance.ts
import { generateItem } from '../src/engine/items';
import { itemScore } from '../src/engine/stats';
import { RARITIES } from '../src/types';
import type { ItemType, Rarity } from '../src/types';

const N = 600;
const TYPES: ItemType[] = ['mainHand', 'armor', 'ring'];
const LEVELS = [5, 10, 20, 30, 40, 50, 60, 75, 90];
const power = (r: Rarity, l: number) => {
  let s = 0;
  for (let i = 0; i < N; i++) s += itemScore(generateItem(r, l, 'swordsman', { type: TYPES[i % TYPES.length] }), 'swordsman');
  return s / N;
};
const table: Record<string, Record<number, number>> = {};
console.log('Poder médio (Espadachim; arma, armadura e anel)');
console.log('raridade   ' + LEVELS.map((l) => `Nv${l}`.padStart(7)).join(''));
for (const r of RARITIES) {
  table[r] = {};
  const row = LEVELS.map((l) => { const p = power(r, l); table[r][l] = p; return Math.round(p).toString().padStart(7); });
  console.log(r.padEnd(11) + row.join(''));
}
// a partir de quantos níveis a mais um Incomum alcança um Épico?
const findLevel = (r: Rarity, target: number) => { for (let l = 1; l <= 100; l++) if (power(r, l) >= target) return l; return 101; };
console.log('\nIncomum precisa de quantos níveis a mais para empatar com um Épico:');
for (const l of [10, 20, 30, 40, 50]) {
  const eq = findLevel('uncommon', table.epic[l]);
  console.log(`  Épico Nv ${l} ≈ Incomum Nv ${eq} (+${eq - l})`);
}
