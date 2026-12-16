// Simulação headless para balanceamento: `npx tsx scripts/sim.ts [classe] [atoGlobalMax 1..40] [horas] [--quiet]`
// Ex.: `npx tsx scripts/sim.ts mage 40 300 --quiet` (atoGlobal: Fácil I..X = 1..10, Médio = 11..20, ...)
// Joga como um jogador ativo: rota automática real (caiu → volta 1 fase e farma; venceu → próxima fase),
// a cada volta: perks (Auto), pets (invocar/evoluir), quebrar/forjar/equipar/upar, treino com ouro,
// e tenta a promoção quando o Poder chega perto do recomendado.
// Por chefe de ATO (fase 10) imprime: tempo, nível, mortes (no chefe), tentativas de chefe V/D e duração média das vitórias,
// TTK de monstro comum, ouro ganho/gasto/parado, Poder e rank de promoção.
// Opcional: SIM_POWER=./power_report.ts (Poder por sistema) · SIM_ARENA=1 (barras nos bosses diários / World Boss)
// · SIM_CAL=<arquivo> (calibração do Poder recomendado) · SIM_PROMO_MIN (padrão 0,9)
// · SIM_SNAP=<pasta> (saves na chegada a cada ato, para scripts/calibrate.ts).
import { actDef, enemyPower, recommendedStage } from '../src/data/acts';
import { craftsByMats } from '../src/data/constants';
import { CLASSES } from '../src/data/classes';
import { globalActReached, maxStage, stageCompact, stageInfo } from '../src/data/stages';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { combatProfile, itemScore } from '../src/engine/stats';
import { freeTalentPoints } from '../src/data/talents';
import { evolveCost, petStar, petStarCap } from '../src/data/pets';
import { canChallenge, nextPromotion, trialPower } from '../src/data/promotions';
import { GameEngine } from '../src/engine/GameEngine';
import { createNewSave } from '../src/engine/save';
import { upgradeCost } from '../src/engine/items';
import type { BaseClassId } from '../src/types';

const cls = (process.argv[2] ?? 'swordsman') as BaseClassId;
const MAX_ACT = Number(process.argv[3] ?? 4);
const HOURS = Number(process.argv[4] ?? 2); // hora final (com SIM_FROM, conta desde 0h do save original)
const QUIET = process.argv.includes('--quiet');
// SIM_FROM=<snapshot.json>: continua de um save do SIM_SNAP (mesma classe), a partir da hora dele
const FROM = process.env.SIM_FROM ? JSON.parse(readFileSync(process.env.SIM_FROM, 'utf8')) as { t: number; save: ReturnType<typeof createNewSave> } : null;
const eng = new GameEngine(FROM ? FROM.save : createNewSave(cls));
eng.startRun(FROM ? eng.save.currentAct : 1);
const DT = 1 / 30;
let t = FROM?.t ?? 0, actStart = t;
const EVERY = Number(process.env.SIM_EVERY ?? 10) * 3600;
let nextMark = Math.ceil((t + 1) / EVERY) * EVERY;
let lastGa = 0;
const fmt = (n: number) => (n >= 1e12 ? `${(n / 1e12).toFixed(1)}T` : n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${Math.round(n)}`);
const hms = (s: number) => `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
const mm = (s: number) => `${(s / 60).toFixed(1)}min`;
const drops: Record<string, number> = {};
const origLoot = (eng as any).lootItem.bind(eng);
(eng as any).lootItem = (it: any) => { drops[it.rarity] = (drops[it.rarity] ?? 0) + 1; origLoot(it); };

// ---------- métricas por ato ----------
let deaths = 0, bossDeaths = 0, bossWins = 0, bossFightSum = 0, ttkSum = 0, ttkN = 0, lvAtActStart = 1;
let earned = 0, spent = 0, lastGold = eng.save.gold;
const firstHit = new Map<number, number>();
const origDmg = (eng as any).dealDamage.bind(eng);
(eng as any).dealDamage = (m: any, ...rest: any[]) => { if (!firstHit.has(m.id)) firstHit.set(m.id, eng.run.time); return origDmg(m, ...rest); };
const origKill = (eng as any).onKill.bind(eng);
(eng as any).onKill = (m: any) => {
  const dur = eng.run.time - (firstHit.get(m.id) ?? m.bornAt);
  firstHit.delete(m.id);
  if (m.isBoss && !eng.run.arena) { bossFightSum += dur; bossWins++; } else if (!m.isElite && !m.isBoss) { ttkSum += dur; ttkN++; }
  origKill(m);
};
const trackGold = () => { const d = eng.save.gold - lastGold; if (d > 0) earned += d; else spent -= d; lastGold = eng.save.gold; };
const gearScore = () => Object.values(eng.save.equipment).reduce((a, it) => a + itemScore(it, eng.save.classId), 0);
const cp = () => combatProfile(eng.save).cp;
console.log(`classe=${cls} atoMax=${MAX_ACT} horas=${HOURS}`);

// ---------- calibração (opcional) ----------
const CAL = process.env.SIM_CAL;
const SNAP = process.env.SIM_SNAP;
if (SNAP) mkdirSync(SNAP, { recursive: true });
// SIM_SEED=n: sorteios reproduzíveis (mulberry32) — compare classes com várias sementes, não uma rodada só.
if (process.env.SIM_SEED) {
  let a = Number(process.env.SIM_SEED) >>> 0 || 1;
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let bossCp = 0, stageCp = 0;
const cal = (o: object) => { if (CAL) appendFileSync(CAL, JSON.stringify({ cls, act: eng.save.currentAct, ...o }) + '\n'); };

/** O que um jogador ativo faz entre as voltas (ordem = prioridade do ouro). */
function manage() {
  eng.autoPerks();
  eng.autoPets();
  // pets: invoca enquanto custar ≤ 15% do ouro; evolui os equipados até 50% do ouro por evolução
  for (let k = 0; k < 5 && eng.invokeCost() <= eng.save.gold * 0.15; k++) if (!eng.invokePet()) break;
  eng.autoPets();
  for (const id of eng.save.pets.slots) if (id) for (let k = 0; k < 10; k++) {
    if (petStar(eng.save, id) >= petStarCap(eng.save)) break;
    const c = evolveCost(petStar(eng.save, id), eng.bossGoldUnit());
    if (c.gold > eng.save.gold * 0.5 || !eng.evolvePet(id)) break;
  }
  eng.salvageUpTo(eng.act.pos >= 3 ? 'rare' : 'uncommon');
  eng.autoEquip();
  // upgrades: o mais barato primeiro, até 30% do ouro (antes de forjar, para não gastar o material do upgrade)
  const upgrades = () => {
    for (let guard = 0; guard < 200; guard++) {
      let best: any = null, bc = Infinity;
      for (const it of Object.values(eng.save.equipment)) { if (!it) continue; const c = upgradeCost(it, eng.save); if (c && c.gold < bc && eng.save.materials[c.rarity] >= c.mats) { bc = c.gold; best = it; } }
      if (!best || bc > eng.save.gold * 0.3 || !eng.upgrade(best.id)) break;
    }
  };
  upgrades();
  // forja com o que sobrar (guarda 6 de cada raridade para upgrades/pets)
  // craft em cascata (a raridade + as de baixo): começa pela mais alta que der
  for (const r of ['epic', 'rare', 'uncommon', 'common'] as const) while (craftsByMats(eng.save.materials, r) >= 2 && eng.save.inventory.length < 50) if (!eng.craft(r)) break;
  eng.autoEquip();
  upgrades();
  // treino com ouro: o resto (viajar entre fases é grátis)
  eng.autoBuyAttributes(eng.save.gold);
  eng.ascend();
}

while (t < 3600 * HOURS) {
  if (CAL && eng.run.status === 'running' && !eng.run.arena) {
    if (!stageCp) stageCp = cp();
    if (eng.run.bossSpawned && !bossCp) bossCp = cp();
  }
  eng.update(DT);
  t += DT;
  trackGold();
  // registro periódico (SIM_EVERY horas; padrão 10): curva de nível × tempo para o balanceamento de longo prazo
  // 1ª vez em cada ato global: nível de chegada (base dos requisitos das promoções)
  { const ga = globalActReached(eng.save); if (ga > lastGa) {
    lastGa = ga; console.log(`@@ ato=${ga} t=${hms(t)} lv=${eng.save.level} promo=${eng.save.promotionRank}`);
    // SIM_SNAP=<pasta>: guarda o save na 1ª chegada a cada ato global (para scripts/calibrate.ts)
    if (SNAP) writeFileSync(`${SNAP}/${cls}-${String(ga).padStart(2, '0')}.json`, JSON.stringify({ t, save: eng.save }));
  } }
  if (t >= nextMark) {
    const front = actDef(maxStage(eng.save));
    const fr = combatProfile(eng.save).cp / Math.max(1, recommendedStage(front, CLASSES[eng.save.classId].base));
    console.log(`~~ t=${hms(t)} lv=${eng.save.level} fase=${stageCompact(eng.save.currentAct)} (${eng.save.currentAct}) promo=${eng.save.promotionRank} cp=${fmt(combatProfile(eng.save).cp)} fronteira=${(fr * 100).toFixed(0)}%`);
    nextMark += EVERY;
  }
  const st = eng.run.status;
  if (st !== 'dead' && st !== 'cleared') continue;

  const atBoss = st === 'cleared' || eng.run.monsters.some((m: any) => m.isBoss && m.hp > 0);
  if (CAL) {
    if (atBoss && bossCp) cal({ kind: 'boss', pos: eng.act.pos, actBoss: eng.act.isActBoss, ratio: bossCp / enemyPower(eng.act, 100, true), win: st === 'cleared' ? 1 : 0 });
    else if (st === 'dead' && stageCp && !eng.act.isActBoss) cal({ kind: 'seg', pos: eng.act.pos, ratio: stageCp / Math.max(1, recommendedStage(eng.act)), win: 0 });
    if (st === 'cleared' && stageCp && !eng.act.isActBoss) cal({ kind: 'seg', pos: eng.act.pos, ratio: stageCp / Math.max(1, recommendedStage(eng.act)), win: 1 });
    bossCp = 0; stageCp = 0;
  }
  if (st === 'dead') { deaths++; if (atBoss) bossDeaths++; }
  manage();
  trackGold();
  if (!QUIET) console.log(`${stageCompact(eng.act.id).padEnd(14)} ${st.padEnd(7)} t=${hms(t)} prog=${eng.progress.toFixed(0)}% lv=${eng.save.level} ouro=${fmt(eng.save.gold)}`);

  if (st === 'cleared' && eng.act.isActBoss) {
    const dt = t - actStart;
    console.log(
      `>>> ${stageCompact(eng.act.id).padEnd(14)} ${mm(dt).padStart(8)} (total ${hms(t)}) lv=${String(eng.save.level).padStart(3)} +${eng.save.level - lvAtActStart}nv ` +
      `mortes=${deaths} (chefe ${bossDeaths}) chefeV/D=${bossWins}/${bossDeaths} chefe~${Math.round(bossFightSum / Math.max(1, bossWins))}s TTK=${(ttkSum / Math.max(1, ttkN)).toFixed(1)}s ` +
      `ouro +${fmt(earned)} gasto ${fmt(spent)} parado ${fmt(eng.save.gold)} treino=${Object.values(eng.save.attributes).reduce((a, b) => a + b, 0)} cp=${fmt(cp())} promo=${eng.save.promotionRank} gear=${Math.round(gearScore())}`,
    );
    if (process.env.SIM_POWER) console.log('    ' + (await import(process.env.SIM_POWER)).report(eng.save));
    if (process.env.SIM_ARENA) {
      // 1 tentativa em cada boss diário e no World Boss — só MEDE (o save volta ao que era)
      const backup = structuredClone(eng.save);
      const out: string[] = [];
      for (const k of ['gold', 'xp', 'world'] as const) {
        const g0 = eng.save.gold, lv0 = eng.save.level + eng.save.xp / (eng.snapshot().xpToNext || 1), d0 = eng.save.worldBoss.damage;
        eng.save.daily.used = { gold: 0, xp: 0 }; eng.save.worldBoss.usedToday = 0;
        if (k === 'world' ? !eng.startWorldBoss() : !eng.startDailyBoss(k)) continue;
        let bar = 1;
        for (let g = 0; eng.run.arena && g < 30 * 70; g++) { bar = eng.run.arena.bar; eng.update(DT); }
        const lv1 = eng.save.level + eng.save.xp / (eng.snapshot().xpToNext || 1);
        if (k === 'gold') out.push(`ouro x${bar} +${fmt(eng.save.gold - g0)}`);
        else if (k === 'xp') out.push(`xp x${bar} +${(lv1 - lv0).toFixed(2)}nv`);
        else out.push(`WB x${bar} dano=${fmt(eng.save.worldBoss.damage - d0)} cp=${cp()}`);
      }
      console.log('    arenas: ' + out.join(' | '));
      (eng as unknown as { save: typeof backup }).save = backup;
      eng.refreshStats();
      lastGold = eng.save.gold;
    }
    deaths = 0; bossDeaths = 0; bossWins = 0; bossFightSum = 0; ttkSum = 0; ttkN = 0; earned = 0; spent = 0;
    lvAtActStart = eng.save.level; actStart = t;
    if (stageInfo(eng.act.id).globalAct >= MAX_ACT) break;
  }
  // promoção: tenta quando o Poder chega a PROMO_MIN do recomendado
  const PROMO_MIN = Number(process.env.SIM_PROMO_MIN ?? 0.9);
  for (let tries = 0; tries < 3 && canChallenge(eng.save); tries++) {
    const nx = nextPromotion(eng.save)!;
    const ratio = cp() / trialPower(nx);
    if (ratio < PROMO_MIN) break;
    const r0 = eng.save.promotionRank;
    eng.startPromotionTrial();
    for (let g = 0; eng.run.arena && g < 30 * 40; g++) { eng.update(DT); t += DT; }
    trackGold();
    const win = eng.save.promotionRank > r0 ? 1 : 0;
    cal({ kind: 'promo', rank: nx.rank, ratio, win });
    console.log(`    promoção ${nx.name} (Nv ${eng.save.level}, ${(ratio * 100).toFixed(0)}% do rec.): ${win ? 'VENCEU' : 'falhou'} t=${hms(t)}`);
    if (!win) break;
  }
  eng.autoRestart();
}
const eq = Object.values(eng.save.equipment).filter(Boolean);
console.log('equip:', eq.map((i) => `${i!.rarity.slice(0, 2)}+${i!.upgrade}`).join(' '), '| treino:', JSON.stringify(eng.save.attributes));
console.log('drops:', JSON.stringify(drops), '| pets:', JSON.stringify(eng.save.pets.owned), '| perks:', JSON.stringify(eng.save.perks));
console.log(`FIM t=${hms(t)}: fase ${stageCompact(eng.save.currentAct)} · lv ${eng.save.level} · ${eng.save.classId} · promo ${eng.save.promotionRank} · núcleos livres ${freeTalentPoints(eng.save)} · ouro ${fmt(eng.save.gold)} · kills ${eng.save.stats.kills}`);
