// Tela de boas-vindas: o que rendeu enquanto a aba do jogo estava FECHADA (ouro + XP a 50%, VIP 75%, até 12 h).
// Aba aberta em segundo plano não conta como offline: o jogo continua rodando de verdade.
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
      <div className="ui-panel p-5 w-[440px] max-w-[94vw] flex flex-col gap-3 ui-anim-in">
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
            <div><span className="ui-label block">Ouro</span><span className="text-[var(--ui-gold)] text-[18px] tabular-nums" title={fmtExact(rep.gold)}>+{fmtNum(rep.gold)}</span></div>
            <div><span className="ui-label block">Experiência</span><span className="text-violet-300 text-[18px] tabular-nums" title={fmtExact(rep.xp)}>+{fmtNum(rep.xp)}</span>{rep.levels > 0 && <span className="text-[12px] text-amber-300"> (+{rep.levels} nível{rep.levels > 1 ? 'is' : ''})</span>}</div>
          </div>
        )}
        <p className="text-[11.5px] text-[var(--ui-dim)] leading-snug">
          Fora do jogo você rende <b className="text-white">{Math.round(offlineRate(vip) * 100)}% do ouro e da XP</b> do seu ritmo da última hora{vip ? ' (VIP)' : ` (VIP: ${Math.round(OFFLINE_RATE_VIP * 100)}%)`}, por até <b className="text-white">{OFFLINE_CAP_SECS / 3600} h</b>.
          Itens, pets, novas fases e chefes só acontecem com o jogo aberto.
          {capped && <span className="text-rose-300"> {fmtDur(rep.away - OFFLINE_CAP_SECS)} passaram do limite e não renderam.</span>}
        </p>
        <button className="ui-btn ui-btn-gold ui-btn-lg" onClick={close}>Continuar</button>
      </div>
    </div>
  );
}
