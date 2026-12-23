// Login diário (funções login_* em supabase/migrations/20261222000000_daily_login.sql).
// Só existe com o Supabase ligado: sem ele `dailyLogin` é null e a tela avisa.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { LoginTrack } from '../data/dailyLogin';
import { auth } from './authService';
import type { SupabaseAuthService } from './supabaseAuthService';

export interface LoginState {
  /** mês do servidor, AAAA-MM */
  month: string;
  /** dias coletados neste mês */
  count: number;
  /** já coletou hoje */
  claimed: boolean;
  /** calendário de boas-vindas (ausente se a migração dele ainda não rodou) */
  welcome?: { count: number; claimed: boolean };
  /** projeto de testes: mostra o botão de pular o dia */
  test: boolean;
  /** só na coleta: qual dia foi entregue */
  n?: number;
}
export type LoginResult = (LoginState & { error?: undefined }) | { error: string };

export class LoginService {
  constructor(private sb: SupabaseClient) {}
  private async rpc(fn: string, args: Record<string, unknown> = {}): Promise<LoginResult> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as LoginResult;
  }
  state() { return this.rpc('login_state'); }
  claim(op: string, track: LoginTrack) { return this.rpc(track === 'welcome' ? 'login_welcome_claim' : 'login_claim', { p_op: op }); }
  testNext() { return this.rpc('login_test_next'); }
}

export const dailyLogin: LoginService | null = auth.kind === 'supabase' ? new LoginService((auth as SupabaseAuthService).client) : null;
