// Pets: 3 slots (por nível) + coleção dos 10 pets (1 por cenário).
// Obtidos como drop raro do chefe do cenário; evoluem com ouro + materiais.
import { fmtNum } from './format';
import { ArtIcon } from './artIcons';
import { infoTip } from './Tooltip';
import { useState } from 'react';
import { CoinIcon } from './artIcons';
import { Panel, StatTile } from './menuKit';
import { RARITY_INFO } from '../data/constants';
import { BIOME_BY_ID } from '../data/biomes';
import {
  BOND_ALL, BOND_EQUIP, evolveCost, openPetSlots, petBond, PET_DROP_CHANCE, PET_MAX_STAR, PET_SLOT_LEVELS, passiveText, petStar, petStarCap, PETS, skillText,
} from '../data/pets';
import type { PetDef } from '../data/pets';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { PET_STYLES, petStyle, shopOwned } from '../data/shop';
import { petPreviewURL } from '../renderer/sprites';
import { Gem } from './common';
import { TipBox, tip } from './Tooltip';

function PetImg({ p, size = 32, locked = false }: { p: PetDef; size?: number; locked?: boolean }) {
  const style = useGame((s) => (locked || !s.snap ? null : petStyle(s.snap.save, p.id)));
  return (
    <img
      src={petPreviewURL(p, style?.id)}
      alt={locked ? 'Pet desconhecido' : p.name}
      className={style?.effect ? `pet-${style.effect}` : undefined}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        filter: locked ? 'brightness(0) saturate(0) opacity(0.45)' : undefined,
      }}
      draggable={false}
    />
  );
}


function PetTip({ p, save }: { p: PetDef; save: PlayerSaveState }) {
  const star = petStar(save, p.id);
  const shown = Math.max(1, star);
  return (
    <TipBox color={p.color} width={280}>
      <div className="flex items-center gap-2">
        <PetImg p={p} size={34} />
        <div>
          <div className="font-black text-[16px] leading-tight">{p.name}</div>
          <div className="text-[11px] font-bold" style={{ color: p.color }}>{BIOME_BY_ID[p.biome].icon} {BIOME_BY_ID[p.biome].name} · {star > 0 ? `${star}★` : 'não obtido'}</div>
        </div>
      </div>
      <div className="h-px bg-white/10" />
      <div className="text-[12px]"><span className="ui-label">Passiva: </span><b className="text-emerald-300">{passiveText(p, shown)}</b></div>
      <div className="text-[12px]"><span className="ui-label">Habilidade: </span><b className="text-amber-200">{skillText(p, shown)}</b></div>
      {star > 0 && star < PET_MAX_STAR && <div className="text-[12px]"><span className="ui-label">Em {star + 1}★: </span>{passiveText(p, star + 1)} · {skillText(p, star + 1)}</div>}
      {star === 0 && <div className="text-[11px] text-[var(--ui-dim)]">Drop raro ({Math.round(PET_DROP_CHANCE * 100)}%) do chefe {BIOME_BY_ID[p.biome].boss.name}. Repetido = +1★.</div>}
    </TipBox>
  );
}

export function PetsTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const engine = useGame((s) => s.engine!);
  const [sel, setSel] = useState<string | null>(null);
  const open = openPetSlots(save);
  const slots = save.pets?.slots ?? [];
  const styles = PET_STYLES.filter((x) => shopOwned(save, x.id));
  const owned = PETS.filter((p) => petStar(save, p.id) > 0).length;

  const onSlot = (i: number) => {
    if (i >= open) return;
    if (sel) { dispatch((e) => e.equipPet(sel, i)); setSel(null); }
    else if (slots[i]) dispatch((e) => e.unequipPet(i));
  };
  const equipFirst = (id: string) => {
    const i = slots.slice(0, open).indexOf(null);
    if (i >= 0) dispatch((e) => e.equipPet(id, i));
    else setSel(id);
  };

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: '300px minmax(0,1fr)' }}>
    <div className="flex flex-col gap-3 min-h-0 overflow-y-auto ui-scroll pr-0.5">
    <Panel title={`Pets ativos · ${slots.slice(0, open).filter(Boolean).length}/${open}`} icon="pets">
      <div className="ui-label mb-1.5">{sel ? `Escolha o slot para ${PETS.find((p) => p.id === sel)?.name}` : 'Clique num pet ativo para tirar'}</div>
      <div className="flex flex-col gap-1.5">
          {PET_SLOT_LEVELS.map((lv, i) => {
            const locked = i >= open;
            const p = PETS.find((x) => x.id === slots[i]);
            return (
              <button key={i} disabled={locked} onClick={() => onSlot(i)} {...(p ? tip(() => <PetTip p={p} save={save} />) : {})}
                className={`ui-slot !flex-row !justify-start gap-3 px-3 h-[76px] ${sel && !locked ? 'ui-slot-target' : ''}`}
                style={p ? { borderStyle: 'solid', borderColor: `${p.color}99`, background: `linear-gradient(90deg, ${p.color}26, transparent)` } : undefined}>
                {locked ? <><span className="text-[22px] w-[52px] text-center">🔒</span><span className="text-[12px] font-bold text-[var(--ui-dim)]">Libera no Nv {lv}</span></>
                  : p ? <><PetImg p={p} size={52} /><span className="flex flex-col items-start min-w-0"><span className="text-[13px] font-black leading-tight truncate">{p.name}</span><span className="text-[11px] font-bold text-amber-200">{'★'.repeat(Math.min(5, petStar(save, p.id)))}{petStar(save, p.id) > 5 ? `+${petStar(save, p.id) - 5}` : ''}</span><span className="text-[10.5px] text-[var(--ui-dim)] text-left leading-tight line-clamp-2">{passiveText(p, petStar(save, p.id))}</span></span></>
                  : <><span className="text-[22px] opacity-60 w-[52px] text-center">＋</span><span className="text-[12px] font-bold text-[var(--ui-dim)]">vazio</span></>}
              </button>
            );
          })}
      </div>
      {sel && <button className="ui-btn ui-btn-ghost ui-btn-sm mt-1.5 w-full" onClick={() => setSel(null)}>Cancelar troca</button>}
    </Panel>
    <div {...infoTip('Vínculo', [`Cada estrela dos pets ativos: +${(BOND_EQUIP * 100).toFixed(0)}% de ATQ e Vida.`, `Cada estrela da coleção inteira: +${(BOND_ALL * 100).toFixed(1).replace('.', ',')}%.`])}>
      <StatTile icon="bond" label="Vínculo" value={`+${Math.round(petBond(save) * 100)}%`} sub="ATQ e Vida pelas estrelas" />
    </div>
    <div className="grid grid-cols-2 gap-2">
      <StatTile icon="bond" label="Coleção" value={`${owned}/${PETS.length}`} />
      <StatTile icon="perks" label="Estrelas" value={`${petStarCap(save)}★`} sub="máx. · sobe c/ promoção" />
    </div>
    <div className="flex flex-wrap gap-1.5">
      <span className="ui-chip cursor-help text-[12px]" {...infoTip('Como conseguir', ['Cada cenário tem um pet.', 'Vem certo na 1ª vitória contra o chefe do ato.', `Vencendo de novo: ${Math.round(PET_DROP_CHANCE * 100)}% de chance.`, 'Repetido vira +1★.'])}><ArtIcon name="skull" size={14} /> como conseguir ⓘ</span>
      <span className="ui-chip cursor-help text-[12px]" {...infoTip('Pets ativos', ['Dão a passiva e o Vínculo (ATQ e Vida) o tempo todo.', 'Usam a habilidade sozinhos no combate.'])}><ArtIcon name="pets" size={14} /> o que fazem ⓘ</span>
    </div>
    </div>
    <Panel title={`Coleção · ${owned}/${PETS.length}`} icon="bond" scroll className="h-full">
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))' }}>
        {PETS.map((p) => {
          const star = petStar(save, p.id);
          const eq = slots.slice(0, open).includes(p.id);
          const capped = star >= petStarCap(save) && star < PET_MAX_STAR;
          const c = star > 0 && star < PET_MAX_STAR ? evolveCost(star, engine.goldFor(1)) : null;
          const can = !!c && !capped && save.gold >= c.gold && save.materials[c.rarity] >= c.mats;
          return (
            <div key={p.id} {...tip(() => <PetTip p={p} save={save} />)} className="ui-card p-2.5 flex items-center gap-2.5"
              style={{ opacity: star > 0 ? 1 : 0.55, borderColor: eq ? `${p.color}aa` : sel === p.id ? 'var(--ui-gold)' : undefined, background: star > 0 ? `linear-gradient(90deg, ${p.color}1c, transparent 60%)` : undefined }}>
              <div className="w-[58px] h-[58px] rounded-xl flex items-center justify-center shrink-0 bg-black/25 border border-white/10"><PetImg p={p} size={50} locked={star === 0} /></div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-black leading-tight truncate">{star > 0 ? p.name : '???'} <span className="text-[11px] text-amber-200">{star > 0 ? `${star}★` : ''}</span></div>
                <div className="text-[11px] text-[var(--ui-dim)] truncate">{BIOME_BY_ID[p.biome].icon} {star > 0 ? passiveText(p, star) : `chefe: ${BIOME_BY_ID[p.biome].boss.name}`}</div>
              </div>
              {star > 0 && styles.length > 0 && (
                <select aria-label={`Visual de ${p.name}`} className="ui-chip text-[11px] !px-1 max-w-[86px] bg-[var(--ui-raise)]" value={petStyle(save, p.id)?.id ?? ''}
                  onChange={(e) => { const v = e.target.value || null; dispatch((x) => x.setPetSkin(p.id, v)); }}>
                  <option value="">Original</option>
                  {styles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              )}
              {star > 0 && !eq && open > 0 && <button className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => equipFirst(p.id)}>Equipar</button>}
              {c && (
                <button className={`ui-btn ui-btn-sm ${can ? 'ui-btn-gold' : 'ui-btn-ghost'} flex flex-col leading-tight`} disabled={!can} onClick={() => dispatch((e) => e.evolvePet(p.id))}
                  title={capped ? `Limite de ${petStarCap(save)}★ pela promoção: suba de rank para evoluir` : `Evoluir para ${star + 1}★`}>
                  <span className="text-[11px]">{capped ? '🔒 Promoção' : 'Evoluir'}</span>
                  <span className="text-[10px] flex items-center gap-1"><CoinIcon size={11} />{fmtNum(c.gold)} · <Gem color={RARITY_INFO[c.rarity].color} size={9} />{c.mats}</span>
                </button>
              )}
              {star >= PET_MAX_STAR && <span className="text-[11px] font-black text-amber-300">MÁX.</span>}
            </div>
          );
        })}
      </div>
    </Panel>
    </div>
  );
}
