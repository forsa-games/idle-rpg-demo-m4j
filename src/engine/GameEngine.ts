// =====================================================================
//  GameEngine — simulação 100% TypeScript, sem React/Three.
//  A UI chama as ações públicas; o renderer só LÊ `run`.
// =====================================================================
import { CLASSES } from '../data/classes';
import { actDef, actLevelAt, actProgress, checkpointCost, isPointUnlocked, maxUnlockedAct } from '../data/acts';
import { BIOME_BY_ID, biomeForAct } from '../data/biomes';
import { attrCost, AUTO_BUILD } from '../data/attributes';
import {
  AGGRO_RANGE, AUTO_RESTART_DELAY, BOSS_DROPS, BOSS_ENRAGE_AFTER, BOSS_ENRAGE_RAMP, CRAFT_COST, CRAFT_RARITY_UP_CHANCE, DROP_CHANCE, BOSS_CHARGE_CD, OFFLINE_MIN_AWAY, OFFLINE_RATE_WINDOW, OFFLINE_STAMINA_CAP, BOSS_XP_CAP_LEVELS, ELITE_DROP_CHANCE, XP_GAIN_MULT, inventoryCapacity, LEVEL_CAP,
  OUT_OF_COMBAT_REGEN, PACK_SPACING, RARITY_INFO, SIM_STEP, SPAWN_AHEAD, TOWN, VIP_BONUS,
} from '../data/constants';
import { COSMETIC_BY_ID, isUnlocked } from '../data/cosmetics';
import { SKILL_FX_TTL } from '../data/skillFx';
import { freeTalentPoints, hasSupreme, reqRank, salvageBonus, SUPREME, SUPREME_ID, supremeAvailable, talent, TALENT_BY_ID, talentRank, TREE_MAX_LEVEL } from '../data/talents';
import { SKIN_BY_ID } from '../data/skins';
import { ATK_SCALE_PER_LEVEL, HP_SCALE_PER_LEVEL } from '../data/monsters';
import { CHECKPOINTS, RARITIES } from '../types';
import type {
  ActDef, AttrKey, AutoTarget, IdleSettings, OfflineReport, BaseClassId, EndReason, BiomeId, EquipSlot, ItemType, FxEvent, Item, LogEntry, MonsterDef, MonsterEntity, PlayerSaveState,
  Rarity, RunState, SkillDef, Snapshot, StartPoint, Stats,
} from '../types';
import { canUse, CRAFT_TYPES, craftBaseFor, craftGold, generateItem, itemLevelAt, rollRarity, salvageRoll, upgradeCost } from './items';
import { chance, pick, rand, randInt } from './rng';
import { computePlayerStats, itemScore, mitigation } from './stats';

export function isSkinUnlocked(skinId: string, save: PlayerSaveState) {
  const skin = SKIN_BY_ID[skinId];
  return !!skin && isUnlocked(skin.unlock, save);
}

/** Asas/aura equipadas e ainda liberadas (ex.: VIP desligado esconde cosmético VIP). */
export function activeCosmetic(id: string | null | undefined, save: PlayerSaveState) {
  const c = id ? COSMETIC_BY_ID[id] : undefined;
  return c && isUnlocked(c.unlock, save) ? c : null;
}


/** Ponto mais longe da jornada (qualquer ato liberado) que o ouro paga — usado pela simulação. */
export function bestAffordablePoint(save: PlayerSaveState): { actId: number; start: StartPoint } {
  let best = { actId: 1, start: 0 as StartPoint };
  for (let n = 1; n <= maxUnlockedAct(save); n++) for (const p of [0, ...CHECKPOINTS] as StartPoint[]) {
    if (isPointUnlocked(save, n, p) && checkpointCost(n, p, save) <= save.gold) best = { actId: n, start: p };
  }
  return best;
}

/** Nível dos itens criados = maior nível de monstro já alcançado em qualquer ato. */
export function craftItemLevel(save: PlayerSaveState) {
  return Math.max(1, ...Object.values(save.acts).map((p) => itemLevelAt(actDef(p.actId), p.bestProgress)));
}

/** XP para o próximo nível: cresce rápido (Nv 50 e 100 são marcos difíceis). */
/** Nv 1→2 = 100 XP (antes 40) · Nv 10 ≈ 4.500 · Nv 50 ≈ 122 mil · Nv 99 ≈ 500 mil */
export const xpToNext = (level: number) => Math.floor(60 + 40 * Math.pow(level, 2.05));

export class GameEngine {
  save: PlayerSaveState;
  run: RunState;
  stats: Stats;
  log: LogEntry[] = [];
  private acc = 0;
  private enraged = false;
  private autoT = 0;
  private nextId = 1;
  /** durante o cálculo offline: sem log nem medição de ritmo */
  private quiet = false;
  /** como a última run terminou e onde (para a rota automática) */
  endReason: EndReason | null = null;
  private endAt = { actId: 1, pct: 0 };

  constructor(save: PlayerSaveState) {
    this.save = save;
    this.stats = computePlayerStats(save);
    if (save.run) {
      this.run = this.createRun(save.run.startPct, save.run.x, save.run.hp, biomeForAct(save.currentAct));
    } else {
      this.run = this.createRun(0);
      this.run.status = 'choosing'; // pede ao jogador de onde começar
    }
  }

  // ------------------------------------------------------------------
  //  Loop
  // ------------------------------------------------------------------
  update(realDt: number) {
    const st = this.run.status;
    if (st === 'dead' || st === 'cleared') {
      // modo idle: recomeça sozinho depois de uma pausa curta
      if (this.save.settings.autoRun) {
        this.autoT += Math.min(realDt, 0.25);
        if (this.autoT >= AUTO_RESTART_DELAY) this.autoRestart();
      }
      return;
    }
    if (st !== 'running') return;
    this.acc += Math.min(realDt, 0.25) * this.save.settings.speed;
    while (this.acc >= SIM_STEP && this.run.status === 'running') {
      this.step(SIM_STEP);
      this.acc -= SIM_STEP;
    }
    this.run.alpha = Math.min(1, this.acc / SIM_STEP);
  }

  /** Ato atual = número do ato + cenário sorteado desta run */
  get act(): ActDef {
    return actDef(this.save.currentAct);
  }

  get progress() {
    return Math.max(0, Math.min(100, (this.run.player.x / this.act.length) * 100));
  }

  private createRun(startPct: StartPoint, x?: number, hp?: number, biome: BiomeId = biomeForAct(this.save.currentAct)): RunState {
    this.enraged = false;
    // 0% começa dentro da cidade; checkpoints começam na posição exata
    const startX = x ?? (startPct === 0 ? TOWN.startX : (startPct / 100) * actDef(this.save.currentAct, biome).length);
    return {
      status: 'running',
      startPct,
      time: 0,
      player: {
        x: startX, z: 0, prevX: startX, prevZ: 0, hp: hp ?? this.stats.maxHp, maxHp: this.stats.maxHp, moving: true,
        attackCd: 0, skillCds: [1, 2.5], buffs: [], lastAttackAt: -9, lastHitAt: -9,
      },
      monsters: [],
      nextSpawnX: Math.max(startX + 8, 8), // nada nasce dentro da cidade
      bossSpawned: false,
      biome,
      fx: [],
      alpha: 0,
    };
  }

  private step(dt: number) {
    const run = this.run;
    const p = run.player;
    run.time += dt;
    p.prevX = p.x; p.prevZ = p.z;
    if (run.status === 'running') this.trackRate('secs', dt);
    for (const m of run.monsters) { m.prevX = m.x; m.prevZ = m.z; }

    p.buffs = p.buffs.filter((b) => b.until > run.time);
    this.stats = computePlayerStats(this.save, p.buffs);
    const st = this.stats;
    p.maxHp = st.maxHp;

    this.spawnAhead();

    // ---------- monstros ----------
    for (const m of run.monsters) {
      m.attackCd -= dt;
      m.specialCd -= dt;
      if (m.chargeCd !== undefined) m.chargeCd -= dt;
      const dist = m.x - p.x;
      if (Math.abs(dist) > AGGRO_RANGE + (m.isBoss ? 4 : 0)) continue;
      m.z += (m.laneZ * 0.4 - m.z) * Math.min(1, dt * 2);
      // tolerância: sem ela o monstro parava a 2.2000001 da distância 2.2 por arredondamento
      // e nunca atacava classes de longa distância (mago/arqueiro)
      const REACH_EPS = 0.05;
      if (dist > m.engageDist + REACH_EPS) {
        // chefe: Investida — salta até quem está longe (ninguém mata o chefe só de longe)
        if (m.isBoss && (m.chargeCd ?? 0) <= 0 && dist > m.engageDist + 1.5 && dist <= AGGRO_RANGE + 4) {
          this.bossCharge(m, st);
          continue;
        }
        m.x -= Math.min(m.def.speed * dt, dist - m.engageDist);
        // chefe: onda de choque à distância
        if (m.isBoss && m.specialCd <= 0 && dist <= 9) this.bossShockwave(m, st);
      } else if (m.attackCd <= 0) {
        this.monsterAttack(m, st);
      }
    }

    // ---------- player ----------
    p.attackCd -= dt;
    p.skillCds[0] -= dt;
    p.skillCds[1] -= dt;
    const cls = CLASSES[this.save.classId];
    const target = this.nearestTarget();
    const inRange = !!target && target.x - p.x <= cls.attackRange;

    if (inRange && target) {
      p.moving = false;
      p.hp = Math.min(p.maxHp, p.hp + st.hpRegen * this.regenMult() * dt);
      for (let i = 0; i < 2; i++) {
        if (p.skillCds[i] <= 0) {
          this.castSkill(cls.skills[i], target, st);
          p.skillCds[i] = cls.skills[i].cooldown * (1 - talent(this.save, 'cdr'));
          break;
        }
      }
      if (p.attackCd <= 0 && target.hp > 0) {
        this.dealDamage(target, 1, cls.damageType, st);
        // Ascensão Suprema — Ataque Duplo
        if (hasSupreme(this.save) && target.hp > 0 && chance(SUPREME.doubleHit)) {
          this.dealDamage(target, 1, cls.damageType, st);
          this.fx({ kind: 'text', x: target.x, z: target.z, y: target.def.height + 1.5, ttl: 0.7, color: '#fde047', text: 'DUPLO!', size: 0.9 });
        }
        p.attackCd = 1 / st.atkSpeed;
        p.lastAttackAt = run.time;
        if (cls.ranged) this.fx({ kind: 'projectile', x: p.x, z: p.z, toX: target.x, toZ: target.z, ttl: 0.18, color: cls.damageType === 'magic' ? '#a5b4fc' : '#fef08a' });
        else this.fx({ kind: 'slash', x: target.x, z: target.z, ttl: 0.15, color: '#ffffff' });
      }
    } else {
      p.moving = true;
      p.hp = Math.min(p.maxHp, p.hp + (st.hpRegen * this.regenMult() + p.maxHp * OUT_OF_COMBAT_REGEN) * dt);
      p.x = Math.min(this.act.length + 6, p.x + st.moveSpeed * dt); // arena do boss além dos 100%
    }

    // ---------- mortes ----------
    const dead = run.monsters.filter((m) => m.hp <= 0);
    if (dead.length) {
      run.monsters = run.monsters.filter((m) => m.hp > 0);
      dead.forEach((m) => this.onKill(m));
    }
    if (p.hp <= 0 && run.status === 'running') {
      p.hp = 0;
      run.status = 'dead';
      this.endReason = 'dead';
      this.endAt = { actId: this.save.currentAct, pct: this.progress };
      this.save.stats.deaths++;
      this.save.run = null;
      this.addLog(`Você caiu em ${this.progress.toFixed(0)}% do ${this.act.short}.`, '#f87171');
    }

    // ---------- checkpoints (grátis ao alcançar) ----------
    const prog = this.progress;
    const ap = actProgress(this.save);
    for (const cp of CHECKPOINTS) {
      if (prog >= cp && !ap.checkpointsUnlocked.includes(cp)) {
        ap.checkpointsUnlocked.push(cp);
        ap.checkpointsUnlocked.sort((a, b) => a - b);
        this.addLog(`Checkpoint ${cp}% desbloqueado!`, '#22d3ee');
        this.fx({ kind: 'text', x: p.x, z: 0, y: 3.2, ttl: 1.6, color: '#22d3ee', text: `CHECKPOINT ${cp}%`, size: 1.6 });
      }
    }
    ap.bestProgress = Math.max(ap.bestProgress, Math.floor(prog));
    if (this.save.run) { this.save.run.x = p.x; this.save.run.hp = p.hp; }

    run.fx = run.fx.filter((f) => run.time - f.t < f.ttl);
  }

  private nearestTarget(): MonsterEntity | null {
    const px = this.run.player.x;
    let best: MonsterEntity | null = null;
    for (const m of this.run.monsters) {
      if (m.hp <= 0 || m.x < px - 0.5) continue;
      if (!best || m.x < best.x) best = m;
    }
    return best;
  }

  // ------------------------------------------------------------------
  //  Spawns
  // ------------------------------------------------------------------
  private spawnAhead() {
    const run = this.run;
    const act = this.act;
    const bossX = act.length;
    while (run.nextSpawnX < run.player.x + SPAWN_AHEAD && run.nextSpawnX < bossX - 10) {
      const pct = (run.nextSpawnX / bossX) * 100;
      const pool = act.monsters.filter((m) => pct >= m.minPct && pct <= m.maxPct);
      const count = randInt(1, pct < 30 ? 2 : pct < 70 ? 3 : 4);
      for (let i = 0; i < count; i++) this.spawnMonster(pick(pool), run.nextSpawnX + i * 1.3, pct);
      // elite: 4% no começo do mapa → 11% perto do chefe
      const elites = act.elites.filter((m) => pct >= m.minPct);
      if (elites.length && chance(0.04 + (pct / 100) * 0.07)) {
        const e = pick(elites);
        this.spawnMonster(e, run.nextSpawnX + count * 1.3 + 0.6, pct, false, true);
        this.addLog(`⚠ Elite à frente: ${e.name}!`, '#fbbf24');
      }
      run.nextSpawnX += rand(...PACK_SPACING);
    }
    if (!run.bossSpawned && run.player.x >= bossX - SPAWN_AHEAD) {
      run.bossSpawned = true;
      this.spawnMonster(act.boss, bossX + 1.5, 100, true);
      this.addLog(`${act.bossName} desperta!`, '#fb7185');
    }
  }

  private spawnMonster(def: MonsterDef, x: number, pct: number, isBoss = false, isElite = false) {
    const level = actLevelAt(this.act, isBoss ? 100 : pct);
    const pw = this.act.power, bp = this.act.bossPower;
    // chefes escalam pelo número do ato; monstros pelo nível + dificuldade do ato
    const hpMul = isBoss ? bp.hp : (1 + (level - 1) * HP_SCALE_PER_LEVEL) * pw.hp;
    const atkMul = isBoss ? bp.atk : (1 + (level - 1) * ATK_SCALE_PER_LEVEL) * pw.atk;
    const defMul = isBoss ? bp.def : 1 + (level - 1) * 0.15;
    const laneZ = isBoss ? 0 : rand(-1.8, 1.8);
    this.run.monsters.push({
      id: this.nextId++, def, level, x, z: laneZ, laneZ, prevX: x, prevZ: laneZ,
      hp: def.hp * hpMul, maxHp: def.hp * hpMul, atk: def.atk * atkMul, armor: def.def * defMul,
      attackCd: rand(0.3, 1), specialCd: 5, chargeCd: isBoss ? 2 : undefined, engageDist: isBoss ? 2.2 : isElite ? 1.4 : rand(0.9, 1.9),
      isBoss, isElite, bornAt: this.run.time, lastAttackAt: -9, lastHitAt: -9,
    });
  }

  // ------------------------------------------------------------------
  //  Combate
  // ------------------------------------------------------------------
  private monsterAttack(m: MonsterEntity, st: Stats) {
    const p = this.run.player;
    let mult = 1;
    if (m.isBoss && m.specialCd <= 0) {
      mult = 1.7;
      m.specialCd = 6;
      this.fx({ kind: 'aoe', x: p.x, z: 0, radius: 3, ttl: 0.6, color: '#ef4444' });
      this.fx({ kind: 'text', x: m.x, z: 0, y: 4.2, ttl: 1.2, color: '#fb7185', text: 'GOLPE SÍSMICO!', size: 1.4 });
    }
    if (m.isBoss) {

    }
    m.lastAttackAt = this.run.time;
    m.attackCd = 1 / m.def.atkSpeed;
    this.takeHit(m, m.atk * mult, st);
  }

  /** Investida do chefe: aterrissa colado no jogador e causa um golpe. */
  private bossCharge(m: MonsterEntity, st: Stats) {
    const p = this.run.player;
    m.chargeCd = BOSS_CHARGE_CD;
    m.prevX = m.x;
    m.x = p.x + m.engageDist;
    m.lastAttackAt = this.run.time;
    m.attackCd = Math.max(m.attackCd, 0.8);
    this.fx({ kind: 'aoe', x: m.x, z: m.z, radius: 2.4, ttl: 0.5, color: '#f97316' });
    this.fx({ kind: 'text', x: m.x, z: 0, y: 4.4, ttl: 1.2, color: '#fdba74', text: 'INVESTIDA!', size: 1.4 });
    this.takeHit(m, m.atk * 1.2, st);
  }

  private bossShockwave(m: MonsterEntity, st: Stats) {
    const p = this.run.player;
    m.specialCd = 6;
    m.lastAttackAt = this.run.time;
    this.fx({ kind: 'aoe', x: p.x, z: 0, radius: 3, ttl: 0.6, color: '#ef4444' });
    this.fx({ kind: 'text', x: m.x, z: 0, y: 4.2, ttl: 1.2, color: '#fb7185', text: 'ONDA DE CHOQUE!', size: 1.4 });
    this.takeHit(m, m.atk * 1.8, st);
  }

  /** Dano recebido pelo jogador: bloqueio, reduções, espinhos e Segunda Chance. */
  private takeHit(m: MonsterEntity, raw: number, st: Stats) {
    const s = this.save;
    const p = this.run.player;
    if (chance(talent(s, 'block'))) {
      this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.3, ttl: 0.8, color: '#93c5fd', text: 'BLOQUEIO' });
      return;
    }
    if (m.isBoss) raw *= this.bossEnrage(m);
    let dmg = raw * mitigation(st.def) * rand(0.9, 1.1);
    dmg *= 1 - talent(s, 'dmgReduction');
    if (m.isBoss) dmg *= 1 - talent(s, 'bossGuard');
    if (hasSupreme(s) && p.hp < p.maxHp * SUPREME.lowHpThreshold) dmg *= 1 - SUPREME.lowHpDmgTaken; // Resiliência
    p.hp -= dmg;
    p.lastHitAt = this.run.time;
    this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.3, ttl: 0.8, color: '#f87171', text: `-${Math.round(dmg)}` });
    const thorns = talent(s, 'thorns');
    if (thorns > 0) { m.hp -= dmg * thorns; m.lastHitAt = this.run.time; }
    const second = talent(s, 'secondChance');
    if (p.hp <= 0 && second > 0 && !this.run.secondChanceUsed) {
      this.run.secondChanceUsed = true;
      p.hp = p.maxHp * second;
      this.fx({ kind: 'buff', x: p.x, z: p.z, ttl: 1, color: '#fde68a', size: 2 });
      this.fx({ kind: 'text', x: p.x, z: 0, y: 3.2, ttl: 1.6, color: '#fde68a', text: 'SEGUNDA CHANCE!', size: 1.5 });
      this.addLog('✨ Segunda Chance salvou você!', '#fde68a');
    }
  }

  /** Fúria do chefe: vale para golpe, onda de choque e investida. */
  private bossEnrage(m: MonsterEntity) {
    const over = this.run.time - m.bornAt - BOSS_ENRAGE_AFTER;
    if (over <= 0) return 1;
    if (!this.enraged) {
      this.enraged = true;
      this.addLog(`${m.def.name} está ENFURECIDO!`, '#ef4444');
      this.fx({ kind: 'text', x: m.x, z: 0, y: 4.6, ttl: 1.6, color: '#ef4444', text: 'ENFURECIDO!', size: 1.6 });
    }
    return 1 + over * BOSS_ENRAGE_RAMP;
  }

  /** Regeneração por segundo (Resiliência: +50% abaixo de 40% de vida). */
  private regenMult() {
    const p = this.run.player;
    return hasSupreme(this.save) && p.hp < p.maxHp * SUPREME.lowHpThreshold ? 1 + SUPREME.lowHpRegen : 1;
  }

  private dealDamage(m: MonsterEntity, mult: number, type: 'physical' | 'magic', st: Stats, forceCrit = false) {
    const crit = forceCrit || chance(st.critChance);
    let raw = (type === 'physical' ? st.atk : st.matk) * mult;
    if (crit) raw *= st.critMult;
    if (m.isBoss) raw *= 1 + talent(this.save, 'bossDmg');
    if (m.hp < m.maxHp * 0.3) raw *= 1 + talent(this.save, 'execute');
    const dmg = raw * mitigation(m.armor * (1 - talent(this.save, 'armorPen'))) * rand(0.9, 1.1);
    m.hp -= dmg;
    const leech = talent(this.save, 'leech');
    if (leech) { const p = this.run.player; p.hp = Math.min(p.maxHp, p.hp + dmg * leech); }
    m.lastHitAt = this.run.time;
    this.fx({
      kind: 'text', x: m.x, z: m.z, y: m.def.height + 0.9, ttl: 0.8,
      color: crit ? '#fde047' : '#ffffff', text: crit ? `${Math.round(dmg)}!` : `${Math.round(dmg)}`, size: crit ? 1.3 : 1,
    });
  }

  private castSkill(skill: SkillDef, target: MonsterEntity, st: Stats) {
    const p = this.run.player;
    p.lastAttackAt = this.run.time;
    this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.7, ttl: 0.9, color: skill.color, text: skill.name, size: 0.9 });
    // animação própria da habilidade (origem = jogador, alvo = monstro, raio da área)
    this.fx({ kind: 'skill', skillId: skill.id, x: p.x, z: p.z, toX: target.x, toZ: target.z, radius: skill.radius, ttl: SKILL_FX_TTL[skill.id] ?? 0.6, color: skill.color });
    if (skill.kind === 'strike') {
      this.dealDamage(target, skill.multiplier * (1 + talent(this.save, 'skillDmg')), skill.damageType, st, skill.guaranteedCrit);
    } else if (skill.kind === 'aoe') {
      const r = skill.radius ?? 2;
      for (const m of this.run.monsters) {
        if (Math.hypot(m.x - target.x, (m.z - target.z) * 0.5) <= r) this.dealDamage(m, skill.multiplier * (1 + talent(this.save, 'skillDmg')), skill.damageType, st);
      }
    } else if (skill.kind === 'buff' && skill.buff) {
      p.buffs.push({ stat: skill.buff.stat, pct: skill.buff.pct, until: this.run.time + skill.buff.duration });
    }
  }

  private onKill(m: MonsterEntity) {
    const s = this.save;
    const vip = s.settings.vip ? 1 + VIP_BONUS : 1;
    s.stats.kills++;
    this.fx({ kind: 'death', x: m.x, z: m.z, y: m.def.height / 2, ttl: 0.4, color: m.def.color, size: m.isBoss ? 3 : 1 });

    const reward = m.isBoss ? this.act.bossPower.reward : 1;
    const actGold = m.isBoss ? 1 : this.act.goldMult;
    let xp = Math.round(m.def.xp * (1 + (m.level - 1) * 0.3) * reward * vip * (1 + talent(s, 'xpPct')) * XP_GAIN_MULT);
    if (m.isBoss) xp = Math.min(xp, Math.round(xpToNext(s.level) * BOSS_XP_CAP_LEVELS));
    const gold = Math.round(m.def.gold * (1 + (m.level - 1) * 0.3) * rand(0.8, 1.2) * reward * actGold * vip * (1 + talent(s, 'goldPct') + (m.isBoss || m.isElite ? talent(s, 'eliteGold') : 0) + (hasSupreme(s) ? SUPREME.goldBonus : 0)));
    s.gold += gold;
    this.gainXp(xp);
    this.trackRate('gold', gold); this.trackRate('xp', xp); this.trackRate('kills', 1);

    const pct = this.progress;
    const act = this.act;
    const dropChance = DROP_CHANCE * (1 + talent(s, 'dropPct'));
    // elite: 50% de chance de 1 drop, sorteado na tabela do FIM do ato
    const drops = m.isBoss ? BOSS_DROPS + (chance(talent(s, 'bossExtraDrop')) ? 1 : 0) : m.isElite ? (chance(ELITE_DROP_CHANCE) ? 1 : 0) : chance(dropChance) ? 1 : 0;
    const rollPct = m.isElite ? 100 : pct;
    for (let i = 0; i < drops; i++) {
      let rarity = rollRarity(act, rollPct, m.isBoss);
      // Sorte Grande: rola 2x na MESMA tabela do ato e fica com a melhor (nunca passa do teto da tabela)
      if (chance(talent(s, 'luck'))) {
        const again = rollRarity(act, rollPct, m.isBoss);
        if (RARITIES.indexOf(again) > RARITIES.indexOf(rarity)) rarity = again;
      }
      // Ascensão Suprema — Fortuna: +1 raridade (nunca passa de Lendário)
      if (hasSupreme(s) && rarity !== 'legendary' && chance(SUPREME.rarityUp)) {
        rarity = RARITIES[RARITIES.indexOf(rarity) + 1];
        this.addLog('👑 Fortuna: o item subiu de raridade!', '#fde047');
      }
      this.lootItem(generateItem(rarity, itemLevelAt(act, m.isBoss ? 100 : pct), CLASSES[s.classId].base));
    }

    if (m.isElite) this.addLog(`★ Elite derrotado: ${m.def.name}!`, '#fbbf24');
    if (m.isBoss) {
      const ap = actProgress(s);
      const firstClear = ap.clears === 0;
      ap.cleared = true;
      ap.clears++;
      ap.bestProgress = 100;
      s.run = null;
      this.run.status = 'cleared';
      this.endReason = 'boss';
      this.endAt = { actId: act.id, pct: 100 };
      this.addLog(`${act.bossName} derrotado! ${act.short} concluído!`, '#fbbf24');
      if (firstClear) {
        { const nb = BIOME_BY_ID[biomeForAct(act.id + 1)]; this.addLog(`${actDef(act.id + 1).short} desbloqueado: ${nb.icon} ${nb.name}!`, '#c084fc'); }
      }
    }
  }

  private gainXp(amount: number) {
    const s = this.save;
    if (s.level >= LEVEL_CAP) return;
    s.xp += amount;
    while (s.level < LEVEL_CAP && s.xp >= xpToNext(s.level)) {
      s.xp -= xpToNext(s.level);
      s.level++;
      const p = this.run.player;
      this.stats = computePlayerStats(s, p.buffs);
      p.maxHp = this.stats.maxHp;
      p.hp = this.stats.maxHp;
      this.fx({ kind: 'text', x: p.x, z: 0, y: 3, ttl: 1.4, color: '#fbbf24', text: `NÍVEL ${s.level}!`, size: 1.6 });
      this.addLog(`Subiu para o nível ${s.level}!${s.level <= TREE_MAX_LEVEL ? ' +1 ponto de talento' : ''}`, '#fbbf24');
      if (s.level === 100) this.addLog('👑 NÍVEL 100! Ponto Supremo liberado (Personagem › Talentos)', '#fde047');
      const asc = CLASSES[s.classId];
      if (asc.ascendLevel && s.level === asc.ascendLevel) this.addLog('Ascensão disponível! (Personagem › Classe)', '#c084fc');
    }
  }

  /**
   * O item é melhor que o que você já tem para esse espaço (equipado OU esperando na mochila)?
   * Usado pelo auto-quebrar VIP para guardar só o melhor candidato de cada espaço.
   */
  isUpgrade(item: Item) {
    const s = this.save;
    if (!canUse(item, s.classId)) return false;
    let cur = item.type === 'ring'
      ? Math.min(itemScore(s.equipment.ring1, s.classId), itemScore(s.equipment.ring2, s.classId))
      : itemScore(s.equipment[item.type], s.classId);
    for (const it of s.inventory) {
      if (it.type === item.type && canUse(it, s.classId)) cur = Math.max(cur, itemScore(it, s.classId));
    }
    return itemScore(item, s.classId) > cur;
  }

  private lootItem(item: Item) {
    const s = this.save;
    if (!this.quiet) this.trackRate('drops', 1);
    const color = RARITY_INFO[item.rarity].color;
    s.stats.itemsLooted++;
    // VIP: auto-quebrar as raridades escolhidas (opcionalmente guardando o que for melhoria)
    const st = s.settings;
    if (st.vip && st.autoSalvage?.includes(item.rarity) && !(st.autoSalvageKeepUpgrades && this.isUpgrade(item))) {
      const n = salvageRoll(item, salvageBonus(s));
      s.materials[item.rarity] += n;
      this.addLog(`♻ Auto-quebrado: ${item.name} → +${n} material`, color);
      return;
    }
    if (s.inventory.length >= inventoryCapacity(s.settings.vip)) {
      s.materials[item.rarity] += salvageRoll(item, salvageBonus(s));
      this.addLog(`Mochila cheia: ${item.name} virou material`, color);
      return;
    }
    s.inventory.push(item);
    this.addLog(`Drop: ${item.name} [${RARITY_INFO[item.rarity].label}]`, color);
  }

  private fx(e: Omit<FxEvent, 'id' | 't'>) {
    if (this.run.fx.length > 160) return;
    this.run.fx.push({ ...e, id: this.nextId++, t: this.run.time });
  }

  private addLog(text: string, color: string) {
    if (this.quiet) return;
    this.log = [...this.log.slice(-7), { id: this.nextId++, text, color }];
  }

  // ------------------------------------------------------------------
  //  Ações públicas (chamadas pela UI via store)
  // ------------------------------------------------------------------
  /** Começa uma run. Início do ato é grátis; checkpoint custa ouro. Retorna false se não puder. */
  startRun(startPct: StartPoint, actId = this.save.currentAct, free = false): boolean {
    if (!isPointUnlocked(this.save, actId, startPct)) return false;
    const cost = free ? 0 : checkpointCost(actId, startPct, this.save);
    if (cost > this.save.gold) return false;
    this.save.gold -= cost;
    this.save.currentAct = actId;
    this.autoT = 0;
    this.endReason = null;
    this.stats = computePlayerStats(this.save);
    // cenário sorteado a cada run, nunca igual ao anterior
    // cenário fixo do ato: morrer e recomeçar o mesmo ato mantém o mesmo cenário
    const biome = biomeForAct(actId);
    this.save.lastBiome = biome;
    this.run = this.createRun(startPct, undefined, undefined, biome);
    this.save.run = { startPct, x: this.run.player.x, hp: this.run.player.hp, biome };
    const where = `${BIOME_BY_ID[biome].icon} ${BIOME_BY_ID[biome].name}, ${startPct === 0 ? `partindo de ${this.act.townName}` : `checkpoint ${startPct}%`}`;
    this.addLog(`${this.act.short}: ${where}${cost ? ` (−${cost} ouro)` : ''}`, cost ? '#fbbf24' : '#a1a1aa');
    return true;
  }

  /** Pausa e abre a escolha de checkpoint (botão "Reiniciar"). */
  requestRestart() {
    if (this.run.status === 'running') this.run.status = 'choosing';
  }

  cancelRestart() {
    if (this.run.status === 'choosing' && this.save.run) this.run.status = 'running';
  }

  private findItem(id: string): { item: Item; slot?: EquipSlot } | null {
    const inv = this.save.inventory.find((i) => i.id === id);
    if (inv) return { item: inv };
    for (const [slot, it] of Object.entries(this.save.equipment)) {
      if (it?.id === id) return { item: it, slot: slot as EquipSlot };
    }
    return null;
  }

  equip(itemId: string, forceSlot?: EquipSlot) {
    const s = this.save;
    const idx = s.inventory.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const item = s.inventory[idx];
    if (!canUse(item, s.classId)) return; // arma/mão secundária de outra classe
    let slot: EquipSlot;
    if (item.type === 'ring') {
      if (forceSlot === 'ring1' || forceSlot === 'ring2') slot = forceSlot;
      else if (!s.equipment.ring1) slot = 'ring1';
      else if (!s.equipment.ring2) slot = 'ring2';
      else slot = itemScore(s.equipment.ring1, s.classId) <= itemScore(s.equipment.ring2, s.classId) ? 'ring1' : 'ring2';
    } else slot = item.type;
    const old = s.equipment[slot];
    s.equipment[slot] = item;
    s.inventory.splice(idx, 1);
    if (old) s.inventory.push(old);
    this.refreshStats();
  }

  unequip(slot: EquipSlot) {
    const s = this.save;
    const it = s.equipment[slot];
    if (!it || s.inventory.length >= inventoryCapacity(s.settings.vip)) return;
    s.equipment[slot] = null;
    s.inventory.push(it);
    this.refreshStats();
  }

  autoEquip() {
    const s = this.save;
    const sorted = s.inventory.filter((it) => canUse(it, s.classId)).sort((a, b) => itemScore(b, s.classId) - itemScore(a, s.classId));
    for (const it of sorted) {
      if (!s.inventory.includes(it)) continue;
      const slots: EquipSlot[] = it.type === 'ring' ? ['ring1', 'ring2'] : [it.type];
      const weakest = slots.reduce((w, sl) => (itemScore(s.equipment[sl], s.classId) < itemScore(s.equipment[w], s.classId) ? sl : w), slots[0]);
      if (itemScore(it, s.classId) > itemScore(s.equipment[weakest], s.classId)) this.equip(it.id, weakest);
    }
  }

  salvage(itemId: string) {
    const s = this.save;
    const idx = s.inventory.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const [item] = s.inventory.splice(idx, 1);
    s.materials[item.rarity] += salvageRoll(item, salvageBonus(s));
  }

  /** Quebra todos os itens da mochila até a raridade indicada (inclusive). */
  salvageUpTo(maxRarity: Rarity) {
    const limit = RARITIES.indexOf(maxRarity);
    for (const it of [...this.save.inventory]) {
      if (RARITIES.indexOf(it.rarity) <= limit) this.salvage(it.id);
    }
  }

  /**
   * Ferreiro: cria um item da raridade escolhida com TIPO SORTEADO
   * (arma/mão secundária sempre da sua classe). `type` só existe para testes.
   * Custo: CRAFT_COST materiais da mesma raridade + gold.
   */
  craft(rarity: Rarity, forceType?: ItemType): Item | null {
    const s = this.save;
    const ilvl = craftItemLevel(s);
    const gold = craftGold(rarity, ilvl, s);
    if (s.materials[rarity] < CRAFT_COST || s.gold < gold || s.inventory.length >= inventoryCapacity(s.settings.vip)) return null;
    s.materials[rarity] -= CRAFT_COST;
    s.gold -= gold;
    const type = forceType ?? pick(CRAFT_TYPES);
    // 5% de chance de sair 1 raridade acima (Lendário é o teto)
    const upgraded = rarity !== 'legendary' && chance(CRAFT_RARITY_UP_CHANCE);
    const finalRarity = upgraded ? RARITIES[RARITIES.indexOf(rarity) + 1] : rarity;
    const item = generateItem(finalRarity, ilvl, CLASSES[s.classId].base, { type, baseId: craftBaseFor(type, s.classId).id });
    s.inventory.push(item);
    if (upgraded) {
      this.addLog(`✨ SORTE NA FORJA! ${RARITY_INFO[rarity].label} virou ${RARITY_INFO[finalRarity].label}: ${item.name}`, RARITY_INFO[finalRarity].color);
      this.fx({ kind: 'text', x: this.run.player.x, z: 0, y: 3.4, ttl: 1.8, color: RARITY_INFO[finalRarity].color, text: `✨ ${RARITY_INFO[finalRarity].label.toUpperCase()}!`, size: 1.5 });
    } else {
      this.addLog(`Craft: ${item.name} [${RARITY_INFO[finalRarity].label}]`, RARITY_INFO[finalRarity].color);
    }
    return item;
  }

  upgrade(itemId: string) {
    const s = this.save;
    const found = this.findItem(itemId);
    if (!found) return;
    const cost = upgradeCost(found.item, s);
    if (!cost || s.gold < cost.gold || s.materials[found.item.rarity] < cost.mats) return;
    s.gold -= cost.gold;
    s.materials[found.item.rarity] -= cost.mats;
    found.item.upgrade++;
    this.refreshStats();
  }

  ascend() {
    const s = this.save;
    const cls = CLASSES[s.classId];
    if (!cls.ascendsTo || !cls.ascendLevel || s.level < cls.ascendLevel) return;
    s.classId = cls.ascendsTo;
    this.refreshStats(true);
    this.addLog(`Ascensão: agora você é ${CLASSES[s.classId].name}!`, '#c084fc');
    this.fx({ kind: 'buff', x: this.run.player.x, z: 0, ttl: 1.2, color: '#c084fc', size: 2 });
  }

  /** Liga/desliga uma raridade no auto-quebrar (VIP). */
  toggleAutoSalvage(r: Rarity) {
    const list = this.save.settings.autoSalvage ?? [];
    this.save.settings.autoSalvage = list.includes(r) ? list.filter((x) => x !== r) : [...list, r];
  }

  setSettings(patch: Partial<PlayerSaveState['settings']>) {
    Object.assign(this.save.settings, patch);
  }

  setSkin(skinId: string) {
    const skin = SKIN_BY_ID[skinId];
    const base = CLASSES[this.save.classId].base;
    if (!skin || skin.base !== base || !isSkinUnlocked(skinId, this.save)) return;
    this.save.skins[base] = skinId;
  }

  // ---------- atributos (comprados com ouro) ----------
  /** Compra até `n` pontos no atributo; para quando o ouro acabar. Retorna quantos comprou. */
  buyAttribute(attr: AttrKey, n = 1) {
    let bought = 0;
    for (let i = 0; i < n; i++) {
      const c = attrCost(this.save, attr, 1);
      if (c > this.save.gold) break;
      this.save.gold -= c;
      this.save.attributes[attr]++;
      bought++;
    }
    if (bought) this.refreshStats();
    return bought;
  }

  /** Compra automática pela build da classe gastando até `budget` de ouro (usado no simulador). */
  autoBuyAttributes(budget: number) {
    const build = AUTO_BUILD[CLASSES[this.save.classId].base];
    const total = Object.values(build).reduce((a, b) => a + (b ?? 0), 0);
    const reserve = this.save.gold - budget;
    for (;;) {
      // escolhe o atributo mais "atrasado" em relação ao peso desejado
      const spent = Object.keys(build).reduce((a, k) => a + this.save.attributes[k as AttrKey], 0) + 1;
      let best: AttrKey | null = null, gap = -Infinity;
      for (const [k, w] of Object.entries(build) as [AttrKey, number][]) {
        const g = (w / total) * spent - this.save.attributes[k];
        if (g > gap) { gap = g; best = k; }
      }
      if (!best || attrCost(this.save, best, 1) > this.save.gold - Math.max(0, reserve)) break;
      if (!this.buyAttribute(best, 1)) break;
    }
  }

  // ---------- progresso offline (stamina) ----------
  private trackRate(k: keyof PlayerSaveState['offline']['rate'], v: number) {
    if (this.quiet) return;
    const r = this.save.offline.rate;
    r[k] += v;
    if (r.secs > OFFLINE_RATE_WINDOW) {
      // janela deslizante: mantém só ~a última hora de jogo
      const f = OFFLINE_RATE_WINDOW / r.secs;
      r.secs *= f; r.gold *= f; r.xp *= f; r.kills *= f; r.drops *= f;
    }
  }

  /** Tempo real com o jogo aberto: acumula stamina (máx. 12 h) e marca a última presença. */
  tickOnline(realDt: number) {
    const o = this.save.offline;
    o.stamina = Math.min(OFFLINE_STAMINA_CAP, o.stamina + realDt);
    o.lastSeen = Date.now();
  }

  /**
   * Aba aberta mas em segundo plano (o navegador pausa o jogo): joga de verdade o tempo
   * perdido, em alta velocidade. Não gasta stamina — conta como tempo online.
   */
  advance(realSecs: number) {
    const STEP = 0.25; // mesmo limite por chamada do update normal
    let left = realSecs;
    while (left > 0) {
      const d = Math.min(STEP, left);
      this.update(d);
      left -= d;
    }
    this.tickOnline(realSecs);
  }

  /**
   * Converte tempo fora (aba FECHADA) em ganhos, pagando com stamina. Usa o ritmo da última hora de jogo
   * (ouro, XP, abates e drops por segundo) no ato atual. Devolve o relatório para a tela de boas-vindas.
   */
  applyOffline(awaySecs: number): OfflineReport | null {
    const s = this.save;
    const o = s.offline;
    o.lastSeen = Date.now();
    if (awaySecs < OFFLINE_MIN_AWAY) return null;
    const used = Math.min(awaySecs, o.stamina);
    const rep: OfflineReport = { away: awaySecs, used: 0, staminaLeft: o.stamina, gold: 0, xp: 0, levels: 0, kills: 0, items: {}, salvaged: 0, noRate: o.rate.secs < 60 };
    if (used < 1 || rep.noRate) return rep;
    o.stamina -= used;
    const k = used / o.rate.secs;
    const whole = (x: number) => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
    this.quiet = true;
    try {
      rep.gold = Math.round(o.rate.gold * k);
      rep.xp = Math.round(o.rate.xp * k);
      rep.kills = Math.round(o.rate.kills * k);
      s.gold += rep.gold;
      s.stats.kills += rep.kills;
      const lv0 = s.level;
      this.gainXp(rep.xp);
      rep.levels = s.level - lv0;
      // itens: mesmo ritmo de drops, sorteados nas tabelas do ato atual (mochila cheia → material)
      const act = this.act;
      const drops = Math.min(400, whole(o.rate.drops * k));
      const bag0 = s.inventory.length;
      for (let i = 0; i < drops; i++) {
        const pct = rand(0, 100);
        const r = rollRarity(act, pct, false);
        rep.items[r] = (rep.items[r] ?? 0) + 1;
        this.lootItem(generateItem(r, itemLevelAt(act, pct), CLASSES[s.classId].base));
      }
      rep.salvaged = drops - (s.inventory.length - bag0);
    } finally {
      this.quiet = false;
    }
    rep.used = used;
    rep.staminaLeft = o.stamina;
    this.refreshStats();
    this.addLog(`🌙 Offline: ${Math.round(used / 60)} min → +${rep.gold.toLocaleString('pt-BR')} ouro, +${rep.levels} nível(is)`, '#93c5fd');
    return rep;
  }

  // ---------- talentos ----------
  learnTalent(id: string) {
    const t = TALENT_BY_ID[id];
    const s = this.save;
    if (!t || freeTalentPoints(s) <= 0) return;
    const r = talentRank(s, id);
    if (r >= t.max) return;
    if (t.req && talentRank(s, t.req) < reqRank(t)) return;
    s.talents[id] = r + 1;
    this.refreshStats();
  }

  /** Ascensão Suprema: custa o Ponto Supremo do nível 100. */
  learnSupreme() {
    if (!supremeAvailable(this.save)) return;
    this.save.talents[SUPREME_ID] = 1;
    this.addLog('👑 Ascensão Suprema desperta!', '#fde047');
    this.fx({ kind: 'buff', x: this.run.player.x, z: 0, ttl: 1.4, color: '#fde047', size: 2.4 });
    this.refreshStats();
  }

  resetTalents() {
    this.save.talents = {};
    this.refreshStats();
  }

  setCosmetic(kind: 'wings' | 'aura', id: string | null) {
    if (id) {
      const c = COSMETIC_BY_ID[id];
      if (!c || c.kind !== kind || !isUnlocked(c.unlock, this.save)) return;
    }
    this.save[kind] = id;
  }

  // ---------- debug ----------
  /** Libera os atos até o V (marca I–IV como concluídos) e abre a escolha de ato. */
  debugUnlockActs() {
    for (let n = 1; n <= 4; n++) {
      const ap = actProgress(this.save, n);
      if (ap.clears === 0) { ap.clears = 1; ap.cleared = true; }
    }
    this.requestRestart();
  }

  debugUnlockSkins() {
    this.save.debugAllSkins = true;
  }
  debugChangeClass(base: BaseClassId) {
    this.save.classId = base;
    // tira o que a nova classe não pode usar (arma/mão secundária)
    for (const [slot, it] of Object.entries(this.save.equipment) as [EquipSlot, Item | null][]) {
      if (it && !canUse(it, base) && this.save.inventory.length < inventoryCapacity(this.save.settings.vip)) {
        this.save.equipment[slot] = null;
        this.save.inventory.push(it);
      }
    }
    this.autoEquip();
    this.refreshStats(true);
  }

  /**
   * Próxima parada (banner "Continuar" e modo Auto-continuar):
   * - venceu o chefe: ♾ Avançar → próximo ato (grátis) | 🔁 Farmar → mesmo ato do início (grátis);
   * - morreu: ↩ último checkpoint alcançado | 🏠 início do ato (pagos, exceto o Ato I);
   * - sem ouro → Ato I início (grátis).
   */
  nextTarget(): AutoTarget {
    const s = this.save;
    const idle = s.settings.idle ?? { onBoss: 'advance', onDeath: 'actStart' };
    const mk = (actId: number, start: StartPoint, kind: AutoTarget['kind'], free = false): AutoTarget =>
      ({ actId, start, kind, cost: free ? 0 : checkpointCost(actId, start, s) });
    const ok = (t: AutoTarget) => isPointUnlocked(s, t.actId, t.start) && t.cost <= s.gold;
    const at = this.endReason ? this.endAt.actId : s.currentAct;
    if (this.endReason === 'boss') {
      const t = idle.onBoss === 'advance' ? mk(at + 1, 0, 'next', true) : mk(at, 0, 'farm', true);
      if (ok(t)) return t;
    }
    if (this.endReason === 'dead' && idle.onDeath === 'checkpoint') {
      const cps = actProgress(s, at).checkpointsUnlocked.filter((c) => c <= this.endAt.pct);
      if (cps.length) {
        const t = mk(at, Math.max(...cps) as StartPoint, 'checkpoint');
        if (ok(t)) return t;
      }
    }
    const t = mk(at, 0, 'actStart');
    if (ok(t)) return t;
    // sem ouro: o ponto mais longe (até este ato) que o ouro ainda paga
    for (let n = at; n >= 1; n--) for (const p of [80, 60, 40, 20, 0] as StartPoint[]) {
      if (n === at && p > (this.endReason === 'dead' ? this.endAt.pct : 0)) continue;
      const f = mk(n, p, 'fallback');
      if (ok(f)) return f;
    }
    return mk(1, 0, 'fallback');
  }

  /** Vai para a próxima parada (automático ou pelo botão "Continuar"). */
  autoRestart() {
    const t = this.nextTarget();
    if (this.save.settings.autoEquipOnRestart) this.autoEquip();
    this.startRun(t.start, t.actId, t.kind === 'next' || t.kind === 'farm');
    const msg = { next: '♾ Avançando para o próximo ato', farm: '🔁 Farmando o ato de novo', checkpoint: '↩ De volta ao último checkpoint', actStart: '🏠 De volta ao início do ato', fallback: '🪙 Sem ouro: voltando ao ponto mais longe que dá pra pagar' }[t.kind];
    this.addLog(msg, '#86efac');
  }

  setIdle(patch: Partial<IdleSettings>) {
    this.save.settings.idle = { ...(this.save.settings.idle ?? { onBoss: 'advance', onDeath: 'actStart' }), ...patch };
  }
  debugLevelUp() {
    this.gainXp(xpToNext(this.save.level) - this.save.xp);
  }
  debugResources() {
    this.save.gold += 1000;
    for (const r of RARITIES) this.save.materials[r] += r === 'legendary' ? 5 : 10;
  }

  private refreshStats(heal = false) {
    const p = this.run.player;
    this.stats = computePlayerStats(this.save, p.buffs);
    p.maxHp = this.stats.maxHp;
    p.hp = heal ? p.maxHp : Math.min(p.hp, p.maxHp);
  }

  // ------------------------------------------------------------------
  //  Snapshot para a UI
  // ------------------------------------------------------------------
  snapshot(): Snapshot {
    const boss = this.run.monsters.find((m) => m.isBoss);
    return {
      save: structuredClone(this.save),
      status: this.run.status,
      hp: this.run.player.hp,
      maxHp: this.run.player.maxHp,
      progress: this.progress,
      stats: { ...this.stats },
      skillCds: [...this.run.player.skillCds] as [number, number],
      xpToNext: xpToNext(this.save.level),
      boss: boss ? { name: boss.def.name, hp: boss.hp, maxHp: boss.maxHp } : null,
      log: this.log,
      biome: this.run.biome,
      endReason: this.endReason,
      autoTarget: this.run.status === 'running' ? null : this.nextTarget(),
      autoRestartIn: (this.run.status === 'dead' || this.run.status === 'cleared') && this.save.settings.autoRun
        ? Math.max(0, AUTO_RESTART_DELAY - this.autoT) : null,
    };
  }
}
