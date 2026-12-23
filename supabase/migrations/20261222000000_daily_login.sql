-- Login diário mensal: 28 recompensas por mês, uma coleta por dia.
--
-- Como funciona
--  - O servidor decide o dia (virada à meia-noite de Brasília) e qual recompensa vem: conta os DIAS COLETADOS
--    no mês, não a data. Faltar não perde a recompensa; virar o mês recomeça do dia 1.
--  - O jogo entrega ouro, XP, materiais e itens (src/data/dailyLogin.ts). A skin do mês (dia 28) é entregue AQUI,
--    em shop_owned: fica na conta, como os itens da Loja, e vale para as 3 classes.
--  - p_op é um id criado pelo jogo para cada coleta: repetir a chamada (internet caiu) devolve o mesmo dia.
--  - Skin nova: um insert em shop_items (active = false, para não ir à venda) e outro em login_skins, com os
--    mesmos ids de src/data/skins.ts.
--  - Depende de 20261219000300_shop.sql. Pode rodar de novo sem estragar nada.

create table if not exists public.login_claims (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  month      text not null,             -- AAAA-MM
  n          int not null check (n between 1 and 28),
  op         uuid not null unique,
  created_at timestamptz not null default now(),
  primary key (user_id, day),
  unique (user_id, month, n)
);

create table if not exists public.login_skins (
  month   text not null,
  item_id text not null references public.shop_items (id),
  primary key (month, item_id)
);

insert into public.shop_items (id, kind, price, days, max_qty, active) values
  ('sw_newyear', 'cosmetic', 300, 0, 1, false), ('mg_newyear', 'cosmetic', 300, 0, 1, false), ('ar_newyear', 'cosmetic', 300, 0, 1, false),
  ('sw_carnival', 'cosmetic', 300, 0, 1, false), ('mg_carnival', 'cosmetic', 300, 0, 1, false), ('ar_carnival', 'cosmetic', 300, 0, 1, false),
  ('sw_autumn', 'cosmetic', 300, 0, 1, false), ('mg_autumn', 'cosmetic', 300, 0, 1, false), ('ar_autumn', 'cosmetic', 300, 0, 1, false)
on conflict (id) do nothing;
insert into public.login_skins (month, item_id) values
  ('2027-01', 'sw_newyear'), ('2027-01', 'mg_newyear'), ('2027-01', 'ar_newyear'),
  ('2027-02', 'sw_carnival'), ('2027-02', 'mg_carnival'), ('2027-02', 'ar_carnival'),
  ('2027-03', 'sw_autumn'), ('2027-03', 'mg_autumn'), ('2027-03', 'ar_autumn')
on conflict do nothing;

alter table public.login_claims enable row level security;
alter table public.login_skins enable row level security;
revoke all on public.login_claims, public.login_skins from anon, authenticated;
grant all on public.login_claims, public.login_skins to service_role;

-- Dia de hoje em Brasília (UTC-3), igual a src/data/time.ts
create or replace function public.login_today() returns date
language sql stable set search_path = public as $$
  select ((now() at time zone 'utc') - interval '3 hours')::date;
$$;

create or replace function public.login_state_of(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ok', true,
    'month', to_char(login_today(), 'YYYY-MM'),
    'count', (select count(*) from login_claims where user_id = p_user and month = to_char(login_today(), 'YYYY-MM')),
    'claimed', exists (select 1 from login_claims where user_id = p_user and day = login_today()),
    'test', coalesce((select value = 'true' from shop_config where key = 'test_mode'), false));
$$;

create or replace function public.login_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then jsonb_build_object('error', 'auth') else login_state_of(auth.uid()) end;
$$;

-- Coletar o dia. Resposta: estado + 'n' (recompensa entregue). Erros: auth, invalid, claimed, done
create or replace function public.login_claim(p_op uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  d date := login_today();
  mon text := to_char(login_today(), 'YYYY-MM');
  got int;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if p_op is null then return jsonb_build_object('error', 'invalid'); end if;
  perform pg_advisory_xact_lock(hashtext('login:' || me::text)); -- uma coleta por vez por conta
  -- esta coleta já foi feita (a resposta tinha se perdido)
  select n into got from login_claims where op = p_op and user_id = me;
  if found then return login_state_of(me) || jsonb_build_object('n', got); end if;
  if exists (select 1 from login_claims where user_id = me and day = d) then return jsonb_build_object('error', 'claimed'); end if;
  select count(*) + 1 into got from login_claims where user_id = me and month = mon;
  if got > 28 then return jsonb_build_object('error', 'done'); end if;
  insert into login_claims (user_id, day, month, n, op) values (me, d, mon, got, p_op);
  if got = 28 then
    insert into shop_owned (user_id, item_id) select me, item_id from login_skins where month = mon
    on conflict (user_id, item_id) do nothing;
  end if;
  return login_state_of(me) || jsonb_build_object('n', got);
end;
$$;

-- Testes: libera a coleta de hoje de novo, como se o dia tivesse virado. Só com o modo de teste da Loja ligado.
create or replace function public.login_test_next() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if not exists (select 1 from shop_config where key = 'test_mode' and value = 'true') then return jsonb_build_object('error', 'invalid'); end if;
  update login_claims set day = (select min(day) - 1 from login_claims where user_id = me)
  where user_id = me and day = login_today();
  return login_state_of(me);
end;
$$;

revoke all on function public.login_today() from public, anon, authenticated;
revoke all on function public.login_state_of(uuid) from public, anon, authenticated;
revoke all on function public.login_state() from public, anon;
revoke all on function public.login_claim(uuid) from public, anon;
revoke all on function public.login_test_next() from public, anon;
grant execute on function public.login_state() to authenticated;
grant execute on function public.login_claim(uuid) to authenticated;
grant execute on function public.login_test_next() to authenticated;
