import { attrBought, attrCost, attrInfo, attrMaxAffordable, MAIN_ATTR_DMG_PCT } from '../data/attributes';
import { CLASSES } from '../data/classes';
import { STAT_LABEL } from '../data/constants';
import { useGame } from '../state/gameStore';
import { ATTRIBUTES } from '../types';
import type { StatKey } from '../types';
import { fmtStat, SectionTitle } from './common';

const SHOWN: StatKey[] = ['atk', 'matk', 'maxHp', 'def', 'atkSpeed', 'moveSpeed', 'critChance', 'critMult', 'hpRegen'];

const fmt = (n: number) => n.toLocaleString('pt-BR');

export function AttributesTab() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const { save, stats } = snap;
  const cls = CLASSES[save.classId];
  const bought = attrBought(save);

  return (
    <div className="flex flex-col gap-2">
      {/* treino com ouro */}
      <div className="g-inset p-2.5 flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-[24px] border-[3px] border-[#0d0912] shrink-0" style={{ background: 'linear-gradient(#ffe08a,#d4931c)' }}>🪙</div>
        <div className="flex-1 min-w-0">
          <div className="font-black text-[15px]">Treino de atributos</div>
          <div className="text-[11px] text-[#b9a6cc] leading-snug">Atributos sobem <b className="text-amber-200">só com ouro</b>. Cada atributo tem <b className="text-amber-200">o próprio preço</b>, que só sobe quando você compra aquele atributo ({bought} pontos no total). O nível dá talentos e ascensões.</div>
        </div>
        <div className="text-right shrink-0">
          <div className="g-label">Seu ouro</div>
          <div className="font-black text-[16px] text-amber-200">🪙 {fmt(save.gold)}</div>
        </div>
      </div>

      {/* atributos */}
      <div className="flex flex-col gap-1.5">
        {ATTRIBUTES.map((a) => {
          const info = attrInfo(a, cls.base);
          const val = save.attributes[a];
          const main = a === 'main';
          const c1 = attrCost(save, a, 1);
          const c5 = attrCost(save, a, 5);
          const max = attrMaxAffordable(save, a);
          return (
            <div key={a} className="g-inset p-2 flex items-center gap-2.5"
              style={main ? { boxShadow: `inset 0 0 0 2px ${cls.color}` } : undefined}>
              <div className="w-11 h-11 shrink-0 rounded-lg flex items-center justify-center text-[22px] border-2 border-[#0d0912]"
                style={{ background: `radial-gradient(circle, ${info.color}55, #140d1c 80%)` }}>
                {info.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[15px] g-shadow-text" style={{ color: info.color }}>{info.label}</span>
                  {main && <span className="text-[9px] font-bold uppercase px-1.5 py-px rounded" style={{ background: cls.color, color: '#0d0912' }}>Principal</span>}
                </div>
                <div className="text-[11px] text-[#d8c9e8] leading-tight">
                  {info.desc}{main && <> · <b className="text-amber-300">+{Math.round(MAIN_ATTR_DMG_PCT * 100)}% dano</b></>} por ponto
                </div>
              </div>
              <div className="w-10 text-center font-bold text-[20px] g-shadow-text">{val}</div>
              <div className="flex gap-1">
                <button className="g-btn g-green g-sm px-2 leading-tight" disabled={save.gold < c1} title={`+1 ${info.label} por ${fmt(c1)} de ouro`} onClick={() => dispatch((e) => e.buyAttribute(a, 1))}>
                  🪙 +1<div className="text-[9px] opacity-90">{fmt(c1)}</div>
                </button>
                <button className="g-btn g-dark g-sm px-2 leading-tight" disabled={save.gold < c5} title={`+5 ${info.label} por ${fmt(c5)} de ouro`} onClick={() => dispatch((e) => e.buyAttribute(a, 5))}>
                  🪙 +5<div className="text-[9px] opacity-90">{fmt(c5)}</div>
                </button>
                <button className="g-btn g-gold g-sm px-2 leading-tight" disabled={max.k === 0}
                  title={max.k ? `+${max.k} ${info.label} (tudo que o ouro paga) por ${fmt(max.cost)} de ouro` : 'Ouro insuficiente'}
                  onClick={() => dispatch((e) => e.buyAttribute(a, max.k))}>
                  🪙 Máx<div className="text-[9px] opacity-90">{max.k ? `+${fmt(max.k)}` : '—'}</div>
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-[#9d8ab3]">
        Atributo Principal do {cls.name}: <b style={{ color: attrInfo('main', cls.base).color }}>{attrInfo('main', cls.base).label}</b> —
        cada ponto também aumenta o {cls.damageType === 'physical' ? 'ATQ' : 'ATQ Mág'} em {Math.round(MAIN_ATTR_DMG_PCT * 100)}%.
        Chance de crítico vem só da classe, talentos e itens (teto de 75%; o excesso vira Dano Crítico).
      </p>

      {/* resultado */}
      <SectionTitle>Status atual</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {SHOWN.filter((k) => k !== (cls.damageType === 'magic' ? 'atk' : 'matk')).map((k) => (
          <div key={k} className="g-inset flex justify-between px-2.5 py-1 text-[13px]">
            <span className="text-[#b9a6cc]">{STAT_LABEL[k]}</span><span className="font-bold">{fmtStat(k, stats[k])}</span>
          </div>
        ))}
      </div>

    </div>
  );
}
