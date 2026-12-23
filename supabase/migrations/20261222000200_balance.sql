-- Balanceamento de 22/12/2026: raridades Mítico e Divino, itens na escala nova e nível de guilda mais lento.
-- Pode rodar mais de uma vez. Não apaga nada: anúncios de itens antigos continuam lá (o jogo só não os mostra)
-- e voltam para o dono, convertidos, ao cancelar ou vencer.

alter table public.market_listings drop constraint if exists market_listings_rarity_check;
alter table public.market_listings add constraint market_listings_rarity_check
  check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'));
alter table public.market_orders drop constraint if exists market_orders_rarity_check;
alter table public.market_orders add constraint market_orders_rarity_check
  check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'));

-- Teto de um atributo: maior valor-base do jogo × nível × raridade × melhor tier (1,7), com 1% de folga.
-- Igual a scaleStat (src/engine/items.ts), itemGrowth (src/data/pace.ts) e RARITY_INFO (src/data/constants.ts).
create or replace function public.market_stat_cap(p_stat text, p_rarity text, p_level int) returns numeric
language sql immutable as $$
  select case
    when p_stat in ('atkSpeed', 'critChance', 'critMult', 'moveSpeed', 'hpRegen') then
      (case p_stat when 'atkSpeed' then 0.03 when 'critChance' then 0.02 when 'critMult' then 0.035 when 'moveSpeed' then 0.15 else 0.0006 end)
        * sqrt(m) * 1.7 * 1.01 + 0.0002
    when p_stat in ('atk', 'matk', 'def', 'maxHp') then
      (case p_stat when 'def' then 6 when 'maxHp' then 30 else 7 end)
        * (1 + (p_level - 1) * 0.12) * exp((p_level - 1) * 0.004) * m * 1.7 * 1.01 + 1
    else -1 end
  from (select (case p_rarity when 'common' then 1 when 'uncommon' then 1.3 when 'rare' then 1.75 when 'epic' then 2.4
    when 'legendary' then 3.2 when 'mythic' then 4.3 else 5.8 end)::numeric as m) x;
$$;

create or replace function public.market_item_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if not coalesce(
    jsonb_typeof(p) = 'object' and octet_length(p::text) <= 3000
    and (p->>'id') ~ '^[A-Za-z0-9_-]{4,64}$'
    and (p->>'baseId') ~ '^[a-z0-9_]{2,24}$'
    and (p->>'type') in ('mainHand','offHand','helmet','shoulders','armor','gloves','pants','boots','amulet','ring')
    and (p->>'rarity') in ('common','uncommon','rare','epic','legendary','mythic','divine')
    and (p->>'itemLevel') ~ '^[0-9]{1,3}$' and (p->>'itemLevel')::int between 1 and 400 and (p->>'upgrade') ~ '^([0-9]|1[0-5])$'
    and jsonb_typeof(p->'stats') = 'object', false) then return false; end if;
  return not exists (
    select 1 from jsonb_each(p->'stats') s
    where case when jsonb_typeof(s.value) = 'number'
      then s.value::text::numeric not between 0 and market_stat_cap(s.key, p->>'rarity', (p->>'itemLevel')::int)
      else true end);
end;
$$;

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
  elsif p_rarity is null or p_rarity not in ('common','uncommon','rare','epic','legendary','mythic','divine') then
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
  if p_kind not in ('item', 'material') or p_rarity is null or p_rarity not in ('common','uncommon','rare','epic','legendary','mythic','divine')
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

-- XP para o próximo nível de guilda (igual a guildXpToNext em src/data/guilds.ts): 3× mais que antes.
create or replace function public.guild_xp_to_next(lv int) returns double precision
language sql immutable as $$ select round(1500 * power(lv, 1.6)) $$;
