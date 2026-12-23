# Login (Supabase): passo a passo

Sem configuração, o jogo usa o **login simulado** (`src/services/mockAuthService.ts`), em que as contas ficam no navegador. Os passos abaixo ligam o login de verdade.

Endereços do jogo usados abaixo:
- produção: `https://forsa-games.github.io/idle-rpg-demo-m4j/`
- local: `http://localhost:5173/`

Troque pelos endereços reais se forem outros. Eles precisam bater **exatamente**, com a barra final.

## Os dois projetos (produção × testes)

Produção e testes locais usam projetos **separados**: contas, senhas, vínculos e saves não se misturam.

| Onde | Projeto | Ref | Configurado em |
|---|---|---|---|
| Produção (GitHub Pages) | idle-rpg-prod | `ffsexrnyinvzfpgzbvjl` | variáveis do repositório no GitHub |
| Local (`npm run dev`) | idle-rpg-dev | `opfaaddepvuelygvveve` | `.env.local` |

Os passos abaixo valem para os dois. No de testes, a URL do site e a de retorno são só `http://localhost:5173/`.
Google e Twitch usam os mesmos apps nos dois projetos (com os dois endereços de callback cadastrados). A Kick tem um app só de teste (IdleRoguelikeForsaDev), porque aceita um endereço por app.
Para colar as chaves no projeto de testes, siga [COLAR-CHAVES-TESTE.md](COLAR-CHAVES-TESTE.md).

## 1. Projeto no Supabase (é aqui que fica o banco de dados)

O banco é o Postgres que vem dentro do projeto do Supabase: criar o projeto já cria o banco, não tem outro servidor para subir. O plano grátis serve para começar.

1. Crie o projeto em https://supabase.com e anote:
   - o **Project ref**, o código no endereço `https://<ref>.supabase.co`;
   - a **Project URL**;
   - a chave **anon / publishable**.

   A URL e a chave ficam em Project Settings › API.
2. **Authentication › URL Configuration**
   - Site URL: o endereço de produção.
   - Redirect URLs: os dois endereços (produção e local).
3. **Authentication › Sign In / Providers**
   - Email: ligado. Deixe "Confirm email" ligado.
   - Ligue **Allow manual linking**. Sem isso, o botão "Vincular" do Google/Twitch dá erro.
4. **Suba as tabelas** (as da Kick). Escolha uma das opções:
   - **Pelo site:** abra o **SQL Editor** do projeto, cole o conteúdo de cada arquivo abaixo, nesta ordem, e clique em **Run** em cada um:
     1. `migrations/20261216000000_kick_login.sql` (login da Kick);
     2. `migrations/20261217000000_player_saves.sql` (progresso salvo na conta);
     3. `migrations/20261218000000_player_saves_dev.sql` (progresso dos testes locais: o `npm run dev` grava nela, não no progresso de produção);
     4. `migrations/20261218000050_friends.sql` (perfis públicos e lista de amigos);
     5. `migrations/20261218000100_online.sql` (ranking, World Boss e guildas);
     6. `migrations/20261219000000_guild_invites.sql` (convites de guilda para amigos);
     7. `migrations/20261219000100_market.sql` (mercado entre jogadores);
     8. `migrations/20261219000200_save_backups.sql` (backup automático do progresso);
     9. `migrations/20261219000300_shop.sql` (Loja de Rubis). Só no projeto de **testes**, para liberar o botão de rubis grátis, rode também: `insert into shop_config values ('test_mode', 'true') on conflict (key) do update set value = excluded.value;`
     10. `migrations/20261222000000_daily_login.sql` (login diário mensal; depende da Loja).
     11. `migrations/20261222000100_welcome_login.sql` (boas-vindas de 7 dias; sempre depois da anterior).
     12. `migrations/20261222000200_balance.sql` (balanceamento: raridades Mítico e Divino no mercado e nível de guilda mais lento; depende do Mercado e das guildas).

     Os passos 4 a 12 podem rodar de novo sem estragar nada.
   - **Pela linha de comando**, na pasta do jogo (a CLI vem pelo `npx`, não precisa instalar):

     ```bash
     npx supabase login
     npx supabase link --project-ref <ref>
     npx supabase db push
     ```

     O `db push` aplica todas as migrações da pasta `supabase/migrations` que ainda não rodaram. As próximas tabelas (save na nuvem, ranking…) entram por aqui também.

## 2. Google

1. No Google Cloud Console, vá em APIs & Services › Credentials › Create OAuth client ID › Web application.
2. Em Authorized redirect URI, coloque `https://<ref>.supabase.co/auth/v1/callback`.
3. Copie o Client ID e o Secret para Supabase › Providers › Google.

## 3. Twitch

1. Em https://dev.twitch.tv/console/apps, vá em Register Your Application.
   - OAuth Redirect URL: `https://<ref>.supabase.co/auth/v1/callback`
   - Category: Game Integration
2. Copie o Client ID e o Secret para Supabase › Providers › Twitch.

## 4. Kick (Edge Function)

1. Crie o app no painel de desenvolvedor da Kick (https://kick.com/settings/developer).
   - Redirect URL: `https://<ref>.supabase.co/functions/v1/kick-auth/callback`
   - Scope: `user:read`
2. Configure os segredos e publique a função (com a CLI já ligada ao projeto, passo 1.4):

   ```bash
   npx supabase secrets set KICK_CLIENT_ID=... KICK_CLIENT_SECRET=... ALLOWED_REDIRECTS="https://forsa-games.github.io/idle-rpg-demo-m4j/,http://localhost:5173/"
   npx supabase functions deploy kick-auth --no-verify-jwt
   ```

O `--no-verify-jwt` é obrigatório porque a Kick chama o callback sem token. A própria função confere o token do usuário quando é para vincular.

## 5. Ligar no jogo

- **Local:** copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
- **GitHub Pages:** em Settings › Secrets and variables › Actions › **Variables** do repositório, crie as mesmas duas variáveis. O workflow de deploy já as lê.

A chave anon é pública por natureza: a proteção vem das regras de RLS. **Nunca** coloque a `service_role` no jogo.

## Testar o login de verdade no seu PC

Dá para testar local com as páginas oficiais do Google, da Twitch e da Kick. Basta o jogo rodando em `npm run dev` apontar para o Supabase:

1. Faça os passos 1 a 4. O endereço local `http://localhost:5173/` já está nas Redirect URLs e no `ALLOWED_REDIRECTS`.
2. Crie o `.env.local` (passo 5) e reinicie o `npm run dev`.
3. Abra `http://localhost:5173/`. O aviso "Modo de teste" some e os botões levam às páginas oficiais. Depois de entrar, você volta para o localhost já logado.

O login passa pelo Supabase na nuvem, mas quem abre o jogo é o seu PC. Os apps do Google, da Twitch e da Kick só conhecem o endereço do Supabase, então funcionam igual para local e produção.

Dica: use um projeto Supabase de teste separado do de produção, para não misturar contas de teste com jogadores.

**Tudo local, sem nuvem (opcional):** `npx supabase start` sobe o Supabase inteiro no PC. Precisa do Docker Desktop.
- Nesse caso, a URL e a chave aparecem no terminal.
- Os logins sociais precisam ser configurados em `supabase/config.toml` (criado por `npx supabase init`).
- Os endereços de retorno dos apps passam a ser `http://127.0.0.1:54321/...`.

Dá mais trabalho, então só vale se não quiserem depender da nuvem para testar.

## Como funciona

| Forma de entrar | Entrar | Vincular a uma conta existente |
|---|---|---|
| Email + senha | `signUp` / `signInWithPassword` | — |
| Google, Twitch | `signInWithOAuth` | `linkIdentity` (precisa do "manual linking") |
| Kick | Edge Function `kick-auth` + `verifyOtp` | Edge Function `kick-auth` (modo `link`) |

- **Desvincular:** sempre precisa sobrar pelo menos uma forma de entrar.
- **Mesmo email no Google:** se o email do Google for igual ao de uma conta com email confirmado, o Supabase junta as duas automaticamente.
- **Conta criada só com a Kick:** recebe um email interno `kick_<id>@users.kick.invalid`, que não recebe mensagens. Depois dá para vincular Google ou Twitch a ela.
