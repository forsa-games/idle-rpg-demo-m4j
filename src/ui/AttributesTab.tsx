// Treino com ouro: 7 trilhas contínuas (sem teto por nível), compra +1 / +10 / +100 / Máx.
// Tela: herói + status à esquerda; as 7 trilhas em grade à direita (combate em cima, economia embaixo).
import { infoTip, tipIf } from './Tooltip';
import { attrCost, attrMaxAffordable, TRACKS, trackDesc, trackLabel, trackLevel, trackText } from '../data/attributes';
import { CLASSES } from '../data/classes';
import { STAT_LABEL } from '../data/constants';
import { computeCombatPower, playerMitigation } from '../engine/stats';
import { useGame } from '../state/gameStore';
import type { StatKey } from '../types';
import { ArtIcon, CoinIcon } from './artIcons';
import { fmtStat } from './common';
import { fmtNum } from './format';
import { fmtPower } from './Hud';
import { HeroPortrait, KV, Panel } from './menuKit';

/** Ícone pintado de cada trilha de treino. */
const ATTR_ART: Record<string, string> = { atk: 'arenas', hp: 'heart', def: 'bastion', critDmg: 'frenzy', atkSpeed: 'power', gold: 'fortune', xp: 'wisdom' };
const SHOWN: StatKey[] = ['atk', 'matk', 'maxHp', 'def', 'atkSpeed', 'critChance', 'critMult', 'hpRegen', 'moveSpeed'];

export function AttributesTab() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const { save, stats } = snap;
  const cls = CLASSES[save.classId];

  const card = (t: (typeof TRACKS)[number]) => {
    const n = trackLevel(save, t.key);
    const maxed = t.max !== undefined && n >= t.max;
    const max = attrMaxAffordable(save, t.key);
    const toMilestone = 25 - (n % 25);
    const btn = (k: number, label: string) => {
      const c = attrCost(save, t.key, k);
      const ok = !maxed && Number.isFinite(c) && c <= save.gold;
      return (
        <button key={label} className={`ui-btn ui-btn-sm ui-btn-stack ${ok ? 'ui-btn-primary' : ''}`} disabled={!ok} title={Number.isFinite(c) ? `${label} por ${c.toLocaleString('pt-BR')} de ouro` : 'Máximo'}
          onClick={() => dispatch((e) => e.buyAttribute(t.key, k))}>
          <span>{label}</span><span className="text-[10px] opacity-80 tabular-nums">{Number.isFinite(c) ? fmtNum(c) : '—'}</span>
        </button>
      );
    };
    return (
      <div key={t.key} className="ui-card p-3 flex flex-col gap-2" style={{ boxShadow: `inset 3px 0 0 ${t.color}` }}>
        <div className="flex items-center gap-2.5">
          <span className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ background: `radial-gradient(circle, ${t.color}33, ${t.color}11)`, boxShadow: `inset 0 0 0 1px ${t.color}55` }}>
            <ArtIcon name={ATTR_ART[t.key] ?? 'power'} size={34} />
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-black text-[15px] truncate" style={{ color: t.color }}>{trackLabel(t.key, cls.base)}</span>
              {t.kind === 'eco' && <span className="text-[9.5px] font-black px-1.5 rounded bg-amber-400/15 text-amber-200 shrink-0">ECONOMIA</span>}
              <span className="text-[12px] tabular-nums text-[var(--ui-dim)] shrink-0">Nv {n}{t.max ? `/${t.max}` : ''}</span>
            </div>
            <div className="text-[11px] text-[var(--ui-dim)] leading-tight">{trackDesc(t.key, cls.base)}</div>
          </div>
          <div className="text-right font-black tabular-nums text-[19px] shrink-0" style={{ color: t.color }}>{trackText(t.key, n)}</div>
        </div>
        {/* progresso até o próximo marco (×25) */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-[6px] rounded-full bg-black/40 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: maxed ? '100%' : `${((n % 25) / 25) * 100}%`, background: `linear-gradient(90deg, ${t.color}99, ${t.color})` }} />
          </div>
          <span className="text-[10.5px] text-[var(--ui-dim)] tabular-nums shrink-0">{maxed ? 'máximo' : `marco em ${toMilestone}`}</span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {btn(1, '+1')}{btn(10, '+10')}{btn(100, '+100')}
          <button className={`ui-btn ui-btn-sm ui-btn-stack ${max.k ? 'ui-btn-gold' : ''}`} disabled={!max.k || maxed} onClick={() => dispatch((e) => e.buyAttribute(t.key, max.k))}
            title={max.k ? `+${max.k} por ${max.cost.toLocaleString('pt-BR')} de ouro` : 'Ouro insuficiente'}>
            <span>Máx</span><span className="text-[10px] opacity-80 tabular-nums">{max.k ? `+${max.k}` : '—'}</span>
          </button>
        </div>
      </div>
    );
  };

  const combat = TRACKS.filter((t) => t.kind !== 'eco');
  const eco = TRACKS.filter((t) => t.kind === 'eco');
  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: '280px minmax(0,1fr)' }}>
      {/* herói + status */}
      <Panel title={`${cls.name} · Nv ${save.level}`} icon="class" scroll className="h-full">
        <HeroPortrait height={170} width={190} />
        <div className="grid grid-cols-2 gap-1.5 mt-2.5">
          <div className="ui-tile !p-2 !gap-1.5"><ArtIcon name="power" size={22} /><div><div className="text-[10px] font-black text-[var(--ui-dim)] uppercase">Poder</div><div className="font-black text-[15px] text-[var(--ui-gold)] tabular-nums">{fmtPower(computeCombatPower(save))}</div></div></div>
          <div className="ui-tile !p-2 !gap-1.5"><CoinIcon size={22} /><div><div className="text-[10px] font-black text-[var(--ui-dim)] uppercase">Ouro</div><div className="font-black text-[15px] text-amber-200 tabular-nums">{fmtNum(save.gold)}</div></div></div>
        </div>
        <button className="ui-btn ui-btn-gold w-full mt-2" onClick={() => dispatch((e) => e.autoBuyAttributes(e.save.gold))} {...tipIf('Gasta todo o ouro pela distribuição recomendada da classe')}>
          ✨ Treinar automático
        </button>
        <div className="ui-label mt-3 mb-1">Status atuais</div>
        {SHOWN.filter((k) => !(k === 'atk' && cls.damageType === 'magic') && !(k === 'matk' && cls.damageType === 'physical')).map((k) => (
          <KV key={k} k={STAT_LABEL[k]} v={k === 'def' ? `${fmtStat(k, stats[k])} · −${Math.round((1 - playerMitigation(stats[k])) * 100)}% dano` : fmtStat(k, stats[k])} />
        ))}
      </Panel>

      {/* trilhas (combate primeiro, economia por último) */}
      <Panel title="Trilhas de treino" icon="arenas" scroll className="h-full"
        right={<span className="text-[12px] text-[var(--ui-dim)] cursor-help" {...infoTip('Como funciona', ['Cada nível sobe o preço do próximo.', 'Marcos a cada 25 e 100 níveis dão saltos extras.', 'Treinar automático usa a distribuição recomendada da classe.'])}>como funciona ⓘ</span>}>
        <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))' }}>{[...combat, ...eco].map(card)}</div>
      </Panel>
    </div>
  );
}
