// Configurações › Perfil › Backups: lista as cópias guardadas na conta e restaura uma delas.
import { useState } from 'react';
import { CLASSES } from '../data/classes';
import { stageCompact } from '../data/stages';
import { backups } from '../services/backupService';
import type { SaveBackup } from '../services/backupService';
import { restoreBackup } from '../state/cloudSync';
import type { ClassId } from '../types';
import { fmtNum } from './format';
import { tipIf } from './Tooltip';

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function BackupSection() {
  const [list, setList] = useState<SaveBackup[] | null>(null);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!backups) return null;

  const load = async () => {
    setBusy(true);
    try { setList(await backups!.list()); } catch { setMsg({ ok: false, text: 'Não deu para carregar os backups. Tente de novo.' }); }
    setBusy(false);
  };
  const toggle = () => { setMsg(null); setPick(null); setOpen(!open); if (!open) void load(); };
  const restore = async (id: number) => {
    setBusy(true); setMsg(null);
    const err = await restoreBackup(id);
    setPick(null);
    setMsg(err ? { ok: false, text: err } : { ok: true, text: 'Progresso restaurado. O anterior também virou um backup.' });
    await load();
  };

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <button className="ui-btn ui-btn-ghost w-full" aria-expanded={open} onClick={toggle}>🛟 Backups do progresso {open ? '▴' : '▾'}</button>
      {open && (
        <>
          <p className="text-[11px] text-[var(--ui-dim)]">Feitos sozinhos na sua conta: de hora em hora enquanto você joga e sempre que o progresso é apagado ou trocado. Ficam até 30 dias.</p>
          {msg && <p role="alert" className={`text-[12px] ${msg.ok ? 'text-emerald-300' : 'text-red-200'}`}>{msg.text}</p>}
          {!list && busy && <p className="text-[12px] text-[var(--ui-dim)]">Carregando…</p>}
          {list?.length === 0 && <p className="text-[12px] text-[var(--ui-dim)]">Nenhum backup ainda. O primeiro aparece depois de jogar um pouco.</p>}
          {list?.map((b) => (
            <div key={b.id} className="ui-card px-2.5 py-1.5 flex flex-col gap-1.5" style={{ opacity: b.blocked ? 0.6 : 1 }}>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0 leading-tight">
                  <div className="text-[13px] font-bold truncate">{b.nickname || 'Sem nome'} · Nv {b.level}</div>
                  <div className="text-[11px] text-[var(--ui-dim)]">{when(b.saved_at)} · {CLASSES[b.class_id as ClassId]?.name ?? '—'} · {b.stage > 0 ? stageCompact(b.stage) : '—'} · {fmtNum(b.gold)} de ouro</div>
                </div>
                {pick !== b.id && (
                  <button className="ui-btn ui-btn-sm ui-btn-ghost shrink-0" disabled={busy || b.blocked} onClick={() => setPick(b.id)}
                    {...tipIf(b.blocked ? 'Você usou o mercado depois deste backup, então não dá para voltar a ele' : 'Voltar para este progresso')}>{b.blocked ? '🔒' : 'Restaurar'}</button>
                )}
              </div>
              {pick === b.id && (
                <div className="flex flex-col gap-1.5">
                  <p className="text-[11px] text-amber-200">Seu progresso atual vira um backup e o jogo volta para este. O que você ganhou depois dele fica só no backup.</p>
                  <div className="flex gap-2">
                    <button className="ui-btn ui-btn-sm ui-btn-gold flex-1" disabled={busy} onClick={() => void restore(b.id)}>{busy ? 'Restaurando…' : 'Sim, restaurar'}</button>
                    <button className="ui-btn ui-btn-sm ui-btn-ghost flex-1" disabled={busy} onClick={() => setPick(null)}>Cancelar</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
