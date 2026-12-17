// Configurações › Conta: quem está logado, formas de entrar ligadas,
// vincular/desvincular Google, Twitch e Kick, e sair.
import { useState } from 'react';
import { auth, canUnlink, METHOD_INFO, PROVIDERS } from '../services/authService';
import type { AuthResult, OAuthProvider } from '../services/authService';
import { useAuth } from '../state/authStore';
import { MethodBadge } from './LoginScreen';
import { signOutAndClear, useCloud } from '../state/cloudSync';

/** Linha de status do progresso salvo na conta. */
function CloudStatusLine() {
  const status = useCloud((s) => s.status);
  const lastSaved = useCloud((s) => s.lastSaved);
  const error = useCloud((s) => s.error);
  const retry = useCloud((s) => s.retry);
  const when = lastSaved ? new Date(lastSaved).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null;
  const text = status === 'loading' ? 'Carregando o progresso da conta…'
    : status === 'saving' ? 'Salvando na conta…'
    : status === 'error' ? error ?? 'Erro ao salvar na conta.'
    : when ? `Progresso salvo na conta (último envio às ${when}).` : 'Progresso salvo na conta.';
  return (
    <div className={`ui-card flex items-center gap-2 px-2.5 py-1.5 text-[12px] ${status === 'error' ? 'text-red-200' : 'text-emerald-200'}`}>
      <span className="flex-1">☁ {text}</span>
      {(status === 'synced' || status === 'error') && <button className="ui-btn ui-btn-sm ui-btn-ghost" onClick={retry}>{status === 'error' ? 'Tentar de novo' : 'Salvar agora'}</button>}
    </div>
  );
}

export function AccountSection() {
  const user = useAuth((s) => s.user);
  const notice = useAuth((s) => s.notice);
  const clearNotice = useAuth((s) => s.clearNotice);
  const openLogin = useAuth((s) => s.openLogin);
  const [busy, setBusy] = useState<OAuthProvider | 'out' | null>(null);
  const [result, setResult] = useState<AuthResult | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState<OAuthProvider | null>(null);

  if (!user) {
    return (
      <div className="flex flex-col gap-2">
        <div className="ui-label">Conta</div>
        <div className="ui-card px-2.5 py-2 text-[13px] text-[var(--ui-dim)]">Jogando sem conta. O progresso fica só neste navegador.</div>
        <button className="ui-btn ui-btn-gold" onClick={openLogin}>Entrar ou criar conta</button>
      </div>
    );
  }

  const act = async (p: OAuthProvider | 'out', fn: () => Promise<AuthResult | void>) => {
    setBusy(p); setResult(null); clearNotice();
    const r = await fn();
    if (r) setResult(r);
    setBusy(null); setConfirmUnlink(null);
  };

  const has = (p: OAuthProvider) => user.methods.find((m) => m.method === p);
  const emailMethod = user.methods.find((m) => m.method === 'email');

  return (
    <div className="flex flex-col gap-2">
      <div className="ui-label">Conta</div>
      <div className="ui-card px-2.5 py-2 text-[13px]">
        <div className="font-bold text-amber-100">{user.displayName}</div>
        {user.email && <div className="text-[var(--ui-dim)] break-all">{user.email}</div>}
      </div>
      <CloudStatusLine />

      {notice && <div role="status" className="ui-card px-2.5 py-1.5 text-[12px] text-amber-100">{notice}</div>}

      <div className="ui-label mt-1">Formas de entrar</div>
      <div className="flex flex-col gap-1.5">
        {emailMethod && (
          <div className="ui-card flex items-center gap-2 px-2.5 py-1.5 text-[13px]">
            <MethodBadge m="email" />
            <div className="flex-1 min-w-0"><div className="font-bold">{METHOD_INFO.email.name}</div><div className="text-[11px] text-[var(--ui-dim)] truncate">{emailMethod.label}</div></div>
          </div>
        )}
        {PROVIDERS.map((p) => {
          const linked = has(p);
          return (
            <div key={p} className="ui-card flex items-center gap-2 px-2.5 py-1.5 text-[13px]">
              <MethodBadge m={p} />
              <div className="flex-1 min-w-0">
                <div className="font-bold">{METHOD_INFO[p].name}</div>
                <div className="text-[11px] text-[var(--ui-dim)] truncate">{linked ? linked.label : 'Não vinculada'}</div>
              </div>
              {!linked ? (
                <button className="ui-btn ui-btn-sm ui-btn-primary" disabled={!!busy} onClick={() => void act(p, () => auth.link(p))}>
                  {busy === p ? '…' : 'Vincular'}
                </button>
              ) : confirmUnlink === p ? (
                <span className="flex gap-1">
                  <button className="ui-btn ui-btn-sm ui-btn-danger" disabled={!!busy} onClick={() => void act(p, () => auth.unlink(p))}>{busy === p ? '…' : 'Remover'}</button>
                  <button className="ui-btn ui-btn-sm ui-btn-ghost" onClick={() => setConfirmUnlink(null)}>Não</button>
                </span>
              ) : (
                <button className="ui-btn ui-btn-sm ui-btn-ghost" disabled={!!busy || !canUnlink(user, p)}
                  title={canUnlink(user, p) ? undefined : 'É sua única forma de entrar: vincule outra antes.'}
                  onClick={() => setConfirmUnlink(p)}>
                  Desvincular
                </button>
              )}
            </div>
          );
        })}
      </div>
      {result && (
        <div role={result.ok ? 'status' : 'alert'} className={`ui-card px-2.5 py-1.5 text-[12px] ${result.ok ? 'text-emerald-200' : 'text-red-200'}`}>
          {result.ok ? result.info ?? 'Pronto.' : result.error}
        </div>
      )}
      <button className="ui-btn ui-btn-ghost" disabled={!!busy} onClick={() => void act('out', signOutAndClear)}>Sair da conta</button>
      <div className="text-[11px] text-[var(--ui-dim)]">Ao sair, o progresso fica guardado na conta e some deste navegador.</div>
    </div>
  );
}
