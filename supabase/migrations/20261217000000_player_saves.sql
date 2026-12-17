-- Progresso do jogo guardado na conta (um save por conta).
-- Cada jogador só lê e grava a própria linha (RLS).
create table if not exists public.player_saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.player_saves enable row level security;

drop policy if exists "ler o próprio save" on public.player_saves;
create policy "ler o próprio save" on public.player_saves
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "criar o próprio save" on public.player_saves;
create policy "criar o próprio save" on public.player_saves
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "atualizar o próprio save" on public.player_saves;
create policy "atualizar o próprio save" on public.player_saves
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.player_saves from anon, authenticated;
grant select, insert, update on public.player_saves to authenticated;
grant all on public.player_saves to service_role;

drop policy if exists "apagar o próprio save" on public.player_saves;
create policy "apagar o próprio save" on public.player_saves
  for delete to authenticated using (auth.uid() = user_id);
grant delete on public.player_saves to authenticated;
