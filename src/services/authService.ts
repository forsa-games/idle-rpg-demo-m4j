// =====================================================================
//  Contas e login (email + senha, Google, Twitch, Kick) e vínculo de contas.
//  A UI fala SÓ com a interface AuthService (via state/authStore.ts).
//  - Supabase configurado (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY no .env)
//    → SupabaseAuthService (Google/Twitch nativos; Kick via Edge Function).
//  - Sem configuração → MockAuthService (contas simuladas no localStorage),
//    para testar as telas sem servidor.
//  Passo a passo do Supabase: supabase/README.md
// =====================================================================
import { MockAuthService } from './mockAuthService';
import { SupabaseAuthService } from './supabaseAuthService';
import type { AuthService } from './authShared';

export * from './authShared';

const env = import.meta.env;
const SB_URL = (env.VITE_SUPABASE_URL as string | undefined)?.trim();
const SB_KEY = (env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/** Instância usada pelo jogo. */
export const auth: AuthService = SB_URL && SB_KEY ? new SupabaseAuthService(SB_URL, SB_KEY) : new MockAuthService();
