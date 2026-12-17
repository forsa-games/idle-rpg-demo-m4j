// Tipos e utilitários de conta (sem implementação). A instância fica em authService.ts.

export type OAuthProvider = 'google' | 'twitch' | 'kick';
export type LoginMethod = 'email' | OAuthProvider;

export interface LinkedMethod {
  method: LoginMethod;
  /** o que mostrar: email, nome de usuário na plataforma… */
  label: string;
}

export interface AuthUser {
  id: string;
  displayName: string;
  /** email real da conta (null se só tem login social sem email) */
  email: string | null;
  /** formas de entrar ligadas a esta conta */
  methods: LinkedMethod[];
}

export interface AuthSnapshot {
  user: AuthUser | null;
  /** chegou pelo link de "esqueci a senha": precisa definir a senha nova */
  recovery: boolean;
}

export type AuthResult = { ok: true; info?: string } | { ok: false; error: string };

export interface AuthService {
  readonly kind: 'mock' | 'supabase';
  /** Carrega a sessão e trata a volta de um redirect (OAuth, Kick, confirmação de email). */
  init(): Promise<{ notice?: string }>;
  snapshot(): AuthSnapshot;
  subscribe(cb: (s: AuthSnapshot) => void): () => void;

  signUp(email: string, password: string, nickname: string): Promise<AuthResult>;
  signIn(email: string, password: string): Promise<AuthResult>;
  /** Sai da página e volta logado (ou com erro) */
  signInWith(provider: OAuthProvider): Promise<AuthResult>;
  resetPassword(email: string): Promise<AuthResult>;
  updatePassword(password: string): Promise<AuthResult>;

  /** Vincula outra forma de entrar à conta logada (sai da página e volta). */
  link(provider: OAuthProvider): Promise<AuthResult>;
  unlink(provider: OAuthProvider): Promise<AuthResult>;
  signOut(): Promise<void>;

  /** Progresso guardado na conta logada (null = conta ainda sem progresso). Lança erro se não der para ler. */
  loadProgress(): Promise<CloudSave | null>;
  /** Grava o progresso na conta logada. Lança erro se não der. */
  saveProgress(save: CloudSave): Promise<void>;
  /** Apaga o progresso da conta logada. Lança erro se não der. */
  deleteProgress(): Promise<void>;
}

/** Save do jogo guardado na conta. */
export interface CloudSave {
  /** o PlayerSaveState inteiro */
  data: unknown;
  /** quando foi salvo (ms) — usado para escolher o mais novo */
  updatedAt: number;
}

export const PROVIDERS: OAuthProvider[] = ['google', 'twitch', 'kick'];
export const METHOD_INFO: Record<LoginMethod, { name: string; color: string; fg: string }> = {
  email: { name: 'Email e senha', color: '#f2c35b', fg: '#2b1a03' },
  google: { name: 'Google', color: '#ffffff', fg: '#1f1f1f' },
  twitch: { name: 'Twitch', color: '#9146ff', fg: '#ffffff' },
  kick: { name: 'Kick', color: '#53fc18', fg: '#0b0b0b' },
};

/** Sempre precisa sobrar pelo menos uma forma de entrar. */
export const canUnlink = (u: AuthUser, p: OAuthProvider) => u.methods.length > 1 && u.methods.some((m) => m.method === p);

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
export const PASSWORD_MIN = 8;
