// Calibração controlada do Poder recomendado: `npx tsx scripts/calibrate.ts "<pasta de snapshots>" [saída.jsonl]`
// Os snapshots vêm de `SIM_SNAP=<pasta> npx tsx scripts/sim.ts <classe> 40 <horas> --quiet` (um save por ato global).
// Para cada snapshot (jogador recém-chegado ao ato) testa as fases 1, 5 e 9 do ato e o chefe do ato, deixando os
// inimigos m× mais fortes, e acha por bisseção o m com ~50% de vitória. K = Poder ÷ (Poder cru × m50) é o fator
// da classe naquela posição (as tabelas REC_CAL de src/data/acts.ts). Depois: `python3 scripts/calfit_ctrl.py`.
import { readdirSync, readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { actDef, enemyPower, recommendedStage } from '../src/data/acts';
import { CLASSES } from '../src/data/classes';
import { maxStage, stageInfo } from '../src/data/stages';
import { combatProfile } from '../src/engine/stats';
import { GameEngine } from '../src/engine/GameEngine';
import type { PlayerSaveState } from '../src/types';

const dir = process.argv[2] ?? '/tmp/snaps';
const out = process.argv[3] ?? '/tmp/calib.jsonl';
writeFileSync(out, '');
const DT = 1 / 30;

function trial(save: PlayerSaveState, g: number, m: number): boolean {
  const s = structuredClone(save);
  for (let k = 1; k < g; k++) s.acts[k] = { ...(s.acts[k] ?? { actId: k, bestProgress: 100, cleared: true, clears: 0 }), clears: Math.max(1, s.acts[k]?.clears ?? 0), cleared: true };
  s.settings.autoRun = false;
  const e = new GameEngine(s);
  if (!e.startRun(g)) throw new Error(`fase ${g} trancada`);
  const a = actDef(g);
  const keep = { ph: a.power.hp, pa: a.power.atk, bh: a.bossPower.hp, ba: a.bossPower.atk };
  a.power.hp *= m; a.power.atk *= m; a.bossPower.hp *= m; a.bossPower.atk *= m;
  try {
    for (let i = 0; i < 30 * 60 * 8; i++) {
      e.update(DT);
      if (e.run.status === 'cleared') return true;
      if (e.run.status === 'dead') return false;
    }
    return false;
  } finally {
    a.power.hp = keep.ph; a.power.atk = keep.pa; a.bossPower.hp = keep.bh; a.bossPower.atk = keep.ba;
  }
}

/** Bisseção em log2(m), 3 tentativas por ponto (maioria). */
function m50(save: PlayerSaveState, g: number) {
  let lo = -3.5, hi = 3.5;
  for (let it = 0; it < 7; it++) {
    const mid = (lo + hi) / 2;
    let w = 0;
    for (let r = 0; r < 3; r++) w += trial(save, g, 2 ** mid) ? 1 : 0;
    if (w >= 2) lo = mid; else hi = mid;
  }
  return 2 ** ((lo + hi) / 2);
}

const STEP = Number(process.env.CAL_STEP ?? 1); // CAL_STEP=2: um ato sim, outro não
const files = readdirSync(dir).filter((f) => f.endsWith('.json') && (Number(f.slice(-7, -5)) - 1) % STEP === 0).sort();
for (const f of files) {
  const { t, save } = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { t: number; save: PlayerSaveState };
  const cls = CLASSES[save.classId].base;
  const front = maxStage(save);
  const info = stageInfo(front);
  const first = front - (info.stage - 1);
  const cp = combatProfile(save).cp;
  const tests: [string, number][] = [['seg', first], ['seg', first + 4], ['seg', first + 8], ['boss', first + 9]];
  for (const [kind, g] of tests) {
    if (g > 400) continue;
    const a = actDef(g);
    const raw = kind === 'boss' ? enemyPower(a, 100, true) : recommendedStage(a);
    const m = m50(save, g);
    const row = { cls, ga: info.globalAct, t: Math.round(t / 3600), lv: save.level, promo: save.promotionRank, kind, g, stage: stageInfo(g).stage, pos: +a.pos.toFixed(3), cp, m, K: +(cp / (raw * m)).toFixed(3) };
    appendFileSync(out, JSON.stringify(row) + '\n');
    console.log(`${f} ${kind} g=${g} pos=${row.pos} m50=${m.toFixed(2)} K=${row.K}`);
  }
}
