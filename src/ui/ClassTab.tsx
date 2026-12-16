// Menu Classe: linha de evolução e ascensões (a Promoção fica no menu Arenas).
import { PassiveIcon, SkillIcon } from './artIcons';
import { classLine, CLASSES, TIER_LEVEL } from '../data/classes';
import { DEFAULT_SKIN } from '../data/skins';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import type { ClassDef } from '../types';
import { useState } from 'react';
import { Empty, Panel } from './menuKit';

const TIER_LABEL = TIER_LEVEL.map((lv, i) => (i === 0 ? 'Classe base' : `Ascensão · Nv ${lv}`));

/** Detalhe de uma classe da linha: retrato grande, papel, habilidades e passiva. */
function ClassDetail({ cls, skin, state }: { cls: ClassDef; skin: string; state: 'done' | 'current' | 'next' | 'future' }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3 items-stretch">
        <div className="w-[150px] h-[150px] shrink-0 rounded-2xl border border-white/10 flex items-end justify-center overflow-hidden"
          style={{ background: `radial-gradient(circle at 50% 45%, ${cls.color}77, #140d1c 75%)`, filter: state === 'future' ? 'grayscale(.6)' : undefined }}>
          <img src={characterPreviewURL(cls.id, skin)} alt="" className="shrink-0 w-[190px] max-w-none ui-float" />
        </div>
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
          <span className={`self-start text-[10px] font-black px-2 py-0.5 rounded ${state === 'current' ? 'bg-emerald-500/20 text-emerald-300' : state === 'done' ? 'bg-white/10 text-[var(--ui-dim)]' : 'bg-amber-400/15 text-amber-200'}`}>
            {state === 'current' ? 'CLASSE ATUAL' : state === 'done' ? '✔ JÁ PASSOU' : TIER_LABEL[cls.tier].toUpperCase()}
          </span>
          <div className="font-black text-[26px] leading-tight ui-shadow-text" style={{ color: cls.color }}>{cls.name}</div>
          <div className="text-[13px] font-bold text-[var(--ui-dim)]">{cls.role}</div>
        </div>
      </div>
      {cls.skills.map((sk) => (
        <div key={sk.id} className="ui-card p-2.5 flex items-center gap-3">
          <div className="ui-skill-slot shrink-0" style={{ boxShadow: `0 0 10px ${sk.color}55` }}><SkillIcon id={sk.id} kind={sk.kind} color={sk.color} size={34} /></div>
          <div className="min-w-0">
            <div className="font-black text-[14px]" style={{ color: sk.color }}>{sk.name} <span className="text-[11px] text-[var(--ui-dim)] font-bold">· recarga {sk.cooldown}s</span></div>
            <div className="text-[12px] text-[var(--ui-text)]">{sk.description}</div>
          </div>
        </div>
      ))}
      <div className="ui-card p-2.5 flex items-center gap-3" style={{ boxShadow: 'inset 0 0 0 1px rgba(242,195,91,.35)' }}>
        <div className="ui-skill-slot shrink-0" style={{ background: 'radial-gradient(circle at 50% 35%, #3a2a12, #140d06 78%)' }}><PassiveIcon color={cls.color} size={34} /></div>
        <div className="min-w-0">
          <div className="font-black text-[14px] text-amber-300">{cls.passive.name} <span className="text-[11px] text-[var(--ui-dim)] font-bold">· passiva</span></div>
          <div className="text-[12px] text-[var(--ui-text)]">{cls.passive.description}</div>
        </div>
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
  const [pick, setPick] = useState<number | null>(null);
  const shown = pick ?? (next ? idx + 1 : idx);
  const stateOf = (i: number) => (i < idx ? 'done' : i === idx ? 'current' : i === idx + 1 ? 'next' : 'future') as 'done' | 'current' | 'next' | 'future';

  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      {/* trilha de evolução */}
      <Panel title="Linha de evolução" icon="class" right={<span className="text-[11px] text-[var(--ui-dim)]">clique numa classe para ver os detalhes</span>}>
        <div className="relative flex items-start justify-between gap-1 px-2">
          <div className="absolute left-10 right-10 top-[34px] h-[3px] rounded bg-white/10" />
          <div className="absolute left-10 top-[34px] h-[3px] rounded" style={{ width: `calc((100% - 80px) * ${idx / Math.max(1, line.length - 1)})`, background: 'linear-gradient(90deg,#d79a2b,#ffe3a1)' }} />
          {line.map((c, i) => {
            const st = stateOf(i);
            return (
              <button key={c.id} onClick={() => setPick(i)} className="relative z-[1] flex flex-col items-center gap-1 w-[110px] group">
                <div className="w-[68px] h-[68px] rounded-full overflow-hidden flex items-end justify-center border-[3px] transition-transform group-hover:-translate-y-0.5"
                  style={{ borderColor: i === idx ? '#f2c35b' : i === shown ? '#fff' : st === 'done' ? `${c.color}aa` : 'rgba(255,255,255,.18)', background: `radial-gradient(circle at 50% 40%, ${c.color}77, #140d1c 75%)`,
                    boxShadow: i === idx ? '0 0 14px rgba(242,195,91,.6)' : undefined, filter: st === 'future' ? 'grayscale(.75) brightness(.8)' : undefined }}>
                  <img src={characterPreviewURL(c.id, skin)} alt="" className="shrink-0 w-[92px] max-w-none" />
                </div>
                <div className="text-[12px] font-black text-center leading-tight" style={{ color: i <= idx ? c.color : 'var(--ui-dim)' }}>{c.name}</div>
                <div className="text-[10px] font-bold text-[var(--ui-dim)]">{c.tier === 0 ? 'base' : `Nv ${TIER_LEVEL[c.tier]}`}</div>
              </button>
            );
          })}
        </div>
      </Panel>

      <div className="grid gap-3 flex-1 min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <Panel title="Sua classe" icon="crown" scroll className="h-full">
          <ClassDetail cls={cls} skin={skin} state="current" />
        </Panel>
        <Panel title={shown === idx ? 'Linha completa' : line[shown] ? (shown === idx + 1 ? 'Próxima ascensão' : 'Classe da linha') : ''} icon="perks" scroll className="h-full"
          right={next && shown === idx + 1 && (
            <button className={`ui-btn ui-btn-sm ${canAscend ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!canAscend} onClick={() => dispatch((e) => e.ascend())}>
              {canAscend ? `👑 Ascender!` : `🔒 Nv ${cls.ascendLevel}`}
            </button>
          )}>
          {shown === idx && !next ? (
            <Empty icon="crown">Linha de ascensão completa! Você chegou ao topo da classe.</Empty>
          ) : line[shown] && shown !== idx ? (
            <ClassDetail cls={line[shown]} skin={skin} state={stateOf(shown)} />
          ) : (
            <Empty icon="class">Escolha uma classe na linha acima.</Empty>
          )}
          {next && shown === idx + 1 && !canAscend && (
            <div className="text-[12px] text-[var(--ui-dim)] text-center mt-2">Requer nível {cls.ascendLevel} (você está no {save.level}).</div>
          )}
        </Panel>
      </div>
    </div>
  );
}
