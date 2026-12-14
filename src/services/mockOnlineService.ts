// =====================================================================
//  Serviço online LOCAL com bots simulados (roda offline, no navegador).
//  - ~300 bots gerados por semente (sempre os mesmos), que "jogam" com o
//    tempo real: sobem de nível por dia, fazem bosses diários e o World Boss.
//  - 24 guildas de bots + as que o jogador criar. Pedidos de entrada são
//    respondidos depois de alguns segundos; bots pedem para entrar na sua.
//  - Estado guardado no localStorage (chave MOCK_KEY).
//  As curvas de Poder × nível e ato × nível vêm da simulação do modo Rápido.
// =====================================================================
import { posToStage } from '../data/stages';
import { CLASSES } from '../data/classes';
import { GUILD_COLORS, GUILD_ICONS, GUILD_MAX_LEVEL, guildMaxMembers, guildXpToNext } from '../data/guilds';
import type { GuildRole } from '../data/guilds';
import { dayKey, now, weekKey, weekStart } from '../data/time';
import { WB_RESET_WEEKDAY } from '../data/worldBoss';
import type { BaseClassId, ClassId } from '../types';
import type {
  ContributionKind, CreateGuildInput, GuildDetail, GuildMemberInfo, GuildRankEntry, GuildRankingCategory, GuildSummary, JoinResult,
  OnlinePlayer, OnlineService, RankingEntry, RankingFilter, RankingPage,
} from './onlineService';

const MOCK_KEY = 'idle-roguelike-online-mock';
const DAY = 86_400_000;
const N_BOTS = 300;
const N_BOT_GUILDS = 24;

// ---------- aleatório com semente ----------
function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** número 0..1 estável para (chave) */
const noise = (key: string) => mulberry32(hash(key))();

// ---------- curvas (simulação do modo Rápido, escala atual do Poder) ----------
const POWER_CURVE: [number, number][] = [[1, 100], [33, 10000], [65, 2.0e5], [110, 3.0e6], [130, 1.2e7], [155, 5.0e7], [190, 1.8e8], [215, 5.0e8], [250, 1.5e9], [275, 4.5e9], [300, 1.2e10]];
const ACT_CURVE: [number, number][] = [[1, 1], [30, 1], [62, 2], [110, 3], [130, 4], [155, 5], [190, 6], [210, 7], [245, 8], [270, 9], [290, 10], [320, 11]];
function interpLog(curve: [number, number][], x: number, tailPerLevel: number) {
  if (x <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [x0, y0] = curve[i - 1], [x1, y1] = curve[i];
    if (x <= x1) return Math.exp(Math.log(y0) + ((x - x0) / (x1 - x0)) * (Math.log(y1) - Math.log(y0)));
  }
  const [xl, yl] = curve[curve.length - 1];
  return yl * Math.pow(tailPerLevel, x - xl);
}
const powerAt = (lv: number) => interpLog(POWER_CURVE, lv, 1.03);
const actAt = (lv: number) => {
  const last = ACT_CURVE[ACT_CURVE.length - 1];
  if (lv >= last[0]) return Math.floor(last[1] + (lv - last[0]) / 30);
  for (let i = 1; i < ACT_CURVE.length; i++) if (lv <= ACT_CURVE[i][0]) {
    const [x0, y0] = ACT_CURVE[i - 1], [x1, y1] = ACT_CURVE[i];
    return Math.max(1, Math.floor(y0 + ((lv - x0) / (x1 - x0)) * (y1 - y0)));
  }
  return 1;
};
/**
 * Dano numa tentativa de 60 s no World Boss em função do Poder.
 * Medido na simulação (SIM_ARENA=1, 3 classes, Atos I–X): dano ≈ 268 × Poder^0,765.
 */
export const WB_DMG_K = 268;
export const WB_DMG_EXP = 0.765;
export const wbDamageFor = (power: number) => WB_DMG_K * Math.pow(Math.max(1, power), WB_DMG_EXP);

// ---------- nomes ----------
const SYL = ['ka', 'ri', 'to', 'mo', 'ze', 'lu', 'na', 'vi', 'dra', 'gon', 'thor', 'el', 'ra', 'shi', 'ro', 'xa', 'ny', 'bel', 'mir', 'ash', 'fen', 'gar', 'is', 'jun', 'kai', 'lex', 'ory', 'quin', 'sol', 'tae', 'ur', 'vex', 'wyn', 'yu', 'zor'];
const SUFFIX = ['', '', '', 'BR', 'xD', '_', '99', '07', 'Gamer', 'Pro', 'Zika', 'TTV', 'Jr', 'Rex'];
const GUILD_NAMES = ['Lâminas Rubras', 'Ordem do Dragão', 'Filhos da Névoa', 'Lobos do Norte', 'Coroa de Ferro', 'Corvos Sombrios', 'Chama Eterna', 'Guardiões do Éter', 'Tropa do Café', 'Os Imortais', 'Clã Tempestade', 'Legião Dourada', 'Brasa Viva', 'Sentinelas', 'Vanguarda', 'Lua Crescente', 'Caveira Feliz', 'Rosa Negra', 'Raio Azul', 'Trevo da Sorte', 'Reis do Farm', 'Fortaleza', 'Gelo Fino', 'Asas de Prata'];
const GUILD_DESCS = ['Ativos todo dia, World Boss é sagrado.', 'Guilda casual, sem cobrança.', 'Só players focados em ranking.', 'Ajudamos iniciantes!', 'Check-in diário obrigatório.', 'Farm, risada e loot.'];

/** Tag de 3 letras: iniciais das palavras (≥ 3 letras) ou, se faltar, as primeiras letras do nome. */
function tagFor(name: string) {
  const plain = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const words = plain.split(/\s+/).filter((w) => w.length > 2);
  const ini = words.map((w) => w[0]).join('');
  return (ini.length >= 3 ? ini : (ini + words.join('').replace(/[^A-Z]/g, '').slice(1))).slice(0, 3);
}

function nickFor(rng: () => number) {
  const n = 2 + Math.floor(rng() * 2);
  let s = '';
  for (let i = 0; i < n; i++) s += SYL[Math.floor(rng() * SYL.length)];
  s = s[0].toUpperCase() + s.slice(1);
  return s + SUFFIX[Math.floor(rng() * SUFFIX.length)];
}

/** Classe pela linha e nível (sobe as ascensões). */
function classAt(base: BaseClassId, level: number): ClassId {
  let c = CLASSES[base];
  while (c.ascendsTo && c.ascendLevel && level >= c.ascendLevel) c = CLASSES[c.ascendsTo];
  return c.id;
}

interface Bot { id: string; nickname: string; base: BaseClassId; lv0: number; gain: number; skill: number; guild: number; active: number }

interface MockGuild {
  id: string; name: string; tag: string; icon: string; color: string; desc: string;
  minLevel: number; minPower: number; approval: boolean;
  xp: number; level: number;
  /** cargos de bots (id → cargo) e membros extras/removidos */
  roles: Record<string, GuildRole>;
  joined: string[]; removed: string[];
  /** contribuição da semana (id → XP) */
  contrib: Record<string, number>; contribWeek: string;
  requests: { id: string; at: number }[];
  createdByPlayer: boolean;
}

interface MockState {
  epoch: number;
  player: OnlinePlayer | null;
  playerGuild: string | null;
  playerRole: GuildRole;
  pending: { guild: string; at: number } | null;
  guilds: MockGuild[];
  /** dia da última passada de XP diário dos bots nas guildas */
  botXpDay: string;
  /** semanas já fechadas (week → resultado do jogador) */
  closed: Record<string, { rank: number; total: number }>;
}

export class MockOnlineService implements OnlineService {
  readonly kind = 'mock' as const;
  private bots: Bot[];
  private st: MockState;

  constructor() {
    const rng = mulberry32(20261211);
    this.bots = Array.from({ length: N_BOTS }, (_, i) => {
      const base = (['swordsman', 'mage', 'archer'] as BaseClassId[])[Math.floor(rng() * 3)];
      return {
        id: `bot-${i}`, nickname: nickFor(rng), base,
        lv0: Math.floor(3 + 300 * Math.pow(rng(), 2.2)),
        gain: 2 + rng() * 10,
        skill: 0.55 + rng() * 1.1,
        guild: rng() < 0.75 ? Math.floor(Math.pow(rng(), 1.4) * N_BOT_GUILDS) : -1,
        active: 0.6 + rng() * 0.4,
      };
    });
    this.st = this.load();
  }

  // ---------- estado ----------
  private load(): MockState {
    try {
      const raw = localStorage.getItem(MOCK_KEY);
      if (raw) return JSON.parse(raw) as MockState;
    } catch { /* sem storage */ }
    const rng = mulberry32(777);
    const guilds: MockGuild[] = GUILD_NAMES.slice(0, N_BOT_GUILDS).map((name, i) => ({
      id: `g-${i}`, name,
      tag: tagFor(name),
      icon: GUILD_ICONS[i % GUILD_ICONS.length], color: GUILD_COLORS[i % GUILD_COLORS.length],
      desc: GUILD_DESCS[Math.floor(rng() * GUILD_DESCS.length)],
      minLevel: i < 4 ? 150 : i < 10 ? 60 : i < 16 ? 20 : 1, minPower: 0, approval: i < 10,
      xp: 0, level: Math.max(1, Math.round(14 - i * 0.5 + rng() * 3)),
      roles: {}, joined: [], removed: [], contrib: {}, contribWeek: '', requests: [], createdByPlayer: false,
    }));
    const st: MockState = { epoch: now(), player: null, playerGuild: null, playerRole: 'member', pending: null, guilds, botXpDay: dayKey(), closed: {} };
    return st;
  }
  private save() { try { localStorage.setItem(MOCK_KEY, JSON.stringify(this.st)); } catch { /* ok */ } }

  // ---------- bots ao longo do tempo ----------
  private botLevel(b: Bot, t = now()) { return Math.min(1000, Math.floor(b.lv0 + (b.gain * Math.max(0, t - this.st.epoch)) / DAY)); }
  private botView(b: Bot, t = now()) {
    const level = this.botLevel(b, t);
    const classId = classAt(b.base, level);
    const power = Math.round(powerAt(level) * b.skill * (0.92 + noise(b.id + dayKey(t)) * 0.16));
    // fase global equivalente (o ACT_CURVE está na escala antiga de atos)
    const maxAct = posToStage(Math.max(1, actAt(level) * (0.85 + b.skill * 0.15)));
    // bosses diários: barras do melhor avanço de hoje (alguns não jogam no dia)
    const plays = noise(b.id + 'd' + dayKey(t)) < b.active;
    const dGold = plays ? Math.max(0.2, 1.5 + 3.2 * (b.skill - 0.55) + noise(b.id + 'g' + dayKey(t)) * 3) : 0;
    const dXp = plays ? Math.max(0.2, 1.5 + 3.2 * (b.skill - 0.55) + noise(b.id + 'x' + dayKey(t)) * 3) : 0;
    // World Boss: tentativas feitas na semana até agora (2/dia nos dias em que jogou)
    const ws = weekStart(WB_RESET_WEEKDAY, t);
    const days = Math.min(7, Math.floor((t - ws) / DAY) + 1);
    let att = 0;
    for (let d = 0; d < days; d++) if (noise(b.id + 'w' + (ws + d * DAY)) < b.active) att += d < days - 1 || noise(b.id + 'h' + dayKey(t)) < 0.5 ? 2 : 1;
    const wbDamage = Math.round(att * wbDamageFor(power) * (0.85 + noise(b.id + 'wd' + ws) * 0.3));
    return { level, classId, power, maxAct, dGold, dXp, wbDamage };
  }

  private guildOfBot(b: Bot): MockGuild | null {
    for (const g of this.st.guilds) {
      if (g.joined.includes(b.id)) return g;
    }
    if (b.guild < 0) return null;
    const g = this.st.guilds[b.guild];
    return g && !g.removed.includes(b.id) && !g.createdByPlayer ? g : null;
  }
  private membersOf(g: MockGuild): Bot[] {
    const idx = this.st.guilds.indexOf(g);
    return this.bots.filter((b) => (b.guild === idx && !g.createdByPlayer && !g.removed.includes(b.id) && !this.st.guilds.some((o) => o !== g && o.joined.includes(b.id))) || g.joined.includes(b.id));
  }

  /** Passada diária: bots dão XP para as guildas; guildas do jogador recebem pedidos de bots. */
  private tick() {
    const today = dayKey();
    const wk = weekKey(WB_RESET_WEEKDAY);
    for (const g of this.st.guilds) {
      if (g.contribWeek !== wk) { g.contrib = {}; g.contribWeek = wk; }
    }
    if (this.st.botXpDay !== today) {
      const days = Math.max(1, Math.round((Date.parse(today) - Date.parse(this.st.botXpDay)) / DAY));
      for (const g of this.st.guilds) {
        const mem = this.membersOf(g);
        for (const b of mem) {
          const xp = Math.round(days * (40 + 120 * b.active));
          g.contrib[b.id] = (g.contrib[b.id] ?? 0) + xp;
          this.addXp(g, xp);
        }
      }
      this.st.botXpDay = today;
    }
    // bots pedem para entrar na guilda do jogador (até 1 pedido novo a cada ~2 min)
    const mine = this.st.guilds.find((g) => g.id === this.st.playerGuild && g.createdByPlayer);
    if (mine && this.st.playerRole !== 'member') {
      const last = mine.requests.reduce((a, r) => Math.max(a, r.at), 0);
      const count = this.membersOf(mine).length + 1;
      if (now() - last > 120_000 && mine.requests.length < 5 && count < guildMaxMembers(mine.level)) {
        const free = this.bots.filter((b) => !this.guildOfBot(b) && this.botLevel(b) >= mine.minLevel && !mine.requests.some((r) => r.id === b.id));
        if (free.length) mine.requests.push({ id: free[Math.floor(noise(String(now() >> 16)) * free.length)].id, at: now() });
      }
    }
    // pedido do jogador: resposta depois de ~20 s
    const p = this.st.pending;
    if (p && now() - p.at > 20_000) {
      const g = this.st.guilds.find((x) => x.id === p.guild);
      this.st.pending = null;
      if (g && this.membersOf(g).length + 1 < guildMaxMembers(g.level) && noise(p.guild + p.at) < 0.8) {
        this.st.playerGuild = g.id; this.st.playerRole = 'member';
      }
    }
    this.save();
  }

  private addXp(g: MockGuild, xp: number) {
    g.xp += xp;
    while (g.level < GUILD_MAX_LEVEL && g.xp >= guildXpToNext(g.level)) { g.xp -= guildXpToNext(g.level); g.level++; }
    if (g.level >= GUILD_MAX_LEVEL) g.xp = Math.min(g.xp, guildXpToNext(g.level));
  }

  // ---------- jogador ----------
  async syncPlayer(p: OnlinePlayer) { this.st.player = p; this.tick(); }

  private playerGuild(): MockGuild | null { return this.st.guilds.find((g) => g.id === this.st.playerGuild) ?? null; }

  // ---------- ranking ----------
  async getRanking(f: RankingFilter, limit = 100): Promise<RankingPage> {
    this.tick();
    const t = now();
    const today = dayKey(t);
    const wk = weekKey(WB_RESET_WEEKDAY, t);
    type Row = Omit<RankingEntry, 'rank'>;
    const rows: Row[] = [];
    const score = (c: RankingFilter['category'], v: { power: number; level: number; maxAct: number; wb: number; dg: number; dx: number }) =>
      c === 'power' ? v.power : c === 'level' ? v.level : c === 'act' ? v.maxAct : c === 'worldBoss' ? v.wb : c === 'dailyGold' ? v.dg : v.dx;
    for (const b of this.bots) {
      const v = this.botView(b, t);
      const g = this.guildOfBot(b);
      rows.push({ id: b.id, nickname: b.nickname, classId: v.classId, level: v.level, guildTag: g?.tag ?? null, guildColor: g?.color ?? null, isPlayer: false,
        score: score(f.category, { power: v.power, level: v.level, maxAct: v.maxAct, wb: v.wbDamage, dg: v.dGold, dx: v.dXp }) });
    }
    const pl = this.st.player;
    if (pl) {
      const g = this.playerGuild();
      rows.push({ id: pl.id, nickname: pl.nickname || 'Você', classId: pl.classId, level: pl.level, guildTag: g?.tag ?? null, guildColor: g?.color ?? null, isPlayer: true,
        score: score(f.category, { power: pl.power, level: pl.level, maxAct: pl.maxAct, wb: pl.wbWeek === wk ? pl.wbDamage : 0, dg: pl.day === today ? pl.dailyGold : 0, dx: pl.day === today ? pl.dailyXp : 0 }) });
    }
    const filtered = rows.filter((r) => (f.classId ? r.classId === f.classId : f.base === 'all' || CLASSES[r.classId].base === f.base) && (f.category === 'power' || f.category === 'level' || f.category === 'act' || r.score > 0));
    filtered.sort((a, b) => b.score - a.score || b.level - a.level);
    const ranked = filtered.map((r, i) => ({ ...r, rank: i + 1 }));
    return { top: ranked.slice(0, limit), me: ranked.find((r) => r.isPlayer) ?? null, total: ranked.length };
  }

  async closeWorldBossWeek(week: string, playerDamage: number) {
    if (this.st.closed[week]) return this.st.closed[week];
    // instante logo antes do reset daquela semana
    const end = Date.parse(week + 'T03:00:00Z') + 7 * DAY - 60_000;
    const dmgs = this.bots.map((b) => this.botView(b, end).wbDamage).filter((d) => d > 0);
    const rank = 1 + dmgs.filter((d) => d > playerDamage).length;
    const res = { rank, total: dmgs.length + 1 };
    this.st.closed[week] = res;
    this.save();
    return res;
  }

  // ---------- guildas ----------
  private summary(g: MockGuild): GuildSummary {
    const mem = this.membersOf(g);
    const mine = g.id === this.st.playerGuild;
    const totalPower = mem.reduce((a, b) => a + this.botView(b).power, 0) + (mine && this.st.player ? this.st.player.power : 0);
    return {
      id: g.id, name: g.name, tag: g.tag, icon: g.icon, color: g.color, desc: g.desc, level: g.level,
      members: mem.length + (mine ? 1 : 0), maxMembers: guildMaxMembers(g.level),
      minLevel: g.minLevel, minPower: g.minPower, approval: g.approval, totalPower,
    };
  }
  private memberInfo(b: Bot, g: MockGuild, leaderId: string): GuildMemberInfo {
    const v = this.botView(b);
    return { id: b.id, nickname: b.nickname, classId: v.classId, level: v.level, power: v.power,
      role: b.id === leaderId ? 'leader' : g.roles[b.id] ?? 'member', contribution: g.contrib[b.id] ?? 0, isPlayer: false };
  }
  private detail(g: MockGuild): GuildDetail {
    const mem = this.membersOf(g).sort((a, b) => this.botLevel(b) - this.botLevel(a));
    const mine = g.id === this.st.playerGuild;
    const playerLeads = mine && this.st.playerRole === 'leader';
    const leaderId = playerLeads ? (this.st.player?.id ?? 'player') : g.createdByPlayer && !mine ? mem[0]?.id ?? '' : mem[0]?.id ?? '';
    const list = mem.map((b) => this.memberInfo(b, g, leaderId));
    if (mine && this.st.player) {
      const p = this.st.player;
      list.unshift({ id: p.id, nickname: p.nickname || 'Você', classId: p.classId, level: p.level, power: p.power, role: this.st.playerRole, contribution: g.contrib[p.id] ?? 0, isPlayer: true });
    }
    const wk = weekKey(WB_RESET_WEEKDAY);
    const wbDamage = mem.reduce((a, b) => a + this.botView(b).wbDamage, 0) + (mine && this.st.player?.wbWeek === wk ? this.st.player.wbDamage : 0);
    const reqs = mine && this.st.playerRole !== 'member'
      ? g.requests.map((r) => this.bots.find((b) => b.id === r.id)).filter((b): b is Bot => !!b).map((b) => ({ ...this.memberInfo(b, g, ''), role: 'member' as GuildRole }))
      : [];
    return { ...this.summary(g), xp: g.xp, xpToNext: guildXpToNext(g.level), memberList: list, requests: reqs, wbDamage };
  }

  async myGuild() { this.tick(); const g = this.playerGuild(); return g ? this.detail(g) : null; }
  async pendingRequest() { this.tick(); return this.st.pending?.guild ?? null; }
  async listGuilds(query = '') {
    this.tick();
    const q = query.trim().toLowerCase();
    return this.st.guilds.filter((g) => !q || g.name.toLowerCase().includes(q) || g.tag.toLowerCase().includes(q)).map((g) => this.summary(g))
      .sort((a, b) => b.level - a.level || b.totalPower - a.totalPower);
  }
  async getGuild(id: string) { this.tick(); const g = this.st.guilds.find((x) => x.id === id); return g ? this.detail(g) : null; }

  async createGuild(input: CreateGuildInput) {
    const g: MockGuild = {
      id: `pg-${now().toString(36)}`, name: input.name.trim(), tag: input.tag.trim().toUpperCase(), icon: input.icon, color: input.color, desc: input.desc.trim(),
      minLevel: input.minLevel, minPower: input.minPower, approval: input.approval,
      xp: 0, level: 1, roles: {}, joined: [], removed: [], contrib: {}, contribWeek: weekKey(WB_RESET_WEEKDAY), requests: [], createdByPlayer: true,
    };
    this.st.guilds.push(g);
    this.st.playerGuild = g.id; this.st.playerRole = 'leader'; this.st.pending = null;
    this.save();
    return this.detail(g);
  }

  async joinGuild(id: string): Promise<JoinResult> {
    const g = this.st.guilds.find((x) => x.id === id);
    const p = this.st.player;
    if (!g || !p) return { status: 'refused', reason: 'Guilda não encontrada.' };
    if (this.st.playerGuild) return { status: 'refused', reason: 'Saia da sua guilda antes.' };
    if (p.level < g.minLevel) return { status: 'refused', reason: `Requer Nv ${g.minLevel}.` };
    if (p.power < g.minPower) return { status: 'refused', reason: `Requer ${g.minPower.toLocaleString('pt-BR')} de Poder.` };
    if (this.membersOf(g).length >= guildMaxMembers(g.level)) return { status: 'refused', reason: 'Guilda cheia.' };
    if (g.approval) { this.st.pending = { guild: g.id, at: now() }; this.save(); return { status: 'requested' }; }
    this.st.playerGuild = g.id; this.st.playerRole = 'member'; this.save();
    return { status: 'joined', guild: this.detail(g) };
  }

  async leaveGuild() {
    const g = this.playerGuild();
    if (!g) return;
    if (g.createdByPlayer && this.st.playerRole === 'leader') {
      const mem = this.membersOf(g);
      if (!mem.length) this.st.guilds = this.st.guilds.filter((x) => x !== g); // vazia: desfaz
      // com membros: a liderança passa para o bot de maior nível (detail() já faz isso quando o jogador sai)
    }
    this.st.playerGuild = null; this.st.playerRole = 'member';
    this.save();
  }

  async setRole(memberId: string, role: GuildRole) {
    const g = this.playerGuild();
    if (!g || this.st.playerRole !== 'leader' || role === 'leader') return g ? this.detail(g) : null;
    g.roles[memberId] = role; this.save();
    return this.detail(g);
  }
  async kick(memberId: string) {
    const g = this.playerGuild();
    if (!g || this.st.playerRole === 'member') return g ? this.detail(g) : null;
    if (this.st.playerRole === 'officer' && g.roles[memberId] === 'officer') return this.detail(g);
    g.joined = g.joined.filter((x) => x !== memberId);
    if (!g.removed.includes(memberId)) g.removed.push(memberId);
    delete g.roles[memberId];
    this.save();
    return this.detail(g);
  }
  async answerRequest(memberId: string, accept: boolean) {
    const g = this.playerGuild();
    if (!g || this.st.playerRole === 'member') return g ? this.detail(g) : null;
    g.requests = g.requests.filter((r) => r.id !== memberId);
    if (accept && this.membersOf(g).length + 1 < guildMaxMembers(g.level)) {
      for (const o of this.st.guilds) { o.joined = o.joined.filter((x) => x !== memberId); if (o !== g && !o.removed.includes(memberId)) o.removed.push(memberId); }
      g.joined.push(memberId);
      g.removed = g.removed.filter((x) => x !== memberId);
    }
    this.save();
    return this.detail(g);
  }

  async contribute(_kind: ContributionKind, xp: number) {
    const g = this.playerGuild();
    if (!g || !this.st.player) return null;
    g.contrib[this.st.player.id] = (g.contrib[this.st.player.id] ?? 0) + xp;
    this.addXp(g, xp);
    this.save();
    return this.detail(g);
  }

  async guildRanking(category: GuildRankingCategory, limit = 50): Promise<GuildRankEntry[]> {
    this.tick();
    const list = this.st.guilds.map((g) => {
      const d = this.detail(g);
      const score = category === 'level' ? g.level * 1e9 + g.xp : category === 'power' ? d.totalPower : d.wbDamage;
      return { guild: this.summary(g), score, isMine: g.id === this.st.playerGuild };
    }).filter((x) => x.guild.members > 0);
    list.sort((a, b) => b.score - a.score);
    return list.slice(0, limit).map((x, i) => ({ ...x, rank: i + 1 }));
  }
}
