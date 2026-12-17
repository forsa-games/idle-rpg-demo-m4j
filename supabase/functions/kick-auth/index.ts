// =====================================================================
//  Edge Function `kick-auth`: login e vínculo de conta com a Kick (OAuth 2.1 + PKCE).
//  A Kick não é provedor nativo do Supabase, então o fluxo é feito aqui:
//
//   1) POST /kick-auth  { action:'start', mode:'login'|'link', redirect_to }
//      (no modo 'link' vai com o token do usuário logado, o supabase-js já manda)
//      → grava state + code_verifier em kick_oauth_states e devolve { url } da Kick.
//   2) Kick → GET /kick-auth/callback?code&state
//      → troca o código pelo token, lê o usuário da Kick e:
//        - 'link':  grava em kick_identities para a conta logada → volta com #kick_linked=1
//        - 'login': acha (ou cria) a conta dona dessa Kick e gera um token de uso único
//                   → volta com #kick_token_hash=… (o jogo troca por sessão com verifyOtp)
//      Erros voltam como #kick_error=<código>.
//
//  Variáveis (supabase secrets set …):
//    KICK_CLIENT_ID, KICK_CLIENT_SECRET
//    ALLOWED_REDIRECTS  endereços do jogo aceitos, separados por vírgula
//                       ex.: https://forsa-games.github.io/idle-rpg-demo-m4j/,http://localhost:5173/
//    KICK_REDIRECT_URI  (opcional) padrão: <SUPABASE_URL>/functions/v1/kick-auth/callback
//  SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm do próprio Supabase.
//  Deploy SEM verificação de JWT (a Kick chama o callback sem token):
//    supabase functions deploy kick-auth --no-verify-jwt
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const KICK_AUTHORIZE = 'https://id.kick.com/oauth/authorize';
const KICK_TOKEN = 'https://id.kick.com/oauth/token';
const KICK_USERS = 'https://api.kick.com/public/v1/users';
/** igual a KICK_EMAIL_DOMAIN em src/services/supabaseAuthService.ts */
const KICK_EMAIL_DOMAIN = 'users.kick.invalid';
const STATE_TTL_MS = 10 * 60 * 1000;

const env = (k: string) => Deno.env.get(k) ?? '';
const SUPABASE_URL = env('SUPABASE_URL');
// projetos novos podem ter só a chave secreta nova (sb_secret_…) em vez da service_role antiga
const SERVICE_KEY = env('SUPABASE_SERVICE_ROLE_KEY') || env('SUPABASE_SECRET_KEY');
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const CLIENT_ID = env('KICK_CLIENT_ID');
const CLIENT_SECRET = env('KICK_CLIENT_SECRET');
const CALLBACK = env('KICK_REDIRECT_URI') || `${SUPABASE_URL}/functions/v1/kick-auth/callback`;
const ALLOWED = env('ALLOWED_REDIRECTS').split(',').map((s) => s.trim()).filter(Boolean);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

/** Volta para o jogo com parâmetros no #fragmento (não aparece em logs de servidor). */
function back(redirectTo: string, params: Record<string, string>) {
  const u = new URL(redirectTo);
  u.hash = new URLSearchParams(params).toString();
  return new Response(null, { status: 302, headers: { Location: u.toString(), 'Cache-Control': 'no-store' } });
}

async function start(req: Request) {
  if (!CLIENT_ID || !CLIENT_SECRET) return json({ error: 'Login com a Kick ainda não foi configurado.' }, 500);
  const body = await req.json().catch(() => ({})) as { mode?: string; redirect_to?: string };
  const mode = body.mode === 'link' ? 'link' : 'login';
  const redirectTo = body.redirect_to ?? '';
  // só volta para endereços conhecidos: o token de login vai junto, não pode ir para qualquer site
  if (!ALLOWED.includes(redirectTo)) return json({ error: 'Endereço de retorno não permitido.' }, 400);

  let userId: string | null = null;
  if (mode === 'link') {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data.user) return json({ error: 'Entre na conta antes de vincular a Kick.' }, 401);
    userId = data.user.id;
  }

  const state = randomToken();
  const verifier = randomToken();
  const challenge = b64url(await sha256(verifier));
  // limpa tentativas velhas e grava a nova
  await admin.from('kick_oauth_states').delete().lt('created_at', new Date(Date.now() - STATE_TTL_MS).toISOString());
  const { error } = await admin.from('kick_oauth_states').insert({ state, verifier, mode, user_id: userId, redirect_to: redirectTo });
  if (error) return json({ error: 'Erro no servidor.' }, 500);

  const url = new URL(KICK_AUTHORIZE);
  url.search = new URLSearchParams({
    response_type: 'code', client_id: CLIENT_ID, redirect_uri: CALLBACK, scope: 'user:read',
    code_challenge: challenge, code_challenge_method: 'S256', state,
  }).toString();
  return json({ url: url.toString() });
}

async function callback(url: URL) {
  const state = url.searchParams.get('state') ?? '';
  const code = url.searchParams.get('code');
  // o state só vale uma vez: lê e apaga
  const { data: st } = await admin.from('kick_oauth_states').delete().eq('state', state).select().maybeSingle();
  if (!st) return new Response('Login com a Kick inválido ou expirado. Volte ao jogo e tente de novo.', { status: 400 });
  const redirectTo = st.redirect_to as string;
  if (Date.now() - new Date(st.created_at as string).getTime() > STATE_TTL_MS) return back(redirectTo, { kick_error: 'expired' });
  if (!code) return back(redirectTo, { kick_error: 'denied' });

  try {
    // 1) código → token
    const tokenRes = await fetch(KICK_TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code', client_id: CLIENT_ID, client_secret: CLIENT_SECRET,
        redirect_uri: CALLBACK, code_verifier: st.verifier as string, code,
      }),
    });
    if (!tokenRes.ok) return back(redirectTo, { kick_error: 'exchange' });
    const { access_token } = await tokenRes.json() as { access_token: string };

    // 2) quem é o usuário na Kick
    const meRes = await fetch(KICK_USERS, { headers: { Authorization: `Bearer ${access_token}` } });
    if (!meRes.ok) return back(redirectTo, { kick_error: 'exchange' });
    const me = ((await meRes.json()) as { data?: { user_id: number | string; name?: string }[] }).data?.[0];
    if (!me) return back(redirectTo, { kick_error: 'exchange' });
    const kickId = String(me.user_id);
    const kickName = me.name ?? null;

    const { data: existing } = await admin.from('kick_identities').select('user_id').eq('kick_user_id', kickId).maybeSingle();

    // 3a) vincular à conta logada
    if (st.mode === 'link') {
      if (existing && existing.user_id !== st.user_id) return back(redirectTo, { kick_error: 'kick_in_use' });
      if (!existing) {
        const { data: mine } = await admin.from('kick_identities').select('kick_user_id').eq('user_id', st.user_id).maybeSingle();
        if (mine) return back(redirectTo, { kick_error: 'already_linked' });
        const { error } = await admin.from('kick_identities').insert({ user_id: st.user_id, kick_user_id: kickId, kick_name: kickName });
        if (error) return back(redirectTo, { kick_error: 'server' });
      }
      return back(redirectTo, { kick_linked: '1' });
    }

    // 3b) entrar: conta dona dessa Kick, ou uma conta nova só com a Kick
    let userId = existing?.user_id as string | undefined;
    if (!userId) {
      const { data: created, error } = await admin.auth.admin.createUser({
        email: `kick_${kickId}@${KICK_EMAIL_DOMAIN}`,
        email_confirm: true,
        user_metadata: { nickname: kickName, kick_name: kickName },
      });
      if (error || !created.user) return back(redirectTo, { kick_error: 'server' });
      userId = created.user.id;
      const { error: insErr } = await admin.from('kick_identities').insert({ user_id: userId, kick_user_id: kickId, kick_name: kickName });
      if (insErr) return back(redirectTo, { kick_error: 'server' });
    } else if (kickName) {
      await admin.from('kick_identities').update({ kick_name: kickName }).eq('user_id', userId);
    }

    const { data: u } = await admin.auth.admin.getUserById(userId);
    const email = u.user?.email;
    if (!email) return back(redirectTo, { kick_error: 'server' });
    // gera o link mágico sem mandar email; o jogo usa só o token
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (linkErr || !link.properties?.hashed_token) return back(redirectTo, { kick_error: 'server' });
    return back(redirectTo, { kick_token_hash: link.properties.hashed_token });
  } catch (_e) {
    return back(redirectTo, { kick_error: 'server' });
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  if (req.method === 'GET' && url.pathname.endsWith('/callback')) return callback(url);
  if (req.method === 'POST') return start(req);
  return new Response('Not found', { status: 404 });
});
