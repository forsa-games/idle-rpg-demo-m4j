import { useState } from 'react';
import { create } from 'zustand';
import {
  INVENTORY_TAB_SIZE, INVENTORY_TABS_FREE, INVENTORY_TABS_VIP_EXTRA, inventoryCapacity, inventoryTabs, PCT_STATS, RARITY_INFO, STAT_LABEL,
} from '../data/constants';
import { SLOT_LABEL } from '../data/items';
import { CLASSES } from '../data/classes';
import { DEFAULT_SKIN } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL } from '../renderer/sprites';
import { CLASS_LABEL_SHORT } from '../data/items';
import { canUse, itemClasses, salvageYield } from '../engine/items';
import { itemFinalStats, itemScore } from '../engine/stats';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import type { EquipSlot, Item, ItemType, PlayerSaveState, Rarity, StatKey } from '../types';
import { fmtStat, Gem, ItemIcon, ItemRow, rarityColor, SLOT_ICON } from './common';
import { VipAutoSalvage } from './VipAutoSalvage';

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
  { id: 'level', label: 'Nível do item' },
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

/** Ganho de pontuação contra o que está equipado no slot (anel compara com o mais fraco). */
export function scoreDelta(item: Item, save: PlayerSaveState) {
  const cur = item.type === 'ring'
    ? Math.min(itemScore(save.equipment.ring1, save.classId), itemScore(save.equipment.ring2, save.classId))
    : itemScore(save.equipment[item.type], save.classId);
  return itemScore(item, save.classId) - cur;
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
    (!f.onlyBetter || (scoreDelta(it, save) > 0 && canUse(it, save.classId))) &&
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
  const dispatch = useGame((s) => s.dispatch);
  const f = useFilters();
  const [sel, setSel] = useState<EquipSlot | null>(null);
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const portrait = characterPreviewURL(save.classId, skin, activeCosmetic(save.wings, save)?.id ?? null, activeCosmetic(save.aura, save)?.id ?? null);
  const selItem = sel ? save.equipment[sel] : null;

  // clicar num espaço mostra o item equipado e filtra a mochila por aquele tipo
  const pick = (s: EquipSlot) => {
    if (sel === s) { setSel(null); f.set({ slot: 'all' }); return; }
    setSel(s);
    f.set({ slot: slotType(s), category: 'all' });
  };

  const slot = (s: EquipSlot) => (
    <button key={s} onClick={() => pick(s)} title={SLOT_LABEL[s]}
      className={`rounded-xl transition-transform hover:-translate-y-0.5 ${sel === s ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1d1428]' : ''}`}>
      <ItemIcon item={save.equipment[s]} size={48} empty={SLOT_ICON[s]} />
    </button>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between items-start gap-2">
        <div className="flex flex-col gap-1.5">{LEFT.map(slot)}</div>
        <div className="flex-1 flex flex-col items-center gap-1.5">
          <div className="g-inset w-full flex items-end justify-center overflow-hidden" style={{ height: 214, background: `radial-gradient(circle at 50% 55%, ${cls.color}44, #0d0912 70%)` }}>
            <img src={portrait} alt="" className="pixelated g-float" style={{ width: 210 }} />
          </div>
          {slot('mainHand')}
        </div>
        <div className="flex flex-col gap-1.5">{RIGHT.map(slot)}</div>
      </div>

      {sel && (
        <div className="g-anim-in">
          {selItem ? (
            <ItemRow item={selItem} extra={<span className="text-[10px] font-bold px-1.5 rounded bg-cyan-500/20 text-cyan-300">EQUIPADO</span>}
              right={<button className="g-btn g-red g-sm" onClick={() => { dispatch((e) => e.unequip(sel)); setSel(null); f.set({ slot: 'all' }); }}>Remover</button>} />
          ) : <div className="g-inset p-2.5 text-center text-[13px] text-[#b9a6cc]">{SLOT_LABEL[sel]} vazio — equipe algo da mochila abaixo.</div>}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
export function InventoryTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const f = useFilters();
  const [confirm, setConfirm] = useState(false);

  const items = applyFilters(save, f);
  const active = f.search !== '' || f.rarities.length > 0 || f.category !== 'all' || f.slot !== 'all' || f.onlyBetter || f.onlyMine;
  const foreign = save.inventory.filter((it) => !canUse(it, save.classId)).length;
  const cat = CATEGORIES.find((c) => c.id === f.category)!;
  const extraCount = (f.category !== 'all' ? 1 : 0) + (f.slot !== 'all' ? 1 : 0) + (f.onlyBetter ? 1 : 0) + (f.onlyMine ? 1 : 0);
  const slotOptions = (f.category === 'all' ? CATEGORIES.flatMap((c) => c.types) : cat.types);
  const countBy = (r: Rarity) => save.inventory.filter((it) => it.rarity === r).length;
  const gain = RARITIES.map((r) => [r, items.filter((i) => i.rarity === r).reduce((s, i) => s + salvageYield(i), 0)] as const).filter(([, n]) => n > 0);
  const toggleRarity = (r: Rarity) => f.set({ rarities: f.rarities.includes(r) ? f.rarities.filter((x) => x !== r) : [...f.rarities, r] });

  return (
    <div className="flex flex-col gap-2">
      <PaperDoll />

      {/* cabeçalho da mochila */}
      <div className="g-inset p-2 flex items-center gap-3">
        <div className="flex-1">
          <div className="g-label">🎒 Mochila</div>
          <div className="font-bold text-[18px]">{save.inventory.length}<span className="text-[#b9a6cc] text-[14px]"> / {inventoryCapacity(save.settings.vip)}</span></div>
        </div>
        <button className="g-btn g-gold" onClick={() => dispatch((e) => e.autoEquip())}>✨ Auto-equipar</button>
      </div>

      <VipAutoSalvage />

      {/* busca */}
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] opacity-70">🔍</span>
        <input value={f.search} onChange={(e) => f.set({ search: e.target.value })} placeholder="Buscar item (ex.: Espada, Anel)…"
          className="w-full g-inset pl-9 pr-8 py-2 text-[16px] text-white placeholder:text-[#8f7ca6] outline-none focus:shadow-[0_0_0_2px_#f5c451]" />
        {f.search && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-[#b9a6cc] hover:text-white px-1" onClick={() => f.set({ search: '' })}>✕</button>}
      </div>

      {/* raridade */}
      <div>
        <div className="g-label mb-1">Raridade</div>
        <div className="flex flex-wrap gap-1.5">
          {RARITIES.map((r) => {
            const on = f.rarities.includes(r);
            const n = countBy(r);
            return (
              <button key={r} onClick={() => toggleRarity(r)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 text-[13px] font-bold transition-all"
                style={{
                  borderColor: on ? RARITY_INFO[r].color : '#0d0912',
                  background: on ? RARITY_INFO[r].color + '33' : 'rgba(10,6,14,.55)',
                  color: RARITY_INFO[r].color,
                  boxShadow: on ? `0 0 8px ${RARITY_INFO[r].color}66` : 'none',
                  opacity: n === 0 && !on ? 0.45 : 1,
                }}>
                <Gem color={RARITY_INFO[r].color} size={11} />
                {RARITY_INFO[r].label}
                <span className="text-[11px] text-white/80">{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* mais filtros (tipo, slot, melhorias, ordenação) */}
      <button className="g-btn g-dark g-sm flex items-center justify-between" onClick={() => f.set({ more: !f.more })}>
        <span>⚙ Mais filtros {extraCount > 0 && <span className="ml-1 px-1.5 rounded bg-amber-400 text-amber-950">{extraCount}</span>}</span>
        <span className="text-[11px] opacity-80">{cat.label} · {SORTS.find((x) => x.id === f.sort)!.label.split(' (')[0]} {f.more ? '▲' : '▼'}</span>
      </button>
      {f.more && <div className="flex flex-col gap-2 g-anim-in">
      <div>
        <div className="g-label mb-1">Tipo</div>
        <div className="grid grid-cols-4 gap-1.5">
          {CATEGORIES.map((c) => (
            <button key={c.id} onClick={() => f.set({ category: c.id, slot: 'all' })}
              className={`g-btn g-sm flex flex-col items-center gap-0.5 py-1.5 ${f.category === c.id ? 'g-gold' : 'g-dark'}`}>
              <span className="text-[17px] leading-none">{c.icon}</span>{c.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 mt-2">
          <select value={f.slot} onChange={(e) => f.set({ slot: e.target.value as ItemType | 'all' })}
            className="flex-1 g-inset px-2 py-1.5 text-[14px] text-white outline-none bg-[#1a1225]">
            <option value="all">Todos os slots</option>
            {slotOptions.map((t) => <option key={t} value={t}>{SLOT_LABEL[t]}</option>)}
          </select>
          <button onClick={() => f.set({ onlyBetter: !f.onlyBetter })}
            className={`g-btn g-sm ${f.onlyBetter ? 'g-green' : 'g-dark'}`} title="Mostrar só itens melhores que os equipados">
            ▲ Só melhorias
          </button>
        </div>
        <button onClick={() => f.set({ onlyMine: !f.onlyMine })}
          className={`g-btn g-sm w-full mt-2 ${f.onlyMine ? 'g-green' : 'g-dark'}`}>
          🛡 Só itens que o {CLASSES[save.classId].name} pode usar {foreign > 0 && <span className="opacity-80">({foreign} de outras classes)</span>}
        </button>
      </div>

      {/* ordenação */}
      <div className="flex items-center gap-2">
        <span className="g-label whitespace-nowrap">Ordenar</span>
        <select value={f.sort} onChange={(e) => f.set({ sort: e.target.value as SortKey })}
          className="flex-1 g-inset px-2 py-1.5 text-[14px] text-white outline-none bg-[#1a1225]">
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <button className="g-btn g-dark g-sm" onClick={() => f.set({ desc: !f.desc })} title="Inverter ordem">
          {f.desc ? '⬇ Maior' : '⬆ Menor'}
        </button>
      </div>
      </div>}

      {/* resumo + ações em massa */}
      <div className="flex items-center justify-between gap-2 border-t-2 border-[#0d0912] pt-2">
        <span className="text-[13px] text-[#d8c9e8]">
          Mostrando <b className="text-white">{items.length}</b> de {save.inventory.length}
        </span>
        {active && <button className="g-btn g-dark g-sm" onClick={() => { f.reset(); setConfirm(false); }}>↺ Limpar filtros</button>}
      </div>

      {items.length > 0 && (confirm ? (
        <div className="g-inset p-2.5 flex flex-col gap-2 g-anim-in" style={{ boxShadow: 'inset 0 0 0 2px #b0202a' }}>
          <div className="text-[13px]">
            Quebrar <b>{items.length}</b> {items.length === 1 ? 'item' : 'itens'} filtrados? Você recebe:
            <span className="inline-flex flex-wrap gap-2 ml-1 align-middle">
              {gain.map(([r, n]) => <span key={r} className="inline-flex items-center gap-1 font-bold"><Gem color={RARITY_INFO[r].color} size={10} />{n}</span>)}
            </span>
          </div>
          <div className="flex gap-2">
            <button className="g-btn g-red g-sm flex-1" onClick={() => { const ids = items.map((i) => i.id); dispatch((e) => ids.forEach((id) => e.salvage(id))); setConfirm(false); }}>Sim, quebrar</button>
            <button className="g-btn g-dark g-sm flex-1" onClick={() => setConfirm(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button className="g-btn g-dark g-sm" onClick={() => setConfirm(true)}>
          🔨 Quebrar {active ? 'os filtrados' : 'todos'} ({items.length})
        </button>
      ))}

      {/* grade estilo Diablo: um quadrado por item */}
      <InventoryGrid items={items} showEmpty={!active} />
    </div>
  );
}

// ---------------------------------------------------------------------
//  Grade estilo Diablo + balão de detalhes com comparação
// ---------------------------------------------------------------------
const CELL = 52; // 7 colunas x 5 linhas = 35 por aba

/** Diferença de atributos entre o item e o equipado no mesmo espaço. */
function compareWithEquipped(item: Item, save: PlayerSaveState) {
  let cur: Item | null;
  if (item.type === 'ring') {
    const a = save.equipment.ring1, b = save.equipment.ring2;
    cur = !a || !b ? null : itemScore(a, save.classId) <= itemScore(b, save.classId) ? a : b;
  } else cur = save.equipment[item.type];
  const mine = itemFinalStats(item), theirs = cur ? itemFinalStats(cur) : {};
  const keys = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])] as StatKey[];
  const diffs = keys.map((k) => ({ k, d: +((mine[k] ?? 0) - (theirs[k] ?? 0)).toFixed(3) })).filter((x) => x.d !== 0);
  return { cur, diffs };
}

function ItemTooltip({ item, x, y }: { item: Item; x: number; y: number }) {
  const save = useGame((s) => s.snap!.save);
  const usable = canUse(item, save.classId);
  const owners = itemClasses(item);
  const { cur, diffs } = compareWithEquipped(item, save);
  const W = 280;
  const left = Math.max(8, x - W - 18);
  const top = Math.min(y - 10, window.innerHeight - 320);
  const c = rarityColor(item.rarity);
  return (
    <div className="fixed z-50 pointer-events-none g-panel p-3 flex flex-col gap-1.5" style={{ left, top, width: W, boxShadow: `inset 0 0 0 2px ${c}, 0 10px 30px rgba(0,0,0,.6)` }}>
      <div className="font-black text-[17px] leading-tight g-shadow-text" style={{ color: c }}>
        {item.name}{item.upgrade > 0 && <span className="text-amber-300"> +{item.upgrade}</span>}
      </div>
      <div className="text-[11px] text-[#b9a6cc] font-bold">{RARITY_INFO[item.rarity].label} · {SLOT_LABEL[item.type]} · Nível {item.itemLevel}</div>
      <div className="h-px bg-white/10" />
      {Object.entries(itemFinalStats(item)).map(([k, v]) => (
        <div key={k} className="text-[13px] font-bold text-[#f1eaf7]">◆ {STAT_LABEL[k as StatKey]} {PCT_STATS.includes(k as StatKey) ? '+' : ''}{fmtStat(k as StatKey, v as number)}</div>
      ))}
      {!usable && <div className="text-[12px] font-black text-red-300">✖ Só {owners?.map((o) => CLASS_LABEL_SHORT[o]).join('/')} pode usar</div>}
      {usable && (
        <>
          <div className="h-px bg-white/10" />
          <div className="g-label">{cur ? `Comparado a: ${cur.name}${cur.upgrade ? ` +${cur.upgrade}` : ''}` : 'Espaço vazio — tudo é ganho'}</div>
          {diffs.length === 0 ? <div className="text-[12px] text-[#b9a6cc]">Sem diferença</div> : diffs.map(({ k, d }) => (
            <div key={k} className={`text-[12px] font-black ${d > 0 ? 'text-emerald-300' : 'text-red-300'}`}>
              {d > 0 ? '▲ +' : '▼ '}{fmtStat(k, d)} {STAT_LABEL[k]}
            </div>
          ))}
        </>
      )}
      <div className="text-[10px] text-[#9d8ab3] mt-1">Clique: selecionar · Clique duplo / botão direito: equipar</div>
    </div>
  );
}

function InventoryGrid({ items, showEmpty }: { items: Item[]; showEmpty: boolean }) {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const [selId, setSelId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ item: Item; x: number; y: number } | null>(null);
  const [page, setPage] = useState(0);
  const sel = selId ? save.inventory.find((i) => i.id === selId) ?? null : null;

  // abas: 2 grátis + 2 do VIP (35 espaços cada). Itens além da capacidade (VIP desligado) continuam visíveis.
  const vip = save.settings.vip;
  const totalTabs = INVENTORY_TABS_FREE + INVENTORY_TABS_VIP_EXTRA;
  const openTabs = inventoryTabs(vip);
  const shownTabs = Math.max(totalTabs, Math.ceil(items.length / INVENTORY_TAB_SIZE));
  const cur = Math.min(page, shownTabs - 1);
  const pageItems = items.slice(cur * INVENTORY_TAB_SIZE, (cur + 1) * INVENTORY_TAB_SIZE);
  const locked = cur >= openTabs;
  const empties = showEmpty && !locked ? Math.max(0, INVENTORY_TAB_SIZE - pageItems.length) : 0;
  const countIn = (t: number) => Math.max(0, Math.min(INVENTORY_TAB_SIZE, items.length - t * INVENTORY_TAB_SIZE));

  const equip = (it: Item) => {
    if (!canUse(it, save.classId)) return;
    dispatch((e) => e.equip(it.id));
    setSelId(null);
    setHover(null);
  };

  if (save.inventory.length === 0 && !showEmpty) return null;
  return (
    <div className="flex flex-col gap-2">
      {save.inventory.length > 0 && items.length === 0 && (
        <div className="g-inset p-4 text-center text-[#b9a6cc]">Nenhum item com esses filtros.</div>
      )}
      {/* abas da mochila */}
      <div className="flex gap-1 -mb-1 px-1">
        {Array.from({ length: shownTabs }, (_, t) => {
          const isVip = t >= INVENTORY_TABS_FREE;
          const open = t < openTabs;
          return (
            <button key={t} onClick={() => setPage(t)}
              className={`flex-1 rounded-t-lg border-2 border-b-0 border-[#0d0912] py-1 text-[12px] font-black flex items-center justify-center gap-1 transition-colors ${
                cur === t ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950' : open ? 'bg-[#2e2040] text-[#d8c9e8] hover:bg-[#3b2d4a]' : 'bg-[#1a1225] text-[#7d6a92]'}`}>
              {isVip && <span className={`text-[9px] px-1 rounded ${cur === t ? 'bg-amber-950/20' : 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950'}`}>VIP</span>}
              {open ? `Aba ${t + 1}` : `🔒 ${t + 1}`}
              <span className="opacity-70 font-bold">{countIn(t)}</span>
            </button>
          );
        })}
      </div>

      {locked && pageItems.length === 0 ? (
        <div className="g-inset p-5 flex flex-col items-center gap-2 text-center" style={{ boxShadow: 'inset 0 0 0 2px #6b4f1a' }}>
          <div className="text-[30px]">👑</div>
          <div className="font-black text-amber-300">Aba exclusiva VIP</div>
          <div className="text-[12px] text-[#b9a6cc]">VIP ganha +{INVENTORY_TABS_VIP_EXTRA} abas de mochila (+{INVENTORY_TABS_VIP_EXTRA * INVENTORY_TAB_SIZE} espaços).</div>
          <button className="g-btn g-gold g-sm" onClick={() => dispatch((e) => e.setSettings({ vip: true }))}>Ativar VIP</button>
        </div>
      ) : (
      <div className="g-inset p-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(7, ${CELL}px)`, justifyContent: 'center' }}
        onMouseLeave={() => setHover(null)}>
        {pageItems.map((it) => {
          const usable = canUse(it, save.classId);
          const better = usable && scoreDelta(it, save) > 0;
          return (
            <button key={it.id}
              onClick={() => setSelId(selId === it.id ? null : it.id)}
              onDoubleClick={() => equip(it)}
              onContextMenu={(e) => { e.preventDefault(); equip(it); }}
              onMouseMove={(e) => setHover({ item: it, x: e.clientX, y: e.clientY })}
              className={`relative rounded-[10px] transition-transform hover:-translate-y-0.5 ${selId === it.id ? 'ring-2 ring-white ring-offset-1 ring-offset-[#120c18]' : ''}`}
              style={usable ? undefined : { filter: 'grayscale(.7) brightness(.7)' }}>
              <ItemIcon item={it} size={CELL} />
              {better && <span className="absolute -top-1 -left-1 w-[18px] h-[18px] rounded-full text-[10px] font-black flex items-center justify-center bg-emerald-500 text-emerald-950 border-2 border-[#0d0912]">▲</span>}
              {!usable && <span className="absolute -top-1 -left-1 w-[18px] h-[18px] rounded-full text-[10px] font-black flex items-center justify-center bg-red-600 text-white border-2 border-[#0d0912]">✖</span>}
            </button>
          );
        })}
        {Array.from({ length: empties }, (_, i) => (
          <div key={`e${i}`} className="g-slot opacity-40" style={{ width: CELL, height: CELL }} />
        ))}
      </div>
      )}
      {locked && pageItems.length > 0 && <div className="text-[11px] text-amber-300 text-center -mt-1">VIP desligado: estes itens continuam aqui, mas novos drops não cabem nesta aba.</div>}

      {/* item selecionado */}
      {sel && (
        <div className="g-anim-in">
          <ItemRow item={sel} right={<>
            <button className="g-btn g-green g-sm" disabled={!canUse(sel, save.classId)} onClick={() => equip(sel)}>Equipar</button>
            <button className="g-btn g-dark g-sm" onClick={() => { dispatch((e) => e.salvage(sel.id)); setSelId(null); }}>Quebrar</button>
          </>} />
        </div>
      )}
      {hover && save.inventory.some((i) => i.id === hover.item.id) && <ItemTooltip item={hover.item} x={hover.x} y={hover.y} />}
    </div>
  );
}
