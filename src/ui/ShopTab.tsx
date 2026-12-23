// Menu Loja: VIP, visuais, pets e extras pagos com Rubis (moeda da conta, separada do ouro).
// O servidor cobra e guarda tudo (supabase/migrations/20261219000300_shop.sql); ações em state/shopStore.ts.
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { CLASSES } from '../data/classes';
import { INVENTORY_TAB_SIZE, INVENTORY_TABS_VIP_EXTRA, OFFLINE_RATE_VIP, VIP_BONUS } from '../data/constants';
import { CODEX, codexNeed } from '../data/codex';
import { bonusText } from './CodexPanel';
import { COSMETICS } from '../data/cosmetics';
import { PETS, petStar } from '../data/pets';
import { PET_STYLES, RUBY_PACKS, VIP_FREE, VIP_PLANS } from '../data/shop';
import { DEFAULT_SKIN, SKINS } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL, petPreviewURL } from '../renderer/sprites';
import { useAuth } from '../state/authStore';
import { useCloud } from '../state/cloudSync';
import { useGame } from '../state/gameStore';
import { shopBlock, useShop } from '../state/shopStore';
import type { BaseClassId, PlayerSaveState } from '../types';
import { ArtIcon } from './artIcons';
import { Empty, KV, Panel, SubTabs } from './menuKit';
import { useMenu } from './SidePanel';

type View = 'vip' | 'looks' | 'pets' | 'extras' | 'rubies';
/** Aba e item abertos (outras telas podem abrir a Loja já no lugar certo). */
export const useShopView = create<{ view: View; sel: string | null; set: (view: View, sel?: string | null) => void }>()((set) => ({
  view: 'vip', sel: null, set: (view, sel = null) => set({ view, sel }),
}));

/** Nos testes liga o VIP de graça; depois do lançamento leva para a Loja. */
export function VipButton() {
  const dispatch = useGame((s) => s.dispatch);
  return VIP_FREE
    ? <button className="ui-btn ui-btn-gold ui-btn-sm" onClick={() => dispatch((e) => e.setSettings({ vip: true }))}>Ativar VIP</button>
    : <button className="ui-btn ui-btn-gold ui-btn-sm" onClick={() => { useShopView.getState().set('vip'); useMenu.getState().open('shop'); }}>Ver VIP na Loja</button>;
}

const n = (v: number) => v.toLocaleString('pt-BR');
const pct = (v: number) => `${Math.round(v * 100)}%`;
function Ruby({ v, size = 16, short }: { v: number; size?: number; short?: boolean }) {
  return <span className={`inline-flex items-center gap-1 font-black tabular-nums ${short ? 'text-red-300' : ''}`}><ArtIcon name="ruby" size={size} />{n(v)}</span>;
}

interface Entry {
  id: string; name: string; sub: string; img?: string; art?: string; lines: string[];
  kind: 'vip' | 'skin' | 'wings' | 'aura' | 'pet' | 'rename' | 'bag'; base?: BaseClassId; fx?: string;
}

/** De qual conjunto do Códex a peça faz parte. */
const codexLine = (id: string) => { const set = CODEX.find((x) => x.pieces.some((p) => p.includes(id))); return set ? `Peça do conjunto ${set.name} no Códex (${bonusText(set)} com as ${codexNeed(set)})` : 'Só visual, sem bônus'; };

/** Vitrine de cada aba (o que o servidor não vende não aparece). */
function entries(view: View, save: PlayerSaveState): Entry[] {
  const base = CLASSES[save.classId].base;
  const skin = save.skins[base] ?? DEFAULT_SKIN[base];
  if (view === 'vip') return VIP_PLANS.map((p) => ({
    ...p, kind: 'vip', art: 'crown', sub: 'soma ao tempo restante',
    lines: [`+${pct(VIP_BONUS)} de ouro e de XP`, `+${INVENTORY_TABS_VIP_EXTRA} abas de mochila (${INVENTORY_TABS_VIP_EXTRA * INVENTORY_TAB_SIZE} espaços)`, 'Auto-quebrar itens ao cair', `Offline rende ${pct(OFFLINE_RATE_VIP)} do seu ritmo`, 'Asas Ósseas e Aura Infernal'],
  }));
  if (view === 'looks') return [
    ...SKINS.filter((s) => s.unlock === 'shop').sort((a, b) => Number(b.base === base) - Number(a.base === base)).map((s): Entry => ({
      id: s.id, name: s.name, kind: 'skin', base: s.base, sub: `Roupa · ${CLASSES[s.base].name}`,
      img: characterPreviewURL(s.base === base ? save.classId : s.base, s.id), lines: [`Vale para ${CLASSES[s.base].name} e suas ascensões`, codexLine(s.id)],
    })),
    ...COSMETICS.filter((c) => c.unlock === 'shop').map((c): Entry => ({
      id: c.id, name: c.name, kind: c.kind, sub: c.kind === 'wings' ? 'Asas · todas as classes' : 'Aura · todas as classes',
      img: c.kind === 'wings' ? characterPreviewURL(save.classId, skin, c.id) : characterPreviewURL(save.classId, skin, null, c.id), lines: ['Vale para todas as classes', codexLine(c.id)],
    })),
  ];
  if (view === 'pets') {
    const pet = PETS.find((p) => p.id === save.pets?.slots.find(Boolean)) ?? PETS.find((p) => petStar(save, p.id) > 0) ?? PETS[0];
    return PET_STYLES.map((s) => ({
      id: s.id, name: s.name, kind: 'pet', sub: 'serve em todos os pets', img: petPreviewURL(pet, s.id), fx: s.effect ? `pet-${s.effect}` : '',
      lines: [s.desc, 'Use em quantos pets quiser, na tela Pets', 'Só visual, sem bônus'],
    }));
  }
  if (view === 'extras') return [
    { id: 'rename', name: 'Troca de nome', kind: 'rename', art: 'friends', sub: '1 troca', lines: ['Muda seu nome nos rankings, na guilda e nos amigos', 'Cada compra vale por uma troca'] },
    { id: 'bag_tab', name: 'Aba de mochila', kind: 'bag', art: 'bag', sub: `+${INVENTORY_TAB_SIZE} espaços para sempre`, lines: [`+${INVENTORY_TAB_SIZE} espaços, mesmo sem VIP`, 'Vale para sempre na sua conta'] },
  ];
  return [];
}

/** Em uso agora? Ação para usar o que já foi comprado. */
function usageOf(e: Entry, save: PlayerSaveState): { on: boolean; can: boolean } {
  const base = CLASSES[save.classId].base;
  if (e.kind === 'skin') return { on: save.skins[e.base!] === e.id, can: e.base === base };
  if (e.kind === 'wings' || e.kind === 'aura') return { on: activeCosmetic(save[e.kind], save)?.id === e.id, can: true };
  return { on: false, can: false };
}

function Buy({ e, save }: { e: Entry; save: PlayerSaveState }) {
  const { data, busy, buy } = useShop();
  const dispatch = useGame((s) => s.dispatch);
  const open = useMenu((s) => s.open);
  const [name, setName] = useState('');
  const [sure, setSure] = useState(false);
  const it = data!.items[e.id];
  const have = data!.owned[e.id] ?? 0;
  const full = it.max > 0 && have >= it.max;
  const left = data!.balance - it.price;
  const nick = name.trim().replace(/\s+/g, ' ');
  const nameOk = e.kind !== 'rename' || (nick.length >= 3 && nick !== save.profile.nickname);
  const st = usageOf(e, save);
  const confirm = async () => {
    const ok = await buy(e.id, it.price, e.kind === 'rename' ? `Pronto! Agora você é ${nick}.` : `${e.name}: compra concluída!`, e.kind === 'rename' ? nick : undefined);
    setSure(false);
    if (ok) setName('');
  };
  return (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-xl flex items-end justify-center overflow-hidden border border-white/10" style={{ height: e.img ? 200 : 104, background: 'radial-gradient(circle at 50% 62%, #7c3aed55, #0d0912 72%)' }}>
        {e.img ? <img src={e.img} alt="" className={e.fx} style={{ width: e.kind === 'pet' ? 130 : 200, imageRendering: 'pixelated', marginBottom: e.kind === 'pet' ? 24 : 0 }} /> : <span className="self-center"><ArtIcon name={e.art!} size={76} /></span>}
      </div>
      <div><div className="text-[17px] font-black leading-tight">{e.name}</div><div className="text-[12px] text-[var(--ui-dim)]">{e.sub}</div></div>
      <ul className="text-[12.5px] flex flex-col gap-1">{e.lines.map((l) => <li key={l} className="flex gap-1.5"><span className="text-emerald-300">✓</span>{l}</li>)}</ul>
      {e.kind === 'vip' && VIP_FREE && <p className="text-[11.5px] text-amber-200">Nesta fase de testes o VIP também pode ser ligado de graça na Mochila.</p>}
      {full ? (
        <>
          <div className="ui-card px-3 py-2 text-center text-[13px] font-bold text-emerald-300">✔ {it.max > 1 ? `Você já tem as ${it.max}` : 'Já é seu'}</div>
          {(e.kind === 'skin' || e.kind === 'wings' || e.kind === 'aura') && (
            <button className={`ui-btn ${st.on || !st.can ? 'ui-btn-ghost' : 'ui-btn-gold'}`} disabled={st.on || !st.can}
              onClick={() => dispatch((x) => (e.kind === 'skin' ? x.setSkin(e.id) : x.setCosmetic(e.kind as 'wings' | 'aura', e.id)))}>
              {st.on ? 'Em uso' : st.can ? 'Usar agora' : `Só para ${CLASSES[e.base!].name}`}</button>
          )}
          {e.kind === 'pet' && <button className="ui-btn ui-btn-gold" onClick={() => open('pets')}>Escolher o pet</button>}
        </>
      ) : (
        <>
          {e.kind === 'rename' && (
            <input aria-label="Novo nome" className="ui-chip px-3 py-2 text-[15px] bg-[var(--ui-raise)] rounded-md" placeholder="Novo nome (3–16)" maxLength={16} value={name}
              onChange={(ev) => { setName(ev.target.value.replace(/[^\p{L}\p{N}_ .-]/gu, '')); setSure(false); }} />
          )}
          <div>
            {it.max > 1 && <KV k="Você tem" v={`${have}/${it.max}`} />}
            <KV k="Preço" v={<Ruby v={it.price} />} />
            <KV k="Seu saldo" v={<Ruby v={data!.balance} />} />
            {left >= 0 && <KV k="Depois da compra" v={<Ruby v={left} />} />}
          </div>
          {left < 0 ? <button className="ui-btn ui-btn-ghost" onClick={() => useShopView.getState().set('rubies')}>Faltam {n(-left)} rubis</button>
            : sure ? (
              <div className="flex gap-2">
                <button className="ui-btn ui-btn-gold flex-1" disabled={busy || !nameOk} onClick={() => void confirm()}>{busy ? 'Comprando…' : 'Confirmar'}</button>
                <button className="ui-btn ui-btn-ghost flex-1" disabled={busy} onClick={() => setSure(false)}>Cancelar</button>
              </div>
            ) : <button className="ui-btn ui-btn-gold" disabled={!nameOk} onClick={() => setSure(true)}>Comprar</button>}
        </>
      )}
    </div>
  );
}

function Rubies() {
  const { data, busy, testCredit } = useShop();
  return (
    <Panel title="Comprar rubis" icon="ruby" scroll className="flex-1">
      <p className="text-[13px] text-[var(--ui-dim)] mb-3">Os rubis ficam na sua conta: valem em qualquer aparelho e não somem se você apagar ou restaurar o progresso.</p>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {RUBY_PACKS.map((q, i) => (
          <div key={q} className="ui-card p-3 flex flex-col items-center gap-2">
            <ArtIcon name="ruby" size={38 + i * 6} />
            <div className="text-[18px] font-black">{n(q)}</div>
            <button className="ui-btn ui-btn-ghost ui-btn-sm w-full" disabled>Em breve</button>
          </div>
        ))}
      </div>
      {data!.test && (
        <div className="ui-card p-3 mt-3 flex items-center gap-3">
          <span className="text-[12.5px] flex-1">Banco de testes: ganhe rubis de graça para experimentar a Loja. Isto não existe no site.</span>
          <button className="ui-btn ui-btn-blue ui-btn-sm" disabled={busy} onClick={() => void testCredit()}>+500 rubis (teste)</button>
        </div>
      )}
    </Panel>
  );
}

const TITLES: Record<View, string> = { vip: 'Planos VIP', looks: 'Roupas, asas e auras', pets: 'Visuais de pet', extras: 'Extras', rubies: 'Rubis' };

export function ShopTab() {
  const save = useGame((s) => s.snap!.save);
  const { view, sel, set } = useShopView();
  const { data, skew, note, setNote, failed, refresh } = useShop();
  const user = useAuth((s) => !!s.user);
  const cloud = useCloud((s) => s.status);
  const block = shopBlock(user, cloud);
  useEffect(() => { setNote(null); void refresh(); }, [refresh, setNote]);

  if (block) return <Empty icon="shop">{block}</Empty>;
  if (!data) return failed
    ? <Empty icon="shop" action={{ label: 'Tentar de novo', onClick: () => void refresh() }}>A Loja não respondeu. Confira sua internet.</Empty>
    : <Empty icon="shop">Abrindo a Loja…</Empty>;

  const list = entries(view, save).filter((e) => data.items[e.id] || data.owned[e.id]);
  const cur = list.find((e) => e.id === sel && data.items[e.id]) ?? list.find((e) => data.items[e.id]);
  const now = Date.now() + skew;
  const vipLeft = data.vip_until && data.vip_until > now ? data.vip_until : null;
  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      <div className="flex items-center gap-3 flex-wrap">
        <SubTabs value={view} onChange={(v) => { setNote(null); set(v); }} label="Seções da Loja"
          items={[['vip', 'VIP', 'crown'], ['looks', 'Visuais', 'visual'], ['pets', 'Pets', 'pets'], ['extras', 'Extras', 'bag'], ['rubies', 'Rubis', 'ruby']]} />
        {vipLeft && <span className="ui-chip text-[12px] text-amber-200">👑 VIP até {new Date(vipLeft - skew).toLocaleDateString('pt-BR')}</span>}
      </div>
      {note && <div role="status" className={`ui-card px-3 py-2 text-[13px] font-bold ${note.ok ? 'text-emerald-300' : 'text-red-200'}`}>{note.text}</div>}
      {view === 'rubies' ? <Rubies /> : (
        <div className="grid gap-3 flex-1 min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) 290px' }}>
          <Panel title={TITLES[view]} icon="shop" scroll className="h-full">
            <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(148px, 1fr))' }}>
              {list.map((e) => {
                const it = data.items[e.id];
                const has = data.owned[e.id] ?? 0;
                const done = !it || (it.max > 0 && has >= it.max);
                const on = cur?.id === e.id;
                return (
                  <button key={e.id} aria-pressed={on} onClick={() => { setNote(null); set(view, e.id); }}
                    className={`rounded-xl p-2 flex flex-col items-center gap-1 border transition-transform hover:-translate-y-0.5 ${on ? 'border-amber-300 shadow-[0_0_14px_rgba(245,196,81,.45)]' : 'border-[var(--ui-line)]'}`}
                    style={{ background: 'linear-gradient(#33264a,#1a1225)' }}>
                    <div className="w-full h-[112px] rounded-lg flex items-end justify-center overflow-hidden border border-white/10" style={{ background: 'linear-gradient(#2a2350,#173322)' }}>
                      {e.img ? <img src={e.img} alt="" className={`max-w-none ${e.fx ?? ''}`} style={{ width: e.kind === 'pet' ? 78 : 118, marginBottom: e.kind === 'pet' ? 14 : 0, imageRendering: 'pixelated' }} /> : <span className="self-center"><ArtIcon name={e.art!} size={62} /></span>}
                    </div>
                    <div className="text-[13px] font-black leading-tight text-center">{e.name}</div>
                    <div className="text-[10.5px] text-[var(--ui-dim)] leading-tight text-center">{e.sub}</div>
                    <div className="text-[13px] mt-auto">{done ? <b className="text-emerald-300">✔ Seu</b> : <Ruby v={it.price} short={data.balance < it.price} />}</div>
                  </button>
                );
              })}
            </div>
          </Panel>
          <Panel title="Detalhes" icon="ruby" scroll className="h-full">
            {cur ? <Buy key={cur.id} e={cur} save={save} /> : <Empty icon="shop">Nada à venda aqui por enquanto.</Empty>}
          </Panel>
        </div>
      )}
    </div>
  );
}
