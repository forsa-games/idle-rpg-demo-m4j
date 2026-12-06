import { useState } from 'react';
import { ACTS, actDef, checkpointCost, isActUnlocked, isPointUnlocked } from '../data/acts';
import { AUTO_RESTART_DELAY } from '../data/constants';
import { autoRestartTarget } from '../engine/GameEngine';
import { useGame } from '../state/gameStore';
import { CHECKPOINTS } from '../types';
import type { StartPoint } from '../types';

const pointLabel = (actId: number, start: StartPoint) => `${actDef(actId).short} · ${start === 0 ? 'Início' : `${start}%`}`;

/**
 * Aparece ao morrer, terminar o mapa ou clicar em Viajar (botão, barra da jornada ou tecla M).
 * Regra: voltar ao Ato I (início) é grátis; qualquer outro ponto custa ouro.
 * A ⭐ define o "ponto de retorno" usado automaticamente ao morrer/terminar (modo correr sem parar).
 */
export function RunModal() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const [sel, setSel] = useState<number | null>(null);
  const { status, save } = snap;
  if (status === 'running') return null;

  const current = actDef(save.currentAct);
  const respawn = save.settings.respawn ?? { actId: 1, start: 0 };
  const actId = sel ?? (isActUnlocked(save, respawn.actId) ? respawn.actId : 1);
  const act = actDef(actId);
  const head = status === 'dead'
    ? { icon: '💀', title: 'Você caiu!', color: '#fb7185', sub: `Chegou a ${snap.progress.toFixed(1)}% do ${current.short}. Voltar ao Ato I é grátis; para começar mais longe, pague em ouro.` }
    : status === 'cleared'
      ? { icon: '🏆', title: 'Mapa concluído!', color: '#f5c451', sub: `${current.bossName} derrotado! Você volta ao Ato I de graça — ou pague para seguir adiante.` }
      : { icon: '🗺️', title: 'Para onde viajar?', color: '#a5f3fc', sub: 'Escolha qualquer ponto que você já alcançou. Ato I (início) é grátis; os outros custam ouro. A run atual é encerrada ao viajar.' };
  const points: StartPoint[] = [0, ...CHECKPOINTS];
  const respawnCost = checkpointCost(actDef(respawn.actId), respawn.start);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto py-4" style={{ background: 'radial-gradient(circle, rgba(10,5,15,.55), rgba(10,5,15,.88))' }}>
      <div className="g-panel g-panel-gold p-5 w-[640px] flex flex-col items-center gap-3 g-anim-in">
        <div className="text-[46px] leading-none g-float" style={{ filter: 'drop-shadow(0 4px 0 #000)' }}>{head.icon}</div>
        <h2 className="text-[30px] font-black g-shadow-text text-center" style={{ color: head.color }}>{head.title}</h2>
        <p className="text-[15px] text-[#d8c9e8] text-center -mt-1">{head.sub}</p>

        {/* contagem do modo correr sem parar */}
        {snap.autoRestartIn !== null && (() => {
          const tgt = autoRestartTarget(save);
          const cost = checkpointCost(actDef(tgt.actId), tgt.start);
          return (
            <div className="w-full g-inset p-3 flex flex-col gap-2" style={{ boxShadow: 'inset 0 0 0 2px #4ade80' }}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-black text-emerald-300">♾ Voltando em {Math.ceil(snap.autoRestartIn)}s…</span>
                <span className="text-[13px] text-[#d8c9e8]">
                  {pointLabel(tgt.actId, tgt.start)} {cost ? `(🪙 ${cost.toLocaleString('pt-BR')})` : '(grátis)'}
                  {tgt.fallback && <span className="text-red-300"> — sem ouro para o ponto de retorno</span>}
                </span>
              </div>
              <div className="g-bar h-3"><div className="g-fill" style={{ width: `${(1 - snap.autoRestartIn / AUTO_RESTART_DELAY) * 100}%`, background: 'linear-gradient(#86efac,#15803d)', transition: 'none' }} /></div>
              <button className="g-btn g-dark g-sm self-center" onClick={() => dispatch((e) => e.setSettings({ autoRun: false }))}>⏸ Parar o automático</button>
            </div>
          );
        })()}

        {/* ponto de retorno */}
        <div className="w-full g-inset px-3 py-2 flex items-center justify-between gap-2 text-[14px]">
          <span>⭐ Ponto de retorno: <b className="text-amber-300">{pointLabel(respawn.actId, respawn.start)}</b> <span className="text-[#b9a6cc]">{respawnCost ? `(🪙 ${respawnCost.toLocaleString('pt-BR')} por volta)` : '(grátis)'}</span></span>
          <span className="text-[11px] text-[#9d8ab3]">toque na ⭐ de um ponto p/ mudar</span>
        </div>

        {/* seletor de ato */}
        <div className="grid grid-cols-3 gap-2 w-full">
          {ACTS.map((a) => {
            const unlocked = isActUnlocked(save, a.id);
            const prog = save.acts[a.id];
            return (
              <button key={a.id} disabled={!unlocked} onClick={() => setSel(a.id)}
                className={`g-btn flex flex-col items-start gap-0.5 text-left px-3 py-2 ${a.id === actId ? 'g-gold' : 'g-dark'}`}>
                <span className="text-[15px]">{unlocked ? '🗺️' : '🔒'} {a.short}</span>
                <span className="text-[11px] font-semibold opacity-90 whitespace-normal leading-tight">{a.name.split('— ')[1]}</span>
                <span className="text-[10px] font-semibold opacity-80">
                  {unlocked ? `Nv ${a.levelRange[0]}–${a.levelRange[1]}${prog?.clears ? ' · ✔' : ''}` : `Vença o ${actDef(a.id - 1).short}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* pontos do ato selecionado */}
        <div className="grid grid-cols-5 gap-2 w-full">
          {points.map((p) => {
            const unlocked = isPointUnlocked(save, actId, p);
            const cost = checkpointCost(act, p);
            const afford = save.gold >= cost;
            const isRespawn = respawn.actId === actId && respawn.start === p;
            return (
              <div key={p} className="relative">
                <button disabled={!unlocked || !afford}
                  title={!unlocked ? 'Ainda não alcançado' : !afford ? `Faltam ${(cost - save.gold).toLocaleString('pt-BR')} de ouro` : 'Começar aqui agora'}
                  className={`g-btn w-full ${unlocked && afford ? (cost === 0 ? 'g-green' : 'g-cyan') : 'g-dark'} flex flex-col items-center gap-1 py-2.5`}
                  onClick={() => dispatch((e) => e.startRun(p, actId))}>
                  <span className="text-[22px]">{p === 0 ? '🏠' : unlocked ? '💎' : '🔒'}</span>
                  <span className="text-[13px] leading-tight">{p === 0 ? 'Início' : `${p}%`}</span>
                  <span className={`text-[11px] leading-tight px-1.5 rounded ${cost === 0 ? 'bg-emerald-900/50 text-emerald-200' : afford ? 'bg-black/25 text-amber-200' : 'bg-black/30 text-red-300'}`}>
                    {cost === 0 ? 'Grátis' : `🪙 ${cost.toLocaleString('pt-BR')}`}
                  </span>
                </button>
                {unlocked && (
                  <button title={isRespawn ? 'Este é o seu ponto de retorno' : 'Definir como ponto de retorno'}
                    onClick={() => dispatch((e) => e.setRespawn(actId, p))}
                    className={`absolute -top-2 -right-2 w-7 h-7 rounded-full border-2 border-[#0d0912] text-[14px] flex items-center justify-center shadow-[0_2px_0_#0d0912] transition-transform hover:scale-110 ${isRespawn ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c]' : 'bg-[#2e2040] grayscale opacity-80 hover:opacity-100 hover:grayscale-0'}`}>
                    ⭐
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-[14px] text-amber-200 font-black">Seu ouro: 🪙 {save.gold.toLocaleString('pt-BR')}</div>
        <p className="text-[12px] text-[#9d8ab3] text-center -mt-1">
          Checkpoints são liberados ao alcançá-los. O preço cresce quanto mais longe na jornada (Ato I → Ato III).
          {' '}{act.short} termina ao derrotar <b className="text-[#d8c9e8]">{act.bossName}</b>.
        </p>
        {status === 'choosing' && save.run && (
          <button className="g-btn g-dark" onClick={() => dispatch((e) => e.cancelRestart())}>Cancelar e continuar</button>
        )}
      </div>
    </div>
  );
}
