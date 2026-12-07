// Simulação headless para balanceamento: `npm run sim [classe]`
// Joga todos os atos em sequência (auto-equipar, quebrar lixo, ascender, recomeçar do melhor checkpoint).
import { actProgress, checkpointCost, maxUnlockedAct } from '../src/data/acts';
import { freeTalentPoints, TALENTS } from '../src/data/talents';
import { GameEngine } from '../src/engine/GameEngine';
import { createNewSave } from '../src/engine/save';
import type { BaseClassId } from '../src/types';

const cls = (process.argv[2] ?? 'swordsman') as BaseClassId;
const MAX_ACT = Number(process.argv[3] ?? 4);
// ordem de compra de talentos: ofensivo e defensivo intercalados, depois utilidade
const ORDER = ['sharp', 'iron', 'sharp', 'iron', 'sharp', 'eye', 'plate', 'fury', 'regen', 'iron', 'plate', ...TALENTS.map((t) => t.id)];
const eng = new GameEngine(createNewSave(cls));
eng.startRun(0, 1);
const DT = 1 / 30;
let t = 0, runT = 0, runs = 1, actStart = 0, bossDeaths = 0, deaths = 0;
const drops: Record<string, number> = {};
const origLoot = (eng as any).lootItem.bind(eng);
(eng as any).lootItem = (it: any) => { drops[it.rarity] = (drops[it.rarity] ?? 0) + 1; origLoot(it); };

while (t < 3600 * Number(process.argv[4] ?? 2)) {
  eng.update(DT);
  t += DT; runT += DT;
  const st = eng.run.status;
  if (st === 'dead' || st === 'cleared') {
    if (st === 'dead') { deaths++; if (eng.progress >= 99) bossDeaths++; }
    eng.learnSupreme();
    for (let guard = 0; freeTalentPoints(eng.save) > 0 && guard < 200; guard++) for (const id of ORDER) { if (freeTalentPoints(eng.save) <= 0) break; eng.learnTalent(id); }
    eng.salvageUpTo(eng.save.currentAct >= 2 ? 'rare' : 'uncommon');
    eng.autoEquip();
    for (const r of ['common', 'uncommon', 'rare', 'epic'] as const) while (eng.save.materials[r] >= 5 && eng.save.inventory.length < 50) if (!eng.craft(r)) break;
    eng.autoEquip();
    for (const it of Object.values(eng.save.equipment)) for (let k = 0; k < 3 && it; k++) eng.upgrade(it.id);
    // guarda ouro para 2 viagens ao início do maior ato; o resto vai para atributos
    const reserve = 2 * checkpointCost(maxUnlockedAct(eng.save), 0, eng.save);
    eng.autoBuyAttributes(Math.max(0, eng.save.gold - reserve));

    const ap = actProgress(eng.save);
    console.log(
      `${eng.act.short.padEnd(7)} run ${String(runs).padStart(2)} ${st.padEnd(7)} t=${Math.round(t)}s run=${Math.round(runT)}s prog=${eng.progress.toFixed(0)}% ` +
      `lv=${eng.save.level} ${eng.save.classId} ${eng.run.biome} cps=${ap.checkpointsUnlocked}`,
    );
    if (eng.save.level >= 8 && eng.save.classId === cls) eng.ascend();
    if (st === 'cleared') {
      console.log(`>>> ${eng.act.short} concluído em ${Math.round(t - actStart)}s (total ${Math.round(t)}s) lv=${eng.save.level} mortes=${deaths} noBoss=${bossDeaths}`);
      deaths = 0; bossDeaths = 0;
      actStart = t;
      if (eng.save.currentAct >= MAX_ACT) break;
    }
    // rota automática real do jogo: morreu → último checkpoint; venceu → próximo ato
    eng.autoRestart();
    runs++; runT = 0;
  }
}
const eq = Object.values(eng.save.equipment).filter(Boolean);
const gear = eq.map((i) => `${i!.rarity.slice(0, 2)}${i!.upgrade}`).join(' ');
const tiers = eq.flatMap((i) => Object.values(i!.rolls ?? {}).map((r) => r!.tier));
console.log('tier médio:', (tiers.reduce((a, b) => a + b, 0) / Math.max(1, tiers.length)).toFixed(2), '| atributos:', JSON.stringify(eng.save.attributes), '| crit', eng.stats.critChance.toFixed(2), 'critMult', eng.stats.critMult.toFixed(2));
console.log('drops:', JSON.stringify(drops), 'tempo', Math.round(t), 's');
console.log('equip:', gear, '| kills', eng.save.stats.kills, '| gold', eng.save.gold);
