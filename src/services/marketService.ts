// =====================================================================
//  Mercado entre jogadores (funções market_* em
//  supabase/migrations/20261219000100_market.sql).
//  Só existe com o Supabase ligado: sem ele `market` é null e a tela avisa.
//  Os números abaixo são os mesmos do servidor, que é quem confere de verdade.
// =====================================================================
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Item, ItemType, MarketOp, Rarity } from '../types';
import { auth } from './authService';
import type { SupabaseAuthService } from './supabaseAuthService';

export const MARKET_FEE = 0.05;
export const MARKET_DAYS = 7;
export const MARKET_MAX_LISTINGS = 20;
export const MARKET_MAX_ORDERS = 10;
export const MARKET_PER_HOUR = 20;
export const MARKET_MAX_TOTAL = 1e15;
export const MARKET_MAX_QTY = 1_000_000;
export const MARKET_MAX_ITEM_QTY = 20;
export const MARKET_PAGE = 30;
/** Quanto o vendedor recebe, já sem a taxa (arredondada para cima, como no servidor). */
export const afterFee = (total: number) => total - Math.ceil(total * MARKET_FEE);

export type MarketKind = 'item' | 'material';
export interface Listing {
  id: string; kind: MarketKind; item: Item | null; rarity: Rarity; qty: number; price: number;
  seller_name: string | null; mine: boolean; expires_at: string;
}
export interface BuyOrder {
  id: string; kind: MarketKind; base_id: string | null; rarity: Rarity; min_level: number; min_upgrade: number;
  avoid_stat: 'atk' | 'matk' | null; qty: number; price: number; buyer_name: string | null; mine: boolean; expires_at: string;
}
export interface Delivery { id: string; reason: 'bought' | 'sold' | 'cancelled' | 'expired'; gold: number; item: Item | null; rarity: Rarity | null; qty: number }
export interface Trade { id: number; sold: boolean; kind: MarketKind; base_id: string | null; rarity: Rarity; item: Item | null; qty: number; price: number; fee: number; created_at: string }
export interface MyMarket { listings: Listing[]; orders: BuyOrder[]; inbox: Delivery[]; history: Trade[] }
export interface PriceInfo { avg: number | null; sold: number; low: number | null }
export type MarketSort = 'price' | 'new' | 'level';
export interface BrowseFilter { kind: MarketKind; types: ItemType[] | null; rarity: Rarity | null; minLevel: number; sort: MarketSort }

export interface OpResult { ok?: boolean; error?: string; delivery?: string; rows?: Delivery[] }

const ERRORS: Record<string, string> = {
  auth: 'Entre na sua conta para usar o mercado.',
  invalid: 'O mercado não aceitou esses dados.',
  price: 'O preço mudou ou não é válido. Confira e tente de novo.',
  dup: 'Este item já foi negociado ou já está anunciado.',
  limit: 'Você chegou ao limite de anúncios ou pedidos ativos.',
  hour: `Limite de ${MARKET_PER_HOUR} anúncios e pedidos por hora. Tente mais tarde.`,
  gone: 'Este anúncio ou pedido não está mais disponível.',
  own: 'Este anúncio ou pedido é seu.',
  qty: 'Não há mais essa quantidade disponível.',
  mismatch: 'O item não atende ao pedido.',
};
export const marketError = (code: string | undefined) => ERRORS[code ?? ''] ?? 'Não deu certo. Tente de novo.';

export class MarketService {
  constructor(private sb: SupabaseClient) {}

  private async rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as T;
  }

  /** Executa uma ação guardada no save. Repetir a mesma ação não tem efeito duplo. */
  run(op: MarketOp) { return this.rpc<OpResult>(op.fn, { ...op.args, p_op: op.id }); }
  cancel(id: string) { return this.rpc<OpResult>('market_cancel', { p_id: id }); }
  mine() { return this.rpc<MyMarket>('market_mine'); }
  price(kind: MarketKind, base: string | null, rarity: Rarity) {
    return this.rpc<PriceInfo>('market_price', { p_kind: kind, p_base: base, p_rarity: rarity });
  }
  browse(f: BrowseFilter, offset = 0) {
    return this.rpc<Listing[]>('market_browse', {
      p_kind: f.kind, p_types: f.kind === 'item' ? f.types : null, p_base: null, p_rarity: f.rarity,
      p_min_level: f.kind === 'item' ? f.minLevel : 0, p_sort: f.sort, p_limit: MARKET_PAGE, p_offset: offset,
    });
  }
  orders(kind: MarketKind | null, rarity: Rarity | null, offset = 0) {
    return this.rpc<BuyOrder[]>('market_browse_orders', { p_kind: kind, p_rarity: rarity, p_limit: MARKET_PAGE, p_offset: offset });
  }
}

export const market: MarketService | null = auth.kind === 'supabase' ? new MarketService((auth as SupabaseAuthService).client) : null;
