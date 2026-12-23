// Menus de 1 clique no trilho da direita (ícones pintados):
//   Treino · Mochila · Forja · Perks · Pets · Classe · Arenas · Ranking · Guilda · Visual · Config
// Cada menu abre numa JANELA CENTRAL grande (moldura dourada, abas com todos os menus no topo,
// jogo escurecido atrás). Cada menu tem atalho próprio e badge do que pede atenção.
import { ShopTab } from './ShopTab';
import { useShop } from '../state/shopStore';
import { MarketTab } from './MarketTab';
import { useMarket } from '../state/marketStore';
import { FriendsTab, useFriendBadge } from './FriendsTab';
import { useFriends } from '../state/friendsStore';
import { MAX_PROMOTION } from '../data/promotions';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { CLASSES } from '../data/classes';
import { craftsByMats, inventoryCapacity, RARITY_INFO } from '../data/constants';
import { canSpendPerks, freeTalentPoints } from '../data/talents';
import { attrMaxAffordable, trackLevel, TRACKS } from '../data/attributes';
import { equippedPets, PET_SLOT_LEVELS } from '../data/pets';
import { canWear } from '../engine/items';
import { computeCombatPower } from '../engine/stats';
import { fmtPower } from './Hud';
import { Icon } from './icons';
import { ArtIcon } from './artIcons';
import { infoTip, tipIf } from './Tooltip';
import type { IconName } from './icons';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import { RARITY_FROM } from '../data/acts';
import { maxStage } from '../data/stages';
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

export type Tab = 'train' | 'perks' | 'class' | 'inv' | 'forge' | 'pets' | 'arenas' | 'ranking' | 'guild' | 'friends' | 'market' | 'shop' | 'visual' | 'settings';
interface MenuDef { id: Tab; label: string; title: string; icon: IconName; art: string; key: string }

/** Grupos do trilho (separados por uma linha). */
const GROUPS: MenuDef[][] = [
  [
    { id: 'train', label: 'Treino', title: 'Treino', icon: 'sword', art: 'train', key: 'T' },
    { id: 'inv', label: 'Mochila', title: 'Mochila', icon: 'bag', art: 'bag', key: 'I' },
    { id: 'forge', label: 'Forja', title: 'Forja', icon: 'anvil', art: 'forge', key: 'F' },
    { id: 'perks', label: 'Perks', title: 'Perks', icon: 'star', art: 'perks', key: 'P' },
    { id: 'pets', label: 'Pets', title: 'Pets', icon: 'paw', art: 'pets', key: 'J' },
    { id: 'class', label: 'Classe', title: 'Classe', icon: 'shield', art: 'class', key: 'C' },
  ],
  [
    { id: 'market', label: 'Mercado', title: 'Mercado', icon: 'bag', art: 'market', key: 'B' },
    { id: 'arenas', label: 'Arenas', title: 'Arenas e Desafios', icon: 'swords', art: 'arenas', key: 'A' },
    { id: 'ranking', label: 'Ranking', title: 'Ranking', icon: 'trophy', art: 'ranking', key: 'R' },
    { id: 'guild', label: 'Guilda', title: 'Guilda', icon: 'castle', art: 'guild', key: 'G' },
    { id: 'friends', label: 'Amigos', title: 'Amigos', icon: 'user', art: 'friends', key: 'L' },
  ],
];
const SMALL: MenuDef[] = [
  { id: 'shop', label: 'Loja', title: 'Loja', icon: 'bag', art: 'shop', key: 'S' },
  { id: 'visual', label: 'Visual', title: 'Visual', icon: 'shirt', art: 'visual', key: 'K' },
  { id: 'settings', label: 'Config', title: 'Configurações', icon: 'gear', art: 'settings', key: 'O' },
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
  const better = save.inventory.filter((i) => canWear(i, save) && scoreDelta(i, save) > 0).length;
  const forge = RARITIES.some((r) => maxStage(save) >= RARITY_FROM[r] && craftsByMats(save.materials, r) >= 1);
  // treino: só avisa quando alguma trilha alcança o próximo marco (×25) — ouro sempre sobra um pouco
  const train = TRACKS.map((t) => t.key).some((a) => { const lv = trackLevel(save, a); const need = 25 - (lv % 25); return attrMaxAffordable(save, a).k >= need; });
  const petSlots = PET_SLOT_LEVELS.filter((l) => save.level >= l).length;
  const petFree = Object.keys(save.pets?.owned ?? {}).length > equippedPets(save).length && equippedPets(save).length < petSlots;
  return { talents, ascend, better, forge, train, petFree };
}

function Chip({ children, hot, title }: { children: ReactNode; hot?: boolean; title?: string }) {
  return (
    <span {...tipIf(title)} className={`ui-chip text-[11.5px] tabular-nums ${hot ? 'text-amber-200 !border-[rgba(242,195,91,.45)]' : 'text-[var(--ui-dim)]'}`}>
      {children}
    </span>
  );
}

/** Topo do menu Amigos: quantos e quantos online. */
function FriendsChips() {
  const d = useFriends((s) => s.data);
  const on = d.friends.filter((f) => f.online).length;
  return (
    <>
      <Chip title="Amigos (máximo 50)"><Icon name="user" size={13} />{d.friends.length}/50</Chip>
      <Chip hot={on > 0} title="Amigos com o jogo aberto agora"><span className={`w-2 h-2 rounded-full ${on ? 'bg-emerald-400' : 'bg-white/25'}`} />{on} online</Chip>
    </>
  );
}

function RubyChip() {
  const n = useShop((s) => s.data?.balance);
  return <Chip hot title="Seus rubis (guardados na conta)"><ArtIcon name="ruby" size={15} />{n === undefined ? '—' : n.toLocaleString('pt-BR')}</Chip>;
}

/** Resumo do contexto no topo da gaveta (sem repetir ouro/materiais — já estão na barra superior). */
function ContextBar({ tab, save }: { tab: Tab; save: PlayerSaveState }) {
  const b = badgesFor(save);
  const cap = inventoryCapacity(save);
  const bag = <Chip hot={save.inventory.length >= cap} title="Espaço da mochila"><ArtIcon name="bag" size={15} />{save.inventory.length}/{cap}</Chip>;
  if (tab === 'train' || tab === 'perks' || tab === 'class') return (
    <>
      <Chip title="Poder: dano por segundo × vida efetiva"><ArtIcon name="power" size={15} />{fmtPower(computeCombatPower(save))}</Chip>
      {tab === 'perks' && <Chip hot={b.talents > 0} title="Núcleos de Perk livres"><ArtIcon name="core" size={15} />{freeTalentPoints(save)} núcleo{freeTalentPoints(save) === 1 ? '' : 's'}</Chip>}
    </>
  );
  if (tab === 'ranking') return <Chip title="Seu nickname"><Icon name="user" size={13} />{save.profile.nickname || 'sem nick'}</Chip>;
  if (tab === 'guild') return (
    <>
      <Chip title="Seu nickname"><Icon name="user" size={13} />{save.profile.nickname || 'sem nick'}</Chip>
      <Chip title="Sua guilda">{save.guild ? <><span style={{ color: save.guild.color }}>[{save.guild.tag}]</span>&nbsp;Nv {save.guild.level}</> : 'sem guilda'}</Chip>
    </>
  );
  if (tab === 'friends') return <FriendsChips />;
  if (tab === 'market') return (<><Chip title="Seu ouro"><ArtIcon name="coin" size={15} />{fmtPower(save.gold)}</Chip>{bag}</>);
  if (tab === 'shop') return <RubyChip />;
  if (tab === 'arenas') return (
    <>
      <Chip title="Rank de promoção"><ArtIcon name="crown" size={15} />Promoção {save.promotionRank ?? 0}/{MAX_PROMOTION}</Chip>
      <Chip title="Maior andar vencido na Torre"><ArtIcon name="tower" size={15} />Andar {save.tower.best}</Chip>
    </>
  );
  if (tab === 'inv') return (<>{bag}<Chip hot={b.better > 0} title="Itens melhores que os equipados">▲ {b.better} melhoria{b.better === 1 ? '' : 's'}</Chip></>);
  if (tab === 'forge') return (
    <>
      {(() => { const ok = RARITIES.filter((r) => maxStage(save) >= RARITY_FROM[r] && craftsByMats(save.materials, r) >= 1); return ok.length > 0 && (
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
  const friendReqs = useFriendBadge();
  const deliveries = useMarket((s) => s.mine.inbox.length);
  const badge: Partial<Record<Tab, { text: string; hint: string }>> = {};
  if (b.train) badge.train = { text: '•', hint: 'dá para chegar a um marco de treino' };
  if (b.talents > 0) badge.perks = { text: `${b.talents}`, hint: 'núcleos livres' };
  if (b.ascend) badge.class = { text: '!', hint: 'ascensão pronta' };
  if (b.better) badge.inv = { text: `▲${b.better}`, hint: 'itens melhores' };
  if (b.forge) badge.forge = { text: '•', hint: 'dá para forjar' };
  if (b.petFree) badge.pets = { text: '•', hint: 'slot de pet livre' };
  if (ab.label) badge.arenas = { text: ab.label, hint: ab.promo ? 'promoção disponível' : ab.pending ? 'recompensa semanal' : 'tentativas de hoje' };
  if (sb.guild) badge.guild = { text: '•', hint: 'check-in da guilda' };
  if (friendReqs) badge.friends = { text: String(friendReqs), hint: `pedido${friendReqs === 1 ? '' : 's'} de amizade` };

  if (deliveries) badge.market = { text: String(deliveries), hint: 'entregas para coletar' };

  const current = ALL.find((t) => t.id === tab);
  // setas de rolagem das abas só quando elas não cabem na largura da janela
  const tabsRef = useRef<HTMLElement>(null);
  const [tabsOverflow, setTabsOverflow] = useState({ left: false, right: false });
  const measureTabs = () => {
    const el = tabsRef.current;
    if (!el) return;
    const next = { left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 };
    setTabsOverflow((o) => (o.left === next.left && o.right === next.right ? o : next));
  };
  useEffect(() => {
    measureTabs();
    window.addEventListener('resize', measureTabs);
    return () => window.removeEventListener('resize', measureTabs);
  }, [tab]);
  // a aba ativa sempre visível
  useEffect(() => { tabsRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [tab]);
  const toggle = (id: Tab) => open(tab === id ? null : id);
  // funções comuns (não componentes): criar um componente aqui dentro remontaria os botões a cada quadro e engoliria cliques
  const railBtn = (t: MenuDef) => (
    <button key={t.id} className={`ui-rail-btn ${tab === t.id ? 'active' : ''}`} onClick={() => toggle(t.id)} aria-pressed={tab === t.id}
      {...infoTip(t.title, [`Atalho: ${t.key}`, badge[t.id] ? `• ${badge[t.id]!.hint}` : null], '#f2c35b', `${t.title} (${t.key})`)}>
      <ArtIcon name={t.art} size={26} />
      {t.label}
      {badge[t.id] && <span className="ui-badge !top-0.5 !right-0.5">{badge[t.id]!.text}</span>}
    </button>
  );
  const tabBtn = (t: MenuDef) => (
    <button key={t.id} role="tab" aria-selected={tab === t.id} className={`ui-win-tab ${tab === t.id ? 'active' : ''}`} onClick={() => open(t.id)}
      {...infoTip(t.title, [`Atalho: ${t.key}`, badge[t.id] ? `• ${badge[t.id]!.hint}` : null], '#f2c35b', `${t.title} (${t.key})`)}>
      <ArtIcon name={t.art} size={22} />
      <span>{t.label}</span>
      {badge[t.id] && <span className="ui-badge !-top-1 !-right-1">{badge[t.id]!.text}</span>}
    </button>
  );

  return (
    <>
      {current && (
        <div className="ui-window-back fixed inset-0 z-30 flex items-center justify-center pl-4 pr-[92px] py-4" onMouseDown={(e) => { if (e.target === e.currentTarget) open(null); }}
          style={{ background: 'radial-gradient(ellipse at center, rgba(10,6,16,.55), rgba(10,6,16,.82))', backdropFilter: 'blur(2px)' }}>
          <section key="win" role="dialog" aria-modal="true" aria-label={current.title} className="ui-frame ui-window w-full max-w-[1120px] h-full max-h-[740px] min-h-0 flex flex-col ui-anim-in">
            {/* abas: todos os menus, agrupados (progresso · desafios e social · sistema); setas quando não cabem */}
            <div className="relative shrink-0 border-b border-[rgba(242,195,91,.35)]">
              {tabsOverflow.left && <button className="ui-tabs-arrow left-0" aria-label="Rolar abas para a esquerda" onClick={() => tabsRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}>‹</button>}
              <nav ref={tabsRef} onScroll={measureTabs} role="tablist" aria-label="Menus" className="ui-win-tabs flex items-end gap-1 px-3 pt-2.5 overflow-x-auto">
                {GROUPS[0].map(tabBtn)}
                <span className="ui-tab-sep" aria-hidden />
                {GROUPS[1].map(tabBtn)}
                <span className="ui-tab-sep" aria-hidden />
                {SMALL.map(tabBtn)}
              </nav>
              {tabsOverflow.right && <button className="ui-tabs-arrow right-0" aria-label="Rolar abas para a direita" onClick={() => tabsRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}>›</button>}
            </div>
            {/* título + contexto */}
            <div className="px-5 pt-3 pb-2.5 flex items-center gap-3 shrink-0">
              <ArtIcon name={current.art} size={38} />
              <h2 className="text-[22px] font-black flex-1 truncate ui-shadow-text">{current.title}</h2>
              <div className="flex flex-wrap gap-1.5 justify-end empty:hidden"><ContextBar tab={current.id} save={save} /></div>
              <button className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--ui-dim)] hover:text-white hover:bg-white/10 border border-[var(--ui-line)]" onClick={() => open(null)} aria-label="Fechar menu (Esc)" {...infoTip('Fechar', ['Atalho: Esc ou clique fora da janela'])}><Icon name="close" size={18} /></button>
            </div>
            <div key={current.id} className={`menu-body ${LAYOUT[current.id]} flex-1 min-h-0 overflow-y-auto ui-scroll px-5 pb-5`}>
              {tab === 'train' && <AttributesTab />}
              {tab === 'perks' && <TalentsTab />}
              {tab === 'class' && <ClassTab />}
              {tab === 'inv' && <InventoryTab />}
              {tab === 'forge' && <ForgeTab />}
              {tab === 'pets' && <PetsTab />}
              {tab === 'market' && <MarketTab />}
              {tab === 'shop' && <ShopTab />}
              {tab === 'arenas' && <ArenasTab />}
              {tab === 'ranking' && <RankingTab />}
              {tab === 'guild' && <GuildTab />}
              {tab === 'friends' && <FriendsTab />}
              {tab === 'visual' && <VisualTab />}
              {tab === 'settings' && <SettingsTab />}
            </div>
          </section>
        </div>
      )}
      {/* trilho emoldurado na borda direita (objective.png), sempre visível */}
      <nav aria-label="Menus do jogo" className="ui-rail-gold ui-rail-main fixed right-2.5 top-[76px] max-h-[calc(100%-88px)] z-40 flex flex-col gap-0.5 overflow-y-auto ui-scroll">
        {GROUPS[0].map(railBtn)}
        <span className="ui-rail-sep" aria-hidden />
        {GROUPS[1].map(railBtn)}
        <span className="ui-rail-sep" aria-hidden />
        {SMALL.map(railBtn)}
      </nav>
    </>
  );
}

/**
 * Como cada menu ocupa a janela larga: 'cols' = cartões em 2 colunas (fluxo de cima para baixo),
 * 'split' = layout próprio do menu em colunas, 'center' = uma coluna centralizada.
 */
const LAYOUT: Record<Tab, string> = {
  train: 'menu-full', perks: 'menu-full', class: 'menu-full', inv: 'menu-full', forge: 'menu-full',
  pets: 'menu-full', arenas: 'menu-full', ranking: 'menu-full', guild: 'menu-full', friends: 'menu-full', market: 'menu-full', shop: 'menu-full', visual: 'menu-full', settings: 'menu-full',
};
