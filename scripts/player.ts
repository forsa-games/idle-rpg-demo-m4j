// Jogador simulado: o que alguém ativo faz entre uma fase e outra (usado por sim.ts e econ.ts).
import { craftsByMats } from '../src/data/constants';
import { evolveCost, petStar, petStarCap } from '../src/data/pets';
import type { GameEngine } from '../src/engine/GameEngine';
import { upgradeCost } from '../src/engine/items';
import { RARITIES } from '../src/types';

/** Partes do ouro ganho: equipamento, pets e treino (o resto). Cada uma tem o seu cofrinho. */
const SHARE = { gear: 0.35, pets: 0.15 };
const purses = new WeakMap<object, { gear: number; pets: number; left: number }>();

export function manage(eng: GameEngine) {
  const s = eng.save;
  const p = purses.get(eng) ?? { gear: 0, pets: 0, left: 0 };
  purses.set(eng, p);
  const income = Math.max(0, s.gold - p.gear - p.pets - p.left);
  p.gear += income * SHARE.gear; p.pets += income * SHARE.pets;
  let train = s.gold - p.gear - p.pets;
  /** roda `f` só com o ouro de um cofrinho */
  const using = (k: 'gear' | 'pets', f: () => void) => { s.gold = Math.floor(p[k]); f(); p[k] = s.gold; };
  eng.autoPerks();
  eng.autoPets();
  using('pets', () => {
    for (const id of s.pets.slots) if (id) for (let k = 0; k < 10; k++) if (petStar(s, id) >= petStarCap(s) || !eng.evolvePet(id)) break;
    const wait = s.pets.slots.some((id) => id && petStar(s, id) < petStarCap(s) && s.materials[evolveCost(petStar(s, id), 1).rarity] >= evolveCost(petStar(s, id), 1).mats);
    if (!wait) for (let k = 0; k < 5; k++) if (!eng.invokePet()) break; // ativos no teto: junta para a coleção
    eng.autoPets();
  });
  using('gear', () => {
    const gear = () => { eng.autoEquip(); for (const it of [...s.inventory]) if (!eng.isUpgrade(it)) eng.salvage(it.id); };
    gear();
    // upgrades: o mais barato primeiro (antes de forjar, para não gastar o material do upgrade)
    const upgrades = () => {
      for (let guard = 0; guard < 200; guard++) {
        let best: string | null = null, bc = Infinity;
        for (const it of Object.values(s.equipment)) { if (!it) continue; const c = upgradeCost(it, s); if (c && c.gold < bc && s.materials[c.rarity] >= c.mats) { bc = c.gold; best = it.id; } }
        if (!best || bc > s.gold) break;
        eng.upgrade(best);
      }
    };
    upgrades();
    // forja com o que sobrar, da raridade mais alta para baixo
    for (const r of [...RARITIES].reverse()) for (let k = 0; k < 20 && craftsByMats(s.materials, r) >= 2 && s.inventory.length < 50; k++) if (!eng.craft(r)) break;
    gear();
    upgrades();
  });
  // cofrinho cheio (nada para comprar): o excesso vai para o treino. Reserva: ~2 h de farm no equipamento, ~6 h nos pets
  for (const [k, mins] of [['gear', 120], ['pets', 360]] as const) { const cap = eng.goldFor(mins); if (p[k] > cap) { train += p[k] - cap; p[k] = cap; } }
  s.gold = Math.floor(p.gear + p.pets + train);
  eng.autoBuyAttributes(train); // treino
  p.left = s.gold - p.gear - p.pets; // troco
  eng.ascend();
}
