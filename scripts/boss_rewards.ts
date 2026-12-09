// Tabela de XP/ouro do chefe por ato: fórmula antiga vs nova.
import { actDef, actLevelAt } from '../src/data/acts';
import { BOSS_XP_CAP_LEVELS, XP_GAIN_MULT } from '../src/data/constants';
import { xpToNext } from '../src/engine/GameEngine';
// nível típico do jogador ao terminar cada ato (das simulações; extrapolado depois do Ato 3)
const PLAYER_LV = [0, 7, 11, 15, 19, 24, 30, 37, 45, 54, 64];
const levelsFrom = (lv: number, xp: number) => { let n = 0, l = lv, x = xp; while (x >= xpToNext(l)) { x -= xpToNext(l); l++; n++; } return n + x / xpToNext(l); };
console.log('Ato | Nv chefe | XP antigo (níveis) | XP novo (níveis) | Ouro antigo | Ouro novo');
for (let n = 1; n <= 10; n++) {
  const a = actDef(n);
  const lvl = Math.round(actLevelAt(a, 100));
  const base = a.boss.xp * (1 + (lvl - 1) * 0.3) * XP_GAIN_MULT;
  const xpOld = Math.round(base * Math.pow(n, 2.6));
  const pl = PLAYER_LV[n];
  const xpNew = Math.min(Math.round(base * a.bossPower.reward), Math.round(xpToNext(pl) * BOSS_XP_CAP_LEVELS));
  const g = a.boss.gold * (1 + (lvl - 1) * 0.3);
  console.log(`${String(n).padStart(3)} | ${String(lvl).padStart(8)} | ${String(xpOld).padStart(9)} (${levelsFrom(pl, xpOld).toFixed(1)}) | ${String(xpNew).padStart(8)} (${levelsFrom(pl, xpNew).toFixed(2)}) | ${String(Math.round(g * Math.pow(n, 2.6))).padStart(11)} | ${String(Math.round(g * a.bossPower.reward)).padStart(9)}`);
}
