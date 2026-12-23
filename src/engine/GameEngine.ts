// =====================================================================
//  GameEngine — simulação 100% TypeScript, sem React/Three.
//  A UI chama as ações públicas; o renderer só LÊ `run`.
// =====================================================================
import { CLASSES } from '../data/classes';
import { actDef, actLevelAt, actProgress, isActUnlocked, maxUnlockedAct, packMax, poolPctAt } from '../data/acts';
import { FIRST_CLEAR_K, RARITY_FROM } from '../data/acts';
import { farmGold, farmXp, KILL_GOLD, KILL_XP, SIM } from '../data/pace';
import { diffName, stageInfo, stageLabel, STAGES_PER_DIFF, TOTAL_STAGES } from '../data/stages';
import { BIOME_BY_ID, biomeForAct } from '../data/biomes';
import { attrCost, attrMaxAffordable, AUTO_BUILD, TRACK_BY_KEY, trackCostAt } from '../data/attributes';
import {
  AGGRO_RANGE, AUTO_RESTART_DELAY, BOSS_DROPS, BOSS_ENRAGE_AFTER, BOSS_ENRAGE_RAMP, OFFLINE_CAP_SECS, offlineRate, GRIT_MAX, gritMult, craftMats, craftsByMats, CRAFT_RARITY_UP_CHANCE, ACT_BOSS_DROP, DROP_CHANCE, ELITE_DROP_CHANCE, STAGE_BOSS_DROP, XP_GAIN_MULT, inventoryCapacity,
  OFFLINE_MIN_AWAY, OFFLINE_MIN_RATE, OFFLINE_RATE_WINDOW, OFFLINE_SIM_SECS,
  OUT_OF_COMBAT_REGEN, PACK_SPACING, RARITY_INFO, SIM_STEP, SPAWN_AHEAD, TOWN, VIP_BONUS,
} from '../data/constants';
import { PET_STYLE_BY_ID, shopOwned, VIP_FREE } from '../data/shop';
import type { ShopState } from '../services/shopService';
import { COSMETIC_BY_ID, isUnlocked, towerLooks } from '../data/cosmetics';
import { SKILL_FX_TTL } from '../data/skillFx';
import { modeOf } from '../data/modes';
import { canChallenge, nextPromotion, PROMO_TIME, PROMOTIONS, promotionMult, trialBoss } from '../data/promotions';
import { BAR_ATK_GROWTH, BAR_HP_GROWTH, barUnits, DAILY_ATTEMPTS, DAILY_BAR1_ATK, DAILY_BAR1_HP, DAILY_BOSSES, DAILY_TIME, dailyMins } from '../data/dailyBosses';
import type { DailyKind } from '../data/dailyBosses';
import { tierFor, wbAttemptMins, WB_ATTEMPTS_PER_DAY, WB_MILESTONES, WB_RESET_WEEKDAY, WB_TIERS, WB_TIME, wbBarAtk, wbBarHp, wbBossOf } from '../data/worldBoss';
import { GUILD_ACTIVITY_XP, GUILD_CHECKIN_XP, GUILD_CREATE_COST, GUILD_CREATE_LEVEL, GUILD_DONATE_GOLD_MINS, GUILD_DONATE_GOLD_XP, GUILD_DONATE_MATS_N, GUILD_DONATE_MATS_XP, GUILD_DONATIONS_PER_DAY, guildBonus } from '../data/guilds';
import { dayKey, weekKey } from '../data/time';
import { emptyPets, equippedPets, evolveCost, INVOKE_MINS, openPetSlots, PET_ELITE_CHANCE, PETS, petStarCap, PET_SLOT_LEVELS, PET_BY_BIOME, PET_BY_ID, PET_DROP_CHANCE, PET_HASTE_SECS, PET_MAX_STAR, petBonus, petStar, skillPower } from '../data/pets';
import { activeAwaken, allocatePerks, perkMaxed, AUTO_PERKS, COMBAT_SLOTS, CORE_LEVEL_STEP, emptyPerks, freeTalentPoints, openCombatSlots, PERK_BY_ID, perkRank, perkUnlocked, PERKS, petBoost, rankCost, salvageBonus, talent } from '../data/talents';
import type { TalentEffect } from '../data/talents';
import { SKIN_BY_ID } from '../data/skins';
import { monsterDefMul } from '../data/monsters';
import { RARITIES } from '../types';
import type {
  ActDef, AttrKey, AutoTarget, IdleSettings, BaseClassId, EndReason, BiomeId, EquipSlot, ItemType, FxEvent, Item, LogEntry, MonsterDef, MonsterEntity, OfflineReport, PlayerSaveState,
  GuildMembership, Rarity, RunState, SkillDef, Snapshot, StartPoint, Stats,
} from '../types';
import { canUse, canWear, CRAFT_TYPES, craftBaseFor, craftGold, generateItem, itemLevelAt, modernizeItem, rollRarity, salvageRoll, transferCost, upgradeCost } from './items';
import { chance, pick, rand, randInt } from './rng';
import { LOGIN_REWARDS, loginRarity, WELCOME_REWARDS, type LoginTrack } from '../data/dailyLogin';
import { TOWER_COLOR, towerBest, towerFloor, towerItemLevel, towerReward, towerTime } from '../data/tower';
import type { TowerFoe } from '../data/tower';
import { codexBonus, codexSetsAt } from '../data/codex';
import type { MarketOp } from '../types';
import { ITEM_BASE_BY_ID } from '../data/items';
import { asWorn, computeCombatPower, computePlayerStats, itemScore, mitigation, playerMitigation } from './stats';

export function isSkinUnlocked(skinId: string, save: PlayerSaveState) {
  const skin = SKIN_BY_ID[skinId];
  return !!skin && isUnlocked(skin, save);
}

/** Asas/aura equipadas e ainda liberadas (ex.: VIP desligado esconde cosmético VIP). */
export function activeCosmetic(id: string | null | undefined, save: PlayerSaveState) {
  const c = id ? COSMETIC_BY_ID[id] : undefined;
  return c && isUnlocked(c, save) ? c : null;
}



/** Nível dos itens criados = maior nível de monstro já alcançado em qualquer ato. */
export function craftItemLevel(save: PlayerSaveState) {
  return Math.max(1, ...Object.values(save.acts).map((p) => itemLevelAt(actDef(p.actId), p.bestProgress)));
}

/** A sorte da forja só dá uma raridade que já cai na sua fase mais avançada. */
export const craftUpUnlocked = (save: PlayerSaveState, r: Rarity) => maxUnlockedAct(save) >= RARITY_FROM[RARITIES[RARITIES.indexOf(r) + 1] ?? r];

/** XP para o próximo nível — a curva depende do modo de jogo (data/modes.ts). */
export const xpToNext = (level: number, save?: Pick<PlayerSaveState, 'mode'>) => modeOf(save ?? {}).xpToNext(level);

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
  /** run e estado salvo de antes da arena (promoção / boss diário / World Boss) — voltam ao terminar */
  private arenaReturn: { run: RunState; saveRun: PlayerSaveState['run'] } | null = null;
  /** XP de guilda gerado por atividade, esperando o serviço online buscar (store → onlineService) */
  guildActivity = 0;
  /** cache dos efeitos de perks/maestrias (zerado a cada passo da simulação) */
  private tc: Partial<Record<TalentEffect, number>> = {};
  private tal(e: TalentEffect) { return (this.tc[e] ??= talent(this.save, e)); }

  constructor(save: PlayerSaveState) {
    this.save = save;
    this.stats = computePlayerStats(save);
    if (save.run) {
      this.run = this.createRun(save.run.startPct, save.run.x, save.run.hp);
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

  /** Fase atual (fase global 1..400, com o cenário fixo do ato dela) */
  get act(): ActDef {
    return actDef(this.save.currentAct);
  }

  get progress() {
    return Math.max(0, Math.min(100, (this.run.player.x / this.act.length) * 100));
  }

  private createRun(startPct: StartPoint, x?: number, hp?: number, biome: BiomeId = this.act.biome): RunState {
    this.enraged = false;
    // a 1ª fase do ato sai da cidade; as outras já começam no portão (sem checkpoints)
    const startX = x ?? (this.act.stage === 1 ? TOWN.startX : 1);
    return {
      status: 'running',
      startPct,
      time: 0,
      player: {
        x: startX, z: 0, prevX: startX, prevZ: 0, hp: hp ?? this.stats.maxHp, maxHp: this.stats.maxHp, moving: true,
        attackCd: 0, skillCds: [1, 2.5], buffs: [], lastAttackAt: -9, lastHitAt: -9,
      },
      monsters: [],
      petCds: [1.5, 2.5, 3.5],
      nextSpawnX: Math.max(startX + 8, 8), // nada nasce dentro da cidade
      bossSpawned: false,
      biome,
      fx: [],
      alpha: 0,
    };
  }

  private step(dt: number) {
    this.tc = {};
    const run = this.run;
    const p = run.player;
    run.time += dt;
    if (run.status === 'running') this.trackRate('secs', dt);
    p.prevX = p.x; p.prevZ = p.z;
    for (const m of run.monsters) { m.prevX = m.x; m.prevZ = m.z; }

    p.buffs = p.buffs.filter((b) => b.until > run.time);
    this.stats = computePlayerStats(this.save, p.buffs);
    const st = this.stats;
    p.maxHp = st.maxHp;

    if (run.arena) {
      run.arena.left -= dt;
      if (run.arena.left <= 0) { this.endArena(false, 'O tempo acabou'); return; }
    } else this.spawnAhead();

    // ---------- monstros ----------
    for (const m of run.monsters) {
      m.attackCd -= dt;
      m.specialCd -= dt;
      const dist = m.x - p.x;
      if (Math.abs(dist) > AGGRO_RANGE + (m.isBoss ? 4 : 0)) continue;
      m.z += (m.laneZ * 0.4 - m.z) * Math.min(1, dt * 2);
      // tolerância: sem ela o monstro parava a 2.2000001 da distância 2.2 por arredondamento
      // e nunca atacava classes de longa distância (mago/arqueiro)
      const REACH_EPS = 0.05;
      if (dist > m.engageDist + REACH_EPS) {
        m.x -= Math.min(m.def.speed * dt, dist - m.engageDist);
        // chefe: onda de choque à distância (classes de longe também precisam aguentar o chefe)
        if (m.isBoss && m.specialCd <= 0 && dist <= 9) this.bossShockwave(m, st);
      } else if (m.attackCd <= 0) {
        this.monsterAttack(m, st);
      }
    }

    // ---------- player ----------
    p.attackCd -= dt;
    p.skillCds[0] -= dt;
    p.skillCds[1] -= dt;
    for (let i = 0; i < run.petCds.length; i++) run.petCds[i] -= dt;
    const cls = CLASSES[this.save.classId];
    const target = this.nearestTarget();
    const inRange = !!target && target.x - p.x <= cls.attackRange;

    if (inRange && target) {
      p.moving = false;
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * st.hpRegen * dt); // regeneração: % da vida por segundo
      for (let i = 0; i < 2; i++) {
        if (p.skillCds[i] <= 0) {
          this.castSkill(cls.skills[i], target, st);
          p.skillCds[i] = cls.skills[i].cooldown * (1 - this.tal('cdr'));
          break;
        }
      }
      this.petsAct(target, st);
      if (p.attackCd <= 0 && target.hp > 0) {
        this.dealDamage(target, 1, cls.damageType, st);
        this.vampHeal();
        // perk Frenesi: a cada 8 acertos no MESMO alvo (vale em chefes/arenas)
        const hs = run.hitStreak && run.hitStreak.id === target.id ? run.hitStreak : (run.hitStreak = { id: target.id, n: 0 });
        if (++hs.n >= 8) { hs.n = 0; this.frenzy(); }
        // perk Ataque Duplo
        if (target.hp > 0 && chance(this.tal('doubleHit'))) {
          this.dealDamage(target, 1, cls.damageType, st);
          this.vampHeal();
          this.fx({ kind: 'text', x: target.x, z: target.z, y: target.def.height + 1.5, ttl: 0.7, color: '#fde047', text: 'DUPLO!', size: 0.9 });
        }
        p.attackCd = 1 / st.atkSpeed;
        p.lastAttackAt = run.time;
        if (cls.ranged) this.fx({ kind: 'projectile', x: p.x, z: p.z, toX: target.x, toZ: target.z, ttl: 0.18, color: cls.damageType === 'magic' ? '#a5b4fc' : '#fef08a' });
        else this.fx({ kind: 'slash', x: target.x, z: target.z, ttl: 0.15, color: '#ffffff' });
      }
    } else {
      p.moving = true;
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (st.hpRegen + OUT_OF_COMBAT_REGEN) * dt);
      p.x = Math.min(this.act.length + 6, p.x + st.moveSpeed * dt); // arena do boss além dos 100%
    }

    // ---------- mortes ----------
    // vida infinita (boss diário / World Boss): barra zerada abre a próxima
    if (run.arena && run.arena.kind !== 'promo' && run.arena.kind !== 'tower') for (const m of run.monsters) if (m.isBoss && m.hp <= 0) this.breakBar(m);
    const dead = run.monsters.filter((m) => m.hp <= 0);
    if (dead.length) {
      run.monsters = run.monsters.filter((m) => m.hp > 0);
      dead.forEach((m) => this.onKill(m));
      if (this.run !== run) return; // a arena terminou e devolveu a run de antes
      if (run.arena?.kind === 'tower' && !run.monsters.length) {
        this.towerNext();
        if (this.run !== run) return;
      }
    }
    if (p.hp <= 0 && run.arena) { this.endArena(false, 'Você caiu'); return; }
    if (p.hp <= 0 && run.status === 'running') {
      p.hp = 0;
      run.status = 'dead';
      this.endReason = 'dead';
      this.endAt = { actId: this.save.currentAct, pct: this.progress };
      this.save.stats.deaths++;
      this.save.run = null;
      if ((this.save.grit ?? 0) < GRIT_MAX) {
        this.save.grit = (this.save.grit ?? 0) + 1;
        this.addLog(`💪 Determinação +${Math.round((gritMult(this.save.grit) - 1) * 100)}% (até avançar)`, '#fca5a5');
        this.refreshStats();
      }
      this.addLog(`Você caiu em ${this.progress.toFixed(0)}% da fase ${this.act.short}.`, '#f87171');
    }

    const ap = actProgress(this.save);
    ap.bestProgress = Math.max(ap.bestProgress, Math.floor(this.progress));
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
    // fase 10: só o chefe do ato
    while (!act.isActBoss && run.nextSpawnX < run.player.x + SPAWN_AHEAD && run.nextSpawnX < bossX - 10) {
      const pct = (run.nextSpawnX / bossX) * 100;
      const pp = poolPctAt(act, pct);
      const inPool = act.monsters.filter((m) => pp >= m.minPct && pp <= m.maxPct);
      const pool = inPool.length ? inPool : act.monsters;
      const count = randInt(1, packMax(act));
      for (let i = 0; i < count; i++) this.spawnMonster(pick(pool), run.nextSpawnX + i * 1.3, pct);
      // elite: 4% no começo do ato → 11% nas últimas fases
      const elites = act.elites.filter((m) => pp >= m.minPct);
      if (elites.length && chance(0.04 + (pp / 100) * 0.07)) {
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
    // a força vem da fase (data/pace.ts → CURVE)
    const hpMul = isBoss ? bp.hp : pw.hp;
    const atkMul = isBoss ? bp.atk : pw.atk;
    const defMul = isBoss ? bp.def : monsterDefMul(level);
    const laneZ = isBoss ? 0 : rand(-1.8, 1.8);
    this.run.monsters.push({
      id: this.nextId++, def, level, x, z: laneZ, laneZ, prevX: x, prevZ: laneZ,
      hp: def.hp * hpMul, maxHp: def.hp * hpMul, atk: def.atk * atkMul, armor: def.def * defMul,
      attackCd: rand(0.3, 1), specialCd: 5, engageDist: isBoss ? 2.2 : isElite ? 1.4 : rand(0.9, 1.9),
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
      const over = this.run.time - m.bornAt - BOSS_ENRAGE_AFTER;
      if (over > 0) {
        mult *= 1 + over * BOSS_ENRAGE_RAMP;
        if (!this.enraged) { this.enraged = true; this.addLog(`${m.def.name} está ENFURECIDO!`, '#ef4444'); }
      }
    }
    m.lastAttackAt = this.run.time;
    m.attackCd = 1 / m.def.atkSpeed;
    this.takeHit(m, m.atk * mult, st);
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
  /** Frenesi: +X% Vel. Ataque por 4 s (6 s no Despertar I) ao abater ou a cada 8 acertos no mesmo alvo. */
  private frenzy() {
    const v = this.tal('frenzy');
    if (v <= 0) return;
    const p = this.run.player;
    const had = p.buffs.some((b) => b.src === 'frenzy' && b.until > this.run.time);
    p.buffs = p.buffs.filter((b) => b.src !== 'frenzy');
    p.buffs.push({ stat: 'atkSpeed', pct: v, until: this.run.time + (activeAwaken(this.save, 'frenzy') >= 1 ? 6 : 4), src: 'frenzy' });
    if (!had) this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.9, ttl: 0.8, color: '#fb923c', text: 'FRENESI', size: 0.8 });
  }

  /** Avançou (checkpoint novo / 1ª conclusão do ato): a Determinação zera. */
  private resetGrit() {
    if (!this.save.grit) return;
    this.save.grit = 0;
    this.refreshStats();
  }

  /** Vampirismo: cada ataque básico que acerta cura % da VIDA MÁXIMA (não do dano — dano alto não vira cura infinita). */
  private vampHeal() {
    const v = this.tal('leech');
    if (v <= 0) return;
    const p = this.run.player;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * v);
  }

  /** Bastião: devolve % da DEF como dano a quem bateu. */
  private thorns(m: MonsterEntity, st: Stats) {
    const k = this.tal('thorns');
    if (k <= 0 || m.hp <= 0) return;
    const dmg = st.def * k * mitigation(m.armor);
    if (this.run.arena) this.run.arena.damage += Math.min(dmg, Math.max(0, m.hp));
    m.hp -= dmg;
    m.lastHitAt = this.run.time;
  }

  private takeHit(m: MonsterEntity, raw: number, st: Stats) {
    const p = this.run.player;
    if ((this.run.invulnUntil ?? 0) > this.run.time) return; // Segunda Chance: invulnerável
    // perk Bastião: bloqueio + espinhos (dano = % da DEF)
    if (chance(this.tal('block'))) {
      this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.3, ttl: 0.7, color: '#93c5fd', text: 'BLOQUEIO', size: 0.9 });
      this.thorns(m, st);
      return;
    }
    let dmg = raw * playerMitigation(st.def) * rand(0.9, 1.1);
    if (m.isBoss || m.isElite) dmg *= 1 - this.tal('bossGuard');
    p.hp -= dmg;
    this.thorns(m, st);
    p.lastHitAt = this.run.time;
    this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.3, ttl: 0.8, color: '#f87171', text: `-${Math.round(dmg)}` });
    const second = this.tal('secondChance');
    const uses = activeAwaken(this.save, 'second') >= 2 ? 2 : 1;
    if (p.hp <= 0 && second > 0 && (this.run.secondChanceUsed ?? 0) < uses) {
      this.run.secondChanceUsed = (this.run.secondChanceUsed ?? 0) + 1;
      p.hp = p.maxHp * second;
      this.run.invulnUntil = this.run.time + 1.5;
      p.buffs = p.buffs.filter((b) => b.src !== 'second');
      p.buffs.push({ stat: 'atk', pct: 0.3, until: this.run.time + 5, src: 'second' }, { stat: 'matk', pct: 0.3, until: this.run.time + 5, src: 'second' });
      this.fx({ kind: 'buff', x: p.x, z: p.z, ttl: 1, color: '#fde68a', size: 2 });
      this.fx({ kind: 'text', x: p.x, z: 0, y: 3.2, ttl: 1.6, color: '#fde68a', text: 'SEGUNDA CHANCE!', size: 1.5 });
      this.addLog('✨ Segunda Chance salvou você!', '#fde68a');
    }
  }


  private dealDamage(m: MonsterEntity, mult: number, type: 'physical' | 'magic', st: Stats, forceCrit = false) {
    const crit = forceCrit || chance(st.critChance);
    let raw = (type === 'physical' ? st.atk : st.matk) * mult;
    if (crit) raw *= st.critMult;
    if (m.isBoss || m.isElite) raw *= 1 + this.tal('bossDmg') + guildBonus(this.save, 'bossDmg');
    let ex = m.hp < m.maxHp * (activeAwaken(this.save, 'executor') >= 1 ? 0.4 : 0.3) ? this.tal('execute') : 0;
    // Executor: contra o mesmo chefe, acumula a cada 5 s de luta ou barra (máx. 10)
    const ramp = m.isBoss ? this.tal('executeRamp') : 0;
    if (ramp) ex += ramp * Math.min(10, Math.floor((this.run.time - m.bornAt) / 5) + (this.run.arena ? this.run.arena.bar - 1 : 0));
    if (ex) raw *= 1 + ex;
    const dmg = raw * mitigation(m.armor) * rand(0.9, 1.1);
    if (this.run.arena) this.run.arena.damage += Math.min(dmg, Math.max(0, m.hp));
    m.hp -= dmg;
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
      this.dealDamage(target, skill.multiplier * (1 + this.tal('skillDmg')), skill.damageType, st, skill.guaranteedCrit);
    } else if (skill.kind === 'aoe') {
      const r = skill.radius ?? 2;
      for (const m of this.run.monsters) {
        if (Math.hypot(m.x - target.x, (m.z - target.z) * 0.5) <= r) this.dealDamage(m, skill.multiplier * (1 + this.tal('skillDmg')), skill.damageType, st);
      }
    } else if (skill.kind === 'buff' && skill.buff) {
      p.buffs.push({ stat: skill.buff.stat, pct: skill.buff.pct, until: this.run.time + skill.buff.duration });
    }
  }

  private onKill(m: MonsterEntity) {
    if (this.run.arena) {
      if (m.isBoss && this.run.arena.kind === 'promo') this.endArena(true);
      else if (this.run.arena.kind === 'tower') this.fx({ kind: 'death', x: m.x, z: m.z, y: m.def.height / 2, ttl: 0.4, color: m.def.color, size: m.isBoss ? 3 : 1 });
      return;
    }
    const s = this.save;
    const vip = s.settings.vip ? 1 + VIP_BONUS : 1;
    s.stats.kills++;
    this.fx({ kind: 'death', x: m.x, z: m.z, y: m.def.height / 2, ttl: 0.4, color: m.def.color, size: m.isBoss ? 3 : 1 });

    const act = this.act;
    const pct = this.progress;
    const actBoss = m.isBoss && act.isActBoss;
    const firstWin = m.isBoss && actProgress(s).clears === 0;
    const k = SIM.k; // sempre 1 no jogo (acelerador do simulador)
    // chefe: poucos múltiplos de um monstro comum; a 1ª vitória contra o chefe do ato paga FIRST_CLEAR_K vezes
    const first = actBoss && firstWin ? FIRST_CLEAR_K : 1;
    const xp = Math.round(k * KILL_XP * m.def.xp * act.xpMult * (m.isBoss ? act.bossPower.xpReward * first : 1) * vip * (1 + petBonus(s, 'xp') + guildBonus(s, 'xp') + this.tal('xpPct') + codexBonus(s).xp) * XP_GAIN_MULT);
    const gold = Math.round(k * KILL_GOLD * m.def.gold * act.goldMult * rand(0.8, 1.2) * (m.isBoss ? act.bossPower.reward * first : 1) * vip * (1 + petBonus(s, 'gold') + guildBonus(s, 'gold') + this.tal('goldPct') + codexBonus(s).gold));
    s.gold += gold;
    this.gainXp(xp);
    this.trackRate('gold', gold); this.trackRate('xp', xp); this.trackRate('kills', 1);

    // itens: chefes e elites rolam na tabela do FIM da fase; o chefe do ato tem a tabela dele e garante itens na 1ª vitória
    const base = k * (m.isBoss ? (actBoss ? ACT_BOSS_DROP : STAGE_BOSS_DROP) : m.isElite ? ELITE_DROP_CHANCE : DROP_CHANCE);
    const n = m.isBoss && firstWin ? (actBoss ? BOSS_DROPS : 1) : Math.floor(base) + (chance(base - Math.floor(base)) ? 1 : 0);
    const drops = n + (m.isBoss && n > 0 && chance(this.tal('bossExtraDrop')) ? 1 : 0);
    const rollPct = m.isElite || m.isBoss ? 100 : pct;
    for (let i = 0; i < drops; i++) {
      // a tabela especial do chefe do ato vale só na 1ª vitória: refazer a luta curta não pode render mais que a jornada
      const special = actBoss && firstWin;
      let rarity = rollRarity(act, rollPct, special);
      // Sorte Grande: rola 2x na MESMA tabela do ato e fica com a melhor (nunca passa do teto da tabela)
      let boost = 0;
      if (chance(this.tal('luck'))) {
        const again = rollRarity(act, rollPct, special);
        if (RARITIES.indexOf(again) > RARITIES.indexOf(rarity)) rarity = again;
        boost = 1; // e sobe 1 Tier nos status
        this.fx({ kind: 'text', x: m.x, z: m.z, y: m.def.height + 2, ttl: 1, color: '#4ade80', text: 'SORTE!', size: 0.9 });
      }
      this.lootItem(generateItem(rarity, itemLevelAt(act, m.isBoss ? 100 : pct), CLASSES[s.classId].base, { tierBoost: boost }));
    }

    // perk Frenesi: cada abate renova +X% de velocidade de ataque por 4 s
    this.frenzy();
    if (m.isElite) {
      this.addLog(`★ Elite derrotado: ${m.def.name}!`, '#fbbf24');
      const ep = PET_BY_BIOME[this.act.biome];
      if (ep && chance(PET_ELITE_CHANCE * k)) this.givePet(ep.id);
    }
    if (m.isBoss) {
      const ap = actProgress(s);
      const firstClear = ap.clears === 0;
      ap.cleared = true;
      ap.clears++;
      ap.bestProgress = 100;
      if (firstClear) this.resetGrit();
      if (firstClear && act.isActBoss) this.addLog('🔷 +1 Núcleo de Perk (1ª conclusão do ato)', '#7dd3fc');
      s.run = null;
      this.run.status = 'cleared';
      this.endReason = 'boss';
      this.endAt = { actId: act.id, pct: 100 };
      this.addLog(act.isActBoss ? `${act.bossName} derrotado! Ato concluído (${stageLabel(act.id)})!` : `${act.bossName} derrotado! Fase ${act.short} concluída!`, '#fbbf24');
      // pet do cenário: garantido na 1ª vitória contra o CHEFE DO ATO (repetido = +1 estrela); o 1º pet vem já no 1º chefe
      const pet = PET_BY_BIOME[act.biome];
      const none = Object.keys(s.pets?.owned ?? {}).length === 0;
      if (pet && (none || (act.isActBoss && (firstClear || chance(PET_DROP_CHANCE * k))))) this.givePet(pet.id);
      if (firstClear && act.id < TOTAL_STAGES) {
        const nx = stageInfo(act.id + 1);
        if (act.id % STAGES_PER_DIFF === 0) this.addLog(`🔓 Dificuldade ${diffName(nx.diff)} liberada!`, '#f43f5e');
        else if (act.isActBoss) { const nb = actDef(act.id + 1).biome; this.addLog(`Ato liberado: ${BIOME_BY_ID[nb].icon} ${BIOME_BY_ID[nb].name}!`, '#c084fc'); }
      }
    }
  }

  private gainXp(amount: number) {
    const s = this.save;
    const cap = modeOf(s).levelCap;
    if (s.level >= cap) return;
    s.xp += amount;
    while (s.level < cap && s.xp >= xpToNext(s.level, s)) {
      s.xp -= xpToNext(s.level, s);
      s.level++;
      const p = this.run.player;
      this.stats = computePlayerStats(s, p.buffs);
      p.maxHp = this.stats.maxHp;
      p.hp = this.stats.maxHp;
      this.fx({ kind: 'text', x: p.x, z: 0, y: 3, ttl: 1.4, color: '#fbbf24', text: `NÍVEL ${s.level}!`, size: 1.6 });
      this.addLog(`Subiu para o nível ${s.level}!`, '#fbbf24');
      for (const pk of PERKS) if (pk.unlock.level === s.level && perkUnlocked(s, pk)) this.addLog(`🌟 Perk liberado: ${pk.icon} ${pk.name}`, '#fde047');
      if (COMBAT_SLOTS.some((u) => u.level === s.level && !u.promo && !u.act) && s.level > 1) this.addLog(`🌟 Novo slot de perk liberado! (menu Perks)`, '#fde047');
      if (s.level % CORE_LEVEL_STEP === 0) this.addLog(`🔷 +1 Núcleo de Perk (Nv ${s.level})`, '#7dd3fc');
      if (PET_SLOT_LEVELS.includes(s.level)) { this.addLog('🐾 Novo slot de pet liberado! (menu Pets)', '#86efac'); this.autoPets(); }
      const asc = CLASSES[s.classId];
      if (asc.ascendLevel && s.level === asc.ascendLevel) this.addLog('Ascensão disponível! (menu Classe)', '#c084fc');
    }
  }

  /**
   * O item é melhor que o que você já tem para esse espaço (equipado OU esperando na mochila)?
   * Usado pelo auto-quebrar VIP para guardar só o melhor candidato de cada espaço.
   */
  isUpgrade(item: Item) {
    const s = this.save;
    if (!canUse(item, s.classId)) return false;
    const { ring1, ring2 } = s.equipment;
    const cur = item.type !== 'ring' ? s.equipment[item.type] : itemScore(ring1, s.classId) <= itemScore(ring2, s.classId) ? ring1 : ring2;
    // todos comparados com o upgrade do equipado, que passa para quem entrar no lugar
    const val = (it: Item | null) => (it ? itemScore(asWorn(it, cur), s.classId) : 0);
    let best = val(cur);
    for (const it of s.inventory) if (it.type === item.type && canWear(it, s)) best = Math.max(best, val(it));
    return val(item) > best;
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
    if (s.inventory.length >= inventoryCapacity(s)) {
      s.materials[item.rarity] += salvageRoll(item, salvageBonus(s));
      this.addLog(`Mochila cheia: ${item.name} virou material`, color);
      return;
    }
    s.inventory.push(item);
    this.addLog(`Drop: ${item.name} [${RARITY_INFO[item.rarity].label}]`, color);
    this.autoEquipIfOn();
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
  /** Começa uma run na fase global `g` (qualquer fase liberada, sem custo). Retorna false se não puder. */
  startRun(g = this.save.currentAct): boolean {
    const actId = g;
    if (!isActUnlocked(this.save, actId)) return false;
    const startPct: StartPoint = 0;
    this.arenaReturn = null; // viajar no meio de uma arena abandona a arena
    this.save.currentAct = actId;
    this.autoT = 0;
    this.endReason = null;
    this.stats = computePlayerStats(this.save);
    // cenário fixo do ato (1..10) da fase
    const biome = actDef(actId).biome;
    this.save.lastBiome = biome;
    this.run = this.createRun(startPct, undefined, undefined, biome);
    this.save.run = { startPct, x: this.run.player.x, hp: this.run.player.hp, biome };
    this.addLog(`${stageLabel(actId)} — ${BIOME_BY_ID[biome].icon} ${BIOME_BY_ID[biome].name}${this.act.isActBoss ? ' · CHEFE DO ATO' : ''}`, '#a1a1aa');
    return true;
  }

  /** Pausa e abre a escolha de fase (botão "Viajar"); também vale no aviso de vitória/queda. */
  requestRestart() {
    this.run.status = 'choosing';
  }

  /** Fecha a escolha: volta à run; se ela já tinha acabado, segue para a próxima parada. */
  cancelRestart() {
    if (this.run.status !== 'choosing') return;
    if (this.save.run || this.run.arena) this.run.status = 'running';
    else this.autoRestart();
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
    if (!canWear(item, s)) return; // de outra classe, ou de uma fase bem à frente da sua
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
    // os upgrades do item antigo passam para o novo (o antigo volta a +0), se o ouro der
    const cost = transferCost(old, item);
    if (old && cost > 0 && s.gold >= cost) {
      s.gold -= cost;
      item.upgrade = old.upgrade;
      old.upgrade = 0;
      this.addLog(`⬆ ${item.name} herdou +${item.upgrade} (${cost.toLocaleString('pt-BR')} de ouro)`, '#fde047');
    }
    this.refreshStats();
  }

  unequip(slot: EquipSlot) {
    const s = this.save;
    const it = s.equipment[slot];
    if (!it || s.inventory.length >= inventoryCapacity(s)) return;
    s.equipment[slot] = null;
    s.inventory.push(it);
    this.refreshStats();
  }

  /** Equipa os melhores itens da mochila. Retorna os itens que entraram no equipamento. */
  autoEquip(): Item[] {
    const s = this.save;
    const equipped: Item[] = [];
    // quanto o item vale no lugar de `cur`: com os upgrades dele, se der para pagar a passagem
    const worn = (it: Item, cur: Item | null) => itemScore(transferCost(cur, it) <= s.gold ? asWorn(it, cur) : it, s.classId);
    const best = (it: Item) => itemScore(asWorn(it, it.type === 'ring' ? s.equipment.ring1 : s.equipment[it.type]), s.classId);
    const sorted = s.inventory.filter((it) => canWear(it, s)).sort((a, b) => best(b) - best(a));
    for (const it of sorted) {
      if (!s.inventory.includes(it)) continue;
      const slots: EquipSlot[] = it.type === 'ring' ? ['ring1', 'ring2'] : [it.type];
      const weakest = slots.reduce((w, sl) => (itemScore(s.equipment[sl], s.classId) < itemScore(s.equipment[w], s.classId) ? sl : w), slots[0]);
      if (worn(it, s.equipment[weakest]) > itemScore(s.equipment[weakest], s.classId)) {
        this.equip(it.id, weakest);
        equipped.push(it);
      }
    }
    return equipped;
  }

  /** "Sempre auto-equipar" ligado: equipa na hora o que for melhor (drop, craft, upgrade, ascensão). */
  private autoEquipIfOn() {
    if (!this.save.settings.autoEquipAlways) return;
    for (const it of this.autoEquip()) this.addLog(`🛡 Auto-equipado: ${it.name}`, RARITY_INFO[it.rarity].color);
  }

  salvage(itemId: string) {
    const s = this.save;
    const idx = s.inventory.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const [item] = s.inventory.splice(idx, 1);
    s.materials[item.rarity] += salvageRoll(item, salvageBonus(s));
  }

  /** Mercado: tira do save o que a ação usa e anota a ação (devolve false se faltar algo). */
  marketHold(op: MarketOp): boolean {
    const s = this.save;
    const idx = op.item ? s.inventory.findIndex((i) => i.id === op.item!.id) : -1;
    if (op.item && idx < 0) return false;
    if (op.gold && s.gold < op.gold) return false;
    if (op.mats && s.materials[op.mats.rarity] < op.mats.n) return false;
    if (op.item) s.inventory.splice(idx, 1);
    if (op.gold) s.gold -= op.gold;
    if (op.mats) s.materials[op.mats.rarity] -= op.mats.n;
    (s.market ??= { ops: [] }).ops.push(op);
    return true;
  }

  /** Mercado: o servidor respondeu. Recusada = devolve o que saiu; coleta = entrega as linhas. */
  marketSettle(id: string, ok: boolean, rows?: { gold: number; item: Item | null; rarity: Rarity | null; qty: number }[]) {
    const s = this.save;
    const op = s.market?.ops.find((o) => o.id === id);
    if (!op) return; // já resolvida
    s.market!.ops = s.market!.ops.filter((o) => o.id !== id);
    if (!ok) {
      if (op.item) s.inventory.push(op.item);
      if (op.gold) s.gold += op.gold;
      if (op.mats) s.materials[op.mats.rarity] += op.mats.n;
      return;
    }
    for (const r of rows ?? []) {
      if (r.gold > 0) { s.gold += r.gold; this.addLog(`🪙 Mercado: +${r.gold.toLocaleString('pt-BR')} ouro`, '#fde047'); }
      else if (r.item) {
        if (s.inventory.some((i) => i.id === r.item!.id)) continue;
        s.inventory.push(modernizeItem({ ...r.item, name: ITEM_BASE_BY_ID[r.item.baseId]?.name ?? r.item.name }));
        this.addLog(`📦 Mercado: ${r.item.name}`, RARITY_INFO[r.item.rarity].color);
      } else if (r.rarity && r.qty > 0) {
        s.materials[r.rarity] += r.qty;
        this.addLog(`📦 Mercado: +${r.qty} material ${RARITY_INFO[r.rarity].label}`, RARITY_INFO[r.rarity].color);
      }
    }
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
   * Custo: materiais em cascata (craftMats: a própria raridade + as de baixo) + gold.
   */
  craft(rarity: Rarity, forceType?: ItemType): Item | null {
    const s = this.save;
    const ilvl = craftItemLevel(s);
    const gold = craftGold(rarity, ilvl, s);
    if (maxUnlockedAct(s) < RARITY_FROM[rarity] || craftsByMats(s.materials, rarity) < 1 || s.gold < gold || s.inventory.length >= inventoryCapacity(s)) return null;
    for (const c of craftMats(rarity)) s.materials[c.rarity] -= c.n;
    s.gold -= gold;
    const type = forceType ?? pick(CRAFT_TYPES);
    // sorte do ferreiro: 2% de chance de o item sair 1 raridade acima (a mais alta não sobe)
    const lucky = rarity !== RARITIES[RARITIES.length - 1] && craftUpUnlocked(s, rarity) && chance(CRAFT_RARITY_UP_CHANCE);
    const outRarity = lucky ? RARITIES[RARITIES.indexOf(rarity) + 1] : rarity;
    const item = generateItem(outRarity, ilvl, CLASSES[s.classId].base, { type, baseId: craftBaseFor(type, s.classId).id });
    s.inventory.push(item);
    const info = RARITY_INFO[outRarity];
    if (lucky) {
      this.addLog(`✨ Sorte do ferreiro! ${item.name} saiu ${info.label}!`, info.color);
      this.fx({ kind: 'text', x: this.run.player.x, z: 0, y: 3.2, ttl: 1.6, color: info.color, text: `CRAFT ${info.label.toUpperCase()}!`, size: 1.5 });
    } else this.addLog(`Craft: ${item.name} [${info.label}]`, info.color);
    this.autoEquipIfOn();
    return item;
  }

  /** Forja em lote: cria itens da raridade até acabar material, ouro ou espaço na mochila. */
  craftAll(rarity: Rarity): Item[] {
    const made: Item[] = [];
    for (let guard = 0; guard < 1000; guard++) {
      const it = this.craft(rarity);
      if (!it) break;
      made.push(it);
    }
    if (made.length > 1) this.addLog(`🔨 Forjados ${made.length} itens ${RARITY_INFO[rarity].label}`, RARITY_INFO[rarity].color);
    return made;
  }

  upgrade(itemId: string) {
    const s = this.save;
    const found = this.findItem(itemId);
    if (!found) return;
    const cost = upgradeCost(found.item, s);
    if (!cost || s.gold < cost.gold || s.materials[cost.rarity] < cost.mats) return;
    s.gold -= cost.gold;
    s.materials[cost.rarity] -= cost.mats;
    found.item.upgrade++;
    this.refreshStats();
    if (!found.slot) this.autoEquipIfOn();
  }

  ascend() {
    const s = this.save;
    const cls = CLASSES[s.classId];
    if (!cls.ascendsTo || !cls.ascendLevel || s.level < cls.ascendLevel) return;
    s.classId = cls.ascendsTo;
    this.refreshStats(true);
    this.autoEquipIfOn();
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
    if (patch.autoEquipAlways) this.autoEquipIfOn(); // ao ligar, já equipa o melhor da mochila
  }

  setSkin(skinId: string) {
    const skin = SKIN_BY_ID[skinId];
    const base = CLASSES[this.save.classId].base;
    if (!skin || skin.base !== base || !isSkinUnlocked(skinId, this.save)) return;
    this.save.skins[base] = skinId;
  }

  // ---------- treino com ouro (7 trilhas) ----------
  /** Compra até `n` níveis na trilha (para quando o ouro acabar). Retorna quantos comprou. */
  buyAttribute(attr: AttrKey, n = 1) {
    const { k } = attrMaxAffordable(this.save, attr);
    const buy = Math.min(n, k);
    if (buy <= 0) return 0;
    this.save.gold -= attrCost(this.save, attr, buy);
    this.save.attributes[attr] = (this.save.attributes[attr] ?? 0) + buy;
    this.refreshStats();
    return buy;
  }

  /** Compra automática gastando até `budget`: sempre a trilha com menor custo ÷ peso da classe. */
  autoBuyAttributes(budget: number) {
    const build = AUTO_BUILD[CLASSES[this.save.classId].base];
    let left = Math.min(budget, this.save.gold);
    const lv = { ...this.save.attributes };
    for (let guard = 0; guard < 20000; guard++) {
      let best: AttrKey | null = null, bestScore = Infinity;
      for (const [k, w] of Object.entries(build) as [AttrKey, number][]) {
        const t = TRACK_BY_KEY[k];
        if (t.max !== undefined && (lv[k] ?? 0) >= t.max) continue;
        const sc = trackCostAt(k, lv[k] ?? 0) / w;
        if (sc < bestScore) { bestScore = sc; best = k; }
      }
      if (!best) break;
      const c = trackCostAt(best, lv[best] ?? 0);
      if (c > left) break;
      left -= c; this.save.gold -= c; lv[best] = (lv[best] ?? 0) + 1;
    }
    this.save.attributes = lv;
    this.refreshStats();
  }

  // ---------- progresso offline (ouro + XP a 50%, até 12 h) ----------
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

  /** Tempo real com o jogo aberto: marca a última presença (base do cálculo offline). */
  tickOnline(realDt: number) {
    const o = this.save.offline;
    o.lastSeen = Date.now();
    if (realDt > 0) this.save.playSecs = (this.save.playSecs ?? 0) + realDt;
  }

  /**
   * Aba aberta mas em segundo plano (o navegador pausa o jogo): joga de verdade o tempo
   * perdido, em alta velocidade. Conta como tempo online (não é offline).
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
   * Garante um ritmo para o offline render desde o primeiro segundo: quem ainda não jogou
   * o bastante tem o ritmo estimado por uma cópia do personagem jogando alguns minutos.
   */
  ensureRate() {
    if (this.save.offline.rate.secs >= OFFLINE_MIN_RATE) return;
    const copy = JSON.parse(JSON.stringify(this.save)) as PlayerSaveState;
    copy.settings.autoRun = true;
    const sim = new GameEngine(copy);
    if (sim.run.status !== 'running') sim.startRun();
    for (let t = 0; t < OFFLINE_SIM_SECS; t += 0.25) sim.update(0.25);
    if (copy.offline.rate.secs > 0) this.save.offline.rate = copy.offline.rate;
  }

  /** Ouro e XP que `secs` segundos offline rendem (50% do ritmo; VIP 75%; até 12 h). */
  offlineGain(secs: number) {
    const r = this.save.offline.rate;
    const used = Math.max(0, Math.min(secs, OFFLINE_CAP_SECS));
    const k = r.secs > 0 ? (used / r.secs) * offlineRate(!!this.save.settings.vip) : 0;
    return { used, gold: Math.round(r.gold * k), xp: Math.round(r.xp * k) };
  }

  /**
   * Tempo offline (jogo fechado ou modo offline ligado pelo botão): rende ouro e XP.
   * Não avança fases, não derrota chefes/elites, não dá itens nem pets —
   * isso fica para quem joga com o jogo aberto.
   */
  applyOffline(awaySecs: number, minAway = OFFLINE_MIN_AWAY): OfflineReport | null {
    const s = this.save;
    s.offline.lastSeen = Date.now();
    if (awaySecs < minAway) return null;
    this.ensureRate();
    const { used, gold, xp } = this.offlineGain(awaySecs);
    const rep: OfflineReport = { away: awaySecs, used, staminaLeft: 0, gold, xp, levels: 0, kills: 0, items: {}, salvaged: 0 };
    this.quiet = true;
    try {
      s.gold += gold;
      const lv0 = s.level;
      this.gainXp(xp);
      rep.levels = s.level - lv0;
    } finally {
      this.quiet = false;
    }
    this.refreshStats();
    this.addLog(`🌙 Offline: ${Math.round(used / 60)} min (${Math.round(offlineRate(!!s.settings.vip) * 100)}% do ritmo) → +${gold.toLocaleString('pt-BR')} ouro, +${rep.levels} nível(is)`, '#93c5fd');
    return rep;
  }

  // ---------- arenas cronometradas (promoção · bosses diários · World Boss) ----------
  /** Guarda a run atual e abre uma arena só com o chefe. */
  private openArena(arena: RunState['arena'] & {}, boss: { def: MonsterDef; hp: number; atk: number; armor: number; level: number } | null, biome: BiomeId) {
    const s = this.save;
    // Torre subindo direto: já está numa arena e a run de antes continua guardada
    if (!this.run.arena) this.arenaReturn = { run: this.run, saveRun: s.run };
    s.run = null; // recarregar a página no meio da arena volta para a escolha de ponto
    this.stats = computePlayerStats(s);
    const run = this.createRun(0, 20, this.stats.maxHp, biome);
    const x = run.player.x + 7;
    if (boss) run.monsters.push({
      id: this.nextId++, def: boss.def, level: boss.level, x, z: 0, laneZ: 0, prevX: x, prevZ: 0,
      hp: boss.hp, maxHp: boss.hp, atk: boss.atk, armor: boss.armor, attackCd: 1, specialCd: 5, engageDist: 2.2,
      isBoss: true, isElite: false, bornAt: 0, lastAttackAt: -9, lastHitAt: -9,
    });
    run.bossSpawned = true;
    run.nextSpawnX = Infinity;
    run.arena = arena;
    this.run = run;
  }

  /** Começa o desafio da próxima promoção. */
  startPromotionTrial() {
    const s = this.save;
    const promo = nextPromotion(s);
    if (!promo || !canChallenge(s) || this.run.arena) return false;
    const b = trialBoss(promo);
    this.openArena({ kind: 'promo', rank: promo.rank, left: PROMO_TIME, bar: 1, damage: 0 }, b, biomeForAct(promo.act));
    this.addLog(`${promo.icon} Desafio de Promoção (${promo.name}): derrote ${b.def.name} em ${PROMO_TIME}s!`, promo.color);
    this.fx({ kind: 'text', x: this.run.player.x + 3, z: 0, y: 4, ttl: 2, color: promo.color, text: `PROMOÇÃO ${promo.name.toUpperCase()}: ${PROMO_TIME}s!`, size: 1.6 });
    return true;
  }

  // ---------- Torre Infinita (data/tower.ts) ----------
  /** Desafia o próximo andar (o seguinte ao maior vencido). */
  startTower() {
    if (this.run.arena) return false;
    this.openTowerFloor(towerBest(this.save) + 1);
    return true;
  }
  private openTowerFloor(floor: number) {
    const f = towerFloor(floor), secs = towerTime(floor);
    this.openArena({ kind: 'tower', floor, wave: 1, left: secs, bar: 1, damage: 0 }, null, f.biome);
    this.spawnTowerWave(f.waves[0]);
    this.addLog(`🗼 Torre, andar ${floor}: ${f.boss ? f.waves[0][0].def.name : `${f.waves.length} ondas`} em ${secs}s`, TOWER_COLOR);
    this.fx({ kind: 'text', x: this.run.player.x + 3, z: 0, y: 4, ttl: 1.6, color: TOWER_COLOR, text: f.boss ? `ANDAR ${floor}: CHEFE!` : `ANDAR ${floor}`, size: 1.6 });
  }
  private spawnTowerWave(foes: TowerFoe[]) {
    const run = this.run;
    foes.forEach((f, i) => {
      const x = run.player.x + 7 + i * 1.3, laneZ = f.boss ? 0 : rand(-1.8, 1.8);
      run.monsters.push({
        id: this.nextId++, def: f.def, level: f.level, x, z: laneZ, laneZ, prevX: x, prevZ: laneZ,
        hp: f.hp, maxHp: f.hp, atk: f.atk, armor: f.armor, attackCd: f.boss ? 1 : rand(0.3, 1), specialCd: 5,
        engageDist: f.boss ? 2.2 : f.elite ? 1.4 : rand(0.9, 1.9),
        isBoss: f.boss, isElite: f.elite, bornAt: run.time, lastAttackAt: -9, lastHitAt: -9,
      });
    });
  }
  /** Onda limpa: chama a próxima ou, na última, vence o andar. */
  private towerNext() {
    const ar = this.run.arena!;
    const f = towerFloor(ar.floor!);
    if (ar.wave! < f.waves.length) { ar.wave!++; this.spawnTowerWave(f.waves[ar.wave! - 1]); return; }
    const floor = ar.floor!;
    this.towerGrant(floor);
    if (this.save.tower.auto) this.openTowerFloor(floor + 1);
    else this.endArena(true);
  }
  /** Recompensa da 1ª vitória do andar. */
  private towerGrant(floor: number) {
    const s = this.save;
    if (floor <= towerBest(s)) return;
    const before = codexBonus(s).done;
    s.tower.best = floor;
    const r = towerReward(floor);
    const got: string[] = [];
    if (r.gold) { s.gold += r.gold; got.push(`+${r.gold.toLocaleString('pt-BR')} ouro`); }
    if (r.mats) { s.materials[r.mats.rarity] += r.mats.n; got.push(`+${r.mats.n} material ${RARITY_INFO[r.mats.rarity].label}`); }
    if (r.item) {
      // nunca abaixo do nível em que você já joga; entra mesmo com a mochila cheia
      const it = generateItem(r.item, Math.max(towerItemLevel(floor), craftItemLevel(s)), CLASSES[s.classId].base);
      s.inventory.push(it);
      got.push(`${it.name} (${RARITY_INFO[r.item].label})`);
    }
    if (r.cores) got.push(`+${r.cores} Núcleo${r.cores > 1 ? 's' : ''} de Perk`);
    if (r.xp) got.push(`+${r.xp.toLocaleString('pt-BR')} XP`);
    this.addLog(`🗼 Andar ${floor} vencido! ${got.join(' · ')}`, '#fde047');
    const pet = r.pet && PET_BY_BIOME[r.pet];
    // pet já no teto de estrelas: vira material no lugar
    if (pet && !this.givePet(pet.id)) { s.materials.epic += 10; this.addLog(`🐾 ${pet.name} já está no máximo: +10 material Épico`, pet.color); }
    for (const c of towerLooks(floor, CLASSES[s.classId].base)) this.addLog(`👘 Visual liberado: ${c.name}! (menu Visual)`, '#f0abfc');
    if (codexBonus(s).done > before) for (const set of codexSetsAt(floor)) this.addLog(`📖 Conjunto completo no Códex: ${set.name}!`, '#f0abfc');
    if (r.xp) this.gainXp(r.xp);
    if (r.item) this.autoEquipIfOn();
    this.refreshStats();
  }

  /** Zera o contador diário se o dia (Brasília) virou. */
  private rollDaily() {
    const s = this.save;
    const today = dayKey();
    if (s.daily.day !== today) s.daily = { ...s.daily, day: today, used: { gold: 0, xp: 0 }, best: { gold: 0, xp: 0 } };
    const g = s.guild;
    if (g && g.day !== today) Object.assign(g, { day: today, checkedIn: false, donatedGold: 0, donatedMats: 0 });
  }

  /** Semana do World Boss: se virou, guarda a semana anterior para o fechamento (o ranking é do serviço). */
  rollWorldBossWeek() {
    const s = this.save;
    const wk = weekKey(WB_RESET_WEEKDAY);
    const today = dayKey();
    if (s.worldBoss.week !== wk) {
      if (s.worldBoss.damage > 0) this.closedWeek = { week: s.worldBoss.week, damage: s.worldBoss.damage, bars: s.worldBoss.bars };
      s.worldBoss = { ...s.worldBoss, week: wk, day: today, usedToday: 0, damage: 0, bars: 0, bestBars: 0, attempts: 0, milestones: 0 };
    }
    if (s.worldBoss.day !== today) { s.worldBoss.day = today; s.worldBoss.usedToday = 0; }
  }
  /** semana encerrada esperando o fechamento (qualquer consulta pode virar a semana; só a sincronização consome) */
  private closedWeek: { week: string; damage: number; bars: number } | null = null;
  takeClosedWeek() {
    this.rollWorldBossWeek();
    const c = this.closedWeek;
    this.closedWeek = null;
    return c;
  }

  /** Tentativas restantes hoje. */
  dailyLeft(kind: DailyKind) { this.rollDaily(); return DAILY_ATTEMPTS - this.save.daily.used[kind]; }
  worldBossLeft() { this.rollWorldBossWeek(); return WB_ATTEMPTS_PER_DAY - this.save.worldBoss.usedToday; }

  /** Ouro / XP de `mins` minutos de farm na sua fase mais avançada (base das recompensas e dos custos que acompanham a progressão). */
  goldFor(mins: number) { return farmGold(maxUnlockedAct(this.save), mins); }
  xpFor(mins: number) { return farmXp(maxUnlockedAct(this.save), mins); }

  /** Boss Diário (Ouro ou XP): 60 s, vida infinita; gasta 1 tentativa. */
  startDailyBoss(kind: DailyKind) {
    const s = this.save;
    if (this.run.arena || this.dailyLeft(kind) <= 0) return false;
    s.daily.used[kind]++;
    const def = DAILY_BOSSES[kind];
    const a = actDef(maxUnlockedAct(s));
    const bp = a.refBoss;
    const look = BIOME_BY_ID[def.biome].boss;
    const bossDef = { ...look, id: `daily_${kind}`, name: def.name, color: def.color };
    const hp = look.hp * bp.hp * DAILY_BAR1_HP;
    this.openArena({ kind: kind === 'gold' ? 'dailyGold' : 'dailyXp', left: DAILY_TIME, bar: 1, damage: 0 },
      { def: bossDef, hp, atk: look.atk * bp.atk * DAILY_BAR1_ATK, armor: look.def * bp.def, level: a.levelRange[1] }, def.biome);
    this.addLog(`${def.icon} Boss Diário: ${def.name} — tire o máximo de barras em ${DAILY_TIME}s!`, def.color);
    this.fx({ kind: 'text', x: this.run.player.x + 3, z: 0, y: 4, ttl: 2, color: def.color, text: `${def.name.toUpperCase()}: ${DAILY_TIME}s!`, size: 1.5 });
    return true;
  }

  /** World Boss da semana: 60 s, vida infinita, 1ª barra igual para todos; 2 tentativas por dia. */
  startWorldBoss() {
    const s = this.save;
    if (this.run.arena || this.worldBossLeft() <= 0) return false;
    s.worldBoss.usedToday++;
    const wb = wbBossOf(s.worldBoss.week);
    const look = BIOME_BY_ID[wb.biome].boss;
    const bossDef = { ...look, id: `world_${wb.biome}`, name: wb.name, color: wb.color, spriteScale: (look.spriteScale ?? 1) * 1.3 };
    this.openArena({ kind: 'world', left: WB_TIME, bar: 1, damage: 0 }, { def: bossDef, hp: wbBarHp(1), atk: wbBarAtk(1), armor: 10, level: 1 }, wb.biome);
    this.addLog(`🌍 World Boss: ${wb.name}! ${WB_TIME}s — cada barra conta para o ranking da semana.`, wb.color);
    this.fx({ kind: 'text', x: this.run.player.x + 3, z: 0, y: 4, ttl: 2, color: wb.color, text: `WORLD BOSS: ${wb.name.toUpperCase()}!`, size: 1.5 });
    return true;
  }

  /** Barra zerada (vida infinita): abre a próxima, mais forte. */
  private breakBar(m: MonsterEntity) {
    const ar = this.run.arena!;
    ar.bar++;
    const world = ar.kind === 'world';
    const hp = world ? wbBarHp(ar.bar) : m.maxHp * BAR_HP_GROWTH;
    m.atk = world ? wbBarAtk(ar.bar) : m.atk * BAR_ATK_GROWTH;
    m.armor = world ? 10 * Math.pow(1.08, ar.bar - 1) : m.armor;
    m.hp = hp; m.maxHp = hp;
    this.fx({ kind: 'death', x: m.x, z: m.z, y: m.def.height / 2, ttl: 0.4, color: m.def.color, size: 2 });
    this.fx({ kind: 'text', x: m.x, z: m.z, y: m.def.height + 2, ttl: 1.2, color: '#fde047', text: `BARRA x${ar.bar}!`, size: 1.5 });
  }

  /** Fim da arena: entrega a recompensa e volta para a run de antes. */
  private endArena(win: boolean, why = '') {
    const ar = this.run.arena;
    if (!ar) return;
    const s = this.save;
    if (ar.kind === 'promo') {
      const promo = PROMOTIONS[(ar.rank ?? 1) - 1];
      if (win && promo) {
        s.promotionRank = Math.max(s.promotionRank ?? 0, ar.rank ?? 0);
        this.addLog(`${promo.icon} PROMOVIDO a ${promo.name}! ATQ e Vida ×${promotionMult(s.promotionRank).toFixed(2).replace('.', ',')} (permanente)`, promo.color);
        this.addLog('🔷 +2 Núcleos de Perk (promoção)', '#7dd3fc');
      } else if (promo) this.addLog(`${why} no desafio ${promo.name}. Sem punição: tente de novo quando quiser.`, '#fb923c');
    } else if (ar.kind === 'tower') {
      if (!win) this.addLog(`🗼 ${why} no andar ${ar.floor}. Sem punição: tente de novo quando quiser.`, '#fb923c');
    } else {
      // vida infinita: barras inteiras + fração da barra atual
      const boss = this.run.monsters.find((m) => m.isBoss);
      const partial = boss ? 1 - Math.max(0, boss.hp) / boss.maxHp : 0;
      const broken = ar.bar - 1;
      const units = barUnits(broken, partial);
      this.guildActivity += GUILD_ACTIVITY_XP;
      if (ar.kind === 'dailyGold' || ar.kind === 'dailyXp') {
        const kind: DailyKind = ar.kind === 'dailyGold' ? 'gold' : 'xp';
        s.daily.best[kind] = Math.max(s.daily.best[kind], broken + partial);
        s.daily.bestEver[kind] = Math.max(s.daily.bestEver[kind], broken + partial);
        const def = DAILY_BOSSES[kind];
        if (kind === 'gold') {
          const gold = Math.round(this.goldFor(dailyMins(units)) * (1 + guildBonus(s, 'gold')));
          s.gold += gold;
          this.addLog(`${def.icon} ${why}! ${broken} barra(s) + ${Math.round(partial * 100)}% → +${gold.toLocaleString('pt-BR')} de ouro`, def.color);
        } else {
          const xp = Math.round(this.xpFor(dailyMins(units)) * (1 + guildBonus(s, 'xp')));
          this.addLog(`${def.icon} ${why}! ${broken} barra(s) + ${Math.round(partial * 100)}% → +${xp.toLocaleString('pt-BR')} de XP`, def.color);
          this.gainXp(xp);
        }
      } else {
        const w = s.worldBoss;
        w.damage += ar.damage;
        w.bars += broken;
        w.bestBars = Math.max(w.bestBars, broken + partial);
        w.attempts++;
        const mins = wbAttemptMins(broken + partial);
        const gold = this.goldFor(mins), xp = this.xpFor(mins);
        s.gold += gold;
        this.addLog(`🌍 ${why}! World Boss: ${broken} barra(s), ${Math.round(ar.damage).toLocaleString('pt-BR')} de dano → +${gold.toLocaleString('pt-BR')} ouro, +${xp.toLocaleString('pt-BR')} XP`, '#7dd3fc');
        this.gainXp(xp);
        // marcos da semana (barras somadas)
        while (w.milestones < WB_MILESTONES.length && w.bars >= WB_MILESTONES[w.milestones].bars) {
          const ms = WB_MILESTONES[w.milestones];
          this.grantReward(ms.gold, ms.xp, ms.mats, `🏁 Marco do World Boss (${ms.bars} barras)`);
          w.milestones++;
        }
      }
    }
    const back = this.arenaReturn;
    this.arenaReturn = null;
    if (back) {
      this.run = back.run;
      s.run = back.saveRun;
      this.refreshStats();
      if (win && ar.kind === 'promo') {
        const promo = PROMOTIONS[(ar.rank ?? 1) - 1];
        this.fx({ kind: 'text', x: this.run.player.x, z: 0, y: 3.6, ttl: 2.2, color: promo?.color ?? '#fde047', text: `PROMOVIDO: ${promo?.name.toUpperCase()}!`, size: 1.6 });
      }
    } else {
      // sem run para voltar (ex.: veio de um save recarregado): abre a escolha de ponto
      this.run = this.createRun(0);
      this.run.status = 'choosing';
    }
  }

  /** Recompensa em minutos de farm (ouro e XP) e materiais. */
  private grantReward(goldMins: number, xpMins: number, mats: { rarity: Rarity; n: number }[], label: string) {
    const s = this.save;
    const gold = this.goldFor(goldMins), xp = this.xpFor(xpMins);
    s.gold += gold;
    for (const m of mats) s.materials[m.rarity] += m.n;
    this.addLog(`${label}: +${gold.toLocaleString('pt-BR')} ouro, +${xp.toLocaleString('pt-BR')} XP, ${mats.map((m) => `${m.n} ${RARITY_INFO[m.rarity].label}`).join(', ')}`, '#fde047');
    this.gainXp(xp);
  }

  /** Login diário: entrega a recompensa do dia `n` (o servidor confirmou a coleta `op`). Devolve o que veio, em texto. */
  loginGrant(op: string, n: number, track: LoginTrack = 'month'): string {
    const s = this.save;
    const key = track === 'welcome' ? 'welcomeOp' : 'loginOp';
    if (s[key] !== op) return ''; // já entregue
    delete s[key];
    const r = (track === 'welcome' ? WELCOME_REWARDS : LOGIN_REWARDS)[n - 1];
    if (!r) return '';
    let text = '';
    if (r.kind === 'gold' || r.kind === 'xp') {
      this.ensureRate();
      const { rate } = s.offline;
      const v = rate.secs > 0 ? Math.round((rate[r.kind] / rate.secs) * r.mins * 60) : 0;
      if (r.kind === 'gold') s.gold += v; else this.gainXp(v);
      text = `+${v.toLocaleString('pt-BR')} de ${r.kind === 'gold' ? 'ouro' : 'XP'}`;
    } else if (r.kind === 'mats') {
      const q = loginRarity(r.step, maxUnlockedAct(s));
      s.materials[q] += r.n;
      text = `+${r.n} materiais (${RARITY_INFO[q].label})`;
    } else if (r.kind === 'item') {
      const q = loginRarity(r.step, maxUnlockedAct(s));
      const it = generateItem(q, craftItemLevel(s), CLASSES[s.classId].base, { tierBoost: r.step === 0 ? 1 : 0 });
      s.inventory.push(it); // entra mesmo com a mochila cheia
      text = `${it.name} (${RARITY_INFO[q].label})`;
    } else if (r.kind === 'daily') {
      this.rollDaily();
      s.daily.used.gold--; s.daily.used.xp--;
      text = '+1 tentativa em cada boss diário, só hoje';
    } else {
      this.rollWorldBossWeek();
      s.worldBoss.usedToday--;
      text = '+1 tentativa no World Boss, só hoje';
    }
    this.addLog(`${track === 'welcome' ? '🎁 Boas-vindas' : '📅 Login diário'}, dia ${n}: ${text}`, '#fde047');
    return text;
  }

  /** Fechamento semanal: o serviço calculou sua posição na semana anterior. */
  setWorldBossResult(week: string, rank: number, total: number) {
    this.save.worldBoss.pending = { week, rank, total, tier: tierFor(rank) };
    this.addLog(`🌍 Semana do World Boss encerrada: você ficou em ${rank}º de ${total}. Resgate a recompensa (menu Arenas).`, '#7dd3fc');
  }

  claimWorldBossReward() {
    const p = this.save.worldBoss.pending;
    if (!p) return;
    const t = WB_TIERS[p.tier];
    this.grantReward(t.gold, t.xp, t.mats, `${t.icon} Recompensa ${t.label} do World Boss`);
    this.save.worldBoss.pending = null;
  }

  // ---------- perfil e guilda (o serviço online guarda os dados; aqui só ouro/limites e a cópia local) ----------
  /** Primeira escolha do nome (grátis). Depois disso a troca é pela Loja. */
  setNickname(name: string) {
    if (this.save.profile.nickname) return false;
    const n = name.trim().slice(0, 16);
    if (n.length < 3) return false;
    this.save.profile.nickname = n;
    return true;
  }

  // ---------- Loja (o servidor guarda saldo e compras; aqui só a cópia para o jogo usar) ----------
  /** O que a conta possui é diferente do que está no save? */
  shopChanged(d: ShopState, now: number) {
    const s = this.save, c = s.shop;
    const same = !!c && c.vipUntil === d.vip_until && c.renamedAt === d.renamed_at
      && Object.keys(c.owned).length === Object.keys(d.owned).length && Object.entries(d.owned).every(([k, v]) => c.owned[k] === v);
    return !same || this.vipWith(d, now) !== !!s.settings.vip;
  }
  private vipWith(d: ShopState, now: number) {
    if (d.vip_until && d.vip_until > now) return true;
    // o comprado acabou: desliga. Nos testes, o VIP grátis (botão "Ativar VIP") continua valendo.
    return VIP_FREE && !this.save.shop?.vipPaid && !!this.save.settings.vip;
  }
  shopApply(d: ShopState, now: number) {
    const s = this.save;
    s.settings.vip = this.vipWith(d, now);
    // troca de nome comprada: vale também se o save for mais antigo que ela
    if (d.renamed_to && d.renamed_at && (s.shop?.renamedAt ?? 0) < d.renamed_at) s.profile.nickname = d.renamed_to;
    s.shop = { owned: { ...d.owned }, vipUntil: d.vip_until, renamedAt: d.renamed_at, vipPaid: !!d.vip_until && d.vip_until > now };
    this.refreshStats();
  }
  setPetSkin(petId: string, styleId: string | null) {
    const s = this.save;
    if (!PET_BY_ID[petId] || (styleId && (!PET_STYLE_BY_ID[styleId] || !shopOwned(s, styleId)))) return;
    s.petSkins = { ...s.petSkins };
    if (styleId) s.petSkins[petId] = styleId; else delete s.petSkins[petId];
  }

  /** Cópia local da guilda (vinda do serviço) — o nível vale para os bônus. */
  setGuild(g: { id: string; name: string; tag: string; icon: string; color: string; level: number; role: GuildMembership['role'] } | null) {
    const s = this.save;
    if (!g) { s.guild = null; this.refreshStats(); return; }
    const keep = s.guild && s.guild.id === g.id ? s.guild : null;
    s.guild = { ...g, day: keep?.day ?? dayKey(), checkedIn: keep?.checkedIn ?? false, donatedGold: keep?.donatedGold ?? 0, donatedMats: keep?.donatedMats ?? 0 };
    this.rollDaily();
    this.refreshStats();
  }

  /** Paga a criação da guilda (ouro + nível mínimo). */
  payGuildCreation() {
    const s = this.save;
    if (s.guild || s.level < GUILD_CREATE_LEVEL || s.gold < GUILD_CREATE_COST) return false;
    s.gold -= GUILD_CREATE_COST;
    return true;
  }

  /** Custo da doação de ouro (acompanha o seu ato). */
  guildDonateGoldCost() { return this.goldFor(GUILD_DONATE_GOLD_MINS); }

  /** Contribuições diárias: devolvem o XP de guilda gerado (0 = não deu). */
  guildCheckIn() {
    this.rollDaily();
    const g = this.save.guild;
    if (!g || g.checkedIn) return 0;
    g.checkedIn = true;
    return GUILD_CHECKIN_XP;
  }
  guildDonateGold() {
    this.rollDaily();
    const s = this.save, g = s.guild;
    const cost = this.guildDonateGoldCost();
    if (!g || g.donatedGold >= GUILD_DONATIONS_PER_DAY || s.gold < cost) return 0;
    s.gold -= cost;
    g.donatedGold++;
    return GUILD_DONATE_GOLD_XP;
  }
  guildDonateMats(r: keyof typeof GUILD_DONATE_MATS_XP) {
    this.rollDaily();
    const s = this.save, g = s.guild;
    if (!g || g.donatedMats >= GUILD_DONATIONS_PER_DAY || s.materials[r] < GUILD_DONATE_MATS_N) return 0;
    s.materials[r] -= GUILD_DONATE_MATS_N;
    g.donatedMats++;
    return GUILD_DONATE_MATS_XP[r];
  }

  // ---------- pets ----------
  private get pets() { return this.save.pets ?? (this.save.pets = emptyPets()); }

  /** Habilidades automáticas dos pets equipados (só em combate). */
  private petsAct(target: MonsterEntity, st: Stats) {
    const list = equippedPets(this.save);
    if (!list.length) return;
    const run = this.run;
    const p = run.player;
    const dtype = CLASSES[this.save.classId].damageType;
    list.forEach((pet, i) => {
      if ((run.petCds[i] ?? 0) > 0 || target.hp <= 0) return;
      run.petCds[i] = pet.skill.cooldown;
      const pw = skillPower(pet, petStar(this.save, pet.id)) * (1 + petBoost(this.save));
      const ox = p.x - 1.2 - i * 0.8, oz = i % 2 ? 0.9 : -0.9; // onde o pet anda (mesma conta do renderer)
      this.fx({ kind: 'text', x: ox, z: oz, y: 1.6, ttl: 0.9, color: pet.color, text: pet.skill.name, size: 0.8 });
      if (pet.skill.kind === 'strike') {
        this.fx({ kind: 'projectile', x: ox, z: oz, toX: target.x, toZ: target.z, ttl: 0.25, color: pet.color });
        this.dealDamage(target, pw, dtype, st);
      } else if (pet.skill.kind === 'aoe') {
        const r = pet.skill.radius ?? 2.5;
        this.fx({ kind: 'aoe', x: target.x, z: target.z, radius: r, ttl: 0.5, color: pet.color });
        for (const m of run.monsters) if (m.hp > 0 && Math.hypot(m.x - target.x, (m.z - target.z) * 0.5) <= r) this.dealDamage(m, pw, dtype, st);
      } else if (pet.skill.kind === 'heal') {
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * pw);
        this.fx({ kind: 'buff', x: p.x, z: p.z, ttl: 0.9, color: pet.color, size: 1.6 });
        this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.6, ttl: 0.9, color: '#86efac', text: `+${Math.round(p.maxHp * pw)}` });
      } else if (pet.skill.kind === 'haste') {
        p.buffs = p.buffs.filter((b) => b.src !== 'pet-haste');
        p.buffs.push({ stat: 'atkSpeed', pct: pw, until: run.time + PET_HASTE_SECS, src: 'pet-haste' });
        this.fx({ kind: 'buff', x: p.x, z: p.z, ttl: 0.9, color: pet.color, size: 1.6 });
      }
    });
  }

  /** Ganha um pet (ou +1 estrela se já tiver; false = já no teto). Equipa sozinho se houver slot aberto vazio. */
  givePet(id: string): boolean {
    const def = PET_BY_ID[id];
    if (!def) return false;
    const own = this.pets.owned;
    if (own[id]) {
      if (own[id].star >= Math.min(PET_MAX_STAR, petStarCap(this.save) + 1)) return false; // repetido também respeita o teto (com folga de 1)
      own[id].star++;
      this.addLog(`🐾 ${def.name} repetido: agora ${own[id].star}★!`, def.color);
    } else {
      own[id] = { star: 1 };
      this.addLog(`🐾 Novo pet: ${def.name}!`, def.color);
      this.fx({ kind: 'text', x: this.run.player.x, z: 0, y: 3.6, ttl: 2, color: def.color, text: `NOVO PET: ${def.name.toUpperCase()}!`, size: 1.4 });
      const slots = this.pets.slots;
      const i = slots.slice(0, openPetSlots(this.save)).indexOf(null);
      if (i >= 0) slots[i] = id;
    }
    this.refreshStats();
    return true;
  }

  /** Preenche slots abertos vazios com os pets de mais estrelas que estão guardados. */
  autoPets() {
    const s = this.save;
    const slots = this.pets.slots;
    const n = openPetSlots(s);
    // prioriza passivas de combate (ouro/XP não aumentam o Poder) e mais estrelas
    const val = (id: string) => petStar(s, id) * (['gold', 'xp'].includes(PET_BY_ID[id]?.passive.kind) ? 1 : 2);
    const free = Object.keys(this.pets.owned).filter((id) => !slots.includes(id)).sort((a, b) => val(b) - val(a));
    for (let i = 0; i < n && free.length; i++) if (!slots[i]) slots[i] = free.shift()!;
    this.refreshStats();
  }

  /** Custo da invocação de pet (acompanha a economia). */
  invokeCost() { return this.goldFor(INVOKE_MINS); }

  /** Invocação: pet aleatório entre os cenários dos atos já liberados (repetido = +1★). */
  invokePet() {
    const s = this.save;
    const cost = this.invokeCost();
    if (s.gold < cost) return null;
    const biomes = new Set<string>();
    for (let g = 1; g <= maxUnlockedAct(s); g += 10) biomes.add(actDef(g).biome);
    const pool = PETS.filter((p) => biomes.has(p.biome));
    if (!pool.length) return null;
    s.gold -= cost;
    const p = pick(pool);
    this.givePet(p.id);
    return p.id;
  }

  equipPet(id: string, slot: number) {
    if (petStar(this.save, id) <= 0 || slot < 0 || slot >= openPetSlots(this.save)) return;
    const slots = this.pets.slots;
    while (slots.length < 3) slots.push(null);
    const from = slots.indexOf(id);
    if (from >= 0) slots[from] = slots[slot];
    slots[slot] = id;
    this.refreshStats();
  }

  unequipPet(slot: number) {
    if (this.pets.slots[slot] === undefined) return;
    this.pets.slots[slot] = null;
    this.refreshStats();
  }

  /** Evolui +1 estrela pagando ouro + materiais. */
  evolvePet(id: string) {
    const s = this.save;
    const star = petStar(s, id);
    if (star <= 0 || star >= PET_MAX_STAR || star >= petStarCap(s)) return false;
    const c = evolveCost(star, this.goldFor(1));
    if (s.gold < c.gold || s.materials[c.rarity] < c.mats) return false;
    s.gold -= c.gold;
    s.materials[c.rarity] -= c.mats;
    this.pets.owned[id].star = star + 1;
    this.addLog(`🐾 ${PET_BY_ID[id].name} evoluiu para ${star + 1}★`, PET_BY_ID[id].color);
    this.refreshStats();
    return true;
  }

  // ---------- perks (núcleos por marcos; combate em slots + passivas) ----------
  private get perks() {
    const p = this.save.perks ?? (this.save.perks = emptyPerks());
    p.ranks ??= {}; p.slots ??= [null, null, null, null];
    while (p.slots.length < 4) p.slots.push(null);
    return p;
  }

  /** Sobe 1 rank (custa 1 + ⌊rank/5⌋ núcleos). Perk de combate novo entra num slot livre. */
  learnPerk(id: string) {
    const s = this.save;
    const def = PERK_BY_ID[id];
    if (!def || !perkUnlocked(s, def) || perkMaxed(s, def)) return false;
    const r = perkRank(s, id);
    if (freeTalentPoints(s) < rankCost(r)) return false;
    this.perks.ranks[id] = r + 1;
    if (def.kind === 'combat' && !this.perks.slots.includes(id)) {
      const i = this.perks.slots.slice(0, openCombatSlots(s)).indexOf(null);
      if (i >= 0) this.perks.slots[i] = id;
    }
    if ((r + 1) % 5 === 0) this.addLog(`✨ ${def.icon} ${def.name} despertou!`, def.color);
    this.refreshStats();
    return true;
  }

  /** Coloca um perk de combate aprendido no slot (se já estava em outro slot, os dois trocam). */
  equipPerk(id: string, slot: number) {
    const s = this.save;
    const def = PERK_BY_ID[id];
    if (!def || def.kind !== 'combat' || perkRank(s, id) <= 0 || !perkUnlocked(s, def)) return;
    if (slot < 0 || slot >= openCombatSlots(s)) return;
    const slots = this.perks.slots;
    const from = slots.indexOf(id);
    if (from >= 0) slots[from] = slots[slot];
    slots[slot] = id;
    this.refreshStats();
  }

  unequipPerk(slot: number) {
    if (this.perks.slots[slot] === undefined) return;
    this.perks.slots[slot] = null;
    this.refreshStats();
  }

  /** Devolve todos os núcleos (ranks e slots). */
  resetPerks() {
    this.save.perks = emptyPerks();
    this.refreshStats();
  }

  /**
   * Auto: monta a build recomendada da classe. Se liberou um perk de combate que a classe prefere a algum
   * dos equipados (ou abriu slot), refaz a build do zero (resetar é grátis); senão só gasta os núcleos livres.
   */
  autoPerks() {
    const s = this.save;
    const plan = AUTO_PERKS[CLASSES[s.classId].base];
    const p = this.perks;
    const open = openCombatSlots(s);
    const want = plan.combat.filter((id) => perkUnlocked(s, PERK_BY_ID[id])).slice(0, open);
    const have = p.slots.slice(0, open);
    if (want.some((id) => !have.includes(id))) { this.save.perks = emptyPerks(); allocatePerks(s, plan.combat, plan.passive, false); }
    else allocatePerks(s, plan.combat, plan.passive, true);
    this.refreshStats();
  }

  setTowerAuto(auto: boolean) { this.save.tower.auto = auto; }

  setCosmetic(kind: 'wings' | 'aura', id: string | null) {
    if (id) {
      const c = COSMETIC_BY_ID[id];
      if (!c || c.kind !== kind || !isUnlocked(c, this.save)) return;
    }
    this.save[kind] = id;
  }

  // ---------- debug ----------
  /** Debug: libera a próxima dificuldade inteira (marca todas as fases dela como vencidas) e abre a escolha de fase. */
  debugUnlockActs() {
    const from = Math.floor((maxUnlockedAct(this.save) - 1) / STAGES_PER_DIFF) * STAGES_PER_DIFF;
    for (let g = 1; g <= Math.min(TOTAL_STAGES, from + STAGES_PER_DIFF); g++) {
      const ap = actProgress(this.save, g);
      if (ap.clears === 0) { ap.clears = 1; ap.cleared = true; ap.bestProgress = 100; }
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
      if (it && !canUse(it, base) && this.save.inventory.length < inventoryCapacity(this.save)) {
        this.save.equipment[slot] = null;
        this.save.inventory.push(it);
      }
    }
    this.autoEquip();
    this.refreshStats(true);
  }

  /**
   * Próxima parada (banner "Continuar" e modo Auto-continuar):
   * - venceu o chefe: ♾ Avançar → próxima fase | 🔁 Farmar → a mesma fase;
   * - caiu: 🔁 Repetir a fase | ↩ Voltar uma fase.
   */
  nextTarget(): AutoTarget {
    const s = this.save;
    const idle = s.settings.idle ?? { onBoss: 'advance', onDeath: 'back' };
    const at = this.endReason ? this.endAt.actId : s.currentAct;
    const mk = (actId: number, kind: AutoTarget['kind']): AutoTarget => ({ actId, start: 0, kind, cost: 0 });
    if (this.endReason === 'boss') {
      if (idle.onBoss === 'advance' && at < TOTAL_STAGES && isActUnlocked(s, at + 1)) return mk(at + 1, 'next');
      return mk(at, 'farm');
    }
    if (this.endReason === 'dead' && idle.onDeath === 'back' && at > 1) return mk(at - 1, 'back');
    return mk(at, 'retry');
  }

  /** Vai para a próxima parada (automático ou pelo botão "Continuar"). */
  autoRestart() {
    const t = this.nextTarget();
    if (this.save.settings.autoEquipOnRestart) this.autoEquip();
    this.startRun(t.actId);
    const msg = { next: '♾ Avançando para a próxima fase', farm: '🔁 Farmando a fase de novo', retry: '🔁 Tentando a fase de novo', back: '↩ Voltando uma fase para farmar' }[t.kind];
    this.addLog(msg, '#86efac');
  }

  setIdle(patch: Partial<IdleSettings>) {
    this.save.settings.idle = { ...(this.save.settings.idle ?? { onBoss: 'advance', onDeath: 'back' }), ...patch };
  }
  debugLevelUp() {
    this.gainXp(xpToNext(this.save.level, this.save) - this.save.xp);
  }
  debugResources() {
    this.save.gold += 1000;
    for (const r of RARITIES) this.save.materials[r] += RARITIES.indexOf(r) >= 4 ? 5 : 10;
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
      xpToNext: xpToNext(this.save.level, this.save),
      boss: boss ? { name: boss.def.name, hp: boss.hp, maxHp: boss.maxHp } : null,
      log: this.log,
      biome: this.run.biome,
      endReason: this.endReason,
      autoTarget: this.run.status === 'running' ? null : this.nextTarget(),
      autoRestartIn: (this.run.status === 'dead' || this.run.status === 'cleared') && this.save.settings.autoRun
        ? Math.max(0, AUTO_RESTART_DELAY - this.autoT) : null,
      power: computeCombatPower(this.save),
      arena: this.run.arena ? { ...this.run.arena } : null,
    };
  }
}
