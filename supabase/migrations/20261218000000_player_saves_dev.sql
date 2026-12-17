-- Progresso dos TESTES LOCAIS (npm run dev), separado do de produção (player_saves).
-- Mesmas contas e mesmas regras: cada jogador só lê e grava a própria linha (RLS).
create table if not exists public.player_saves_dev (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.player_saves_dev enable row level security;

drop policy if exists "ler o próprio save" on public.player_saves_dev;
create policy "ler o próprio save" on public.player_saves_dev
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "criar o próprio save" on public.player_saves_dev;
create policy "criar o próprio save" on public.player_saves_dev
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "atualizar o próprio save" on public.player_saves_dev;
create policy "atualizar o próprio save" on public.player_saves_dev
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.player_saves_dev from anon, authenticated;
grant select, insert, update on public.player_saves_dev to authenticated;
grant all on public.player_saves_dev to service_role;

drop policy if exists "apagar o próprio save" on public.player_saves_dev;
create policy "apagar o próprio save" on public.player_saves_dev
  for delete to authenticated using (auth.uid() = user_id);
grant delete on public.player_saves_dev to authenticated;
