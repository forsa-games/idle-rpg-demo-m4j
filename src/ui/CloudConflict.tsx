// Entrou numa conta que já tem progresso, mas este navegador tem outro (jogado sem conta):
// o jogador escolhe qual manter. O outro é descartado.
import { useState } from 'react';
import { useCloud } from '../state/cloudSync';
import type { SaveSummary } from '../state/cloudSync';

const fmt = (ms: number) => (ms ? new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

function Option({ title, s, onPick, picked }: { title: string; s: SaveSummary; onPick: () => void; picked: boolean }) {
  return (
    <button className={`ui-card flex-1 flex flex-col items-start gap-1 px-3 py-2.5 text-left ${picked ? 'ring-2 ring-amber-300' : ''}`} onClick={onPick}>
      <div className="ui-label">{title}</div>
      <div className="text-[15px] font-bold text-amber-100">{s.className} · Nv {s.level}</div>
      <div className="text-[11px] text-[var(--ui-dim)]">Salvo em {fmt(s.updatedAt)}</div>
    </button>
  );
}

export function CloudConflict() {
  const conflict = useCloud((s) => s.conflict);
  const resolve = useCloud((s) => s.resolve);
  const [pick, setPick] = useState<'local' | 'cloud' | null>(null);
  if (!conflict) return null;
  return (
    <div className="h-full flex items-center justify-center p-4">
      <div className="ui-panel w-full max-w-[460px] flex flex-col gap-3 p-4">
        <div className="text-[17px] font-bold text-amber-100">Qual progresso manter?</div>
        <div className="text-[13px] text-[var(--ui-dim)]">
          Sua conta já tem um progresso salvo, e este navegador tem outro, jogado sem conta. Escolha qual fica na conta.
        </div>
        <div className="flex gap-2">
          <Option title="Da conta" s={conflict.cloud} picked={pick === 'cloud'} onPick={() => setPick('cloud')} />
          <Option title="Deste navegador" s={conflict.local} picked={pick === 'local'} onPick={() => setPick('local')} />
        </div>
        {pick && (
          <div className="text-[12px] text-red-200">
            O progresso {pick === 'cloud' ? 'deste navegador' : 'que estava na conta'} será apagado.
          </div>
        )}
        <button className="ui-btn ui-btn-gold" disabled={!pick} onClick={() => pick && resolve(pick)}>Confirmar</button>
      </div>
    </div>
  );
}
