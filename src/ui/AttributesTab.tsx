import { useState } from 'react';
import { ATTR_INFO, MAIN_ATTR_DMG_PCT, POINTS_PER_LEVEL } from '../data/attributes';
import { CLASSES } from '../data/classes';
import { STAT_LABEL } from '../data/constants';
import { freeAttrPoints } from '../engine/GameEngine';
import { useGame } from '../state/gameStore';
import { ATTRIBUTES } from '../types';
import type { StatKey } from '../types';
import { fmtStat, SectionTitle } from './common';

const SHOWN: StatKey[] = ['atk', 'matk', 'maxHp', 'def', 'atkSpeed', 'moveSpeed', 'critChance', 'critMult', 'hpRegen'];

export function AttributesTab() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const [confirmReset, setConfirmReset] = useState(false);
  const { save, stats } = snap;
  const cls = CLASSES[save.classId];
  const free = freeAttrPoints(save);
  const spent = Object.values(save.attributes).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-2">
      {/* pontos livres */}
      <div className="g-inset p-3 flex items-center gap-3" style={free > 0 ? { boxShadow: 'inset 0 0 0 2px #f5c451, 0 0 14px rgba(245,196,81,.35)' } : undefined}>
        <div className="w-14 h-14 rounded-xl flex items-center justify-center text-[26px] font-bold border-[3px] border-[#0d0912]"
          style={{ background: free > 0 ? 'linear-gradient(#ffe08a,#d4931c)' : 'linear-gradient(#3b2d4a,#1f1729)', color: free > 0 ? '#3a2405' : '#b9a6cc' }}>
          {free}
        </div>
        <div className="flex-1">
          <div className="font-bold text-[16px]">{free > 0 ? 'Pontos para distribuir!' : 'Nenhum ponto livre'}</div>
          <div className="text-[12px] text-[#b9a6cc]">+{POINTS_PER_LEVEL} pontos a cada nível · {spent} já distribuídos</div>
        </div>
        <button className="g-btn g-gold g-sm" disabled={free <= 0} onClick={() => dispatch((e) => e.autoAllocate())} title="Distribui conforme a build recomendada da classe">
          ✨ Auto
        </button>
      </div>

      {/* atributos */}
      <div className="flex flex-col gap-1.5">
        {ATTRIBUTES.map((a) => {
          const info = ATTR_INFO[a];
          const val = save.attributes[a];
          const main = cls.mainAttr === a;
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
              <div className="flex flex-col gap-1">
                <button className="g-btn g-green g-sm px-2.5" disabled={free <= 0} onClick={() => dispatch((e) => e.allocate(a, 1))}>+1</button>
                <button className="g-btn g-dark g-sm px-2" disabled={free <= 0} onClick={() => dispatch((e) => e.allocate(a, 5))}>+5</button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-[#9d8ab3]">
        Atributo principal do {cls.name}: <b style={{ color: ATTR_INFO[cls.mainAttr].color }}>{ATTR_INFO[cls.mainAttr].label}</b> —
        cada ponto também aumenta o {cls.damageType === 'physical' ? 'ATQ' : 'ATQ Mág'} em {Math.round(MAIN_ATTR_DMG_PCT * 100)}%.
      </p>

      {/* resultado */}
      <SectionTitle>Status atual</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {SHOWN.map((k) => (
          <div key={k} className="g-inset flex justify-between px-2.5 py-1 text-[13px]">
            <span className="text-[#b9a6cc]">{STAT_LABEL[k]}</span><span className="font-bold">{fmtStat(k, stats[k])}</span>
          </div>
        ))}
      </div>

      <div className="mt-2">
        {confirmReset ? (
          <div className="flex gap-2">
            <button className="g-btn g-red flex-1" onClick={() => { dispatch((e) => e.resetAttributes()); setConfirmReset(false); }}>Sim, devolver os pontos</button>
            <button className="g-btn g-dark flex-1" onClick={() => setConfirmReset(false)}>Cancelar</button>
          </div>
        ) : (
          <button className="g-btn g-dark w-full" disabled={spent === 0} onClick={() => setConfirmReset(true)}>↺ Redistribuir pontos (grátis no protótipo)</button>
        )}
      </div>
    </div>
  );
}
