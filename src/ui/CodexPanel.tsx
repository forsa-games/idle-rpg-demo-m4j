// Visual → Códex: conjuntos de visuais, o que falta em cada um e o bônus permanente que dão.
import { CLASSES } from '../data/classes';
import { CODEX, codexBonus, codexDone, codexHave, codexNeed, hasPiece, lookById } from '../data/codex';
import type { CodexSet } from '../data/codex';
import { isUnlocked } from '../data/cosmetics';
import { unlockLabel } from '../data/skins';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { Meter, StatTile } from './menuKit';
import { infoTip } from './Tooltip';

const pct = (v: number) => `${Math.round(v * 100)}%`;
export const bonusText = (b: { gold?: number; xp?: number }) => [b.gold ? `+${pct(b.gold)} Ouro` : '', b.xp ? `+${pct(b.xp)} XP` : ''].filter(Boolean).join(' · ');

function Piece({ piece, save, color }: { piece: string[]; save: PlayerSaveState; color: string }) {
  const has = hasPiece(piece, save);
  const base = CLASSES[save.classId].base;
  const options = piece.map(lookById);
  // roupa: a da sua classe; se você só tem a de outra, mostra essa
  const mine = options.find((o) => !('base' in o) || o.base === base) ?? options[0];
  const d = has && !isUnlocked(mine, save) ? options.find((o) => isUnlocked(o, save)) ?? mine : mine;
  const isSkin = 'base' in d;
  const cls = isSkin && d.base !== base ? d.base : save.classId;
  const img = isSkin ? characterPreviewURL(cls, d.id) : characterPreviewURL(save.classId, undefined, d.kind === 'wings' ? d.id : null, d.kind === 'aura' ? d.id : null);
  const kind = isSkin ? 'Roupa' : d.kind === 'wings' ? 'Asas' : 'Aura';
  return (
    <div className="flex-1 min-w-0 flex flex-col items-center gap-1 text-center"
      {...infoTip(d.name, [`${kind}${isSkin ? ' · a versão de qualquer classe serve' : ''}`, has ? 'Você já tem.' : `Onde: ${unlockLabel(d)}`], has ? '#6ee7b7' : undefined)}>
      <div className="relative w-full aspect-square max-w-[84px] rounded-lg overflow-hidden border-2 bg-gradient-to-b from-[#2a2350] to-[#173322]" style={{ borderColor: has ? color : 'var(--ui-line)' }}>
        <img src={img} alt="" className={`absolute inset-0 w-full h-full object-contain object-bottom ${has ? '' : 'opacity-35 grayscale'}`} />
        <span className={`absolute top-0.5 right-0.5 w-[18px] h-[18px] rounded-full flex items-center justify-center text-[10px] font-black ${has ? 'bg-emerald-400 text-[#06281a]' : 'bg-black/70'}`}>{has ? '✓' : '🔒'}</span>
      </div>
      <div className="text-[11.5px] font-bold leading-tight">{d.name}</div>
      <div className={`text-[11px] leading-tight ${has ? 'text-emerald-300' : 'text-[var(--ui-dim)]'}`}>{has ? 'Você tem' : unlockLabel(d)}</div>
    </div>
  );
}

function SetCard({ set, save }: { set: CodexSet; save: PlayerSaveState }) {
  const done = codexDone(set, save), have = codexHave(set, save), need = codexNeed(set);
  return (
    <div className="ui-card p-3 flex flex-col gap-2.5" style={done ? { boxShadow: `inset 0 0 0 2px ${set.color}` } : undefined}>
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-black leading-tight" style={{ color: set.color }}>{set.name}</div>
          <div className="text-[11.5px] text-[var(--ui-dim)]">{set.source}</div>
        </div>
        <span className={`ui-chip text-[12px] font-black whitespace-nowrap ${done ? 'text-emerald-300' : 'text-[var(--ui-dim)]'}`}>{bonusText(set)}{done ? ' ✓' : ''}</span>
      </div>
      <div className="flex gap-2">{set.pieces.map((p) => <Piece key={p[0]} piece={p} save={save} color={set.color} />)}</div>
      <div className="mt-auto"><Meter value={have} max={need} color={set.color} label={`${have}/${need}`} /></div>
    </div>
  );
}

export function CodexPanel() {
  const save = useGame((s) => s.snap!.save);
  const b = codexBonus(save);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <StatTile icon="coin" label="Ouro" value={`+${pct(b.gold)}`} color={b.gold ? '#fde047' : undefined} />
        <StatTile icon="xp" label="XP" value={`+${pct(b.xp)}`} color={b.xp ? '#c4b5fd' : undefined} />
        <StatTile icon="codex" label="Conjuntos" value={`${b.done}/${CODEX.length}`} />
      </div>
      <p className="text-[12.5px] text-[var(--ui-dim)]">Ter o conjunto completo dá o bônus para sempre. Não precisa equipar, e a roupa de qualquer classe serve.</p>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {CODEX.map((s) => <SetCard key={s.id} set={s} save={save} />)}
      </div>
    </div>
  );
}
