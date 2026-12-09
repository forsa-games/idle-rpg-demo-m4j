import { BASE_CLASSES, CLASSES } from '../data/classes';
import { GAME_MODES, MODES } from '../data/modes';
import { DEFAULT_SKIN } from '../data/skins';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';

export function ClassSelect() {
  const newGame = useGame((s) => s.newGame);
  const mode = useGame((s) => s.mode);
  const switchMode = useGame((s) => s.switchMode);
  return (
    <div className="h-full overflow-y-auto flex flex-col items-center justify-center gap-6 p-6"
      style={{ background: 'linear-gradient(180deg, #24183f 0%, #6a4a8c 55%, #e48a72 85%, #ffd49a 100%)' }}>
      <div className="text-center">
        <h1 className="text-[56px] font-bold leading-none g-shadow-text text-[var(--gold)]" style={{ textShadow: '0 4px 0 #2a1606, 0 0 24px rgba(245,196,81,.5)' }}>
          IDLE ROGUELIKE
        </h1>
        <div className="text-[18px] font-bold text-white g-shadow-text mt-2">Protótipo · Ato I — Bosque Sombrio</div>
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <div className="g-panel px-5 py-2 text-[18px] font-bold text-amber-200">Modo de jogo</div>
        <div className="flex gap-2">
          {GAME_MODES.map((m) => (
            <button key={m} className={`g-btn ${mode === m ? 'g-gold' : 'g-dark'} flex flex-col items-center leading-tight px-4 py-2`} onClick={() => switchMode(m)}>
              <span className="text-[16px]">{MODES[m].icon} {MODES[m].name}</span>
              <span className="text-[11px] font-normal opacity-85 max-w-[230px]">{MODES[m].desc}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="g-panel px-5 py-2 text-[18px] font-bold text-amber-200">Escolha sua classe</div>
      <div className="flex gap-5 flex-wrap justify-center">
        {BASE_CLASSES.map((id) => {
          const c = CLASSES[id];
          const asc = CLASSES[c.ascendsTo!];
          return (
            <div key={id} className="g-panel w-[300px] p-4 flex flex-col gap-3 transition-transform hover:-translate-y-1.5">
              <div className="h-[150px] rounded-xl border-[3px] border-[#0d0912] flex items-end justify-center overflow-hidden"
                style={{ background: `radial-gradient(circle at 50% 55%, ${c.color}77, #140d1c 75%)` }}>
                <img src={characterPreviewURL(id, DEFAULT_SKIN[id])} alt="" className="pixelated g-float" style={{ width: 190 }} />
              </div>
              <div>
                <div className="text-[26px] font-bold g-shadow-text" style={{ color: c.color }}>{c.name}</div>
                <div className="g-label">{c.role}</div>
              </div>
              <ul className="text-[13px] text-[#e9dcf5] flex flex-col gap-1">
                {c.skills.map((s) => <li key={s.id}>💥 <b style={{ color: s.color }}>{s.name}</b> — {s.description}</li>)}
                <li>🌟 <b className="text-amber-300">{c.passive.name}</b> — {c.passive.description}</li>
              </ul>
              <div className="g-inset px-2.5 py-1.5 text-[12px] text-purple-200">👑 Nv {c.ascendLevel} → <b>{asc.name}</b> · {asc.role}</div>
              <button className="g-btn g-gold g-lg" onClick={() => newGame(id)}>Escolher</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
