// =====================================================================
//  Login SIMULADO (sem servidor), usado quando o Supabase não está configurado.
//  Contas ficam no localStorage deste navegador. "Entrar com" / "Vincular"
//  Google, Twitch e Kick abrem uma janela que imita a página da plataforma
//  (ui/MockProviderDialog.tsx) e pergunta qual conta usar; a mesma conta da
//  plataforma não pode ser vinculada a duas contas do jogo.
//  NÃO é seguro (senha em texto puro): só para desenvolvimento.
// =====================================================================
import type { AuthResult, AuthService, AuthSnapshot, AuthUser, CloudSave, LinkedMethod, OAuthProvider } from './authShared';
import { PASSWORD_MIN, validEmail } from './authShared';

const KEY = 'idle-roguelike-auth-mock';
const SAVES_KEY = 'idle-roguelike-cloud-mock';

interface MockAccount {
  id: string;
  email: string | null;
  password: string | null;
  nickname: string;
  links: Partial<Record<OAuthProvider, string>>;
}
interface MockDb { accounts: MockAccount[]; session: string | null }

const NAME: Record<OAuthProvider, string> = { google: 'Google', twitch: 'Twitch', kick: 'Kick' };

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const newId = () => 'mock-' + Math.random().toString(36).slice(2, 10);

// ---------- "página da plataforma" simulada ----------
// No login real o navegador vai para a página do Google/Twitch/Kick. Aqui a UI
// (MockProviderDialog) abre uma janela que imita isso e pergunta qual conta usar.
export interface MockConsentRequest {
  provider: OAuthProvider;
  mode: 'login' | 'link';
  /** devolve o usuário/email escolhido, ou null se cancelou */
  resolve: (account: string | null) => void;
}
let consentListener: ((r: MockConsentRequest | null) => void) | null = null;
export function onMockConsent(cb: (r: MockConsentRequest | null) => void) {
  consentListener = cb;
  return () => { if (consentListener === cb) consentListener = null; };
}
function askProvider(provider: OAuthProvider, mode: 'login' | 'link'): Promise<string | null> {
  return new Promise((res) => {
    if (!consentListener) { res(null); return; }
    consentListener({ provider, mode, resolve: (acc) => { consentListener?.(null); res(acc?.trim() || null); } });
  });
}

export class MockAuthService implements AuthService {
  readonly kind = 'mock' as const;
  private subs = new Set<(s: AuthSnapshot) => void>();
  private recovery = false;

  private load(): MockDb {
    try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as MockDb; } catch { /* storage indisponível */ }
    return { accounts: [], session: null };
  }
  private store(db: MockDb) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignora */ }
    this.emit();
  }
  private emit() { const s = this.snapshot(); this.subs.forEach((cb) => cb(s)); }

  private toUser(a: MockAccount): AuthUser {
    const methods: LinkedMethod[] = [];
    if (a.email && a.password) methods.push({ method: 'email', label: a.email });
    for (const p of ['google', 'twitch', 'kick'] as OAuthProvider[]) if (a.links[p]) methods.push({ method: p, label: a.links[p]! });
    return { id: a.id, displayName: a.nickname, email: a.email, methods };
  }

  async init() { return {}; }
  snapshot(): AuthSnapshot {
    const db = this.load();
    const a = db.accounts.find((x) => x.id === db.session);
    return { user: a ? this.toUser(a) : null, recovery: this.recovery };
  }
  subscribe(cb: (s: AuthSnapshot) => void) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }

  async signUp(email: string, password: string, nickname: string): Promise<AuthResult> {
    await wait();
    email = email.trim().toLowerCase();
    if (!validEmail(email)) return { ok: false, error: 'Email inválido.' };
    if (password.length < PASSWORD_MIN) return { ok: false, error: `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.` };
    const db = this.load();
    if (db.accounts.some((a) => a.email === email)) return { ok: false, error: 'Já existe uma conta com esse email.' };
    const a: MockAccount = { id: newId(), email, password, nickname: nickname.trim() || email.split('@')[0], links: {} };
    db.accounts.push(a); db.session = a.id; this.store(db);
    return { ok: true };
  }

  async signIn(email: string, password: string): Promise<AuthResult> {
    await wait();
    const db = this.load();
    const a = db.accounts.find((x) => x.email === email.trim().toLowerCase() && x.password === password);
    if (!a) return { ok: false, error: 'Email ou senha incorretos.' };
    db.session = a.id; this.store(db);
    return { ok: true };
  }

  async signInWith(p: OAuthProvider): Promise<AuthResult> {
    const acc = await askProvider(p, 'login');
    if (!acc) return { ok: false, error: `Login com ${NAME[p]} cancelado.` };
    await wait(300);
    const db = this.load();
    let a = db.accounts.find((x) => x.links[p] === acc);
    if (!a) {
      // primeira vez com essa conta da plataforma: cria a conta do jogo
      const email = p === 'google' ? acc.toLowerCase() : null;
      a = { id: newId(), email, password: null, nickname: (email ? email.split('@')[0] : acc).slice(0, 16), links: { [p]: acc } };
      db.accounts.push(a);
    }
    db.session = a.id; this.store(db);
    return { ok: true };
  }

  async resetPassword(email: string): Promise<AuthResult> {
    await wait();
    if (!validEmail(email)) return { ok: false, error: 'Email inválido.' };
    return { ok: true, info: 'Modo de teste: nenhum email é enviado. Com o Supabase ligado, chega um link para criar a senha nova.' };
  }

  async updatePassword(password: string): Promise<AuthResult> {
    if (password.length < PASSWORD_MIN) return { ok: false, error: `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.` };
    const db = this.load();
    const a = db.accounts.find((x) => x.id === db.session);
    if (!a) return { ok: false, error: 'Entre na conta primeiro.' };
    a.password = password; this.recovery = false; this.store(db);
    return { ok: true, info: 'Senha atualizada.' };
  }

  async link(p: OAuthProvider): Promise<AuthResult> {
    if (!this.snapshot().user) return { ok: false, error: 'Entre na conta primeiro.' };
    if (this.snapshot().user!.methods.some((m) => m.method === p)) return { ok: false, error: `Sua conta já tem ${NAME[p]} vinculada.` };
    const acc = await askProvider(p, 'link');
    if (!acc) return { ok: false, error: `Vínculo com ${NAME[p]} cancelado.` };
    await wait(300);
    const db = this.load();
    const me = db.accounts.find((x) => x.id === db.session);
    if (!me) return { ok: false, error: 'Entre na conta primeiro.' };
    const other = db.accounts.find((x) => x.id !== me.id && x.links[p] === acc);
    if (other) return { ok: false, error: `Essa conta da ${NAME[p]} já está vinculada a outra conta do jogo.` };
    me.links[p] = acc; this.store(db);
    return { ok: true, info: `${NAME[p]} vinculada!` };
  }

  async unlink(p: OAuthProvider): Promise<AuthResult> {
    await wait();
    const db = this.load();
    const me = db.accounts.find((x) => x.id === db.session);
    if (!me || !me.links[p]) return { ok: false, error: `${NAME[p]} não está vinculada.` };
    const u = this.toUser(me);
    if (u.methods.length <= 1) return { ok: false, error: 'Essa é sua única forma de entrar. Vincule outra antes de remover.' };
    delete me.links[p]; this.store(db);
    return { ok: true, info: `${NAME[p]} desvinculada.` };
  }

  async signOut() {
    const db = this.load();
    db.session = null; this.recovery = false; this.store(db);
  }

  // progresso "na conta": outra chave do localStorage, separada por conta
  private saves(): Record<string, CloudSave> {
    try { return JSON.parse(localStorage.getItem(SAVES_KEY) ?? '{}') as Record<string, CloudSave>; } catch { return {}; }
  }
  async loadProgress(): Promise<CloudSave | null> {
    await wait(150);
    const id = this.load().session;
    if (!id) throw new Error('sem conta');
    return this.saves()[id] ?? null;
  }
  async saveProgress(save: CloudSave): Promise<void> {
    const id = this.load().session;
    if (!id) throw new Error('sem conta');
    const all = this.saves();
    all[id] = save;
    localStorage.setItem(SAVES_KEY, JSON.stringify(all));
  }
  async deleteProgress(): Promise<void> {
    const id = this.load().session;
    if (!id) throw new Error('sem conta');
    const all = this.saves();
    delete all[id];
    localStorage.setItem(SAVES_KEY, JSON.stringify(all));
  }
}
