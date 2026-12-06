// Ferreiro estilo Diablo: abas Criar / Melhorar / Quebrar.
// Em "Criar", uma aba por tipo de item (arma, elmo, peitoral...), escolha de raridade,
// prévia dos atributos garantidos e custo antes de criar.
import { useState } from 'react';
import { create } from 'zustand';
import { CRAFT_COST, inventoryCapacity, PCT_STATS, RARITY_INFO, STAT_LABEL } from '../data/constants';
import { AFFIX_POOL, SLOT_LABEL } from '../data/items';
import { craftItemLevel } from '../engine/GameEngine';
import { baseStatsPreview, canUse, craftBaseFor, craftGold, salvageYield, upgradeCost } from '../engine/items';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import type { Item, ItemType, Rarity, StatKey } from '../types';
import { fmtStat, Gem, ItemIcon, ItemRow, rarityColor, SectionTitle } from './common';
import { VipAutoSalvage } from './VipAutoSalvage';

type Mode = 'craft' | 'upgrade' | 'salvage';

const CRAFT_TABS: { type: ItemType; label: string; icon: string }[] = [
  { type: 'mainHand', label: 'Arma', icon: '⚔️' },
  { type: 'offHand', label: 'Secundária', icon: '🛡️' },
  { type: 'helmet', label: 'Elmo', icon: '⛑️' },
  { type: 'shoulders', label: 'Ombros', icon: '🎽' },
  { type: 'armor', label: 'Peitoral', icon: '🥋' },
  { type: 'gloves', label: 'Luvas', icon: '🧤' },
  { type: 'pants', label: 'Calças', icon: '👖' },
  { type: 'boots', label: 'Botas', icon: '👢' },
  { type: 'amulet', label: 'Amuleto', icon: '📿' },
  { type: 'ring', label: 'Anel', icon: '💍' },
];

// escolhas do ferreiro ficam lembradas enquanto a página estiver aberta
const useForge = create<{ mode: Mode; type: ItemType; rarity: Rarity; lastId: string | null; set: (p: Partial<{ mode: Mode; type: ItemType; rarity: Rarity; lastId: string | null }>) => void }>()((set) => ({
  mode: 'craft', type: 'mainHand', rarity: 'common', lastId: null,
  set: (p) => set(p),
}));

const statLine = (k: StatKey, v: number) => `${STAT_LABEL[k]} ${PCT_STATS.includes(k) ? '+' : ''}${fmtStat(k, v)}`;

export function ForgeTab() {
  const mode = useForge((s) => s.mode);
  const set = useForge((s) => s.set);
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-1.5">
        {([['craft', '🔨 Criar'], ['upgrade', '⬆ Melhorar'], ['salvage', '♻ Quebrar']] as const).map(([m, label]) => (
          <button key={m} className={`g-btn ${mode === m ? 'g-gold' : 'g-dark'}`} onClick={() => set({ mode: m })}>{label}</button>
        ))}
      </div>
      <div className="text-[11px] text-rose-300 font-bold text-center">⚠ Sem fusão: a raridade de um item nunca muda.</div>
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
  const { type, rarity, lastId, set } = useForge();
  const ilvl = craftItemLevel(save);
  const base = craftBaseFor(type, save.classId);
  const r = RARITY_INFO[rarity];
  const guaranteed = baseStatsPreview(base.id, rarity, ilvl);
  const gold = craftGold(rarity, ilvl);
  const mats = save.materials[rarity];
  const full = save.inventory.length >= inventoryCapacity(save.settings.vip);
  const missing = mats < CRAFT_COST ? `Faltam ${CRAFT_COST - mats} materiais ${r.label.toLowerCase()}s` : save.gold < gold ? `Faltam ${gold - save.gold} de gold` : full ? 'Mochila cheia' : null;
  const last = lastId ? save.inventory.find((i) => i.id === lastId) ?? null : null;
  const tab = CRAFT_TABS.find((t) => t.type === type)!;

  const doCraft = () => {
    dispatch((e) => e.craft(rarity, type));
    const inv = useGame.getState().snap!.save.inventory;
    set({ lastId: inv[inv.length - 1]?.id ?? null });
  };

  return (
    <div className="flex gap-2">
      {/* abas de tipo (coluna, como no ferreiro do Diablo) */}
      <div className="flex flex-col gap-1 shrink-0">
        {CRAFT_TABS.map((t) => (
          <button key={t.type} onClick={() => set({ type: t.type, lastId: null })} title={t.label}
            className={`w-[62px] h-[44px] rounded-lg border-2 border-[#0d0912] flex flex-col items-center justify-center text-[10px] font-bold leading-none gap-0.5 transition-all ${
              type === t.type ? 'bg-gradient-to-b from-[#ffe08a] to-[#d4931c] text-amber-950 translate-x-1 shadow-[0_0_10px_rgba(245,196,81,.5)]' : 'bg-gradient-to-b from-[#3b2d4a] to-[#1f1729] text-[#d8c9e8] hover:brightness-125'}`}>
            <span className="text-[18px]" style={{ filter: 'drop-shadow(0 1px 0 #000)' }}>{t.icon}</span>{t.label}
          </button>
        ))}
      </div>

      {/* receita */}
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <div className="g-inset p-2.5 flex items-center gap-2.5">
          <ItemIcon item={{ id: 'p', baseId: base.id, name: base.name, type, rarity, itemLevel: ilvl, upgrade: 0, stats: {} }} size={52} />
          <div className="min-w-0">
            <div className="g-label">{tab.label}</div>
            <div className="font-bold text-[18px] g-shadow-text" style={{ color: r.color }}>{base.name}</div>
            <div className="text-[11px] text-[#b9a6cc]">Nível do item {ilvl} · {SLOT_LABEL[type]}{base.classes && ' · da sua classe'}</div>
          </div>
        </div>

        <div className="g-label">Raridade</div>
        <div className="grid grid-cols-5 gap-1">
          {RARITIES.map((q) => {
            const have = save.materials[q];
            return (
              <button key={q} onClick={() => set({ rarity: q })}
                className="rounded-lg border-2 py-1.5 flex flex-col items-center gap-0.5 transition-all"
                style={{
                  borderColor: rarity === q ? RARITY_INFO[q].color : '#0d0912',
                  background: rarity === q ? RARITY_INFO[q].color + '30' : 'rgba(10,6,14,.55)',
                  boxShadow: rarity === q ? `0 0 10px ${RARITY_INFO[q].color}77` : 'none',
                }}>
                <Gem color={RARITY_INFO[q].color} size={13} />
                <span className="text-[10px] font-bold" style={{ color: RARITY_INFO[q].color }}>{RARITY_INFO[q].label}</span>
                <span className={`text-[10px] ${have >= CRAFT_COST ? 'text-emerald-300' : 'text-[#9d8ab3]'}`}>{have}/{CRAFT_COST}</span>
              </button>
            );
          })}
        </div>

        {/* prévia */}
        <div className="g-inset p-2.5 flex flex-col gap-1.5" style={{ boxShadow: `inset 0 0 0 2px ${r.color}88` }}>
          <div className="g-label">Atributos garantidos</div>
          {Object.entries(guaranteed).map(([k, v]) => (
            <div key={k} className="text-[14px] font-bold" style={{ color: r.color }}>◆ {statLine(k as StatKey, v as number)}</div>
          ))}
          <div className="g-label mt-1">Atributos aleatórios</div>
          {r.affixes > 0 ? (
            <div className="text-[13px] text-[#e9dcf5]">
              <b className="text-amber-300">+{r.affixes}</b> {r.affixes === 1 ? 'atributo sorteado' : 'atributos sorteados'} entre:{' '}
              <span className="text-[#b9a6cc]">{AFFIX_POOL.map((a) => STAT_LABEL[a.stat]).join(', ')}</span>
            </div>
          ) : <div className="text-[13px] text-[#9d8ab3]">Nenhum (itens Normais não têm atributos extras)</div>}
        </div>

        {/* custo + criar */}
        <div className="flex items-center gap-2">
          <div className="flex-1 g-inset px-2.5 py-1.5 flex items-center gap-3 text-[14px] font-bold">
            <span className="g-label">Custo</span>
            <span className={`flex items-center gap-1 ${mats >= CRAFT_COST ? '' : 'text-red-400'}`}><Gem color={r.color} size={11} />{CRAFT_COST}</span>
            <span className={save.gold >= gold ? 'text-amber-300' : 'text-red-400'}>🪙 {gold}</span>
          </div>
          <button className="g-btn g-gold g-lg" disabled={!!missing} onClick={doCraft}>🔨 Criar</button>
        </div>
        {missing && <div className="text-[12px] text-red-300 text-right -mt-1">{missing}</div>}

        {last && (
          <div className="g-anim-in">
            <div className="g-label mb-1 text-emerald-300">✔ Criado!</div>
            <ItemRow item={last} right={
              <button className="g-btn g-green g-sm" disabled={!canUse(last, save.classId)} onClick={() => { dispatch((e) => e.equip(last.id)); set({ lastId: null }); }}>Equipar</button>
            } />
          </div>
        )}
      </div>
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
      <div className="g-inset p-2 text-[12px] text-[#d8c9e8]">Cada +1 dá <b className="text-amber-300">+10%</b> em todos os atributos do item (máx. +10). Custa Gold + material da mesma raridade.</div>
      <div className="grid grid-cols-2 gap-1.5">
        <button className={`g-btn g-sm ${onlyEquipped ? 'g-gold' : 'g-dark'}`} onClick={() => setOnlyEquipped(true)}>Equipados</button>
        <button className={`g-btn g-sm ${!onlyEquipped ? 'g-gold' : 'g-dark'}`} onClick={() => setOnlyEquipped(false)}>Todos (sua classe)</button>
      </div>
      {list.length === 0 && <div className="g-inset p-4 text-center text-[#b9a6cc]">Nenhum item.</div>}
      {list.map((it) => {
        const c = upgradeCost(it);
        const ok = !!c && save.gold >= c.gold && save.materials[it.rarity] >= c.mats;
        return (
          <ItemRow key={it.id} item={it}
            extra={equipped.includes(it) && <span className="text-[10px] font-bold px-1.5 rounded bg-cyan-500/20 text-cyan-300">EQUIPADO</span>}
            right={
              <button className="g-btn g-gold g-sm flex flex-col items-center leading-tight" disabled={!ok} onClick={() => dispatch((e) => e.upgrade(it.id))}>
                {c ? (<>
                  <span>⬆ +{it.upgrade + 1}</span>
                  <span className="text-[10px] flex items-center gap-1">🪙{c.gold} <Gem color={RARITY_INFO[it.rarity].color} size={9} />{c.mats}</span>
                </>) : 'MÁX'}
              </button>
            } />
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------
function SalvagePanel() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const [confirm, setConfirm] = useState<Rarity | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <div className="g-inset p-2 text-[12px] text-[#d8c9e8]">Quebrar um item dá <b className="text-amber-300">material da mesma raridade</b> (itens com upgrade rendem mais). Itens equipados nunca são quebrados.</div>
      <VipAutoSalvage />
      <SectionTitle>Quebrar por raridade</SectionTitle>
      {RARITIES.map((q) => {
        const items = save.inventory.filter((i) => i.rarity === q);
        const foreign = items.filter((i) => !canUse(i, save.classId)).length;
        const gain = items.reduce((s, i) => s + salvageYield(i), 0);
        const precious = q === 'rare' || q === 'epic' || q === 'legendary';
        return (
          <div key={q} className="g-inset p-2 flex items-center gap-2.5" style={{ borderLeft: `4px solid ${rarityColor(q)}` }}>
            <Gem color={RARITY_INFO[q].color} size={18} />
            <div className="flex-1 min-w-0">
              <div className="font-bold text-[15px]" style={{ color: RARITY_INFO[q].color }}>{RARITY_INFO[q].label}</div>
              <div className="text-[11px] text-[#b9a6cc]">{items.length} na mochila{foreign > 0 && ` · ${foreign} de outras classes`} · rende {gain}</div>
            </div>
            {confirm === q ? (
              <div className="flex gap-1">
                <button className="g-btn g-red g-sm" onClick={() => { const ids = items.map((i) => i.id); dispatch((e) => ids.forEach((id) => e.salvage(id))); setConfirm(null); }}>Sim</button>
                <button className="g-btn g-dark g-sm" onClick={() => setConfirm(null)}>Não</button>
              </div>
            ) : (
              <button className="g-btn g-dark g-sm" disabled={items.length === 0}
                onClick={() => (precious ? setConfirm(q) : dispatch((e) => items.forEach((i) => e.salvage(i.id))))}>
                ♻ Quebrar todos
              </button>
            )}
          </div>
        );
      })}
      <div className="g-label mt-1">Seus materiais</div>
      <div className="flex flex-wrap gap-2">
        {RARITIES.map((q) => (
          <span key={q} className="g-chip text-[13px] pl-2"><Gem color={RARITY_INFO[q].color} /> {save.materials[q]}</span>
        ))}
      </div>
    </div>
  );
}
