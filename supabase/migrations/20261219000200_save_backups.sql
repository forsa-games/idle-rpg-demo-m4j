-- Backup automático do progresso.
--
-- Como funciona
--  - Um gatilho em player_saves (e player_saves_dev) guarda a versão ANTERIOR do save:
--      'auto'  = no máximo uma por hora enquanto o jogador joga;
--      'guard' = sempre que o save é apagado, trocado por outro personagem ou volta para trás.
--  - Ficam por jogador: as 6 últimas 'auto', uma 'auto' por dia (7 dias) e as 5 últimas 'guard'.
--    Nada passa de 30 dias.
--  - O jogador lista e restaura pelas funções save_backup_*; a tabela não é acessível direto.
--  - Não dá para restaurar um backup anterior à última ação no mercado: senão o jogador gastaria
--    o ouro, voltaria no tempo e teria o ouro de novo.

create table if not exists public.save_backups (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  src        text not null check (src in ('player_saves', 'player_saves_dev')),
  reason     text not null check (reason in ('auto', 'guard')),
  data       jsonb not null,
  saved_at   timestamptz not null,               -- de quando é o progresso
  created_at timestamptz not null default now()  -- quando a cópia foi feita
);
create index if not exists save_backups_user_idx on public.save_backups (user_id, src, created_at desc);
create index if not exists save_backups_age_idx on public.save_backups (created_at);

alter table public.save_backups enable row level security;
revoke all on public.save_backups from anon, authenticated;
grant all on public.save_backups to service_role;

create or replace function public.save_backup_num(p jsonb) returns numeric
language sql immutable set search_path = public as $$
  select case when jsonb_typeof(p) = 'number' then (p #>> '{}')::numeric else 0 end
$$;

create or replace function public.save_backup_keep() returns trigger
language plpgsql security definer set search_path = public as $$
declare guard boolean := true;
begin
  -- uma falha aqui nunca pode impedir o jogador de salvar
  begin
    if tg_op = 'DELETE' then
      -- conta sendo excluída: não guarda nada
      if not exists (select 1 from auth.users where id = old.user_id) then return null; end if;
    else
      if new.data = old.data then return null; end if;
      guard := (old.data #>> '{profile,id}') is distinct from (new.data #>> '{profile,id}')
        or save_backup_num(new.data -> 'level') < save_backup_num(old.data -> 'level')
        or save_backup_num(new.data -> 'playSecs') < save_backup_num(old.data -> 'playSecs');
      if not guard and exists (
        select 1 from save_backups
        where user_id = old.user_id and src = tg_table_name and reason = 'auto' and created_at > now() - interval '1 hour'
      ) then return null; end if;
    end if;

    insert into save_backups (user_id, src, reason, data, saved_at)
    values (old.user_id, tg_table_name, case when guard then 'guard' else 'auto' end, old.data, least(old.updated_at, now()));

    delete from save_backups where created_at < now() - interval '30 days';
    delete from save_backups b using (
      select id, reason, created_at,
        row_number() over (partition by reason order by created_at desc, id desc) as n,
        row_number() over (partition by reason, (created_at at time zone 'utc')::date order by created_at desc, id desc) as n_day
      from save_backups where user_id = old.user_id and src = tg_table_name
    ) k
    where b.id = k.id and case when k.reason = 'guard' then k.n > 5
      else k.n > 6 and not (k.n_day = 1 and k.created_at > now() - interval '7 days') end;
  exception when others then
    raise warning 'backup do save falhou: %', sqlerrm;
  end;
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['player_saves', 'player_saves_dev'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists save_backup on public.%I', t);
      execute format('create trigger save_backup after update or delete on public.%I for each row execute function public.save_backup_keep()', t);
    end if;
  end loop;
end $$;

-- O jogador mexeu no mercado depois desse momento?
create or replace function public.save_backup_traded(p_user uuid, p_at timestamptz) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if to_regclass('public.market_ops') is null then return false; end if;
  return exists (select 1 from market_ops where user_id = p_user and created_at > p_at);
end;
$$;

create or replace function public.save_backup_list(p_src text)
returns table (id bigint, reason text, saved_at timestamptz, nickname text, class_id text, level numeric, stage numeric, gold numeric, play_secs numeric, blocked boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.reason, b.saved_at, b.data #>> '{profile,nickname}', b.data ->> 'classId',
    save_backup_num(b.data -> 'level'), save_backup_num(b.data -> 'currentAct'), save_backup_num(b.data -> 'gold'),
    save_backup_num(b.data -> 'playSecs'), save_backup_traded(b.user_id, b.saved_at)
  from save_backups b
  where b.user_id = auth.uid() and b.src = p_src and b.created_at > now() - interval '30 days'
  order by b.saved_at desc, b.id desc
$$;

-- Restaura: o progresso atual vira um backup 'guard' (pelo gatilho), então dá para voltar atrás.
create or replace function public.save_backup_restore(p_src text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  b save_backups;
  d jsonb;
  ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if p_src is null or p_src not in ('player_saves', 'player_saves_dev') then return jsonb_build_object('error', 'gone'); end if;
  perform pg_advisory_xact_lock(hashtextextended('market:' || me::text, 0)); -- nenhuma negociação no meio
  select * into b from save_backups where id = p_id and user_id = me and src = p_src;
  if not found then return jsonb_build_object('error', 'gone'); end if;
  if save_backup_traded(me, b.saved_at) then return jsonb_build_object('error', 'market'); end if;
  -- o tempo desde o backup não conta como offline
  d := jsonb_set(jsonb_set(b.data, '{updatedAt}', to_jsonb(ms)), '{offline,lastSeen}', to_jsonb(ms));
  execute format('insert into public.%I (user_id, data, updated_at) values ($1, $2, $3)
    on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at', p_src)
    using me, d, to_timestamp(ms / 1000.0);
  return jsonb_build_object('ok', true, 'data', d);
end;
$$;

revoke all on function public.save_backup_num(jsonb) from public, anon, authenticated;
revoke all on function public.save_backup_keep() from public, anon, authenticated;
revoke all on function public.save_backup_traded(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.save_backup_list(text) from public, anon;
revoke all on function public.save_backup_restore(text, bigint) from public, anon;
grant execute on function public.save_backup_list(text) to authenticated;
grant execute on function public.save_backup_restore(text, bigint) to authenticated;
