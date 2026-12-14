import { CLASSES } from '../data/classes';
import { COSMETICS, isUnlocked } from '../data/cosmetics';
import { DEFAULT_SKIN, SKIN_UNLOCK_LABEL, SKINS, type SkinUnlock } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import { SectionTitle } from './common';

function Tile({ img, name, unlock, active, unlocked, onClick, none }: {
  img?: string; name: string; unlock: SkinUnlock; active: boolean; unlocked: boolean; onClick: () => void; none?: boolean;
}) {
  return (
    <button disabled={!unlocked} onClick={onClick}
      className={`relative rounded-xl p-1.5 flex flex-col items-center gap-1 border transition-transform hover:-translate-y-0.5 disabled:hover:translate-y-0 disabled:cursor-not-allowed ${
        active ? 'border-amber-300 shadow-[0_0_14px_rgba(245,196,81,.55)]' : 'border-[var(--ui-line)]'}`}
      style={{ background: active ? 'linear-gradient(#4a3416,#21160a)' : 'linear-gradient(#33264a,#1a1225)' }}>
      <div className="w-full aspect-[4/3] rounded-lg flex items-end justify-center overflow-hidden bg-gradient-to-b from-[#2a2350] to-[#173322] border-2 border-[var(--ui-line)]">
        {none ? <span className="text-[30px] self-center opacity-60">🚫</span>
          : <img src={img} alt="" className={`shrink-0 w-[150%] max-w-none ${unlocked ? '' : 'brightness-0 opacity-50'}`} />}
      </div>
      <div className="text-[12px] font-bold leading-tight text-center ui-shadow-text">{name}</div>
      <div className={`text-[10px] leading-tight text-center ${active ? 'text-amber-300' : unlocked ? 'text-emerald-300' : unlock === 'vip' ? 'text-yellow-300' : 'text-[var(--ui-dim)]'}`}>
        {active ? '✔ Equipado' : unlocked ? 'Disponível' : `🔒 ${SKIN_UNLOCK_LABEL[unlock]}`}
      </div>
    </button>
  );
}

export function VisualTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const wings = activeCosmetic(save.wings, save)?.id ?? null;
  const aura = activeCosmetic(save.aura, save)?.id ?? null;

  return (
    <div className="flex flex-col gap-2">
      <div className="ui-card flex items-end justify-center overflow-hidden" style={{ height: 170, background: `radial-gradient(circle at 50% 60%, ${cls.color}44, #0d0912 70%)` }}>
        <img src={characterPreviewURL(save.classId, skin, wings, aura)} alt="" className="shrink-0 ui-float" style={{ width: 190 }} />
      </div>
      <div className="text-[11px] text-center text-[var(--ui-dim)]">Só visual, sem bônus. Asas e aura valem para todas as classes.</div>

      <SectionTitle>Roupa — {cls.name}</SectionTitle>
      <div className="grid grid-cols-3 gap-2">
        {SKINS.filter((s) => s.base === cls.base).map((s) => (
          <Tile key={s.id} img={characterPreviewURL(save.classId, s.id)} name={s.name} unlock={s.unlock}
            unlocked={isUnlocked(s.unlock, save)} active={s.id === skin} onClick={() => dispatch((e) => e.setSkin(s.id))} />
        ))}
      </div>

      {(['wings', 'aura'] as const).map((kind) => (
        <div key={kind}>
          <SectionTitle>{kind === 'wings' ? 'Asas' : 'Aura'}</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            <Tile none name="Nenhuma" unlock="free" unlocked active={(kind === 'wings' ? wings : aura) === null}
              onClick={() => dispatch((e) => e.setCosmetic(kind, null))} />
            {COSMETICS.filter((c) => c.kind === kind).map((c) => (
              <Tile key={c.id} name={c.name} unlock={c.unlock} unlocked={isUnlocked(c.unlock, save)}
                img={kind === 'wings' ? characterPreviewURL(save.classId, skin, c.id) : characterPreviewURL(save.classId, skin, null, c.id)}
                active={(kind === 'wings' ? wings : aura) === c.id} onClick={() => dispatch((e) => e.setCosmetic(kind, c.id))} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
