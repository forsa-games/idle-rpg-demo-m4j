import { useEffect, useState } from 'react';
import { CLASSES } from '../data/classes';
import { CRAFT_COST, STAT_LABEL } from '../data/constants';
import { SLOT_LABEL } from '../data/items';
import { DEFAULT_SKIN } from '../data/skins';
import { activeCosmetic, freeAttrPoints } from '../engine/GameEngine';
import { canUse } from '../engine/items';
import { STAT_KEYS } from '../engine/stats';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import type { EquipSlot } from '../types';
import { AttributesTab } from './AttributesTab';
import { ClassTab } from './ClassTab';
import { fmtStat, ItemIcon, ItemRow, SectionTitle, SLOT_ICON } from './common';
import { ForgeTab } from './ForgeTab';
import { InventoryTab, scoreDelta } from './InventoryTab';
import { SettingsTab } from './SettingsTab';
import { VisualTab } from './VisualTab';

const TABS = [
  { id: 'equip', label: 'Equipar', icon: '⚔️', key: 'E' },
  { id: 'attrs', label: 'Atributos', icon: '📊', key: 'P' },
  { id: 'inv', label: 'Mochila', icon: '🎒', key: 'I' },
  { id: 'forge', label: 'Forja', icon: '🔨', key: 'F' },
  { id: 'class', label: 'Classe', icon: '👑', key: 'C' },
  { id: 'visual', label: 'Visual', icon: '✨', key: 'K' },
  { id: 'settings', label: 'Config', icon: '⚙️', key: 'O' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export function SidePanel() {
  const [tab, setTab] = useState<Tab | null>(null);
  const save = useGame((s) => s.snap!.save);

  // atalhos de teclado
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return;
      if (ev.key === 'Escape') return setTab(null);
      const t = TABS.find((x) => x.key === ev.key.toUpperCase());
      if (t) setTab((cur) => (cur === t.id ? null : t.id));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const cls = CLASSES[save.classId];
  const badges: Partial<Record<Tab, string | number>> = {};
  const better = save.inventory.filter((i) => canUse(i, save.classId) && scoreDelta(i, save) > 0).length;
  if (better) badges.inv = `▲${better}`;
  const pts = freeAttrPoints(save);
  if (pts > 0) badges.attrs = `+${pts}`;
  if (cls.ascendLevel && save.level >= cls.ascendLevel) badges.class = '!';
  if (RARITIES.some((r) => save.materials[r] >= CRAFT_COST)) badges.forge = '!';

  const current = TABS.find((t) => t.id === tab);
  return (
    <>
      {/* dock de menus */}
      <div className="absolute right-3 top-[76px] flex flex-col gap-2 z-10">
        {TABS.map((t) => (
          <button key={t.id} className={`g-dock-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(tab === t.id ? null : t.id)} title={`${t.label} (${t.key})`}>
            <span className="g-key">{t.key}</span>
            <span className="icon">{t.icon}</span>
            {t.label}
            {badges[t.id] !== undefined && <span className="g-badge">{badges[t.id]}</span>}
          </button>
        ))}
      </div>

      {/* gaveta */}
      {current && (
        <div key={current.id} className="absolute right-[98px] top-[118px] bottom-3 w-[430px] g-panel g-panel-gold flex flex-col g-anim-in z-10">
          <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b-2 border-[#0d0912]">
            <h2 className="g-title text-[22px] flex items-center gap-2"><span>{current.icon}</span>{current.label}</h2>
            <button className="g-btn g-red g-sm" onClick={() => setTab(null)} title="Fechar (Esc)">✕</button>
          </div>
          <div className="flex-1 overflow-y-auto g-scroll p-3">
            {tab === 'equip' && <EquipmentTab />}
            {tab === 'attrs' && <AttributesTab />}
            {tab === 'inv' && <InventoryTab />}
            {tab === 'forge' && <ForgeTab />}
            {tab === 'class' && <ClassTab />}
            {tab === 'visual' && <VisualTab />}
            {tab === 'settings' && <SettingsTab />}
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------
const LEFT: EquipSlot[] = ['helmet', 'shoulders', 'armor', 'gloves', 'pants'];
const RIGHT: EquipSlot[] = ['amulet', 'ring1', 'ring2', 'boots', 'offHand'];

function EquipmentTab() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const [sel, setSel] = useState<EquipSlot | null>(null);
  const { save, stats } = snap;
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const portrait = characterPreviewURL(save.classId, skin, activeCosmetic(save.wings, save)?.id ?? null, activeCosmetic(save.aura, save)?.id ?? null);
  const selItem = sel ? save.equipment[sel] : null;

  const slot = (s: EquipSlot) => (
    <button key={s} onClick={() => setSel(sel === s ? null : s)} title={SLOT_LABEL[s]}
      className={`rounded-xl transition-transform hover:-translate-y-0.5 ${sel === s ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1d1428]' : ''}`}>
      <ItemIcon item={save.equipment[s]} size={56} empty={SLOT_ICON[s]} />
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-between items-start gap-2">
        <div className="flex flex-col gap-2.5">{LEFT.map(slot)}</div>
        <div className="flex-1 flex flex-col items-center gap-2">
          <div className="g-inset w-full flex-1 flex items-end justify-center overflow-hidden" style={{ minHeight: 210, background: `radial-gradient(circle at 50% 55%, ${cls.color}44, #0d0912 70%)` }}>
            <img src={portrait} alt="" className="pixelated g-float" style={{ width: 200 }} />
          </div>
          <div className="flex gap-2.5">{slot('mainHand')}</div>
        </div>
        <div className="flex flex-col gap-2.5">{RIGHT.map(slot)}</div>
      </div>

      {sel && (
        <div className="g-anim-in">
          {selItem ? (
            <ItemRow item={selItem} right={<button className="g-btn g-red g-sm" onClick={() => { dispatch((e) => e.unequip(sel)); setSel(null); }}>Remover</button>} />
          ) : <div className="g-inset p-3 text-center text-[13px] text-[#b9a6cc]">{SLOT_LABEL[sel]} vazio — equipe algo pela Mochila.</div>}
        </div>
      )}

      <button className="g-btn g-gold g-lg" onClick={() => dispatch((e) => e.autoEquip())}>✨ Auto-equipar melhores</button>

      <SectionTitle>Status</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {STAT_KEYS.map((k) => (
          <div key={k} className="g-inset flex justify-between px-2.5 py-1 text-[13px]">
            <span className="text-[#b9a6cc]">{STAT_LABEL[k]}</span><span className="font-bold">{fmtStat(k, stats[k])}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
