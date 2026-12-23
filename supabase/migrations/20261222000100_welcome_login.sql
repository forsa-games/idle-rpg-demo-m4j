-- Boas-vindas: 7 recompensas, uma vez por conta, a partir do primeiro login. Roda junto com o login mensal.
--
--  - Uma coleta por dia (meia-noite de Brasília); faltar só atrasa, e não há prazo para terminar.
--  - O jogo entrega as recompensas (WELCOME_REWARDS em src/data/dailyLogin.ts); aqui ficam o dia e a contagem.
--  - Troca login_state_of e login_test_next: rode DEPOIS de 20261222000000_daily_login.sql
--    (se rodar aquela de novo, rode esta em seguida). Pode rodar de novo sem estragar nada.

create table if not exists public.login_welcome (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  n          int not null check (n between 1 and 7),
  op         uuid not null unique,
  created_at timestamptz not null default now(),
  primary key (user_id, day),
  unique (user_id, n)
);
alter table public.login_welcome enable row level security;
revoke all on public.login_welcome from anon, authenticated;
grant all on public.login_welcome to service_role;

create or replace function public.login_state_of(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ok', true,
    'month', to_char(login_today(), 'YYYY-MM'),
    'count', (select count(*) from login_claims where user_id = p_user and month = to_char(login_today(), 'YYYY-MM')),
    'claimed', exists (select 1 from login_claims where user_id = p_user and day = login_today()),
    'welcome', jsonb_build_object(
      'count', (select count(*) from login_welcome where user_id = p_user),
      'claimed', exists (select 1 from login_welcome where user_id = p_user and day = login_today())),
    'test', coalesce((select value = 'true' from shop_config where key = 'test_mode'), false));
$$;

-- Coletar o dia de boas-vindas. Resposta: estado + 'n'. Erros: auth, invalid, claimed, done
create or replace function public.login_welcome_claim(p_op uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  got int;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if p_op is null then return jsonb_build_object('error', 'invalid'); end if;
  perform pg_advisory_xact_lock(hashtext('login:' || me::text));
  select n into got from login_welcome where op = p_op and user_id = me; -- a resposta tinha se perdido
  if found then return login_state_of(me) || jsonb_build_object('n', got); end if;
  if exists (select 1 from login_welcome where user_id = me and day = login_today()) then return jsonb_build_object('error', 'claimed'); end if;
  select count(*) + 1 into got from login_welcome where user_id = me;
  if got > 7 then return jsonb_build_object('error', 'done'); end if;
  insert into login_welcome (user_id, day, n, op) values (me, login_today(), got, p_op);
  return login_state_of(me) || jsonb_build_object('n', got);
end;
$$;

-- Testes: libera as duas coletas de hoje de novo. Só com o modo de teste da Loja ligado.
create or replace function public.login_test_next() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if not exists (select 1 from shop_config where key = 'test_mode' and value = 'true') then return jsonb_build_object('error', 'invalid'); end if;
  update login_claims set day = (select min(day) - 1 from login_claims where user_id = me)
  where user_id = me and day = login_today();
  update login_welcome set day = (select min(day) - 1 from login_welcome where user_id = me)
  where user_id = me and day = login_today();
  return login_state_of(me);
end;
$$;

revoke all on function public.login_state_of(uuid) from public, anon, authenticated;
revoke all on function public.login_welcome_claim(uuid) from public, anon;
revoke all on function public.login_test_next() from public, anon;
grant execute on function public.login_welcome_claim(uuid) to authenticated;
grant execute on function public.login_test_next() to authenticated;
