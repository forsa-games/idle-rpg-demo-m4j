// Menus: 3 principais (Personagem, Inventário, Forja) + 2 discretos (Visual, Config).
// Personagem tem sub-abas Atributos / Talentos / Classe.
// Cada gaveta tem um cabeçalho de contexto com o resumo do que importa ali.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { CLASSES } from '../data/classes';
import { CRAFT_COST, inventoryCapacity, RARITY_INFO } from '../data/constants';
import { freeTalentPoints, supremeAvailable } from '../data/talents';
import { canUse } from '../engine/items';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import type { PlayerSaveState } from '../types';
import { AttributesTab } from './AttributesTab';
import { ClassTab } from './ClassTab';
import { Gem } from './common';
import { ForgeTab } from './ForgeTab';
import { InventoryTab, scoreDelta } from './InventoryTab';
import { SettingsTab } from './SettingsTab';
import { TalentsTab } from './TalentsTab';
import { hideTip } from './Tooltip';
import { VisualTab } from './VisualTab';

type Tab = 'char' | 'inv' | 'forge' | 'visual' | 'settings';
type Sub = 'attrs' | 'talents' | 'class';

const MAIN: { id: Tab; label: string; icon: string; key: string }[] = [
  { id: 'char', label: 'Personagem', icon: '🧙', key: 'P' },
  { id: 'inv', label: 'Inventário', icon: '🎒', key: 'I' },
  { id: 'forge', label: 'Forja', icon: '🔨', key: 'F' },
];
const SMALL: { id: Tab; label: string; icon: string; key: string }[] = [
  { id: 'visual', label: 'Visual', icon: '✨', key: 'K' },
  { id: 'settings', label: 'Config', icon: '⚙️', key: 'O' },
];
const SUBS: { id: Sub; label: string; icon: string; key: string }[] = [
  { id: 'attrs', label: 'Atributos', icon: '📊', key: 'P' },
  { id: 'talents', label: 'Talentos', icon: '🌟', key: 'T' },
  { id: 'class', label: 'Classe', icon: '👑', key: 'C' },
];

// menu aberto fica lembrado (e pode ser aberto de outros lugares, ex.: HUD)
export const useMenu = create<{ tab: Tab | null; sub: Sub; open: (t: Tab | null, sub?: Sub) => void }>()((set) => ({
  tab: null, sub: 'attrs',
  open: (tab, sub) => set((s) => ({ tab, sub: sub ?? s.sub })),
}));

/** Contadores para os badges discretos. */
function badgesFor(save: PlayerSaveState) {
  const cls = CLASSES[save.classId];
  const talents = freeTalentPoints(save) + (supremeAvailable(save) ? 1 : 0);
  const ascend = !!cls.ascendLevel && !!cls.ascendsTo && save.level >= cls.ascendLevel;
  const better = save.inventory.filter((i) => canUse(i, save.classId) && scoreDelta(i, save) > 0).length;
  const forge = RARITIES.some((r) => save.materials[r] >= CRAFT_COST);
  return { talents, ascend, better, forge };
}

function Chip({ children, hot, title }: { children: ReactNode; hot?: boolean; title?: string }) {
  return (
    <span title={title} className={`g-chip text-[12px] font-bold pl-2 py-0.5 ${hot ? 'text-amber-200' : 'text-[#d8c9e8]'}`}
      style={hot ? { boxShadow: 'inset 0 0 0 1px #f5c451' } : undefined}>
      {children}
    </span>
  );
}

/** Resumo do contexto no topo da gaveta. */
function ContextBar({ tab, save }: { tab: Tab; save: PlayerSaveState }) {
  const b = badgesFor(save);
  const cap = inventoryCapacity(save.settings.vip);
  const bag = <Chip hot={save.inventory.length >= cap} title="Espaço da mochila">🎒 {save.inventory.length}/{cap}</Chip>;
  const gold = <Chip title="Ouro">🪙 {save.gold.toLocaleString('pt-BR')}</Chip>;
  if (tab === 'char') return (
    <>
      <Chip title="Nível">⭐ Nv {save.level}</Chip>
      <Chip title="Ouro (compra atributos)">🪙 {save.gold.toLocaleString('pt-BR')}</Chip>
      <Chip hot={b.talents > 0} title="Pontos de talento livres">🌟 {b.talents} talento{b.talents === 1 ? '' : 's'}</Chip>
    </>
  );
  if (tab === 'inv') return (<>{bag}<Chip hot={b.better > 0} title="Itens melhores que os equipados">▲ {b.better} melhoria{b.better === 1 ? '' : 's'}</Chip>{gold}</>);
  if (tab === 'forge') return (
    <>
      {gold}
      {RARITIES.map((r) => (
        <Chip key={r} hot={save.materials[r] >= CRAFT_COST} title={`Material ${RARITY_INFO[r].label}`}><Gem color={RARITY_INFO[r].color} size={11} />{save.materials[r]}</Chip>
      ))}
      {bag}
    </>
  );
  return null;
}

export function SidePanel() {
  const { tab, sub, open } = useMenu();
  const save = useGame((s) => s.snap!.save);

  // atalhos de teclado
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return;
      const { tab: cur, sub: curSub } = useMenu.getState();
      if (ev.key === 'Escape') return open(null);
      const k = ev.key.toUpperCase();
      const s = SUBS.find((x) => x.key === k);
      if (s) return open(cur === 'char' && curSub === s.id ? null : 'char', s.id); // P / T / C
      const key = k === 'E' ? 'I' : k; // E = equipamento → inventário
      const t = [...MAIN, ...SMALL].find((x) => x.key === key);
      if (t) open(cur === t.id ? null : t.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  useEffect(() => { hideTip(); }, [tab, sub]);

  const b = badgesFor(save);
  const badge: Partial<Record<Tab, string>> = {};
  const charPts = b.talents;
  if (charPts > 0) badge.char = `${charPts}`;
  else if (b.ascend) badge.char = '!';
  if (b.better) badge.inv = `▲${b.better}`;
  if (b.forge) badge.forge = '•';
  const subBadge: Partial<Record<Sub, string>> = {};
  if (b.talents) subBadge.talents = `${b.talents}`;
  if (b.ascend) subBadge.class = '!';

  const all = [...MAIN, ...SMALL];
  const current = all.find((t) => t.id === tab);
  const subCur = SUBS.find((s) => s.id === sub)!;
  const toggle = (id: Tab) => open(tab === id ? null : id);

  return (
    <>
      {/* dock de menus */}
      <div className="absolute right-3 top-[76px] flex flex-col gap-2 z-10">
        {MAIN.map((t) => (
          <button key={t.id} className={`g-dock-btn ${tab === t.id ? 'active' : ''}`} onClick={() => toggle(t.id)} title={`${t.label} (${t.key})`}>
            <span className="g-key">{t.key}</span>
            <span className="icon">{t.icon}</span>
            <span className="text-[11px]">{t.label}</span>
            {badge[t.id] && <span className="g-badge">{badge[t.id]}</span>}
          </button>
        ))}
        <div className="flex gap-1.5 mt-1">
          {SMALL.map((t) => (
            <button key={t.id} className={`g-dock-mini ${tab === t.id ? 'active' : ''}`} onClick={() => toggle(t.id)} title={`${t.label} (${t.key})`}>
              {t.icon}
            </button>
          ))}
        </div>
      </div>

      {/* gaveta */}
      {current && (
        <div key={current.id} className="absolute right-[98px] top-[76px] bottom-3 w-[450px] g-panel g-panel-gold flex flex-col g-anim-in z-10">
          <div className="px-4 pt-3 pb-2 border-b-2 border-[#0d0912] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="g-title text-[22px] flex items-center gap-2">
                <span>{tab === 'char' ? subCur.icon : current.icon}</span>{current.label}
                {tab === 'char' && <span className="text-[15px] text-[#b9a6cc]">· {subCur.label}</span>}
              </h2>
              <button className="g-btn g-red g-sm" onClick={() => open(null)} title="Fechar (Esc)">✕</button>
            </div>
            {tab === 'char' && (
              <div className="grid grid-cols-3 gap-1.5">
                {SUBS.map((s) => (
                  <button key={s.id} className={`g-btn g-sm relative ${sub === s.id ? 'g-gold' : 'g-dark'}`} onClick={() => open('char', s.id)} title={`${s.label} (${s.key})`}>
                    {s.icon} {s.label}
                    {subBadge[s.id] && <span className="g-badge">{subBadge[s.id]}</span>}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 empty:hidden"><ContextBar tab={current.id} save={save} /></div>
          </div>
          <div className="flex-1 overflow-y-auto g-scroll p-3">
            {tab === 'char' && sub === 'attrs' && <AttributesTab />}
            {tab === 'char' && sub === 'talents' && <TalentsTab />}
            {tab === 'char' && sub === 'class' && <ClassTab />}
            {tab === 'inv' && <InventoryTab />}
            {tab === 'forge' && <ForgeTab />}
            {tab === 'visual' && <VisualTab />}
            {tab === 'settings' && <SettingsTab />}
          </div>
        </div>
      )}
    </>
  );
}
