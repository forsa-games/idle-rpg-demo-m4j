// Ferreiro: abas Criar / Melhorar / Quebrar.
// Em "Criar" o jogador escolhe SÓ a raridade (com custo); o tipo do item é SORTEADO
// entre os 10 tipos (arma e mão secundária sempre da sua classe).
import { infoTip, tipIf } from './Tooltip';
import { itemOrigin, RARITY_FROM } from '../data/acts';
import { maxStage, stageLabel } from '../data/stages';
import { useState } from 'react';
import { create } from 'zustand';
import { craftMats, craftsByMats, CRAFT_RARITY_UP_CHANCE, inventoryCapacity, rarityAtLeast, RARITY_INFO, STAT_LABEL } from '../data/constants';
import { AFFIX_POOL, SLOT_LABEL } from '../data/items';
import { priceMult, salvageBonus } from '../data/talents';
import { craftItemLevel, craftUpUnlocked } from '../engine/GameEngine';
import { fmtNum } from './format';
import { canUse, canWear, CRAFT_TYPES, craftGold, maxUpgrade, salvageYield, upgradeCost } from '../engine/items';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import type { Item, Rarity } from '../types';
import { Gem, ItemIcon, ItemRow, rarityColor } from './common';
import { ItemArt, slotBaseId } from './ItemArt';
import { scoreDelta } from './InventoryTab';
import { ItemTip, tip } from './Tooltip';
import { VipAutoSalvage } from './VipAutoSalvage';
import { ArtIcon, CoinIcon, GemIcon } from './artIcons';
import { Empty, Panel } from './menuKit';

type Mode = 'craft' | 'upgrade' | 'salvage';

// escolhas do ferreiro ficam lembradas enquanto a página estiver aberta
const useForge = create<{ mode: Mode; rarity: Rarity; lastId: string | null; set: (p: Partial<{ mode: Mode; rarity: Rarity; lastId: string | null }>) => void }>()((set) => ({
  mode: 'craft', rarity: 'uncommon', lastId: null,
  set: (p) => set(p),
}));

const MODES: [Mode, string, string, string][] = [
  ['craft', 'Criar', 'forge', 'Item novo de uma raridade (tipo sorteado)'],
  ['upgrade', 'Melhorar', 'perks', '+15% em ATQ, DEF e Vida por nível'],
  ['salvage', 'Quebrar', 'recycle', 'Vira material da mesma raridade'],
];

export function ForgeTab() {
  const save = useGame((s) => s.snap!.save);
  const mode = useForge((s) => s.mode);
  const set = useForge((s) => s.set);
  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: '236px minmax(0,1fr)' }}>
      {/* lateral: modos + materiais */}
      <div className="flex flex-col gap-3 min-h-0">
        <div className="flex flex-col gap-1.5">
          {MODES.map(([m, label, icon, hint]) => (
            <button key={m} onClick={() => set({ mode: m })}
              className={`ui-forge-mode ${mode === m ? 'on' : ''}`}>
              <ArtIcon name={icon} size={34} />
              <span className="flex-1 min-w-0 text-left">
                <span className="block text-[15px] font-black">{label}</span>
                <span className="block text-[11px] font-bold opacity-75 leading-tight">{hint}</span>
              </span>
            </button>
          ))}
        </div>
        <Panel title="Materiais" icon="gem" className="flex-1" scroll>
          {RARITIES.map((q) => (
            <div key={q} className="flex items-center gap-2 py-1.5 border-b border-white/[0.05] last:border-0">
              <GemIcon color={RARITY_INFO[q].color} size={22} />
              <span className="flex-1 text-[13px] font-bold" style={{ color: RARITY_INFO[q].color }}>{RARITY_INFO[q].label}</span>
              <b className="tabular-nums text-[14px]">{fmtNum(save.materials[q])}</b>
            </div>
          ))}
          <div className="flex items-center gap-2 pt-2">
            <CoinIcon size={22} /><span className="flex-1 text-[13px] font-bold text-amber-200">Ouro</span><b className="tabular-nums text-[14px] text-amber-200">{fmtNum(save.gold)}</b>
          </div>
          <div className="text-[11px] text-rose-300 font-bold mt-2.5 leading-snug">⚠ Sem fusão: a raridade de um item já pronto nunca muda.</div>
        </Panel>
      </div>
      <div className="min-h-0 h-full">
        {mode === 'craft' && <CraftPanel />}
        {mode === 'upgrade' && <UpgradePanel />}
        {mode === 'salvage' && <SalvagePanel />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
function CraftPanel() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const { rarity, lastId, set } = useForge();
  const ilvl = craftItemLevel(save);
  const r = RARITY_INFO[rarity];
  const gold = craftGold(rarity, ilvl, save);
  const disc = priceMult(save) < 1;
  const cost = craftMats(rarity);
  const locked = maxStage(save) < RARITY_FROM[rarity];
  const short = cost.find((c) => save.materials[c.rarity] < c.n);
  const full = save.inventory.length >= inventoryCapacity(save);
  const missing = locked ? `${r.label}: libera em ${stageLabel(RARITY_FROM[rarity])}` : short ? `Faltam ${short.n - save.materials[short.rarity]} materiais ${RARITY_INFO[short.rarity].label.toLowerCase()}s` : save.gold < gold ? `Faltam ${fmtNum(gold - save.gold)} de ouro` : full ? 'Mochila cheia' : null;
  const last = lastId ? save.inventory.find((i) => i.id === lastId) ?? null : null;

  const freeSlots = Math.max(0, inventoryCapacity(save) - save.inventory.length);
  const canMake = locked ? 0 : Math.min(craftsByMats(save.materials, rarity), gold > 0 ? Math.floor(save.gold / gold) : Infinity, freeSlots);
  const [batch, setBatch] = useState<Item[] | null>(null);

  const doCraft = () => {
    let made: Item | null = null;
    dispatch((e) => { made = e.craft(rarity); });
    set({ lastId: (made as Item | null)?.id ?? null });
    setBatch(null);
  };
  const doCraftAll = () => {
    let made: Item[] = [];
    dispatch((e) => { made = e.craftAll(rarity); });
    // mostra o melhor item do lote no painel de resultado
    const best = [...made].sort((a, b) => scoreDelta(b, save) - scoreDelta(a, save))[0];
    set({ lastId: best?.id ?? null });
    setBatch(made);
  };

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
    <Panel title="Criar item" icon="forge" scroll className="h-full">
    <div className="flex flex-col gap-2.5">
      {/* 1. raridade */}
      <div className="ui-label">1 · Escolha a raridade</div>
      <div className="text-[11.5px] text-[var(--ui-dim)] -mt-1">Usa a raridade escolhida <b className="text-[var(--ui-text)]">+ as duas de baixo</b> · ×N = quantos dá{' '}
        <span className="cursor-help" {...infoTip('Custo em cascata', ['5 da raridade escolhida.', 'Das duas raridades abaixo: 5 e 10.', 'Ex.: Raro = 5 azul + 5 verde + 10 cinza.'])}>ⓘ</span></div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(66px, 1fr))' }}>
        {RARITIES.map((q) => {
          const lock = maxStage(save) < RARITY_FROM[q], can = lock ? 0 : craftsByMats(save.materials, q);
          const sel = rarity === q;
          return (
            <button key={q} onClick={() => set({ rarity: q })}
              className="min-w-0 rounded-xl border-2 py-2.5 flex flex-col items-center gap-1 transition-all hover:-translate-y-0.5"
              style={{
                borderColor: sel ? RARITY_INFO[q].color : '#0d0912',
                background: sel ? RARITY_INFO[q].color + '30' : 'rgba(10,6,14,.55)',
                boxShadow: sel ? `0 0 10px ${RARITY_INFO[q].color}77` : 'none',
              }}>
              <GemIcon color={RARITY_INFO[q].color} size={28} />
              <span className="text-[11px] font-black" style={{ color: RARITY_INFO[q].color }}>{RARITY_INFO[q].label}</span>
              <span className={`text-[11px] font-bold tabular-nums ${can > 0 ? 'text-emerald-300' : 'text-[var(--ui-dim)]'}`}>{lock ? '🔒' : can > 0 ? `×${can}` : 'falta'}</span>
            </button>
          );
        })}
      </div>

      {/* 3. custo + criar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 ui-card px-2.5 py-1.5 flex items-center gap-3 text-[14px] font-bold">
          <span className="ui-label">Custo</span>
          {cost.map((c) => (
            <span key={c.rarity} {...tipIf(`${RARITY_INFO[c.rarity].label}: tem ${save.materials[c.rarity]}, precisa ${c.n}`)}
              className={`flex items-center gap-1 tabular-nums ${save.materials[c.rarity] >= c.n ? '' : 'text-red-400'}`}><GemIcon color={RARITY_INFO[c.rarity].color} size={16} />{c.n}</span>
          ))}
          <span className={`flex items-center gap-1 ${save.gold >= gold ? 'text-amber-300' : 'text-red-400'}`}><CoinIcon size={16} />{fmtNum(gold)}</span>
          {disc && <span className="text-[10px] text-emerald-300">🤝 Barganha</span>}
        </div>
        <button className="ui-btn ui-btn-gold ui-btn-lg grow" disabled={!!missing} onClick={doCraft}>🎲 Criar</button>
      </div>
      <button className="ui-btn ui-btn-primary" disabled={!!missing || canMake < 2} onClick={doCraftAll}
        title="Cria itens desta raridade até acabar o material, o ouro ou o espaço na mochila">
        🔨 Forjar todos {canMake >= 2 ? `(×${canMake} · ${fmtNum(gold * canMake)} de ouro)` : ''}
      </button>
      {missing && <div className="text-[12px] text-red-300 text-right -mt-1">{missing}</div>}
      {batch && batch.length > 0 && (
        <div className="ui-card px-2.5 py-1.5 text-[12px] flex flex-wrap gap-x-3 gap-y-0.5 items-center">
          <span className="font-black text-emerald-300">✔ Forjados {batch.length}:</span>
          {RARITIES.filter((q) => batch.some((i) => i.rarity === q)).map((q) => (
            <span key={q} className="font-bold" style={{ color: RARITY_INFO[q].color }}>{batch.filter((i) => i.rarity === q).length} {RARITY_INFO[q].label}</span>
          ))}
          {save.settings.autoEquipAlways && <span className="text-[var(--ui-dim)]">· os melhores já foram equipados</span>}
        </div>
      )}

    </div>
    </Panel>
    <Panel title="O que pode sair" icon="chest" scroll className="h-full" accent={r.color}>
    <div className="flex flex-col gap-2.5">
      {/* 2. o que pode sair */}
      <div className="ui-card p-2.5 flex flex-col gap-2" style={{ boxShadow: `inset 0 0 0 2px ${r.color}88` }}>
        <div className="flex items-center gap-2.5">
          <div className="w-[56px] h-[56px] rounded-xl border border-[var(--ui-line)] flex items-center justify-center ui-float shrink-0"
            style={{ background: `radial-gradient(circle, ${r.color}55, #120c18 75%)` }}><GemIcon color={r.color} size={38} /></div>
          <div className="min-w-0">
            <div className="font-black text-[18px] ui-shadow-text" style={{ color: r.color }}>Item {r.label} · tipo aleatório</div>
            <div className="text-[12px] text-[var(--ui-text)]">Espaço <b className="text-amber-300">sorteado</b> · armas sempre da sua classe</div>
          </div>
        </div>
        <div>
          <div className="ui-label mb-1">Pode sair (chance igual)</div>
          <div className="flex flex-wrap gap-1">
            {CRAFT_TYPES.map((t) => (
              <span key={t} className="ui-chip text-[11px] pl-1.5 pr-2 py-0.5 gap-1"><ItemArt baseId={slotBaseId(t)} rarity={rarity} size={16} />{SLOT_LABEL[t]}</span>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[12px]">
          <div className="ui-card px-2 py-1"><span className="ui-label">Origem do item</span><div className="font-black text-[15px]">{itemOrigin(ilvl).text}</div></div>
          <div className="ui-card px-2 py-1 cursor-help" {...(r.affixes > 0 ? infoTip('Atributos extras', ['Sorteados entre:', AFFIX_POOL.map((a) => STAT_LABEL[a.stat]).join(', ')], r.color) : {})}><span className="ui-label">Atributos extras {r.affixes > 0 ? 'ⓘ' : ''}</span><div className="font-black text-[15px]" style={{ color: r.color }}>{r.affixes > 0 ? `+${r.affixes} sorteados` : 'nenhum'}</div></div>
        </div>
        {craftUpUnlocked(save, rarity) && rarity !== RARITIES[RARITIES.length - 1] && (() => {
          const up = RARITY_INFO[RARITIES[RARITIES.indexOf(rarity) + 1]];
          return <div className="text-[12px] font-bold text-amber-200">✨ Sorte do ferreiro: {Math.round(CRAFT_RARITY_UP_CHANCE * 100)}% de chance de sair <span style={{ color: up.color }}>{up.label}</span></div>;
        })()}
      </div>

      {/* resultado */}
      {last && (
        <div key={last.id} className="ui-anim-in ui-card p-2.5 flex flex-col gap-2" style={{ boxShadow: `inset 0 0 0 2px ${rarityColor(last.rarity)}, 0 0 16px ${rarityColor(last.rarity)}55` }}>
          <div className="flex items-center justify-between">
            <span className="ui-label text-emerald-300">✔ Saiu: {SLOT_LABEL[last.type]}!</span>
            <span className="text-[10px] text-[var(--ui-dim)]">passe o mouse para comparar</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div {...tip(() => <ItemTip item={last} />)}><ItemIcon item={last} size={56} /></div>
            <div className="flex-1 min-w-0" {...tip(() => <ItemTip item={last} />)}>
              <div className="font-black text-[16px] ui-shadow-text truncate" style={{ color: rarityColor(last.rarity) }}>{last.name}</div>
              <div className="text-[11px] text-[var(--ui-dim)]">{RARITY_INFO[last.rarity].label} · {SLOT_LABEL[last.type]} · {itemOrigin(last.itemLevel).text}</div>
            </div>
            <button className="ui-btn ui-btn-primary ui-btn-sm" disabled={!canWear(last, save)} onClick={() => { dispatch((e) => e.equip(last.id)); set({ lastId: null }); }}>Equipar</button>
          </div>
        </div>
      )}
    </div>
    </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------
function UpgradePanel() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const [onlyEquipped, setOnlyEquipped] = useState(true);
  const equipped = Object.values(save.equipment).filter((i): i is Item => !!i);
  const list = onlyEquipped ? equipped : [...equipped, ...save.inventory.filter((i) => canUse(i, save.classId))];
  return (
    <Panel title={`Melhorar itens · limite +${maxUpgrade(save)}`} icon="perks" scroll className="h-full"
      right={<div className="ui-subtabs !p-0.5">
        <button className={onlyEquipped ? 'on' : ''} onClick={() => setOnlyEquipped(true)}>Equipados</button>
        <button className={!onlyEquipped ? 'on' : ''} onClick={() => setOnlyEquipped(false)}>Todos (sua classe)</button>
      </div>}>
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5 text-[12px]">
        <span className="ui-chip font-bold">+15% em ATQ, DEF e Vida por nível</span>
        <span className="ui-chip font-bold text-amber-200">limite +{maxUpgrade(save)}</span>
        <span className="ui-chip cursor-help" {...infoTip('Upgrade', ['Cada +1: +15% em ATQ, DEF e Vida; +5% nos atributos em %.', 'Limite: +5, e +2 a cada 3 promoções (até +15).', 'Custa ouro + material. De Épico para cima usa o material da raridade de baixo.', 'Ao trocar de item, os upgrades passam para o novo por parte do ouro.'])}>ⓘ detalhes</span>
      </div>
      {list.length === 0 && <Empty icon="bag">Nenhum item para melhorar.</Empty>}
      <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))' }}>
      {list.map((it) => {
        const c = upgradeCost(it, save);
        const ok = !!c && save.gold >= c.gold && save.materials[c.rarity] >= c.mats;
        return (
          <ItemRow key={it.id} item={it}
            extra={equipped.includes(it) && <span className="text-[10px] font-bold px-1.5 rounded bg-cyan-500/20 text-cyan-300">EQUIPADO</span>}
            right={
              <button className="ui-btn ui-btn-gold ui-btn-sm flex flex-col items-center leading-tight" disabled={!ok} onClick={() => dispatch((e) => e.upgrade(it.id))}>
                {c ? (<>
                  <span>⬆ +{it.upgrade + 1}</span>
                  <span className="text-[10px] flex items-center gap-1"><CoinIcon size={11} />{fmtNum(c.gold)} <Gem color={RARITY_INFO[c.rarity].color} size={9} />{c.mats}</span>
                </>) : 'MÁX'}
              </button>
            } />
        );
      })}
      </div>
    </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------
//  Quebrar: auto-quebrar VIP + quebra em massa com filtro e prévia.
// ---------------------------------------------------------------------
const useSalvage = create<{ rarities: Rarity[]; protectBetter: boolean; protectUpgraded: boolean; onlyForeign: boolean; set: (p: Partial<{ rarities: Rarity[]; protectBetter: boolean; protectUpgraded: boolean; onlyForeign: boolean }>) => void }>()((set) => ({
  rarities: ['common', 'uncommon'], protectBetter: true, protectUpgraded: true, onlyForeign: false,
  set: (p) => set(p),
}));

function SalvagePanel() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const f = useSalvage();
  const [confirm, setConfirm] = useState(false);
  const list = save.inventory.filter((it) =>
    f.rarities.includes(it.rarity) &&
    !(f.protectBetter && canUse(it, save.classId) && scoreDelta(it, save) > 0) &&
    !(f.protectUpgraded && it.upgrade > 0) &&
    (!f.onlyForeign || !canUse(it, save.classId)));
  const gain = RARITIES.map((r) => [r, list.filter((i) => i.rarity === r).reduce((t, i) => t + salvageYield(i), 0)] as const).filter(([, n]) => n > 0);
  const precious = list.some((i) => rarityAtLeast(i.rarity, 'rare'));
  const toggleR = (r: Rarity) => { setConfirm(false); f.set({ rarities: f.rarities.includes(r) ? f.rarities.filter((x) => x !== r) : [...f.rarities, r] }); };
  const opt = (on: boolean, label: string, key: 'protectBetter' | 'protectUpgraded' | 'onlyForeign') => (
    <button onClick={() => { setConfirm(false); f.set({ [key]: !on }); }}
      className={`flex items-center gap-1.5 text-left text-[12px] font-bold px-2 py-1.5 rounded-lg border-2 border-[var(--ui-line)] ${on ? 'bg-emerald-900/50 text-emerald-200' : 'bg-[var(--ui-raise)] text-[var(--ui-dim)]'}`}>
      <span className={`w-4 h-4 rounded border-2 border-[var(--ui-line)] flex items-center justify-center text-[10px] ${on ? 'bg-emerald-400 text-emerald-950' : 'bg-[var(--ui-raise)]'}`}>{on ? '✔' : ''}</span>{label}
    </button>
  );
  const doSalvage = () => { const ids = list.map((i) => i.id); dispatch((e) => ids.forEach((id) => e.salvage(id))); setConfirm(false); };

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
    <Panel title="Quebrar em massa" icon="recycle" scroll className="h-full" accent="#3ccf8e">
    <div className="flex flex-col gap-2">
      <div className="ui-label">Raridades</div>
      <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(58px, 1fr))' }}>
        {RARITIES.map((q) => {
          const on = f.rarities.includes(q);
          const n = save.inventory.filter((i) => i.rarity === q).length;
          return (
            <button key={q} onClick={() => toggleR(q)} className="rounded-lg border-2 py-1.5 flex flex-col items-center gap-0.5 transition-all"
              style={{ borderColor: on ? RARITY_INFO[q].color : '#0d0912', background: on ? RARITY_INFO[q].color + '30' : 'rgba(10,6,14,.55)', opacity: n === 0 && !on ? 0.5 : 1 }}>
              <Gem color={RARITY_INFO[q].color} size={13} />
              <span className="text-[10px] font-bold" style={{ color: RARITY_INFO[q].color }}>{RARITY_INFO[q].label}</span>
              <span className="text-[10px] text-white/80">{n}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-1 gap-1">
        {opt(f.protectBetter, '▲ Proteger melhorias (itens melhores que os equipados)', 'protectBetter')}
        {opt(f.protectUpgraded, '⬆ Proteger itens com upgrade (+N)', 'protectUpgraded')}
        {opt(f.onlyForeign, '✖ Só itens de outras classes', 'onlyForeign')}
      </div>

      <div className="mt-1"><VipAutoSalvage /></div>
    </div>
    </Panel>
    <Panel title="Prévia" icon="chest" fill className="h-full">
    <div className="flex flex-col gap-2 flex-1 min-h-0">
      {/* prévia: a lista rola por dentro, o botão fica sempre visível embaixo */}
      <div className="ui-card p-2 flex flex-col gap-1.5 flex-1 min-h-0 overflow-y-auto ui-scroll">
        <div className="flex items-center justify-between">
          <span className="ui-label">{list.length} {list.length === 1 ? 'item será quebrado' : 'itens serão quebrados'}{salvageBonus(save) > 0 && <span className="text-emerald-300 normal-case"> · +{Math.round(salvageBonus(save) * 100)}% bônus</span>}</span>
          <span className="flex items-center gap-2 text-[13px] font-black">
            {gain.length ? <>→ {gain.map(([r, n]) => <span key={r} className="flex items-center gap-1"><Gem color={RARITY_INFO[r].color} size={11} />+{n}</span>)}</> : <span className="text-[var(--ui-dim)] font-bold">nada</span>}
          </span>
        </div>
        {list.length > 0 && (
          <div className="flex flex-wrap gap-1.5 content-start shrink-0">
            {list.map((it) => <div key={it.id} {...tip(() => <ItemTip item={it} />)}><ItemIcon item={it} size={44} /></div>)}
          </div>
        )}
        {list.length === 0 && <Empty icon="recycle">Nada para quebrar com esses filtros.</Empty>}
      </div>

      {confirm ? (
        <div className="ui-card p-2.5 flex items-center gap-2 ui-anim-in shrink-0" style={{ boxShadow: 'inset 0 0 0 2px #b0202a' }}>
          <span className="flex-1 text-[13px] font-bold text-red-200">Inclui itens Raros ou melhores. Quebrar mesmo assim?</span>
          <button className="ui-btn ui-btn-danger ui-btn-sm" onClick={doSalvage}>Sim</button>
          <button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setConfirm(false)}>Não</button>
        </div>
      ) : (
        <button className="ui-btn ui-btn-danger shrink-0" disabled={list.length === 0} onClick={() => (precious ? setConfirm(true) : doSalvage())}>♻ Quebrar {list.length} {list.length === 1 ? 'item' : 'itens'}</button>
      )}
      <div className="text-[11.5px] text-[var(--ui-dim)] text-center shrink-0">🛡 Equipados nunca são quebrados <span className="cursor-help" {...infoTip('Quebrar', ['Cada item vira material da mesma raridade.', 'Itens com upgrade rendem mais material.'])}>ⓘ</span></div>
    </div>
    </Panel>
    </div>
  );
}
