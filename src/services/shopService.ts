// Loja de Rubis (funções shop_* em supabase/migrations/20261219000300_shop.sql).
// Só existe com o Supabase ligado: sem ele `shop` é null e a tela avisa.
import type { SupabaseClient } from '@supabase/supabase-js';
import { auth } from './authService';
import type { SupabaseAuthService } from './supabaseAuthService';

export interface ShopState {
  balance: number;
  /** ms; null = nunca comprou */
  vip_until: number | null;
  renamed_to: string | null;
  renamed_at: number | null;
  /** hora do servidor (ms) */
  now: number;
  owned: Record<string, number>;
  /** catálogo à venda; max 0 = sem limite */
  items: Record<string, { price: number; days: number; max: number }>;
  /** projeto de testes: mostra o botão de rubis grátis */
  test: boolean;
}
export type ShopResult = (ShopState & { error?: undefined }) | { error: string };

const ERRORS: Record<string, string> = {
  auth: 'Entre na sua conta para usar a Loja.',
  balance: 'Você não tem rubis suficientes.',
  price: 'O preço mudou. Confira o novo valor e tente de novo.',
  owned: 'Você já tem este item.',
  gone: 'Este item não está mais à venda.',
  name: 'Nome inválido: use de 3 a 16 letras, números, espaço, ponto, hífen ou _.',
  same: 'Este já é o seu nome.',
  taken: 'Este nome já está em uso por outro jogador.',
};
export const shopError = (code: string) => ERRORS[code] ?? 'Não deu certo. Nada foi cobrado.';

export class ShopService {
  constructor(private sb: SupabaseClient) {}
  private async rpc(fn: string, args: Record<string, unknown> = {}): Promise<ShopResult> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as ShopResult;
  }
  state() { return this.rpc('shop_state'); }
  buy(op: string, item: string, price: number, name: string | null) {
    return this.rpc('shop_buy', { p_op: op, p_item: item, p_price: price, p_name: name });
  }
  testCredit() { return this.rpc('shop_test_credit'); }
}

export const shop: ShopService | null = auth.kind === 'supabase' ? new ShopService((auth as SupabaseAuthService).client) : null;
