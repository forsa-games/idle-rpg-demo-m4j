// =====================================================================
//  Pets: 1 por cenário (bioma). Cada pet tem uma PASSIVA (sempre ativa
//  quando equipado) e uma HABILIDADE automática com recarga no combate.
//  - Obtenção: drop raro do chefe do cenário dele (repetido = +1 estrela).
//  - Evolução: estrelas 1–10 com ouro + materiais (passiva e habilidade sobem).
//  - Slots: até 3, liberados por nível (PET_SLOT_LEVELS).
// =====================================================================
import { petBoost } from './talents';
import type { BiomeId, MonsterDef, MonsterShape, PlayerSaveState, Rarity, StatKey } from '../types';

export type PetPassive = 'gold' | 'xp' | StatKey;
export type PetSkillKind = 'strike' | 'aoe' | 'heal' | 'haste';

export interface PetDef {
  id: string;
  biome: BiomeId;
  name: string;
  icon: string;
  shape: MonsterShape;
  color: string;
  passive: { kind: PetPassive; per: number; label: string };
  skill: { kind: PetSkillKind; name: string; cooldown: number; power: number; radius?: number; desc: string };
}

const P = (kind: PetPassive, per: number, label: string) => ({ kind, per, label });

export const PETS: PetDef[] = [
  { id: 'p_floresta', biome: 'floresta', name: 'Lobinho da Mata', icon: '🐺', shape: 'wolf', color: '#4ade80', passive: P('gold', 0.015, 'de ouro'),
    skill: { kind: 'strike', name: 'Mordida', cooldown: 5, power: 4.5, desc: 'morde o alvo' } },
  { id: 'p_neve', biome: 'neve', name: 'Gelinho', icon: '🧊', shape: 'slime', color: '#a5f3fc', passive: P('def', 0.15, 'de defesa'),
    skill: { kind: 'heal', name: 'Casca de Gelo', cooldown: 9, power: 0.08, desc: 'cura parte da sua vida' } },
  { id: 'p_deserto', biome: 'deserto', name: 'Escorpião Dourado', icon: '🦂', shape: 'scorpion', color: '#fbbf24', passive: P('critMult', 0.05, 'de dano crítico'),
    skill: { kind: 'strike', name: 'Ferroada', cooldown: 6, power: 6, desc: 'ferroa o alvo' } },
  { id: 'p_pantano', biome: 'pantano', name: 'Gosma do Brejo', icon: '🟢', shape: 'slime', color: '#84cc16', passive: P('xp', 0.015, 'de experiência'),
    skill: { kind: 'aoe', name: 'Poça Tóxica', cooldown: 7, power: 3.8, radius: 2.5, desc: 'veneno em área' } },
  { id: 'p_esgoto', biome: 'esgoto', name: 'Ratinho Ladrão', icon: '🐀', shape: 'rat', color: '#a16207', passive: P('gold', 0.015, 'de ouro'),
    skill: { kind: 'strike', name: 'Roer', cooldown: 4, power: 3.6, desc: 'rói o alvo' } },
  { id: 'p_submundo', biome: 'submundo', name: 'Fantasminha', icon: '👻', shape: 'ghost', color: '#c4b5fd', passive: P('critChance', 0.015, 'de chance de crítico'),
    skill: { kind: 'aoe', name: 'Lamento', cooldown: 8, power: 4.5, radius: 3, desc: 'grito em área' } },
  { id: 'p_inferno', biome: 'inferno', name: 'Diabrete', icon: '😈', shape: 'imp', color: '#ef4444', passive: P('atk', 0.04, 'de dano'),
    skill: { kind: 'strike', name: 'Bola de Fogo', cooldown: 6, power: 7.5, desc: 'bola de fogo no alvo' } },
  { id: 'p_cidade', biome: 'cidade', name: 'Golem de Bolso', icon: '🪨', shape: 'golem', color: '#f97316', passive: P('maxHp', 0.06, 'de vida'),
    skill: { kind: 'aoe', name: 'Pancada', cooldown: 7, power: 5.2, radius: 2.5, desc: 'pancada em área' } },
  { id: 'p_templo', biome: 'templo', name: 'Guardião Ósseo', icon: '💀', shape: 'skeleton', color: '#facc15', passive: P('hpRegen', 0.12, 'de regeneração'),
    skill: { kind: 'heal', name: 'Bênção', cooldown: 10, power: 0.12, desc: 'cura parte da sua vida' } },
  { id: 'p_ceu', biome: 'ceu', name: 'Harpinha', icon: '🪶', shape: 'harpy', color: '#f472b6', passive: P('atkSpeed', 0.03, 'de velocidade de ataque'),
    skill: { kind: 'haste', name: 'Rajada de Vento', cooldown: 10, power: 0.3, desc: 'velocidade de ataque por 4 s' } },
];
export const PET_BY_ID: Record<string, PetDef> = Object.fromEntries(PETS.map((p) => [p.id, p]));
export const PET_BY_BIOME: Partial<Record<BiomeId, PetDef>> = Object.fromEntries(PETS.map((p) => [p.biome, p]));

export const PET_SLOT_LEVELS = [5, 40, 100];
export const PET_MAX_STAR = 10;
/** Teto de estrelas pela promoção: 2★ + 1 a cada ~2 promoções (10★ só na última). */
export const petStarCap = (save: PlayerSaveState) => Math.min(PET_MAX_STAR, 2 + Math.floor(((save.promotionRank ?? 0) * 8) / 15));
/** Pet do cenário: garantido na 1ª vitória contra o chefe do ato; depois, esta chance (repetido = +1 estrela). */
export const PET_DROP_CHANCE = 0.02;
/** Teto de estrelas dos repetidos acima do teto da promoção. */
/** Duração do buff da habilidade "haste". */
export const PET_HASTE_SECS = 4;

export const emptyPets = (): PlayerSaveState['pets'] => ({ owned: {}, slots: [null, null, null] });
const petsOf = (save: PlayerSaveState) => save.pets ?? emptyPets();

export const petStar = (save: PlayerSaveState, id: string) => petsOf(save).owned[id]?.star ?? 0;
export const openPetSlots = (save: PlayerSaveState) => PET_SLOT_LEVELS.filter((l) => save.level >= l).length;
/** Pets equipados em slots abertos. */
export const equippedPets = (save: PlayerSaveState): PetDef[] =>
  petsOf(save).slots.slice(0, openPetSlots(save)).filter((id): id is string => !!id && petStar(save, id) > 0).map((id) => PET_BY_ID[id]).filter(Boolean);

/** Valor da passiva na estrela `star`. */
export const passiveValue = (p: PetDef, star: number) => p.passive.per * star;
/** Força da habilidade (multiplicador de dano / % de cura / % de velocidade) na estrela `star`. */
export const skillPower = (p: PetDef, star: number) => p.skill.power * (1 + 0.3 * (star - 1));

/**
 * Vínculo: cada estrela de pet equipado dá +BOND_EQUIP de ATQ e Vida, e cada estrela da coleção inteira
 * (equipada ou não) dá +BOND_ALL. Todo pet repetido serve para alguma coisa.
 */
export const BOND_EQUIP = 0.05;
export const BOND_ALL = 0.008;
export function petBond(save: PlayerSaveState) {
  const all = Object.values(petsOf(save).owned).reduce((t, o) => t + o.star, 0);
  const on = equippedPets(save).reduce((t, p) => t + petStar(save, p.id), 0);
  return on * BOND_EQUIP + all * BOND_ALL;
}

/** Soma das passivas de ouro/XP dos pets equipados. */
export function petBonus(save: PlayerSaveState, kind: 'gold' | 'xp') {
  let v = 0;
  for (const p of equippedPets(save)) if (p.passive.kind === kind) v += passiveValue(p, petStar(save, p.id));
  return v * (1 + petBoost(save));
}

/** Elites também podem trazer o pet do cenário (raro). */
export const PET_ELITE_CHANCE = 0.001;
/** Invocação na aba Pets: custa estes minutos de farm na sua fase; pet aleatório dos cenários já liberados. */
export const INVOKE_MINS = 150;

/**
 * Custo para evoluir da estrela `star` para `star + 1`. `unit` = ouro de 1 minuto de farm na sua fase mais avançada
 * (o custo acompanha a economia). Materiais: Incomum → Raro → Épico → Lendário → Mítico.
 */
export function evolveCost(star: number, unit = 100): { gold: number; rarity: Rarity; mats: number } {
  const rarity: Rarity = star <= 2 ? 'uncommon' : star <= 4 ? 'rare' : star <= 6 ? 'epic' : star <= 8 ? 'legendary' : 'mythic';
  return { gold: Math.round(unit * 10 * Math.pow(1.5, star - 1)), rarity, mats: 3 + star };
}

/** MonsterDef "de mentira" só para o renderer desenhar o pet (sprite pequeno do formato do bioma). */
export const petSpriteDef = (p: PetDef, style?: { id: string; color: string } | null): MonsterDef => ({
  id: `pet_${p.id}${style ? `_${style.id}` : ''}`, name: p.name, shape: p.shape, color: style?.color ?? p.color, height: 0.8, hp: 1, atk: 0, def: 0, atkSpeed: 1, speed: 0, xp: 0, gold: 0,
  minPct: 0, maxPct: 0, spriteScale: 0.5,
});

const pctS = (v: number) => `${(Math.round(v * 1000) / 10).toString().replace('.', ',')}%`;
export const passiveText = (p: PetDef, star: number) => `+${pctS(passiveValue(p, star))} ${p.passive.label}`;
export function skillText(p: PetDef, star: number) {
  const v = skillPower(p, star);
  const s = p.skill;
  if (s.kind === 'heal') return `${s.name}: cura ${pctS(v)} da vida máx. (a cada ${s.cooldown}s)`;
  if (s.kind === 'haste') return `${s.name}: +${pctS(v)} de vel. de ataque por ${PET_HASTE_SECS}s (a cada ${s.cooldown}s)`;
  return `${s.name}: ${pctS(v)} do seu ataque${s.kind === 'aoe' ? ` em área (raio ${s.radius})` : ''} (a cada ${s.cooldown}s)`;
}
