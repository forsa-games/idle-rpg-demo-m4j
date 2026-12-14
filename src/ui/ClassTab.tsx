// Menu Classe: linha de evolução e ascensões (a Promoção fica no menu Arenas).
import { classLine, CLASSES, TIER_LEVEL } from '../data/classes';
import { DEFAULT_SKIN } from '../data/skins';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import type { ClassDef } from '../types';
import { SectionTitle } from './common';

const TIER_LABEL = TIER_LEVEL.map((lv, i) => (i === 0 ? 'Classe base' : `Ascensão · Nv ${lv}`));

function ClassCard({ cls, skin, state }: { cls: ClassDef; skin: string; state: 'done' | 'current' | 'next' | 'future' }) {
  const dim = state === 'future' || state === 'done';
  return (
    <div className="ui-card p-3 flex gap-3"
      style={{ opacity: dim ? 0.6 : 1, boxShadow: state === 'current' ? `inset 0 0 0 2px ${cls.color}, 0 0 14px ${cls.color}55` : undefined }}>
      <div className="w-[76px] h-[76px] shrink-0 rounded-xl border border-[var(--ui-line)] flex items-end justify-center overflow-hidden"
        style={{ background: `radial-gradient(circle at 50% 40%, ${cls.color}66, #140d1c 75%)`, filter: state === 'future' ? 'grayscale(.7)' : undefined }}>
        <img src={characterPreviewURL(cls.id, skin)} alt="" className="shrink-0 w-[100px] max-w-none" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[18px] ui-shadow-text" style={{ color: cls.color }}>{cls.name}</span>
          <span className={`text-[10px] font-black px-1.5 py-px rounded ${state === 'current' ? 'bg-emerald-500/20 text-emerald-300' : state === 'done' ? 'bg-white/10 text-[var(--ui-dim)]' : 'bg-black/30 text-[var(--ui-dim)]'}`}>
            {state === 'current' ? 'ATUAL' : state === 'done' ? '✔' : TIER_LABEL[cls.tier]}
          </span>
        </div>
        <div className="ui-label">{cls.role}</div>
        {cls.skills.map((s) => (
          <div key={s.id} className="text-[12px]"><b style={{ color: s.color }}>{s.name}</b> <span className="text-[var(--ui-dim)]">({s.cooldown}s)</span> — {s.description}</div>
        ))}
        <div className="text-[12px]"><b className="text-amber-300">🌟 {cls.passive.name}</b> — {cls.passive.description}</div>
      </div>
    </div>
  );
}

export function ClassTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const line = classLine(cls.base);
  const idx = line.findIndex((c) => c.id === cls.id);
  const next = cls.ascendsTo ? CLASSES[cls.ascendsTo] : null;
  const canAscend = !!next && save.level >= (cls.ascendLevel ?? 999);

  return (
    <div className="flex flex-col gap-2">
      {/* trilha */}
      <div className="flex flex-wrap items-center gap-1 justify-center">
        {line.map((c, i) => (
          <div key={c.id} className="flex items-center gap-1">
            <div className={`px-2 py-1 rounded-lg border-2 border-[var(--ui-line)] text-[11px] font-black text-center leading-tight ${i === idx ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950' : i < idx ? 'bg-[var(--ui-raise)] text-[var(--ui-text)]' : 'bg-[var(--ui-raise)] text-[var(--ui-dim)]'}`}>
              {c.name}<div className="text-[9px] opacity-80">{c.tier === 0 ? 'base' : `Nv ${TIER_LEVEL[c.tier]}`}</div>
            </div>
            {i < line.length - 1 && <span className="text-[var(--ui-dim)]">›</span>}
          </div>
        ))}
      </div>

      {next && (
        <button className={`ui-btn ui-btn-lg ${canAscend ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!canAscend} onClick={() => dispatch((e) => e.ascend())}>
          {canAscend ? `👑 Ascender para ${next.name}!` : `🔒 ${next.name}: requer nível ${cls.ascendLevel} (atual ${save.level})`}
        </button>
      )}
      {!next && <div className="ui-card p-2.5 text-center text-amber-300 font-bold">👑 Linha de ascensão completa!</div>}

      <SectionTitle>Evolução</SectionTitle>
      {line.map((c, i) => (
        <ClassCard key={c.id} cls={c} skin={skin} state={i < idx ? 'done' : i === idx ? 'current' : i === idx + 1 ? 'next' : 'future'} />
      ))}
    </div>
  );
}
