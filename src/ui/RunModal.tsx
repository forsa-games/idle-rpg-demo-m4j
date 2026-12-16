// =====================================================================
//  Tela de Viajar — aberta ao morrer, vencer o chefe, clicar em Viajar
//  (HUD) ou tecla M. Três partes:
//   1. Banner "Continuar" (ao morrer/vencer): para qual fase vai.
//   2. Dificuldade → Ato → Fase (1..10; a 10ª é só o chefe do ato): clicou, começou ali.
//   3. Barra de Idle (1 linha): o que fazer sozinho ao vencer / cair.
//  Sem checkpoints e sem custo: qualquer fase liberada pode ser farmada.
// =====================================================================
import { tipIf } from './Tooltip';
import { ArtIcon } from './artIcons';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { actDef, isActUnlocked, maxUnlockedAct, powerRisk, recommendedStage } from '../data/acts';
import { BIOME_BY_ID } from '../data/biomes';
import { AUTO_RESTART_DELAY } from '../data/constants';
import { ACTS_PER_DIFF, DIFFS, diffUnlocked, roman, stageCleared, stageIndex, stageInfo, stageLabel, STAGES_PER_ACT } from '../data/stages';
import { useGame } from '../state/gameStore';
import type { ActDef, AutoTarget } from '../types';
import { CLASSES } from '../data/classes';

const fmt = (n: number) => n.toLocaleString('pt-BR');
/** número curto: 12,3 mil · 4,5 mi */
const fmtK = (n: number) => (n >= 1e12 ? `${(n / 1e12).toFixed(1).replace('.', ',')} tri` : n >= 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} bi` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} mi` : n >= 1e4 ? `${(n / 1e3).toFixed(1).replace('.', ',')} mil` : fmt(n));
const rarePlus = (act: ActDef) => { const t = act.isActBoss ? act.drops.boss : act.drops.late; return t.rare + t.epic + t.legendary; };

const KIND_TEXT: Record<AutoTarget['kind'], string> = {
  next: '♾ Próxima fase',
  farm: '🔁 Farmar a mesma fase',
  retry: '🔁 Tentar a fase de novo',
  back: '↩ Voltar uma fase',
};

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-lg border-2 border-[var(--ui-line)] overflow-hidden">
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)}
          className={`px-1.5 py-1 text-[11px] font-bold whitespace-nowrap ${value === v ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950' : 'bg-[var(--ui-raise)] text-[var(--ui-text)] hover:bg-[var(--ui-raise)]'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function RunModal() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const [sel, setSel] = useState<{ diff: number; act: number } | null>(null);
  const { status, save } = snap;
  const base = CLASSES[save.classId].base;
  if (status === 'running') return null;

  const current = actDef(save.currentAct, snap.biome);
  const idle = save.settings.idle ?? { onBoss: 'advance', onDeath: 'back' };
  const maxG = maxUnlockedAct(save);
  const tgt = snap.autoTarget;
  const focusG = status === 'choosing' ? save.currentAct : tgt?.actId ?? save.currentAct;
  const fi = stageInfo(Math.min(maxG, focusG));
  const diff = sel?.diff ?? fi.diff;
  const actNo = sel?.act ?? fi.act;
  const actFirst = stageIndex(diff, actNo, 1);
  const actHead = actDef(actFirst);

  const head = status === 'dead'
    ? { icon: 'skull', title: 'Você caiu!', color: '#fb7185', sub: `em ${snap.progress.toFixed(0)}% da fase ${stageLabel(current.id)}` }
    : status === 'cleared'
      ? { icon: 'ranking', title: current.isActBoss ? 'Ato concluído!' : `Fase ${current.short} concluída!`, color: '#f5c451', sub: `${current.bossName} derrotado · ${stageLabel(current.id)}` }
      : { icon: 'map', title: 'Viajar', color: '#a5f3fc', sub: 'a run atual termina ao viajar' };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto py-3" style={{ background: 'radial-gradient(circle, rgba(10,5,15,.55), rgba(10,5,15,.9))' }}>
      <div role="dialog" aria-modal="true" aria-label={head.title} className="ui-panel ui-panel-gold p-4 w-[760px] max-w-[96vw] flex flex-col gap-3 ui-anim-in">
        {/* cabeçalho */}
        <div className="flex items-center gap-3">
          <div className="ui-float" style={{ filter: 'drop-shadow(0 3px 0 #000)' }}><ArtIcon name={head.icon} size={46} /></div>
          <div className="flex-1 min-w-0">
            <h2 className="text-[25px] font-black ui-shadow-text leading-tight" style={{ color: head.color }}>{head.title}</h2>
            <div className="text-[13px] text-[var(--ui-dim)]">{head.sub}</div>
          </div>
          <span className="ui-chip text-[14px] font-black text-amber-200 pl-2.5">🪙 {fmt(save.gold)}</span>
          {status === 'choosing' && save.run && <button className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => dispatch((e) => e.cancelRestart())} aria-label="Voltar à run" {...tipIf('Voltar à run')}>✕</button>}
        </div>

        {/* 1. banner de continuação */}
        {tgt && status !== 'choosing' && (
          <button onClick={() => dispatch((e) => e.autoRestart())}
            className="ui-btn ui-btn-primary w-full flex items-center gap-3 px-4 py-3 text-left">
            <span className="text-[30px] leading-none">▶</span>
            <span className="flex-1 min-w-0">
              <span className="block text-[22px] font-black leading-tight">
                {snap.autoRestartIn !== null ? `Continuar (${Math.ceil(snap.autoRestartIn)}s)` : 'Ir agora'}
              </span>
              <span className="block text-[13px] font-bold opacity-90">
                {KIND_TEXT[tgt.kind]}: {stageLabel(tgt.actId)} · {BIOME_BY_ID[actDef(tgt.actId).biome].icon} {BIOME_BY_ID[actDef(tgt.actId).biome].name}
              </span>
              {snap.autoRestartIn !== null && (
                <span className="block h-1.5 mt-1.5 rounded-full bg-black/30 overflow-hidden">
                  <span className="block h-full bg-white/80" style={{ width: `${(1 - snap.autoRestartIn / AUTO_RESTART_DELAY) * 100}%` }} />
                </span>
              )}
            </span>
          </button>
        )}

        {/* 2. dificuldade → ato → fase */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-1.5">
            {DIFFS.map((d) => {
              const open = diffUnlocked(save, d.id);
              return (
                <button key={d.id} disabled={!open} onClick={() => setSel({ diff: d.id, act: d.id === diff ? actNo : 1 })}
                  title={open ? '' : `Zere o ${DIFFS[d.id - 1]?.name} (Ato X, fase 10) para liberar`}
                  className={`ui-btn ui-btn-sm !py-1.5 font-black ${d.id === diff ? 'ui-btn-gold' : 'ui-btn-ghost'}`}
                  style={{ color: d.id === diff ? undefined : open ? d.color : undefined, opacity: open ? 1 : 0.5 }}>
                  {open ? '' : '🔒 '}{d.name}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-10 gap-1">
            {Array.from({ length: ACTS_PER_DIFF }, (_, i) => i + 1).map((n) => {
              const g1 = stageIndex(diff, n, 1), g10 = stageIndex(diff, n, STAGES_PER_ACT);
              const unlocked = isActUnlocked(save, g1);
              const done = stageCleared(save, g10);
              const a = actDef(g1);
              return (
                <button key={n} disabled={!unlocked} onClick={() => setSel({ diff, act: n })}
                  {...tipIf(`Ato ${roman(n)} — ${BIOME_BY_ID[a.biome].name}`)}
                  className={`ui-btn ui-btn-sm !px-0 flex flex-col items-center leading-tight py-1 ${n === actNo ? 'ui-btn-gold' : 'ui-btn-ghost'}`}
                  style={{ opacity: unlocked ? 1 : 0.45 }}>
                  <span className="text-[16px]">{unlocked ? BIOME_BY_ID[a.biome].icon : '🔒'}</span>
                  <span className="text-[11px] font-black">{roman(n)}{done ? ' ✔' : ''}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="ui-chip pl-2 font-bold">{BIOME_BY_ID[actHead.biome].icon} {BIOME_BY_ID[actHead.biome].name}</span>
            <span className="ui-chip pl-2 font-bold text-amber-200" {...tipIf('Ouro dos monstros em relação ao Fácil I-1')}>🪙 ×{fmtK(Math.round(actHead.goldMult))}</span>
            <span className="ui-chip pl-2 font-bold text-sky-200"><ArtIcon name="chest" size={15} /> Raro+ {Math.round(rarePlus(actHead))}% · chefe do ato {Math.round(rarePlus(actDef(stageIndex(diff, actNo, STAGES_PER_ACT))))}%</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: STAGES_PER_ACT }, (_, i) => i + 1).map((st) => {
              const g = stageIndex(diff, actNo, st);
              const a = actDef(g);
              const unlocked = isActUnlocked(save, g);
              const done = stageCleared(save, g);
              const rec = recommendedStage(a, base);
              const rk = powerRisk(snap.power, rec);
              const cur = g === save.currentAct;
              return (
                <button key={g} disabled={!unlocked} onClick={() => dispatch((e) => e.startRun(g))}
                  title={!unlocked ? 'Vença a fase anterior para liberar' : `Começar ${stageLabel(g)}`}
                  className="rounded-xl border flex flex-col items-center gap-0.5 pt-1.5 pb-1.5 transition-transform enabled:hover:-translate-y-0.5 enabled:hover:brightness-125"
                  style={{ borderColor: cur ? 'var(--ui-gold)' : a.isActBoss ? '#f06b6b88' : 'var(--ui-line)', background: unlocked ? (a.isActBoss ? 'rgba(240,107,107,.12)' : 'rgba(255,255,255,.06)') : 'rgba(0,0,0,.25)', opacity: unlocked ? 1 : 0.5 }}>
                  <span className="h-[26px] flex items-center" style={{ opacity: unlocked ? 1 : 0.5 }}>{a.isActBoss ? <ArtIcon name="skull" size={26} /> : done ? <ArtIcon name="crown" size={24} /> : <ArtIcon name="arenas" size={24} />}</span>
                  <span className="text-[14px] font-black">{a.isActBoss ? 'Chefe' : `Fase ${st}`}</span>
                  <span className="text-[11px] font-black text-amber-200" {...tipIf('Poder recomendado (grupos + chefe)')}><span className="inline-flex items-center gap-0.5"><ArtIcon name="power" size={12} />{fmtK(rec)}</span></span>
                  <span className="text-[10px] font-black px-1.5 rounded-full" style={{ color: rk.color, background: rk.color + '22' }}>{rk.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. barra de idle (1 linha) */}
        <div className="ui-card px-2 py-1.5 flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-[12px] font-black text-amber-200" {...tipIf('Ao vencer o chefe')}>👑</span>
          <Seg value={idle.onBoss} onChange={(v) => dispatch((e) => e.setIdle({ onBoss: v }))}
            options={[['advance', '♾ Avançar fases'], ['farm', '🔁 Farmar esta fase']]} />
          <span className="text-[12px] font-black text-rose-300 ml-1" {...tipIf('Ao cair')}>💀</span>
          <Seg value={idle.onDeath} onChange={(v) => dispatch((e) => e.setIdle({ onDeath: v }))}
            options={[['back', '↩ Voltar 1 fase'], ['retry', '🔁 Repetir a fase']]} />
          <button className={`ui-btn ui-btn-sm ml-auto ${save.settings.autoRun ? 'ui-btn-primary' : 'ui-btn-ghost'}`}
            onClick={() => dispatch((e) => e.setSettings({ autoRun: !save.settings.autoRun }))} {...tipIf('Continuar sozinho após cair ou vencer')}>
            Auto: {save.settings.autoRun ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
}
