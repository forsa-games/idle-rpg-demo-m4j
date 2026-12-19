-- Loja (moeda premium "Rubis"): saldo, catálogo, compras e o que cada conta possui.
--
-- Como funciona
--  - Saldo, VIP e itens comprados ficam AQUI, por conta, e nunca no save: apagar ou restaurar o progresso não mexe neles.
--  - O jogo só chama shop_state e shop_buy. O preço que vale é o da tabela shop_items.
--  - p_op é um id criado pelo jogo para cada compra: repetir a chamada (internet caiu) não cobra duas vezes.
--  - Rubis só entram por shop_credit, que o jogo NÃO consegue chamar: é para o aviso de pagamento aprovado
--    (Edge Function com a service_role). p_ref é o id do pagamento: o mesmo pagamento nunca credita duas vezes.
--  - Modo de teste: só no projeto de testes, rode
--      insert into shop_config values ('test_mode', 'true') on conflict (key) do update set value = excluded.value;
--    e a Loja mostra um botão de rubis grátis. NUNCA ligue isso na produção.

create table if not exists public.shop_config (
  key   text primary key,
  value text not null
);

create table if not exists public.shop_items (
  id      text primary key,
  kind    text not null check (kind in ('vip', 'cosmetic', 'rename', 'bag')),
  price   int not null check (price > 0),
  days    int not null default 0,          -- VIP: quantos dias soma
  max_qty int not null default 1,          -- 0 = sem limite (VIP, troca de nome)
  active  boolean not null default true
);

-- Mudar preço depois: update shop_items set price = ... where id = '...'. Rodar esta migração de novo não desfaz.
insert into public.shop_items (id, kind, price, days, max_qty) values
  ('vip_7', 'vip', 80, 7, 0),
  ('vip_30', 'vip', 250, 30, 0),
  ('vip_90', 'vip', 650, 90, 0),
  ('sw_crimson', 'cosmetic', 300, 0, 1),
  ('sw_glacier', 'cosmetic', 300, 0, 1),
  ('mg_void', 'cosmetic', 300, 0, 1),
  ('mg_rose', 'cosmetic', 300, 0, 1),
  ('ar_ember', 'cosmetic', 300, 0, 1),
  ('ar_polar', 'cosmetic', 300, 0, 1),
  ('wing_seraph', 'cosmetic', 400, 0, 1),
  ('wing_jade', 'cosmetic', 350, 0, 1),
  ('aura_sakura', 'cosmetic', 250, 0, 1),
  ('aura_jade', 'cosmetic', 250, 0, 1),
  ('pet_gold', 'cosmetic', 180, 0, 1),
  ('pet_shadow', 'cosmetic', 180, 0, 1),
  ('pet_rose', 'cosmetic', 180, 0, 1),
  ('pet_spirit', 'cosmetic', 260, 0, 1),
  ('pet_prism', 'cosmetic', 350, 0, 1),
  ('rename', 'rename', 200, 0, 0),
  ('bag_tab', 'bag', 150, 0, 2)
on conflict (id) do nothing;

create table if not exists public.shop_wallets (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  balance     int not null default 0 check (balance >= 0),
  vip_until   timestamptz,
  renamed_to  text,
  renamed_at  timestamptz
);

create table if not exists public.shop_owned (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_items (id),
  qty     int not null default 1 check (qty > 0),
  primary key (user_id, item_id)
);

-- Extrato: toda entrada e saída de rubis.
create table if not exists public.shop_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  delta      int not null,
  reason     text not null check (reason in ('credit', 'buy', 'test')),
  item_id    text,
  op         uuid unique,   -- compra (id criado pelo jogo)
  ref        text unique,   -- pagamento (id do meio de pagamento)
  created_at timestamptz not null default now()
);
create index if not exists shop_ledger_user_idx on public.shop_ledger (user_id, created_at desc);

alter table public.shop_config enable row level security;
alter table public.shop_items enable row level security;
alter table public.shop_wallets enable row level security;
alter table public.shop_owned enable row level security;
alter table public.shop_ledger enable row level security;
revoke all on public.shop_config, public.shop_items, public.shop_wallets, public.shop_owned, public.shop_ledger from anon, authenticated;
grant all on public.shop_config, public.shop_items, public.shop_wallets, public.shop_owned, public.shop_ledger to service_role;

-- =====================================================================
-- Internas (o jogo não chama)
-- =====================================================================
-- Trava a carteira: uma compra por vez por conta.
create or replace function public.shop_lock(p_user uuid) returns public.shop_wallets
language plpgsql security definer set search_path = public as $$
declare w shop_wallets;
begin
  insert into shop_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into w from shop_wallets where user_id = p_user for update;
  return w;
end;
$$;

create or replace function public.shop_state_of(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ok', true,
    'balance', coalesce((select balance from shop_wallets where user_id = p_user), 0),
    'vip_until', (select (extract(epoch from vip_until) * 1000)::bigint from shop_wallets where user_id = p_user),
    'renamed_to', (select renamed_to from shop_wallets where user_id = p_user),
    'renamed_at', (select (extract(epoch from renamed_at) * 1000)::bigint from shop_wallets where user_id = p_user),
    'now', (extract(epoch from now()) * 1000)::bigint,
    'owned', coalesce((select jsonb_object_agg(item_id, qty) from shop_owned where user_id = p_user), '{}'::jsonb),
    'items', coalesce((select jsonb_object_agg(id, jsonb_build_object('price', price, 'days', days, 'max', max_qty)) from shop_items where active), '{}'::jsonb),
    'test', coalesce((select value = 'true' from shop_config where key = 'test_mode'), false));
$$;

-- Pagamento aprovado (valor negativo = estorno; nunca deixa o saldo abaixo de zero).
create or replace function public.shop_credit(p_user uuid, p_amount int, p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w shop_wallets;
begin
  if p_user is null or coalesce(p_amount, 0) = 0 or coalesce(p_ref, '') = '' then return jsonb_build_object('error', 'invalid'); end if;
  w := shop_lock(p_user);
  if exists (select 1 from shop_ledger where ref = p_ref) then return jsonb_build_object('ok', true, 'repeated', true, 'balance', w.balance); end if;
  if w.balance + p_amount < 0 then return jsonb_build_object('error', 'balance', 'balance', w.balance); end if;
  insert into shop_ledger (user_id, delta, reason, ref) values (p_user, p_amount, 'credit', p_ref);
  update shop_wallets set balance = balance + p_amount where user_id = p_user;
  return jsonb_build_object('ok', true, 'balance', w.balance + p_amount);
end;
$$;

-- =====================================================================
-- Chamadas pelo jogo
-- =====================================================================
create or replace function public.shop_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then jsonb_build_object('error', 'auth') else shop_state_of(auth.uid()) end;
$$;

create or replace function public.shop_buy(p_op uuid, p_item text, p_price int, p_name text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  w shop_wallets;
  it shop_items;
  have int;
  nick text;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if p_op is null then return jsonb_build_object('error', 'invalid'); end if;
  w := shop_lock(me);
  -- esta compra já foi feita (a resposta tinha se perdido)
  if exists (select 1 from shop_ledger where op = p_op and user_id = me) then return shop_state_of(me); end if;

  select * into it from shop_items where id = p_item and active;
  if not found then return jsonb_build_object('error', 'gone'); end if;
  if it.price is distinct from p_price then return jsonb_build_object('error', 'price'); end if;
  select coalesce((select qty from shop_owned where user_id = me and item_id = it.id), 0) into have;
  if it.max_qty > 0 and have >= it.max_qty then return jsonb_build_object('error', 'owned'); end if;
  if it.kind = 'rename' then
    nick := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
    if char_length(nick) not between 3 and 16 or nick !~ '^[[:alnum:]_ .-]+$' then return jsonb_build_object('error', 'name'); end if;
    if exists (select 1 from player_profiles where user_id = me and nickname = nick) then return jsonb_build_object('error', 'same'); end if;
    if exists (select 1 from player_profiles where lower(nickname) = lower(nick) and user_id <> me) then return jsonb_build_object('error', 'taken'); end if;
  end if;
  if w.balance < it.price then return jsonb_build_object('error', 'balance'); end if;

  insert into shop_ledger (user_id, delta, reason, item_id, op) values (me, -it.price, 'buy', it.id, p_op);
  update shop_wallets set
    balance    = balance - it.price,
    vip_until  = case when it.kind = 'vip' then greatest(coalesce(vip_until, now()), now()) + make_interval(days => it.days) else vip_until end,
    renamed_to = case when it.kind = 'rename' then nick else renamed_to end,
    renamed_at = case when it.kind = 'rename' then now() else renamed_at end
  where user_id = me;
  if it.kind in ('cosmetic', 'bag') then
    insert into shop_owned (user_id, item_id) values (me, it.id)
    on conflict (user_id, item_id) do update set qty = shop_owned.qty + 1;
  elsif it.kind = 'rename' then
    update player_profiles set nickname = nick where user_id = me;
  end if;
  return shop_state_of(me);
end;
$$;

-- Rubis de teste: só funciona com o modo de teste ligado (projeto de testes).
create or replace function public.shop_test_credit() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if not exists (select 1 from shop_config where key = 'test_mode' and value = 'true') then return jsonb_build_object('error', 'gone'); end if;
  perform shop_lock(me);
  insert into shop_ledger (user_id, delta, reason) values (me, 500, 'test');
  update shop_wallets set balance = balance + 500 where user_id = me;
  return shop_state_of(me);
end;
$$;

revoke all on function public.shop_lock(uuid) from public, anon, authenticated;
revoke all on function public.shop_state_of(uuid) from public, anon, authenticated;
revoke all on function public.shop_credit(uuid, int, text) from public, anon, authenticated;
grant execute on function public.shop_credit(uuid, int, text) to service_role;
revoke all on function public.shop_state() from public, anon;
revoke all on function public.shop_buy(uuid, text, int, text) from public, anon;
revoke all on function public.shop_test_credit() from public, anon;
grant execute on function public.shop_state() to authenticated;
grant execute on function public.shop_buy(uuid, text, int, text) to authenticated;
grant execute on function public.shop_test_credit() to authenticated;
