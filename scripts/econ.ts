// Cronograma-alvo sem combate: `npx tsx scripts/econ.ts <classe> [semente]`
// O jogador passa o tempo de pace.ts (targetHours) farmando cada fase; os abates são de verdade (onKill), só a luta não.
// Mostra a força, o peso de cada sistema no Poder e o equipamento em cada ato, e guarda os saves de chegada
// em ECON_OUT (padrão /tmp/econ) para scripts/curve.ts. ECON_XP=1 usa a curva de XP do jogo em vez do nível-alvo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { actDef, packMax } from '../src/data/acts';
import { lerpTable, SIM, targetHours, targetLevel } from '../src/data/pace';
import { canChallenge } from '../src/data/promotions';
import { stageInfo } from '../src/data/stages';
import { emptyPerks } from '../src/data/talents';
import { emptyPets, petStar } from '../src/data/pets';
import { GameEngine } from '../src/engine/GameEngine';
import { createNewSave } from '../src/engine/save';
import { combatProfile, computePlayerStats, playerMitigation } from '../src/engine/stats';
import { RARITIES } from '../src/types';
import type { BaseClassId, MonsterDef, PlayerSaveState } from '../src/types';
import { manage } from './player';

const cls = (process.argv[2] ?? 'swordsman') as BaseClassId;
const seed = Number(process.argv[3] ?? 1);
{ let a = seed >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const OUT = process.env.ECON_OUT ?? '/tmp/econ';
const REAL_XP = !!process.env.ECON_XP;
const K0 = Number(process.env.ECON_K ?? 6); // acelera: cada volta vale K voltas (1 no começo, onde os atos são curtos)
let K = 1;
mkdirSync(OUT, { recursive: true });

const eng = new GameEngine(createNewSave(cls));
const e = eng as unknown as { onKill: (m: object) => void; gainXp: (n: number) => void; log: unknown[] };
const s = eng.save;
let xpSum = 0;
if (!REAL_XP) e.gainXp = (n) => { xpSum += n; };
let dropsN: Record<string, number> = {};
let t = 0;
let kills = 0, goldIn = 0, xpBase = 0, secs = 0;
const rarSeen: Record<string, number> = {};
const lootItem = (eng as any).lootItem.bind(eng);
(eng as any).lootItem = (it: any) => { rarSeen[it.rarity] ??= t; dropsN[it.rarity] = (dropsN[it.rarity] ?? 0) + 1; lootItem(it); };


/** segundos de uma volta e a lista de mortos (médias medidas no motor: ver sim.ts) */
const PACK = 13.5, EFF = Number(process.env.ECON_EFF ?? 1.1);
const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
function lap(g: number) {
  const a = actDef(g);
  eng.startRun(g);
  const kill = (def: MonsterDef, pct: number, isBoss = false, isElite = false) => {
    eng.run.player.x = (pct / 100) * a.length; const g0 = s.gold;
    e.onKill({ id: 1, def, level: g, x: 0, z: 0, isBoss, isElite, hp: 0, maxHp: 1, bornAt: 0 }); kills += K; goldIn += s.gold - g0;
  };
  let sec = 2.5 + a.length / computePlayerStats(s).moveSpeed + (a.isActBoss ? 40 : 25);
  if (!a.isActBoss) for (let x = 8; x < a.length - 10; x += PACK) {
    const pct = (x / a.length) * 100, pp = a.poolFrom + (pct / 100) * (a.poolTo - a.poolFrom);
    const pool = a.monsters.filter((m) => pp >= m.minPct && pp <= m.maxPct);
    const list = pool.length ? pool : a.monsters, n = ri(1, packMax(a));
    for (let i = 0; i < n; i++) kill(list[ri(0, list.length - 1)], pct);
    sec += 1 + 0.9 * n;
    const el = a.elites.filter((m) => pp >= m.minPct);
    if (el.length && Math.random() < 0.04 + (pp / 100) * 0.07) { kill(el[ri(0, el.length - 1)], pct, false, true); sec += 5; }
  }
  kill(a.boss, 100, true);
  return sec / EFF;
}

/**
 * Folga do cronograma: quem joga tenta várias vezes e passa um pouco antes da força "justa". O personagem de
 * referência tem então STRETCH × as horas do alvo, medido para scripts/sim.ts terminar cada ato na hora certa.
 */
const STRETCH: [number, number][] = [[0, 1.4], [1, 1.5], [3, 1.8], [4, 1.5], [5, 1.3], [7, 1.08], [10, 0.97], [15, 0.94], [20, 0.94], [30, 1], [40, 1.14]];
const plan = (a: number) => targetHours(a) * lerpTable(STRETCH, a);
const cp = (x: PlayerSaveState) => combatProfile(x).cp;
const rows: string[] = [];
for (let ga = 1; ga <= 40; ga++) {
  const T0 = plan(ga - 1) * 3600, T1 = plan(ga) * 3600;
  writeFileSync(`${OUT}/${cls}-${String(ga).padStart(2, '0')}.json`, JSON.stringify({ t: T0, save: s }));
  K = SIM.k = ga <= 2 ? 1 : ga <= 4 ? Math.min(2, K0) : K0;
  const a0 = { kills, goldIn, xpSum, t };
  dropsN = {};
  let mid = false;
  for (let i = 0; i < 10; i++) {
    const g = (ga - 1) * 10 + i + 1;
    const end = T0 + ((T1 - T0) * (i + 1)) / 10;
    do {
      const farm = i === 9 ? g - 1 : g; // na fase 10 o tempo é de farm na 9
      t += lap(farm) * K;
      if (!REAL_XP) { s.level = Math.max(s.level, Math.floor(targetLevel(ga - 1 + Math.min(1, (t - T0) / (T1 - T0))))); s.xp = 0; }
      if (i >= 4 && !mid && canChallenge(s)) { mid = true; writeFileSync(`${OUT}/${cls}-${String(ga).padStart(2, '0')}m.json`, JSON.stringify({ t, save: s })); } // antes da promoção
      while (canChallenge(s) && (i >= 4 || ga % 40 === 0)) s.promotionRank++;
      manage(eng);
    } while (t < end);
    if (i === 9) lap(g);
  }
  if (REAL_XP) xpSum = 0;
  // resumo do ato
  const p = combatProfile(s), st = computePlayerStats(s), full = p.cp;
  const w = (f: (x: PlayerSaveState) => void) => { const x = structuredClone(s); f(x); return Math.log(full / Math.max(1, cp(x))); };
  const parts = {
    treino: w((x) => { x.attributes = { atk: 0, hp: 0, def: 0, critDmg: 0, atkSpeed: 0, gold: 0, xp: 0 }; }),
    equip: w((x) => { for (const k in x.equipment) (x.equipment as Record<string, unknown>)[k] = null; }),
    perks: w((x) => { x.perks = emptyPerks(); }), pets: w((x) => { x.pets = emptyPets(); }),
    promo: w((x) => { x.promotionRank = 0; }), nivel: w((x) => { x.level = 1; }),
  };
  const tot = Object.values(parts).reduce((a, b) => a + b, 0);
  const eq = Object.values(s.equipment).filter((i): i is NonNullable<typeof i> => !!i);
  const mins = (t - a0.t) / 60;
  const row = { cls, ga, h: +(t / 3600).toFixed(1), lv: s.level, dps: p.dps, ehp: p.ehp, cp: full, xp: xpSum, tau: Math.sqrt(p.ehp / p.dps) };
  rows.push(JSON.stringify(row));
  if (process.env.ECON_QUIET) continue;
  const f1 = (i: number) => actDef(i);
  console.log(`${stageInfo(ga * 10).diff}.${String(((ga - 1) % 10) + 1).padStart(2)} ${row.h}h lv${s.level} cp ${full.toExponential(1)} |`,
    Object.entries(parts).map(([k, v]) => `${k} ${Math.round((100 * v) / tot)}%`).join(' '), `(ln ${tot.toFixed(1)}) |`,
    `crit ${(st.critChance * 100).toFixed(0)}% ×${st.critMult.toFixed(1)} vel ${st.atkSpeed.toFixed(1)} red ${(100 * (1 - playerMitigation(st.def))).toFixed(0)}% regen ${(st.hpRegen * 100).toFixed(1)}%/s |`,
    RARITIES.map((r) => eq.filter((i) => i.rarity === r).length || '').map((n, i) => (n ? `${n}${RARITIES[i][0]}` : '')).join(''),
    `+${(eq.reduce((a, i) => a + i.upgrade, 0) / eq.length).toFixed(1)} fase${Math.round(eq.reduce((a, i) => a + i.itemLevel, 0) / eq.length)} |`,
    `pets ${s.pets.slots.map((i) => (i ? petStar(s, i) : '-')).join('/')} col ${Object.values(s.pets.owned).reduce((a, o) => a + o.star, 0)} | promo ${s.promotionRank} treino ${s.attributes.atk}/${s.attributes.hp}/${s.attributes.critDmg}/${s.attributes.atkSpeed} |`,
    `ouro/min÷fase ${((goldIn - a0.goldIn) / mins / f1(ga * 10 - 5).goldMult).toFixed(0)} xp ${((xpSum - a0.xpSum) / mins / f1(ga * 10 - 5).xpMult).toFixed(0)} abates/h ${Math.round((kills - a0.kills) / mins * 60)}`,
    `| drops/h ${(Object.values(dropsN).reduce((a, b) => a + b, 0) / mins * 60).toFixed(0)}`);
}
writeFileSync(`${OUT}/${cls}-41.json`, JSON.stringify({ t, save: s }));
writeFileSync(`${OUT}/${cls}.jsonl`, rows.join('\n'));
console.log(cls, 'primeira vez (h):', Object.entries(rarSeen).map(([r, x]) => `${r} ${(x / 3600).toFixed(1)}`).join(' · '), '| mats', JSON.stringify(s.materials), 'ranks', JSON.stringify(s.perks.ranks));
