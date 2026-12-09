// Simulação headless para balanceamento: `npm run sim [classe] [atoMax] [horas] [modo] [--quiet]`
// Ex.: `npm run sim mage 6 3` · `npm run sim swordsman 99 40 fast --quiet`
// Joga todos os atos em sequência (auto-equipar, quebrar lixo, craftar, upar, comprar atributos,
// talentos, ascender) e usa a rota automática real do jogo (morreu → início do ato; venceu → próximo ato).
// Por ato imprime: tempo, nível, níveis ganhos, maior intervalo sem subir de nível, mortes (e no chefe),
// tempo médio para matar um monstro comum (TTK), duração da luta do chefe e XP do chefe em níveis.
// Opcional: SIM_POWER=<módulo .ts com `report(save)`> imprime uma linha extra por ato (ex.: decompor o dano).
import { actProgress, checkpointCost, maxUnlockedAct } from '../src/data/acts';
import { freeTalentPoints, TALENTS } from '../src/data/talents';
import { GameEngine } from '../src/engine/GameEngine';
import { itemScore } from '../src/engine/stats';
import { createNewSave } from '../src/engine/save';
import type { BaseClassId, GameMode } from '../src/types';

const cls = (process.argv[2] ?? 'swordsman') as BaseClassId;
const MAX_ACT = Number(process.argv[3] ?? 4);
const HOURS = Number(process.argv[4] ?? 2);
const MODE = (process.argv[5] ?? 'normal') as GameMode;
const QUIET = process.argv.includes('--quiet'); // só os resumos de ato
// ordem de compra de talentos: ofensivo e defensivo intercalados, depois utilidade
const ORDER = ['sharp', 'iron', 'sharp', 'iron', 'sharp', 'eye', 'plate', 'fury', 'regen', 'iron', 'plate', ...TALENTS.map((t) => t.id)];
const eng = new GameEngine(createNewSave(cls, MODE));
eng.startRun(0, 1);
const DT = 1 / 30;
let t = 0, runT = 0, runs = 1, actStart = 0, bossDeaths = 0, deaths = 0;
let lvBeforeBoss = 0;
const drops: Record<string, number> = {};
const origLoot = (eng as any).lootItem.bind(eng);
(eng as any).lootItem = (it: any) => { drops[it.rarity] = (drops[it.rarity] ?? 0) + 1; origLoot(it); };
// métricas por ato
let ttkSum = 0, ttkN = 0, bossFight = 0, lvAtActStart = 1, lastLvUpT = 0, maxLvGap = 0, lastLv = 1, gearUps = 0;
// TTK conta do 1º golpe recebido até a morte (sem o tempo do monstro andando até você)
const firstHit = new Map<number, number>();
const origDmg = (eng as any).dealDamage.bind(eng);
(eng as any).dealDamage = (m: any, ...rest: any[]) => { if (!firstHit.has(m.id)) firstHit.set(m.id, eng.run.time); return origDmg(m, ...rest); };
const origKill = (eng as any).onKill.bind(eng);
(eng as any).onKill = (m: any) => {
  const dur = eng.run.time - (firstHit.get(m.id) ?? m.bornAt);
  firstHit.delete(m.id);
  if (m.isBoss) bossFight = dur; else if (!m.isElite) { ttkSum += dur; ttkN++; }
  origKill(m);
};
const gearScore = () => Object.values(eng.save.equipment).reduce((a, it) => a + itemScore(it, eng.save.classId), 0);
const hms = (s: number) => `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
const mm = (s: number) => `${(s / 60).toFixed(1)}min`;
console.log(`modo=${MODE} classe=${cls} atoMax=${MAX_ACT} horas=${HOURS}`);

while (t < 3600 * HOURS) {
  if (eng.run.status === 'running' && eng.run.bossSpawned && !lvBeforeBoss) lvBeforeBoss = eng.save.level + eng.save.xp / (eng.snapshot().xpToNext || 1);
  eng.update(DT);
  t += DT; runT += DT;
  if (eng.save.level !== lastLv) { maxLvGap = Math.max(maxLvGap, t - lastLvUpT); lastLvUpT = t; lastLv = eng.save.level; }
  const st = eng.run.status;
  if (st === 'dead' || st === 'cleared') {
    if (st === 'dead') { deaths++; if (eng.progress >= 99) bossDeaths++; }
    const lvAfter = eng.save.level + eng.save.xp / (eng.snapshot().xpToNext || 1);
    const bossLv = st === 'cleared' && lvBeforeBoss ? lvAfter - lvBeforeBoss : 0;
    lvBeforeBoss = 0;
    eng.learnSupreme();
    for (let guard = 0; freeTalentPoints(eng.save) > 0 && guard < 200; guard++) for (const id of ORDER) { if (freeTalentPoints(eng.save) <= 0) break; eng.learnTalent(id); }
    const g0 = gearScore();
    eng.salvageUpTo(eng.save.currentAct >= 2 ? 'rare' : 'uncommon');
    eng.autoEquip();
    for (const r of ['common', 'uncommon', 'rare', 'epic'] as const) while (eng.save.materials[r] >= 5 && eng.save.inventory.length < 50) if (!eng.craft(r)) break;
    eng.autoEquip();
    for (const it of Object.values(eng.save.equipment)) for (let k = 0; k < 3 && it; k++) eng.upgrade(it.id);
    if (gearScore() > g0) gearUps++;
    // guarda ouro para 2 viagens ao início do maior ato; o resto vai para atributos
    const reserve = 2 * checkpointCost(maxUnlockedAct(eng.save), 0, eng.save);
    eng.autoBuyAttributes(Math.max(0, eng.save.gold - reserve));

    const ap = actProgress(eng.save);
    if (!QUIET) console.log(
      `${eng.act.short.padEnd(7)} run ${String(runs).padStart(2)} ${st.padEnd(7)} t=${Math.round(t)}s run=${Math.round(runT)}s prog=${eng.progress.toFixed(0)}% ` +
      `lv=${eng.save.level} ${eng.save.classId} ${eng.run.biome} cps=${ap.checkpointsUnlocked}`,
    );
    eng.ascend(); // Nv 8 / 50 / 100 (a engine só ascende se tiver o nível)
    if (st === 'cleared') {
      const dt = t - actStart;
      console.log(
        `>>> ${eng.act.short.padEnd(9)} ${mm(dt).padStart(8)} (total ${hms(t)}) lv=${String(eng.save.level).padStart(3)} +${eng.save.level - lvAtActStart}nv ` +
        `maiorGapNv=${mm(maxLvGap)} mortes=${deaths} (chefe ${bossDeaths}) TTK=${(ttkSum / Math.max(1, ttkN)).toFixed(1)}s chefe=${Math.round(bossFight)}s/+${bossLv.toFixed(2)}nv gearUps=${gearUps}`,
      );
      if (process.env.SIM_POWER) console.log('    ' + (await import(process.env.SIM_POWER)).report(eng.save));
      deaths = 0; bossDeaths = 0; ttkSum = 0; ttkN = 0; lvAtActStart = eng.save.level; maxLvGap = 0; gearUps = 0;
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
console.log('drops:', JSON.stringify(drops), 'tempo', hms(t));
console.log(`FIM: ato ${eng.save.currentAct} · lv ${eng.save.level} · ${eng.save.classId} · talentos livres ${freeTalentPoints(eng.save)} · equip: ${gear} | kills ${eng.save.stats.kills} | gold ${eng.save.gold}`);
