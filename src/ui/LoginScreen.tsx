// Tela de entrada: Google, Twitch, Kick, email + senha (entrar/criar conta),
// "esqueci a senha", senha nova (volta do link de recuperação) e jogar sem conta.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { auth, METHOD_INFO, PASSWORD_MIN, PROVIDERS, validEmail } from '../services/authService';
import type { AuthResult, LoginMethod, OAuthProvider } from '../services/authService';
import { useAuth } from '../state/authStore';
import { BrandIcon } from './brandIcons';

/** Logo da plataforma num quadradinho claro (legível em qualquer fundo). */
export function MethodBadge({ m, size = 22 }: { m: LoginMethod; size?: number }) {
  if (m === 'kick' || m === 'email') return <BrandIcon m={m} size={size} />;
  return (
    <span aria-hidden className="inline-flex items-center justify-center rounded-md shrink-0"
      style={{ width: size, height: size, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,.25)' }}>
      <BrandIcon m={m} size={Math.round(size * 0.72)} />
    </span>
  );
}

export function ProviderButton({ p, label, onClick, disabled }: { p: OAuthProvider; label: ReactNode; onClick: () => void; disabled?: boolean }) {
  const info = METHOD_INFO[p];
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className="ui-btn ui-btn-lg w-full justify-center gap-2.5"
      style={{ ['--b' as string]: info.color, ['--bh' as string]: info.color, ['--fg' as string]: info.fg, ['--bd' as string]: 'rgba(0,0,0,.3)', filter: disabled ? 'grayscale(.4)' : undefined }}>
      <BrandIcon m={p} size={22} onBrand /> {label}
    </button>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="ui-label">{label}</span>
      <input {...props} className="ui-chip px-3 py-2 text-[16px] bg-[var(--ui-raise)] rounded-md w-full" />
    </label>
  );
}

function Msg({ r }: { r: AuthResult | null }) {
  if (!r) return null;
  if (!r.ok) return <div role="alert" className="ui-card px-3 py-2 text-[13px] text-red-200 border-red-400/40">{r.error}</div>;
  if (r.info) return <div role="status" className="ui-card px-3 py-2 text-[13px] text-emerald-200">{r.info}</div>;
  return null;
}

type Mode = 'signin' | 'signup' | 'forgot';

export function LoginScreen() {
  const recovery = useAuth((s) => s.recovery);
  const notice = useAuth((s) => s.notice);
  const clearNotice = useAuth((s) => s.clearNotice);
  const playAsGuest = useAuth((s) => s.playAsGuest);

  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuthResult | null>(null);

  const run = async (fn: () => Promise<AuthResult>) => {
    setBusy(true); setResult(null); clearNotice();
    try { setResult(await fn()); } catch { setResult({ ok: false, error: 'Não deu para conectar. Tente de novo.' }); }
    setBusy(false);
  };
  const go = (m: Mode) => { setMode(m); setResult(null); };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (mode === 'signin') void run(() => auth.signIn(email, password));
    else if (mode === 'signup') void run(() => auth.signUp(email, password, nickname));
    else void run(() => auth.resetPassword(email));
  };

  const emailOk = validEmail(email);
  const canSubmit = !busy && emailOk && (mode === 'forgot' || password.length >= (mode === 'signup' ? PASSWORD_MIN : 1));

  return (
    <div className="h-full overflow-y-auto flex flex-col items-center justify-center gap-5 p-6"
      style={{ background: 'linear-gradient(180deg, #24183f 0%, #6a4a8c 55%, #e48a72 85%, #ffd49a 100%)' }}>
      <h1 className="text-[52px] font-bold leading-none ui-shadow-text text-[var(--gold)] text-center" style={{ textShadow: '0 4px 0 #2a1606, 0 0 24px rgba(245,196,81,.5)' }}>
        IDLE ROGUELIKE
      </h1>

      <div className="ui-panel w-[400px] max-w-full p-5 flex flex-col gap-3 ui-anim-in">
        {recovery ? <NewPassword /> : (
          <>
            <div className="text-[20px] font-black text-amber-200">
              {mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Esqueci a senha'}
            </div>

            {notice && <div role="alert" className="ui-card px-3 py-2 text-[13px] text-amber-100">{notice}</div>}

            {mode !== 'forgot' && (
              <>
                <div className="flex flex-col gap-2">
                  {PROVIDERS.map((p) => (
                    <ProviderButton key={p} p={p} disabled={busy} label={`${mode === 'signup' ? 'Criar com' : 'Entrar com'} ${METHOD_INFO[p].name}`}
                      onClick={() => void run(() => auth.signInWith(p))} />
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[12px] text-[var(--ui-dim)]">
                  <span className="h-px flex-1 bg-[var(--ui-line)]" /> ou com email <span className="h-px flex-1 bg-[var(--ui-line)]" />
                </div>
              </>
            )}

            <form className="flex flex-col gap-2.5" onSubmit={submit} noValidate>
              {mode === 'signup' && (
                <Field label="Nickname (opcional)" value={nickname} maxLength={16} autoComplete="nickname"
                  onChange={(e) => setNickname(e.target.value.replace(/[^\p{L}\p{N}_ .-]/gu, ''))} />
              )}
              <Field label="Email" type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
              {mode !== 'forgot' && (
                <Field label={mode === 'signup' ? `Senha (mínimo ${PASSWORD_MIN})` : 'Senha'} type="password" value={password}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} onChange={(e) => setPassword(e.target.value)} />
              )}
              <Msg r={result} />
              <button type="submit" className="ui-btn ui-btn-gold ui-btn-lg" disabled={!canSubmit}>
                {busy ? 'Aguarde…' : mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
              </button>
            </form>

            <div className="flex flex-wrap justify-between gap-2 text-[13px]">
              {mode === 'signin' ? (
                <>
                  <button className="text-sky-300 hover:underline" onClick={() => go('signup')}>Criar conta com email</button>
                  <button className="text-[var(--ui-dim)] hover:underline" onClick={() => go('forgot')}>Esqueci a senha</button>
                </>
              ) : (
                <button className="text-sky-300 hover:underline" onClick={() => go('signin')}>← Já tenho conta</button>
              )}
            </div>
            {mode === 'signup' && (
              <p className="text-[12px] text-[var(--ui-dim)]">Depois de criar, dá para vincular Google, Twitch e Kick em Configurações › Conta.</p>
            )}
          </>
        )}
      </div>

      {!recovery && (
        <button className="ui-btn ui-btn-ghost" onClick={playAsGuest}>Jogar sem conta</button>
      )}
      {auth.kind === 'mock' && (
        <div className="ui-card px-3 py-1.5 text-[12px] text-sky-200 max-w-[400px] text-center">
          Modo de teste: login simulado neste navegador (Supabase ainda não configurado).
        </div>
      )}
    </div>
  );
}

/** Senha nova, depois do link de "esqueci a senha". */
export function NewPassword() {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuthResult | null>(null);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true); setResult(await auth.updatePassword(password)); setBusy(false);
  };
  return (
    <form className="flex flex-col gap-2.5" onSubmit={(e) => void submit(e)} noValidate>
      <div className="text-[20px] font-black text-amber-200">Criar senha nova</div>
      <Field label={`Senha nova (mínimo ${PASSWORD_MIN})`} type="password" value={password} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
      <Msg r={result} />
      <button type="submit" className="ui-btn ui-btn-gold ui-btn-lg" disabled={busy || password.length < PASSWORD_MIN}>{busy ? 'Aguarde…' : 'Salvar senha'}</button>
    </form>
  );
}
