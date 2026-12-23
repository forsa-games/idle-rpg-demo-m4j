import { itemOrigin } from '../data/acts';
import type { ReactNode } from 'react';
import { PCT_STATS, rarityAtLeast, RARITY_INFO, STAT_LABEL } from '../data/constants';
import { SLOT_LABEL } from '../data/items';
import { itemFinalStats } from '../engine/stats';
import type { Item, Rarity, StatKey } from '../types';
import { ItemArt, slotBaseId } from './ItemArt';
import { ItemTip, tip } from './Tooltip';

export const fmtStat = (k: StatKey, v: number) =>
  k === 'hpRegen' ? `${(v * 100).toFixed(2).replace('.', ',')}%/s` : PCT_STATS.includes(k) && k !== 'moveSpeed' ? `${(v * 100).toFixed(1).replace('.', ',')}%` : k === 'moveSpeed' ? v.toFixed(2).replace('.', ',') : Math.round(v).toLocaleString('pt-BR');

export const itemStatsText = (item: Item) =>
  Object.entries(itemFinalStats(item))
    .map(([k, v]) => `${STAT_LABEL[k as StatKey]} ${PCT_STATS.includes(k as StatKey) ? '+' : ''}${fmtStat(k as StatKey, v as number)}`)
    .join(' · ');

export const rarityColor = (r: Rarity) => RARITY_INFO[r].color;

export const SLOT_ICON: Record<string, string> = {
  mainHand: 'mainHand', offHand: 'offHand', helmet: 'helmet', shoulders: 'shoulders', armor: 'armor', gloves: 'gloves', pants: 'pants',
  boots: 'boots', amulet: 'amulet', ring1: 'ring1', ring2: 'ring2',
};

/** Barra estilo game (vida, xp, boss). */
export function Bar({ value, max, from, to, label, h = 18 }: { value: number; max: number; from: string; to: string; label?: ReactNode; h?: number }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="ui-bar" style={{ height: h }}>
      <div className="ui-fill" style={{ width: `${pct}%`, background: `linear-gradient(180deg, ${from}, ${to})` }} />
      {label !== undefined && <div className="ui-bar-text">{label}</div>}
    </div>
  );
}

export function Gem({ color, size = 14 }: { color: string; size?: number }) {
  return <span className="ui-gem inline-block shrink-0" style={{ background: color, width: size, height: size }} />;
}

/** Ícone quadrado do item com moldura da raridade. */
export function ItemIcon({ item, size = 46, empty }: { item: Item | null; size?: number; empty?: string }) {
  const rc = item ? rarityColor(item.rarity) : '#3b2d4a';
  const glow = item && rarityAtLeast(item.rarity, 'rare');
  const baseId = item ? item.baseId : empty ? slotBaseId(empty) : null;
  return (
    <div className={`ui-itemslot ${glow ? 'glow' : ''}`} style={{ width: size, height: size, ['--rc' as string]: rc }}>
      {baseId && (
        <div style={{ opacity: item ? 1 : 0.25, filter: item ? 'drop-shadow(0 2px 2px rgba(0,0,0,.55))' : 'grayscale(0.9)' }}>
          <ItemArt baseId={baseId} rarity={item?.rarity} size={Math.round(size * 0.78)} />
        </div>
      )}
      {item && item.upgrade > 0 && (
        <span className="absolute -bottom-1.5 -right-1.5 text-[11px] font-bold px-1 rounded bg-amber-400 text-amber-950 border-2 border-[var(--ui-line)]">+{item.upgrade}</span>
      )}
    </div>
  );
}

export function RarityTag({ r }: { r: Rarity }) {
  return (
    <span className="text-[10px] font-bold uppercase px-1.5 py-px rounded border" style={{ color: rarityColor(r), borderColor: rarityColor(r) + '88', background: rarityColor(r) + '1a' }}>
      {RARITY_INFO[r].label}
    </span>
  );
}

/** Linha de item: ícone + nome + stats + ações. */
export function ItemRow({ item, right, extra }: { item: Item; right?: ReactNode; extra?: ReactNode }) {
  return (
    <div className="ui-card flex items-center gap-2.5 p-2" style={{ borderLeft: `4px solid ${rarityColor(item.rarity)}` }}>
      <div {...tip(() => <ItemTip item={item} />)}><ItemIcon item={item} size={44} /></div>
      <div className="min-w-0 flex-1" {...tip(() => <ItemTip item={item} />)}>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-[15px] ui-shadow-text truncate" style={{ color: rarityColor(item.rarity) }}>
            {item.name}{item.upgrade > 0 && <span className="text-amber-300"> +{item.upgrade}</span>}
          </span>
          {extra}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--ui-dim)]">
          <RarityTag r={item.rarity} /> {SLOT_LABEL[item.type]} · {itemOrigin(item.itemLevel).text}
        </div>
        <div className="text-[12px] text-[var(--ui-text)] truncate mt-0.5">{itemStatsText(item)}</div>
      </div>
      {right && <div className="flex flex-col gap-1.5 shrink-0">{right}</div>}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 mt-1 mb-2">
      <h3 className="ui-title text-[17px] flex items-center gap-2">
        <span className="inline-block w-2 h-2 rotate-45 bg-[var(--gold)] border border-black" />{children}
      </h3>
      {right}
    </div>
  );
}
