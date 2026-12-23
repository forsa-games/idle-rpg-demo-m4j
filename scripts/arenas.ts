// Bosses diários e World Boss: `npx tsx scripts/arenas.ts <classe>` — barras e minutos de farm por tentativa, com os saves de scripts/econ.ts.
import { readFileSync } from 'node:fs';
import { barUnits, dailyMins } from '../src/data/dailyBosses';
import { WB_MILESTONES, wbAttemptMins } from '../src/data/worldBoss';
import { GameEngine } from '../src/engine/GameEngine';
const cls = process.argv[2] ?? 'swordsman', DIR = process.env.ECON_OUT ?? '/tmp/econ';
for (const a of [2, 4, 7, 11, 16, 21, 26, 31, 36, 41]) {
  const s = JSON.parse(readFileSync(`${DIR}/${cls}-${String(a).padStart(2, '0')}.json`, 'utf8')).save;
  const g = (a - 1) * 10; for (let k = 1; k <= g; k++) s.acts[k] = { actId: k, bestProgress: 100, cleared: true, clears: 1 };
  s.run = null; s.daily.used = { gold: 0, xp: 0 }; s.worldBoss.usedToday = 0; s.worldBoss.bestBars = 0;
  const e = new GameEngine(s); e.startRun(1);
  const play = () => { let left = 60; while (e.run.arena) { left = e.run.arena.left; e.update(1 / 30); } return left; };
  e.startDailyBoss('gold'); const l = play(), b = s.daily.best.gold;
  e.startWorldBoss(); play(); const w = s.worldBoss.bestBars;
  console.log(`ato ${a}: diário ${b.toFixed(1)} barras (sobrou ${l.toFixed(0)}s) = ${dailyMins(barUnits(Math.floor(b), b % 1)).toFixed(0)} min · World Boss ${w.toFixed(1)} barras = ${wbAttemptMins(w).toFixed(0)} min, ${Math.round(w * 14)}/semana → marco ${WB_MILESTONES.filter((m) => m.bars <= w * 14).length}/10`);
}
