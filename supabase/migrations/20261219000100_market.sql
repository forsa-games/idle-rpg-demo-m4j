-- Mercado entre jogadores: anúncios de venda, pedidos de compra, entregas e histórico.
--
-- Como funciona
--  - O jogo tira o item/ouro/material do save ANTES de chamar a função, e só devolve se ela recusar.
--    O que fica guardado aqui (item anunciado, ouro do pedido) não está mais com o jogador.
--  - Tudo que o jogador recebe (compra, venda, cancelamento, expiração) vira uma linha em market_inbox.
--  - p_op é um id criado pelo jogo para cada ação: repetir a chamada (internet caiu) não repete a ação.
--  - market_item_owner guarda o último dono de cada item negociado: quem já vendeu não vende de novo.
--  - Nenhuma tabela é lida ou gravada direto pelo jogo: só pelas funções market_*.
--
-- Números iguais aos de src/services/marketService.ts (taxa 5%, 7 dias, 20 anúncios, 10 pedidos, 20 por hora).

create table if not exists public.market_listings (
  id          uuid primary key,
  seller      uuid not null references auth.users (id) on delete cascade,
  seller_name text,                       -- null = anônimo
  kind        text not null check (kind in ('item', 'material')),
  item        jsonb,
  item_id     text,
  base_id     text,
  item_type   text,
  item_level  int not null default 0,
  rarity      text not null check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  qty         int not null check (qty >= 0),
  price       bigint not null check (price > 0),  -- por unidade
  status      text not null default 'active' check (status in ('active', 'sold', 'cancelled', 'expired')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  check ((kind = 'item') = (item is not null))
);
create index if not exists market_listings_browse_idx on public.market_listings (kind, rarity, price) where status = 'active';
create index if not exists market_listings_seller_idx on public.market_listings (seller, created_at desc);
create unique index if not exists market_listings_item_uq on public.market_listings (item_id) where status = 'active' and item_id is not null;

create table if not exists public.market_orders (
  id          uuid primary key,
  buyer       uuid not null references auth.users (id) on delete cascade,
  buyer_name  text,
  kind        text not null check (kind in ('item', 'material')),
  base_id     text,
  rarity      text not null check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  min_level   int not null default 1,
  min_upgrade int not null default 0,
  avoid_stat  text check (avoid_stat in ('atk', 'matk')),  -- atributo inútil para a classe de quem pede
  qty         int not null check (qty >= 0),
  price       bigint not null check (price > 0),
  status      text not null default 'active' check (status in ('active', 'done', 'cancelled', 'expired')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  check ((kind = 'item') = (base_id is not null))
);
create index if not exists market_orders_browse_idx on public.market_orders (kind, rarity, price desc) where status = 'active';
create index if not exists market_orders_buyer_idx on public.market_orders (buyer, created_at desc);

create table if not exists public.market_inbox (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  reason     text not null check (reason in ('bought', 'sold', 'cancelled', 'expired')),
  gold       bigint not null default 0,
  item       jsonb,
  rarity     text,
  qty        int not null default 0,
  created_at timestamptz not null default now(),
  claim_op   uuid
);
create index if not exists market_inbox_user_idx on public.market_inbox (user_id) where claim_op is null;
create index if not exists market_inbox_claim_idx on public.market_inbox (claim_op) where claim_op is not null;

create table if not exists public.market_trades (
  id         bigint generated always as identity primary key,
  seller     uuid references auth.users (id) on delete set null,
  buyer      uuid references auth.users (id) on delete set null,
  kind       text not null,
  base_id    text,
  rarity     text not null,
  item       jsonb,
  qty        int not null,
  price      bigint not null,
  fee        bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists market_trades_avg_idx on public.market_trades (kind, rarity, base_id, created_at desc);
create index if not exists market_trades_seller_idx on public.market_trades (seller, created_at desc);
create index if not exists market_trades_buyer_idx on public.market_trades (buyer, created_at desc);

create table if not exists public.market_item_owner (
  item_id text primary key,
  owner   uuid not null references auth.users (id) on delete cascade
);
create table if not exists public.market_ops (
  id         uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  result     jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.market_listings enable row level security;
alter table public.market_orders enable row level security;
alter table public.market_inbox enable row level security;
alter table public.market_trades enable row level security;
alter table public.market_item_owner enable row level security;
alter table public.market_ops enable row level security;
revoke all on public.market_listings, public.market_orders, public.market_inbox, public.market_trades,
  public.market_item_owner, public.market_ops from anon, authenticated;
grant all on public.market_listings, public.market_orders, public.market_inbox, public.market_trades,
  public.market_item_owner, public.market_ops to service_role;

-- =====================================================================
-- Internas (o jogo não chama)
-- =====================================================================
-- Uma ação por vez por jogador; devolve o resultado guardado se esta já foi feita.
create or replace function public.market_begin(p_me uuid, p_op uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('market:' || p_me::text, 0));
  select result into r from market_ops where id = p_op and user_id = p_me;
  return r;
end;
$$;

create or replace function public.market_finish(p_me uuid, p_op uuid, p_result jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  insert into market_ops (id, user_id, result) values (p_op, p_me, p_result);
  return p_result;
end;
$$;

create or replace function public.market_name(p_me uuid, p_anon boolean) returns text
language sql stable security definer set search_path = public as $$
  select case when p_anon then null
    else coalesce((select nullif(nickname, '') from player_profiles where user_id = p_me), 'Jogador') end;
$$;

-- Teto de um atributo: maior valor-base do jogo × nível × raridade × melhor tier (1,7), com 1% de folga.
-- Igual a scaleStat em src/engine/items.ts; mudou lá, muda aqui.
create or replace function public.market_stat_cap(p_stat text, p_rarity text, p_level int) returns numeric
language sql immutable as $$
  select case
    when p_stat in ('atkSpeed', 'critChance', 'critMult', 'moveSpeed') then
      (case p_stat when 'atkSpeed' then 0.04 when 'critChance' then 0.02 when 'critMult' then 0.08 else 0.15 end) * sqrt(m) * 1.7 * 1.01 + 0.001
    when p_stat in ('atk', 'matk', 'def', 'maxHp', 'hpRegen') then
      (case p_stat when 'atk' then 7 when 'matk' then 7 when 'def' then 6 when 'maxHp' then 30 else 1 end) * (1 + (p_level - 1) * 0.3) * m * 1.7 * 1.01 + 1
    else -1 end
  from (select (case p_rarity when 'common' then 1 when 'uncommon' then 1.3 when 'rare' then 2 when 'epic' then 3.2 else 5 end)::numeric as m) x;
$$;

-- Formato e limites de um item (contra itens inventados).
create or replace function public.market_item_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if not coalesce(
    jsonb_typeof(p) = 'object' and octet_length(p::text) <= 3000
    and (p->>'id') ~ '^[A-Za-z0-9_-]{4,64}$'
    and (p->>'baseId') ~ '^[a-z0-9_]{2,24}$'
    and (p->>'type') in ('mainHand','offHand','helmet','shoulders','armor','gloves','pants','boots','amulet','ring')
    and (p->>'rarity') in ('common','uncommon','rare','epic','legendary')
    and (p->>'itemLevel') ~ '^[0-9]{1,6}$' and (p->>'upgrade') ~ '^([0-9]|1[0-5])$'
    and jsonb_typeof(p->'stats') = 'object', false) then return false; end if;
  return not exists (
    select 1 from jsonb_each(p->'stats') s
    where case when jsonb_typeof(s.value) = 'number'
      then s.value::text::numeric not between 0 and market_stat_cap(s.key, p->>'rarity', (p->>'itemLevel')::int)
      else true end);
end;
$$;

-- Limite de 20 criações por hora (anúncios + pedidos). Cancelar não devolve a vaga.
create or replace function public.market_hour_full(p_me uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from market_listings where seller = p_me and created_at > now() - interval '1 hour')
       + (select count(*) from market_orders where buyer = p_me and created_at > now() - interval '1 hour') >= 20;
$$;

-- Encerra o que venceu deste jogador e devolve para as entregas.
create or replace function public.market_sweep(p_me uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  with x as (
    update market_listings set status = 'expired'
    where seller = p_me and status = 'active' and expires_at <= now() returning *
  )
  insert into market_inbox (user_id, reason, item, rarity, qty) select seller, 'expired', item, rarity, qty from x;
  with x as (
    update market_orders set status = 'expired'
    where buyer = p_me and status = 'active' and expires_at <= now() returning *
  )
  insert into market_inbox (user_id, reason, gold) select buyer, 'expired', qty * price from x;
end;
$$;

-- Registra a troca: produto para o comprador, ouro (menos 5%) para o vendedor.
create or replace function public.market_settle(
  p_seller uuid, p_buyer uuid, p_kind text, p_base text, p_rarity text, p_item jsonb, p_qty int, p_price bigint
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  total bigint := p_qty * p_price;
  fee bigint := ceil(p_qty * p_price * 0.05)::bigint;
  delivery uuid;
begin
  insert into market_inbox (user_id, reason, item, rarity, qty)
  values (p_buyer, 'bought', p_item, p_rarity, p_qty) returning id into delivery;
  if total > fee then
    insert into market_inbox (user_id, reason, gold, rarity, qty) values (p_seller, 'sold', total - fee, p_rarity, p_qty);
  end if;
  insert into market_trades (seller, buyer, kind, base_id, rarity, item, qty, price, fee)
  values (p_seller, p_buyer, p_kind, p_base, p_rarity, p_item, p_qty, p_price, fee);
  if p_kind = 'item' then
    insert into market_item_owner (item_id, owner) values (p_item->>'id', p_buyer)
    on conflict (item_id) do update set owner = excluded.owner;
  end if;
  return delivery;
end;
$$;

-- =====================================================================
-- Ações. Respostas: {"ok": true, ...} ou {"error": código}
-- =====================================================================
create or replace function public.market_list(
  p_op uuid, p_kind text, p_item jsonb, p_rarity text, p_qty int, p_price bigint, p_anon boolean
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r jsonb;
  q int := case when p_kind = 'item' then 1 else coalesce(p_qty, 0) end;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  r := market_begin(me, p_op);
  if r is not null then return r; end if;
  if p_kind not in ('item', 'material') or q not between 1 and 1000000 then return jsonb_build_object('error', 'invalid'); end if;
  if coalesce(p_price, 0) < 1 or p_price::numeric * q > 1000000000000000 then return jsonb_build_object('error', 'price'); end if;
  if p_kind = 'item' then
    if not market_item_ok(p_item) then return jsonb_build_object('error', 'invalid'); end if;
    if exists (select 1 from market_item_owner where item_id = p_item->>'id' and owner <> me)
      or exists (select 1 from market_listings where item_id = p_item->>'id' and status = 'active') then
      return jsonb_build_object('error', 'dup');
    end if;
  elsif p_rarity is null or p_rarity not in ('common','uncommon','rare','epic','legendary') then
    return jsonb_build_object('error', 'invalid');
  end if;
  perform market_sweep(me);
  if (select count(*) from market_listings where seller = me and status = 'active') >= 20 then return jsonb_build_object('error', 'limit'); end if;
  if market_hour_full(me) then return jsonb_build_object('error', 'hour'); end if;
  begin
    insert into market_listings (id, seller, seller_name, kind, item, item_id, base_id, item_type, item_level, rarity, qty, price)
    values (p_op, me, market_name(me, coalesce(p_anon, true)), p_kind,
      case when p_kind = 'item' then p_item end,
      case when p_kind = 'item' then p_item->>'id' end,
      case when p_kind = 'item' then p_item->>'baseId' end,
      case when p_kind = 'item' then p_item->>'type' end,
      case when p_kind = 'item' then (p_item->>'itemLevel')::int else 0 end,
      case when p_kind = 'item' then p_item->>'rarity' else p_rarity end, q, p_price);
  exception when unique_violation then return jsonb_build_object('error', 'dup');
  end;
  return market_finish(me, p_op, jsonb_build_object('ok', true));
end;
$$;

create or replace function public.market_buy(p_op uuid, p_listing uuid, p_qty int, p_price bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r jsonb;
  l market_listings%rowtype;
  d uuid;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  r := market_begin(me, p_op);
  if r is not null then return r; end if;
  select * into l from market_listings where id = p_listing for update;
  if not found or l.status <> 'active' or l.expires_at <= now() then return jsonb_build_object('error', 'gone'); end if;
  if l.seller = me then return jsonb_build_object('error', 'own'); end if;
  if l.price is distinct from p_price then return jsonb_build_object('error', 'price'); end if;
  if coalesce(p_qty, 0) < 1 then return jsonb_build_object('error', 'invalid'); end if;
  if p_qty > l.qty then return jsonb_build_object('error', 'qty'); end if;
  update market_listings set qty = qty - p_qty, status = case when qty = p_qty then 'sold' else status end where id = l.id;
  d := market_settle(l.seller, me, l.kind, l.base_id, l.rarity, l.item, p_qty, l.price);
  return market_finish(me, p_op, jsonb_build_object('ok', true, 'delivery', d));
end;
$$;

create or replace function public.market_order(
  p_op uuid, p_kind text, p_base text, p_rarity text, p_min_level int, p_min_upgrade int, p_avoid text,
  p_qty int, p_price bigint, p_anon boolean
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r jsonb;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  r := market_begin(me, p_op);
  if r is not null then return r; end if;
  if p_kind not in ('item', 'material') or p_rarity is null or p_rarity not in ('common','uncommon','rare','epic','legendary')
    or (p_kind = 'item' and coalesce(p_base, '') !~ '^[a-z0-9_]{2,24}$')
    or (p_avoid is not null and p_avoid not in ('atk', 'matk'))
    or coalesce(p_qty, 0) not between 1 and (case when p_kind = 'item' then 20 else 1000000 end) then
    return jsonb_build_object('error', 'invalid');
  end if;
  if coalesce(p_price, 0) < 1 or p_price::numeric * p_qty > 1000000000000000 then return jsonb_build_object('error', 'price'); end if;
  perform market_sweep(me);
  if (select count(*) from market_orders where buyer = me and status = 'active') >= 10 then return jsonb_build_object('error', 'limit'); end if;
  if market_hour_full(me) then return jsonb_build_object('error', 'hour'); end if;
  insert into market_orders (id, buyer, buyer_name, kind, base_id, rarity, min_level, min_upgrade, avoid_stat, qty, price)
  values (p_op, me, market_name(me, coalesce(p_anon, true)), p_kind, case when p_kind = 'item' then p_base end, p_rarity,
    greatest(1, coalesce(p_min_level, 1)), least(15, greatest(0, coalesce(p_min_upgrade, 0))),
    case when p_kind = 'item' then p_avoid end, p_qty, p_price);
  return market_finish(me, p_op, jsonb_build_object('ok', true));
end;
$$;

-- Vender para um pedido de compra (na hora).
create or replace function public.market_fill(p_op uuid, p_order uuid, p_item jsonb, p_qty int, p_price bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r jsonb;
  o market_orders%rowtype;
  q int;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  r := market_begin(me, p_op);
  if r is not null then return r; end if;
  select * into o from market_orders where id = p_order for update;
  if not found or o.status <> 'active' or o.expires_at <= now() then return jsonb_build_object('error', 'gone'); end if;
  if o.buyer = me then return jsonb_build_object('error', 'own'); end if;
  if o.price is distinct from p_price then return jsonb_build_object('error', 'price'); end if;
  q := case when o.kind = 'item' then 1 else coalesce(p_qty, 0) end;
  if q < 1 then return jsonb_build_object('error', 'invalid'); end if;
  if q > o.qty then return jsonb_build_object('error', 'qty'); end if;
  if o.kind = 'item' then
    if not market_item_ok(p_item) then return jsonb_build_object('error', 'invalid'); end if;
    if p_item->>'baseId' <> o.base_id or p_item->>'rarity' <> o.rarity
      or (p_item->>'itemLevel')::int < o.min_level or (p_item->>'upgrade')::int < o.min_upgrade
      or (o.avoid_stat is not null and (p_item->'stats') ? o.avoid_stat) then
      return jsonb_build_object('error', 'mismatch');
    end if;
    if exists (select 1 from market_item_owner where item_id = p_item->>'id' and owner <> me)
      or exists (select 1 from market_listings where item_id = p_item->>'id' and status = 'active') then
      return jsonb_build_object('error', 'dup');
    end if;
  end if;
  update market_orders set qty = qty - q, status = case when qty = q then 'done' else status end where id = o.id;
  perform market_settle(me, o.buyer, o.kind, o.base_id, o.rarity, case when o.kind = 'item' then p_item end, q, o.price);
  return market_finish(me, p_op, jsonb_build_object('ok', true));
end;
$$;

-- Cancelar anúncio ou pedido: o que estava guardado volta para as entregas.
create or replace function public.market_cancel(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  l market_listings%rowtype;
  o market_orders%rowtype;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  update market_listings set status = 'cancelled' where id = p_id and seller = me and status = 'active' returning * into l;
  if found then
    insert into market_inbox (user_id, reason, item, rarity, qty) values (me, 'cancelled', l.item, l.rarity, l.qty);
    return jsonb_build_object('ok', true);
  end if;
  update market_orders set status = 'cancelled' where id = p_id and buyer = me and status = 'active' returning * into o;
  if found then
    insert into market_inbox (user_id, reason, gold) values (me, 'cancelled', o.qty * o.price);
    return jsonb_build_object('ok', true);
  end if;
  return jsonb_build_object('error', 'gone');
end;
$$;

-- Coletar entregas. Repetir com o mesmo p_op devolve as mesmas linhas.
create or replace function public.market_claim(p_op uuid, p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  perform pg_advisory_xact_lock(hashtextextended('market:' || me::text, 0));
  if not exists (select 1 from market_inbox where claim_op = p_op and user_id = me) then
    update market_inbox set claim_op = p_op where user_id = me and claim_op is null and id = any (p_ids);
  end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'reason', reason, 'gold', gold, 'item', item, 'rarity', rarity, 'qty', qty))
    from market_inbox where claim_op = p_op and user_id = me), '[]'::jsonb));
end;
$$;

-- =====================================================================
-- Consultas (nunca mostram o id de quem vende ou pede)
-- =====================================================================
create or replace function public.market_browse(
  p_kind text, p_types text[], p_base text, p_rarity text, p_min_level int, p_sort text, p_limit int, p_offset int
) returns table (id uuid, kind text, item jsonb, rarity text, qty int, price bigint, seller_name text, mine boolean, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.id, l.kind, l.item, l.rarity, l.qty, l.price, l.seller_name, l.seller = auth.uid(), l.expires_at
  from market_listings l
  where auth.uid() is not null and l.status = 'active' and l.expires_at > now() and l.kind = p_kind
    and (p_types is null or l.item_type = any (p_types))
    and (p_base is null or l.base_id = p_base)
    and (p_rarity is null or l.rarity = p_rarity)
    and l.item_level >= coalesce(p_min_level, 0)
  order by case when p_sort = 'new' then extract(epoch from l.created_at) end desc nulls last,
           case when p_sort = 'level' then l.item_level end desc nulls last,
           l.price, l.created_at
  limit least(greatest(coalesce(p_limit, 30), 1), 60) offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.market_browse_orders(p_kind text, p_rarity text, p_limit int, p_offset int)
returns table (id uuid, kind text, base_id text, rarity text, min_level int, min_upgrade int, avoid_stat text,
  qty int, price bigint, buyer_name text, mine boolean, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.id, o.kind, o.base_id, o.rarity, o.min_level, o.min_upgrade, o.avoid_stat, o.qty, o.price, o.buyer_name,
         o.buyer = auth.uid(), o.expires_at
  from market_orders o
  where auth.uid() is not null and o.status = 'active' and o.expires_at > now()
    and (p_kind is null or o.kind = p_kind) and (p_rarity is null or o.rarity = p_rarity)
  order by o.price desc, o.created_at
  limit least(greatest(coalesce(p_limit, 30), 1), 60) offset greatest(coalesce(p_offset, 0), 0);
$$;

-- Preço médio dos últimos 7 dias e menor preço anunciado agora.
create or replace function public.market_price(p_kind text, p_base text, p_rarity text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'avg', (select round(sum(price::numeric * qty) / nullif(sum(qty), 0)) from market_trades
            where kind = p_kind and rarity = p_rarity and (p_kind = 'material' or base_id = p_base) and created_at > now() - interval '7 days'),
    'sold', (select coalesce(sum(qty), 0) from market_trades
            where kind = p_kind and rarity = p_rarity and (p_kind = 'material' or base_id = p_base) and created_at > now() - interval '7 days'),
    'low', (select min(price) from market_listings
            where status = 'active' and expires_at > now() and kind = p_kind and rarity = p_rarity and (p_kind = 'material' or base_id = p_base)))
  where auth.uid() is not null;
$$;

-- Tudo do jogador: anúncios e pedidos ativos, entregas a coletar e últimas trocas.
create or replace function public.market_mine() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  perform market_sweep(me);
  return jsonb_build_object(
    'listings', coalesce((select jsonb_agg(to_jsonb(x) order by x.expires_at) from (
      select id, kind, item, rarity, qty, price, seller_name, true as mine, expires_at
      from market_listings where seller = me and status = 'active') x), '[]'::jsonb),
    'orders', coalesce((select jsonb_agg(to_jsonb(x) order by x.expires_at) from (
      select id, kind, base_id, rarity, min_level, min_upgrade, avoid_stat, qty, price, buyer_name, true as mine, expires_at
      from market_orders where buyer = me and status = 'active') x), '[]'::jsonb),
    'inbox', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from (
      select id, reason, gold, item, rarity, qty, created_at
      from market_inbox where user_id = me and claim_op is null order by created_at limit 100) x), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select id, seller = me as sold, kind, base_id, rarity, item, qty, price, fee, created_at
      from market_trades where seller = me or buyer = me order by created_at desc limit 30) x), '[]'::jsonb));
end;
$$;

-- =====================================================================
-- Permissões
-- =====================================================================
revoke all on function public.market_begin(uuid, uuid) from public, anon, authenticated;
revoke all on function public.market_finish(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.market_name(uuid, boolean) from public, anon, authenticated;
revoke all on function public.market_stat_cap(text, text, int) from public, anon, authenticated;
revoke all on function public.market_item_ok(jsonb) from public, anon, authenticated;
revoke all on function public.market_hour_full(uuid) from public, anon, authenticated;
revoke all on function public.market_sweep(uuid) from public, anon, authenticated;
revoke all on function public.market_settle(uuid, uuid, text, text, text, jsonb, int, bigint) from public, anon, authenticated;

revoke all on function public.market_list(uuid, text, jsonb, text, int, bigint, boolean) from public, anon;
revoke all on function public.market_buy(uuid, uuid, int, bigint) from public, anon;
revoke all on function public.market_order(uuid, text, text, text, int, int, text, int, bigint, boolean) from public, anon;
revoke all on function public.market_fill(uuid, uuid, jsonb, int, bigint) from public, anon;
revoke all on function public.market_cancel(uuid) from public, anon;
revoke all on function public.market_claim(uuid, uuid[]) from public, anon;
revoke all on function public.market_browse(text, text[], text, text, int, text, int, int) from public, anon;
revoke all on function public.market_browse_orders(text, text, int, int) from public, anon;
revoke all on function public.market_price(text, text, text) from public, anon;
revoke all on function public.market_mine() from public, anon;
grant execute on function public.market_list(uuid, text, jsonb, text, int, bigint, boolean) to authenticated;
grant execute on function public.market_buy(uuid, uuid, int, bigint) to authenticated;
grant execute on function public.market_order(uuid, text, text, text, int, int, text, int, bigint, boolean) to authenticated;
grant execute on function public.market_fill(uuid, uuid, jsonb, int, bigint) to authenticated;
grant execute on function public.market_cancel(uuid) to authenticated;
grant execute on function public.market_claim(uuid, uuid[]) to authenticated;
grant execute on function public.market_browse(text, text[], text, text, int, text, int, int) to authenticated;
grant execute on function public.market_browse_orders(text, text, int, int) to authenticated;
grant execute on function public.market_price(text, text, text) to authenticated;
grant execute on function public.market_mine() to authenticated;
