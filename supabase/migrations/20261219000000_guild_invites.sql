-- Convites de guilda para amigos.
-- Líder e oficiais convidam um AMIGO sem guilda; o amigo aceita (entra na hora,
-- sem pedir aprovação nem conferir nível/Poder mínimo) ou recusa.
-- Regras: convite vale 7 dias; até 30 convites pendentes por guilda; a guilda
-- precisa ter vaga na hora de aceitar; quem convidou precisa continuar sendo
-- líder/oficial da guilda. Ao entrar em qualquer guilda, os convites somem.
-- Depende de 20261218000050_friends.sql e 20261218000100_online.sql.

create table if not exists public.guild_invites (
  guild_id   uuid not null references public.guilds (id) on delete cascade,
  user_id    uuid not null references public.player_profiles (user_id) on delete cascade,
  invited_by uuid not null references public.player_profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (guild_id, user_id)
);
create index if not exists guild_invites_user_idx on public.guild_invites (user_id);

alter table public.guild_invites enable row level security;

-- convidado e liderança da guilda veem o convite
drop policy if exists "convites: convidado e liderança" on public.guild_invites;
create policy "convites: convidado e liderança" on public.guild_invites for select to authenticated using (
  user_id = auth.uid() or exists (
    select 1 from public.guild_members m
    where m.user_id = auth.uid() and m.guild_id = guild_invites.guild_id and m.role in ('leader', 'officer')
  )
);

revoke all on public.guild_invites from anon, authenticated;
grant select on public.guild_invites to authenticated;
grant all on public.guild_invites to service_role;

-- Entrou numa guilda (por convite, pedido, criação…) → apaga os convites dele.
create or replace function public.guild_invites_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from guild_invites where user_id = new.user_id;
  return new;
end;
$$;
drop trigger if exists guild_members_clear_invites on public.guild_members;
create trigger guild_members_clear_invites after insert on public.guild_members
  for each row execute function public.guild_invites_cleanup();

-- Convidar. Respostas: sent, auth, self, forbidden (não é líder/oficial),
-- not_friend, in_guild (amigo já tem guilda), already (já convidado), full, too_many
create or replace function public.guild_invite(p_target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine guild_members%rowtype;
  g guilds%rowtype;
begin
  if me is null then return 'auth'; end if;
  if p_target = me then return 'self'; end if;
  select * into mine from guild_members where user_id = me;
  if not found or mine.role = 'member' then return 'forbidden'; end if;
  if not exists (
    select 1 from friendships
    where user_a = least(me, p_target) and user_b = greatest(me, p_target) and status = 'accepted'
  ) then return 'not_friend'; end if;
  if exists (select 1 from guild_members where user_id = p_target) then return 'in_guild'; end if;
  select * into g from guilds where id = mine.guild_id for update;
  delete from guild_invites where guild_id = g.id and created_at < now() - interval '7 days';
  if exists (select 1 from guild_invites where guild_id = g.id and user_id = p_target) then return 'already'; end if;
  if (select count(*) from guild_members where guild_id = g.id) >= guild_max_members(g.level) then return 'full'; end if;
  if (select count(*) from guild_invites where guild_id = g.id) >= 30 then return 'too_many'; end if;
  insert into guild_invites (guild_id, user_id, invited_by) values (g.id, p_target, me);
  return 'sent';
end;
$$;

-- Cancelar um convite enviado (liderança da guilda). Respostas: ok, auth, forbidden, not_found
create or replace function public.guild_invite_cancel(p_target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine guild_members%rowtype;
begin
  if me is null then return 'auth'; end if;
  select * into mine from guild_members where user_id = me;
  if not found or mine.role = 'member' then return 'forbidden'; end if;
  delete from guild_invites where guild_id = mine.guild_id and user_id = p_target;
  if not found then return 'not_found'; end if;
  return 'ok';
end;
$$;

-- Convites recebidos (válidos), com o resumo da guilda e quem convidou.
create or replace function public.guild_my_invites()
returns table (
  guild_id uuid, name text, tag text, icon text, color text, level int, members int,
  inviter text, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.tag, g.icon, g.color, g.level,
         (select count(*)::int from guild_members m where m.guild_id = g.id),
         coalesce(p.nickname, ''), i.created_at
  from guild_invites i
  join guilds g on g.id = i.guild_id
  left join player_profiles p on p.user_id = i.invited_by
  where i.user_id = auth.uid() and i.created_at >= now() - interval '7 days'
  order by i.created_at desc;
$$;

-- Responder. Respostas: joined, declined, auth, no_profile, not_found (sem convite,
-- vencido ou quem convidou não é mais líder/oficial), in_guild, full
create or replace function public.guild_invite_answer(p_guild uuid, p_accept boolean, p_week text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  inv guild_invites%rowtype;
  g guilds%rowtype;
begin
  if me is null then return 'auth'; end if;
  select * into inv from guild_invites where guild_id = p_guild and user_id = me for update;
  if not found then return 'not_found'; end if;
  delete from guild_invites where guild_id = p_guild and user_id = me;
  if not p_accept then return 'declined'; end if;
  if inv.created_at < now() - interval '7 days' then return 'not_found'; end if;
  if not exists (select 1 from player_profiles where user_id = me) then return 'no_profile'; end if;
  if exists (select 1 from guild_members where user_id = me) then return 'in_guild'; end if;
  if not exists (
    select 1 from guild_members where user_id = inv.invited_by and guild_id = p_guild and role in ('leader', 'officer')
  ) then return 'not_found'; end if;
  select * into g from guilds where id = p_guild for update;
  if not found then return 'not_found'; end if;
  if (select count(*) from guild_members where guild_id = g.id) >= guild_max_members(g.level) then return 'full'; end if;
  insert into guild_members (user_id, guild_id, role, contrib_week) values (me, g.id, 'member', coalesce(p_week, ''));
  delete from guild_requests where user_id = me;
  return 'joined';
end;
$$;

revoke all on function public.guild_invite(uuid) from public, anon;
revoke all on function public.guild_invite_cancel(uuid) from public, anon;
revoke all on function public.guild_my_invites() from public, anon;
revoke all on function public.guild_invite_answer(uuid, boolean, text) from public, anon;
revoke all on function public.guild_invites_cleanup() from public, anon, authenticated;
grant execute on function public.guild_invite(uuid) to authenticated;
grant execute on function public.guild_invite_cancel(uuid) to authenticated;
grant execute on function public.guild_my_invites() to authenticated;
grant execute on function public.guild_invite_answer(uuid, boolean, text) to authenticated;
