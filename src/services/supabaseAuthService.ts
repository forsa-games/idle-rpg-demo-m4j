// =====================================================================
//  Login de verdade com Supabase Auth.
//  - Email + senha, Google e Twitch: provedores nativos do Supabase.
//  - Vincular Google/Twitch a uma conta existente: auth.linkIdentity
//    (precisa "Manual linking" ligado em Authentication › Settings).
//  - Kick: não é provedor do Supabase. A Edge Function `kick-auth` faz o OAuth
//    (PKCE) com a Kick e grava o vínculo na tabela `kick_identities`.
//    No login ela devolve um token de uso único na URL (#kick_token_hash=…),
//    que aqui vira sessão com verifyOtp.
// =====================================================================
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient, User, UserIdentity } from '@supabase/supabase-js';
import type { AuthResult, AuthService, AuthSnapshot, AuthUser, CloudSave, LinkedMethod, OAuthProvider } from './authShared';
import { PASSWORD_MIN, canUnlink, validEmail } from './authShared';

/** Domínio dos emails internos de contas criadas só com a Kick (não recebem email). Igual ao da Edge Function. */
export const KICK_EMAIL_DOMAIN = 'users.kick.invalid';
/**
 * Tabela do progresso salvo. Produção usa `player_saves`; o jogo rodando no computador
 * (npm run dev) usa `player_saves_dev`, para os testes não mexerem no save de verdade.
 * VITE_SAVES_TABLE no .env.local escolhe outra.
 */
export const SAVES_TABLE = (import.meta.env.VITE_SAVES_TABLE as string | undefined)?.trim()
  || (import.meta.env.DEV ? 'player_saves_dev' : 'player_saves');


const NAME: Record<OAuthProvider, string> = { google: 'Google', twitch: 'Twitch', kick: 'Kick' };

const KICK_ERRORS: Record<string, string> = {
  denied: 'Login com a Kick cancelado.',
  kick_in_use: 'Essa conta da Kick já está vinculada a outra conta do jogo.',
  already_linked: 'Sua conta já tem uma Kick vinculada.',
  expired: 'O login com a Kick demorou demais. Tente de novo.',
  exchange: 'A Kick recusou o login. Tente de novo.',
  server: 'Erro no servidor ao entrar com a Kick.',
};

/** Traduz as mensagens mais comuns do Supabase. */
function ptError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email ou senha incorretos.';
  if (m.includes('email not confirmed')) return 'Confirme seu email antes de entrar (veja a caixa de entrada).';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Já existe uma conta com esse email.';
  if (m.includes('identity is already linked') || m.includes('already linked to another user')) return 'Essa conta já está vinculada a outra conta do jogo.';
  if (m.includes('manual linking is disabled')) return 'Vínculo de contas desligado no Supabase (Authentication › Settings › Manual linking).';
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  if (m.includes('password should be')) return `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`;
  if (m.includes('provider is not enabled') || m.includes('unsupported provider')) return 'Esse login ainda não foi ligado no Supabase.';
  return msg;
}

const isSynthetic = (email: string | null | undefined) => !!email && email.toLowerCase().endsWith('@' + KICK_EMAIL_DOMAIN);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

export class SupabaseAuthService implements AuthService {
  readonly kind = 'supabase' as const;
  private sb: SupabaseClient;
  private raw: User | null = null;
  private user: AuthUser | null = null;
  private recovery = false;
  private subs = new Set<(s: AuthSnapshot) => void>();

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
  }

  /** Cliente do Supabase já logado (usado também por outros serviços, ex.: amigos). */
  get client(): SupabaseClient { return this.sb; }

  /** endereço do jogo para onde os logins voltam (sem query/hash) */
  private redirectTo() { return location.origin + location.pathname; }

  async init() {
    let notice: string | undefined;
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    const query = new URLSearchParams(location.search);

    // volta da Edge Function da Kick
    const tokenHash = hash.get('kick_token_hash');
    if (tokenHash) {
      const { error } = await this.sb.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
      if (error) notice = 'Não deu para entrar com a Kick: ' + ptError(error.message);
    }
    const kickErr = hash.get('kick_error');
    if (kickErr) notice = KICK_ERRORS[kickErr] ?? KICK_ERRORS.server;
    if (hash.get('kick_linked')) notice = 'Kick vinculada!';
    // erros de OAuth/confirmação do próprio Supabase
    const oauthErr = query.get('error_description') ?? hash.get('error_description');
    if (oauthErr) notice = ptError(oauthErr.replace(/\+/g, ' '));
    if (hash.get('type') === 'recovery' || query.get('type') === 'recovery') this.recovery = true;

    if (tokenHash || kickErr || hash.get('kick_linked') || oauthErr) history.replaceState(null, '', this.redirectTo());

    const { data } = await this.sb.auth.getSession();
    await this.refresh(data.session?.user ?? null);

    this.sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') this.recovery = true;
      // não chamar o Supabase direto dentro deste callback (trava o cliente): adia
      setTimeout(() => { void this.refresh(session?.user ?? null); }, 0);
    });
    return { notice };
  }

  snapshot(): AuthSnapshot { return { user: this.user, recovery: this.recovery }; }
  subscribe(cb: (s: AuthSnapshot) => void) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }
  private emit() { const s = this.snapshot(); this.subs.forEach((cb) => cb(s)); }

  private async refresh(u: User | null) {
    this.raw = u;
    if (!u) { this.user = null; this.emit(); return; }
    const methods: LinkedMethod[] = [];
    const ids = u.identities ?? [];
    if (u.email && !isSynthetic(u.email) && ids.some((i) => i.provider === 'email')) methods.push({ method: 'email', label: u.email });
    for (const p of ['google', 'twitch'] as const) {
      const i = ids.find((x) => x.provider === p);
      if (i) {
        const d = i.identity_data ?? {};
        // Google: mostra o email; Twitch: o nome de usuário
        const label = p === 'google'
          ? str(d.email) ?? str(d.name) ?? str(d.full_name)
          : str(d.preferred_username) ?? str(d.nickname) ?? str(d.name) ?? str(d.email);
        methods.push({ method: p, label: label ?? NAME[p] });
      }
    }
    const { data: kick } = await this.sb.from('kick_identities').select('kick_name').eq('user_id', u.id).maybeSingle();
    if (kick) methods.push({ method: 'kick', label: (kick as { kick_name: string | null }).kick_name ?? 'Kick' });

    const md = u.user_metadata ?? {};
    const email = u.email && !isSynthetic(u.email) ? u.email : null;
    this.user = {
      id: u.id,
      email,
      methods,
      displayName: str(md.nickname) ?? str(md.preferred_username) ?? str(md.name) ?? str(md.full_name) ?? str(md.kick_name) ?? email?.split('@')[0] ?? 'Jogador',
    };
    this.emit();
  }

  async signUp(email: string, password: string, nickname: string): Promise<AuthResult> {
    if (!validEmail(email)) return { ok: false, error: 'Email inválido.' };
    if (password.length < PASSWORD_MIN) return { ok: false, error: `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.` };
    const { data, error } = await this.sb.auth.signUp({
      email: email.trim(), password,
      options: { emailRedirectTo: this.redirectTo(), data: { nickname: nickname.trim() || undefined } },
    });
    if (error) return { ok: false, error: ptError(error.message) };
    // com "Confirm email" ligado o Supabase não abre sessão e, se o email já existir, devolve um usuário sem identidades
    if (!data.session) {
      if (data.user && (data.user.identities?.length ?? 0) === 0) return { ok: false, error: 'Já existe uma conta com esse email.' };
      return { ok: true, info: 'Conta criada! Enviamos um link de confirmação para o seu email.' };
    }
    return { ok: true };
  }

  async signIn(email: string, password: string): Promise<AuthResult> {
    const { error } = await this.sb.auth.signInWithPassword({ email: email.trim(), password });
    return error ? { ok: false, error: ptError(error.message) } : { ok: true };
  }

  async signInWith(p: OAuthProvider): Promise<AuthResult> {
    if (p === 'kick') return this.startKick('login');
    const { error } = await this.sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: this.redirectTo() } });
    return error ? { ok: false, error: ptError(error.message) } : { ok: true };
  }

  async resetPassword(email: string): Promise<AuthResult> {
    if (!validEmail(email)) return { ok: false, error: 'Email inválido.' };
    const { error } = await this.sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: this.redirectTo() });
    // mesma resposta exista ou não a conta (não revela quais emails estão cadastrados)
    return error ? { ok: false, error: ptError(error.message) } : { ok: true, info: 'Se existir uma conta com esse email, chega um link para criar a senha nova.' };
  }

  async updatePassword(password: string): Promise<AuthResult> {
    if (password.length < PASSWORD_MIN) return { ok: false, error: `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.` };
    const { error } = await this.sb.auth.updateUser({ password });
    if (error) return { ok: false, error: ptError(error.message) };
    this.recovery = false; this.emit();
    return { ok: true, info: 'Senha atualizada.' };
  }

  async link(p: OAuthProvider): Promise<AuthResult> {
    if (!this.user) return { ok: false, error: 'Entre na conta primeiro.' };
    if (this.user.methods.some((m) => m.method === p)) return { ok: false, error: `Sua conta já tem ${NAME[p]} vinculada.` };
    if (p === 'kick') return this.startKick('link');
    const { error } = await this.sb.auth.linkIdentity({ provider: p, options: { redirectTo: this.redirectTo() } });
    return error ? { ok: false, error: ptError(error.message) } : { ok: true };
  }

  async unlink(p: OAuthProvider): Promise<AuthResult> {
    if (!this.user || !this.raw) return { ok: false, error: 'Entre na conta primeiro.' };
    if (!canUnlink(this.user, p)) return { ok: false, error: 'Essa é sua única forma de entrar. Vincule outra antes de remover.' };
    if (p === 'kick') {
      const { error } = await this.sb.from('kick_identities').delete().eq('user_id', this.user.id);
      if (error) return { ok: false, error: ptError(error.message) };
    } else {
      const identity = (this.raw.identities ?? []).find((i) => i.provider === p) as UserIdentity | undefined;
      if (!identity) return { ok: false, error: `${NAME[p]} não está vinculada.` };
      const { error } = await this.sb.auth.unlinkIdentity(identity);
      if (error) return { ok: false, error: ptError(error.message) };
    }
    const { data } = await this.sb.auth.getUser();
    await this.refresh(data.user ?? null);
    return { ok: true, info: `${NAME[p]} desvinculada.` };
  }

  async signOut() {
    await this.sb.auth.signOut();
    this.recovery = false;
    await this.refresh(null);
  }

  async loadProgress(): Promise<CloudSave | null> {
    if (!this.user) throw new Error('sem conta');
    const { data, error } = await this.sb.from(SAVES_TABLE).select('data, updated_at').eq('user_id', this.user.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const row = data as { data: unknown; updated_at: string };
    return { data: row.data, updatedAt: new Date(row.updated_at).getTime() };
  }

  async saveProgress(save: CloudSave): Promise<void> {
    if (!this.user) throw new Error('sem conta');
    const { error } = await this.sb.from(SAVES_TABLE).upsert({
      user_id: this.user.id, data: save.data, updated_at: new Date(save.updatedAt).toISOString(),
    });
    if (error) throw new Error(error.message);
  }

  async deleteProgress(): Promise<void> {
    if (!this.user) throw new Error('sem conta');
    const { error } = await this.sb.from(SAVES_TABLE).delete().eq('user_id', this.user.id);
    if (error) throw new Error(error.message);
  }

  /** Pede à Edge Function o endereço de autorização da Kick e vai para lá. */
  private async startKick(mode: 'login' | 'link'): Promise<AuthResult> {
    const { data, error } = await this.sb.functions.invoke<{ url?: string; error?: string }>('kick-auth', {
      body: { action: 'start', mode, redirect_to: this.redirectTo() },
    });
    if (error || !data?.url) return { ok: false, error: data?.error ?? 'Login com a Kick indisponível no momento.' };
    location.assign(data.url);
    return { ok: true };
  }
}
