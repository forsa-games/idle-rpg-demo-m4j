// Arenas → Torre Infinita: o próximo andar (inimigos, Poder, recompensa), subir direto, e os próximos marcos com os visuais.
import { powerRisk } from '../data/acts';
import { BIOME_BY_ID } from '../data/biomes';
import { CLASSES } from '../data/classes';
import { RARITY_INFO } from '../data/constants';
import { TOWER_LOOK_FLOORS, towerLooks } from '../data/cosmetics';
import { PET_BY_BIOME } from '../data/pets';
import { isTowerBoss, TOWER_COLOR, towerBest, towerFloor, towerPower, towerReward, towerTime } from '../data/tower';
import type { TowerReward } from '../data/tower';
import { computeCombatPower } from '../engine/stats';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { ActionBtn } from './ArenasTab';
import { ArtIcon, CoinIcon } from './artIcons';
import { Gem } from './common';
import { fmtPower } from './Hud';
import { Panel } from './menuKit';
import { infoTip } from './Tooltip';

const pctText = (r: number) => (r >= 9.995 ? '+999%' : r < 0.01 ? '<1%' : `${Math.round(r * 100)}%`);

/** Recompensas do andar em etiquetas. */
function RewardChips({ r }: { r: TowerReward }) {
  const pet = r.pet && PET_BY_BIOME[r.pet];
  const chip = 'ui-chip inline-flex items-center gap-1 text-[12px] font-black tabular-nums';
  return (
    <span className="flex flex-wrap gap-1">
      {r.cores && <span className={`${chip} text-sky-300`} {...infoTip('Núcleos de Perk', ['Pontos para os perks (menu Perks).'], TOWER_COLOR)}><ArtIcon name="core" size={14} />+{r.cores}</span>}
      {r.item && <span className={chip} style={{ color: RARITY_INFO[r.item].color }} {...infoTip('Item garantido', ['Sempre da sua classe, no nível em que você joga.'], RARITY_INFO[r.item].color)}><ArtIcon name="bag" size={14} />{RARITY_INFO[r.item].label}</span>}
      {pet && <span className={chip} style={{ color: pet.color }} {...infoTip(pet.name, ['Pet garantido. Se você já tem, ganha +1★.'], pet.color)}><ArtIcon name="pets" size={14} />{pet.name}</span>}
      {r.mats && <span className={chip} {...infoTip('Material de forja', [`${r.mats.n} de raridade ${RARITY_INFO[r.mats.rarity].label}`], RARITY_INFO[r.mats.rarity].color)}><Gem color={RARITY_INFO[r.mats.rarity].color} size={11} />{r.mats.n}</span>}
      {r.gold && <span className={chip}><CoinIcon size={14} />{fmtPower(r.gold)}</span>}
      {r.xp && <span className={`${chip} text-violet-300`}><ArtIcon name="xp" size={14} />{fmtPower(r.xp)} XP</span>}
    </span>
  );
}

/** Miniatura do visual que o andar libera (roupa, asas ou aura). */
function LookThumb({ floor, save, size = 58 }: { floor: number; save: PlayerSaveState; size?: number }) {
  const look = towerLooks(floor, CLASSES[save.classId].base)[0];
  if (!look) return null;
  const kind = 'kind' in look ? look.kind : 'skin';
  const img = kind === 'skin' ? characterPreviewURL(save.classId, look.id) : characterPreviewURL(save.classId, undefined, kind === 'wings' ? look.id : null, kind === 'aura' ? look.id : null);
  return (
    <span className="flex items-center gap-2 min-w-0">
      <span className="shrink-0 rounded-lg overflow-hidden border border-fuchsia-300/50 bg-gradient-to-b from-[#2a2350] to-[#173322]" style={{ width: size, height: size }}>
        <img src={img} alt="" className="w-full h-full object-contain object-bottom" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[10.5px] font-black uppercase tracking-wide text-fuchsia-300">{kind === 'skin' ? 'Roupa' : kind === 'wings' ? 'Asas' : 'Aura'}</span>
        <span className="block text-[12.5px] font-black">{look.name}</span>
      </span>
    </span>
  );
}

export function TowerView() {
  const snap = useGame((s) => s.snap!);
  const dispatch = useGame((s) => s.dispatch);
  const { save } = snap;
  const best = towerBest(save), next = best + 1;
  const base = CLASSES[save.classId].base;
  const f = towerFloor(next), biome = BIOME_BY_ID[f.biome];
  const power = computeCombatPower(save);
  const rec = towerPower(next, base), rk = powerRisk(power, rec);
  const blockStart = Math.floor(best / 10) * 10 + 1;
  const bossFloor = blockStart + 9;
  const aheadBoss = f.boss ? bossFloor + 10 : bossFloor, bossRk = powerRisk(power, towerPower(aheadBoss, base));
  const elite = f.waves.flat().find((x) => x.elite);
  // marcos: os próximos 5 chefes e, depois deles, os andares que ainda têm visual
  const marks = [...new Set([...Array.from({ length: 5 }, (_, i) => bossFloor + i * 10), ...TOWER_LOOK_FLOORS.filter((n) => n > best)])].sort((a, b) => a - b);

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
      <Panel title="Próximo andar" icon="tower" accent={TOWER_COLOR} className="h-full" scroll right={<span className="ui-chip text-[12px] font-black">Recorde: {best || '—'}</span>}>
        <div className="flex flex-col gap-3 min-h-full">
          <div className="flex items-center gap-4">
            <div className="shrink-0 text-center px-4 py-2 rounded-xl border-2" style={{ borderColor: f.boss ? '#f06b6b' : TOWER_COLOR, background: 'rgba(0,0,0,.3)' }}>
              <div className="ui-label">Andar</div>
              <div className="text-[40px] font-black leading-none tabular-nums" style={{ color: f.boss ? '#f06b6b' : TOWER_COLOR }}>{next}</div>
            </div>
            <div className="min-w-0">
              <div className="text-[17px] font-black leading-tight">{f.boss ? f.waves[0][0].def.name : `${f.waves.length} ondas de monstros`}</div>
              <div className="text-[12.5px] text-[var(--ui-dim)]">{biome.icon} {biome.name} · {towerTime(next)}s{elite ? ` · elite: ${elite.def.name}` : ''}</div>
            </div>
          </div>

          <div className="flex items-end gap-1" role="img" aria-label={`Andares ${blockStart} a ${bossFloor}: ${best - blockStart + 1} vencidos`}>
            {Array.from({ length: 10 }, (_, i) => {
              const n = blockStart + i, done = n <= best, cur = n === next, boss = isTowerBoss(n);
              return (
                <span key={n} className={`flex-1 rounded-md flex items-center justify-center font-black tabular-nums text-[11.5px] border ${cur ? 'border-white' : 'border-transparent'}`}
                  style={{ height: boss ? 34 : 24, background: done ? '#2f9e6b' : boss ? 'rgba(240,107,107,.28)' : 'rgba(255,255,255,.07)', color: done || cur ? '#fff' : 'var(--ui-dim)' }}>
                  {boss && !done ? <ArtIcon name="skull" size={20} /> : done ? '✓' : n}
                </span>
              );
            })}
          </div>

          <div className="ui-card p-2.5 grid grid-cols-2 gap-3">
            <div {...infoTip('Poder neste andar', [`Seu Poder: ${fmtPower(power)}`, `Recomendado: ${fmtPower(rec)}`, '100% ≈ metade das tentativas vence.'], rk.color)}>
              <div className="ui-label">Este andar</div>
              <div className="text-[14px] font-black tabular-nums" style={{ color: rk.color }}>{pctText(rk.ratio)} · {rk.label}</div>
              <div className="text-[11.5px] tabular-nums text-[var(--ui-dim)]">⚡ {fmtPower(power)} / {fmtPower(rec)}</div>
            </div>
            <div {...infoTip(`Chefe do andar ${aheadBoss}`, [`Recomendado: ${fmtPower(towerPower(aheadBoss, base))}`, 'Chefes pedem mais Poder que os andares ao redor.'], bossRk.color)}>
              <div className="ui-label">Próximo chefe · andar {aheadBoss}</div>
              <div className="text-[14px] font-black tabular-nums" style={{ color: bossRk.color }}>{pctText(bossRk.ratio)} · {bossRk.label}</div>
              <div className="text-[11.5px] tabular-nums text-[var(--ui-dim)]">⚡ {fmtPower(power)} / {fmtPower(towerPower(aheadBoss, base))}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap"><span className="ui-label">Ao vencer</span><RewardChips r={towerReward(next)} /></div>
          <LookThumb floor={next} save={save} />

          <div className="mt-auto flex flex-col gap-2">
            <label className="flex items-center gap-2 text-[13px] font-bold cursor-pointer" {...infoTip('Subir direto', ['Venceu, já começa o andar seguinte.', 'Desligue para parar depois do andar atual.'])}>
              <input type="checkbox" className="w-4 h-4 accent-amber-400" checked={save.tower.auto} onChange={(e) => { const on = e.target.checked; dispatch((x) => x.setTowerAuto(on)); }} />
              Subir direto até perder
            </label>
            <ActionBtn ok arena={!!snap.arena} onClick={() => dispatch((e) => e.startTower())}><ArtIcon name="tower" size={20} /> Desafiar o andar {next}</ActionBtn>
            <div className="text-[11.5px] text-center text-[var(--ui-dim)]">Sem limite de tentativas. Perder não custa nada; cada andar paga uma vez.</div>
          </div>
        </div>
      </Panel>

      <Panel title="Próximos marcos" icon="chest" accent="#f0abfc" className="h-full" scroll>
        <div className="flex flex-col gap-1.5">
          {marks.map((n) => {
            const look = TOWER_LOOK_FLOORS.includes(n), r = powerRisk(power, towerPower(n, base));
            return (
              <div key={n} className={`rounded-lg px-2.5 py-2 flex items-center gap-3 border ${look ? 'border-fuchsia-300/40 bg-fuchsia-400/[0.08]' : 'border-transparent bg-white/[0.04]'}`}>
                <div className="w-[52px] shrink-0 text-center" {...infoTip(`Andar ${n}`, [towerFloor(n).waves[0][0].def.name, `Recomendado: ⚡ ${fmtPower(towerPower(n, base))}`, `Você: ${pctText(r.ratio)}`], r.color)}>
                  <div className="text-[19px] font-black leading-none tabular-nums">{n}</div>
                  <div className="text-[10.5px] font-bold tabular-nums mt-0.5" style={{ color: r.color }}>{pctText(r.ratio)}</div>
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  {look && <LookThumb floor={n} save={save} size={50} />}
                  <RewardChips r={towerReward(n)} />
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
