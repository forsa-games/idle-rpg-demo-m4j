// Chance de cada tier por raridade num item de nível 90 (todos os tiers liberados).
import { rollTier } from '../src/engine/items';
import { RARITIES } from '../src/types';
const N = 200000;
console.log('raridade     T1     T2     T3     T4     T5');
for (const r of RARITIES) {
  const c = [0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) c[rollTier(r, 90) - 1]++;
  console.log(r.padEnd(10) + c.map((x) => `${(x / N * 100).toFixed(1)}%`.padStart(7)).join(''));
}
