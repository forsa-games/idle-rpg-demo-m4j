// =====================================================================
//  Ranking, World Boss e guildas no Supabase (jogadores de verdade).
//  Tabelas e funções: supabase/migrations/20261218000100_online.sql.
//  - Ranking: lido de player_profiles (e world_boss_scores para o World Boss).
//  - Guildas: leitura direta; criar, entrar, sair, cargos, expulsar, pedidos e
//    contribuições só pelas funções guild_* (o servidor confere as regras).
//  Precisa estar logado: sem conta tudo vem vazio (a UI mostra "Entrar").
// =====================================================================
import type { SupabaseClient } from '@supabase/supabase-js';
import { CLASSES } from '../data/classes';
import { guildMaxMembers, guildXpToNext } from '../data/guilds';
import type { GuildRole } from '../data/guilds';
import { dayKey, weekKey } from '../data/time';
import { WB_RESET_WEEKDAY } from '../data/worldBoss';
import type { ClassId } from '../types';
import type {
  ContributionKind, CreateGuildInput, GuildDetail, GuildInvite, GuildMemberInfo, GuildRankEntry, GuildRankingCategory, GuildSummary,
  InviteAnswer, InviteResult, JoinResult, OnlinePlayer, OnlineService, RankingEntry, RankingFilter, RankingPage,
} from './onlineService';
import { GUILD_INVITE_DAYS } from './onlineService';

const wk = () => weekKey(WB_RESET_WEEKDAY);
const cls = (c: string): ClassId => (CLASSES[c as ClassId] ? (c as ClassId) : 'swordsman');
const EMPTY_PAGE: RankingPage = { top: [], me: null, total: 0 };

interface ProfileLite { user_id: string; nickname: string; class_id: string; level: number; power: number; guild_tag: string | null; guild_color: string | null }
interface SummaryRow {
  id: string; name: string; tag: string; icon: string; color: string; descr: string; level: number; xp: number;
  min_level: number; min_power: number; approval: boolean; members: number; total_power: number;
}

const JOIN_MSG: Record<string, string> = {
  auth: 'Entre numa conta para entrar em guildas.',
  no_profile: 'Seu perfil ainda não foi publicado. Tente de novo em alguns segundos.',
  in_guild: 'Saia da sua guilda antes.',
  not_found: 'Guilda não encontrada.',
  level: 'Seu nível é menor que o mínimo da guilda.',
  power: 'Seu Poder é menor que o mínimo da guilda.',
  full: 'Guilda cheia.',
};
const CREATE_MSG: Record<string, string> = {
  auth: 'Entre numa conta para criar uma guilda.',
  no_profile: 'Seu perfil ainda não foi publicado. Tente de novo em alguns segundos.',
  in_guild: 'Saia da sua guilda antes de criar outra.',
  level: 'Nível insuficiente para criar guilda.',
  name: 'O nome precisa ter de 3 a 24 letras.',
  tag: 'A tag precisa ter 3 ou 4 letras/números.',
  name_taken: 'Já existe uma guilda com esse nome.',
  tag_taken: 'Já existe uma guilda com essa tag.',
};
const INVITE_MSG: Record<string, InviteResult> = {
  sent: { ok: true, info: 'Convite enviado. Ele aparece nos Pedidos do seu amigo.' },
  ok: { ok: true, info: 'Convite cancelado.' },
  auth: { ok: false, error: 'Entre numa conta para convidar.' },
  self: { ok: false, error: 'Você não pode se convidar.' },
  forbidden: { ok: false, error: 'Só o líder e os oficiais podem convidar.' },
  not_friend: { ok: false, error: 'Só dá para convidar amigos.' },
  in_guild: { ok: false, error: 'Esse jogador já está em uma guilda.' },
  already: { ok: false, error: 'Esse amigo já tem um convite da sua guilda.' },
  full: { ok: false, error: 'Sua guilda está cheia.' },
  too_many: { ok: false, error: 'Sua guilda já tem 30 convites esperando resposta.' },
  not_found: { ok: false, error: 'Convite não encontrado.' },
};
const ANSWER_MSG: Record<string, string> = {
  auth: 'Entre numa conta para entrar em guildas.',
  no_profile: 'Seu perfil ainda não foi publicado. Tente de novo em alguns segundos.',
  not_found: 'Esse convite não vale mais (venceu, foi cancelado ou quem convidou não é mais líder/oficial).',
  in_guild: 'Saia da sua guilda antes.',
  full: 'A guilda está cheia.',
};
const OFFLINE: InviteResult = { ok: false, error: 'Não deu para falar com o servidor. Tente de novo.' };

export class SupabaseOnlineService implements OnlineService {
  readonly kind = 'remote' as const;
  readonly requiresAccount = true;

  constructor(private sb: SupabaseClient, private uid: () => string | null) {}

  // ---------- jogador ----------
  async syncPlayer(p: OnlinePlayer): Promise<void> {
    const id = this.uid();
    if (!id) return;
    const now = new Date().toISOString();
    const { error } = await this.sb.from('player_profiles').upsert({
      user_id: id, nickname: p.nickname, class_id: p.classId, base: p.base, level: p.level, power: p.power, max_act: p.maxAct,
      day: p.day, daily_gold: p.dailyGold, daily_xp: p.dailyXp, last_seen: now, updated_at: now,
    });
    if (error) throw new Error(error.message);
    if (p.wbWeek && p.wbDamage > 0) {
      const r = await this.sb.from('world_boss_scores').upsert({ user_id: id, week: p.wbWeek, damage: p.wbDamage, bars: p.wbBars, updated_at: now });
      if (r.error) throw new Error(r.error.message);
    }
  }

  // ---------- ranking ----------
  async getRanking(f: RankingFilter, limit = 100): Promise<RankingPage> {
    const me = this.uid();
    if (!me) return EMPTY_PAGE;
    return f.category === 'worldBoss' ? this.wbRanking(f, limit, me) : this.profileRanking(f, limit, me);
  }

  private async profileRanking(f: RankingFilter, limit: number, me: string): Promise<RankingPage> {
    const col = { power: 'power', level: 'level', act: 'max_act', dailyGold: 'daily_gold', dailyXp: 'daily_xp', worldBoss: '' }[f.category];
    const daily = f.category === 'dailyGold' || f.category === 'dailyXp';
    const today = dayKey();
    // mesmos filtros em todas as consultas (topo, posição e total)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filt = (qb: any) => {
      let b = qb;
      if (f.classId) b = b.eq('class_id', f.classId); else if (f.base !== 'all') b = b.eq('base', f.base);
      if (daily) b = b.eq('day', today).gt(col, 0);
      return b;
    };
    const cols = `user_id, nickname, class_id, level, power, guild_tag, guild_color, ${col}`;
    const [top, mine, total] = await Promise.all([
      filt(this.sb.from('player_profiles').select(cols)).order(col, { ascending: false }).order('level', { ascending: false }).limit(limit),
      this.sb.from('player_profiles').select(cols).eq('user_id', me).maybeSingle(),
      filt(this.sb.from('player_profiles').select('user_id', { count: 'exact', head: true })),
    ]);
    if (top.error) throw new Error(top.error.message);
    const rows = (top.data ?? []) as (ProfileLite & Record<string, number>)[];
    const entry = (r: ProfileLite & Record<string, number>, rank: number): RankingEntry => ({
      rank, id: r.user_id, nickname: r.nickname || '(sem nick)', classId: cls(r.class_id), level: r.level,
      guildTag: r.guild_tag, guildColor: r.guild_color, score: Number(r[col]), isPlayer: r.user_id === me,
    });
    const list = rows.map((r, i) => entry(r, i + 1));
    let meEntry = list.find((e) => e.isPlayer) ?? null;
    const myRow = mine.data as (ProfileLite & Record<string, number> & { base?: string; day?: string }) | null;
    if (!meEntry && myRow) {
      const fits = (f.classId ? myRow.class_id === f.classId : f.base === 'all' || CLASSES[cls(myRow.class_id)].base === f.base)
        && (!daily || (myRow.day === today && Number(myRow[col]) > 0));
      if (fits) {
        const above = await filt(this.sb.from('player_profiles').select('user_id', { count: 'exact', head: true })).gt(col, myRow[col]);
        meEntry = entry(myRow, (above.count ?? 0) + 1);
      }
    }
    return { top: list, me: meEntry, total: total.count ?? list.length };
  }

  private async wbRanking(f: RankingFilter, limit: number, me: string): Promise<RankingPage> {
    const week = wk();
    const sel = 'user_id, damage, bars, player_profiles!inner(nickname, class_id, base, level, guild_tag, guild_color)';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filt = (qb: any) => {
      let b = qb.eq('week', week).gt('damage', 0);
      if (f.classId) b = b.eq('player_profiles.class_id', f.classId); else if (f.base !== 'all') b = b.eq('player_profiles.base', f.base);
      return b;
    };
    const [top, mine, total] = await Promise.all([
      filt(this.sb.from('world_boss_scores').select(sel)).order('damage', { ascending: false }).limit(limit),
      this.sb.from('world_boss_scores').select(sel).eq('week', week).eq('user_id', me).maybeSingle(),
      filt(this.sb.from('world_boss_scores').select('user_id, player_profiles!inner(base, class_id)', { count: 'exact', head: true })),
    ]);
    if (top.error) throw new Error(top.error.message);
    type WbRow = { user_id: string; damage: number; bars: number; player_profiles: Omit<ProfileLite, 'user_id' | 'power'> & { base: string } };
    const entry = (r: WbRow, rank: number): RankingEntry => ({
      rank, id: r.user_id, nickname: r.player_profiles.nickname || '(sem nick)', classId: cls(r.player_profiles.class_id), level: r.player_profiles.level,
      guildTag: r.player_profiles.guild_tag, guildColor: r.player_profiles.guild_color, score: Number(r.damage), extra: Number(r.bars), isPlayer: r.user_id === me,
    });
    const list = ((top.data ?? []) as unknown as WbRow[]).map((r, i) => entry(r, i + 1));
    let meEntry = list.find((e) => e.isPlayer) ?? null;
    const myRow = mine.data as unknown as WbRow | null;
    if (!meEntry && myRow && Number(myRow.damage) > 0) {
      const above = await filt(this.sb.from('world_boss_scores').select('user_id, player_profiles!inner(base, class_id)', { count: 'exact', head: true })).gt('damage', myRow.damage);
      meEntry = entry(myRow, (above.count ?? 0) + 1);
    }
    return { top: list, me: meEntry, total: total.count ?? list.length };
  }

  async closeWorldBossWeek(week: string, playerDamage: number) {
    const [above, total] = await Promise.all([
      this.sb.from('world_boss_scores').select('user_id', { count: 'exact', head: true }).eq('week', week).gt('damage', playerDamage),
      this.sb.from('world_boss_scores').select('user_id', { count: 'exact', head: true }).eq('week', week).gt('damage', 0),
    ]);
    if (above.error) throw new Error(above.error.message);
    return { rank: (above.count ?? 0) + 1, total: Math.max(total.count ?? 0, 1) };
  }

  // ---------- guildas ----------
  private summary(r: SummaryRow): GuildSummary {
    return {
      id: r.id, name: r.name, tag: r.tag, icon: r.icon, color: r.color, desc: r.descr, level: r.level,
      members: r.members, maxMembers: guildMaxMembers(r.level), minLevel: r.min_level, minPower: Number(r.min_power),
      approval: r.approval, totalPower: Number(r.total_power),
    };
  }
  private async summaries(q?: string, ids?: string[]): Promise<SummaryRow[]> {
    const { data, error } = await this.sb.rpc('guild_summaries', { p_q: q ?? null, p_ids: ids ?? null });
    if (error) throw new Error(error.message);
    return (data ?? []) as SummaryRow[];
  }

  async getGuild(id: string): Promise<GuildDetail | null> {
    const me = this.uid();
    if (!me) return null;
    const week = wk();
    const [sum, mem, req] = await Promise.all([
      this.summaries(undefined, [id]),
      this.sb.from('guild_members').select('user_id, role, contrib, contrib_week, player_profiles!inner(nickname, class_id, level, power)').eq('guild_id', id),
      this.sb.from('guild_requests').select('user_id, player_profiles!inner(nickname, class_id, level, power)').eq('guild_id', id),
    ]);
    const s = sum[0];
    if (!s) return null;
    if (mem.error) throw new Error(mem.error.message);
    type M = { user_id: string; role?: GuildRole; contrib?: number; contrib_week?: string; player_profiles: { nickname: string; class_id: string; level: number; power: number } };
    const info = (m: M): GuildMemberInfo => ({
      id: m.user_id, nickname: m.player_profiles.nickname || '(sem nick)', classId: cls(m.player_profiles.class_id), level: m.player_profiles.level,
      power: Number(m.player_profiles.power), role: m.role ?? 'member', contribution: m.contrib_week === week ? Number(m.contrib ?? 0) : 0, isPlayer: m.user_id === me,
    });
    const order: Record<GuildRole, number> = { leader: 0, officer: 1, member: 2 };
    const memberList = ((mem.data ?? []) as unknown as M[]).map(info).sort((a, b) => order[a.role] - order[b.role] || b.level - a.level);
    // o RLS só devolve pedidos para líder/oficiais
    const requests = ((req.data ?? []) as unknown as M[]).map(info);
    let wbDamage = 0;
    if (memberList.length) {
      const wb = await this.sb.from('world_boss_scores').select('damage').eq('week', week).in('user_id', memberList.map((m) => m.id));
      wbDamage = ((wb.data ?? []) as { damage: number }[]).reduce((a, r) => a + Number(r.damage), 0);
    }
    return { ...this.summary(s), xp: Number(s.xp), xpToNext: guildXpToNext(s.level), memberList, requests, wbDamage };
  }

  async myGuild(): Promise<GuildDetail | null> {
    const me = this.uid();
    if (!me) return null;
    const { data, error } = await this.sb.from('guild_members').select('guild_id').eq('user_id', me).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? this.getGuild((data as { guild_id: string }).guild_id) : null;
  }

  async listGuilds(query = ''): Promise<GuildSummary[]> {
    if (!this.uid()) return [];
    return (await this.summaries(query.trim().replace(/[%_\\]/g, ''))).map((r) => this.summary(r));
  }

  async createGuild(input: CreateGuildInput): Promise<GuildDetail> {
    const { data, error } = await this.sb.rpc('guild_create', {
      p_name: input.name, p_tag: input.tag, p_icon: input.icon, p_color: input.color, p_descr: input.desc,
      p_min_level: input.minLevel, p_min_power: input.minPower, p_approval: input.approval, p_week: wk(),
    });
    if (error) throw new Error('Não deu para falar com o servidor. Tente de novo.');
    const r = data as { id?: string; error?: string };
    if (!r?.id) throw new Error(CREATE_MSG[r?.error ?? ''] ?? 'Não deu para criar a guilda.');
    const g = await this.getGuild(r.id);
    if (!g) throw new Error('Guilda criada, mas não deu para carregar. Abra o menu de novo.');
    return g;
  }

  async joinGuild(id: string): Promise<JoinResult> {
    const { data, error } = await this.sb.rpc('guild_join', { p_guild: id, p_week: wk() });
    if (error) return { status: 'refused', reason: 'Não deu para falar com o servidor. Tente de novo.' };
    const code = String(data);
    if (code === 'requested') return { status: 'requested' };
    if (code === 'joined') {
      const g = await this.getGuild(id);
      return g ? { status: 'joined', guild: g } : { status: 'refused', reason: 'Entrou, mas não deu para carregar a guilda.' };
    }
    return { status: 'refused', reason: JOIN_MSG[code] ?? 'Não deu para entrar.' };
  }

  async pendingRequest(): Promise<string | null> {
    const me = this.uid();
    if (!me) return null;
    const { data } = await this.sb.from('guild_requests').select('guild_id').eq('user_id', me).maybeSingle();
    return (data as { guild_id: string } | null)?.guild_id ?? null;
  }

  async leaveGuild(): Promise<void> {
    const { error } = await this.sb.rpc('guild_leave');
    if (error) throw new Error(error.message);
  }

  private async thenMine(fn: string, args: Record<string, unknown>) {
    const { error } = await this.sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return this.myGuild();
  }
  setRole(memberId: string, role: GuildRole) { return this.thenMine('guild_set_role', { p_member: memberId, p_role: role }); }
  kick(memberId: string) { return this.thenMine('guild_kick', { p_member: memberId }); }
  answerRequest(memberId: string, accept: boolean) { return this.thenMine('guild_answer', { p_member: memberId, p_accept: accept, p_week: wk() }); }
  contribute(_kind: ContributionKind, xp: number) { return this.thenMine('guild_contribute', { p_xp: xp, p_week: wk() }); }

  async guildRanking(category: GuildRankingCategory, limit = 50): Promise<GuildRankEntry[]> {
    const me = this.uid();
    if (!me) return [];
    const [rows, mine, wb] = await Promise.all([
      this.summaries(),
      this.sb.from('guild_members').select('guild_id').eq('user_id', me).maybeSingle(),
      category === 'worldBoss' ? this.sb.rpc('guild_wb', { p_week: wk() }) : Promise.resolve({ data: [] as { guild_id: string; damage: number }[] }),
    ]);
    const dmg = new Map(((wb.data ?? []) as { guild_id: string; damage: number }[]).map((r) => [r.guild_id, Number(r.damage)]));
    const myId = (mine.data as { guild_id: string } | null)?.guild_id;
    const list = rows.filter((r) => r.members > 0).map((r) => ({
      guild: this.summary(r),
      score: category === 'level' ? r.level * 1e9 + Number(r.xp) : category === 'power' ? Number(r.total_power) : dmg.get(r.id) ?? 0,
      isMine: r.id === myId,
    }));
    list.sort((a, b) => b.score - a.score);
    return list.slice(0, limit).map((x, i) => ({ ...x, rank: i + 1 }));
  }

  // ---------- convites para amigos ----------
  private async inviteRpc(fn: string, userId: string): Promise<InviteResult> {
    const { data, error } = await this.sb.rpc(fn, { p_target: userId });
    if (error) return OFFLINE;
    return INVITE_MSG[String(data)] ?? { ok: false, error: 'Não deu certo. Tente de novo.' };
  }
  inviteFriend(userId: string) { return this.inviteRpc('guild_invite', userId); }
  cancelInvite(userId: string) { return this.inviteRpc('guild_invite_cancel', userId); }

  async sentInvites(): Promise<string[]> {
    const me = this.uid();
    if (!me) return [];
    const mine = await this.sb.from('guild_members').select('guild_id, role').eq('user_id', me).maybeSingle();
    const m = mine.data as { guild_id: string; role: GuildRole } | null;
    if (!m || m.role === 'member') return [];
    const since = new Date(Date.now() - GUILD_INVITE_DAYS * 86_400_000).toISOString();
    const { data, error } = await this.sb.from('guild_invites').select('user_id').eq('guild_id', m.guild_id).gte('created_at', since);
    if (error) throw new Error(error.message);
    return ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  }

  async myInvites(): Promise<GuildInvite[]> {
    if (!this.uid()) return [];
    const { data, error } = await this.sb.rpc('guild_my_invites');
    if (error) throw new Error(error.message);
    type R = { guild_id: string; name: string; tag: string; icon: string; color: string; level: number; members: number; inviter: string; created_at: string };
    return ((data ?? []) as R[]).map((r) => ({
      guildId: r.guild_id, name: r.name, tag: r.tag, icon: r.icon, color: r.color, level: r.level, members: r.members,
      maxMembers: guildMaxMembers(r.level), inviter: r.inviter || '(sem nick)', at: Date.parse(r.created_at),
    }));
  }

  async answerInvite(guildId: string, accept: boolean): Promise<InviteAnswer> {
    const { data, error } = await this.sb.rpc('guild_invite_answer', { p_guild: guildId, p_accept: accept, p_week: wk() });
    if (error) return { status: 'refused', reason: 'Não deu para falar com o servidor. Tente de novo.' };
    const code = String(data);
    if (code === 'declined') return { status: 'declined' };
    if (code === 'joined') {
      const g = await this.getGuild(guildId);
      return g ? { status: 'joined', guild: g } : { status: 'refused', reason: 'Entrou, mas não deu para carregar a guilda.' };
    }
    return { status: 'refused', reason: ANSWER_MSG[code] ?? 'Não deu para entrar.' };
  }
}
