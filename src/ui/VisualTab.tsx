import { CLASSES } from '../data/classes';
import { COSMETICS, isUnlocked } from '../data/cosmetics';
import { DEFAULT_SKIN, SKINS, unlockLabel, type SkinUnlock } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import { useState } from 'react';
import { useMenu } from './SidePanel';
import { useShopView } from './ShopTab';
import { CODEX, codexBonus } from '../data/codex';
import { bonusText, CodexPanel } from './CodexPanel';
import { KV, Panel, SubTabs } from './menuKit';

function Tile({ img, name, unlock, floor, active, unlocked, onClick, none }: {
  img?: string; name: string; unlock: SkinUnlock; floor?: number; active: boolean; unlocked: boolean; onClick: () => void; none?: boolean;
}) {
  const forSale = !unlocked && unlock === 'shop';
  const goShop = () => { useShopView.getState().set('looks'); useMenu.getState().open('shop'); };
  return (
    <button disabled={!unlocked && !forSale} onClick={forSale ? goShop : onClick}
      className={`relative rounded-xl p-1.5 flex flex-col items-center gap-1 border transition-transform hover:-translate-y-0.5 disabled:hover:translate-y-0 disabled:cursor-not-allowed ${
        active ? 'border-amber-300 shadow-[0_0_14px_rgba(245,196,81,.55)]' : 'border-[var(--ui-line)]'}`}
      style={{ background: active ? 'linear-gradient(#4a3416,#21160a)' : 'linear-gradient(#33264a,#1a1225)' }}>
      <div className="relative w-full aspect-square rounded-lg flex items-end justify-center overflow-hidden bg-gradient-to-b from-[#2a2350] to-[#173322] border-2 border-[var(--ui-line)]">
        {none ? <span className="text-[30px] self-center opacity-60">🚫</span>
          : <img src={img} alt="" className={`absolute inset-0 w-full h-full object-contain object-bottom ${unlocked || forSale ? '' : 'brightness-0 opacity-50'}`} />}
      </div>
      <div className="text-[12px] font-bold leading-tight text-center ui-shadow-text">{name}</div>
      <div className={`text-[10px] leading-tight text-center ${active ? 'text-amber-300' : unlocked ? 'text-emerald-300' : forSale ? 'text-rose-300' : unlock === 'vip' ? 'text-yellow-300' : 'text-[var(--ui-dim)]'}`}>
        {active ? '✔ Equipado' : unlocked ? 'Disponível' : forSale ? '🛒 Ver na Loja' : `🔒 ${unlockLabel({ unlock, floor })}`}
      </div>
    </button>
  );
}

export function VisualTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const wings = activeCosmetic(save.wings, save)?.id ?? null;
  const aura = activeCosmetic(save.aura, save)?.id ?? null;
  const [tab, setTab] = useState<'skin' | 'wings' | 'aura' | 'codex'>('skin');
  const skinList = SKINS.filter((s) => s.base === cls.base);
  const count = (kind: 'wings' | 'aura') => COSMETICS.filter((c) => c.kind === kind && isUnlocked(c, save)).length;

  const codex = codexBonus(save);

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: '340px minmax(0,1fr)' }}>
      <Panel title="Seu visual" icon="visual" className="h-full" scroll>
        <div className="rounded-xl flex items-end justify-center overflow-hidden border border-white/10" style={{ height: 330, background: `radial-gradient(circle at 50% 62%, ${cls.color}55, #0d0912 72%)` }}>
          <img src={characterPreviewURL(save.classId, skin, wings, aura)} alt="" className="shrink-0 ui-float" style={{ width: 300 }} />
        </div>
        <KV k="Roupa" v={SKINS.find((x) => x.id === skin)?.name ?? '—'} />
        <KV k="Asas" v={COSMETICS.find((x) => x.id === wings)?.name ?? 'Nenhuma'} />
        <KV k="Aura" v={COSMETICS.find((x) => x.id === aura)?.name ?? 'Nenhuma'} />
        <KV k="Bônus do Códex" v={bonusText(codex) || 'Nenhum'} color={codex.done ? '#6ee7b7' : undefined} />
        <div className="text-[11.5px] text-center text-[var(--ui-dim)] mt-2">O que você equipa é só visual. O bônus vem de completar conjuntos no Códex.</div>
      </Panel>
      <Panel className="h-full" scroll
        title={<SubTabs value={tab} onChange={setTab} items={[
          ['skin', `Roupas · ${skinList.filter((s) => isUnlocked(s, save)).length}/${skinList.length}`, 'visual'],
          ['wings', `Asas · ${count('wings')}/${COSMETICS.filter((c) => c.kind === 'wings').length}`, 'second'],
          ['aura', `Auras · ${count('aura')}/${COSMETICS.filter((c) => c.kind === 'aura').length}`, 'perks'],
          ['codex', `Códex · ${codex.done}/${CODEX.length}`, 'codex'],
        ]} />}>
        {tab === 'codex' ? <CodexPanel /> : <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
          {tab === 'skin' && skinList.map((s) => (
            <Tile key={s.id} img={characterPreviewURL(save.classId, s.id)} name={s.name} unlock={s.unlock} floor={s.floor}
              unlocked={isUnlocked(s, save)} active={s.id === skin} onClick={() => dispatch((e) => e.setSkin(s.id))} />
          ))}
          {tab !== 'skin' && (() => {
            const kind = tab;
            return [
              <Tile key="none" none name="Nenhuma" unlock="free" unlocked active={(kind === 'wings' ? wings : aura) === null}
                onClick={() => dispatch((e) => e.setCosmetic(kind, null))} />,
              ...COSMETICS.filter((c) => c.kind === kind).map((c) => (
                <Tile key={c.id} name={c.name} unlock={c.unlock} floor={c.floor} unlocked={isUnlocked(c, save)}
                  img={kind === 'wings' ? characterPreviewURL(save.classId, skin, c.id) : characterPreviewURL(save.classId, skin, null, c.id)}
                  active={(kind === 'wings' ? wings : aura) === c.id} onClick={() => dispatch((e) => e.setCosmetic(kind, c.id))} />
              )),
            ];
          })()}
        </div>}
      </Panel>
    </div>
  );
}
