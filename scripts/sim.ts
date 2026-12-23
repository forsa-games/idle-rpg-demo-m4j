// Simulação completa, com combate: `npx tsx scripts/sim.ts <classe> [atoGlobalMax 1..40] [horas]`
// Joga como um jogador ativo: rota automática real (caiu → volta 1 fase e farma; venceu → próxima fase) e, entre as
// fases, tudo o que está em scripts/player.ts. Tenta a promoção quando o Poder chega perto do recomendado.
// Uma linha por ato: horas, nível, quedas, tempo de luta, Poder ÷ recomendado, equipamento.
// SIM_K=8: cada abate vale 8 (simula 1.500 h em ~190 h de luta) · SIM_SEED=n · SIM_SNAP=<pasta>: saves na chegada a cada ato
// SIM_DAY=h: joga h horas por dia e soma bosses diários, World Boss, login e o resto do dia offline (dias, não horas)
import { mkdirSync, writeFileSync } from 'node:fs';
import { recommendedStage } from '../src/data/acts';
import { CLASSES } from '../src/data/classes';
import { SIM, targetHours } from '../src/data/pace';
import { canChallenge, nextPromotion, trialPower } from '../src/data/promotions';
import { globalActReached, stageCompact, stageInfo } from '../src/data/stages';
import { combatProfile } from '../src/engine/stats';
import { GameEngine } from '../src/engine/GameEngine';
import { createNewSave } from '../src/engine/save';
import { RARITIES } from '../src/types';
import type { BaseClassId } from '../src/types';
import { manage } from './player';

const cls = (process.argv[2] ?? 'swordsman') as BaseClassId;
const MAX_ACT = Number(process.argv[3] ?? 40), HOURS = Number(process.argv[4] ?? 3000);
if (process.env.SIM_SEED) { let a = Number(process.env.SIM_SEED) >>> 0 || 1; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const K0 = Number(process.env.SIM_K ?? 1), SNAP = process.env.SIM_SNAP;
if (SNAP) mkdirSync(SNAP, { recursive: true });
const eng = new GameEngine(createNewSave(cls)), s = eng.save;
const base = CLASSES[s.classId].base;
eng.startRun(1);
const DT = 1 / 30;
let t = 0, actStart = 0, deaths = 0, bossDeaths = 0, ttk = 0, ttkN = 0, bossT = 0, bossN = 0, lastGa = 0, kills = 0;
const firstHit = new Map<number, number>();
const any = eng as any;
const dmg = any.dealDamage.bind(eng);
any.dealDamage = (m: any, ...r: any[]) => { if (!firstHit.has(m.id)) firstHit.set(m.id, eng.run.time); return dmg(m, ...r); };
const kill = any.onKill.bind(eng);
any.onKill = (m: any) => {
  const d = eng.run.time - (firstHit.get(m.id) ?? m.bornAt); firstHit.delete(m.id);
  if (!eng.run.arena) { if (m.isBoss) { bossT += d; bossN++; } else if (!m.isElite) { ttk += d; ttkN++; } kills += SIM.k; }
  kill(m);
};
const seen: Record<string, number> = {};
const loot = any.lootItem.bind(eng);
any.lootItem = (it: any) => { seen[it.rarity] ??= t / 3600; loot(it); };
const hms = (x: number) => `${Math.floor(x / 3600)}h${String(Math.floor((x % 3600) / 60)).padStart(2, '0')}`;

const DAY = Number(process.env.SIM_DAY ?? 0);
let nextDay = DAY * 3600, days = 0;
while (t < HOURS * 3600) {
  if (DAY && t >= nextDay && eng.run.status === 'running') {
    // fim do dia: até 12 h offline (50%) + ~100 min de farm em bosses diários (3+3), World Boss (2 + marcos) e login
    nextDay += DAY * 3600; days++;
    eng.applyOffline((Math.min(Number(process.env.SIM_OFFCAP ?? 12), 24 - DAY) * 3600) / SIM.k);
    s.gold += eng.goldFor(100); any.gainXp(eng.xpFor(100));
  }
  const ga = globalActReached(s);
  SIM.k = ga <= 1 ? 1 : ga <= 3 ? Math.min(2, K0) : ga <= 6 ? Math.min(4, K0) : ga <= 10 ? Math.min(10, K0) : K0;
  if (ga > lastGa) { lastGa = ga; if (SNAP) writeFileSync(`${SNAP}/${cls}-${String(ga).padStart(2, '0')}.json`, JSON.stringify({ t, save: s })); }
  eng.update(DT); t += DT * SIM.k;
  const st = eng.run.status;
  if (st !== 'dead' && st !== 'cleared') continue;
  if (st === 'dead') { deaths++; if (eng.run.monsters.some((m) => m.isBoss)) bossDeaths++; }
  const g = eng.act.id, won = st === 'cleared' && eng.act.isActBoss && s.acts[g]?.clears === 1;
  manage(eng);
  if (won) {
    const a = stageInfo(g).globalAct, eq = Object.values(s.equipment).filter((i) => !!i);
    const h = t / 3600;
    console.log(`${DAY ? `dia ${days + 1} · ` : ''}${stageCompact(g).padEnd(15)} ${hms(t).padStart(8)} (alvo ${targetHours(a).toFixed(1)}, ${(h / targetHours(a)).toFixed(2)}×) ato ${((t - actStart) / 3600).toFixed(1)}h÷${(targetHours(a) - targetHours(a - 1)).toFixed(1)} lv${s.level} quedas ${deaths} (chefe ${bossDeaths}) ttk ${(ttk / Math.max(1, ttkN)).toFixed(1)}s chefe ${(bossT / Math.max(1, bossN)).toFixed(0)}s`,
      `Poder÷rec ${(combatProfile(s).cp / recommendedStage(eng.act, base)).toFixed(2)} promo ${s.promotionRank}`, RARITIES.map((r) => { const n = eq.filter((i) => i!.rarity === r).length; return n ? `${n}${r[0]}` : ''; }).join(''), `+${(eq.reduce((x, i) => x + i!.upgrade, 0) / Math.max(1, eq.length)).toFixed(0)} abates/h ${Math.round(kills / (t - actStart) * 3600)}`);
    deaths = bossDeaths = ttk = ttkN = bossT = bossN = kills = 0; actStart = t;
    if (a >= MAX_ACT) break;
  }
  for (let k = 0; k < 3 && canChallenge(s); k++) {
    const nx = nextPromotion(s)!, r0 = s.promotionRank;
    if (combatProfile(s).cp / trialPower(nx, base) < 0.95) break;
    eng.startPromotionTrial();
    while (eng.run.arena) { eng.update(DT); t += DT; }
    if (process.env.SIM_PROMO) console.log(`   promoção ${nx.name}: ${s.promotionRank > r0 ? 'venceu' : 'falhou'} ${hms(t)} (${(combatProfile(s).cp / trialPower(nx, base)).toFixed(2)})`);
    if (s.promotionRank === r0) break;
  }
  eng.autoRestart();
}
if (SNAP) writeFileSync(`${SNAP}/${cls}-41.json`, JSON.stringify({ t, save: s }));
console.log(`FIM ${cls} ${hms(t)} fase ${stageCompact(s.currentAct)} lv${s.level} · 1ª vez: ${Object.entries(seen).map(([r, h]) => `${r} ${h.toFixed(1)}h`).join(' · ')}`);
