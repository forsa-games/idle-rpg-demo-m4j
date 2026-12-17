// Tipos, limites e mensagens da lista de amigos (sem implementação). A instância fica em friendService.ts.
import type { ClassId } from '../types';

/** Máximo de amigos por jogador (o servidor confere). */
export const MAX_FRIENDS = 50;
/** Máximo de pedidos enviados esperando resposta. */
export const MAX_PENDING_OUT = 20;
/** Visto há menos que isso = online (o perfil é publicado a cada ~15 s com o jogo aberto). */
export const ONLINE_WINDOW_MS = 120_000;

/** O que cada jogador publica sobre si (perfil público). */
export interface PublicProfile {
  nickname: string;
  classId: ClassId;
  level: number;
  power: number;
  /** fase global mais alta liberada (1..400) */
  maxAct: number;
  promotion: number;
  guildTag: string | null;
  guildColor: string | null;
}

export interface FriendProfile extends PublicProfile {
  id: string;
  online: boolean;
  /** última vez visto (ms) */
  lastSeen: number;
}

export interface FriendRequest { profile: FriendProfile; at: number }
export interface FriendsState {
  friends: (FriendProfile & { since: number })[];
  /** pedidos recebidos */
  incoming: FriendRequest[];
  /** pedidos enviados */
  outgoing: FriendRequest[];
}
export type FriendRelation = 'none' | 'friend' | 'incoming' | 'outgoing';
export interface FriendSearchResult { profile: FriendProfile; relation: FriendRelation }
export type FriendResult = { ok: true; info?: string } | { ok: false; error: string };

export interface FriendService {
  readonly kind: 'mock' | 'supabase';
  /** precisa estar logado numa conta para ter amigos */
  readonly requiresAccount: boolean;
  /** Publica/atualiza o perfil público (e marca "visto agora"). */
  publish(p: PublicProfile): Promise<void>;
  list(): Promise<FriendsState>;
  /** Busca jogadores pelo nickname (mín. 2 letras). */
  search(query: string): Promise<FriendSearchResult[]>;
  /** Envia pedido (se o outro já tinha pedido, vira amizade na hora). */
  request(id: string): Promise<FriendResult>;
  /** Responde a um pedido recebido. */
  respond(id: string, accept: boolean): Promise<FriendResult>;
  /** Cancela um pedido enviado ou desfaz uma amizade. */
  remove(id: string): Promise<FriendResult>;
}

export const EMPTY_FRIENDS: FriendsState = { friends: [], incoming: [], outgoing: [] };

/** Mensagens das respostas (códigos iguais aos das funções SQL). */
const MESSAGES: Record<string, FriendResult> = {
  sent: { ok: true, info: 'Pedido de amizade enviado.' },
  accepted: { ok: true, info: 'Agora vocês são amigos!' },
  declined: { ok: true, info: 'Pedido recusado.' },
  removed: { ok: true, info: 'Removido.' },
  auth: { ok: false, error: 'Entre numa conta para ter amigos.' },
  self: { ok: false, error: 'Você não pode se adicionar.' },
  not_found: { ok: false, error: 'Jogador ou pedido não encontrado.' },
  already_friends: { ok: false, error: 'Vocês já são amigos.' },
  already_sent: { ok: false, error: 'Você já enviou um pedido para esse jogador.' },
  my_limit: { ok: false, error: `Sua lista está cheia (${MAX_FRIENDS} amigos).` },
  their_limit: { ok: false, error: `A lista desse jogador está cheia (${MAX_FRIENDS} amigos).` },
  too_many_pending: { ok: false, error: `Você já tem ${MAX_PENDING_OUT} pedidos esperando resposta.` },
};
export const friendMessage = (code: string): FriendResult => MESSAGES[code] ?? { ok: false, error: 'Não deu certo. Tente de novo.' };
