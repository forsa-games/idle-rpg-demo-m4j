// Perks (v21): núcleos por marcos · 4 slots de combate · passivas sem slot · Despertares infinitos.
// Fluxo: "+1" aprende/sobe (perk de combate novo já entra num slot livre). Para trocar um perk de slot,
// clique em "Equipar" no perk e depois no slot que ele deve ocupar.
import { infoTip, tipIf } from './Tooltip';
import { MAX_PROMOTION } from '../data/promotions';
import { ArtIcon, PerkArt } from './artIcons';
import { KV, Panel } from './menuKit';
import { useState } from 'react';
import {
  actsCleared, awakenTier, COMBAT_PERKS, COMBAT_SLOTS, CORE_LEVEL_STEP, CORES_PER_ACT, CORES_PER_PROMO, freeTalentPoints, isEquipped,
  nextCoreMilestones, openCombatSlots, perkMaxed, PASSIVE_PERKS, perkRank, perkUnlocked, perkValues, rankCost, roman, talentPointsEarned, towerCores, unlockText, MASTERY_PER, masteryBonus,
} from '../data/talents';
import type { PerkDef } from '../data/talents';
import { globalActLabel } from '../data/stages';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { TipBox, tip } from './Tooltip';

const AWAKEN_COLORS = ['#a99bbd', '#7dd3fc', '#c4b5fd', '#f9a8d4', '#fde68a', '#fca5a5'];
const awakenColor = (t: number) => AWAKEN_COLORS[Math.min(t, AWAKEN_COLORS.length - 1)];

function AwakenBadge({ r }: { r: number }) {
  const t = awakenTier(r);
  if (!t) return null;
  return <span className="px-1.5 rounded text-[10px] font-black" style={{ color: awakenColor(t), background: `${awakenColor(t)}22` }} {...tipIf(`Despertar ${roman(t)}: todos os efeitos +${t * 25}%`)}>✦ {roman(t)}</span>;
}

/** Barra até o próximo Despertar (ranks 0→5, 5→10…). */
function AwakenBar({ r }: { r: number }) {
  const into = r % 5;
  const t = awakenTier(r);
  return (
    <div className="flex items-center gap-1.5" {...tipIf(`Despertar ${roman(t + 1)} no rank ${(t + 1) * 5}`)}>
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
        <PerkArt id={p.id} size={30} />
        <div>
          <div className="font-black text-[15px] leading-tight">{p.name}</div>
          <div className="text-[11px] font-bold" style={{ color: p.color }}>{p.kind === 'combat' ? 'Combate (slot)' : 'Passiva (sempre ativa)'} · Rank {r}{t ? ` · Despertar ${roman(t)}` : ''}</div>
        </div>
      </div>
      <div className="text-[11px] text-[var(--ui-dim)]">{p.flavor}</div>
      {!ok && <div className="text-[11px] font-bold text-red-300">🔒 Requer {unlockText(p.unlock)}</div>}
      <div className="h-px bg-white/10" />
      <div className="text-[12px]"><span className="ui-label">Agora: </span>{r > 0 ? <b className="text-emerald-300">{p.desc(perkValues(p, r), save)}</b> : <span className="text-[var(--ui-dim)]">não aprendido</span>}</div>
      {perkMaxed(save, p)
        ? <div className="text-[12px] font-black text-amber-200">★ Rank máximo — não sobe mais</div>
        : <div className="text-[12px]"><span className="ui-label">Rank {r + 1} ({rankCost(r)} núcleo{rankCost(r) > 1 ? 's' : ''}): </span><b className="text-amber-200">{p.desc(perkValues(p, r + 1), save)}</b></div>}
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
    <div className="grid grid-cols-2 gap-1.5">
      {COMBAT_SLOTS.map((u, i) => {
        const locked = i >= open;
        const p = COMBAT_PERKS.find((x) => x.id === save.perks.slots[i]);
        const target = !!sel && !locked;
        const r = p ? perkRank(save, p.id) : 0;
        return (
          <button key={i} disabled={locked}
            onClick={() => { if (target) { dispatch((e) => e.equipPerk(sel!, i)); setSel(null); } else if (p) setSel(p.id); }}
            {...(p ? tip(() => <PerkTip p={p} save={save} />) : {})}
            className={`ui-slot h-[84px] ${target ? 'ui-slot-target' : ''}`}
            style={p ? { borderStyle: 'solid', borderColor: `${p.color}99`, background: `linear-gradient(${p.color}22, transparent)` } : undefined}>
            {locked ? <><span className="text-[15px] opacity-70">🔒</span><span className="text-[10px] text-[var(--ui-dim)] text-center px-1">{unlockText(u)}</span></>
              : p ? <><PerkArt id={p.id} size={30} /><span className="text-[11px] font-bold leading-tight text-center px-1">{p.name}</span>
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
  const maxed = perkMaxed(save, p);
  const can = ok && !maxed && freeTalentPoints(save) >= cost;
  const eq = p.kind === 'combat' && isEquipped(save, p.id);
  const vals = perkValues(p, Math.max(1, r));
  return (
    <div className={`ui-card p-2 flex items-center gap-2.5 ${!ok ? 'opacity-50' : ''} ${sel === p.id ? 'ring-1 ring-[var(--ui-gold)]' : ''}`} {...tip(() => <PerkTip p={p} save={save} />)}>
      <div className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center" style={{ background: `${p.color}22`, boxShadow: eq || (p.kind === 'passive' && r > 0) ? `inset 0 0 0 1.5px ${p.color}` : undefined, filter: ok ? undefined : 'grayscale(1) brightness(.6)' }}><PerkArt id={p.id} size={32} /></div>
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
        {maxed ? <span className="ui-chip !py-0.5 text-[11px] font-black text-amber-200 justify-center">MÁX</span> : (
        <button className="ui-btn ui-btn-sm ui-btn-gold" disabled={!can} onClick={() => dispatch((e) => e.learnPerk(p.id))} {...tipIf(`Custa ${cost} núcleo${cost > 1 ? 's' : ''}`)}>
          {r ? '+1' : 'Aprender'} <span className="opacity-90 text-[10px] inline-flex items-center gap-0.5"><ArtIcon name="core" size={12} />{cost}</span>
        </button>)}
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
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: '300px minmax(0,1fr) minmax(0,1fr)' }}>
      {/* núcleos + slots */}
      <div className="flex flex-col gap-3 min-h-0 overflow-y-auto ui-scroll pr-0.5">
        <Panel title="Núcleos de Perk" icon="core" accent="#7cc8ff"
          right={<span className="text-[13px] text-[var(--ui-dim)] cursor-help" {...infoTip('Ranks e Despertar', ['Sem rank máximo: cada rank custa 1 núcleo, +1 a cada 5 ranks.', 'No rank 5, 10, 15… o perk desperta: efeitos +25% e às vezes uma mecânica nova.'], '#7dd3fc')}>ⓘ</span>}>
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'radial-gradient(circle, rgba(94,200,255,.35), rgba(94,200,255,.05))' }}><ArtIcon name="core" size={46} /></div>
            <div className="flex-1">
              <div className="text-[30px] font-black tabular-nums leading-none text-sky-200">{free}</div>
              <div className="text-[11.5px] text-[var(--ui-dim)] font-bold">livre{free === 1 ? '' : 's'} · {talentPointsEarned(save)} ganhos</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-2.5">
            <button className="ui-btn ui-btn-sm ui-btn-primary" onClick={() => dispatch((e) => e.autoPerks())} {...tipIf('Monta a build recomendada da classe e gasta os núcleos (refaz a build se liberou um perk melhor — resetar é grátis)')}>✨ Auto</button>
            {confirmReset ? (
              <div className="flex gap-1">
                <button className="ui-btn ui-btn-sm ui-btn-danger flex-1" onClick={() => { setSel(null); setConfirmReset(false); dispatch((e) => e.resetPerks()); }}>Sim</button>
                <button className="ui-btn ui-btn-sm flex-1" onClick={() => setConfirmReset(false)}>Não</button>
              </div>
            ) : (
              <button className="ui-btn ui-btn-sm" onClick={() => setConfirmReset(true)} {...tipIf('Devolve todos os núcleos (grátis)')}>Resetar</button>
            )}
          </div>
          <div className="ui-label mt-3 mb-0.5">De onde vêm (nunca acabam)</div>
          <KV k={`Nível (+1 a cada ${CORE_LEVEL_STEP})`} v={`próximo Nv ${nx.level}`} />
          <KV k={`Chefe de ato (+${CORES_PER_ACT}, 1ª vez)`} v={`${actsCleared(save)} feitos`} />
          <KV k={`Promoção (+${CORES_PER_PROMO} cada)`} v={`${save.promotionRank ?? 0}/${MAX_PROMOTION}`} />
          <KV k="Chefe da Torre (+1; +2 do andar 100)" v={`${towerCores(save.tower.best)} ganhos`} />
          <div className="text-[11px] text-[var(--ui-dim)] mt-1">Agora em {globalActLabel(nx.act)}.</div>
        </Panel>
        <Panel title={`Slots de combate · ${openCombatSlots(save)}/${COMBAT_SLOTS.length}`} icon="arenas"
          right={<span className="text-[13px] text-[var(--ui-dim)] cursor-help" {...infoTip('Slots de combate', ['Valem no farm e nos chefes.', `Maestria: cada rank em uso dá +${MASTERY_PER * 100}% de ATQ e Vida.`, 'Clique num perk de combate e depois num slot.', 'Clique num slot ocupado e depois em outro para trocar.'])}>ⓘ</span>}>

          <CombatSlots sel={sel} setSel={setSel} />
          <div className="ui-chip mt-1.5 w-full justify-center text-[12px] text-emerald-300 font-black" {...infoTip('Maestria', [`Cada rank dos perks em uso dá +${MASTERY_PER * 100}% de ATQ e Vida.`])}>Maestria: +{Math.round(masteryBonus(save) * 100)}% ATQ e Vida</div>
          {sel && <div className="text-[11.5px] font-bold text-[var(--ui-gold)] mt-2">Escolha o slot para {COMBAT_PERKS.find((p) => p.id === sel)?.name} · <button className="underline" onClick={() => setSel(null)}>cancelar</button></div>}
        </Panel>
      </div>

      <Panel title="Combate (vão nos slots)" icon="frenzy" accent="#fb923c" scroll className="h-full">
        <div className="flex flex-col gap-1.5">{COMBAT_PERKS.map((p) => <PerkRow key={p.id} p={p} sel={sel} setSel={setSel} />)}</div>
      </Panel>
      <Panel title="Passivas (sempre ativas)" icon="luck" accent="#4ade80" scroll className="h-full">
        <div className="flex flex-col gap-1.5">{PASSIVE_PERKS.map((p) => <PerkRow key={p.id} p={p} sel={sel} setSel={setSel} />)}</div>
      </Panel>
    </div>
  );
}
