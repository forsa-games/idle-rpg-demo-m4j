// =====================================================================
//  Amigos no Supabase (tabelas e funções em
//  supabase/migrations/20261218000050_friends.sql).
//  - Perfil público: cada jogador grava só a própria linha de player_profiles
//    (e o "visto agora", que diz se está online).
//  - Pedir, aceitar/recusar e remover: só pelas funções friend_request,
//    friend_respond e friend_remove, que rodam no servidor e conferem as regras.
//    O jogo não consegue escrever direto na tabela friendships.
// =====================================================================
import type { SupabaseClient } from '@supabase/supabase-js';
import { CLASSES } from '../data/classes';
import type { ClassId } from '../types';
import type { FriendProfile, FriendRelation, FriendResult, FriendSearchResult, FriendService, FriendsState, PublicProfile } from './friendTypes';
import { EMPTY_FRIENDS, ONLINE_WINDOW_MS, friendMessage } from './friendTypes';

interface ProfileRow {
  user_id: string; nickname: string; class_id: string; level: number; power: number; max_act: number;
  promotion: number; guild_tag: string | null; guild_color: string | null; last_seen: string;
}
interface FriendshipRow { user_a: string; user_b: string; requested_by: string; status: 'pending' | 'accepted'; created_at: string; accepted_at: string | null }

const PROFILE_COLS = 'user_id, nickname, class_id, level, power, max_act, promotion, guild_tag, guild_color, last_seen';

function toProfile(r: ProfileRow, now: number): FriendProfile {
  const seen = new Date(r.last_seen).getTime();
  return {
    id: r.user_id, nickname: r.nickname || '(sem nick)', classId: (CLASSES[r.class_id as ClassId] ? r.class_id : 'swordsman') as ClassId,
    level: r.level, power: Number(r.power), maxAct: r.max_act, promotion: r.promotion,
    guildTag: r.guild_tag, guildColor: r.guild_color,
    online: now - seen < ONLINE_WINDOW_MS, lastSeen: seen,
  };
}

export class SupabaseFriendService implements FriendService {
  readonly kind = 'supabase' as const;
  readonly requiresAccount = true;

  constructor(private sb: SupabaseClient, private uid: () => string | null) {}

  async publish(p: PublicProfile): Promise<void> {
    const id = this.uid();
    if (!id) return;
    const now = new Date().toISOString();
    const { error } = await this.sb.from('player_profiles').upsert({
      user_id: id, nickname: p.nickname, class_id: p.classId, level: p.level, power: p.power, max_act: p.maxAct,
      promotion: p.promotion, guild_tag: p.guildTag, guild_color: p.guildColor, last_seen: now, updated_at: now,
    });
    if (error) throw new Error(error.message);
  }

  /** Linhas de amizade em que o jogador aparece (o RLS só devolve as dele). */
  private async rows(): Promise<FriendshipRow[]> {
    const { data, error } = await this.sb.from('friendships').select('user_a, user_b, requested_by, status, created_at, accepted_at');
    if (error) throw new Error(error.message);
    return (data ?? []) as FriendshipRow[];
  }

  async list(): Promise<FriendsState> {
    const me = this.uid();
    if (!me) return EMPTY_FRIENDS;
    const rows = await this.rows();
    if (!rows.length) return EMPTY_FRIENDS;
    const other = (r: FriendshipRow) => (r.user_a === me ? r.user_b : r.user_a);
    const { data, error } = await this.sb.from('player_profiles').select(PROFILE_COLS).in('user_id', rows.map(other));
    if (error) throw new Error(error.message);
    const now = Date.now();
    const prof = new Map(((data ?? []) as ProfileRow[]).map((r) => [r.user_id, toProfile(r, now)]));
    const out: FriendsState = { friends: [], incoming: [], outgoing: [] };
    for (const r of rows) {
      const p = prof.get(other(r));
      if (!p) continue;
      const at = new Date(r.created_at).getTime();
      if (r.status === 'accepted') out.friends.push({ ...p, since: new Date(r.accepted_at ?? r.created_at).getTime() });
      else if (r.requested_by === me) out.outgoing.push({ profile: p, at });
      else out.incoming.push({ profile: p, at });
    }
    return out;
  }

  async search(query: string): Promise<FriendSearchResult[]> {
    const me = this.uid();
    // tira os curingas do LIKE para a busca ser pelo texto digitado
    const q = query.trim().replace(/[%_\\,()]/g, '');
    if (!me || q.length < 2) return [];
    const [{ data, error }, rows] = await Promise.all([
      this.sb.from('player_profiles').select(PROFILE_COLS).ilike('nickname', `%${q}%`).neq('user_id', me).order('level', { ascending: false }).limit(20),
      this.rows(),
    ]);
    if (error) throw new Error(error.message);
    const rel = new Map<string, FriendRelation>();
    for (const r of rows) {
      const o = r.user_a === me ? r.user_b : r.user_a;
      rel.set(o, r.status === 'accepted' ? 'friend' : r.requested_by === me ? 'outgoing' : 'incoming');
    }
    const now = Date.now();
    return ((data ?? []) as ProfileRow[]).map((r) => ({ profile: toProfile(r, now), relation: rel.get(r.user_id) ?? 'none' }));
  }

  private async call(fn: string, args: Record<string, unknown>): Promise<FriendResult> {
    if (!this.uid()) return friendMessage('auth');
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) return { ok: false, error: 'Não deu para falar com o servidor. Tente de novo.' };
    return friendMessage(String(data));
  }

  request(id: string) { return this.call('friend_request', { target: id }); }
  respond(id: string, accept: boolean) { return this.call('friend_respond', { other: id, accept }); }
  remove(id: string) { return this.call('friend_remove', { other: id }); }
}
