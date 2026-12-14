// Ferreiro: abas Criar / Melhorar / Quebrar.
// Em "Criar" o jogador escolhe SÓ a raridade (com custo); o tipo do item é SORTEADO
// entre os 10 tipos (arma e mão secundária sempre da sua classe).
import { itemOrigin } from '../data/acts';
import { useState } from 'react';
import { create } from 'zustand';
import { CRAFT_COST, CRAFT_RARITY_UP_CHANCE, inventoryCapacity, RARITY_INFO, STAT_LABEL } from '../data/constants';
import { AFFIX_POOL, SLOT_LABEL } from '../data/items';
import { priceMult, salvageBonus } from '../data/talents';
import { craftItemLevel } from '../engine/GameEngine';
import { fmtNum } from './format';
import { canUse, CRAFT_TYPES, craftGold, maxUpgrade, salvageYield, upgradeCost } from '../engine/items';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import type { Item, Rarity } from '../types';
import { Gem, ItemIcon, ItemRow, rarityColor, SectionTitle } from './common';
import { ItemArt, slotBaseId } from './ItemArt';
import { scoreDelta } from './InventoryTab';
import { ItemTip, tip } from './Tooltip';
import { VipAutoSalvage } from './VipAutoSalvage';

type Mode = 'craft' | 'upgrade' | 'salvage';

// escolhas do ferreiro ficam lembradas enquanto a página estiver aberta
const useForge = create<{ mode: Mode; rarity: Rarity; lastId: string | null; set: (p: Partial<{ mode: Mode; rarity: Rarity; lastId: string | null }>) => void }>()((set) => ({
  mode: 'craft', rarity: 'uncommon', lastId: null,
  set: (p) => set(p),
}));

export function ForgeTab() {
  const mode = useForge((s) => s.mode);
  const set = useForge((s) => s.set);
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-1.5">
        {([['craft', '🔨 Criar'], ['upgrade', '⬆ Melhorar'], ['salvage', '♻ Quebrar']] as const).map(([m, label]) => (
          <button key={m} className={`ui-btn ${mode === m ? 'ui-btn-gold' : 'ui-btn-ghost'}`} onClick={() => set({ mode: m })}>{label}</button>
        ))}
      </div>
      <div className="text-[11px] text-rose-300 font-bold text-center">⚠ Sem fusão: a raridade de um item já pronto nunca muda.</div>
      {mode === 'craft' && <CraftPanel />}
      {mode === 'upgrade' && <UpgradePanel />}
      {mode === 'salvage' && <SalvagePanel />}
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
  const mats = save.materials[rarity];
  const full = save.inventory.length >= inventoryCapacity(save.settings.vip);
  const missing = mats < CRAFT_COST ? `Faltam ${CRAFT_COST - mats} materiais ${r.label.toLowerCase()}s` : save.gold < gold ? `Faltam ${gold - save.gold} de ouro` : full ? 'Mochila cheia' : null;
  const last = lastId ? save.inventory.find((i) => i.id === lastId) ?? null : null;

  const freeSlots = Math.max(0, inventoryCapacity(save.settings.vip) - save.inventory.length);
  const canMake = Math.min(Math.floor(mats / CRAFT_COST), gold > 0 ? Math.floor(save.gold / gold) : Infinity, freeSlots);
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
    <div className="flex flex-col gap-2">
      {/* 1. raridade */}
      <div className="ui-label">1 · Escolha a raridade</div>
      <div className="grid grid-cols-5 gap-1">
        {RARITIES.map((q) => {
          const have = save.materials[q];
          const sel = rarity === q;
          return (
            <button key={q} onClick={() => set({ rarity: q })}
              className="rounded-lg border-2 py-1.5 flex flex-col items-center gap-0.5 transition-all"
              style={{
                borderColor: sel ? RARITY_INFO[q].color : '#0d0912',
                background: sel ? RARITY_INFO[q].color + '30' : 'rgba(10,6,14,.55)',
                boxShadow: sel ? `0 0 10px ${RARITY_INFO[q].color}77` : 'none',
              }}>
              <Gem color={RARITY_INFO[q].color} size={13} />
              <span className="text-[10px] font-bold" style={{ color: RARITY_INFO[q].color }}>{RARITY_INFO[q].label}</span>
              <span className={`text-[10px] ${have >= CRAFT_COST ? 'text-emerald-300' : 'text-[var(--ui-dim)]'}`}>{have}/{CRAFT_COST}</span>
            </button>
          );
        })}
      </div>

      {/* 2. o que pode sair */}
      <div className="ui-card p-2.5 flex flex-col gap-2" style={{ boxShadow: `inset 0 0 0 2px ${r.color}88` }}>
        <div className="flex items-center gap-2.5">
          <div className="w-[52px] h-[52px] rounded-xl border border-[var(--ui-line)] flex items-center justify-center text-[28px] ui-float"
            style={{ background: `radial-gradient(circle, ${r.color}55, #120c18 75%)` }}>🎲</div>
          <div className="min-w-0">
            <div className="font-black text-[18px] ui-shadow-text" style={{ color: r.color }}>Item {r.label} · tipo aleatório</div>
            <div className="text-[12px] text-[var(--ui-text)]">O espaço é <b className="text-amber-300">sorteado</b> ao criar. Arma e mão secundária saem sempre da sua classe.</div>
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
          <div className="ui-card px-2 py-1"><span className="ui-label">Atributos extras</span><div className="font-black text-[15px]" style={{ color: r.color }}>{r.affixes > 0 ? `+${r.affixes} sorteados` : 'nenhum'}</div></div>
        </div>
        {r.affixes > 0 && <div className="text-[11px] text-[var(--ui-dim)]">Extras sorteados entre: {AFFIX_POOL.map((a) => STAT_LABEL[a.stat]).join(', ')}</div>}
        {rarity !== 'legendary' && (() => {
          const up = RARITY_INFO[RARITIES[RARITIES.indexOf(rarity) + 1]];
          return <div className="text-[12px] font-bold text-amber-200">✨ Sorte do ferreiro: {Math.round(CRAFT_RARITY_UP_CHANCE * 100)}% de chance de sair <span style={{ color: up.color }}>{up.label}</span></div>;
        })()}
      </div>

      {/* 3. custo + criar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 ui-card px-2.5 py-1.5 flex items-center gap-3 text-[14px] font-bold">
          <span className="ui-label">Custo</span>
          <span className={`flex items-center gap-1 ${mats >= CRAFT_COST ? '' : 'text-red-400'}`}><Gem color={r.color} size={11} />{CRAFT_COST}</span>
          <span className={save.gold >= gold ? 'text-amber-300' : 'text-red-400'}>🪙 {gold}</span>
          {disc && <span className="text-[10px] text-emerald-300">🤝 Barganha</span>}
        </div>
        <button className="ui-btn ui-btn-gold ui-btn-lg" disabled={!!missing} onClick={doCraft}>🎲 Criar</button>
      </div>
      <button className="ui-btn ui-btn-primary" disabled={!!missing || canMake < 2} onClick={doCraftAll}
        title="Cria itens desta raridade até acabar o material, o ouro ou o espaço na mochila">
        🔨 Forjar todos {canMake >= 2 ? `(×${canMake} · 🪙 ${(gold * canMake).toLocaleString('pt-BR')})` : ''}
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
            <button className="ui-btn ui-btn-primary ui-btn-sm" disabled={!canUse(last, save.classId)} onClick={() => { dispatch((e) => e.equip(last.id)); set({ lastId: null }); }}>Equipar</button>
          </div>
        </div>
      )}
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
    <div className="flex flex-col gap-2">
      <div className="ui-card p-2 text-[12px] text-[var(--ui-text)]">Cada +1 dá <b className="text-amber-300">+15%</b> em todos os atributos do item. Limite atual: <b className="text-amber-300">+{maxUpgrade(save)}</b> (+5 e +1 por promoção, até +15). Custa ouro + material da mesma raridade (Épico usa Raro e Lendário usa Épico, em dobro).</div>
      <div className="grid grid-cols-2 gap-1.5">
        <button className={`ui-btn ui-btn-sm ${onlyEquipped ? 'ui-btn-gold' : 'ui-btn-ghost'}`} onClick={() => setOnlyEquipped(true)}>Equipados</button>
        <button className={`ui-btn ui-btn-sm ${!onlyEquipped ? 'ui-btn-gold' : 'ui-btn-ghost'}`} onClick={() => setOnlyEquipped(false)}>Todos (sua classe)</button>
      </div>
      {list.length === 0 && <div className="ui-card p-4 text-center text-[var(--ui-dim)]">Nenhum item.</div>}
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
                  <span className="text-[10px] flex items-center gap-1">🪙{fmtNum(c.gold)} <Gem color={RARITY_INFO[c.rarity].color} size={9} />{c.mats}</span>
                </>) : 'MÁX'}
              </button>
            } />
        );
      })}
    </div>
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
  const precious = list.some((i) => i.rarity === 'rare' || i.rarity === 'epic' || i.rarity === 'legendary');
  const toggleR = (r: Rarity) => { setConfirm(false); f.set({ rarities: f.rarities.includes(r) ? f.rarities.filter((x) => x !== r) : [...f.rarities, r] }); };
  const opt = (on: boolean, label: string, key: 'protectBetter' | 'protectUpgraded' | 'onlyForeign') => (
    <button onClick={() => { setConfirm(false); f.set({ [key]: !on }); }}
      className={`flex items-center gap-1.5 text-left text-[12px] font-bold px-2 py-1.5 rounded-lg border-2 border-[var(--ui-line)] ${on ? 'bg-emerald-900/50 text-emerald-200' : 'bg-[var(--ui-raise)] text-[var(--ui-dim)]'}`}>
      <span className={`w-4 h-4 rounded border-2 border-[var(--ui-line)] flex items-center justify-center text-[10px] ${on ? 'bg-emerald-400 text-emerald-950' : 'bg-[var(--ui-raise)]'}`}>{on ? '✔' : ''}</span>{label}
    </button>
  );
  const doSalvage = () => { const ids = list.map((i) => i.id); dispatch((e) => ids.forEach((id) => e.salvage(id))); setConfirm(false); };

  return (
    <div className="flex flex-col gap-2">
      <VipAutoSalvage />

      <SectionTitle>Quebrar em massa</SectionTitle>
      <div className="ui-label -mt-1">Raridades</div>
      <div className="grid grid-cols-5 gap-1">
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

      {/* prévia */}
      <div className="ui-card p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="ui-label">{list.length} {list.length === 1 ? 'item será quebrado' : 'itens serão quebrados'}{salvageBonus(save) > 0 && <span className="text-emerald-300 normal-case"> · +{Math.round(salvageBonus(save) * 100)}% bônus</span>}</span>
          <span className="flex items-center gap-2 text-[13px] font-black">
            {gain.length ? <>→ {gain.map(([r, n]) => <span key={r} className="flex items-center gap-1"><Gem color={RARITY_INFO[r].color} size={11} />+{n}</span>)}</> : <span className="text-[var(--ui-dim)] font-bold">nada</span>}
          </span>
        </div>
        {list.length > 0 && (
          <div className="flex flex-wrap gap-1 max-h-[132px] overflow-y-auto ui-scroll">
            {list.map((it) => <div key={it.id} {...tip(() => <ItemTip item={it} />)}><ItemIcon item={it} size={38} /></div>)}
          </div>
        )}
      </div>

      {confirm ? (
        <div className="ui-card p-2.5 flex items-center gap-2 ui-anim-in" style={{ boxShadow: 'inset 0 0 0 2px #b0202a' }}>
          <span className="flex-1 text-[13px] font-bold text-red-200">Inclui itens Raros ou melhores. Quebrar mesmo assim?</span>
          <button className="ui-btn ui-btn-danger ui-btn-sm" onClick={doSalvage}>Sim</button>
          <button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setConfirm(false)}>Não</button>
        </div>
      ) : (
        <button className="ui-btn ui-btn-danger" disabled={list.length === 0} onClick={() => (precious ? setConfirm(true) : doSalvage())}>♻ Quebrar {list.length} {list.length === 1 ? 'item' : 'itens'}</button>
      )}
      <div className="text-[11px] text-[var(--ui-dim)] text-center">Itens equipados nunca são quebrados. Cada item vira material da mesma raridade (upgrades rendem mais).</div>
    </div>
  );
}
