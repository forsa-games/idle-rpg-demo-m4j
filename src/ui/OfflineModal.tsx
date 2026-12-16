// Tela de boas-vindas: o que rendeu enquanto a aba do jogo estava FECHADA (ouro + XP a 50%, VIP 75%, até 12 h).
// Aba aberta em segundo plano não conta como offline: o jogo continua rodando de verdade.
import { infoTip } from './Tooltip';
import { OFFLINE_CAP_SECS, OFFLINE_RATE_VIP, offlineRate } from '../data/constants';
import { useGame } from '../state/gameStore';
import { fmtExact, fmtNum } from './format';

export const fmtDur = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`;
};

export function OfflineModal() {
  const rep = useGame((s) => s.offline);
  const close = useGame((s) => s.closeOffline);
  const vip = useGame((s) => !!s.snap?.save.settings.vip);
  if (!rep) return null;
  const capped = rep.away > OFFLINE_CAP_SECS + 60;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60">
      <div role="dialog" aria-modal="true" aria-label="Progresso offline" className="ui-panel p-5 w-[440px] max-w-[94vw] flex flex-col gap-3 ui-anim-in">
        <div className="flex items-center gap-3">
          <div className="text-[36px] leading-none ui-float">🌙</div>
          <div>
            <h2 className="text-[22px] font-black text-sky-200 leading-tight">Bem-vindo de volta!</h2>
            <div className="text-[13px] text-[var(--ui-dim)]">Você ficou <b className="text-white">{fmtDur(rep.away)}</b> fora.</div>
          </div>
        </div>
        {rep.noRate ? (
          <div className="ui-card p-3 text-[13px]">Ainda não deu para medir seu ritmo — jogue alguns minutos com o jogo aberto para o progresso offline começar a render.</div>
        ) : (
          <div className="ui-card p-3 grid grid-cols-2 gap-2 font-bold">
            <div><span className="ui-label block">Ouro</span><span className="text-[var(--ui-gold)] text-[18px] tabular-nums" {...infoTip('Ouro', [fmtExact(rep.gold)], '#facc15')}>+{fmtNum(rep.gold)}</span></div>
            <div><span className="ui-label block">Experiência</span><span className="text-violet-300 text-[18px] tabular-nums" {...infoTip('Experiência', [fmtExact(rep.xp)], '#a78bfa')}>+{fmtNum(rep.xp)}</span>{rep.levels > 0 && <span className="text-[12px] text-amber-300"> (+{rep.levels} nível{rep.levels > 1 ? 'is' : ''})</span>}</div>
          </div>
        )}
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
