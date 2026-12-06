import { useState } from 'react';
import { ACTS, actDef, actProgress, checkpointCost, isActUnlocked } from '../data/acts';
import { AUTO_RESTART_DELAY } from '../data/constants';
import { autoRestartTarget } from '../engine/GameEngine';
import { useGame } from '../state/gameStore';
import { CHECKPOINTS } from '../types';
import type { StartPoint } from '../types';

/** Aparece ao morrer, ao derrotar o boss ou ao clicar em Reiniciar: escolha de ato + ponto de partida. */
export function RunModal() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const { status, save } = snap;
  const current = actDef(save.currentAct);
  // após vencer, sugere o próximo ato se ele existir
  const suggested = status === 'cleared' && ACTS.some((a) => a.id === current.id + 1) ? current.id + 1 : current.id;
  const [sel, setSel] = useState<number | null>(null);
  if (status === 'running') return null;

  const actId = sel ?? suggested;
  const act = actDef(actId);
  const ap = actProgress(structuredClone(save), actId);
  const head = status === 'dead'
    ? { icon: '💀', title: 'Você caiu!', color: '#fb7185', sub: `Chegou a ${snap.progress.toFixed(1)}% do ${current.short}. Nível e equipamentos são mantidos — volte do início de graça ou pague para usar um checkpoint.` }
    : status === 'cleared'
      ? { icon: '🏆', title: 'Vitória!', color: '#f5c451', sub: `${current.bossName} derrotado. ${current.short} concluído!` }
      : { icon: '🧭', title: 'Escolha o ponto de partida', color: '#a5f3fc', sub: 'Escolha o ato e de onde a próxima run deve começar.' };
  const points: StartPoint[] = [0, ...CHECKPOINTS];

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center" style={{ background: 'radial-gradient(circle, rgba(10,5,15,.55), rgba(10,5,15,.88))' }}>
      <div className="g-panel g-panel-gold p-6 w-[620px] flex flex-col items-center gap-4 g-anim-in">
        <div className="text-[52px] leading-none g-float" style={{ filter: 'drop-shadow(0 4px 0 #000)' }}>{head.icon}</div>
        <h2 className="text-[32px] font-bold g-shadow-text text-center" style={{ color: head.color }}>{head.title}</h2>
        <p className="text-[15px] text-[#d8c9e8] text-center -mt-2">{head.sub}</p>

        {snap.autoRestartIn !== null && (() => {
          const tgt = autoRestartTarget(save, status);
          const a = actDef(tgt.actId);
          return (
            <div className="w-full g-inset p-3 flex flex-col gap-2" style={{ boxShadow: 'inset 0 0 0 2px #4ade80' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-300">♾ Recomeçando em {Math.ceil(snap.autoRestartIn)}s…</span>
                <span className="text-[13px] text-[#d8c9e8]">{a.short} · {tgt.start === 0 ? `${a.townName} (grátis)` : `${tgt.start}% (🪙 ${checkpointCost(a, tgt.start)})`}</span>
              </div>
              <div className="g-bar h-3"><div className="g-fill" style={{ width: `${(1 - snap.autoRestartIn / AUTO_RESTART_DELAY) * 100}%`, background: 'linear-gradient(#86efac,#15803d)', transition: 'none' }} /></div>
              <button className="g-btn g-dark g-sm self-center" onClick={() => dispatch((e) => e.setSettings({ autoRun: false }))}>⏸ Parar o automático</button>
            </div>
          );
        })()}

        {/* seletor de ato */}
        <div className="grid grid-cols-3 gap-2 w-full">
          {ACTS.map((a) => {
            const unlocked = isActUnlocked(save, a.id);
            const prog = save.acts[a.id];
            return (
              <button key={a.id} disabled={!unlocked} onClick={() => setSel(a.id)}
                className={`g-btn flex flex-col items-start gap-0.5 text-left px-3 py-2 ${a.id === actId ? 'g-gold' : 'g-dark'}`}>
                <span className="text-[15px]">{unlocked ? '🗺️' : '🔒'} {a.short}</span>
                <span className="text-[11px] font-normal opacity-90 whitespace-normal leading-tight">{a.name.split('— ')[1]}</span>
                <span className="text-[10px] font-normal opacity-80">
                  {unlocked ? `Nv ${a.levelRange[0]}–${a.levelRange[1]}${prog?.clears ? ' · ✔' : ''}` : `Vença o ${actDef(a.id - 1).short}`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-5 gap-2 w-full">
          {points.map((p) => {
            const unlocked = p === 0 || ap.checkpointsUnlocked.includes(p);
            const cost = checkpointCost(act, p);
            const afford = save.gold >= cost;
            return (
              <button key={p} disabled={!unlocked || !afford}
                title={!unlocked ? 'Checkpoint ainda não alcançado' : !afford ? `Faltam ${cost - save.gold} de ouro` : ''}
                className={`g-btn ${unlocked && afford ? (p === 0 ? 'g-green' : 'g-cyan') : 'g-dark'} flex flex-col items-center gap-1 py-2.5`}
                onClick={() => dispatch((e) => e.startRun(p, actId))}>
                <span className="text-[22px]">{p === 0 ? '🏠' : unlocked ? '💎' : '🔒'}</span>
                <span className="text-[13px] leading-tight">{p === 0 ? 'Início' : `${p}%`}</span>
                <span className={`text-[11px] leading-tight px-1.5 rounded ${p === 0 ? 'bg-emerald-900/50 text-emerald-200' : afford ? 'bg-black/25 text-amber-200' : 'bg-black/30 text-red-300'}`}>
                  {p === 0 ? 'Grátis' : `🪙 ${cost.toLocaleString('pt-BR')}`}
                </span>
              </button>
            );
          })}
        </div>
        <div className="text-[13px] text-amber-200 font-bold">Seu ouro: 🪙 {save.gold.toLocaleString('pt-BR')}</div>
        <p className="text-[12px] text-[#9d8ab3] text-center -mt-2">
          {act.short} começa em <b className="text-[#d8c9e8]">{act.townName}</b> (grátis). Checkpoints são liberados ao alcançá-los, mas <b className="text-[#d8c9e8]">recomeçar neles custa ouro</b> — quanto mais longe, mais caro. O ato só é concluído derrotando <b className="text-[#d8c9e8]">{act.bossName}</b>.
        </p>
        {status === 'choosing' && save.run && (
          <button className="g-btn g-dark" onClick={() => dispatch((e) => e.cancelRestart())}>Cancelar e continuar</button>
        )}
      </div>
    </div>
  );
}
