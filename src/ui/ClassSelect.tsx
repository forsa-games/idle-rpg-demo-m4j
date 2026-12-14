import { BASE_CLASSES, CLASSES } from '../data/classes';
import { DEFAULT_SKIN } from '../data/skins';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';

export function ClassSelect() {
  const newGame = useGame((s) => s.newGame);
  return (
    <div className="h-full overflow-y-auto flex flex-col items-center justify-center gap-6 p-6"
      style={{ background: 'linear-gradient(180deg, #24183f 0%, #6a4a8c 55%, #e48a72 85%, #ffd49a 100%)' }}>
      <div className="text-center">
        <h1 className="text-[56px] font-bold leading-none ui-shadow-text text-[var(--gold)]" style={{ textShadow: '0 4px 0 #2a1606, 0 0 24px rgba(245,196,81,.5)' }}>
          IDLE ROGUELIKE
        </h1>
        <div className="text-[18px] font-bold text-white ui-shadow-text mt-2">Protótipo · Ato I — Floresta Sombria</div>
      </div>
      <div className="ui-panel px-5 py-2 text-[18px] font-bold text-amber-200">Escolha sua classe</div>
      <div className="flex gap-5 flex-wrap justify-center">
        {BASE_CLASSES.map((id) => {
          const c = CLASSES[id];
          const asc = CLASSES[c.ascendsTo!];
          return (
            <div key={id} className="ui-panel w-[300px] p-4 flex flex-col gap-3 transition-transform hover:-translate-y-1.5">
              <div className="h-[150px] rounded-xl border border-[var(--ui-line)] flex items-end justify-center overflow-hidden"
                style={{ background: `radial-gradient(circle at 50% 55%, ${c.color}77, #140d1c 75%)` }}>
                <img src={characterPreviewURL(id, DEFAULT_SKIN[id])} alt="" className="shrink-0 ui-float" style={{ width: 190 }} />
              </div>
              <div>
                <div className="text-[26px] font-bold ui-shadow-text" style={{ color: c.color }}>{c.name}</div>
                <div className="ui-label">{c.role}</div>
              </div>
              <ul className="text-[13px] text-[var(--ui-text)] flex flex-col gap-1">
                {c.skills.map((s) => <li key={s.id}>💥 <b style={{ color: s.color }}>{s.name}</b> — {s.description}</li>)}
                <li>🌟 <b className="text-amber-300">{c.passive.name}</b> — {c.passive.description}</li>
              </ul>
              <div className="ui-card px-2.5 py-1.5 text-[12px] text-purple-200">👑 Nv {c.ascendLevel} → <b>{asc.name}</b> · {asc.role}</div>
              <button className="ui-btn ui-btn-gold ui-btn-lg" onClick={() => newGame(id)}>Escolher</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
