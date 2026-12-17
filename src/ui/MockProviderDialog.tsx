// Só no login simulado: imita a página do Google/Twitch/Kick que abriria no login real
// e pergunta com qual conta da plataforma entrar.
import { useEffect, useState } from 'react';
import { onMockConsent } from '../services/mockAuthService';
import type { MockConsentRequest } from '../services/mockAuthService';
import { METHOD_INFO } from '../services/authShared';
import { BrandIcon } from './brandIcons';

const FIELD: Record<MockConsentRequest['provider'], { label: string; placeholder: string; type: string }> = {
  google: { label: 'Email da conta Google', placeholder: 'voce@gmail.com', type: 'email' },
  twitch: { label: 'Usuário da Twitch', placeholder: 'seu_usuario', type: 'text' },
  kick: { label: 'Usuário da Kick', placeholder: 'seu_usuario', type: 'text' },
};

export function MockProviderDialog() {
  const [req, setReq] = useState<MockConsentRequest | null>(null);
  const [acc, setAcc] = useState('');
  useEffect(() => onMockConsent((r) => { setReq(r); setAcc(''); }), []);
  if (!req) return null;

  const info = METHOD_INFO[req.provider];
  const f = FIELD[req.provider];
  const ok = req.provider === 'google' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(acc.trim()) : acc.trim().length >= 3;
  const cancel = () => req.resolve(null);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70" onKeyDown={(e) => e.key === 'Escape' && cancel()}>
      <form role="dialog" aria-modal="true" aria-label={`Entrar com ${info.name} (simulado)`}
        className="w-[380px] max-w-[92vw] rounded-xl overflow-hidden shadow-2xl bg-white text-[#1f1f1f]"
        onSubmit={(e) => { e.preventDefault(); if (ok) req.resolve(acc); }}>
        <div className="flex items-center gap-2.5 px-4 py-3" style={{ background: req.provider === 'google' ? '#f1f3f4' : info.color, color: req.provider === 'google' ? '#1f1f1f' : info.fg }}>
          <BrandIcon m={req.provider} size={26} onBrand={req.provider !== 'google'} />
          <div className="font-bold text-[16px]">{req.mode === 'link' ? `Vincular ${info.name}` : `Entrar com ${info.name}`}</div>
        </div>
        <div className="p-4 flex flex-col gap-3">
          <div className="rounded-md bg-sky-50 border border-sky-200 px-3 py-2 text-[12px] text-sky-900">
            <b>Simulação.</b> Com o Supabase configurado (no PC ou publicado), aqui abre a página oficial da {info.name}. Digite qualquer conta para testar.
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[13px] font-semibold">{f.label}</span>
            <input autoFocus type={f.type} placeholder={f.placeholder} value={acc} onChange={(e) => setAcc(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-[16px] outline-none focus:border-gray-600" />
          </label>
          <div className="text-[12px] text-gray-600">O Idle Roguelike vai receber seu nome de usuário{req.provider === 'google' ? ' e email' : ''}.</div>
          <div className="flex justify-end gap-2">
            <button type="button" className="px-4 py-2 rounded-md text-[14px] font-semibold hover:bg-gray-100" onClick={cancel}>Cancelar</button>
            <button type="submit" disabled={!ok} className="px-4 py-2 rounded-md text-[14px] font-semibold disabled:opacity-40"
              style={{ background: req.provider === 'google' ? '#1a73e8' : info.color, color: req.provider === 'google' ? '#fff' : info.fg }}>
              Autorizar
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
