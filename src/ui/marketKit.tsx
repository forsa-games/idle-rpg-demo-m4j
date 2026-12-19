// Peças das telas do Mercado: valores em ouro, linhas de produto, campos e listas paginadas.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RARITY_INFO } from '../data/constants';
import { ITEM_BASE_BY_ID } from '../data/items';
import { isLegitItem } from '../engine/items';
import { market, MARKET_PAGE } from '../services/marketService';
import type { BuyOrder, MarketKind, PriceInfo } from '../services/marketService';
import { useMarket } from '../state/marketStore';
import { RARITIES } from '../types';
import type { Item, PlayerSaveState, Rarity } from '../types';
import { ArtIcon } from './artIcons';
import { Gem, ItemIcon, rarityColor } from './common';
import { fmtExact, fmtNum } from './format';
import { Empty, KV, SubTabs } from './menuKit';
import { ItemTip, tip, tipIf } from './Tooltip';

export const field = 'ui-card px-2.5 py-1.5 text-[13.5px] text-white outline-none focus:shadow-[0_0_0_2px_#f5c451] w-full';
export const matName = (r: Rarity) => `Material ${RARITY_INFO[r].label}`;
export const ANON = 'Anônimo';

export function Gold({ n }: { n: number }) {
  return <span className="inline-flex items-center gap-1 font-black tabular-nums text-amber-200" {...tipIf(`${fmtExact(n)} de ouro`)}><ArtIcon name="coin" size={15} />{fmtNum(n)}</span>;
}
export function MatIcon({ r, size = 44 }: { r: Rarity; size?: number }) {
  return <div className="ui-itemslot flex items-center justify-center shrink-0" style={{ width: size, height: size, ['--rc' as string]: rarityColor(r) }}><Gem color={rarityColor(r)} size={Math.round(size * 0.42)} /></div>;
}
export const timeLeft = (iso: string) => {
  const h = (new Date(iso).getTime() - Date.now()) / 3_600_000;
  return h >= 48 ? `${Math.floor(h / 24)} dias` : h >= 1 ? `${Math.floor(h)} h` : 'menos de 1 h';
};
/** Só números inteiros, dentro do limite. */
export const toInt = (s: string, max: number) => Math.min(max, Math.max(0, Math.floor(Number(s.replace(/\D/g, '')) || 0)));

export function NumField({ label, value, onChange, max, hint }: { label: string; value: number; onChange: (n: number) => void; max: number; hint?: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] text-[var(--ui-dim)] font-bold">
      {label}
      <input inputMode="numeric" className={`${field} tabular-nums`} value={value ? value.toLocaleString('pt-BR') : ''} placeholder="0" onChange={(e) => onChange(toInt(e.target.value, max))} />
      {hint && <span className="text-[11px] font-normal">{hint}</span>}
    </label>
  );
}

/** Linha de produto (item ou material) com ações à direita. */
export function Row({ item, rarity, icon, title, sub, right, active, onClick }: {
  item?: Item | null; rarity: Rarity; icon?: ReactNode; title: ReactNode; sub: ReactNode; right?: ReactNode; active?: boolean; onClick?: () => void;
}) {
  return (
    <div className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg ${onClick ? 'cursor-pointer hover:bg-white/[0.06]' : ''} ${active ? 'bg-amber-400/12 ring-1 ring-amber-300/40' : 'odd:bg-white/[0.03]'}`}
      onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onClick(); } : undefined}>
      {icon ?? (item ? <div {...tip(() => <ItemTip item={item} />)}><ItemIcon item={item} size={44} /></div> : <MatIcon r={rarity} />)}
      <div className="min-w-0 flex-1">
        <div className="font-bold text-[14px] truncate" style={{ color: rarityColor(rarity) }}>{title}</div>
        <div className="text-[11.5px] text-[var(--ui-dim)] truncate">{sub}</div>
      </div>
      {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
    </div>
  );
}

export function RarityPick({ value, onChange, any }: { value: Rarity | null; onChange: (r: Rarity | null) => void; any?: boolean }) {
  return (
    <div className="flex gap-1" role="group" aria-label="Raridade">
      {RARITIES.map((r) => (
        <button key={r} aria-pressed={value === r} aria-label={RARITY_INFO[r].label} {...tipIf(RARITY_INFO[r].label)} onClick={() => onChange(any && value === r ? null : r)}
          className="flex-1 min-w-[34px] h-[34px] rounded-lg border-2 flex items-center justify-center"
          style={{ borderColor: value === r ? rarityColor(r) : '#0d0912', background: value === r ? rarityColor(r) + '33' : 'rgba(10,6,14,.55)' }}>
          <Gem color={rarityColor(r)} size={14} />
        </button>
      ))}
    </div>
  );
}
export function KindPick({ value, onChange }: { value: MarketKind; onChange: (k: MarketKind) => void }) {
  return <SubTabs<MarketKind> value={value} onChange={onChange} label="O que negociar" items={[['item', 'Equipamentos'], ['material', 'Materiais']]} />;
}
export function AnonCheck({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 accent-amber-400" />
      Anônimo <span className="text-[var(--ui-dim)]">(esconde seu nick)</span>
    </label>
  );
}

export interface Paged<T> { rows: T[]; loading: boolean; error: boolean; more: boolean; reload: () => void; next: () => void }
/** Lista paginada do servidor; recarrega quando a chave ou a revisão muda e ignora respostas atrasadas. */
export function usePaged<T extends { id: string }>(key: string, load: (offset: number) => Promise<T[]>): Paged<T> {
  const rev = useMarket((s) => s.rev);
  const [st, setSt] = useState<{ rows: T[]; loading: boolean; error: boolean; more: boolean }>({ rows: [], loading: true, error: false, more: false });
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);
  const fetchPage = async (offset: number) => {
    const my = ++seq.current;
    setSt((s) => ({ ...s, loading: true, error: false }));
    try {
      const got = await load(offset);
      if (my !== seq.current) return;
      setSt((s) => {
        const seen = new Set(offset ? s.rows.map((r) => r.id) : []);
        return { rows: offset ? [...s.rows, ...got.filter((r) => !seen.has(r.id))] : got, loading: false, error: false, more: got.length === MARKET_PAGE };
      });
    } catch (e) {
      console.warn('[mercado] lista', e);
      if (my === seq.current) setSt((s) => ({ ...s, loading: false, error: true }));
    }
  };
  // `load` depende só do que está em `key`
  useEffect(() => { void fetchPage(0); return () => { seq.current++; }; }, [key, rev, nonce]);
  return { ...st, reload: () => setNonce((n) => n + 1), next: () => void fetchPage(st.rows.length) };
}
export function ListFooter({ p, empty }: { p: Paged<unknown>; empty: string }) {
  if (p.error) return <Empty icon="market" action={{ label: 'Tentar de novo', onClick: p.reload }}>Não deu para carregar o mercado.</Empty>;
  if (p.loading) return <div className="text-center text-[12.5px] text-[var(--ui-dim)] py-3">Carregando…</div>;
  if (!p.rows.length) return <Empty icon="market">{empty}</Empty>;
  return p.more ? <button className="ui-btn ui-btn-ghost ui-btn-sm w-full mt-2" onClick={p.next}>Mostrar mais</button> : null;
}

/** Preço médio (7 dias) e menor preço atual de um produto. */
export function PriceHint({ kind, base, rarity }: { kind: MarketKind; base: string | null; rarity: Rarity }) {
  const [info, setInfo] = useState<PriceInfo | null>(null);
  const rev = useMarket((s) => s.rev);
  useEffect(() => {
    let on = true;
    setInfo(null);
    market?.price(kind, base, rarity).then((i) => { if (on) setInfo(i); }, () => { /* é só uma dica */ });
    return () => { on = false; };
  }, [kind, base, rarity, rev]);
  return (
    <div className="ui-card px-2.5 py-1.5">
      <KV k="Preço médio (7 dias)" v={info?.avg ? <Gold n={Number(info.avg)} /> : '—'} />
      <KV k="Menor preço agora" v={info?.low ? <Gold n={Number(info.low)} /> : '—'} />
    </div>
  );
}

// ---------- pedidos de compra ----------
export const orderTitle = (o: Pick<BuyOrder, 'kind' | 'base_id' | 'rarity'>) =>
  (o.kind === 'item' ? `${ITEM_BASE_BY_ID[o.base_id ?? '']?.name ?? 'Item'} ${RARITY_INFO[o.rarity].label}` : matName(o.rarity));
export const orderSub = (o: BuyOrder) => [
  `quer ${o.qty.toLocaleString('pt-BR')}`,
  o.kind === 'item' && o.min_level > 1 && `Nv ${o.min_level} ou mais`,
  o.kind === 'item' && o.min_upgrade > 0 && `+${o.min_upgrade} ou mais`,
  o.avoid_stat && `sem ${o.avoid_stat === 'atk' ? 'ATQ' : 'ATQ Mág'}`,
].filter(Boolean).join(' · ');
/** Itens da mochila que atendem ao pedido (mesma regra do servidor). */
export const matches = (o: BuyOrder, save: PlayerSaveState) => save.inventory.filter((i) =>
  i.baseId === o.base_id && i.rarity === o.rarity && i.itemLevel >= o.min_level && i.upgrade >= o.min_upgrade
  && !(o.avoid_stat && i.stats[o.avoid_stat] !== undefined) && isLegitItem(i));
/** Desenho do item pedido (sem atributos: ainda não é um item de verdade). */
export function OrderIcon({ o }: { o: BuyOrder }) {
  const base = ITEM_BASE_BY_ID[o.base_id ?? ''];
  if (!base) return <MatIcon r={o.rarity} />;
  return <ItemIcon size={44} item={{ id: '', baseId: base.id, name: base.name, type: base.type, rarity: o.rarity, itemLevel: 1, upgrade: 0, stats: {} }} />;
}
