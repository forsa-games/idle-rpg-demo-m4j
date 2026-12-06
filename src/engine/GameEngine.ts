// =====================================================================
//  GameEngine — simulação 100% TypeScript, sem React/Three.
//  A UI chama as ações públicas; o renderer só LÊ `run`.
// =====================================================================
import { CLASSES } from '../data/classes';
import { ACTS, actDef, actLevelAt, actProgress, checkpointCost, isPointUnlocked } from '../data/acts';
import { AUTO_BUILD, POINTS_PER_LEVEL } from '../data/attributes';
import {
  AGGRO_RANGE, AUTO_RESTART_DELAY, BOSS_DROPS, BOSS_ENRAGE_AFTER, CRAFT_COST, DROP_CHANCE, inventoryCapacity, LEVEL_CAP,
  OUT_OF_COMBAT_REGEN, PACK_SPACING, RARITY_INFO, SIM_STEP, SPAWN_AHEAD, TOWN, VIP_BONUS,
} from '../data/constants';
import { COSMETIC_BY_ID, isUnlocked } from '../data/cosmetics';
import { SKIN_BY_ID } from '../data/skins';
import { ATK_SCALE_PER_LEVEL, HP_SCALE_PER_LEVEL } from '../data/monsters';
import { CHECKPOINTS, RARITIES } from '../types';
import type {
  ActDef, AttrKey, BaseClassId, EquipSlot, ItemType, FxEvent, Item, LogEntry, MonsterDef, MonsterEntity, PlayerSaveState,
  Rarity, RunState, SkillDef, Snapshot, StartPoint, Stats,
} from '../types';
import { canUse, craftBaseFor, craftGold, generateItem, itemLevelAt, rollRarity, salvageYield, upgradeCost } from './items';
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

/** Pontos de atributo ainda não distribuídos. */
export function freeAttrPoints(save: PlayerSaveState) {
  const spent = Object.values(save.attributes ?? {}).reduce((a, b) => a + b, 0);
  return (save.level - 1) * POINTS_PER_LEVEL - spent;
}

/**
 * Para onde voltar ao morrer ou terminar o mapa: o ponto de retorno escolhido pelo jogador,
 * se estiver liberado e houver ouro para pagar; senão, Ato I início (grátis).
 */
export function autoRestartTarget(save: PlayerSaveState): { actId: number; start: StartPoint; fallback: boolean } {
  const r = save.settings.respawn ?? { actId: 1, start: 0 };
  const ok = isPointUnlocked(save, r.actId, r.start) && checkpointCost(actDef(r.actId), r.start) <= save.gold;
  return ok ? { ...r, fallback: false } : { actId: 1, start: 0, fallback: !(r.actId === 1 && r.start === 0) };
}

/** Ponto mais longe da jornada (qualquer ato liberado) que o ouro paga — usado pela simulação. */
export function bestAffordablePoint(save: PlayerSaveState): { actId: number; start: StartPoint } {
  let best = { actId: 1, start: 0 as StartPoint };
  for (const a of ACTS) for (const p of [0, ...CHECKPOINTS] as StartPoint[]) {
    if (isPointUnlocked(save, a.id, p) && checkpointCost(a, p) <= save.gold) best = { actId: a.id, start: p };
  }
  return best;
}

/** Nível dos itens criados = maior nível de monstro já alcançado em qualquer ato. */
export function craftItemLevel(save: PlayerSaveState) {
  return Math.max(...ACTS.map((a) => (save.acts[a.id] ? itemLevelAt(a, save.acts[a.id].bestProgress) : 1)));
}

export const xpToNext = (level: number) => Math.floor(30 * Math.pow(level, 1.6));

export class GameEngine {
  save: PlayerSaveState;
  run: RunState;
  stats: Stats;
  log: LogEntry[] = [];
  private acc = 0;
  private enraged = false;
  private autoT = 0;
  private nextId = 1;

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

  get act(): ActDef {
    return actDef(this.save.currentAct);
  }

  get progress() {
    return Math.max(0, Math.min(100, (this.run.player.x / this.act.length) * 100));
  }

  private createRun(startPct: StartPoint, x?: number, hp?: number): RunState {
    this.enraged = false;
    // 0% começa dentro da cidade; checkpoints começam na posição exata
    const startX = x ?? (startPct === 0 ? TOWN.startX : (startPct / 100) * this.act.length);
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
      fx: [],
      alpha: 0,
    };
  }

  private step(dt: number) {
    const run = this.run;
    const p = run.player;
    run.time += dt;
    p.prevX = p.x; p.prevZ = p.z;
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
      const dist = m.x - p.x;
      if (Math.abs(dist) > AGGRO_RANGE + (m.isBoss ? 4 : 0)) continue;
      m.z += (m.laneZ * 0.4 - m.z) * Math.min(1, dt * 2);
      // tolerância: sem ela o monstro parava a 2.2000001 da distância 2.2 por arredondamento
      // e nunca atacava classes de longa distância (mago/arqueiro)
      const REACH_EPS = 0.05;
      if (dist > m.engageDist + REACH_EPS) {
        m.x -= Math.min(m.def.speed * dt, dist - m.engageDist);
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
      p.hp = Math.min(p.maxHp, p.hp + st.hpRegen * dt);
      for (let i = 0; i < 2; i++) {
        if (p.skillCds[i] <= 0) {
          this.castSkill(cls.skills[i], target, st);
          p.skillCds[i] = cls.skills[i].cooldown;
          break;
        }
      }
      if (p.attackCd <= 0 && target.hp > 0) {
        this.dealDamage(target, 1, cls.damageType, st);
        p.attackCd = 1 / st.atkSpeed;
        p.lastAttackAt = run.time;
        if (cls.ranged) this.fx({ kind: 'projectile', x: p.x, z: p.z, toX: target.x, toZ: target.z, ttl: 0.18, color: cls.damageType === 'magic' ? '#a5b4fc' : '#fef08a' });
        else this.fx({ kind: 'slash', x: target.x, z: target.z, ttl: 0.15, color: '#ffffff' });
      }
    } else {
      p.moving = true;
      p.hp = Math.min(p.maxHp, p.hp + (st.hpRegen + p.maxHp * OUT_OF_COMBAT_REGEN) * dt);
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
      this.save.stats.deaths++;
      this.save.run = null;
      this.addLog('Você morreu! Escolha onde recomeçar.', '#f87171');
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
      run.nextSpawnX += rand(...PACK_SPACING);
    }
    if (!run.bossSpawned && run.player.x >= bossX - SPAWN_AHEAD) {
      run.bossSpawned = true;
      this.spawnMonster(act.boss, bossX + 1.5, 100, true);
      this.addLog(`${act.bossName} desperta!`, '#fb7185');
    }
  }

  private spawnMonster(def: MonsterDef, x: number, pct: number, isBoss = false) {
    const level = actLevelAt(this.act, isBoss ? 100 : pct);
    const pw = this.act.power;
    const hpMul = (isBoss ? 1 : 1 + (level - 1) * HP_SCALE_PER_LEVEL) * pw.hp;
    const atkMul = (isBoss ? 1 : 1 + (level - 1) * ATK_SCALE_PER_LEVEL) * pw.atk;
    const laneZ = isBoss ? 0 : rand(-1.8, 1.8);
    this.run.monsters.push({
      id: this.nextId++, def, level, x, z: laneZ, laneZ, prevX: x, prevZ: laneZ,
      hp: def.hp * hpMul, maxHp: def.hp * hpMul, atk: def.atk * atkMul, armor: def.def * (1 + (level - 1) * 0.15),
      attackCd: rand(0.3, 1), specialCd: 5, engageDist: isBoss ? 2.2 : rand(0.9, 1.9),
      isBoss, bornAt: this.run.time, lastAttackAt: -9, lastHitAt: -9,
    });
  }

  // ------------------------------------------------------------------
  //  Combate
  // ------------------------------------------------------------------
  private monsterAttack(m: MonsterEntity, st: Stats) {
    const p = this.run.player;
    let mult = 1;
    if (m.isBoss && m.specialCd <= 0) {
      mult = 2.2;
      m.specialCd = 6;
      this.fx({ kind: 'aoe', x: p.x, z: 0, radius: 3, ttl: 0.6, color: '#ef4444' });
      this.fx({ kind: 'text', x: m.x, z: 0, y: 4.2, ttl: 1.2, color: '#fb7185', text: 'GOLPE SÍSMICO!', size: 1.4 });
    }
    if (m.isBoss) {
      const over = this.run.time - m.bornAt - BOSS_ENRAGE_AFTER;
      if (over > 0) {
        mult *= 1 + over * 0.03;
        if (!this.enraged) { this.enraged = true; this.addLog(`${m.def.name} está ENFURECIDO!`, '#ef4444'); }
      }
    }
    const dmg = m.atk * mult * mitigation(st.def) * rand(0.9, 1.1);
    p.hp -= dmg;
    p.lastHitAt = this.run.time;
    m.lastAttackAt = this.run.time;
    m.attackCd = 1 / m.def.atkSpeed;
    this.fx({ kind: 'text', x: p.x, z: p.z, y: 2.3, ttl: 0.8, color: '#f87171', text: `-${Math.round(dmg)}` });
  }

  private dealDamage(m: MonsterEntity, mult: number, type: 'physical' | 'magic', st: Stats, forceCrit = false) {
    const crit = forceCrit || chance(st.critChance);
    let raw = (type === 'physical' ? st.atk : st.matk) * mult;
    if (crit) raw *= st.critMult;
    const dmg = raw * mitigation(m.armor) * rand(0.9, 1.1);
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
    if (skill.kind === 'strike') {
      if (CLASSES[this.save.classId].ranged) this.fx({ kind: 'projectile', x: p.x, z: p.z, toX: target.x, toZ: target.z, ttl: 0.22, color: skill.color, size: 2 });
      this.fx({ kind: 'slash', x: target.x, z: target.z, ttl: 0.3, color: skill.color, size: 2 });
      this.dealDamage(target, skill.multiplier, skill.damageType, st, skill.guaranteedCrit);
    } else if (skill.kind === 'aoe') {
      const r = skill.radius ?? 2;
      this.fx({ kind: 'aoe', x: target.x, z: target.z, radius: r, ttl: 0.45, color: skill.color });
      for (const m of this.run.monsters) {
        if (Math.hypot(m.x - target.x, (m.z - target.z) * 0.5) <= r) this.dealDamage(m, skill.multiplier, skill.damageType, st);
      }
    } else if (skill.kind === 'buff' && skill.buff) {
      p.buffs.push({ stat: skill.buff.stat, pct: skill.buff.pct, until: this.run.time + skill.buff.duration });
      this.fx({ kind: 'buff', x: p.x, z: p.z, ttl: 0.8, color: skill.color });
    }
  }

  private onKill(m: MonsterEntity) {
    const s = this.save;
    const vip = s.settings.vip ? 1 + VIP_BONUS : 1;
    s.stats.kills++;
    this.fx({ kind: 'death', x: m.x, z: m.z, y: m.def.height / 2, ttl: 0.4, color: m.def.color, size: m.isBoss ? 3 : 1 });

    const xp = Math.round(m.def.xp * (1 + (m.level - 1) * 0.3) * vip);
    const gold = Math.round(m.def.gold * (1 + (m.level - 1) * 0.3) * rand(0.8, 1.2) * vip);
    s.gold += gold;
    this.gainXp(xp);

    const pct = this.progress;
    const act = this.act;
    const drops = m.isBoss ? BOSS_DROPS : chance(DROP_CHANCE) ? 1 : 0;
    for (let i = 0; i < drops; i++) {
      this.lootItem(generateItem(rollRarity(act, pct, m.isBoss), itemLevelAt(act, m.isBoss ? 100 : pct), undefined, CLASSES[s.classId].base));
    }

    if (m.isBoss) {
      const ap = actProgress(s);
      const firstClear = ap.clears === 0;
      ap.cleared = true;
      ap.clears++;
      ap.bestProgress = 100;
      s.run = null;
      this.run.status = 'cleared';
      this.addLog(`${act.bossName} derrotado! ${act.short} concluído!`, '#fbbf24');
      const next = ACTS.find((a) => a.id === act.id + 1);
      if (firstClear && next) this.addLog(`${next.name} desbloqueado!`, '#c084fc');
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
      p.hp = this.stats.maxHp;
      this.fx({ kind: 'text', x: p.x, z: 0, y: 3, ttl: 1.4, color: '#fbbf24', text: `NÍVEL ${s.level}!`, size: 1.6 });
      this.addLog(`Subiu para o nível ${s.level}! +${POINTS_PER_LEVEL} pontos de atributo`, '#fbbf24');
      const asc = CLASSES[s.classId];
      if (asc.ascendLevel && s.level === asc.ascendLevel) this.addLog('Ascensão disponível! (aba Classe)', '#c084fc');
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
    const color = RARITY_INFO[item.rarity].color;
    s.stats.itemsLooted++;
    // VIP: auto-quebrar as raridades escolhidas (opcionalmente guardando o que for melhoria)
    const st = s.settings;
    if (st.vip && st.autoSalvage?.includes(item.rarity) && !(st.autoSalvageKeepUpgrades && this.isUpgrade(item))) {
      const n = salvageYield(item);
      s.materials[item.rarity] += n;
      this.addLog(`♻ Auto-quebrado: ${item.name} → +${n} material`, color);
      return;
    }
    if (s.inventory.length >= inventoryCapacity(s.settings.vip)) {
      s.materials[item.rarity] += salvageYield(item);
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
    this.log = [...this.log.slice(-7), { id: this.nextId++, text, color }];
  }

  // ------------------------------------------------------------------
  //  Ações públicas (chamadas pela UI via store)
  // ------------------------------------------------------------------
  /** Começa uma run. Início do ato é grátis; checkpoint custa ouro. Retorna false se não puder. */
  startRun(startPct: StartPoint, actId = this.save.currentAct): boolean {
    if (!isPointUnlocked(this.save, actId, startPct)) return false;
    const cost = checkpointCost(actDef(actId), startPct);
    if (cost > this.save.gold) return false;
    this.save.gold -= cost;
    this.save.currentAct = actId;
    this.autoT = 0;
    this.stats = computePlayerStats(this.save);
    this.run = this.createRun(startPct);
    this.save.run = { startPct, x: this.run.player.x, hp: this.run.player.hp };
    const where = startPct === 0 ? `partindo de ${this.act.townName}` : `checkpoint ${startPct}%`;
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
    s.materials[item.rarity] += salvageYield(item);
  }

  /** Quebra todos os itens da mochila até a raridade indicada (inclusive). */
  salvageUpTo(maxRarity: Rarity) {
    const limit = RARITIES.indexOf(maxRarity);
    for (const it of [...this.save.inventory]) {
      if (RARITIES.indexOf(it.rarity) <= limit) this.salvage(it.id);
    }
  }

  /**
   * Ferreiro: cria um item da raridade escolhida.
   * `type` definido (aba da forja) = cria exatamente esse tipo (arma/mão secundária da sua classe).
   * Custo: CRAFT_COST materiais da mesma raridade + gold.
   */
  craft(rarity: Rarity, type?: ItemType): Item | null {
    const s = this.save;
    const ilvl = craftItemLevel(s);
    const gold = craftGold(rarity, ilvl);
    if (s.materials[rarity] < CRAFT_COST || s.gold < gold || s.inventory.length >= inventoryCapacity(s.settings.vip)) return null;
    s.materials[rarity] -= CRAFT_COST;
    s.gold -= gold;
    const item = type
      ? generateItem(rarity, ilvl, type, undefined, craftBaseFor(type, s.classId).id)
      : generateItem(rarity, ilvl, undefined, CLASSES[s.classId].base);
    s.inventory.push(item);
    this.addLog(`Craft: ${item.name} [${RARITY_INFO[rarity].label}]`, RARITY_INFO[rarity].color);
    return item;
  }

  upgrade(itemId: string) {
    const s = this.save;
    const found = this.findItem(itemId);
    if (!found) return;
    const cost = upgradeCost(found.item);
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

  /** Define o ponto de retorno (para onde voltar ao morrer/terminar o mapa). */
  setRespawn(actId: number, start: StartPoint) {
    if (!isPointUnlocked(this.save, actId, start)) return;
    this.save.settings.respawn = { actId, start };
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

  // ---------- atributos ----------
  allocate(attr: AttrKey, n = 1) {
    const add = Math.min(n, freeAttrPoints(this.save));
    if (add <= 0) return;
    this.save.attributes[attr] += add;
    this.refreshStats();
  }

  resetAttributes() {
    for (const k of Object.keys(this.save.attributes) as AttrKey[]) this.save.attributes[k] = 0;
    this.refreshStats();
  }

  /** Distribui os pontos livres conforme a build recomendada da classe. */
  autoAllocate() {
    const build = AUTO_BUILD[CLASSES[this.save.classId].base];
    const total = Object.values(build).reduce((a, b) => a + (b ?? 0), 0);
    let free = freeAttrPoints(this.save);
    while (free > 0) {
      // escolhe o atributo mais "atrasado" em relação ao peso desejado
      const spent = Object.entries(build).reduce((a, [k]) => a + this.save.attributes[k as AttrKey], 0) + 1;
      let best: AttrKey | null = null, gap = -Infinity;
      for (const [k, w] of Object.entries(build) as [AttrKey, number][]) {
        const g = (w / total) * spent - this.save.attributes[k];
        if (g > gap) { gap = g; best = k; }
      }
      this.save.attributes[best!]++;
      free--;
    }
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
  /** Libera todos os atos (marca os anteriores como concluídos) e abre a escolha de ato. */
  debugUnlockActs() {
    for (const a of ACTS.slice(0, -1)) {
      const ap = actProgress(this.save, a.id);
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

  /** Recomeço automático (modo correr sem parar). */
  autoRestart() {
    const { actId, start } = autoRestartTarget(this.save);
    if (this.save.settings.autoEquipOnRestart) this.autoEquip();
    this.startRun(start, actId);
    this.addLog('♾ Recomeço automático', '#86efac');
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
      autoRestartIn: (this.run.status === 'dead' || this.run.status === 'cleared') && this.save.settings.autoRun
        ? Math.max(0, AUTO_RESTART_DELAY - this.autoT) : null,
    };
  }
}
