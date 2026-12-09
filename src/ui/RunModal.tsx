// =====================================================================
//  Tela de Viajar — aberta ao morrer, vencer o chefe, clicar em Viajar
//  (HUD) ou tecla M. Três partes:
//   1. Banner "Continuar" (ao morrer/vencer): para onde vai e quanto custa.
//   2. Escolha do Ato + 5 pontos de entrada: clicou, começou ali.
//   3. Barra de Idle (1 linha): o que fazer sozinho ao vencer / morrer.
//  O NÚMERO do ato define dificuldade e recompensa; cada ato tem um CENÁRIO fixo.
// =====================================================================
import { useState } from 'react';
import type { ReactNode } from 'react';
import { actDef, actLevelAt, checkpointCost, isActUnlocked, isPointUnlocked, maxUnlockedAct, roman, shownLevel, shownRange } from '../data/acts';
import { BIOME_BY_ID } from '../data/biomes';
import { AUTO_RESTART_DELAY } from '../data/constants';
import { useGame } from '../state/gameStore';
import { CHECKPOINTS } from '../types';
import type { ActDef, AutoTarget, PlayerSaveState, StartPoint } from '../types';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const ptLabel = (pct: number) => (pct === 0 ? 'Início' : `${pct}%`);
const where = (actId: number, pct: number) => `Ato ${roman(actId)} · ${ptLabel(pct)}`;
const POINTS: StartPoint[] = [0, ...CHECKPOINTS];

/** Risco do ponto: nível dos monstros comparado ao seu. */
function risk(save: PlayerSaveState, act: ActDef, pct: number) {
  const d = shownLevel(actLevelAt(act, pct)) - save.level;
  if (d <= -3) return { label: 'Tranquilo', color: '#4ade80' };
  if (d <= 2) return { label: 'Equilibrado', color: '#facc15' };
  if (d <= 6) return { label: 'Perigoso', color: '#fb923c' };
  return { label: 'Mortal', color: '#f87171' };
}
const bossRarePlus = (act: ActDef) => act.drops.boss.rare + act.drops.boss.epic + act.drops.boss.legendary;

const KIND_TEXT: Record<AutoTarget['kind'], string> = {
  next: '♾ Próximo ato',
  farm: '🔁 Farmar o mesmo ato',
  checkpoint: '↩ Último checkpoint',
  actStart: '🏠 Início do ato',
  fallback: '🪙 Sem ouro — ponto mais longe que dá pra pagar',
};

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-lg border-2 border-[#0d0912] overflow-hidden">
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)}
          className={`px-1.5 py-1 text-[11px] font-bold whitespace-nowrap ${value === v ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950' : 'bg-[#2e2040] text-[#d8c9e8] hover:bg-[#3b2d4a]'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function RunModal() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const [sel, setSel] = useState<number | null>(null);
  const { status, save } = snap;
  if (status === 'running') return null;

  const current = actDef(save.currentAct, snap.biome);
  const idle = save.settings.idle ?? { onBoss: 'advance', onDeath: 'actStart' };
  const maxAct = maxUnlockedAct(save);
  const tgt = snap.autoTarget;
  const actId = Math.min(maxAct, sel ?? (status === 'choosing' ? save.currentAct : tgt?.actId ?? save.currentAct));
  const act = actDef(actId);

  const head = status === 'dead'
    ? { icon: '💀', title: 'Você caiu!', color: '#fb7185', sub: `em ${snap.progress.toFixed(0)}% do ${current.short}` }
    : status === 'cleared'
      ? { icon: '🏆', title: `${current.short} concluído!`, color: '#f5c451', sub: `${current.bossName} derrotado` }
      : { icon: '🗺️', title: 'Viajar', color: '#a5f3fc', sub: 'a run atual termina ao viajar' };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto py-3" style={{ background: 'radial-gradient(circle, rgba(10,5,15,.55), rgba(10,5,15,.9))' }}>
      <div className="g-panel g-panel-gold p-4 w-[720px] max-w-[96vw] flex flex-col gap-3 g-anim-in">
        {/* cabeçalho */}
        <div className="flex items-center gap-3">
          <div className="text-[38px] leading-none g-float" style={{ filter: 'drop-shadow(0 3px 0 #000)' }}>{head.icon}</div>
          <div className="flex-1 min-w-0">
            <h2 className="text-[25px] font-black g-shadow-text leading-tight" style={{ color: head.color }}>{head.title}</h2>
            <div className="text-[13px] text-[#b9a6cc]">{head.sub}{status !== 'choosing' && <> · cenário: {BIOME_BY_ID[snap.biome].icon} {BIOME_BY_ID[snap.biome].name}</>}</div>
          </div>
          <span className="g-chip text-[14px] font-black text-amber-200 pl-2.5">🪙 {fmt(save.gold)}</span>
          {status === 'choosing' && save.run && <button className="g-btn g-red g-sm" onClick={() => dispatch((e) => e.cancelRestart())} title="Voltar à run">✕</button>}
        </div>

        {/* 1. banner de continuação */}
        {tgt && status !== 'choosing' && (
          <button onClick={() => dispatch((e) => e.autoRestart())}
            className="g-btn g-green w-full flex items-center gap-3 px-4 py-3 text-left">
            <span className="text-[30px] leading-none">▶</span>
            <span className="flex-1 min-w-0">
              <span className="block text-[22px] font-black leading-tight">
                {snap.autoRestartIn !== null ? `Continuar (${Math.ceil(snap.autoRestartIn)}s)` : 'Ir agora'}
              </span>
              <span className="block text-[13px] font-bold opacity-90">
                {KIND_TEXT[tgt.kind]}: {where(tgt.actId, tgt.start)} · {BIOME_BY_ID[actDef(tgt.actId).biome].icon} {BIOME_BY_ID[actDef(tgt.actId).biome].name} · Nv {shownLevel(actLevelAt(actDef(tgt.actId), tgt.start))}
              </span>
              {snap.autoRestartIn !== null && (
                <span className="block h-1.5 mt-1.5 rounded-full bg-black/30 overflow-hidden">
                  <span className="block h-full bg-white/80" style={{ width: `${(1 - snap.autoRestartIn / AUTO_RESTART_DELAY) * 100}%` }} />
                </span>
              )}
            </span>
            <span className="text-[16px] font-black px-2.5 py-1 rounded-lg bg-black/25">{tgt.cost ? `🪙 ${fmt(tgt.cost)}` : 'Grátis'}</span>
          </button>
        )}

        {/* 2. escolha do ato + pontos de entrada */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto g-scroll pb-1">
            {Array.from({ length: maxAct + 1 }, (_, i) => i + 1).map((n) => {
              const unlocked = isActUnlocked(save, n);
              const done = (save.acts[n]?.clears ?? 0) > 0;
              const a = actDef(n);
              return (
                <button key={n} disabled={!unlocked} onClick={() => setSel(n)}
                  className={`g-btn g-sm shrink-0 flex flex-col items-center leading-tight px-3 py-1.5 ${n === actId ? 'g-gold' : 'g-dark'}`}>
                  <span className="text-[15px]">{unlocked ? BIOME_BY_ID[a.biome].icon + ' ' : '🔒 '}Ato {roman(n)}{done ? ' ✔' : ''}</span>
                  <span className="text-[10px] opacity-85">Nv {shownRange(a)[0]}–{shownRange(a)[1]}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="g-chip pl-2 font-bold">{BIOME_BY_ID[act.biome].icon} {BIOME_BY_ID[act.biome].name}</span>
            <span className="g-chip pl-2 font-bold">👹 Nv {shownRange(act)[0]}–{shownRange(act)[1]}</span>
            <span className="g-chip pl-2 font-bold text-amber-200">👑 chefe: recompensa ×{Math.round(act.bossPower.reward)}</span>
            <span className="g-chip pl-2 font-bold text-sky-200">💎 Raro+ no chefe {Math.round(bossRarePlus(act))}%</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {POINTS.map((p) => {
              const unlocked = isPointUnlocked(save, actId, p);
              const cost = checkpointCost(act, p, save);
              const afford = save.gold >= cost;
              const canGo = unlocked && afford;
              const rk = risk(save, act, p);
              return (
                <button key={p} disabled={!canGo} onClick={() => dispatch((e) => e.startRun(p, actId))}
                  title={!unlocked ? 'Ainda não alcançado' : !afford ? `Faltam ${fmt(cost - save.gold)} de ouro` : 'Começar aqui'}
                  className="rounded-xl border-[3px] border-[#0d0912] flex flex-col items-center gap-0.5 pt-2 pb-2 transition-transform enabled:hover:-translate-y-0.5 enabled:hover:brightness-125"
                  style={{ background: canGo ? 'linear-gradient(#3b2d4a,#1f1729)' : '#161020', opacity: unlocked ? 1 : 0.5 }}>
                  <span className="text-[24px]">{p === 0 ? '🏠' : unlocked ? '💎' : '🔒'}</span>
                  <span className="text-[15px] font-black">{ptLabel(p)}</span>
                  <span className="text-[11px] font-bold text-[#b9a6cc]">Nv {shownLevel(actLevelAt(act, p))}</span>
                  <span className="text-[10px] font-black px-1.5 rounded-full" style={{ color: rk.color, background: rk.color + '22' }}>{rk.label}</span>
                  <span className={`text-[12px] font-black mt-0.5 ${!unlocked ? 'text-[#7d6a92]' : cost === 0 ? 'text-emerald-300' : afford ? 'text-amber-200' : 'text-red-300'}`}>
                    {!unlocked ? 'não alcançado' : cost === 0 ? 'Grátis' : `🪙 ${fmt(cost)}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. barra de idle (1 linha) */}
        <div className="g-inset px-2 py-1.5 flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-[12px] font-black text-amber-200" title="Ao vencer o chefe">👑</span>
          <Seg value={idle.onBoss} onChange={(v) => dispatch((e) => e.setIdle({ onBoss: v }))}
            options={[['advance', '♾ Avançar atos'], ['farm', '🔁 Farmar este ato']]} />
          <span className="text-[12px] font-black text-rose-300 ml-1" title="Ao morrer">💀</span>
          <Seg value={idle.onDeath} onChange={(v) => dispatch((e) => e.setIdle({ onDeath: v }))}
            options={[['actStart', '🏠 Início do ato'], ['checkpoint', '↩ Último checkpoint']]} />
          <button className={`g-btn g-sm ml-auto ${save.settings.autoRun ? 'g-green' : 'g-dark'}`}
            onClick={() => dispatch((e) => e.setSettings({ autoRun: !save.settings.autoRun }))} title="Continuar sozinho após morrer ou vencer">
            Auto: {save.settings.autoRun ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
}
