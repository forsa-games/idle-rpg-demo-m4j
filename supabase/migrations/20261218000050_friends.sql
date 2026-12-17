-- Lista de amigos: perfis públicos + amizades.
-- Pedir, aceitar/recusar e remover só pelas funções abaixo (o jogo não escreve
-- direto em friendships). Limites: 50 amigos e 20 pedidos enviados pendentes.

-- ---------------------------------------------------------------------
-- Perfil público (o que os outros jogadores veem). Cada um grava só o seu.
-- last_seen é atualizado com o jogo aberto (~15 s) e diz se está online.
create table if not exists public.player_profiles (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  nickname    text not null default '' check (char_length(nickname) <= 24),
  class_id    text not null default 'swordsman',
  level       int not null default 1,
  power       double precision not null default 0,
  max_act     int not null default 1,
  promotion   int not null default 0,
  guild_tag   text,
  guild_color text,
  last_seen   timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists player_profiles_nickname_idx on public.player_profiles (lower(nickname));

alter table public.player_profiles enable row level security;

drop policy if exists "perfis: todos leem" on public.player_profiles;
create policy "perfis: todos leem" on public.player_profiles
  for select to authenticated using (true);
drop policy if exists "perfis: criar o próprio" on public.player_profiles;
create policy "perfis: criar o próprio" on public.player_profiles
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "perfis: atualizar o próprio" on public.player_profiles;
create policy "perfis: atualizar o próprio" on public.player_profiles
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.player_profiles from anon, authenticated;
grant select, insert, update on public.player_profiles to authenticated;
grant all on public.player_profiles to service_role;

-- ---------------------------------------------------------------------
-- Amizades: uma linha por par (user_a < user_b), pendente ou aceita.
create table if not exists public.friendships (
  user_a       uuid not null references auth.users (id) on delete cascade,
  user_b       uuid not null references auth.users (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete cascade,
  status       text not null check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  primary key (user_a, user_b),
  check (user_a < user_b),
  check (requested_by in (user_a, user_b))
);
create index if not exists friendships_user_b_idx on public.friendships (user_b);
create index if not exists friendships_requested_by_idx on public.friendships (requested_by) where status = 'pending';

alter table public.friendships enable row level security;

-- cada jogador vê só as próprias amizades e pedidos
drop policy if exists "amizades: ver as próprias" on public.friendships;
create policy "amizades: ver as próprias" on public.friendships
  for select to authenticated using (auth.uid() in (user_a, user_b));

revoke all on public.friendships from anon, authenticated;
grant select on public.friendships to authenticated;
grant all on public.friendships to service_role;

-- ---------------------------------------------------------------------
-- Funções (rodam com permissão do dono; conferem quem chamou com auth.uid())
create or replace function public.friend_count(u uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from friendships where status = 'accepted' and (user_a = u or user_b = u);
$$;

-- Envia pedido. Se o outro já tinha pedido para você, vira amizade na hora.
-- Respostas: sent, accepted, auth, self, not_found, already_friends, already_sent,
--            my_limit, their_limit, too_many_pending
create or replace function public.friend_request(target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  a uuid; b uuid;
  f friendships%rowtype;
begin
  if me is null then return 'auth'; end if;
  if target is null or target = me then return 'self'; end if;
  if not exists (select 1 from player_profiles where user_id = target) then return 'not_found'; end if;
  a := least(me, target); b := greatest(me, target);
  select * into f from friendships where user_a = a and user_b = b for update;
  if found then
    if f.status = 'accepted' then return 'already_friends'; end if;
    if f.requested_by = me then return 'already_sent'; end if;
    if friend_count(me) >= 50 then return 'my_limit'; end if;
    if friend_count(target) >= 50 then return 'their_limit'; end if;
    update friendships set status = 'accepted', accepted_at = now() where user_a = a and user_b = b;
    return 'accepted';
  end if;
  if friend_count(me) >= 50 then return 'my_limit'; end if;
  if (select count(*) from friendships where requested_by = me and status = 'pending') >= 20 then return 'too_many_pending'; end if;
  insert into friendships (user_a, user_b, requested_by, status) values (a, b, me, 'pending');
  return 'sent';
end;
$$;

-- Responde a um pedido recebido. Respostas: accepted, declined, auth, not_found, my_limit, their_limit
create or replace function public.friend_respond(other uuid, accept boolean) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  a uuid; b uuid;
begin
  if me is null then return 'auth'; end if;
  a := least(me, other); b := greatest(me, other);
  perform 1 from friendships where user_a = a and user_b = b and status = 'pending' and requested_by = other for update;
  if not found then return 'not_found'; end if;
  if not accept then
    delete from friendships where user_a = a and user_b = b;
    return 'declined';
  end if;
  if friend_count(me) >= 50 then return 'my_limit'; end if;
  if friend_count(other) >= 50 then return 'their_limit'; end if;
  update friendships set status = 'accepted', accepted_at = now() where user_a = a and user_b = b;
  return 'accepted';
end;
$$;

-- Cancela um pedido enviado, recusa um recebido ou desfaz a amizade. Respostas: removed, auth, not_found
create or replace function public.friend_remove(other uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return 'auth'; end if;
  delete from friendships where user_a = least(me, other) and user_b = greatest(me, other);
  if not found then return 'not_found'; end if;
  return 'removed';
end;
$$;

revoke all on function public.friend_count(uuid) from public, anon, authenticated;
revoke all on function public.friend_request(uuid) from public, anon;
revoke all on function public.friend_respond(uuid, boolean) from public, anon;
revoke all on function public.friend_remove(uuid) from public, anon;
grant execute on function public.friend_request(uuid) to authenticated;
grant execute on function public.friend_respond(uuid, boolean) to authenticated;
grant execute on function public.friend_remove(uuid) to authenticated;
