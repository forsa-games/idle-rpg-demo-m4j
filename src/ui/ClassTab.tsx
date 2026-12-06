import { CLASSES } from '../data/classes';
import { DEFAULT_SKIN } from '../data/skins';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import type { ClassDef } from '../types';
import { SectionTitle } from './common';

function ClassCard({ cls, skin, dim }: { cls: ClassDef; skin: string; dim?: boolean }) {
  return (
    <div className="g-inset p-3 flex gap-3" style={{ opacity: dim ? 0.85 : 1 }}>
      <div className="w-[76px] h-[76px] shrink-0 rounded-xl border-[3px] border-[#0d0912] flex items-end justify-center overflow-hidden"
        style={{ background: `radial-gradient(circle at 50% 40%, ${cls.color}66, #140d1c 75%)` }}>
        <img src={characterPreviewURL(cls.id, skin)} alt="" className="pixelated w-[150px] max-w-none" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="font-bold text-[18px] g-shadow-text" style={{ color: cls.color }}>{cls.name}</div>
        <div className="g-label">{cls.role}</div>
        {cls.skills.map((s) => (
          <div key={s.id} className="text-[12px]"><b style={{ color: s.color }}>{s.name}</b> <span className="text-[#9d8ab3]">({s.cooldown}s)</span> — {s.description}</div>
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
  const next = cls.ascendsTo ? CLASSES[cls.ascendsTo] : null;
  const canAscend = !!next && save.level >= (cls.ascendLevel ?? 99);

  return (
    <div className="flex flex-col gap-2">
      <SectionTitle>Classe atual</SectionTitle>
      <ClassCard cls={cls} skin={skin} />
      <SectionTitle>Ascensão</SectionTitle>
      {next ? (
        <>
          <ClassCard cls={next} skin={skin} dim={!canAscend} />
          <button className={`g-btn g-lg ${canAscend ? 'g-gold' : 'g-dark'}`} disabled={!canAscend} onClick={() => dispatch((e) => e.ascend())}>
            {canAscend ? `👑 Ascender para ${next.name}!` : `🔒 Requer nível ${cls.ascendLevel} (atual ${save.level})`}
          </button>
        </>
      ) : (
        <div className="g-inset p-3 text-center text-amber-300 font-bold">👑 Ascensão concluída!<div className="text-[12px] text-[#b9a6cc] font-normal">Próximas ascensões virão nos próximos atos.</div></div>
      )}
    </div>
  );
}
