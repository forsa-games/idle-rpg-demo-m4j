-- Ranking, World Boss semanal e guildas no servidor (substitui os bots simulados).
-- Depende de 20261218000000_friends.sql (tabela player_profiles).
-- Toda escrita em guildas passa pelas funções guild_* (o jogo não grava direto nas tabelas).

-- =====================================================================
-- 1) Perfil público: campos de ranking
-- =====================================================================
alter table public.player_profiles
  add column if not exists base       text not null default 'swordsman',
  add column if not exists day        text,
  add column if not exists daily_gold double precision not null default 0,
  add column if not exists daily_xp   double precision not null default 0;
create index if not exists player_profiles_power_idx on public.player_profiles (power desc);
create index if not exists player_profiles_level_idx on public.player_profiles (level desc);
create index if not exists player_profiles_act_idx on public.player_profiles (max_act desc);

-- =====================================================================
-- 2) World Boss: dano de cada jogador por semana (a semana fechada continua lá para o ranking final)
-- =====================================================================
create table if not exists public.world_boss_scores (
  user_id    uuid not null references public.player_profiles (user_id) on delete cascade,
  week       text not null,
  damage     double precision not null default 0,
  bars       double precision not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
create index if not exists world_boss_scores_week_idx on public.world_boss_scores (week, damage desc);

alter table public.world_boss_scores enable row level security;
drop policy if exists "wb: todos leem" on public.world_boss_scores;
create policy "wb: todos leem" on public.world_boss_scores for select to authenticated using (true);
drop policy if exists "wb: gravar o próprio" on public.world_boss_scores;
create policy "wb: gravar o próprio" on public.world_boss_scores for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "wb: atualizar o próprio" on public.world_boss_scores;
create policy "wb: atualizar o próprio" on public.world_boss_scores for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.world_boss_scores from anon, authenticated;
grant select, insert, update on public.world_boss_scores to authenticated;
grant all on public.world_boss_scores to service_role;

-- =====================================================================
-- 3) Guildas
-- =====================================================================
create table if not exists public.guilds (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 3 and 24),
  tag        text not null check (char_length(tag) between 3 and 4),
  icon       text not null default '🛡️',
  color      text not null default '#f2c35b',
  descr      text not null default '' check (char_length(descr) <= 120),
  min_level  int not null default 1,
  min_power  double precision not null default 0,
  approval   boolean not null default false,
  level      int not null default 1,
  xp         double precision not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists guilds_name_uq on public.guilds (lower(name));
create unique index if not exists guilds_tag_uq on public.guilds (upper(tag));

-- um jogador em no máximo uma guilda
create table if not exists public.guild_members (
  user_id      uuid primary key references public.player_profiles (user_id) on delete cascade,
  guild_id     uuid not null references public.guilds (id) on delete cascade,
  role         text not null default 'member' check (role in ('leader', 'officer', 'member')),
  contrib      double precision not null default 0,
  contrib_week text not null default '',
  joined_at    timestamptz not null default now()
);
create index if not exists guild_members_guild_idx on public.guild_members (guild_id);

-- um pedido de entrada pendente por jogador
create table if not exists public.guild_requests (
  user_id    uuid primary key references public.player_profiles (user_id) on delete cascade,
  guild_id   uuid not null references public.guilds (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists guild_requests_guild_idx on public.guild_requests (guild_id);

alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;
alter table public.guild_requests enable row level security;

drop policy if exists "guildas: todos leem" on public.guilds;
create policy "guildas: todos leem" on public.guilds for select to authenticated using (true);
drop policy if exists "membros: todos leem" on public.guild_members;
create policy "membros: todos leem" on public.guild_members for select to authenticated using (true);
-- pedidos: o próprio jogador e o líder/oficiais da guilda
drop policy if exists "pedidos: dono e liderança" on public.guild_requests;
create policy "pedidos: dono e liderança" on public.guild_requests for select to authenticated using (
  user_id = auth.uid() or exists (
    select 1 from public.guild_members m
    where m.user_id = auth.uid() and m.guild_id = guild_requests.guild_id and m.role in ('leader', 'officer')
  )
);

revoke all on public.guilds, public.guild_members, public.guild_requests from anon, authenticated;
grant select on public.guilds, public.guild_members, public.guild_requests to authenticated;
grant all on public.guilds, public.guild_members, public.guild_requests to service_role;

-- ---------------------------------------------------------------------
-- Regras (iguais a src/data/guilds.ts)
create or replace function public.guild_xp_to_next(lv int) returns double precision
language sql immutable as $$ select round(500 * power(lv, 1.6)) $$;
create or replace function public.guild_max_members(lv int) returns int
language sql immutable as $$ select 10 + 2 * lv $$;

-- Resumo das guildas (membros e Poder somado). p_q filtra por nome/tag; p_ids por id.
create or replace function public.guild_summaries(p_q text default null, p_ids uuid[] default null)
returns table (
  id uuid, name text, tag text, icon text, color text, descr text, level int, xp double precision,
  min_level int, min_power double precision, approval boolean, members int, total_power double precision
)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.tag, g.icon, g.color, g.descr, g.level, g.xp, g.min_level, g.min_power, g.approval,
         count(m.user_id)::int, coalesce(sum(p.power), 0)
  from guilds g
  left join guild_members m on m.guild_id = g.id
  left join player_profiles p on p.user_id = m.user_id
  where (p_ids is null or g.id = any (p_ids))
    and (p_q is null or p_q = '' or g.name ilike '%' || p_q || '%' or g.tag ilike '%' || p_q || '%')
  group by g.id
  order by g.level desc, coalesce(sum(p.power), 0) desc
  limit 200;
$$;

-- Dano somado de cada guilda no World Boss da semana.
create or replace function public.guild_wb(p_week text)
returns table (guild_id uuid, damage double precision)
language sql stable security definer set search_path = public as $$
  select m.guild_id, coalesce(sum(s.damage), 0)
  from guild_members m join world_boss_scores s on s.user_id = m.user_id and s.week = p_week
  group by m.guild_id;
$$;

-- Criar. Respostas: {"id": ...} ou {"error": auth|no_profile|in_guild|level|name|tag|name_taken|tag_taken}
create or replace function public.guild_create(
  p_name text, p_tag text, p_icon text, p_color text, p_descr text,
  p_min_level int, p_min_power double precision, p_approval boolean, p_week text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lv int;
  gid uuid;
  n text := btrim(coalesce(p_name, ''));
  t text := upper(btrim(coalesce(p_tag, '')));
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  select level into lv from player_profiles where user_id = me;
  if not found then return jsonb_build_object('error', 'no_profile'); end if;
  if exists (select 1 from guild_members where user_id = me) then return jsonb_build_object('error', 'in_guild'); end if;
  if lv < 100 then return jsonb_build_object('error', 'level'); end if; -- GUILD_CREATE_LEVEL
  if char_length(n) not between 3 and 24 then return jsonb_build_object('error', 'name'); end if;
  if t !~ '^[A-Z0-9]{3,4}$' then return jsonb_build_object('error', 'tag'); end if;
  if exists (select 1 from guilds where lower(name) = lower(n)) then return jsonb_build_object('error', 'name_taken'); end if;
  if exists (select 1 from guilds where upper(tag) = t) then return jsonb_build_object('error', 'tag_taken'); end if;
  insert into guilds (name, tag, icon, color, descr, min_level, min_power, approval)
  values (n, t, left(coalesce(p_icon, '🛡️'), 8), left(coalesce(p_color, '#f2c35b'), 16), left(coalesce(p_descr, ''), 120),
          greatest(1, coalesce(p_min_level, 1)), greatest(0, coalesce(p_min_power, 0)), coalesce(p_approval, false))
  returning id into gid;
  insert into guild_members (user_id, guild_id, role, contrib_week) values (me, gid, 'leader', coalesce(p_week, ''));
  delete from guild_requests where user_id = me;
  return jsonb_build_object('id', gid);
end;
$$;

-- Entrar (ou pedir, se a guilda exige aprovação).
-- Respostas: joined, requested, auth, no_profile, in_guild, not_found, level, power, full
create or replace function public.guild_join(p_guild uuid, p_week text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  p player_profiles%rowtype;
  g guilds%rowtype;
begin
  if me is null then return 'auth'; end if;
  select * into p from player_profiles where user_id = me;
  if not found then return 'no_profile'; end if;
  if exists (select 1 from guild_members where user_id = me) then return 'in_guild'; end if;
  select * into g from guilds where id = p_guild for update;
  if not found then return 'not_found'; end if;
  if p.level < g.min_level then return 'level'; end if;
  if p.power < g.min_power then return 'power'; end if;
  if (select count(*) from guild_members where guild_id = g.id) >= guild_max_members(g.level) then return 'full'; end if;
  if g.approval then
    insert into guild_requests (user_id, guild_id) values (me, g.id)
    on conflict (user_id) do update set guild_id = excluded.guild_id, created_at = now();
    return 'requested';
  end if;
  insert into guild_members (user_id, guild_id, role, contrib_week) values (me, g.id, 'member', coalesce(p_week, ''));
  delete from guild_requests where user_id = me;
  return 'joined';
end;
$$;

-- Sair. O líder passa a liderança (oficial de maior nível, senão o membro de maior nível);
-- se a guilda ficar vazia, ela é desfeita. Respostas: left, auth, not_member
create or replace function public.guild_leave() returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  m guild_members%rowtype;
  heir uuid;
begin
  if me is null then return 'auth'; end if;
  delete from guild_requests where user_id = me;
  select * into m from guild_members where user_id = me for update;
  if not found then return 'not_member'; end if;
  delete from guild_members where user_id = me;
  if m.role = 'leader' then
    select gm.user_id into heir from guild_members gm join player_profiles pp on pp.user_id = gm.user_id
    where gm.guild_id = m.guild_id
    order by (gm.role = 'officer') desc, pp.level desc, gm.joined_at
    limit 1;
    if heir is null then delete from guilds where id = m.guild_id;
    else update guild_members set role = 'leader' where user_id = heir;
    end if;
  end if;
  return 'left';
end;
$$;

-- Cargo (só o líder; officer ou member). Respostas: ok, auth, forbidden, not_found
create or replace function public.guild_set_role(p_member uuid, p_role text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine guild_members%rowtype;
begin
  if me is null then return 'auth'; end if;
  if p_role not in ('officer', 'member') then return 'forbidden'; end if;
  select * into mine from guild_members where user_id = me;
  if not found or mine.role <> 'leader' or p_member = me then return 'forbidden'; end if;
  update guild_members set role = p_role where user_id = p_member and guild_id = mine.guild_id and role <> 'leader';
  if not found then return 'not_found'; end if;
  return 'ok';
end;
$$;

-- Expulsar (líder expulsa oficial/membro; oficial expulsa só membro). Respostas: ok, auth, forbidden, not_found
create or replace function public.guild_kick(p_member uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine guild_members%rowtype;
  target guild_members%rowtype;
begin
  if me is null then return 'auth'; end if;
  select * into mine from guild_members where user_id = me;
  if not found or mine.role = 'member' or p_member = me then return 'forbidden'; end if;
  select * into target from guild_members where user_id = p_member and guild_id = mine.guild_id;
  if not found then return 'not_found'; end if;
  if target.role = 'leader' or (mine.role = 'officer' and target.role <> 'member') then return 'forbidden'; end if;
  delete from guild_members where user_id = p_member;
  return 'ok';
end;
$$;

-- Responder a um pedido de entrada (líder/oficial). Respostas: ok, auth, forbidden, not_found, full, in_guild
create or replace function public.guild_answer(p_member uuid, p_accept boolean, p_week text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine guild_members%rowtype;
  g guilds%rowtype;
begin
  if me is null then return 'auth'; end if;
  select * into mine from guild_members where user_id = me;
  if not found or mine.role = 'member' then return 'forbidden'; end if;
  perform 1 from guild_requests where user_id = p_member and guild_id = mine.guild_id for update;
  if not found then return 'not_found'; end if;
  delete from guild_requests where user_id = p_member;
  if not p_accept then return 'ok'; end if;
  if exists (select 1 from guild_members where user_id = p_member) then return 'in_guild'; end if;
  select * into g from guilds where id = mine.guild_id for update;
  if (select count(*) from guild_members where guild_id = g.id) >= guild_max_members(g.level) then return 'full'; end if;
  insert into guild_members (user_id, guild_id, role, contrib_week) values (p_member, g.id, 'member', coalesce(p_week, ''));
  return 'ok';
end;
$$;

-- Contribuição (check-in, doações, atividade): XP para a guilda e pontos da semana.
-- Limite por chamada contra valores absurdos. Respostas: ok, auth, not_member
create or replace function public.guild_contribute(p_xp double precision, p_week text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine guild_members%rowtype;
  g guilds%rowtype;
  x double precision := least(greatest(coalesce(p_xp, 0), 0), 2000);
begin
  if me is null then return 'auth'; end if;
  select * into mine from guild_members where user_id = me for update;
  if not found then return 'not_member'; end if;
  update guild_members
  set contrib = case when contrib_week = coalesce(p_week, '') then contrib + x else x end,
      contrib_week = coalesce(p_week, '')
  where user_id = me;
  select * into g from guilds where id = mine.guild_id for update;
  g.xp := g.xp + x;
  while g.level < 20 and g.xp >= guild_xp_to_next(g.level) loop -- GUILD_MAX_LEVEL
    g.xp := g.xp - guild_xp_to_next(g.level);
    g.level := g.level + 1;
  end loop;
  if g.level >= 20 then g.xp := least(g.xp, guild_xp_to_next(g.level)); end if;
  update guilds set xp = g.xp, level = g.level where id = g.id;
  return 'ok';
end;
$$;

revoke all on function public.guild_summaries(text, uuid[]) from public, anon;
revoke all on function public.guild_wb(text) from public, anon;
revoke all on function public.guild_create(text, text, text, text, text, int, double precision, boolean, text) from public, anon;
revoke all on function public.guild_join(uuid, text) from public, anon;
revoke all on function public.guild_leave() from public, anon;
revoke all on function public.guild_set_role(uuid, text) from public, anon;
revoke all on function public.guild_kick(uuid) from public, anon;
revoke all on function public.guild_answer(uuid, boolean, text) from public, anon;
revoke all on function public.guild_contribute(double precision, text) from public, anon;
grant execute on function public.guild_summaries(text, uuid[]) to authenticated;
grant execute on function public.guild_wb(text) to authenticated;
grant execute on function public.guild_create(text, text, text, text, text, int, double precision, boolean, text) to authenticated;
grant execute on function public.guild_join(uuid, text) to authenticated;
grant execute on function public.guild_leave() to authenticated;
grant execute on function public.guild_set_role(uuid, text) to authenticated;
grant execute on function public.guild_kick(uuid) to authenticated;
grant execute on function public.guild_answer(uuid, boolean, text) to authenticated;
grant execute on function public.guild_contribute(double precision, text) to authenticated;
