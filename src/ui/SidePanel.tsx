// Menus independentes de 1 clique, agrupados por domínio no trilho da direita:
//   Treino · Mochila · Forja · Perks · Pets · Classe · Arenas · Ranking · Guilda · Visual · Config
// Cada menu tem atalho próprio (sem repetição) e badge do que pede atenção.
// O painel fica acoplado: abre ao lado da arena e encolhe ela, nunca a cobre.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { CLASSES } from '../data/classes';
import { CRAFT_COST, inventoryCapacity, RARITY_INFO } from '../data/constants';
import { canSpendPerks, freeTalentPoints } from '../data/talents';
import { attrMaxAffordable, trackLevel } from '../data/attributes';
import { equippedPets, PET_SLOT_LEVELS } from '../data/pets';
import { canUse } from '../engine/items';
import { computeCombatPower } from '../engine/stats';
import { fmtPower } from './Hud';
import { Icon } from './icons';
import type { IconName } from './icons';
import { useGame } from '../state/gameStore';
import { ATTRIBUTES, RARITIES } from '../types';
import type { PlayerSaveState } from '../types';
import { ArenasTab, arenaBadges } from './ArenasTab';
import { AttributesTab } from './AttributesTab';
import { ClassTab } from './ClassTab';
import { Gem } from './common';
import { ForgeTab } from './ForgeTab';
import { InventoryTab, scoreDelta } from './InventoryTab';
import { PetsTab } from './PetsTab';
import { SettingsTab } from './SettingsTab';
import { GuildTab, RankingTab, socialBadges } from './SocialTab';
import { TalentsTab } from './TalentsTab';
import { hideTip } from './Tooltip';
import { VisualTab } from './VisualTab';

export type Tab = 'train' | 'perks' | 'class' | 'inv' | 'forge' | 'pets' | 'arenas' | 'ranking' | 'guild' | 'visual' | 'settings';
interface MenuDef { id: Tab; label: string; title: string; icon: IconName; key: string }

/** Grupos do trilho (separados por uma linha). */
const GROUPS: MenuDef[][] = [
  [
    { id: 'train', label: 'Treino', title: 'Treino', icon: 'sword', key: 'T' },
    { id: 'inv', label: 'Mochila', title: 'Mochila', icon: 'bag', key: 'I' },
    { id: 'forge', label: 'Forja', title: 'Forja', icon: 'anvil', key: 'F' },
    { id: 'perks', label: 'Perks', title: 'Perks', icon: 'star', key: 'P' },
    { id: 'pets', label: 'Pets', title: 'Pets', icon: 'paw', key: 'J' },
    { id: 'class', label: 'Classe', title: 'Classe', icon: 'shield', key: 'C' },
  ],
  [
    { id: 'arenas', label: 'Arenas', title: 'Arenas e Desafios', icon: 'swords', key: 'A' },
    { id: 'ranking', label: 'Ranking', title: 'Ranking', icon: 'trophy', key: 'R' },
    { id: 'guild', label: 'Guilda', title: 'Guilda', icon: 'castle', key: 'G' },
  ],
];
const SMALL: MenuDef[] = [
  { id: 'visual', label: 'Visual', title: 'Visual', icon: 'shirt', key: 'K' },
  { id: 'settings', label: 'Config', title: 'Configurações', icon: 'gear', key: 'O' },
];
const ALL = [...GROUPS.flat(), ...SMALL];
/** Atalhos extras (compatibilidade): E = equipamento → Mochila. */
const ALIAS: Record<string, string> = { E: 'I' };

// menu aberto fica lembrado (e pode ser aberto de outros lugares, ex.: HUD)
export const useMenu = create<{ tab: Tab | null; open: (t: Tab | null) => void }>()((set) => ({
  tab: null,
  open: (tab) => set({ tab }),
}));

/** Contadores para os badges discretos. */
function badgesFor(save: PlayerSaveState) {
  const cls = CLASSES[save.classId];
  const talents = canSpendPerks(save) ? freeTalentPoints(save) : 0;
  const ascend = !!cls.ascendLevel && !!cls.ascendsTo && save.level >= cls.ascendLevel;
  const better = save.inventory.filter((i) => canUse(i, save.classId) && scoreDelta(i, save) > 0).length;
  const forge = RARITIES.some((r) => save.materials[r] >= CRAFT_COST);
  // treino: só avisa quando alguma trilha alcança o próximo marco (×25) — ouro sempre sobra um pouco
  const train = ATTRIBUTES.some((a) => { const lv = trackLevel(save, a); const need = 25 - (lv % 25); return attrMaxAffordable(save, a).k >= need; });
  const petSlots = PET_SLOT_LEVELS.filter((l) => save.level >= l).length;
  const petFree = Object.keys(save.pets?.owned ?? {}).length > equippedPets(save).length && equippedPets(save).length < petSlots;
  return { talents, ascend, better, forge, train, petFree };
}

function Chip({ children, hot, title }: { children: ReactNode; hot?: boolean; title?: string }) {
  return (
    <span title={title} className={`ui-chip text-[11.5px] tabular-nums ${hot ? 'text-amber-200 !border-[rgba(242,195,91,.45)]' : 'text-[var(--ui-dim)]'}`}>
      {children}
    </span>
  );
}

/** Resumo do contexto no topo da gaveta (sem repetir ouro/materiais — já estão na barra superior). */
function ContextBar({ tab, save }: { tab: Tab; save: PlayerSaveState }) {
  const b = badgesFor(save);
  const cap = inventoryCapacity(save.settings.vip);
  const bag = <Chip hot={save.inventory.length >= cap} title="Espaço da mochila"><Icon name="bag" size={13} />{save.inventory.length}/{cap}</Chip>;
  if (tab === 'train' || tab === 'perks' || tab === 'class') return (
    <>
      <Chip title="Poder: dano por segundo × vida efetiva"><Icon name="bolt" size={13} />{fmtPower(computeCombatPower(save))}</Chip>
      {tab === 'perks' && <Chip hot={b.talents > 0} title="Núcleos de Perk livres">🔷 {freeTalentPoints(save)} núcleo{freeTalentPoints(save) === 1 ? '' : 's'}</Chip>}
    </>
  );
  if (tab === 'ranking') return <Chip title="Seu nickname"><Icon name="user" size={13} />{save.profile.nickname || 'sem nick'}</Chip>;
  if (tab === 'guild') return (
    <>
      <Chip title="Seu nickname"><Icon name="user" size={13} />{save.profile.nickname || 'sem nick'}</Chip>
      <Chip title="Sua guilda">{save.guild ? <><span style={{ color: save.guild.color }}>[{save.guild.tag}]</span>&nbsp;Nv {save.guild.level}</> : 'sem guilda'}</Chip>
    </>
  );
  if (tab === 'arenas') return <Chip title="Rank de promoção">🎖 Promoção {save.promotionRank ?? 0}/10</Chip>;
  if (tab === 'inv') return (<>{bag}<Chip hot={b.better > 0} title="Itens melhores que os equipados">▲ {b.better} melhoria{b.better === 1 ? '' : 's'}</Chip></>);
  if (tab === 'forge') return (
    <>
      {(() => { const ok = RARITIES.filter((r) => save.materials[r] >= CRAFT_COST); return ok.length > 0 && (
        <Chip hot title={`Dá para forjar: ${ok.map((r) => RARITY_INFO[r].label).join(', ')}`}><Gem color={RARITY_INFO[ok[ok.length - 1]].color} size={9} />forjável ×{ok.length}</Chip>
      ); })()}
      {bag}
    </>
  );
  return null;
}

export function SidePanel() {
  const { tab, open } = useMenu();
  const save = useGame((s) => s.snap!.save);

  // atalhos de teclado (um por menu, sem repetição; V = câmera e M = Viajar ficam com a arena)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement || ev.target instanceof HTMLTextAreaElement) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const cur = useMenu.getState().tab;
      if (ev.key === 'Escape') return open(null);
      const k = ev.key.toUpperCase();
      const t = ALL.find((x) => x.key === (ALIAS[k] ?? k));
      if (t) open(cur === t.id ? null : t.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  useEffect(() => { hideTip(); }, [tab]);

  const b = badgesFor(save);
  const ab = arenaBadges(save);
  const sb = socialBadges(save);
  const badge: Partial<Record<Tab, { text: string; hint: string }>> = {};
  if (b.train) badge.train = { text: '•', hint: 'dá para chegar a um marco de treino' };
  if (b.talents > 0) badge.perks = { text: `${b.talents}`, hint: 'núcleos livres' };
  if (b.ascend) badge.class = { text: '!', hint: 'ascensão pronta' };
  if (b.better) badge.inv = { text: `▲${b.better}`, hint: 'itens melhores' };
  if (b.forge) badge.forge = { text: '•', hint: 'dá para forjar' };
  if (b.petFree) badge.pets = { text: '•', hint: 'slot de pet livre' };
  if (ab.label) badge.arenas = { text: ab.label, hint: ab.promo ? 'promoção disponível' : ab.pending ? 'recompensa semanal' : 'tentativas de hoje' };
  if (sb.guild) badge.guild = { text: '•', hint: 'check-in da guilda' };

  const current = ALL.find((t) => t.id === tab);
  const toggle = (id: Tab) => open(tab === id ? null : id);
  // função comum (não componente): criar um componente aqui dentro remontaria os botões a cada quadro e engoliria cliques
  const railBtn = (t: MenuDef) => (
    <button key={t.id} className={`ui-rail-btn ${tab === t.id ? 'active' : ''}`} onClick={() => toggle(t.id)}
      title={`${t.title} (${t.key})${badge[t.id] ? ` · ${badge[t.id]!.hint}` : ''}`}>
      <Icon name={t.icon} />
      {t.label}
      {badge[t.id] && <span className="ui-badge !top-0.5 !right-0.5">{badge[t.id]!.text}</span>}
    </button>
  );

  return (
    <aside className="h-full min-h-0 flex">
      {current && (
        <section key={current.id} className="w-[420px] xl:w-[460px] mr-[84px] h-full min-h-0 flex flex-col bg-[rgba(17,13,25,.97)] border-l-[1.5px] border-[rgba(242,195,91,.6)] ui-anim-in">
          <div className="px-4 pt-3 pb-2.5 border-b border-[var(--ui-line)] flex items-center gap-2">
            <Icon name={current.icon} size={18} className="text-[var(--ui-gold)] shrink-0" />
            <h2 className="text-[17px] font-black flex-1 truncate">{current.title}</h2>
            <div className="flex flex-wrap gap-1 justify-end empty:hidden"><ContextBar tab={current.id} save={save} /></div>
            <button className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--ui-dim)] hover:text-white hover:bg-white/10" onClick={() => open(null)} title="Fechar (Esc)"><Icon name="close" size={16} /></button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto ui-scroll p-3">
            {tab === 'train' && <AttributesTab />}
            {tab === 'perks' && <TalentsTab />}
            {tab === 'class' && <ClassTab />}
            {tab === 'inv' && <InventoryTab />}
            {tab === 'forge' && <ForgeTab />}
            {tab === 'pets' && <PetsTab />}
            {tab === 'arenas' && <ArenasTab />}
            {tab === 'ranking' && <RankingTab />}
            {tab === 'guild' && <GuildTab />}
            {tab === 'visual' && <VisualTab />}
            {tab === 'settings' && <SettingsTab />}
          </div>
        </section>
      )}
      {/* trilho emoldurado na borda direita (objective.png), sempre visível */}
      <nav className="ui-rail-gold fixed right-2.5 top-[84px] max-h-[calc(100%-170px)] z-20 flex flex-col gap-0.5 overflow-y-auto ui-scroll">
        {[...GROUPS.flat(), ...SMALL].map(railBtn)}
      </nav>
    </aside>
  );
}
