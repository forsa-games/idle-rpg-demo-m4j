import { trackLevel, trackValue } from '../data/attributes';
import { CLASS_TUNE, CLASSES } from '../data/classes';
import { PCT_STATS, gritMult, upgradeMult } from '../data/constants';
import { itemGrowth } from '../data/pace';
import { doubleHitChance, journeyBonus, masteryBonus, petBoost, talent } from '../data/talents';
import { equippedPets, passiveValue, petBond, petStar, skillPower } from '../data/pets';
import { promotionMult } from '../data/promotions';
import type { Buff, ClassId, Item, PlayerSaveState, StatBlock, StatKey, Stats } from '../types';

/** Teto da chance de crítico e conversão do excesso em Dano Crítico. */
export const CRIT_CAP = 0.75;
export const CRIT_OVERFLOW_TO_DMG = 1;
/** Regeneração em combate: % da vida máxima por segundo, com teto. */
export const REGEN_CAP = 0.025;
/** Cada nível dá +0,6% de ATQ, ATQ Mág. e Vida (multiplica tudo): subir de nível vale a jornada inteira. */
export const LEVEL_PCT = 0.006;
export const levelMult = (level: number) => 1 + LEVEL_PCT * (Math.max(1, level) - 1);

export const STAT_KEYS: StatKey[] = ['maxHp', 'atk', 'matk', 'def', 'hpRegen', 'atkSpeed', 'critChance', 'critMult', 'moveSpeed'];

/** Stats finais do item já com o bônus de upgrade. */
export function itemFinalStats(item: Item): StatBlock {
  const out: StatBlock = {};
  for (const k of STAT_KEYS) {
    const v = item.stats[k];
    if (v === undefined) continue;
    const mult = upgradeMult(k, item.upgrade);
    out[k] = PCT_STATS.includes(k) ? +(v * mult).toFixed(4) : Math.round(v * mult);
  }
  return out;
}

export function computePlayerStats(save: PlayerSaveState, buffs: Buff[] = []): Stats {
  const cls = CLASSES[save.classId];
  const s: Stats = { ...cls.baseStats };
  const lv = save.level - 1;
  for (const k of STAT_KEYS) s[k] += (cls.growth[k] ?? 0) * lv;

  for (const item of Object.values(save.equipment)) {
    if (!item) continue;
    const st = itemFinalStats(item);
    for (const k of STAT_KEYS) s[k] += st[k] ?? 0;
  }

  const pct: StatBlock = { ...cls.passive.bonusPct };
  // treino com ouro: Dano Crít e Vel. Atq somam aqui; Ataque/Vida/Defesa multiplicam no fim
  s.critMult += trackValue('critDmg', trackLevel(save, 'critDmg'));
  pct.atkSpeed = (pct.atkSpeed ?? 0) + trackValue('atkSpeed', trackLevel(save, 'atkSpeed'));
  const addPct = (k: StatKey, v: number) => { if (v) pct[k] = (pct[k] ?? 0) + v; };
  // perk Marca da Jornada: dano e vida por ato concluído (os outros perks são mecânicos: valem no combate)
  const jr = journeyBonus(save);
  addPct('atk', jr); addPct('matk', jr); addPct('maxHp', jr);
  // pets equipados: passivas (perk Elo Selvagem aumenta)
  const pb = 1 + petBoost(save);
  for (const p of equippedPets(save)) {
    const v = passiveValue(p, petStar(save, p.id)) * pb;
    const k = p.passive.kind;
    if (k === 'gold' || k === 'xp') continue;
    if (k === 'atk') { addPct('atk', v); addPct('matk', v); }
    else if (k === 'critMult') s.critMult += v;
    else addPct(k, v);
  }
  for (const b of buffs) pct[b.stat] = (pct[b.stat] ?? 0) + b.pct;
  for (const k of STAT_KEYS) {
    const p = pct[k];
    if (!p) continue;
    // percentuais "de chance" somam direto; o resto multiplica
    if (k === 'critChance') s[k] += p;
    else s[k] *= 1 + p;
  }

  // crítico: teto de 75%; cada 1% acima vira +1% de Dano Crítico
  if (s.critChance > CRIT_CAP) {
    s.critMult += (s.critChance - CRIT_CAP) * CRIT_OVERFLOW_TO_DMG;
    s.critChance = CRIT_CAP;
  }
  // promoção: multiplicador permanente de ATQ / ATQ Mág. / Vida
  const pm = promotionMult(save.promotionRank ?? 0);
  s.atk *= pm; s.matk *= pm; s.maxHp *= pm;
  // nível, Maestria (ranks dos perks de combate em uso) e Vínculo (estrelas dos pets)
  const gen = levelMult(save.level) * (1 + masteryBonus(save)) * (1 + petBond(save));
  s.atk *= gen; s.matk *= gen; s.maxHp *= gen;
  // ajuste fino da classe (ver CLASS_TUNE)
  const tune = CLASS_TUNE[cls.base];
  const td = tune.dmg[cls.tier] ?? 1;
  s.atk *= td; s.matk *= td; s.maxHp *= tune.hp[cls.tier] ?? 1;
  // Determinação: bônus temporário enquanto você está empacado
  const gm = gritMult(save.grit);
  s.atk *= gm; s.matk *= gm; s.maxHp *= gm;
  // treino: multiplicadores de Ataque/Magia, Vida e Defesa
  const tAtk = trackValue('atk', trackLevel(save, 'atk'));
  s.atk *= tAtk; s.matk *= tAtk;
  s.maxHp *= trackValue('hp', trackLevel(save, 'hp'));
  s.def *= trackValue('def', trackLevel(save, 'def'));
  s.atkSpeed = Math.max(0.2, s.atkSpeed);
  s.hpRegen = Math.min(REGEN_CAP, s.hpRegen);
  s.maxHp = Math.round(s.maxHp);
  return s;
}

/** Pontuação do item para a classe (auto-equipar e setas ▲▼ da UI). */
export function itemScore(item: Item | null, classId: ClassId): number {
  if (!item) return 0;
  const w = CLASSES[classId].statWeights;
  const st = itemFinalStats(item);
  let score = 0;
  // status em % não crescem com o nível do item: valem pela força dos itens daquela fase
  const g = itemGrowth(item.itemLevel);
  for (const k of STAT_KEYS) score += (st[k] ?? 0) * (w[k] ?? 0) * (PCT_STATS.includes(k) ? g : 1);
  return Math.round(score);
}
/** O item como ficaria em uso: herda os upgrades do que ele substitui (o ouro é cobrado ao equipar). */
export const asWorn = (item: Item, cur: Item | null | undefined): Item => (cur && cur.upgrade > item.upgrade ? { ...item, upgrade: cur.upgrade } : item);

/** Dano que passa pela defesa dos INIMIGOS: 50 DEF = metade. */
export const mitigation = (def: number) => 50 / (50 + Math.max(0, def));
/**
 * Dano que passa pela defesa do JOGADOR, com retorno decrescente (antes 99,9% de redução já no Médio):
 * ~4% de redução no começo, ~80% no fim do Fácil, ~88% no Médio e ~95% no fim do Tormento.
 */
export const DEF_EXP = 0.25;
export const playerMitigation = (def: number) => Math.pow(50 / (50 + Math.max(0, def)), DEF_EXP);

// ---------------------------------------------------------------------
//  Poder (CP): um número só para "quão forte você está".
//  CP = √(DPS efetivo × Vida Efetiva) × CP_SCALE.
//  A mesma conta vale para os inimigos (acts.ts → recommendedPower), então
//  Poder = Recomendado quer dizer: você e o inimigo levam o MESMO tempo para
//  se matar (TTK igual). DPS × VidaEf é invariante ao tempo de luta.
// ---------------------------------------------------------------------
/** Escala: personagem novo (Nv 1) ≈ 85–110 de Poder. */
export const CP_SCALE = 1.2;
/** Segundos de luta usados para converter regeneração/roubo de vida em vida efetiva. */
const CP_WINDOW = 10;

export interface CombatProfile { dps: number; ehp: number; cp: number }

export function combatProfile(save: PlayerSaveState, st: Stats = computePlayerStats(save)): CombatProfile {
  const cls = CLASSES[save.classId];
  const dmg = cls.damageType === 'physical' ? st.atk : st.matk;
  const critF = 1 + st.critChance * (st.critMult - 1);
  const cdr = talent(save, 'cdr');
  // ataque básico (com buffs de habilidade convertidos em média) + habilidades de dano
  let speed = st.atkSpeed;
  let skills = 0;
  for (const k of cls.skills) {
    const cd = k.cooldown * (1 - cdr);
    if (k.kind === 'buff' && k.buff?.stat === 'atkSpeed') speed *= 1 + k.buff.pct * Math.min(1, k.buff.duration / cd);
    else if (k.kind !== 'buff') skills += (dmg * k.multiplier * (1 + talent(save, 'skillDmg')) * (k.guaranteedCrit ? st.critMult : critF)) / cd;
  }
  speed *= 1 + talent(save, 'frenzy') * 0.5; // Frenesi: ativo ~metade do tempo
  // pets: habilidades de dano viram DPS; curas viram vida efetiva; rajada vira velocidade
  let petDps = 0, petHeal = 0;
  for (const p of equippedPets(save)) {
    const pw = skillPower(p, petStar(save, p.id)) * (1 + petBoost(save));
    if (p.skill.kind === 'heal') petHeal += (st.maxHp * pw * CP_WINDOW) / p.skill.cooldown;
    else if (p.skill.kind === 'haste') speed *= 1 + pw * Math.min(1, 4 / p.skill.cooldown);
    else petDps += (dmg * pw * critF) / p.skill.cooldown;
  }
  const dps = (dmg * speed * critF * (1 + doubleHitChance(save)) + skills + petDps) * (1 + talent(save, 'execute') * 0.3) * (1 + talent(save, 'bossDmg') * 0.5);
  // vida efetiva: vida ÷ fração de dano que passa pela defesa e pelas reduções
  const taken = playerMitigation(st.def) * (1 - Math.min(0.75, talent(save, 'block')));
  // cura conta no máximo 1 vida cheia por janela (senão o roubo de vida explode com o dano)
  const heal = Math.min(st.maxHp, st.maxHp * (st.hpRegen + speed * talent(save, 'leech')) * CP_WINDOW + petHeal);
  const ehp = (st.maxHp * (1 + talent(save, 'secondChance')) + heal) / (taken * (1 - talent(save, 'bossGuard') * 0.5));
  return { dps, ehp, cp: Math.round(Math.sqrt(dps * ehp) * CP_SCALE) };
}

/** Poder do personagem (stats reais: itens, atributos, perks, pets e promoções). */
export const computeCombatPower = (save: PlayerSaveState) => combatProfile(save).cp;
