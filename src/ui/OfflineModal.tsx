// Progresso offline: ouro + XP a 50% (VIP 75%), até 12 h. Vale com o jogo fechado ou com o botão "Ficar offline".
//  - OfflineScreen: tela enquanto está offline pelo botão; OfflineModal: o que rendeu, ao voltar.
// Aba aberta em segundo plano não conta como offline: o jogo continua rodando de verdade.
import { useEffect, useState } from 'react';
import { infoTip } from './Tooltip';
import { OFFLINE_CAP_SECS, OFFLINE_RATE_VIP, offlineRate } from '../data/constants';
import { useGame } from '../state/gameStore';
import { comeBack } from '../state/cloudSync';
import { fmtExact, fmtNum } from './format';

export const fmtDur = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`;
};

const fmtTimer = (sec: number) => {
  const t = Math.max(0, Math.floor(sec)), p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`;
};

function Gains({ gold, xp, levels = 0 }: { gold: number; xp: number; levels?: number }) {
  return (
    <div className="ui-card p-3 grid grid-cols-2 gap-2 font-bold">
      <div><span className="ui-label block">Ouro</span><span className="text-[var(--ui-gold)] text-[18px] tabular-nums" {...infoTip('Ouro', [fmtExact(gold)], '#facc15')}>+{fmtNum(gold)}</span></div>
      <div><span className="ui-label block">Experiência</span><span className="text-violet-300 text-[18px] tabular-nums" {...infoTip('Experiência', [fmtExact(xp)], '#a78bfa')}>+{fmtNum(xp)}</span>{levels > 0 && <span className="text-[12px] text-amber-300"> (+{levels} {levels > 1 ? 'níveis' : 'nível'})</span>}</div>
    </div>
  );
}

/** Modo offline ligado pelo botão: o jogo fica parado e os ganhos correm no relógio. */
export function OfflineScreen() {
  const since = useGame((s) => s.resting)!;
  const engine = useGame((s) => s.engine)!;
  const [now, setNow] = useState(() => Date.now());
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const secs = Math.max(0, (now - since) / 1000);
  const gain = engine.offlineGain(secs);
  const vip = !!engine.save.settings.vip;
  const full = secs >= OFFLINE_CAP_SECS;
  return (
    <div className="h-full flex items-center justify-center p-4">
      <div className="ui-panel p-6 w-[440px] max-w-[94vw] flex flex-col gap-4 text-center ui-anim-in">
        <div className="text-[44px] leading-none ui-float">🌙</div>
        <div>
          <h1 className="text-[22px] font-black text-sky-200 leading-tight">Você está offline</h1>
          <div className="text-[34px] font-black tabular-nums" role="timer">{fmtTimer(secs)}</div>
        </div>
        <div className="text-left"><Gains gold={gain.gold} xp={gain.xp} /></div>
        <p className="text-[13px] text-[var(--ui-dim)]">
          {full
            ? `O limite de ${OFFLINE_CAP_SECS / 3600} h foi atingido. Volte para receber e começar de novo.`
            : `Pode fechar o jogo: continua rendendo ${Math.round(offlineRate(vip) * 100)}% do seu ritmo por até ${OFFLINE_CAP_SECS / 3600} h.`}
        </p>
        <button className="ui-btn ui-btn-gold ui-btn-lg" disabled={leaving} onClick={() => { setLeaving(true); void comeBack(); }}>{leaving ? 'Voltando…' : 'Voltar a jogar'}</button>
      </div>
    </div>
  );
}

export function OfflineModal() {
  const rep = useGame((s) => s.offline);
  const close = useGame((s) => s.closeOffline);
  const vip = useGame((s) => !!s.snap?.save.settings.vip);
  if (!rep) return null;
  const capped = rep.away > OFFLINE_CAP_SECS + 60;
  return (
    <div className="absolute inset-0 z-[46] flex items-center justify-center bg-black/60">
      <div role="dialog" aria-modal="true" aria-label="Progresso offline" className="ui-panel p-5 w-[440px] max-w-[94vw] flex flex-col gap-3 ui-anim-in">
        <div className="flex items-center gap-3">
          <div className="text-[36px] leading-none ui-float">🌙</div>
          <div>
            <h2 className="text-[22px] font-black text-sky-200 leading-tight">Bem-vindo de volta!</h2>
            <div className="text-[13px] text-[var(--ui-dim)]">Você ficou <b className="text-white">{fmtDur(rep.away)}</b> fora.</div>
          </div>
        </div>
        <Gains gold={rep.gold} xp={rep.xp} levels={rep.levels} />
        <div className="flex flex-wrap gap-1.5 text-[12px]">
          <span className="ui-chip font-bold">{Math.round(offlineRate(vip) * 100)}% do ritmo{vip ? ' · VIP' : ''}</span>
          <span className="ui-chip font-bold">até {OFFLINE_CAP_SECS / 3600} h</span>
          <span className="ui-chip cursor-help" {...infoTip('Progresso offline', [`Rende ${Math.round(offlineRate(vip) * 100)}% do ouro e da XP do seu ritmo da última hora (VIP: ${Math.round(OFFLINE_RATE_VIP * 100)}%).`, 'Itens, pets, fases e chefes só com o jogo aberto.'])}>ⓘ</span>
          {capped && <span className="ui-chip text-rose-300 font-bold">{fmtDur(rep.away - OFFLINE_CAP_SECS)} além do limite</span>}
        </div>
        <button className="ui-btn ui-btn-gold ui-btn-lg" onClick={close}>Continuar</button>
      </div>
    </div>
  );
}
