// Força dos inimigos no cronograma-alvo: `npx tsx scripts/curve.ts <classe> [passo]` (depois de scripts/econ.ts)
// Para o save com que se chega a cada ato (ECON_OUT), acha por bisseção o ataque dos inimigos que dá ~50% de vitória na
// 1ª fase do ato, no chefe do ato anterior e na promoção. A vida dos inimigos não é procurada: sai do tempo de luta
// desejado (TTK). Escreve uma linha por teste em CURVE_OUT; scripts/curvefit.py junta as classes e gera as tabelas.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { actDef } from '../src/data/acts';
import { BIOMES } from '../src/data/biomes';
import { bossDefMul, monsterDefMul } from '../src/data/monsters';
import { PROMO_BOSS } from '../src/data/curve';
import { enemyCurve, lerpTable } from '../src/data/pace';
import { canChallenge, nextPromotion } from '../src/data/promotions';
import { combatProfile, mitigation } from '../src/engine/stats';
import { GameEngine } from '../src/engine/GameEngine';
import type { PlayerSaveState } from '../src/types';

const cls = process.argv[2], STEP = Number(process.argv[3] ?? 1);
const DIR = process.env.ECON_OUT ?? '/tmp/econ';
const out = process.env.CURVE_OUT ?? `/tmp/curve-${cls}.jsonl`;
const TRIES = Number(process.env.TRIES ?? 5);
writeFileSync(out, '');
/** segundos para matar um monstro médio, por ato global (o começo é mais rápido) · chefe da fase · chefe do ato */
export const TTK: [number, number][] = [[1, 0.7], [3, 1.3], [8, 1.9], [41, 2.2]];
const BOSS_SECS = { stage: 20, act: 35, promo: 20 };

const load = (f: string) => JSON.parse(readFileSync(`${DIR}/${f}.json`, 'utf8')).save as PlayerSaveState;
const all = ['swordsman', 'mage', 'archer'];
const id = (a: number) => String(a).padStart(2, '0');
/** DPS médio das 3 classes na chegada ao ato (a vida dos inimigos é a mesma para todos) */
const dpsAt = (a: number) => Math.exp(all.reduce((t, c) => t + Math.log(combatProfile(load(`${c}-${id(a)}`)).dps), 0) / 3);
const ref = BIOMES.flatMap((b) => b.monsters);
const refHp = (g: number) => ref.reduce((t, m) => t + m.hp / mitigation(m.def * monsterDefMul(g)), 0) / ref.length;

type Setup = { hp: number; bossHp: number };
function fight(save: PlayerSaveState, g: number, set: Setup, atk: number, bossAtk: number): number {
  const s = structuredClone(save);
  for (let k = 1; k < g; k++) s.acts[k] = { actId: k, bestProgress: 100, cleared: true, clears: 1 };
  s.settings.autoRun = false; s.grit = 0; s.run = null;
  const e = new GameEngine(s);
  if (!e.startRun(g)) throw new Error(`fase ${g}`);
  const a = actDef(g), keep = { p: { ...a.power }, b: { ...a.bossPower } };
  // k do grupo (normalização por fase) continua valendo: power = curva × k
  const k = a.power.hp / enemyCurve(g).hp;
  a.power.hp = set.hp * k; a.power.atk = atk * k; a.bossPower.hp = set.bossHp; a.bossPower.atk = bossAtk;
  try {
    for (let i = 0; i < 30 * 60 * 10; i++) {
      e.update(1 / 30);
      if (e.run.status === 'cleared') return 1;
      if (e.run.status === 'dead') return e.run.bossSpawned && e.run.monsters.some((m) => m.isBoss && m.hp > 0) && !e.run.monsters.some((m) => !m.isBoss) ? -1 : 0;
    }
    return 0;
  } finally { Object.assign(a.power, keep.p); Object.assign(a.bossPower, keep.b); }
}

/** maior x (log2) em que ainda se vence metade das vezes */
function solve(win: (x: number) => boolean, lo: number, hi: number, it = 7) {
  for (let i = 0; i < it; i++) {
    const mid = (lo + hi) / 2;
    let w = 0, n = 0;
    for (; n < TRIES && w <= TRIES / 2 && n - w <= TRIES / 2; n++) if (win(2 ** mid)) w++;
    if (w > TRIES / 2) lo = mid; else hi = mid;
  }
  return 2 ** ((lo + hi) / 2);
}
const emit = (o: object) => { appendFileSync(out, JSON.stringify({ cls, ...o }) + '\n'); if (!process.env.QUIET) console.log(JSON.stringify(o)); };

for (let a = 1; a <= 41; a++) {
  const save = load(`${cls}-${id(a)}`), p = combatProfile(save), D = dpsAt(a);
  const g = Math.min(399, (a - 1) * 10 + 1);
  const hp = (D * lerpTable(TTK, a)) / refHp(g);
  const B = actDef(g).boss, boss = (secs: number, at: number) => (D * secs) / (B.hp / mitigation(B.def * bossDefMul(at)));
  // ataque de partida: um monstro médio leva 40 s para matar o jogador; o chefe, 12 s
  const refDps = ref.reduce((t, m) => t + m.atk * m.atkSpeed, 0) / ref.length;
  const A = p.ehp / 40 / refDps, BA = p.ehp / 12 / (B.atk * B.atkSpeed);
  // 1) só grupos (chefe fraco) · 2) só chefe da fase · 3) chefe do ato que acabou de ser vencido
  if ((a - 1) % STEP === 0) {
  const seg = solve((x) => fight(save, g, { hp, bossHp: 1e-9 }, A * x, 1e-9) === 1, -4, 5);
  const sb = solve((x) => fight(save, g, { hp: 1e-9, bossHp: boss(BOSS_SECS.stage, g) }, 1e-9, BA * x) === 1, -4, 5);
  const ab = a > 1 ? solve((x) => fight(save, g - 1, { hp: 1, bossHp: boss(BOSS_SECS.act, g - 1) }, 1, BA * x) === 1, -4, 5) : 0;
  emit({ kind: 'act', a, g, dps: p.dps, ehp: p.ehp, cp: p.cp, hp, seg: A * seg, segK: seg, sb: BA * sb, sbK: sb, ab: BA * ab, abK: ab, sbHp: boss(BOSS_SECS.stage, g), abHp: boss(BOSS_SECS.act, g - 1) });
  }
  // promoção: save do meio do ato, antes de promover
  const f = `${cls}-${id(a)}m`;
  if (existsSync(`${DIR}/${f}.json`)) {
    const s = load(f), nx = nextPromotion(s);
    if (nx && canChallenge(s)) {
      const q = combatProfile(s), B2 = actDef(a * 10).boss, old = PROMO_BOSS[nx.rank - 1];
      const Dm = Math.exp(all.reduce((t, c) => t + Math.log(combatProfile(load(`${c}-${id(a)}m`)).dps), 0) / 3);
      const hp2 = (Dm * BOSS_SECS.promo) / (B2.hp / mitigation(B2.def * bossDefMul(a * 10))), A2 = q.ehp / 12 / (B2.atk * B2.atkSpeed);
      const at = solve((x) => {
        const c = structuredClone(s); c.run = null; c.grit = 0;
        const e = new GameEngine(c); e.startRun(1);
        PROMO_BOSS[nx.rank - 1] = [Math.log(hp2), Math.log(A2 * x), 0, 0, 0];
        if (!e.startPromotionTrial()) throw new Error('promo');
        while (e.run.arena) e.update(1 / 30);
        return e.save.promotionRank === nx.rank;
      }, -5, 5);
      PROMO_BOSS[nx.rank - 1] = old;
      emit({ kind: 'promo', a, rank: nx.rank, dps: q.dps, ehp: q.ehp, cp: q.cp, hp: hp2, atk: A2 * at, k: at });
    }
  }
}
