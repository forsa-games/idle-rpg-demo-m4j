// =====================================================================
//  Serviço online LOCAL (sem servidor e sem bots): usado quando o Supabase não
//  está configurado. Só existe você — o ranking mostra o seu resultado e as
//  guildas são as que você criar neste navegador. Para testar com outros
//  jogadores, ligue o Supabase (supabase/README.md): aí o jogo usa
//  supabaseOnlineService.ts com as contas de verdade.
//  Estado no localStorage (chave LOCAL_KEY).
// =====================================================================
import { CLASSES } from '../data/classes';
import { GUILD_MAX_LEVEL, guildMaxMembers, guildXpToNext } from '../data/guilds';
import type { GuildRole } from '../data/guilds';
import { dayKey, now, weekKey } from '../data/time';
import { WB_RESET_WEEKDAY } from '../data/worldBoss';
import type {
  ContributionKind, CreateGuildInput, GuildDetail, GuildInvite, GuildRankEntry, GuildRankingCategory, GuildSummary, InviteAnswer, InviteResult, JoinResult,
  OnlinePlayer, OnlineService, RankingFilter, RankingPage,
} from './onlineService';

const LOCAL_KEY = 'idle-roguelike-online-local';

interface LocalGuild {
  id: string; name: string; tag: string; icon: string; color: string; desc: string;
  minLevel: number; minPower: number; approval: boolean;
  xp: number; level: number; contrib: number; contribWeek: string;
}
interface LocalState { player: OnlinePlayer | null; guild: LocalGuild | null }

export class MockOnlineService implements OnlineService {
  readonly kind = 'mock' as const;
  readonly requiresAccount = false;
  private st: LocalState;

  constructor() {
    this.st = this.load();
    // limpa o estado antigo dos bots (versões anteriores)
    try { localStorage.removeItem('idle-roguelike-online-mock'); } catch { /* ok */ }
  }
  private load(): LocalState {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) return JSON.parse(raw) as LocalState;
    } catch { /* sem storage */ }
    return { player: null, guild: null };
  }
  private save() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.st)); } catch { /* ok */ } }

  async syncPlayer(p: OnlinePlayer) { this.st.player = p; this.save(); }

  async getRanking(f: RankingFilter): Promise<RankingPage> {
    const p = this.st.player;
    if (!p) return { top: [], me: null, total: 0 };
    const today = dayKey(), wk = weekKey(WB_RESET_WEEKDAY);
    const score = { power: p.power, level: p.level, act: p.maxAct, worldBoss: p.wbWeek === wk ? p.wbDamage : 0,
      dailyGold: p.day === today ? p.dailyGold : 0, dailyXp: p.day === today ? p.dailyXp : 0 }[f.category];
    const fits = (f.classId ? p.classId === f.classId : f.base === 'all' || CLASSES[p.classId].base === f.base)
      && (f.category === 'power' || f.category === 'level' || f.category === 'act' || score > 0);
    if (!fits) return { top: [], me: null, total: 0 };
    const g = this.st.guild;
    const me = { rank: 1, id: p.id, nickname: p.nickname || 'Você', classId: p.classId, level: p.level, guildTag: g?.tag ?? null, guildColor: g?.color ?? null,
      score, extra: f.category === 'worldBoss' ? p.wbBars : undefined, isPlayer: true };
    return { top: [me], me, total: 1 };
  }

  async closeWorldBossWeek() { return { rank: 1, total: 1 }; }

  // ---------- guildas (só a sua) ----------
  private summary(g: LocalGuild): GuildSummary {
    return { id: g.id, name: g.name, tag: g.tag, icon: g.icon, color: g.color, desc: g.desc, level: g.level, members: 1, maxMembers: guildMaxMembers(g.level),
      minLevel: g.minLevel, minPower: g.minPower, approval: g.approval, totalPower: this.st.player?.power ?? 0 };
  }
  private detail(g: LocalGuild): GuildDetail {
    const p = this.st.player;
    const wk = weekKey(WB_RESET_WEEKDAY);
    return {
      ...this.summary(g), xp: g.xp, xpToNext: guildXpToNext(g.level), requests: [],
      memberList: p ? [{ id: p.id, nickname: p.nickname || 'Você', classId: p.classId, level: p.level, power: p.power, role: 'leader' as GuildRole,
        contribution: g.contribWeek === wk ? g.contrib : 0, isPlayer: true }] : [],
      wbDamage: p && p.wbWeek === wk ? p.wbDamage : 0,
    };
  }
  async myGuild() { return this.st.guild ? this.detail(this.st.guild) : null; }
  async listGuilds(query = '') {
    const g = this.st.guild, q = query.trim().toLowerCase();
    return g && (!q || g.name.toLowerCase().includes(q) || g.tag.toLowerCase().includes(q)) ? [this.summary(g)] : [];
  }
  async getGuild(id: string) { return this.st.guild?.id === id ? this.detail(this.st.guild) : null; }
  async createGuild(input: CreateGuildInput) {
    if (this.st.guild) throw new Error('Saia da sua guilda antes de criar outra.');
    const g: LocalGuild = {
      id: `local-${now().toString(36)}`, name: input.name.trim(), tag: input.tag.trim().toUpperCase(), icon: input.icon, color: input.color, desc: input.desc.trim(),
      minLevel: input.minLevel, minPower: input.minPower, approval: input.approval, xp: 0, level: 1, contrib: 0, contribWeek: weekKey(WB_RESET_WEEKDAY),
    };
    this.st.guild = g;
    this.save();
    return this.detail(g);
  }
  async joinGuild(): Promise<JoinResult> { return { status: 'refused', reason: 'Sem servidor ligado: só dá para criar a sua guilda.' }; }
  async pendingRequest() { return null; }
  async leaveGuild() { this.st.guild = null; this.save(); }
  async setRole() { return this.myGuild(); }
  async kick() { return this.myGuild(); }
  async answerRequest() { return this.myGuild(); }
  async contribute(_kind: ContributionKind, xp: number) {
    const g = this.st.guild;
    if (!g) return null;
    const wk = weekKey(WB_RESET_WEEKDAY);
    g.contrib = (g.contribWeek === wk ? g.contrib : 0) + xp;
    g.contribWeek = wk;
    g.xp += xp;
    while (g.level < GUILD_MAX_LEVEL && g.xp >= guildXpToNext(g.level)) { g.xp -= guildXpToNext(g.level); g.level++; }
    if (g.level >= GUILD_MAX_LEVEL) g.xp = Math.min(g.xp, guildXpToNext(g.level));
    this.save();
    return this.detail(g);
  }
  async guildRanking(category: GuildRankingCategory): Promise<GuildRankEntry[]> {
    const g = this.st.guild;
    if (!g) return [];
    const d = this.detail(g);
    const score = category === 'level' ? g.level * 1e9 + g.xp : category === 'power' ? d.totalPower : d.wbDamage;
    return [{ rank: 1, guild: this.summary(g), score, isMine: true }];
  }

  // ---------- convites (sem servidor não há amigos para convidar) ----------
  async inviteFriend(): Promise<InviteResult> { return { ok: false, error: 'Sem servidor ligado: convites só com contas de verdade.' }; }
  async cancelInvite(): Promise<InviteResult> { return { ok: false, error: 'Convite não encontrado.' }; }
  async sentInvites(): Promise<string[]> { return []; }
  async myInvites(): Promise<GuildInvite[]> { return []; }
  async answerInvite(): Promise<InviteAnswer> { return { status: 'refused', reason: 'Convite não encontrado.' }; }
}
