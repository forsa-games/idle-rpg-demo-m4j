// =====================================================================
//  Amigos sem servidor: os "outros jogadores" vêm do ranking local. Sem bots,
//  só existe você, então a lista fica vazia — com o Supabase ligado o jogo usa
//  supabaseFriendService.ts e os jogadores de verdade. (Se o ranking local tiver
//  outros jogadores, eles aceitam pedidos sozinhos depois de alguns segundos.)
//  Tudo no localStorage.
//  Mesmas regras do servidor: limite de amigos e de pedidos pendentes.
// =====================================================================
import { CLASSES } from '../data/classes';
import { PROMOTIONS } from '../data/promotions';
import { online } from './onlineService';
import type { RankingEntry } from './onlineService';
import type { FriendProfile, FriendRelation, FriendResult, FriendSearchResult, FriendService, FriendsState, PublicProfile } from './friendTypes';
import { MAX_FRIENDS, MAX_PENDING_OUT, friendMessage } from './friendTypes';

const KEY = 'idle-roguelike-friends-mock';
/** pedido de um bot para você a cada ~3 min (no máximo 3 esperando) */
const INCOMING_EVERY = 180_000;

interface Rel { id: string; at: number }
interface MockFriends { friends: Rel[]; incoming: Rel[]; outgoing: Rel[]; lastIncoming: number }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

export class MockFriendService implements FriendService {
  readonly kind = 'mock' as const;
  readonly requiresAccount = false;
  private st: MockFriends;
  private pool: Map<string, FriendProfile> | null = null;
  private poolAt = 0;

  constructor() {
    this.st = this.load();
  }

  private load(): MockFriends {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as MockFriends;
    } catch { /* sem storage */ }
    // o primeiro pedido de um bot chega ~1 min depois
    return { friends: [], incoming: [], outgoing: [], lastIncoming: Date.now() - INCOMING_EVERY + 60_000 };
  }
  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch { /* ok */ } }

  /** Os "outros jogadores": bots do ranking simulado (atualizados a cada minuto). */
  private async players(): Promise<Map<string, FriendProfile>> {
    if (this.pool && Date.now() - this.poolAt < 60_000) return this.pool;
    const [power, act] = await Promise.all([
      online.getRanking({ category: 'power', base: 'all' }, 300),
      online.getRanking({ category: 'act', base: 'all' }, 300),
    ]);
    const acts = new Map(act.top.map((e) => [e.id, e.score]));
    const map = new Map<string, FriendProfile>();
    const t = Date.now(), bucket = Math.floor(t / 600_000);
    for (const e of power.top) {
      if (e.isPlayer) continue;
      map.set(e.id, this.profileOf(e, acts.get(e.id) ?? 1, t, bucket));
    }
    this.pool = map;
    this.poolAt = t;
    return map;
  }
  private profileOf(e: RankingEntry, maxAct: number, t: number, bucket: number): FriendProfile {
    const on = hash(`${e.id}|${bucket}`) < 0.3;
    return {
      id: e.id, nickname: e.nickname, classId: CLASSES[e.classId] ? e.classId : 'swordsman', level: e.level, power: e.score,
      maxAct, promotion: PROMOTIONS.filter((p) => e.level >= p.level).length,
      guildTag: e.guildTag, guildColor: e.guildColor,
      online: on, lastSeen: on ? t : t - Math.round((0.05 + hash(`${e.id}|ls|${bucket}`) * 72) * 3_600_000),
    };
  }

  /** Bots respondem aos seus pedidos e às vezes mandam pedidos. */
  private tick(pool: Map<string, FriendProfile>) {
    const t = Date.now();
    let changed = false;
    // seus pedidos: resposta depois de 8–25 s (85% aceitam)
    for (const o of [...this.st.outgoing]) {
      const wait = 8_000 + hash(`${o.id}|w|${o.at}`) * 17_000;
      if (t - o.at < wait) continue;
      this.st.outgoing = this.st.outgoing.filter((x) => x !== o);
      if (hash(`${o.id}|a|${o.at}`) < 0.85 && this.st.friends.length < MAX_FRIENDS) this.st.friends.push({ id: o.id, at: t });
      changed = true;
    }
    // de vez em quando um bot manda pedido
    if (t - this.st.lastIncoming > INCOMING_EVERY && this.st.incoming.length < 3 && this.st.friends.length < MAX_FRIENDS) {
      const taken = new Set([...this.st.friends, ...this.st.incoming, ...this.st.outgoing].map((r) => r.id));
      const free = [...pool.values()].filter((p) => !taken.has(p.id));
      if (free.length) this.st.incoming.push({ id: free[Math.floor(hash(`in|${t >> 12}`) * free.length)].id, at: t });
      this.st.lastIncoming = t;
      changed = true;
    }
    if (changed) this.save();
  }

  private relation(id: string): FriendRelation {
    if (this.st.friends.some((r) => r.id === id)) return 'friend';
    if (this.st.incoming.some((r) => r.id === id)) return 'incoming';
    if (this.st.outgoing.some((r) => r.id === id)) return 'outgoing';
    return 'none';
  }

  async publish(_p: PublicProfile): Promise<void> { /* no simulado ninguém lê o seu perfil */ }

  async list(): Promise<FriendsState> {
    const pool = await this.players();
    this.tick(pool);
    const prof = (r: { id: string }) => pool.get(r.id);
    return {
      friends: this.st.friends.filter(prof).map((r) => ({ ...prof(r)!, since: r.at })),
      incoming: this.st.incoming.filter(prof).map((r) => ({ profile: prof(r)!, at: r.at })),
      outgoing: this.st.outgoing.filter(prof).map((r) => ({ profile: prof(r)!, at: r.at })),
    };
  }

  async search(query: string): Promise<FriendSearchResult[]> {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const pool = await this.players();
    return [...pool.values()]
      .filter((p) => p.nickname.toLowerCase().includes(q))
      .sort((a, b) => Number(b.nickname.toLowerCase().startsWith(q)) - Number(a.nickname.toLowerCase().startsWith(q)) || b.level - a.level)
      .slice(0, 20)
      .map((profile) => ({ profile, relation: this.relation(profile.id) }));
  }

  async request(id: string): Promise<FriendResult> {
    const pool = await this.players();
    if (!pool.has(id)) return friendMessage('not_found');
    const rel = this.relation(id);
    if (rel === 'friend') return friendMessage('already_friends');
    if (rel === 'outgoing') return friendMessage('already_sent');
    if (this.st.friends.length >= MAX_FRIENDS) return friendMessage('my_limit');
    if (rel === 'incoming') return this.respond(id, true); // os dois pediram: vira amizade
    if (this.st.outgoing.length >= MAX_PENDING_OUT) return friendMessage('too_many_pending');
    this.st.outgoing.push({ id, at: Date.now() });
    this.save();
    return friendMessage('sent');
  }

  async respond(id: string, accept: boolean): Promise<FriendResult> {
    if (!this.st.incoming.some((r) => r.id === id)) return friendMessage('not_found');
    if (accept && this.st.friends.length >= MAX_FRIENDS) return friendMessage('my_limit');
    this.st.incoming = this.st.incoming.filter((r) => r.id !== id);
    if (accept) this.st.friends.push({ id, at: Date.now() });
    this.save();
    return friendMessage(accept ? 'accepted' : 'declined');
  }

  async remove(id: string): Promise<FriendResult> {
    const before = this.st.friends.length + this.st.outgoing.length;
    this.st.friends = this.st.friends.filter((r) => r.id !== id);
    this.st.outgoing = this.st.outgoing.filter((r) => r.id !== id);
    if (this.st.friends.length + this.st.outgoing.length === before) return friendMessage('not_found');
    this.save();
    return friendMessage('removed');
  }
}
