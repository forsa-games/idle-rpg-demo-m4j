// =====================================================================
//  Lista de amigos. A UI fala SÓ com a interface FriendService.
//  - Supabase configurado → SupabaseFriendService: tabelas player_profiles e
//    friendships; pedir, aceitar e remover passam por funções do servidor
//    (supabase/migrations/20261218000000_friends.sql), que conferem limites e regras.
//  - Sem Supabase → MockFriendService: local, sem outros jogadores (só você).
//  Para um servidor próprio no futuro: outra classe com a mesma interface.
// =====================================================================
import { auth } from './authService';
import { MockFriendService } from './mockFriendService';
import { SupabaseFriendService } from './supabaseFriendService';
import type { SupabaseAuthService } from './supabaseAuthService';
import type { FriendService } from './friendTypes';

export * from './friendTypes';

/** Instância usada pelo jogo (segue o login: Supabase de verdade ou simulado). */
export const friends: FriendService = auth.kind === 'supabase'
  ? new SupabaseFriendService((auth as SupabaseAuthService).client, () => auth.snapshot().user?.id ?? null)
  : new MockFriendService();
