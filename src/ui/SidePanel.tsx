import { useEffect, useState } from 'react';
import { CLASSES } from '../data/classes';
import { CRAFT_COST } from '../data/constants';
import { freeAttrPoints } from '../engine/GameEngine';
import { canUse } from '../engine/items';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import { AttributesTab } from './AttributesTab';
import { ClassTab } from './ClassTab';
import { ForgeTab } from './ForgeTab';
import { InventoryTab, scoreDelta } from './InventoryTab';
import { SettingsTab } from './SettingsTab';
import { VisualTab } from './VisualTab';

const TABS = [
  { id: 'attrs', label: 'Atributos', icon: '📊', key: 'P' },
  { id: 'inv', label: 'Mochila', icon: '🎒', key: 'I' }, // equipamento + mochila juntos (tecla E também abre)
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
      const key = ev.key.toUpperCase() === 'E' ? 'I' : ev.key.toUpperCase(); // E = equipamento → mesma tela
      const t = TABS.find((x) => x.key === key);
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
        <div key={current.id} className="absolute right-[98px] top-[118px] bottom-3 w-[450px] g-panel g-panel-gold flex flex-col g-anim-in z-10">
          <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b-2 border-[#0d0912]">
            <h2 className="g-title text-[22px] flex items-center gap-2"><span>{current.icon}</span>{current.label}</h2>
            <button className="g-btn g-red g-sm" onClick={() => setTab(null)} title="Fechar (Esc)">✕</button>
          </div>
          <div className="flex-1 overflow-y-auto g-scroll p-3">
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
