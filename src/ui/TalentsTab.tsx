// Árvore de talentos: 3 ramos lado a lado, nós com ranks, linhas de pré-requisito
// e estados bloqueado / disponível / em progresso / completo.
import { useState } from 'react';
import {
  branchPoints, BRANCHES, freeTalentPoints, hasSupreme, isInfinite, reqRank, SUPREME, SUPREME_LEVEL, supremeAvailable, TALENT_BY_ID,
  talentPointsEarned, talentPointsSpent, talentRank, talentState, TALENTS, TREE_POINTS,
} from '../data/talents';
import type { TalentDef, TalentState } from '../data/talents';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { TipBox, tip } from './Tooltip';

const W = 138;               // largura de um ramo
const COL_X = [24, 69, 114]; // centro de cada coluna
const ROW_Y = (tier: number) => 26 + tier * 62;
const NODE = 40;
const H = ROW_Y(5) + 36;

function TalentTip({ t }: { t: TalentDef }) {
  const save = useGame((s) => s.snap!.save);
  const r = talentRank(save, t.id);
  const st = talentState(save, t);
  const br = BRANCHES.find((b) => b.id === t.branch)!;
  const parent = t.req ? TALENT_BY_ID[t.req] : null;
  const inf = isInfinite(t);
  return (
    <TipBox color={t.keystone ? '#f5c451' : br.color} width={250}>
      <div className="flex items-center gap-2">
        <span className="text-[22px]">{t.icon}</span>
        <div>
          <div className="font-black text-[16px] leading-tight">{t.name}</div>
          <div className="text-[11px] font-bold" style={{ color: br.color }}>{br.name}{t.keystone ? ' · ★ Keystone' : ''}{inf ? ' · ♾ Maestria' : ''} · {r}/{inf ? '∞' : t.max}</div>
        </div>
      </div>
      <div className="h-px bg-white/10" />
      <div className="text-[12px]"><span className="g-label">Atual: </span>{r > 0 ? <b className="text-emerald-300">{t.desc(r * t.per)}</b> : <span className="text-[#9d8ab3]">nenhum</span>}</div>
      {r < t.max && <div className="text-[12px]"><span className="g-label">Próximo: </span><b className="text-amber-200">{t.desc((r + 1) * t.per)}</b></div>}
      {!inf && t.max > 1 && r + 1 < t.max && <div className="text-[12px]"><span className="g-label">No máximo ({t.max}/{t.max}): </span><b className="text-[#e9dcf5]">{t.desc(t.max * t.per)}</b></div>}
      {st === 'locked' && parent && (
        <div className="text-[12px] font-black text-red-300">🔒 Requer {parent.name} {reqRank(t)}/{parent.max}{inf ? ' (keystone do ramo)' : ''}</div>
      )}
      {st === 'maxed' && <div className="text-[12px] font-black text-amber-300">★ Completo</div>}
      {st !== 'locked' && st !== 'maxed' && (
        <div className="text-[10px] text-[#9d8ab3]">{freeTalentPoints(save) > 0 ? (inf ? 'Clique: +1 · Shift+clique: +10 · Ctrl+clique: todos os pontos livres' : 'Clique para aprender +1') : 'Sem pontos livres'}</div>
      )}
    </TipBox>
  );
}

const NODE_STYLE: Record<TalentState, (color: string, canBuy: boolean) => React.CSSProperties> = {
  locked: () => ({ background: '#1a1225', borderColor: '#0d0912', filter: 'grayscale(1) brightness(.55)' }),
  available: (_c, canBuy) => ({ background: 'linear-gradient(#3b2d4a,#1f1729)', borderColor: canBuy ? '#f5c451' : '#4d3569', boxShadow: canBuy ? '0 0 10px rgba(245,196,81,.55)' : 'none' }),
  partial: (c) => ({ background: `linear-gradient(${c}55, #1f1729)`, borderColor: c, boxShadow: `0 0 8px ${c}66` }),
  maxed: () => ({ background: 'linear-gradient(#ffe08a,#d4931c)', borderColor: '#fff3c4', boxShadow: '0 0 12px rgba(245,196,81,.7)' }),
};

function Branch({ save, branch }: { save: PlayerSaveState; branch: (typeof BRANCHES)[number] }) {
  const dispatch = useGame((s) => s.dispatch);
  const nodes = TALENTS.filter((t) => t.branch === branch.id);
  const free = freeTalentPoints(save);
  const spent = nodes.filter((t) => !isInfinite(t)).reduce((a, t) => a + talentRank(save, t.id), 0);
  const mastery = nodes.filter(isInfinite).reduce((a, t) => a + talentRank(save, t.id), 0);
  return (
    <div className="g-inset flex flex-col items-center pt-1.5" style={{ width: W, boxShadow: `inset 0 3px 0 ${branch.color}` }}>
      <div className="font-black text-[13px] flex items-center gap-1" style={{ color: branch.color }}>{branch.icon} {branch.name}</div>
      <div className="text-[10px] text-[#9d8ab3] font-bold">{spent}/{branchPoints(branch.id)} pontos{mastery > 0 ? ` · ♾ ${mastery}` : ''}</div>
      <div className="relative" style={{ width: W, height: H }}>
        {/* linhas de pré-requisito */}
        <svg className="absolute inset-0" width={W} height={H}>
          {nodes.filter((t) => t.req).map((t) => {
            const p = TALENT_BY_ID[t.req!];
            const on = talentRank(save, p.id) >= reqRank(t);
            return (
              <line key={t.id} x1={COL_X[p.col]} y1={ROW_Y(p.tier)} x2={COL_X[t.col]} y2={ROW_Y(t.tier)}
                stroke={on ? branch.color : '#3b2d4a'} strokeWidth={on ? 4 : 3} strokeDasharray={on ? undefined : '5 4'} strokeLinecap="round" />
            );
          })}
        </svg>
        {nodes.map((t) => {
          const st = talentState(save, t);
          const r = talentRank(save, t.id);
          const canBuy = free > 0 && (st === 'available' || st === 'partial');
          const size = t.keystone ? NODE + 6 : NODE;
          return (
            <button key={t.id} aria-disabled={!canBuy}
              onClick={(ev) => { if (canBuy) dispatch((e) => e.learnTalent(t.id, isInfinite(t) ? (ev.ctrlKey || ev.metaKey ? Infinity : ev.shiftKey ? 10 : 1) : 1)); }}
              {...tip(() => <TalentTip t={t} />)}
              className={`absolute flex items-center justify-center border-[3px] transition-transform ${canBuy ? 'hover:scale-110 cursor-pointer' : 'cursor-default'}`}
              style={{
                left: COL_X[t.col] - size / 2, top: ROW_Y(t.tier) - size / 2, width: size, height: size,
                borderRadius: t.keystone ? 14 : 10, transform: t.keystone ? 'rotate(45deg)' : undefined,
                ...NODE_STYLE[st](branch.color, canBuy),
              }}>
              <span className="text-[20px]" style={{ transform: t.keystone ? 'rotate(-45deg)' : undefined, filter: 'drop-shadow(0 2px 0 rgba(0,0,0,.6))' }}>{t.icon}</span>
              <span className="absolute text-[10px] font-black px-1 rounded border-2 border-[#0d0912] leading-[13px]"
                style={{
                  bottom: t.keystone ? undefined : -9, top: t.keystone ? -10 : undefined, right: t.keystone ? -10 : undefined,
                  transform: t.keystone ? 'rotate(-45deg)' : undefined,
                  background: st === 'maxed' ? '#fbbf24' : r > 0 ? branch.color : '#2e2040', color: st === 'maxed' || r > 0 ? '#1a1005' : '#b9a6cc',
                }}>
                {isInfinite(t) ? r : `${r}/${t.max}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Ascensão Suprema — nó especial do nível 100 (1 Ponto Supremo, separado dos 99 da árvore). */
const pctTxt = (v: number) => `${Math.round(v * 100)}%`;
function SupremeEffects() {
  return (
    <div className="flex flex-col gap-1 text-[12px]">
      <div><b className="text-rose-300">⚔️ Ataque Duplo:</b> {pctTxt(SUPREME.doubleHit)} de chance de o ataque acertar 2 vezes.</div>
      <div><b className="text-sky-300">🛡️ Resiliência:</b> abaixo de {pctTxt(SUPREME.lowHpThreshold)} de vida, −{pctTxt(SUPREME.lowHpDmgTaken)} de dano recebido e +{pctTxt(SUPREME.lowHpRegen)} de regeneração.</div>
      <div><b className="text-amber-300">👑 Fortuna:</b> {pctTxt(SUPREME.rarityUp)} de chance de um item dropado subir +1 raridade (exceto Lendário), +{pctTxt(SUPREME.goldBonus)} de ouro e +{pctTxt(SUPREME.salvageBonus)} de materiais ao quebrar na forja.</div>
    </div>
  );
}

function SupremeCard() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const owned = hasSupreme(save);
  const ready = supremeAvailable(save);
  const locked = !owned && !ready;
  return (
    <div className="g-inset p-2.5 flex items-center gap-3"
      style={{ boxShadow: owned ? 'inset 0 0 0 2px #fde047, 0 0 18px rgba(253,224,71,.45)' : ready ? 'inset 0 0 0 2px #fde047, 0 0 14px rgba(253,224,71,.3)' : undefined }}
      {...tip(() => (
        <TipBox color="#fde047" width={290}>
          <div className="font-black text-[16px] text-amber-200">👑 Ascensão Suprema · {owned ? '1/1' : '0/1'}</div>
          <div className="text-[11px] text-[#b9a6cc]">Nó especial do nível {SUPREME_LEVEL}. Custa o Ponto Supremo (não usa os 99 pontos da árvore).</div>
          <div className="h-px bg-white/10" />
          <SupremeEffects />
          {locked && <div className="text-[12px] font-black text-red-300">🔒 Requer nível {SUPREME_LEVEL} (você está no {save.level})</div>}
        </TipBox>
      ))}>
      <button aria-disabled={!ready} onClick={() => { if (ready) dispatch((e) => e.learnSupreme()); }}
        className={`w-14 h-14 shrink-0 rotate-45 rounded-xl border-[3px] flex items-center justify-center transition-transform ${ready ? 'hover:scale-110 cursor-pointer' : ''}`}
        style={{
          borderColor: owned || ready ? '#fff3c4' : '#0d0912',
          background: owned ? 'linear-gradient(#fef08a,#ca8a04)' : ready ? 'linear-gradient(#5b4a1a,#1f1729)' : '#1a1225',
          boxShadow: ready ? '0 0 16px rgba(253,224,71,.7)' : undefined,
          filter: locked ? 'grayscale(1) brightness(.6)' : undefined,
        }}>
        <span className="-rotate-45 text-[26px]" style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,.6))' }}>👑</span>
      </button>
      <div className="flex-1 min-w-0">
        <div className="font-black text-[15px] text-amber-200">Ascensão Suprema <span className="text-[12px] text-[#b9a6cc]">· nível {SUPREME_LEVEL}</span></div>
        <div className="text-[11px] text-[#d8c9e8] leading-snug">⚔️ Ataque Duplo · 🛡️ Resiliência · 👑 Fortuna</div>
        <div className={`text-[11px] font-black ${owned ? 'text-emerald-300' : ready ? 'text-amber-300' : 'text-[#9d8ab3]'}`}>
          {owned ? '★ Ativa' : ready ? 'Ponto Supremo disponível — clique no 👑!' : `🔒 Falta${SUPREME_LEVEL - save.level === 1 ? '' : 'm'} ${SUPREME_LEVEL - save.level} níve${SUPREME_LEVEL - save.level === 1 ? 'l' : 'is'}`}
        </div>
      </div>
    </div>
  );
}

export function TalentsTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const [confirm, setConfirm] = useState(false);
  const free = freeTalentPoints(save);
  const spent = talentPointsSpent(save);
  const treeSpent = TALENTS.filter((t) => !isInfinite(t)).reduce((a, t) => a + talentRank(save, t.id), 0);
  const active = TALENTS.filter((t) => talentRank(save, t.id) > 0);

  return (
    <div className="flex flex-col gap-2">
      <div className="g-inset p-2.5 flex items-center gap-3" style={free > 0 ? { boxShadow: 'inset 0 0 0 2px #f5c451, 0 0 14px rgba(245,196,81,.35)' } : undefined}>
        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-[22px] font-bold border-[3px] border-[#0d0912] shrink-0"
          style={{ background: free > 0 ? 'linear-gradient(#ffe08a,#d4931c)' : 'linear-gradient(#3b2d4a,#1f1729)', color: free > 0 ? '#3a2405' : '#b9a6cc' }}>
          {free}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-[15px]">{free > 0 ? 'Pontos de talento livres!' : 'Nenhum ponto livre'}</div>
          <div className="text-[11px] text-[#b9a6cc]">1 ponto por nível · {talentPointsEarned(save)} ganhos · {spent} gastos · árvore {Math.min(treeSpent, TREE_POINTS)}/{TREE_POINTS} · nível {SUPREME_LEVEL} = 👑 Ponto Supremo · depois, ♾ Maestrias sem limite</div>
        </div>
        {confirm ? (
          <div className="flex flex-col gap-1 items-end">
            <span className="text-[10px] text-red-200 font-bold">Devolver {spent} pontos?</span>
            <div className="flex gap-1">
              <button className="g-btn g-red g-sm" onClick={() => { dispatch((e) => e.resetTalents()); setConfirm(false); }}>Sim</button>
              <button className="g-btn g-dark g-sm" onClick={() => setConfirm(false)}>Não</button>
            </div>
          </div>
        ) : (
          <button className="g-btn g-dark g-sm" disabled={spent === 0} onClick={() => setConfirm(true)} title="Devolve todos os pontos (grátis)">↺ Resetar Talentos</button>
        )}
      </div>

      <SupremeCard />

      <div className="flex justify-between gap-1">
        {BRANCHES.map((b) => <Branch key={b.id} save={save} branch={b} />)}
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[#9d8ab3] justify-center">
        <span>♾ maestria (sem limite)</span><span>🔒 bloqueado</span><span className="text-amber-300">◻ disponível</span><span>▣ em progresso</span><span className="text-amber-300">★ completo</span><span>◆ keystone</span>
      </div>


      {active.length > 0 && (
        <div className="g-inset p-2 flex flex-col gap-0.5">
          <div className="g-label mb-0.5">Bônus ativos</div>
          {active.map((t) => (
            <div key={t.id} className="text-[12px] flex gap-1.5"><span>{t.icon}</span><b className="text-[#f1eaf7]">{t.name}</b><span className="text-emerald-300">{t.desc(talentRank(save, t.id) * t.per)}</span></div>
          ))}
        </div>
      )}
    </div>
  );
}
