# Ligar Google, Twitch e Kick no projeto de TESTE (idle-rpg-dev)

Já está tudo configurado: projeto, tabelas, função da Kick, endereços de retorno no Google, na Twitch e na Kick.
Falta só colar as **chaves secretas** (só você pode fazer isso). São 3 itens, uns 5 minutos.

> Projeto de teste: `idle-rpg-dev` (`opfaaddepvuelygvveve`). **Não** mexa no projeto de produção (`ffsexrnyinvzfpgzbvjl`), só copie de lá se o passo pedir.

---

## 1. Google

1. Abra o cliente do Google:
   https://console.cloud.google.com/auth/clients/77231996394-sgffuo1n4kdda7lijun3ghun9ftm6d8u.apps.googleusercontent.com?project=idle-roguelike-517923
2. Na parte **Chaves secretas do cliente**, clique em **Adicionar chave secreta** e copie a nova chave.
   (A chave antiga continua valendo, então a produção não é afetada.)
3. Abra o Google no Supabase de teste:
   https://supabase.com/dashboard/project/opfaaddepvuelygvveve/auth/providers?provider=Google
4. Ligue **Enable Sign in with Google** e preencha:
   - **Client IDs:** `77231996394-sgffuo1n4kdda7lijun3ghun9ftm6d8u.apps.googleusercontent.com`
   - **Client Secret:** a chave que você copiou no passo 2
5. Clique em **Save**.

## 2. Twitch

⚠️ **Não clique em "Novo segredo" na Twitch.** A Twitch só tem um segredo por app: gerar outro derruba o login da Twitch na produção.

1. Pegue o segredo atual no Supabase de **produção** (só para copiar):
   https://supabase.com/dashboard/project/ffsexrnyinvzfpgzbvjl/auth/providers?provider=Twitch
   Copie o **Client Secret** (use o ícone de olho para ver) e feche sem salvar nada.
2. Abra a Twitch no Supabase de teste:
   https://supabase.com/dashboard/project/opfaaddepvuelygvveve/auth/providers?provider=Twitch
3. Ligue **Enable Sign in with Twitch** e preencha:
   - **Client ID:** `gmojxjw15uup7csmzf8z3qajq7olm1`
   - **Client Secret:** o que você copiou no passo 1
4. Clique em **Save**.

## 3. Kick

Foi criado um app só de teste na Kick (**IdleRoguelikeForsaDev**). O app de produção não foi mexido.

1. Abra os apps da Kick: https://kick.com/settings/developer
2. Clique em **Ver** no app **IdleRoguelikeForsaDev** e copie o **Segredo do cliente** (botão de copiar ao lado).
   Não clique em "Gerar novamente".
3. Abra os segredos da função no Supabase de teste:
   https://supabase.com/dashboard/project/opfaaddepvuelygvveve/functions/secrets
4. Em **Name** escreva `KICK_CLIENT_SECRET`, em **Value** cole o segredo e clique em **Save**.
   (O `KICK_CLIENT_ID` e o `ALLOWED_REDIRECTS` já estão lá.)

---

## Testar

Abra `http://localhost:5173/` e entre com Google, Twitch ou Kick. Tudo o que for criado ali fica **só** no projeto de teste.

O Google pode levar alguns minutos para aceitar o endereço novo. Se der erro `redirect_uri_mismatch`, espere uns 5 minutos e tente de novo.
