// Simulação headless para balanceamento: `npm run sim [classe]`
// Joga todos os atos em sequência (auto-equipar, quebrar lixo, ascender, recomeçar do melhor checkpoint).
import { ACTS, actProgress } from '../src/data/acts';
import { bestAffordablePoint, GameEngine } from '../src/engine/GameEngine';
import { createNewSave } from '../src/engine/save';
import type { BaseClassId } from '../src/types';

const cls = (process.argv[2] ?? 'swordsman') as BaseClassId;
const eng = new GameEngine(createNewSave(cls));
eng.startRun(0, 1);
const DT = 1 / 30;
let t = 0, runT = 0, runs = 1, actStart = 0;

while (t < 3600 * 3) {
  eng.update(DT);
  t += DT; runT += DT;
  const st = eng.run.status;
  if (st === 'dead' || st === 'cleared') {
    eng.autoAllocate();
    eng.salvageUpTo(eng.save.currentAct >= 2 ? 'rare' : 'common');
    eng.autoEquip();
    for (const r of ['normal', 'common', 'rare', 'epic'] as const) while (eng.save.materials[r] >= 5 && eng.save.inventory.length < 50) eng.craft(r);
    eng.autoEquip();
    for (const it of Object.values(eng.save.equipment)) for (let k = 0; k < 3 && it; k++) eng.upgrade(it.id);
    const ap = actProgress(eng.save);
    console.log(
      `${eng.act.short.padEnd(7)} run ${String(runs).padStart(2)} ${st.padEnd(7)} t=${Math.round(t)}s run=${Math.round(runT)}s prog=${eng.progress.toFixed(0)}% ` +
      `lv=${eng.save.level} ${eng.save.classId} cps=${ap.checkpointsUnlocked}`,
    );
    if (eng.save.level >= 8 && eng.save.classId === cls) eng.ascend();
    if (st === 'cleared') {
      console.log(`>>> ${eng.act.short} concluído em ${Math.round(t - actStart)}s (total ${Math.round(t)}s)`);
      actStart = t;
      const next = ACTS.find((a) => a.id === eng.save.currentAct + 1);
      if (!next) break;
      // terminou o mapa: volta ao Ato I, a menos que pague o ponto mais longe da jornada
      const p = bestAffordablePoint(eng.save);
      eng.startRun(p.start, p.actId);
    } else {
      // morte: paga o ponto mais longe da jornada que o ouro permitir (senão, Ato I grátis)
      const p = bestAffordablePoint(eng.save);
      eng.startRun(p.start, p.actId);
    }
    runs++; runT = 0;
  }
}
const gear = Object.values(eng.save.equipment).filter(Boolean).map((i) => `${i!.rarity[0]}${i!.upgrade}`).join(' ');
console.log('equip:', gear, '| kills', eng.save.stats.kills, '| gold', eng.save.gold);
