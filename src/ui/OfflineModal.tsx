// Tela de boas-vindas: o que rendeu enquanto a aba do jogo estava FECHADA (pago com stamina).
// Aba aberta em segundo plano não conta como offline: o jogo continua rodando de verdade.
import { OFFLINE_STAMINA_CAP, RARITY_INFO } from '../data/constants';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import { Gem } from './common';

export const fmtDur = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`;
};

export function OfflineModal() {
  const rep = useGame((s) => s.offline);
  const close = useGame((s) => s.closeOffline);
  if (!rep) return null;
  const short = rep.away - rep.used; // tempo fora que a stamina não cobriu
  const nItems = Object.values(rep.items).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center" style={{ background: 'radial-gradient(circle, rgba(10,5,15,.55), rgba(10,5,15,.9))' }}>
      <div className="g-panel g-panel-gold p-5 w-[460px] max-w-[94vw] flex flex-col gap-3 g-anim-in">
        <div className="flex items-center gap-3">
          <div className="text-[40px] leading-none g-float">🌙</div>
          <div>
            <h2 className="text-[24px] font-black g-shadow-text text-sky-200 leading-tight">Bem-vindo de volta!</h2>
            <div className="text-[13px] text-[#b9a6cc]">Você ficou <b className="text-white">{fmtDur(rep.away)}</b> fora.</div>
          </div>
        </div>

        {rep.noRate ? (
          <div className="g-inset p-3 text-[13px] text-[#d8c9e8]">Ainda não deu para medir seu ritmo — jogue alguns minutos com o jogo aberto para o progresso offline começar a render.</div>
        ) : rep.used < 1 ? (
          <div className="g-inset p-3 text-[13px] text-[#d8c9e8]">Sem stamina offline. Cada hora com o jogo aberto guarda 1 hora de progresso para quando você sair (máx. 12 h).</div>
        ) : (
          <>
            <div className="g-inset p-3 grid grid-cols-2 gap-2 text-[14px] font-bold">
              <div><span className="g-label block">Ouro</span><span className="text-amber-200 text-[18px]">🪙 +{rep.gold.toLocaleString('pt-BR')}</span></div>
              <div><span className="g-label block">Experiência</span><span className="text-emerald-300 text-[18px]">+{rep.xp.toLocaleString('pt-BR')}</span>{rep.levels > 0 && <span className="text-[12px] text-amber-300"> (+{rep.levels} nível{rep.levels > 1 ? 'is' : ''})</span>}</div>
              <div><span className="g-label block">Monstros</span>⚔️ {rep.kills.toLocaleString('pt-BR')}</div>
              <div><span className="g-label block">Itens</span>🎁 {nItems}{rep.salvaged > 0 && <span className="text-[11px] text-[#b9a6cc]"> ({rep.salvaged} viraram material)</span>}</div>
            </div>
            {nItems > 0 && (
              <div className="flex flex-wrap gap-1.5 -mt-1">
                {RARITIES.filter((r) => rep.items[r]).map((r) => (
                  <span key={r} className="g-chip pl-2 text-[12px] font-bold" style={{ color: RARITY_INFO[r].color }}><Gem color={RARITY_INFO[r].color} size={10} />{rep.items[r]} {RARITY_INFO[r].label}</span>
                ))}
              </div>
            )}
          </>
        )}

        <div className="g-inset p-2.5 flex flex-col gap-1.5">
          <div className="flex justify-between text-[12px] font-bold">
            <span className="text-[#b9a6cc]">🔋 Stamina offline {rep.used >= 1 && <>· usada {fmtDur(rep.used)}</>}</span>
            <span>{fmtDur(rep.staminaLeft)} / 12h</span>
          </div>
          <div className="g-bar h-2.5"><div className="g-fill" style={{ width: `${(rep.staminaLeft / OFFLINE_STAMINA_CAP) * 100}%`, background: 'linear-gradient(#7dd3fc,#0369a1)' }} /></div>
          {short > 60 && <div className="text-[11px] text-rose-300">{fmtDur(short)} fora não renderam: a stamina acabou. Jogue com o jogo aberto para recarregar.</div>}
        </div>

        <button className="g-btn g-gold g-lg" onClick={close}>Continuar</button>
      </div>
    </div>
  );
}
