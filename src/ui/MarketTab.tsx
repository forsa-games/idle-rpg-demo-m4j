// Menu Mercado: comprar, vender, pedidos de compra e "Minhas ofertas" (entregas, anúncios, pedidos e histórico).
// Regras no servidor (supabase/migrations/20261219000100_market.sql); ações pela fila de state/marketStore.ts.
import { useEffect, useState } from 'react';
import { CLASSES } from '../data/classes';
import { inventoryCapacity } from '../data/constants';
import { CLASS_LABEL_SHORT, ITEM_BASE_BY_ID, ITEM_BASES } from '../data/items';
import { canUse, isLegitItem } from '../engine/items';
import {
  afterFee, market, MARKET_DAYS, MARKET_FEE, MARKET_MAX_ITEM_QTY, MARKET_MAX_LISTINGS, MARKET_MAX_ORDERS, MARKET_MAX_QTY, MARKET_MAX_TOTAL,
} from '../services/marketService';
import type { BrowseFilter, BuyOrder, Delivery, Listing, MarketKind, MarketSort } from '../services/marketService';
import { useAuth } from '../state/authStore';
import { useCloud } from '../state/cloudSync';
import { useGame } from '../state/gameStore';
import { marketBlock, useMarket } from '../state/marketStore';
import { RARITIES } from '../types';
import type { Item, ItemType, PlayerSaveState, Rarity } from '../types';
import { ArtIcon } from './artIcons';
import { ItemIcon, itemStatsText, rarityColor } from './common';
import { fmtNum } from './format';
import { scoreDelta } from './InventoryTab';
import {
  ANON, AnonCheck, field, Gold, KindPick, ListFooter, matches, matName, NumField, OrderIcon, orderSub, orderTitle, PriceHint, RarityPick, Row,
  timeLeft, toInt, usePaged,
} from './marketKit';
import { Empty, KV, Panel, SubTabs } from './menuKit';
import { ItemTip, tip } from './Tooltip';

type View = 'buy' | 'sell' | 'orders' | 'mine';
const TYPE_GROUPS: { id: string; label: string; types: ItemType[] | null }[] = [
  { id: 'all', label: 'Todos', types: null },
  { id: 'weapons', label: 'Armas', types: ['mainHand', 'offHand'] },
  { id: 'armor', label: 'Armadura', types: ['helmet', 'shoulders', 'armor', 'gloves', 'pants', 'boots'] },
  { id: 'accessories', label: 'Acessórios', types: ['amulet', 'ring'] },
];
const n = (v: number) => v.toLocaleString('pt-BR');
const itemName = (i: Item) => `${i.name}${i.upgrade > 0 ? ` +${i.upgrade}` : ''}`;

// ---------------------------------------------------------------------
//  Comprar
// ---------------------------------------------------------------------
function BuyView({ save }: { save: PlayerSaveState }) {
  const [f, setF] = useState<BrowseFilter & { group: string }>({ kind: 'item', types: null, group: 'all', rarity: null, minLevel: 0, sort: 'price' });
  const [mineOnly, setMineOnly] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const p = usePaged<Listing>(JSON.stringify(f), (o) => market!.browse(f, o));
  const rows = p.rows.filter((l) => !l.item || (isLegitItem(l.item) && (!mineOnly || canUse(l.item, save.classId))));
  const cur = rows.find((l) => l.id === sel) ?? null;
  const set = (x: Partial<typeof f>) => { setF({ ...f, ...x }); setSel(null); };
  return (
    <div className="grid gap-3 flex-1 min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) 300px' }}>
      <Panel title="Anúncios" icon="market" scroll className="h-full" right={<button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={p.reload}>↻ Atualizar</button>}>
        <div className="flex flex-col gap-2 mb-2">
          <div className="flex flex-wrap gap-2 items-center">
            <KindPick value={f.kind} onChange={(kind) => set({ kind, sort: 'price' })} />
            <RarityPick any value={f.rarity} onChange={(rarity) => set({ rarity })} />
            <select aria-label="Ordenar" className={`${field} !w-auto bg-[var(--ui-raise)]`} value={f.sort} onChange={(e) => set({ sort: e.target.value as MarketSort })}>
              <option value="price">Menor preço</option>
              <option value="new">Mais recentes</option>
              {f.kind === 'item' && <option value="level">Maior nível</option>}
            </select>
          </div>
          {f.kind === 'item' && (
            <div className="flex flex-wrap gap-1 items-center">
              {TYPE_GROUPS.map((g) => <button key={g.id} className={`ui-btn ui-btn-sm ${f.group === g.id ? 'ui-btn-gold' : 'ui-btn-ghost'}`} onClick={() => set({ group: g.id, types: g.types })}>{g.label}</button>)}
              <button className={`ui-btn ui-btn-sm ${mineOnly ? 'ui-btn-primary' : 'ui-btn-ghost'}`} aria-pressed={mineOnly} onClick={() => setMineOnly(!mineOnly)}>Só da minha classe</button>
              <label className="flex items-center gap-1.5 text-[12px] text-[var(--ui-dim)] ml-auto whitespace-nowrap">Nível mín.
                <input inputMode="numeric" className={`${field} !w-[64px]`} value={f.minLevel || ''} placeholder="0" onChange={(e) => set({ minLevel: toInt(e.target.value, 99999) })} />
              </label>
            </div>
          )}
        </div>
        {!p.error && rows.map((l) => (
          <Row key={l.id} item={l.item} rarity={l.rarity} active={cur?.id === l.id} onClick={() => setSel(l.id)}
            title={l.item ? <>{itemName(l.item)}{canUse(l.item, save.classId) && scoreDelta(l.item, save) > 0 && <span className="text-emerald-400"> ▲ melhor</span>}</> : `${matName(l.rarity)} ×${n(l.qty)}`}
            sub={`${l.item ? `Nv ${l.item.itemLevel} · ${itemStatsText(l.item)}` : 'preço por unidade'} · ${l.mine ? 'seu anúncio' : l.seller_name ?? ANON}`}
            right={<Gold n={l.price} />} />
        ))}
        {!p.loading && !p.error && p.rows.length > 0 && !rows.length && <div className="text-center text-[12.5px] text-[var(--ui-dim)] py-3">Nenhum destes anúncios serve para a sua classe.</div>}
        <ListFooter p={p} empty="Nenhum anúncio com esses filtros. Que tal fazer um pedido de compra?" />
      </Panel>
      <Panel title="Comprar" icon="coin" scroll className="h-full">
        {cur ? <BuyBox key={cur.id} l={cur} save={save} onDone={() => setSel(null)} /> : <Empty icon="market">Escolha um anúncio para ver os detalhes e comprar.</Empty>}
      </Panel>
    </div>
  );
}

function BuyBox({ l, save, onDone }: { l: Listing; save: PlayerSaveState; onDone: () => void }) {
  const { submit, busy } = useMarket();
  const [qty, setQty] = useState(1);
  const total = qty * l.price;
  const full = !!l.item && save.inventory.length >= inventoryCapacity(save.settings.vip);
  const buy = async () => {
    const name = l.item ? itemName(l.item) : `${n(qty)}× ${matName(l.rarity)}`;
    if (await submit({ fn: 'market_buy', args: { p_listing: l.id, p_qty: qty, p_price: l.price }, gold: total }, `Você comprou ${name}.`)) onDone();
  };
  return (
    <div className="flex flex-col gap-2.5">
      <Row item={l.item} rarity={l.rarity} title={l.item ? itemName(l.item) : matName(l.rarity)} sub={`Vendedor: ${l.mine ? 'você' : l.seller_name ?? ANON}`} />
      <PriceHint kind={l.kind} base={l.item?.baseId ?? null} rarity={l.rarity} />
      {l.kind === 'material' && <NumField label={`Quantidade (até ${n(l.qty)})`} value={qty} max={l.qty} onChange={setQty} />}
      <KV k="Total" v={<Gold n={total} />} />
      {full && <div className="text-[12px] text-amber-200">Mochila cheia: a compra fica esperando em Minhas ofertas.</div>}
      {l.mine ? <div className="text-center text-[13px] text-[var(--ui-dim)]">Este anúncio é seu.</div> : (
        <button className="ui-btn ui-btn-gold" disabled={busy || qty < 1 || qty > l.qty || save.gold < total} onClick={() => void buy()}>
          {busy ? 'Comprando…' : save.gold < total ? 'Ouro insuficiente' : 'Comprar'}
        </button>
      )}
      {l.item && <ItemTip item={l.item} width="100%" />}
    </div>
  );
}

// ---------------------------------------------------------------------
//  Vender
// ---------------------------------------------------------------------
function SellView({ save }: { save: PlayerSaveState }) {
  const [kind, setKind] = useState<MarketKind>('item');
  const [id, setId] = useState<string | null>(null);
  const [mat, setMat] = useState<Rarity>('common');
  const item = kind === 'item' ? save.inventory.find((i) => i.id === id) ?? null : null;
  const list = [...save.inventory].sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || b.itemLevel - a.itemLevel);
  return (
    <div className="grid gap-3 flex-1 min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px' }}>
      <Panel title="O que você quer vender?" icon="bag" scroll className="h-full">
        <div className="mb-2 flex"><KindPick value={kind} onChange={setKind} /></div>
        {kind === 'material'
          ? RARITIES.map((r) => <Row key={r} rarity={r} active={mat === r} onClick={() => setMat(r)} title={matName(r)} sub={`Você tem ${n(save.materials[r])}`} />)
          : !list.length ? <Empty icon="bag">Sua mochila está vazia. Para vender um item equipado, remova ele antes.</Empty> : (
            <div className="grid gap-2.5 p-1" style={{ gridTemplateColumns: 'repeat(auto-fill, 50px)' }}>
              {list.map((it) => (
                <button key={it.id} aria-label={itemName(it)} aria-pressed={id === it.id} onClick={() => setId(it.id)} {...tip(() => <ItemTip item={it} hint="Clique: escolher para vender" />)}
                  className={`rounded-[10px] ${id === it.id ? 'ring-2 ring-white ring-offset-1 ring-offset-[#120c18]' : ''}`}><ItemIcon item={it} size={50} /></button>
              ))}
            </div>
          )}
      </Panel>
      <Panel title="Anúncio" icon="coin" scroll className="h-full">
        {kind === 'item' && !item ? <Empty icon="bag">Escolha um item da mochila.</Empty>
          : <SellBox key={item?.id ?? mat} item={item} rarity={item?.rarity ?? mat} have={item ? 1 : save.materials[mat]} />}
      </Panel>
    </div>
  );
}

function SellBox({ item, rarity, have }: { item: Item | null; rarity: Rarity; have: number }) {
  const { submit, busy, mine } = useMarket();
  const [price, setPrice] = useState(0);
  const [qty, setQty] = useState(item ? 1 : 0);
  const [anon, setAnon] = useState(true);
  if (item && !isLegitItem(item)) return <Empty icon="chest">Este item é de uma versão antiga do jogo e não pode ser vendido no mercado.</Empty>;
  const total = price * qty;
  const full = mine.listings.length >= MARKET_MAX_LISTINGS;
  const sell = async () => {
    const ok = await submit({
      fn: 'market_list', args: { p_kind: item ? 'item' : 'material', p_item: item, p_rarity: rarity, p_qty: qty, p_price: price, p_anon: anon },
      ...(item ? { item } : { mats: { rarity, n: qty } }),
    }, `${item ? itemName(item) : `${n(qty)}× ${matName(rarity)}`} anunciado por ${MARKET_DAYS} dias.`);
    if (ok) { setPrice(0); setQty(0); }
  };
  return (
    <div className="flex flex-col gap-2.5">
      <Row item={item} rarity={rarity} title={item ? itemName(item) : matName(rarity)} sub={item ? `Nv ${item.itemLevel} · ${itemStatsText(item)}` : `Você tem ${n(have)}`} />
      <PriceHint kind={item ? 'item' : 'material'} base={item?.baseId ?? null} rarity={rarity} />
      {!item && <NumField label={`Quantidade (você tem ${n(have)})`} value={qty} max={Math.min(have, MARKET_MAX_QTY)} onChange={setQty} />}
      <NumField label={item ? 'Preço' : 'Preço por unidade'} value={price} max={MARKET_MAX_TOTAL} onChange={setPrice} hint={price >= 1e6 ? fmtNum(price) : undefined} />
      <AnonCheck value={anon} onChange={setAnon} />
      <div className="ui-card px-2.5 py-1.5">
        <KV k={`Taxa na venda (${MARKET_FEE * 100}%)`} v={<Gold n={total - afterFee(total)} />} />
        <KV k="Você recebe" v={<Gold n={afterFee(total)} />} />
      </div>
      <button className="ui-btn ui-btn-gold" disabled={busy || full || price < 1 || qty < 1 || qty > have || total > MARKET_MAX_TOTAL} onClick={() => void sell()}>
        {busy ? 'Anunciando…' : full ? `Limite de ${MARKET_MAX_LISTINGS} anúncios` : 'Anunciar'}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------
//  Pedidos de compra
// ---------------------------------------------------------------------
function OrdersView({ save }: { save: PlayerSaveState }) {
  const [kind, setKind] = useState<MarketKind>('item');
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const p = usePaged<BuyOrder>(`${kind}|${rarity}`, (o) => market!.orders(kind, rarity, o));
  const cur = p.rows.find((o) => o.id === sel) ?? null;
  const can = (o: BuyOrder) => !o.mine && (o.kind === 'item' ? matches(o, save).length > 0 : save.materials[o.rarity] > 0);
  return (
    <div className="grid gap-3 flex-1 min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px' }}>
      <Panel title="Jogadores procurando" icon="market" scroll className="h-full" right={cur && <button className="ui-btn ui-btn-gold ui-btn-sm" onClick={() => setSel(null)}>+ Novo pedido</button>}>
        <div className="flex flex-wrap gap-2 items-center mb-2">
          <KindPick value={kind} onChange={(k) => { setKind(k); setSel(null); }} />
          <RarityPick any value={rarity} onChange={(r) => { setRarity(r); setSel(null); }} />
        </div>
        {!p.error && p.rows.map((o) => (
          <Row key={o.id} rarity={o.rarity} active={sel === o.id} onClick={() => setSel(o.id)} icon={<OrderIcon o={o} />}
            title={<>{orderTitle(o)}{can(o) && <span className="text-emerald-400"> ✓ você tem</span>}</>}
            sub={`${orderSub(o)} · ${o.mine ? 'seu pedido' : o.buyer_name ?? ANON}`} right={<Gold n={o.price} />} />
        ))}
        <ListFooter p={p} empty="Ninguém está procurando isso agora. Crie um pedido ao lado." />
      </Panel>
      <Panel title={cur ? 'Vender para este pedido' : 'Novo pedido de compra'} icon="coin" scroll className="h-full">
        {cur ? <FillBox key={cur.id} o={cur} save={save} onDone={() => setSel(null)} /> : <OrderBox save={save} />}
      </Panel>
    </div>
  );
}

function FillBox({ o, save, onDone }: { o: BuyOrder; save: PlayerSaveState; onDone: () => void }) {
  const { submit, busy } = useMarket();
  const options = o.kind === 'item' ? matches(o, save) : [];
  const [id, setId] = useState<string | null>(null);
  const have = Math.min(o.qty, save.materials[o.rarity]);
  const [qty, setQty] = useState(1);
  const item = options.find((i) => i.id === id) ?? null;
  const total = o.price * qty;
  if (o.mine) return <Empty icon="market">Este pedido é seu. Para cancelar, vá em Minhas ofertas.</Empty>;
  const fill = async () => {
    const ok = await submit({
      fn: 'market_fill', args: { p_order: o.id, p_item: item, p_qty: qty, p_price: o.price },
      ...(item ? { item } : { mats: { rarity: o.rarity, n: qty } }),
    }, 'Vendido! O ouro está esperando em Minhas ofertas.');
    if (ok) onDone();
  };
  return (
    <div className="flex flex-col gap-2.5">
      <div><b style={{ color: rarityColor(o.rarity) }}>{orderTitle(o)}</b><div className="text-[12px] text-[var(--ui-dim)]">{orderSub(o)}</div></div>
      {o.kind === 'material' ? <NumField label={`Quantidade (até ${n(have)})`} value={qty} max={have} onChange={setQty} />
        : !options.length ? <div className="ui-card p-3 text-[12.5px] text-[var(--ui-dim)]">Você não tem na mochila um item que atenda a este pedido.</div> : (
          <>
            <div className="text-[12px] text-[var(--ui-dim)] font-bold">Escolha qual item entregar:</div>
            <div className="flex flex-wrap gap-2.5">
              {options.map((it) => (
                <button key={it.id} aria-label={itemName(it)} aria-pressed={id === it.id} onClick={() => setId(it.id)} {...tip(() => <ItemTip item={it} />)}
                  className={`rounded-[10px] ${id === it.id ? 'ring-2 ring-white' : ''}`}><ItemIcon item={it} size={50} /></button>
              ))}
            </div>
          </>
        )}
      <div className="ui-card px-2.5 py-1.5">
        <KV k={`Taxa (${MARKET_FEE * 100}%)`} v={<Gold n={total - afterFee(total)} />} />
        <KV k="Você recebe" v={<Gold n={afterFee(total)} />} />
      </div>
      <button className="ui-btn ui-btn-gold" disabled={busy || (o.kind === 'item' ? !item : qty < 1 || qty > have)} onClick={() => void fill()}>{busy ? 'Vendendo…' : 'Vender agora'}</button>
    </div>
  );
}

function OrderBox({ save }: { save: PlayerSaveState }) {
  const { submit, busy, mine } = useMarket();
  const cls = CLASSES[save.classId];
  const [kind, setKind] = useState<MarketKind>('item');
  const [base, setBase] = useState(() => ITEM_BASES.find((b) => b.type === 'mainHand' && b.classes?.includes(cls.base))!.id);
  const [rarity, setRarity] = useState<Rarity>('rare');
  const [minLevel, setMinLevel] = useState(1);
  const [minUp, setMinUp] = useState(0);
  const [forMe, setForMe] = useState(true);
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState(0);
  const [anon, setAnon] = useState(true);
  const total = qty * price;
  const full = mine.orders.length >= MARKET_MAX_ORDERS;
  // armas e mão secundária já são de uma classe só
  const anyClass = kind === 'item' && !ITEM_BASE_BY_ID[base].classes;
  const create = async () => {
    const ok = await submit({
      fn: 'market_order', gold: total,
      args: {
        p_kind: kind, p_base: kind === 'item' ? base : null, p_rarity: rarity, p_min_level: Math.max(1, minLevel), p_min_upgrade: minUp,
        p_avoid: anyClass && forMe ? (cls.damageType === 'magic' ? 'atk' : 'matk') : null, p_qty: qty, p_price: price, p_anon: anon,
      },
    }, `Pedido criado. ${fmtNum(total)} de ouro ficou reservado.`);
    if (ok) setPrice(0);
  };
  return (
    <div className="flex flex-col gap-2.5">
      <KindPick value={kind} onChange={(k) => { setKind(k); setQty(1); }} />
      {kind === 'item' && (
        <label className="flex flex-col gap-1 text-[12px] text-[var(--ui-dim)] font-bold">Item
          <select className={`${field} bg-[var(--ui-raise)]`} value={base} onChange={(e) => setBase(e.target.value)}>
            {ITEM_BASES.map((b) => <option key={b.id} value={b.id}>{b.name}{b.classes ? ` (${b.classes.map((c) => CLASS_LABEL_SHORT[c]).join(', ')})` : ''}</option>)}
          </select>
        </label>
      )}
      <RarityPick value={rarity} onChange={(r) => { if (r) setRarity(r); }} />
      {kind === 'item' && (
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Nível mínimo" value={minLevel} max={99999} onChange={setMinLevel} />
          <NumField label="Upgrade mínimo (+)" value={minUp} max={15} onChange={setMinUp} />
        </div>
      )}
      {anyClass && (
        <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-amber-400" checked={forMe} onChange={(e) => setForMe(e.target.checked)} />Só com atributos da minha classe
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Quantidade" value={qty} max={kind === 'item' ? MARKET_MAX_ITEM_QTY : MARKET_MAX_QTY} onChange={setQty} />
        <NumField label="Preço por unidade" value={price} max={MARKET_MAX_TOTAL} onChange={setPrice} />
      </div>
      <PriceHint kind={kind} base={kind === 'item' ? base : null} rarity={rarity} />
      <AnonCheck value={anon} onChange={setAnon} />
      <KV k="Ouro reservado" v={<Gold n={total} />} />
      <button className="ui-btn ui-btn-gold" disabled={busy || full || qty < 1 || price < 1 || total > save.gold || total > MARKET_MAX_TOTAL} onClick={() => void create()}>
        {busy ? 'Criando…' : full ? `Limite de ${MARKET_MAX_ORDERS} pedidos` : total > save.gold ? 'Ouro insuficiente' : 'Criar pedido'}
      </button>
      <div className="text-[11px] text-[var(--ui-dim)]">O ouro sai agora. Se você cancelar ou se ninguém vender em {MARKET_DAYS} dias, ele volta.</div>
    </div>
  );
}

// ---------------------------------------------------------------------
//  Minhas ofertas
// ---------------------------------------------------------------------
const REASON: Record<Delivery['reason'], string> = { bought: 'Compra', sold: 'Venda', cancelled: 'Cancelado', expired: 'Prazo acabou' };

function MineView() {
  const { mine, busy, collect, cancel, loaded } = useMarket();
  const cancelBtn = (id: string) => <button className="ui-btn ui-btn-ghost ui-btn-sm" disabled={busy} onClick={() => void cancel(id)}>Cancelar</button>;
  return (
    <div className="grid grid-cols-2 gap-3 flex-1 min-h-0">
      <div className="flex flex-col gap-3 min-h-0">
        <Panel title={`Entregas (${mine.inbox.length})`} icon="chest" scroll className="flex-1"
          right={<button className="ui-btn ui-btn-gold ui-btn-sm" disabled={busy || !mine.inbox.length} onClick={() => void collect()}>Coletar tudo</button>}>
          {mine.inbox.map((d) => (
            <Row key={d.id} item={d.item} rarity={d.rarity ?? 'common'} sub={REASON[d.reason]} icon={d.gold > 0 ? <ArtIcon name="coin" size={40} /> : undefined}
              title={d.gold > 0 ? <Gold n={d.gold} /> : d.item ? itemName(d.item) : `${matName(d.rarity!)} ×${n(d.qty)}`} />
          ))}
          {!mine.inbox.length && <Empty icon="chest">{loaded ? 'Nada para coletar. Compras, vendas e cancelamentos chegam aqui.' : 'Carregando…'}</Empty>}
        </Panel>
        <Panel title="Últimas trocas" icon="coin" scroll className="flex-1">
          {mine.history.map((t) => (
            <Row key={t.id} item={t.item} rarity={t.rarity} title={t.item ? itemName(t.item) : `${matName(t.rarity)} ×${n(t.qty)}`}
              sub={`${t.sold ? 'Vendido' : 'Comprado'} em ${new Date(t.created_at).toLocaleDateString('pt-BR')}`}
              right={<span className="flex items-center gap-1">{t.sold ? '+' : '−'}<Gold n={t.sold ? t.qty * t.price - t.fee : t.qty * t.price} /></span>} />
          ))}
          {!mine.history.length && <Empty icon="coin">Você ainda não comprou nem vendeu nada.</Empty>}
        </Panel>
      </div>
      <div className="flex flex-col gap-3 min-h-0">
        <Panel title={`Anúncios (${mine.listings.length}/${MARKET_MAX_LISTINGS})`} icon="market" scroll className="flex-1">
          {mine.listings.map((l) => (
            <Row key={l.id} item={l.item} rarity={l.rarity} title={l.item ? itemName(l.item) : `${matName(l.rarity)} ×${n(l.qty)}`}
              sub={`vence em ${timeLeft(l.expires_at)}${l.seller_name ? '' : ' · anônimo'}`} right={<><Gold n={l.price} />{cancelBtn(l.id)}</>} />
          ))}
          {!mine.listings.length && <Empty icon="market">Nenhum anúncio ativo.</Empty>}
        </Panel>
        <Panel title={`Pedidos (${mine.orders.length}/${MARKET_MAX_ORDERS})`} icon="bag" scroll className="flex-1">
          {mine.orders.map((o) => (
            <Row key={o.id} rarity={o.rarity} icon={<OrderIcon o={o} />} title={orderTitle(o)} sub={`${orderSub(o)} · vence em ${timeLeft(o.expires_at)}`} right={<><Gold n={o.price} />{cancelBtn(o.id)}</>} />
          ))}
          {!mine.orders.length && <Empty icon="bag">Nenhum pedido ativo.</Empty>}
        </Panel>
      </div>
    </div>
  );
}

export function MarketTab() {
  const save = useGame((s) => s.snap!.save);
  const hasUser = useAuth((s) => !!s.user);
  const cloud = useCloud((s) => s.status);
  const { mine, note, setNote, refresh } = useMarket();
  const [view, setView] = useState<View>('buy');
  const block = marketBlock(hasUser, cloud);
  useEffect(() => { if (!block) void refresh(); }, [block, refresh]);
  if (block) return <Empty icon="market">{block}</Empty>;
  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      <SubTabs<View> value={view} onChange={(v) => { setView(v); setNote(null); }} label="Mercado"
        items={[['buy', 'Comprar', 'market'], ['sell', 'Vender', 'coin'], ['orders', 'Pedidos', 'bag'], ['mine', 'Minhas ofertas', 'chest', mine.inbox.length || undefined]]} />
      {note && (
        <div role="status" className={`flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-bold ${note.ok ? 'bg-emerald-400/12 text-emerald-200' : 'bg-red-400/12 text-red-200'}`}>
          <span className="flex-1">{note.text}</span><button aria-label="Fechar aviso" onClick={() => setNote(null)}>✕</button>
        </div>
      )}
      {view === 'buy' && <BuyView save={save} />}
      {view === 'sell' && <SellView save={save} />}
      {view === 'orders' && <OrdersView save={save} />}
      {view === 'mine' && <MineView />}
    </div>
  );
}
