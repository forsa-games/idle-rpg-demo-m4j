-- Login e vínculo de conta com a Kick (ver supabase/functions/kick-auth).

-- Uma Kick por conta e cada Kick em uma conta só.
create table if not exists public.kick_identities (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  kick_user_id text not null unique,
  kick_name    text,
  created_at   timestamptz not null default now()
);

alter table public.kick_identities enable row level security;

-- O jogador vê e remove (desvincula) só o próprio vínculo.
-- Criar/alterar vínculos é só pela Edge Function (service role).
create policy "kick_identities: ler o próprio"
  on public.kick_identities for select
  using (auth.uid() = user_id);

create policy "kick_identities: desvincular o próprio"
  on public.kick_identities for delete
  using (auth.uid() = user_id);

-- Tentativas de login em andamento (state + code_verifier do PKCE).
-- Sem políticas: só a Edge Function (service role) acessa.
create table if not exists public.kick_oauth_states (
  state       text primary key,
  verifier    text not null,
  mode        text not null check (mode in ('login', 'link')),
  user_id     uuid references auth.users (id) on delete cascade,
  redirect_to text not null,
  created_at  timestamptz not null default now()
);

alter table public.kick_oauth_states enable row level security;

-- Permissões explícitas (funciona mesmo com "Grant API access to new tables automatically" desligado).
-- O jogo (authenticated) só lê e apaga o próprio vínculo; o resto é da Edge Function (service_role).
revoke all on public.kick_identities, public.kick_oauth_states from anon, authenticated;
grant select, delete on public.kick_identities to authenticated;
grant all on public.kick_identities, public.kick_oauth_states to service_role;
