// Calibração da Torre: `npx tsx scripts/towercal.ts "<pasta de snapshots>" [saída.jsonl]`
// (snapshots: os de scripts/econ.ts, um save por ato). Para cada save, pega o andar de força parecida
// (comum e chefe) e acha por bisseção o multiplicador m com 50% de vitória dentro do tempo.
// K = Poder ÷ (alvo do andar × m50) → tabela TOWER_CAL de src/data/tower.ts. Também mede quanto dura a vitória em m50.
import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CLASSES } from '../src/data/classes';
import { towerFloor, towerPower, towerStage, towerTime } from '../src/data/tower';
import { stagePos } from '../src/data/stages';
import { combatProfile } from '../src/engine/stats';
import { GameEngine } from '../src/engine/GameEngine';
import type { PlayerSaveState } from '../src/types';

const dir = process.argv[2] ?? '/tmp/snaps', out = process.argv[3] ?? '/tmp/towercal.jsonl', only = process.argv[4];
const DT = 1 / 30;
writeFileSync(out, '');

/** Uma tentativa no andar com os inimigos m× mais fortes (vida e ataque). Devolve o tempo usado, ou null se perdeu. */
function trial(save: PlayerSaveState, floor: number, m: number): number | null {
  const s = structuredClone(save);
  s.tower = { best: floor - 1, auto: false };
  s.settings.autoRun = false;
  const e = new GameEngine(s);
  const f = towerFloor(floor);
  const keep = f.waves.flat().map((x) => [x.hp, x.atk]);
  f.waves.flat().forEach((x) => { x.hp *= m; x.atk *= m; });
  try {
    e.startTower();
    let left = towerTime(floor);
    while (e.run.arena) { left = e.run.arena.left; e.run.status = 'running'; e.update(DT); }
    return s.tower.best >= floor ? towerTime(floor) - left : null;
  } finally { f.waves.flat().forEach((x, i) => { [x.hp, x.atk] = keep[i]; }); }
}

function m50(save: PlayerSaveState, floor: number) {
  let lo = -5, hi = 4;
  for (let it = 0; it < 8; it++) {
    const mid = (lo + hi) / 2;
    let w = 0;
    for (let r = 0; r < 7; r++) if (trial(save, floor, 2 ** mid) !== null) w++;
    if (w >= 4) lo = mid; else hi = mid;
  }
  return 2 ** ((lo + hi) / 2);
}

for (const f of readdirSync(dir).filter((x) => /^\w+-\d\d\.json$/.test(x) && Number(x.slice(-7, -5)) % 3 === 2 && (!only || x.startsWith(only))).sort()) {
  const save = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).save as PlayerSaveState;
  save.tower ??= { best: 0, auto: false };
  const base = CLASSES[save.classId].base, cp = combatProfile(save).cp;
  for (const boss of [false, true]) {
    // andar cujo Poder recomendado mais se aproxima do Poder do save
    let floor = 1;
    for (let n = 1; n <= 170; n++) if ((n % 10 === 0) === boss && Math.abs(Math.log(towerPower(n, base) / cp)) < Math.abs(Math.log(towerPower(floor, base) / cp)) || (boss && floor === 1 && n === 10)) floor = n;
    for (const n of boss ? [floor] : [floor, floor + (floor % 10 >= 8 ? 3 : 1)]) {
      const m = m50(save, n);
      const wins = Array.from({ length: 8 }, () => trial(save, n, m * 0.92)).filter((x): x is number => x !== null);
      const row = { base, floor: n, boss, pos: +stagePos(towerStage(n)).toFixed(2), lv: save.level, promo: save.promotionRank, cp, m: +m.toFixed(3), ratio: +(cp / towerPower(n, base)).toFixed(3), K: +(cp / (towerPower(n, base) * m)).toFixed(3), secs: +(wins.reduce((a, b) => a + b, 0) / Math.max(1, wins.length)).toFixed(1) };
      appendFileSync(out, JSON.stringify(row) + '\n');
    }
  }
}
