import { VipButton } from './ShopTab';
import { useState } from 'react';
import { ArtIcon } from './artIcons';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import {
  INVENTORY_TAB_SIZE, INVENTORY_TABS_VIP_EXTRA, inventoryCapacity, inventoryTabs, ownTabs, RARITY_INFO,
} from '../data/constants';
import { SLOT_LABEL } from '../data/items';
import { CLASSES } from '../data/classes';
import { DEFAULT_SKIN } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL } from '../renderer/sprites';
import { canUse, canWear, transferCost } from '../engine/items';
import { CoinIcon } from './artIcons';
import { fmtNum } from './format';
import { asWorn, itemScore } from '../engine/stats';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import type { EquipSlot, Item, ItemType, PlayerSaveState, Rarity } from '../types';
import { Gem, ItemIcon } from './common';
import { ItemArt, slotBaseId } from './ItemArt';
import { equippedFor, infoTip, ItemTip, tip, tipIf } from './Tooltip';
import { Empty, Panel } from './menuKit';
import { computeCombatPower } from '../engine/stats';
import { fmtPower } from './Hud';

// ---------------------------------------------------------------------
//  Filtros da mochila (ficam guardados enquanto a página estiver aberta)
// ---------------------------------------------------------------------
type Category = 'all' | 'weapons' | 'armor' | 'accessories';
type SortKey = 'rarity' | 'power' | 'level' | 'upgrade' | 'recent';

const CATEGORIES: { id: Category; label: string; icon: string; types: ItemType[] }[] = [
  { id: 'all', label: 'Todos', icon: '🎒', types: [] },
  { id: 'weapons', label: 'Armas', icon: '⚔️', types: ['mainHand', 'offHand'] },
  { id: 'armor', label: 'Armadura', icon: '🥋', types: ['helmet', 'shoulders', 'armor', 'gloves', 'pants', 'boots'] },
  { id: 'accessories', label: 'Acessórios', icon: '💍', types: ['amulet', 'ring'] },
];
const SORTS: { id: SortKey; label: string }[] = [
  { id: 'rarity', label: 'Raridade' },
  { id: 'power', label: 'Poder (p/ sua classe)' },
  { id: 'level', label: 'Origem (ato)' },
  { id: 'upgrade', label: 'Upgrade (+N)' },
  { id: 'recent', label: 'Mais recentes' },
];

interface Filters {
  search: string;
  rarities: Rarity[];      // vazio = todas
  category: Category;
  slot: ItemType | 'all';
  onlyBetter: boolean;
  onlyMine: boolean;       // esconde arma/mão secundária de outras classes
  sort: SortKey;
  desc: boolean;
  more: boolean;           // painel "Mais filtros" aberto
}
const DEFAULTS: Filters = { search: '', rarities: [], category: 'all', slot: 'all', onlyBetter: false, onlyMine: false, sort: 'rarity', desc: true, more: false };
const useFilters = create<Filters & { set: (p: Partial<Filters>) => void; reset: () => void }>()((set) => ({
  ...DEFAULTS,
  set: (p) => set(p),
  reset: () => set((s) => ({ ...DEFAULTS, more: s.more })),
}));

/** Seleção da tela (item da mochila OU espaço equipado) — mostrada no painel de detalhes à direita. */
const useInvSel = create<{ id: string | null; slot: EquipSlot | null; set: (p: { id?: string | null; slot?: EquipSlot | null }) => void }>()((set) => ({
  id: null, slot: null, set: (p) => set(p),
}));

/** Ganho de pontuação contra o que está equipado no slot (anel compara com o mais fraco). */
export function scoreDelta(item: Item, save: PlayerSaveState) {
  const { ring1, ring2 } = save.equipment;
  const cur = item.type !== 'ring' ? save.equipment[item.type] : itemScore(ring1, save.classId) <= itemScore(ring2, save.classId) ? ring1 : ring2;
  // o item novo herda os upgrades do que está em uso
  return itemScore(asWorn(item, cur), save.classId) - itemScore(cur, save.classId);
}

function applyFilters(save: PlayerSaveState, f: Filters): Item[] {
  const q = f.search.trim().toLowerCase();
  const cat = CATEGORIES.find((c) => c.id === f.category)!;
  const order = new Map(save.inventory.map((it, i) => [it.id, i]));
  const list = save.inventory.filter((it) =>
    (!q || it.name.toLowerCase().includes(q) || SLOT_LABEL[it.type].toLowerCase().includes(q)) &&
    (f.rarities.length === 0 || f.rarities.includes(it.rarity)) &&
    (f.category === 'all' || cat.types.includes(it.type)) &&
    (f.slot === 'all' || it.type === f.slot) &&
    (!f.onlyBetter || (scoreDelta(it, save) > 0 && canWear(it, save))) &&
    (!f.onlyMine || canUse(it, save.classId)));

  const val = (it: Item): number => {
    switch (f.sort) {
      case 'rarity': return RARITIES.indexOf(it.rarity) * 1e6 + itemScore(it, save.classId);
      case 'power': return itemScore(it, save.classId);
      case 'level': return it.itemLevel * 1e3 + RARITIES.indexOf(it.rarity);
      case 'upgrade': return it.upgrade * 1e3 + RARITIES.indexOf(it.rarity);
      case 'recent': return order.get(it.id) ?? 0;
    }
  };
  return list.sort((a, b) => (f.desc ? val(b) - val(a) : val(a) - val(b)));
}

// ---------------------------------------------------------------------
//  Boneco: personagem com os 11 espaços equipados (em cima da mochila)
// ---------------------------------------------------------------------
const LEFT: EquipSlot[] = ['helmet', 'shoulders', 'armor', 'gloves', 'pants'];
const RIGHT: EquipSlot[] = ['amulet', 'ring1', 'ring2', 'boots', 'offHand'];
const slotType = (s: EquipSlot): ItemType => (s === 'ring1' || s === 'ring2' ? 'ring' : s);

function PaperDoll() {
  const save = useGame((s) => s.snap!.save);
  const f = useFilters();
  const sel = useInvSel((x) => x.slot);
  const setSel = useInvSel((x) => x.set);
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const portrait = characterPreviewURL(save.classId, skin, activeCosmetic(save.wings, save)?.id ?? null, activeCosmetic(save.aura, save)?.id ?? null);

  // clicar num espaço mostra o item equipado (painel de detalhes) e filtra a mochila por aquele tipo
  const pick = (s: EquipSlot) => {
    if (sel === s) { setSel({ slot: null }); f.set({ slot: 'all' }); return; }
    setSel({ slot: s, id: null });
    f.set({ slot: slotType(s), category: 'all' });
  };

  const slot = (s: EquipSlot) => (
    <button key={s} onClick={() => pick(s)} {...(save.equipment[s] ? tip(() => <ItemTip item={save.equipment[s]!} hint="Clique: ver / remover" />) : { title: `${SLOT_LABEL[s]} (vazio)` })}
      className={`rounded-xl transition-transform hover:-translate-y-0.5 ${sel === s ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1d1428]' : ''}`}>
      <ItemIcon item={save.equipment[s]} size={50} empty={slotBaseId(s, cls.base)} />
    </button>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between items-start gap-2">
        <div className="flex flex-col gap-1.5">{LEFT.map(slot)}</div>
        <div className="flex-1 flex flex-col items-center gap-1.5">
          <div className="ui-card w-full flex items-end justify-center overflow-hidden" style={{ height: 222, background: `radial-gradient(circle at 50% 55%, ${cls.color}44, #0d0912 70%)` }}>
            <img src={portrait} alt="" className="shrink-0 ui-float" style={{ width: 176 }} />
          </div>
          {slot('mainHand')}
        </div>
        <div className="flex flex-col gap-1.5">{RIGHT.map(slot)}</div>
      </div>

    </div>
  );
}

// ---------------------------------------------------------------------
//  Mochila enxuta: boneco + 1 linha de cabeçalho + 1 linha de busca/filtro + grade.
//  Quebrar itens e auto-quebrar VIP ficam na Forja.
// ---------------------------------------------------------------------
const SORT_SHORT: Record<SortKey, string> = { rarity: 'Raridade', power: 'Poder', level: 'Ato', upgrade: '+N', recent: 'Recentes' };

function FilterPopover({ onClose }: { onClose: () => void }) {
  const save = useGame((s) => s.snap!.save);
  const f = useFilters();
  const countBy = (r: Rarity) => save.inventory.filter((it) => it.rarity === r).length;
  const toggleRarity = (r: Rarity) => f.set({ rarities: f.rarities.includes(r) ? f.rarities.filter((x) => x !== r) : [...f.rarities, r] });
  const toggle = (on: boolean, label: string, click: () => void) => (
    <button onClick={click} className={`ui-btn ui-btn-sm flex-1 ${on ? 'ui-btn-primary' : 'ui-btn-ghost'}`}>{on ? '✔ ' : ''}{label}</button>
  );
  return (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-[330px] ui-panel p-3 flex flex-col gap-2.5 ui-anim-in" style={{ boxShadow: 'inset 0 0 0 2px #f5c451, 0 12px 30px rgba(0,0,0,.6)' }}>
        <div>
          <div className="ui-label mb-1">Raridade</div>
          <div className="flex gap-1.5">
            {RARITIES.map((r) => {
              const on = f.rarities.includes(r);
              return (
                <button key={r} onClick={() => toggleRarity(r)} {...tipIf(RARITY_INFO[r].label)}
                  className="flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg border-2 transition-all"
                  style={{ borderColor: on ? RARITY_INFO[r].color : '#0d0912', background: on ? RARITY_INFO[r].color + '33' : 'rgba(10,6,14,.55)', opacity: countBy(r) === 0 && !on ? 0.45 : 1 }}>
                  <Gem color={RARITY_INFO[r].color} size={14} />
                  <span className="text-[10px] font-bold text-white/80">{countBy(r)}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="ui-label mb-1">Tipo</div>
          <div className="grid grid-cols-4 gap-1.5">
            {CATEGORIES.map((c) => (
              <button key={c.id} {...tipIf(c.label)} onClick={() => f.set({ category: c.id, slot: 'all' })}
                className={`ui-btn ui-btn-sm flex flex-col items-center py-1 ${f.category === c.id ? 'ui-btn-gold' : 'ui-btn-ghost'}`}>
                <span className="text-[18px] leading-none">{c.icon}</span><span className="text-[10px]">{c.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-1.5">
          {toggle(f.onlyBetter, '▲ Só melhorias', () => f.set({ onlyBetter: !f.onlyBetter }))}
          {toggle(f.onlyMine, '🛡 Só da minha classe', () => f.set({ onlyMine: !f.onlyMine }))}
        </div>
        <div>
          <div className="ui-label mb-1 flex justify-between">Ordenar
            <button className="text-[11px] text-amber-200 normal-case tracking-normal" onClick={() => f.set({ desc: !f.desc })}>{f.desc ? '⬇ maior primeiro' : '⬆ menor primeiro'}</button>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {SORTS.map((x) => (
              <button key={x.id} onClick={() => f.set({ sort: x.id })} {...tipIf(x.label)}
                className={`rounded-md border-2 border-[var(--ui-line)] text-[11px] font-bold py-1 ${f.sort === x.id ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950' : 'bg-[var(--ui-raise)] text-[var(--ui-text)]'}`}>
                {SORT_SHORT[x.id]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-1.5">
          <button className="ui-btn ui-btn-ghost ui-btn-sm flex-1" onClick={() => f.reset()}>↺ Limpar</button>
          <button className="ui-btn ui-btn-gold ui-btn-sm flex-1" onClick={onClose}>OK</button>
        </div>
      </div>
    </>
  );
}

function ActiveChip({ children, onRemove, color }: { children: ReactNode; onRemove: () => void; color?: string }) {
  return (
    <button onClick={onRemove} {...tipIf('Remover filtro')} className="ui-chip text-[11px] font-bold pl-2 py-0.5 hover:brightness-125" style={color ? { color } : undefined}>
      {children}<span className="text-[var(--ui-dim)]">✕</span>
    </button>
  );
}

export function InventoryTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const f = useFilters();
  const items = applyFilters(save, f);
  const active = f.search !== '' || f.rarities.length > 0 || f.category !== 'all' || f.slot !== 'all' || f.onlyBetter || f.onlyMine;
  const nFilters = (f.rarities.length ? 1 : 0) + (f.category !== 'all' ? 1 : 0) + (f.slot !== 'all' ? 1 : 0) + (f.onlyBetter ? 1 : 0) + (f.onlyMine ? 1 : 0);
  const better = save.inventory.filter((it) => canWear(it, save) && scoreDelta(it, save) > 0).length;
  const cap = inventoryCapacity(save);
  const cat = CATEGORIES.find((c) => c.id === f.category)!;

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'var(--inv-cols, 336px minmax(0,1fr) 270px)' }}>
      {/* equipamento */}
      <Panel title="Equipamento" icon="class" scroll className="h-full"
        right={<span className="inline-flex items-center gap-1 text-[12px] font-black text-[var(--ui-gold)]"><ArtIcon name="power" size={16} />{fmtPower(computeCombatPower(save))}</span>}>
        <PaperDoll />
        <button className="ui-btn ui-btn-gold w-full mt-2.5" onClick={() => dispatch((e) => e.autoEquip())}>✨ Auto-equipar o melhor</button>
        <div className="text-[11px] text-[var(--ui-dim)] text-center mt-1.5">Clique num espaço para ver o item e filtrar a mochila por ele.</div>
      </Panel>

      {/* mochila */}
      <Panel className="h-full" scroll icon="bag"
        title={<span className={save.inventory.length >= cap ? 'text-red-300' : ''}>Mochila <span className="tabular-nums">{save.inventory.length}<span className="text-[var(--ui-dim)] font-bold"> / {cap}</span></span></span>}
        right={<span className="text-[11px] text-[var(--ui-dim)]">clique duplo: equipar</span>}>
        <div className="flex flex-col gap-2">
          {/* busca + filtro */}
          <div className="relative flex gap-1.5">
            <div className="relative flex-1">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px] opacity-70">🔍</span>
              <input value={f.search} onChange={(e) => f.set({ search: e.target.value })} placeholder="Buscar..."
                className="w-full ui-card pl-8 pr-7 py-1.5 text-[14px] text-white placeholder:text-[var(--ui-dim)] outline-none focus:shadow-[0_0_0_2px_#f5c451]" />
              {f.search && <button aria-label="Limpar busca" className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ui-dim)] hover:text-white" onClick={() => f.set({ search: '' })}>✕</button>}
            </div>
            <button className={`ui-btn ui-btn-sm whitespace-nowrap ${f.onlyBetter ? 'ui-btn-primary' : 'ui-btn-ghost'}`} onClick={() => f.set({ onlyBetter: !f.onlyBetter })} {...tipIf('Só itens melhores que os equipados')}>
              ▲ Melhorias{better > 0 && <span className="ml-1 opacity-80">{better}</span>}
            </button>
            <button className={`ui-btn ui-btn-sm relative whitespace-nowrap ${f.more ? 'ui-btn-gold' : 'ui-btn-ghost'}`} onClick={() => f.set({ more: !f.more })}>
              ⚙ Filtros{nFilters > 0 && <span className="ui-badge">{nFilters}</span>}
            </button>
            {f.more && <FilterPopover onClose={() => f.set({ more: false })} />}
          </div>
          {/* categorias rápidas */}
          <div className="grid grid-cols-4 gap-1">
            {CATEGORIES.map((c) => (
              <button key={c.id} onClick={() => f.set({ category: c.id, slot: 'all' })}
                className={`ui-btn ui-btn-sm ${f.category === c.id && f.slot === 'all' ? 'ui-btn-gold' : 'ui-btn-ghost'}`}>{c.label}</button>
            ))}
          </div>
          {/* filtros ativos como chips removíveis */}
          {active && (
            <div className="flex flex-wrap items-center gap-1">
              {f.search && <ActiveChip onRemove={() => f.set({ search: '' })}>“{f.search}”</ActiveChip>}
              {f.rarities.map((r) => (
                <ActiveChip key={r} color={RARITY_INFO[r].color} onRemove={() => f.set({ rarities: f.rarities.filter((x) => x !== r) })}><Gem color={RARITY_INFO[r].color} size={9} />{RARITY_INFO[r].label}</ActiveChip>
              ))}
              {f.slot !== 'all' && <ActiveChip onRemove={() => f.set({ slot: 'all' })}><ItemArt baseId={slotBaseId(f.slot, CLASSES[save.classId].base)} size={14} /> {SLOT_LABEL[f.slot]}</ActiveChip>}
              {f.onlyBetter && <ActiveChip onRemove={() => f.set({ onlyBetter: false })}>▲ Melhorias</ActiveChip>}
              {f.onlyMine && <ActiveChip onRemove={() => f.set({ onlyMine: false })}>🛡 Minha classe</ActiveChip>}
              {f.category !== 'all' && <span className="text-[11px] text-[var(--ui-dim)]">{cat.label}</span>}
              <span className="text-[11px] text-[var(--ui-dim)] ml-auto">{items.length} de {save.inventory.length}</span>
            </div>
          )}
          <InventoryGrid items={items} showEmpty={!active} />
        </div>
      </Panel>

      {/* detalhes do selecionado */}
      <DetailPanel />
    </div>
  );
}

/** Ao equipar, os upgrades do item em uso passam para o novo por um custo em ouro. */
function TransferNote({ item, save }: { item: Item; save: PlayerSaveState }) {
  const cur = canUse(item, save.classId) ? equippedFor(item, save) : null;
  const cost = transferCost(cur, item);
  if (!cur || !cost) return null;
  const ok = save.gold >= cost;
  return (
    <div className="ui-card px-2.5 py-1.5 text-[12px] leading-snug" {...infoTip('Passar upgrades', [`O +${cur.upgrade} do item em uso vai para o novo, e o antigo volta a +0.`, 'Não gasta materiais.', 'Sem ouro suficiente, o item é equipado sem herdar.'])}>
      {ok ? <>⬆ Ao equipar, herda <b className="text-amber-300">+{cur.upgrade}</b> por </> : <span className="text-red-300">Sem ouro para herdar +{cur.upgrade}: </span>}
      <span className={`inline-flex items-center gap-1 font-black ${ok ? 'text-amber-200' : 'text-red-300'}`}><CoinIcon size={13} />{fmtNum(cost)}</span>
    </div>
  );
}

/** Painel da direita: o item selecionado (mochila ou equipado), comparação e ações. */
function DetailPanel() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const { id, slot, set } = useInvSel();
  const f = useFilters();
  const bagItem = id ? save.inventory.find((i) => i.id === id) ?? null : null;
  const eqItem = !bagItem && slot ? save.equipment[slot] : null;
  const item = bagItem ?? eqItem;
  return (
    <Panel title="Detalhes" icon="chest" scroll className="h-full">
      {!item ? (
        slot ? <Empty icon="bag">{SLOT_LABEL[slot]} vazio — escolha um item na mochila para equipar.</Empty>
          : <Empty icon="bag">Selecione um item da mochila ou um espaço do equipamento para ver os atributos e comparar.</Empty>
      ) : (
        <div className="flex flex-col gap-2.5 ui-anim-in">
          <div className="flex justify-center py-1"><ItemIcon item={item} size={84} /></div>
          <ItemTip item={item} width="100%" />
          {bagItem ? (
            <TransferNote item={bagItem} save={save} />
          ) : null}
          {bagItem ? (
            <div className="grid grid-cols-2 gap-1.5">
              <button className="ui-btn ui-btn-primary" disabled={!canWear(bagItem, save)} onClick={() => { dispatch((e) => e.equip(bagItem.id)); set({ id: null }); }}>Equipar</button>
              <button className="ui-btn ui-btn-ghost" onClick={() => { dispatch((e) => e.salvage(bagItem.id)); set({ id: null }); }}>Quebrar</button>
            </div>
          ) : slot && (
            <button className="ui-btn ui-btn-danger" onClick={() => { dispatch((e) => e.unequip(slot)); set({ slot: null }); f.set({ slot: 'all' }); }}>Remover</button>
          )}
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------
//  Grade estilo Diablo + balão de detalhes com comparação
// ---------------------------------------------------------------------
const CELL = 50; // 7 colunas x 5 linhas = 35 por aba

function InventoryGrid({ items, showEmpty }: { items: Item[]; showEmpty: boolean }) {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const selId = useInvSel((x) => x.id);
  const setSel = useInvSel((x) => x.set);
  const setSelId = (id: string | null) => setSel({ id, slot: null });
  const [page, setPage] = useState(0);

  // abas: 2 grátis + as compradas na Loja + 2 do VIP (35 espaços cada). Itens além da capacidade (VIP desligado) continuam visíveis.
  const own = ownTabs(save);
  const totalTabs = own + INVENTORY_TABS_VIP_EXTRA;
  const openTabs = inventoryTabs(save);
  const shownTabs = Math.max(totalTabs, Math.ceil(items.length / INVENTORY_TAB_SIZE));
  const cur = Math.min(page, shownTabs - 1);
  const pageItems = items.slice(cur * INVENTORY_TAB_SIZE, (cur + 1) * INVENTORY_TAB_SIZE);
  const locked = cur >= openTabs;
  const empties = showEmpty && !locked ? Math.max(0, INVENTORY_TAB_SIZE - pageItems.length) : 0;
  const countIn = (t: number) => Math.max(0, Math.min(INVENTORY_TAB_SIZE, items.length - t * INVENTORY_TAB_SIZE));

  const equip = (it: Item) => {
    if (!canWear(it, save)) return;
    dispatch((e) => e.equip(it.id));
    setSelId(null);
  };

  if (save.inventory.length === 0 && !showEmpty) return null;
  return (
    <div className="flex flex-col gap-2">
      {save.inventory.length > 0 && items.length === 0 && (
        <div className="ui-card p-4 text-center text-[var(--ui-dim)]">Nenhum item com esses filtros.</div>
      )}
      {/* abas da mochila */}
      <div className="flex gap-1 -mb-1 px-1">
        {Array.from({ length: shownTabs }, (_, t) => {
          const isVip = t >= own;
          const open = t < openTabs;
          return (
            <button key={t} onClick={() => setPage(t)}
              className={`flex-1 rounded-t-lg border-2 border-b-0 border-[var(--ui-line)] py-1 text-[12px] font-black flex items-center justify-center gap-1 transition-colors ${
                cur === t ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950' : open ? 'bg-[var(--ui-raise)] text-[var(--ui-text)] hover:bg-[var(--ui-raise)]' : 'bg-[var(--ui-raise)] text-[var(--ui-dim)]'}`}>
              {isVip && <span className={`text-[9px] px-1 rounded ${cur === t ? 'bg-amber-950/20' : 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950'}`}>VIP</span>}
              {open ? `Aba ${t + 1}` : `🔒 ${t + 1}`}
              <span className="opacity-70 font-bold">{countIn(t)}</span>
            </button>
          );
        })}
      </div>

      {locked && pageItems.length === 0 ? (
        <div className="ui-card p-5 flex flex-col items-center gap-2 text-center" style={{ boxShadow: 'inset 0 0 0 2px #6b4f1a' }}>
          <div className="text-[30px]">👑</div>
          <div className="font-black text-amber-300">Aba exclusiva VIP</div>
          <div className="text-[12px] text-[var(--ui-dim)]">VIP ganha +{INVENTORY_TABS_VIP_EXTRA} abas de mochila (+{INVENTORY_TABS_VIP_EXTRA * INVENTORY_TAB_SIZE} espaços).</div>
          <VipButton />
        </div>
      ) : (
      <div className="ui-card p-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(7, ${CELL}px)`, justifyContent: 'space-evenly' }}>
        {pageItems.map((it) => {
          const usable = canUse(it, save.classId);
          const better = canWear(it, save) && scoreDelta(it, save) > 0;
          return (
            <button key={it.id}
              onClick={() => setSelId(selId === it.id ? null : it.id)}
              onDoubleClick={() => equip(it)}
              onContextMenu={(e) => { e.preventDefault(); equip(it); }}
              {...tip(() => <ItemTip item={it} hint="Clique: selecionar · Clique duplo / botão direito: equipar" />)}
              className={`relative rounded-[10px] transition-transform hover:-translate-y-0.5 ${selId === it.id ? 'ring-2 ring-white ring-offset-1 ring-offset-[#120c18]' : ''}`}
              style={usable ? undefined : { filter: 'grayscale(.7) brightness(.7)' }}>
              <ItemIcon item={it} size={CELL} />
              {better && <span className="absolute -top-1 -left-1 w-[18px] h-[18px] rounded-full text-[10px] font-black flex items-center justify-center bg-emerald-500 text-emerald-950 border-2 border-[var(--ui-line)]">▲</span>}
              {!usable && <span className="absolute -top-1 -left-1 w-[18px] h-[18px] rounded-full text-[10px] font-black flex items-center justify-center bg-red-600 text-white border-2 border-[var(--ui-line)]">✖</span>}
            </button>
          );
        })}
        {Array.from({ length: empties }, (_, i) => (
          <div key={`e${i}`} className="ui-itemslot opacity-40" style={{ width: CELL, height: CELL }} />
        ))}
      </div>
      )}
      {locked && pageItems.length > 0 && <div className="text-[11px] text-amber-300 text-center -mt-1">VIP desligado: estes itens continuam aqui, mas novos drops não cabem nesta aba.</div>}

    </div>
  );
}
