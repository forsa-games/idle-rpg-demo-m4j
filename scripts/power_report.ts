// Decompõe o Poder por sistema: Poder completo ÷ Poder sem aquele sistema.
// Uso: SIM_POWER=./power_report.ts npm run sim ... (o sim chama report(save) a cada ato)
import { combatProfile } from '../src/engine/stats';
import { emptyPerks } from '../src/data/talents';
import { emptyPets } from '../src/data/pets';
import type { PlayerSaveState } from '../src/types';

const cp = (s: PlayerSaveState) => combatProfile(s).cp;
export function report(save: PlayerSaveState) {
  const full = cp(save);
  const v = (f: (s: PlayerSaveState) => void) => { const s = structuredClone(save); f(s); return full / Math.max(1, cp(s)); };
  const r = {
    atributos: v((s) => { s.attributes = { main: 0, agi: 0, vit: 0 }; }),
    equip: v((s) => { for (const k of Object.keys(s.equipment)) (s.equipment as any)[k] = null; }),
    perks: v((s) => { s.perks = emptyPerks(); }),
    pets: v((s) => { s.pets = emptyPets(); }),
    promo: v((s) => { s.promotionRank = 0; }),
  };
  return `poder=${full.toExponential(2)} | ` + Object.entries(r).map(([k, x]) => `${k} ×${x < 100 ? x.toFixed(2) : x.toExponential(1)}`).join(' · ');
}
