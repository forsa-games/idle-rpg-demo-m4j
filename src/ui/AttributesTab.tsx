// Treino com ouro: 7 trilhas contínuas (sem teto por nível), compra +1 / +10 / +100 / Máx.
import { attrCost, attrMaxAffordable, TRACKS, trackDesc, trackLabel, trackLevel, trackText } from '../data/attributes';
import { CLASSES } from '../data/classes';
import { STAT_LABEL } from '../data/constants';
import { useGame } from '../state/gameStore';
import type { StatKey } from '../types';
import { fmtStat, SectionTitle } from './common';
import { fmtNum } from './format';

const SHOWN: StatKey[] = ['atk', 'matk', 'maxHp', 'def', 'atkSpeed', 'critChance', 'critMult', 'hpRegen', 'moveSpeed'];

export function AttributesTab() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const { save, stats } = snap;
  const cls = CLASSES[save.classId];
  return (
    <div className="flex flex-col gap-2">
      <div className="ui-card p-2.5 text-[12px] text-[var(--ui-dim)] leading-snug">
        O ouro vira <b className="text-[var(--ui-gold)]">treino contínuo</b>: cada trilha tem o próprio preço, que sobe a cada nível. Marcos a cada 25 e 100 níveis dão saltos extras.
      </div>
      {TRACKS.map((t) => {
        const n = trackLevel(save, t.key);
        const maxed = t.max !== undefined && n >= t.max;
        const max = attrMaxAffordable(save, t.key);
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
          <div key={t.key} className="ui-card p-2 flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-lg flex items-center justify-center text-[18px] shrink-0" style={{ background: `${t.color}22`, boxShadow: `inset 0 0 0 1px ${t.color}55` }}>{t.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2"><span className="font-bold text-[14px]" style={{ color: t.color }}>{trackLabel(t.key, cls.base)}</span><span className="text-[12px] tabular-nums text-[var(--ui-dim)]">Nv {n}{t.max ? `/${t.max}` : ''}</span></div>
                <div className="text-[11px] text-[var(--ui-dim)] leading-tight">{trackDesc(t.key, cls.base)}</div>
              </div>
              <div className="text-right font-black tabular-nums text-[15px]" style={{ color: t.color }}>{trackText(t.key, n)}</div>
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
      })}
      <button className="ui-btn ui-btn-gold" onClick={() => dispatch((e) => e.autoBuyAttributes(e.save.gold))} title="Gasta todo o ouro pela distribuição recomendada da classe">✨ Treinar automático (todo o ouro)</button>

      <SectionTitle>Status atuais</SectionTitle>
      <div className="grid grid-cols-2 gap-1">
        {SHOWN.filter((k) => !(k === 'atk' && cls.damageType === 'magic') && !(k === 'matk' && cls.damageType === 'physical')).map((k) => (
          <div key={k} className="ui-row flex justify-between text-[12px]">
            <span className="text-[var(--ui-dim)]">{STAT_LABEL[k]}</span>
            <b className="tabular-nums">{fmtStat(k, stats[k])}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
