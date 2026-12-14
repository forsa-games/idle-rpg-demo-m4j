// Perks (v21): núcleos por marcos · 4 slots de combate · passivas sem slot · Despertares infinitos.
// Fluxo: "+1" aprende/sobe (perk de combate novo já entra num slot livre). Para trocar um perk de slot,
// clique em "Equipar" no perk e depois no slot que ele deve ocupar.
import { useState } from 'react';
import {
  actsCleared, awakenTier, COMBAT_PERKS, COMBAT_SLOTS, CORE_LEVEL_STEP, CORES_PER_ACT, CORES_PER_PROMO, freeTalentPoints, isEquipped,
  nextCoreMilestones, openCombatSlots, PASSIVE_PERKS, perkRank, perkUnlocked, perkValues, rankCost, roman, talentPointsEarned, unlockText,
} from '../data/talents';
import type { PerkDef } from '../data/talents';
import { globalActLabel } from '../data/stages';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { SectionTitle } from './common';
import { TipBox, tip } from './Tooltip';

const AWAKEN_COLORS = ['#a99bbd', '#7dd3fc', '#c4b5fd', '#f9a8d4', '#fde68a', '#fca5a5'];
const awakenColor = (t: number) => AWAKEN_COLORS[Math.min(t, AWAKEN_COLORS.length - 1)];

function AwakenBadge({ r }: { r: number }) {
  const t = awakenTier(r);
  if (!t) return null;
  return <span className="px-1.5 rounded text-[10px] font-black" style={{ color: awakenColor(t), background: `${awakenColor(t)}22` }} title={`Despertar ${roman(t)}: todos os efeitos +${t * 25}%`}>✦ {roman(t)}</span>;
}

/** Barra até o próximo Despertar (ranks 0→5, 5→10…). */
function AwakenBar({ r }: { r: number }) {
  const into = r % 5;
  const t = awakenTier(r);
  return (
    <div className="flex items-center gap-1.5" title={`Despertar ${roman(t + 1)} no rank ${(t + 1) * 5}`}>
      <div className="flex gap-0.5">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="w-2.5 h-1.5 rounded-sm" style={{ background: i < into ? awakenColor(t + 1) : 'rgba(255,255,255,.1)' }} />)}</div>
      <span className="text-[10px] text-[var(--ui-dim)]">✦ {roman(t + 1)} no rank {(t + 1) * 5}</span>
    </div>
  );
}

function PerkTip({ p, save }: { p: PerkDef; save: PlayerSaveState }) {
  const r = perkRank(save, p.id);
  const ok = perkUnlocked(save, p);
  const t = awakenTier(r);
  const next = (t + 1) * 5;
  const extra = p.awaken ? Object.entries(p.awaken) : [];
  return (
    <TipBox color={p.color} width={300}>
      <div className="flex items-center gap-2">
        <span className="text-[22px]">{p.icon}</span>
        <div>
          <div className="font-black text-[15px] leading-tight">{p.name}</div>
          <div className="text-[11px] font-bold" style={{ color: p.color }}>{p.kind === 'combat' ? 'Combate (slot)' : 'Passiva (sempre ativa)'} · Rank {r}{t ? ` · Despertar ${roman(t)}` : ''}</div>
        </div>
      </div>
      <div className="text-[11px] text-[var(--ui-dim)]">{p.flavor}</div>
      {!ok && <div className="text-[11px] font-bold text-red-300">🔒 Requer {unlockText(p.unlock)}</div>}
      <div className="h-px bg-white/10" />
      <div className="text-[12px]"><span className="ui-label">Agora: </span>{r > 0 ? <b className="text-emerald-300">{p.desc(perkValues(p, r), save)}</b> : <span className="text-[var(--ui-dim)]">não aprendido</span>}</div>
      <div className="text-[12px]"><span className="ui-label">Rank {r + 1} ({rankCost(r)} núcleo{rankCost(r) > 1 ? 's' : ''}): </span><b className="text-amber-200">{p.desc(perkValues(p, r + 1), save)}</b></div>
      <div className="h-px bg-white/10" />
      <div className="text-[11px] text-[var(--ui-dim)] leading-snug">
        <b style={{ color: awakenColor(t + 1) }}>Despertar {roman(t + 1)}</b> no rank {next}: todos os efeitos +{(t + 1) * 25}% (em vez de +{t * 25}%)
        {extra.map(([k, txt]) => <div key={k} className={Number(k) <= t ? 'text-emerald-300' : ''}>✦ {roman(Number(k))}: {txt}</div>)}
      </div>
    </TipBox>
  );
}

function CombatSlots({ sel, setSel }: { sel: string | null; setSel: (s: string | null) => void }) {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const open = openCombatSlots(save);
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {COMBAT_SLOTS.map((u, i) => {
        const locked = i >= open;
        const p = COMBAT_PERKS.find((x) => x.id === save.perks.slots[i]);
        const target = !!sel && !locked;
        const r = p ? perkRank(save, p.id) : 0;
        return (
          <button key={i} disabled={locked}
            onClick={() => { if (target) { dispatch((e) => e.equipPerk(sel!, i)); setSel(null); } else if (p) setSel(p.id); }}
            {...(p ? tip(() => <PerkTip p={p} save={save} />) : {})}
            className={`ui-slot h-[72px] ${target ? 'ui-slot-target' : ''}`}
            style={p ? { borderStyle: 'solid', borderColor: `${p.color}99`, background: `linear-gradient(${p.color}22, transparent)` } : undefined}>
            {locked ? <><span className="text-[15px] opacity-70">🔒</span><span className="text-[10px] text-[var(--ui-dim)] text-center px-1">{unlockText(u)}</span></>
              : p ? <><span className="text-[20px] leading-none">{p.icon}</span><span className="text-[11px] font-bold leading-tight text-center px-1">{p.name}</span>
                  <span className="flex items-center gap-1 text-[10px] tabular-nums text-amber-200">R{r} <AwakenBadge r={r} /></span></>
              : <><span className="text-[15px] opacity-50">＋</span><span className="text-[10px] text-[var(--ui-dim)]">{target ? 'colocar aqui' : 'vazio'}</span></>}
          </button>
        );
      })}
    </div>
  );
}

function PerkRow({ p, sel, setSel }: { p: PerkDef; sel: string | null; setSel: (s: string | null) => void }) {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const r = perkRank(save, p.id);
  const ok = perkUnlocked(save, p);
  const cost = rankCost(r);
  const can = ok && freeTalentPoints(save) >= cost;
  const eq = p.kind === 'combat' && isEquipped(save, p.id);
  const vals = perkValues(p, Math.max(1, r));
  return (
    <div className={`ui-card p-2 flex items-center gap-2.5 ${!ok ? 'opacity-50' : ''} ${sel === p.id ? 'ring-1 ring-[var(--ui-gold)]' : ''}`} {...tip(() => <PerkTip p={p} save={save} />)}>
      <div className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-[20px]" style={{ background: `${p.color}22`, boxShadow: eq || (p.kind === 'passive' && r > 0) ? `inset 0 0 0 1.5px ${p.color}` : undefined }}>{ok ? p.icon : '🔒'}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-black text-[13px]" style={{ color: ok ? p.color : undefined }}>{p.name}</span>
          {r > 0 && <span className="text-[11px] font-bold text-amber-200 tabular-nums">R{r}</span>}
          <AwakenBadge r={r} />
          {eq && <span className="text-[9.5px] font-black px-1 rounded bg-emerald-500/20 text-emerald-300">NO SLOT</span>}
          {p.kind === 'combat' && r > 0 && !eq && <span className="text-[9.5px] font-black px-1 rounded bg-white/10 text-[var(--ui-dim)]">GUARDADO</span>}
        </div>
        <div className="text-[11px] text-[var(--ui-dim)] leading-snug truncate">{ok ? p.desc(vals, save) : `Requer ${unlockText(p.unlock)}`}</div>
        {ok && r > 0 && <div className="mt-0.5"><AwakenBar r={r} /></div>}
      </div>
      <div className="flex flex-col gap-1 shrink-0 items-stretch">
        <button className="ui-btn ui-btn-sm ui-btn-gold" disabled={!can} onClick={() => dispatch((e) => e.learnPerk(p.id))} title={`Custa ${cost} núcleo${cost > 1 ? 's' : ''}`}>
          {r ? '+1' : 'Aprender'} <span className="opacity-75 text-[10px]">🔷{cost}</span>
        </button>
        {p.kind === 'combat' && r > 0 && !eq && openCombatSlots(save) > 0 && (
          <button className={`ui-btn ui-btn-sm ${sel === p.id ? 'ui-btn-primary' : ''}`} onClick={() => setSel(sel === p.id ? null : p.id)}>{sel === p.id ? 'Escolha o slot' : 'Equipar'}</button>
        )}
      </div>
    </div>
  );
}

export function TalentsTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const [sel, setSel] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const free = freeTalentPoints(save);
  const nx = nextCoreMilestones(save);
  return (
    <div className="flex flex-col gap-3">
      <div className="ui-card p-3 flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-[24px] bg-sky-400/15 shrink-0">🔷</div>
          <div className="flex-1">
            <div className="text-[20px] font-black tabular-nums leading-none text-sky-200">{free} <span className="text-[12px] text-[var(--ui-dim)] font-bold">núcleo{free === 1 ? '' : 's'} livre{free === 1 ? '' : 's'} · {talentPointsEarned(save)} ganhos</span></div>
            <div className="text-[11px] text-[var(--ui-dim)] mt-1">Núcleos vêm de marcos que nunca acabam:</div>
          </div>
          <div className="flex flex-col gap-1">
            <button className="ui-btn ui-btn-sm ui-btn-primary" onClick={() => dispatch((e) => e.autoPerks())} title="Monta a build recomendada da classe e gasta os núcleos (refaz a build se liberou um perk melhor — resetar é grátis)">Auto</button>
            {confirmReset ? (
              <div className="flex gap-1">
                <button className="ui-btn ui-btn-sm ui-btn-danger" onClick={() => { setSel(null); setConfirmReset(false); dispatch((e) => e.resetPerks()); }}>Sim</button>
                <button className="ui-btn ui-btn-sm" onClick={() => setConfirmReset(false)}>Não</button>
              </div>
            ) : (
              <button className="ui-btn ui-btn-sm" onClick={() => setConfirmReset(true)}>Resetar</button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <div className="ui-row"><div className="ui-label">Nível</div><b>+1</b> a cada {CORE_LEVEL_STEP} · próximo Nv {nx.level}</div>
          <div className="ui-row"><div className="ui-label">Ato</div><b>+{CORES_PER_ACT}</b> por chefe de ato vencido (1ª vez) · agora em {globalActLabel(nx.act)}</div>
          <div className="ui-row"><div className="ui-label">Promoção</div><b>+{CORES_PER_PROMO}</b> cada · {actsCleared(save)} atos feitos</div>
        </div>
      </div>

      <SectionTitle>Combate — {openCombatSlots(save)}/{COMBAT_SLOTS.length} slots</SectionTitle>
      <div className="text-[11px] text-[var(--ui-dim)] -mt-2">Valem no farm e nos chefes. Clique num slot ocupado e depois em outro para trocar de lugar.</div>
      <CombatSlots sel={sel} setSel={setSel} />
      {sel && <div className="text-[11.5px] font-bold text-[var(--ui-gold)] -mt-1">Escolha o slot para {COMBAT_PERKS.find((p) => p.id === sel)?.name} · <button className="underline" onClick={() => setSel(null)}>cancelar</button></div>}
      <div className="flex flex-col gap-1.5">{COMBAT_PERKS.map((p) => <PerkRow key={p.id} p={p} sel={sel} setSel={setSel} />)}</div>

      <SectionTitle>Passivas — sempre ativas, sem slot</SectionTitle>
      <div className="flex flex-col gap-1.5">{PASSIVE_PERKS.map((p) => <PerkRow key={p.id} p={p} sel={sel} setSel={setSel} />)}</div>

      <div className="text-[11px] text-[var(--ui-dim)] leading-snug px-1">
        Sem rank máximo: o próximo rank custa 1 núcleo + 1 a cada 5 ranks. No rank 5, 10, 15… o perk <b className="text-sky-200">desperta</b>: todos os efeitos ganham +25% e alguns ganham uma mecânica nova.
      </div>
    </div>
  );
}
