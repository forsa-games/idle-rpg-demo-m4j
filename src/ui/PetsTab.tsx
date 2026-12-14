// Pets: 3 slots (por nível) + coleção dos 10 pets (1 por cenário).
// Obtidos como drop raro do chefe do cenário; evoluem com ouro + materiais.
import { useState } from 'react';
import { RARITY_INFO } from '../data/constants';
import { BIOME_BY_ID } from '../data/biomes';
import {
  evolveCost, openPetSlots, PET_DROP_CHANCE, PET_MAX_STAR, PET_SLOT_LEVELS, passiveText, petStar, petStarCap, PETS, skillText,
} from '../data/pets';
import type { PetDef } from '../data/pets';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { petPreviewURL } from '../renderer/sprites';
import { Gem } from './common';
import { TipBox, tip } from './Tooltip';

function PetImg({ p, size = 32, locked = false }: { p: PetDef; size?: number; locked?: boolean }) {
  return (
    <img
      src={petPreviewURL(p)}
      alt={locked ? 'Pet desconhecido' : p.name}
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

const fmt = (n: number) => n.toLocaleString('pt-BR');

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
    <div className="flex flex-col gap-3">
      <div className="ui-card p-2.5 text-[12px] text-[var(--ui-dim)] leading-snug">
        Cada cenário tem um pet. Ele cai do <b className="text-amber-200">chefe do cenário</b> ({Math.round(PET_DROP_CHANCE * 100)}% por vitória); repetido vira +1★.
        Pets equipados dão a <b className="text-emerald-300">passiva</b> e usam a <b className="text-amber-200">habilidade</b> sozinhos no combate. Estrelas: até <b className="text-amber-200">{petStarCap(save)}★</b> agora (o limite sobe com as promoções). Coleção: <b>{owned}/{PETS.length}</b>
      </div>

      {/* slots */}
      <div>
        <div className="ui-label mb-1">{sel ? `Escolha o slot para ${PETS.find((p) => p.id === sel)?.name}` : 'Pets ativos (clique para tirar)'}</div>
        <div className="grid grid-cols-3 gap-1.5">
          {PET_SLOT_LEVELS.map((lv, i) => {
            const locked = i >= open;
            const p = PETS.find((x) => x.id === slots[i]);
            return (
              <button key={i} disabled={locked} onClick={() => onSlot(i)} {...(p ? tip(() => <PetTip p={p} save={save} />) : {})}
                className={`ui-slot h-[78px] ${sel && !locked ? 'ui-slot-target' : ''}`}
                style={p ? { borderStyle: 'solid', borderColor: `${p.color}99`, background: `linear-gradient(${p.color}22, transparent)` } : undefined}>
                {locked ? <><span className="text-[18px]">🔒</span><span className="text-[11px] font-bold text-[var(--ui-dim)]">Nv {lv}</span></>
                  : p ? <><PetImg p={p} size={34} /><span className="text-[11px] font-black leading-tight">{p.name}</span><span className="text-[10px] font-bold text-amber-200">{'★'.repeat(Math.min(5, petStar(save, p.id)))}{petStar(save, p.id) > 5 ? `+${petStar(save, p.id) - 5}` : ''}</span></>
                  : <><span className="text-[18px] opacity-60">＋</span><span className="text-[11px] font-bold text-[var(--ui-dim)]">vazio</span></>}
              </button>
            );
          })}
        </div>
        {sel && <button className="ui-btn ui-btn-ghost ui-btn-sm mt-1.5 w-full" onClick={() => setSel(null)}>Cancelar troca</button>}
      </div>

      {/* coleção */}
      <div className="flex flex-col gap-1.5">
        {PETS.map((p) => {
          const star = petStar(save, p.id);
          const eq = slots.slice(0, open).includes(p.id);
          const capped = star >= petStarCap(save) && star < PET_MAX_STAR;
          const c = star > 0 && star < PET_MAX_STAR ? evolveCost(star, engine.bossGoldUnit()) : null;
          const can = !!c && !capped && save.gold >= c.gold && save.materials[c.rarity] >= c.mats;
          return (
            <div key={p.id} {...tip(() => <PetTip p={p} save={save} />)} className="ui-card p-2 flex items-center gap-2"
              style={{ opacity: star > 0 ? 1 : 0.55, borderColor: eq ? `${p.color}aa` : sel === p.id ? 'var(--ui-gold)' : undefined }}>
              <PetImg p={p} size={36} locked={star === 0} />
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-black leading-tight truncate">{star > 0 ? p.name : '???'} <span className="text-[11px] text-amber-200">{star > 0 ? `${star}★` : ''}</span></div>
                <div className="text-[11px] text-[var(--ui-dim)] truncate">{BIOME_BY_ID[p.biome].icon} {star > 0 ? passiveText(p, star) : `chefe: ${BIOME_BY_ID[p.biome].boss.name}`}</div>
              </div>
              {star > 0 && !eq && open > 0 && <button className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => equipFirst(p.id)}>Equipar</button>}
              {c && (
                <button className={`ui-btn ui-btn-sm ${can ? 'ui-btn-gold' : 'ui-btn-ghost'} flex flex-col leading-tight`} disabled={!can} onClick={() => dispatch((e) => e.evolvePet(p.id))}
                  title={capped ? `Limite de ${petStarCap(save)}★ pela promoção: suba de rank para evoluir` : `Evoluir para ${star + 1}★`}>
                  <span className="text-[11px]">{capped ? '🔒 Promoção' : 'Evoluir'}</span>
                  <span className="text-[10px] flex items-center gap-1">🪙 {fmt(c.gold)} · <Gem color={RARITY_INFO[c.rarity].color} size={9} />{c.mats}</span>
                </button>
              )}
              {star >= PET_MAX_STAR && <span className="text-[11px] font-black text-amber-300">MÁX.</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
