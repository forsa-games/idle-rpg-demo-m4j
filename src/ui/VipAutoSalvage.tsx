import { RARITY_INFO } from '../data/constants';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import { Gem } from './common';

/** VIP: escolher raridades que são quebradas automaticamente quando caem. */
export function VipAutoSalvage() {
  const settings = useGame((s) => s.snap!.save.settings);
  const dispatch = useGame((s) => s.dispatch);
  const vip = settings.vip;
  const list = settings.autoSalvage ?? [];
  const active = vip && list.length > 0;

  return (
    <div className="ui-card p-2.5 flex flex-col gap-2"
      style={{ boxShadow: active ? 'inset 0 0 0 2px #f5c451, 0 0 12px rgba(245,196,81,.3)' : 'inset 0 0 0 2px #6b4f1a' }}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-black text-[14px] text-amber-300 flex items-center gap-1.5">
          <span className="px-1.5 rounded text-[10px] bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950">VIP</span>
          ♻ Auto-quebrar ao cair
        </span>
        {active && <span className="text-[11px] font-bold text-emerald-300">● ligado</span>}
      </div>

      {!vip ? (
        <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--ui-dim)]">
          <span>🔒 Exclusivo VIP: escolha raridades e os drops delas viram material sozinhos.</span>
          <button className="ui-btn ui-btn-gold ui-btn-sm" onClick={() => dispatch((e) => e.setSettings({ vip: true }))}>Ativar VIP</button>
        </div>
      ) : (
        <>
          <div className="text-[11px] text-[var(--ui-dim)] -mt-1">Marque as raridades que devem virar material assim que caírem:</div>
          <div className="grid grid-cols-5 gap-1">
            {RARITIES.map((r) => {
              const on = list.includes(r);
              const c = RARITY_INFO[r].color;
              return (
                <button key={r} onClick={() => dispatch((e) => e.toggleAutoSalvage(r))}
                  className="rounded-lg border-2 py-1.5 flex flex-col items-center gap-0.5 text-[10px] font-black transition-all"
                  style={{ borderColor: on ? c : '#0d0912', background: on ? c + '33' : 'rgba(10,6,14,.55)', color: c, boxShadow: on ? `0 0 8px ${c}77` : 'none' }}>
                  <Gem color={c} size={11} />
                  {RARITY_INFO[r].label}
                  <span className={on ? 'text-emerald-300' : 'text-[var(--ui-dim)]'}>{on ? '♻ SIM' : 'não'}</span>
                </button>
              );
            })}
          </div>
          <button className="flex items-center justify-between text-left text-[12px] px-1 hover:brightness-125"
            onClick={() => dispatch((e) => e.setSettings({ autoSalvageKeepUpgrades: !settings.autoSalvageKeepUpgrades }))}>
            <span>🛡 Guardar itens que forem melhoria (▲) mesmo assim</span>
            <span className={`w-10 h-5 rounded-full border-2 border-[var(--ui-line)] relative transition-colors shrink-0 ${settings.autoSalvageKeepUpgrades ? 'bg-emerald-500' : 'bg-[var(--ui-raise)]'}`}>
              <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${settings.autoSalvageKeepUpgrades ? 'left-5' : 'left-0.5'}`} />
            </span>
          </button>
        </>
      )}
    </div>
  );
}
