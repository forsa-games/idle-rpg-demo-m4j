// Primeira vez no modo Rápido: escolher o nickname (aparece nos Rankings e na Guilda).
// A primeira escolha é grátis; depois o nome fica travado (a troca é vendida na Loja).
import { useState } from 'react';
import { useGame } from '../state/gameStore';
import { useMenu } from './SidePanel';
import { useShopView } from './ShopTab';
import { useAuth } from '../state/authStore';

export function NicknameField({ onSaved, autoFocus }: { onSaved?: () => void; autoFocus?: boolean }) {
  const cur = useGame((s) => s.snap?.save.profile.nickname ?? '');
  const dispatch = useGame((s) => s.dispatch);
  // sem nickname ainda: sugere o nome da conta (login)
  const accountName = useAuth((s) => s.user?.displayName ?? '');
  const [name, setName] = useState(cur || accountName.replace(/[^\p{L}\p{N}_ .-]/gu, '').slice(0, 16));
  const ok = name.trim().length >= 3 && name.trim().length <= 16;
  if (cur) {
    return (
      <div className="flex gap-1.5 items-center">
        <span className="ui-chip flex-1 px-3 py-2 text-[15px] font-bold rounded-md truncate">{cur}</span>
        <button className="ui-btn ui-btn-ghost" onClick={() => { useShopView.getState().set('extras', 'rename'); useMenu.getState().open('shop'); }}>Trocar</button>
      </div>
    );
  }
  const saveIt = () => { if (!ok) return; dispatch((e) => e.setNickname(name)); onSaved?.(); };
  return (
    <div className="flex gap-1.5">
      <input autoFocus={autoFocus} className="ui-chip flex-1 px-3 py-2 text-[15px] bg-[var(--ui-raise)] rounded-md" placeholder="Seu nickname (3–16)" maxLength={16}
        value={name} onChange={(e) => setName(e.target.value.replace(/[^\p{L}\p{N}_ .-]/gu, ''))} onKeyDown={(e) => e.key === 'Enter' && saveIt()} />
      <button className={`ui-btn ${ok ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!ok} onClick={saveIt}>Salvar</button>
    </div>
  );
}

export function NicknameModal() {
  const need = useGame((s) => !!s.snap && s.snap.save.mode === 'fast' && !s.snap.save.profile?.nickname);
  if (!need) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60">
      <div role="dialog" aria-modal="true" aria-label="Escolher nickname" className="ui-panel p-5 w-[420px] flex flex-col gap-3 ui-anim-in">
        <div className="text-[22px] font-black text-amber-200">Como quer ser chamado?</div>
        <div className="text-[13px] text-[var(--ui-dim)]">Aparece nos Rankings, no World Boss e na Guilda. Escolha bem: trocar depois só pela Loja.</div>
        <NicknameField autoFocus />
      </div>
    </div>
  );
}
