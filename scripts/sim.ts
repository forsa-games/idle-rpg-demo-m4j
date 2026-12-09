// Simulação headless para balanceamento: `npx tsx scripts/sim.ts [classe] [ato máximo] [horas]`
// Joga os atos em sequência (auto-equipar, quebrar lixo, forjar, comprar atributos, talentos,
// ascender no Nv 8/50/100) e no fim imprime uma tabela por ato. QUIET=1 esconde o log de cada run.
import { actProgress, checkpointCost, maxUnlockedAct } from '../src/data/acts';
import { freeTalentPoints, TALENTS } from '../src/data/talents';
import { GameEngine } from '../src/engine/GameEngine';
import { itemScore } from '../src/engine/stats';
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
const QUIET = !!process.env.QUIET;
const DEBUG_BOSS = !!process.env.DEBUG_BOSS;
let bossT0 = -1, bossMax = 0;
const bossLog: { act: number; win: boolean; secs: number; hpLeft: number; dps: number; maxHp: number }[] = [];
interface ActRow { act: number; biome: string; tAct: number; tTotal: number; lv: number; cls: string; deaths: number; boss: number; gold: number; attrs: number; power: number; gear: string; tier: number; hp: number; dmg: number }
const rows: ActRow[] = [];
const origLoot = (eng as any).lootItem.bind(eng);
(eng as any).lootItem = (it: any) => { drops[it.rarity] = (drops[it.rarity] ?? 0) + 1; origLoot(it); };

while (t < 3600 * Number(process.argv[4] ?? 2)) {
  eng.update(DT);
  t += DT; runT += DT;
  if (DEBUG_BOSS) {
    const b = eng.run.monsters.find((m) => m.isBoss);
    if (b && bossT0 < 0) bossT0 = t;
    if (b) bossMax = b.maxHp;
    if (eng.run.status !== 'running' && bossT0 >= 0) {
      const hp = b ? Math.max(0, b.hp / b.maxHp) : 0;
      bossLog.push({ act: eng.save.currentAct, win: eng.run.status === 'cleared', secs: t - bossT0, hpLeft: hp, dps: (b ? b.maxHp * (1 - hp) : bossMax) / Math.max(1, t - bossT0), maxHp: b ? b.maxHp : bossMax });
      bossT0 = -1;
    }
  }
  const st = eng.run.status;
  if (st === 'dead' || st === 'cleared') {
    if (st === 'dead') { deaths++; if (eng.run.monsters.some((m) => m.isBoss && m.hp > 0)) bossDeaths++; }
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
    if (!QUIET) console.log(
      `${eng.act.short.padEnd(7)} run ${String(runs).padStart(2)} ${st.padEnd(7)} t=${Math.round(t)}s run=${Math.round(runT)}s prog=${eng.progress.toFixed(0)}% ` +
      `lv=${eng.save.level} ${eng.save.classId} ${eng.run.biome} cps=${ap.checkpointsUnlocked}`,
    );
    eng.ascend(); // Nv 8, 50 e 100 (só sobe se tiver nível)
    if (st === 'cleared') {
      if (!QUIET) console.log(`>>> ${eng.act.short} concluído em ${Math.round(t - actStart)}s (total ${Math.round(t)}s) lv=${eng.save.level} mortes=${deaths} noBoss=${bossDeaths}`);
      const eqs = Object.values(eng.save.equipment).filter(Boolean);
      const RANK: Record<string, string> = { common: 'C', uncommon: 'I', rare: 'R', epic: 'E', legendary: 'L' };
      const tl = eqs.flatMap((i) => Object.values(i!.rolls ?? {}).map((r) => r!.tier));
      rows.push({
        act: eng.save.currentAct, biome: eng.run.biome, tAct: t - actStart, tTotal: t, lv: eng.save.level, cls: eng.save.classId,
        deaths, boss: bossDeaths, gold: eng.save.gold, attrs: Object.values(eng.save.attributes).reduce((a, b) => a + b, 0),
        power: eqs.reduce((a, i) => a + itemScore(i!, eng.save.classId), 0),
        gear: eqs.map((i) => RANK[i!.rarity]).sort().join(''), tier: tl.reduce((a, b) => a + b, 0) / Math.max(1, tl.length),
        hp: Math.round(eng.stats.maxHp), dmg: Math.round(Math.max(eng.stats.atk, eng.stats.matk)),
      });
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

// ---------- tabela por ato ----------
const h = (sec: number) => `${Math.floor(sec / 3600)}h${String(Math.round((sec % 3600) / 60)).padStart(2, '0')}`;
console.log(`\n== ${cls} — resumo por ato ==`);
console.log('Ato  Cenário    Tempo no ato  Total   Nv  Classe        Mortes Chefe  Vida   Dano  Atrib  Poder itens  Equip (C/I/R/E/L)  Tier');
for (const r of rows) {
  console.log(`${String(r.act).padStart(3)}  ${r.biome.padEnd(10)} ${h(r.tAct).padStart(12)}  ${h(r.tTotal).padStart(6)} ${String(r.lv).padStart(3)}  ${r.cls.padEnd(13)} ${String(r.deaths).padStart(6)} ${String(r.boss).padStart(5)} ${String(r.hp).padStart(5)} ${String(r.dmg).padStart(5)} ${String(r.attrs).padStart(6)} ${String(r.power).padStart(12)}  ${r.gear.padEnd(17)} ${r.tier.toFixed(1)}`);
}
if (rows.length && rows[rows.length - 1].act < MAX_ACT) console.log(`(parou no Ato ${eng.save.currentAct} — limite de tempo atingido em ${h(t)}, progresso máximo ${actProgress(eng.save).bestProgress}%)`);

if (DEBUG_BOSS) {
  console.log('\nLutas contra chefe (por ato): tentativas, vitórias, duração média, vida restante do chefe ao morrer');
  const acts = [...new Set(bossLog.map((b) => b.act))];
  for (const a of acts) {
    const L = bossLog.filter((b) => b.act === a), W = L.filter((b) => b.win), D = L.filter((b) => !b.win);
    const avg = (xs: number[]) => xs.reduce((x, y) => x + y, 0) / Math.max(1, xs.length);
    console.log(`  Ato ${a}: ${L.length} tentativas, luta média ${avg(L.map((b) => b.secs)).toFixed(0)}s, chefe com ${(avg(D.map((b) => b.hpLeft)) * 100).toFixed(0)}% nas derrotas, DPS no chefe ${Math.round(avg(L.map((b) => b.dps)))} (${(avg(L.map((b) => b.dps / b.maxHp)) * 100).toFixed(2)}%/s)`);
  }
}
