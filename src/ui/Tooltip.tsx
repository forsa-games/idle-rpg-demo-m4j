// =====================================================================
//  Tooltip global: um único balão fixo na tela, que segue o mouse,
//  nunca sai da viewport (mede o próprio tamanho) e não bloqueia cliques.
//  Uso: <div {...tip(() => <ItemTip item={it} />)}>
// =====================================================================
import { itemOrigin } from '../data/acts';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { create } from 'zustand';
import { CLASS_LABEL_SHORT, SLOT_LABEL } from '../data/items';
import { PCT_STATS, RARITY_INFO, STAT_LABEL, upgradeMult } from '../data/constants';
import { canUse, canWear, equipStage, itemClasses } from '../engine/items';
import { stageLabel } from '../data/stages';
import { asWorn, itemFinalStats, itemScore } from '../engine/stats';
import { useGame } from '../state/gameStore';
import type { Item, PlayerSaveState, StatKey } from '../types';
import { fmtStat, rarityColor } from './common';

interface TipState { render: (() => ReactNode) | null; anchor: HTMLElement | null; x: number; y: number }
const useTip = create<TipState>()(() => ({ render: null, anchor: null, x: 0, y: 0 }));

/** Props para colocar em qualquer elemento que deve mostrar um balão ao passar o mouse. */
export function tip(render: () => ReactNode) {
  const show = (e: MouseEvent<HTMLElement>) => useTip.setState({ render, anchor: e.currentTarget, x: e.clientX, y: e.clientY });
  return {
    onMouseEnter: show,
    onMouseMove: show,
    onMouseLeave: () => useTip.setState({ render: null, anchor: null }),
  };
}
export const hideTip = () => useTip.setState({ render: null, anchor: null });

/**
 * Balão simples: título + linhas curtas (substitui `title="..."` com informação rica).
 * Também devolve aria-label, para leitores de tela.
 */
export function infoTip(title: ReactNode, lines: ReactNode[] = [], color = '#f2c35b', aria?: string) {
  return {
    ...tip(() => (
      <TipBox color={color} width={260}>
        <div className="font-black text-[14px]" style={{ color }}>{title}</div>
        {lines.filter(Boolean).map((l, i) => <div key={i} className="text-[12px] text-[var(--ui-text)] leading-snug">{l}</div>)}
      </TipBox>
    )),
    ...(aria ?? (typeof title === 'string' ? title : undefined) ? { 'aria-label': aria ?? (title as string) } : {}),
  };
}

/** Troca de um `title=` simples: mostra o texto no TooltipLayer (vazio = nada). "Título: resto" vira título + linha. */
export function tipIf(text: string | false | null | undefined, color = '#f2c35b') {
  if (!text) return {};
  const k = text.indexOf(': ');
  const head = k > 0 && k < 40 ? text.slice(0, k) : text;
  const body = k > 0 && k < 40 ? [text.slice(k + 2)] : [];
  return tip(() => (
    <TipBox color={color} width={260}>
      <div className="font-black text-[13.5px]" style={{ color }}>{head}</div>
      {body.map((l, i) => <div key={i} className="text-[12px] text-[var(--ui-text)] leading-snug">{l}</div>)}
    </TipBox>
  ));
}

export function TooltipLayer() {
  const { render, anchor, x, y } = useTip();
  useGame((s) => s.snap); // redesenha com o jogo (upgrade, equipar...)
  const ref = useRef<HTMLDivElement>(null);

  // posiciona: à direita/abaixo do cursor; se não couber, vira para o outro lado; sempre dentro da tela
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const M = 8, G = 16;
    const w = el.offsetWidth, h = el.offsetHeight, W = window.innerWidth, H = window.innerHeight;
    let left = x + G;
    if (left + w > W - M) left = x - G - w;
    let top = y + G;
    if (top + h > H - M) top = y - G - h;
    left = Math.max(M, Math.min(left, W - w - M));
    top = Math.max(M, Math.min(top, H - h - M));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.visibility = 'visible';
  });

  // se o elemento sumir (item equipado, painel fechado) sem disparar mouseleave, esconde
  useEffect(() => {
    if (!anchor) return;
    const t = setInterval(() => {
      if (!anchor.isConnected || !anchor.matches(':hover')) hideTip();
    }, 200);
    return () => clearInterval(t);
  }, [anchor]);

  const content = render?.();
  if (!content) return null;
  return (
    <div ref={ref} className="fixed z-[100] pointer-events-none" style={{ left: 0, top: 0, visibility: 'hidden' }}>
      {content}
    </div>
  );
}

// ---------------------------------------------------------------------
//  Balão de item (usado no boneco, mochila, forja, upgrade...)
// ---------------------------------------------------------------------
/** Item equipado que seria trocado (anel: o mais fraco). */
export function equippedFor(item: Item, save: PlayerSaveState): Item | null {
  if (item.type === 'ring') {
    const a = save.equipment.ring1, b = save.equipment.ring2;
    if (!a || !b) return null;
    return itemScore(a, save.classId) <= itemScore(b, save.classId) ? a : b;
  }
  return save.equipment[item.type];
}

const statText = (k: StatKey, v: number) => `+${fmtStat(k, v)}`;

export function TipBox({ color, children, width = 270 }: { color: string; children: ReactNode; width?: number | string }) {
  return (
    <div className="ui-panel p-3 flex flex-col gap-1.5" style={{ width, boxShadow: `inset 0 0 0 2px ${color}, 0 10px 30px rgba(0,0,0,.65)` }}>
      {children}
    </div>
  );
}

export function ItemTip({ item: given, hint, width }: { item: Item; hint?: string; width?: number | string }) {
  const save = useGame((s) => s.snap!.save);
  // pega a versão atual do item (upgrade feito com o balão aberto)
  const item = save.inventory.find((i) => i.id === given.id) ?? Object.values(save.equipment).find((i) => i?.id === given.id) ?? given;
  const equipped = Object.values(save.equipment).some((i) => i?.id === item.id);
  const usable = canUse(item, save.classId);
  const owners = itemClasses(item);
  const c = rarityColor(item.rarity);
  const mine = itemFinalStats(item);
  const cur = !equipped && usable ? equippedFor(item, save) : null;
  const theirs = cur ? itemFinalStats(cur) : {};
  // na comparação o item já herda os upgrades do que está em uso (é o que acontece ao equipar)
  const worn = asWorn(item, cur), wornStats = itemFinalStats(worn);
  const keys = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])] as StatKey[];
  const diffs = keys.map((k) => ({ k, d: +((wornStats[k] ?? 0) - (theirs[k] ?? 0)).toFixed(4) })).filter((x) => x.d !== 0);
  const power = itemScore(item, save.classId);
  const dPower = itemScore(worn, save.classId) - (cur ? itemScore(cur, save.classId) : 0);

  return (
    <TipBox color={c} width={width}>
      <div className="flex items-start justify-between gap-2">
        <div className="font-black text-[17px] leading-tight ui-shadow-text" style={{ color: c }}>
          {item.name}{item.upgrade > 0 && <span className="text-amber-300"> +{item.upgrade}</span>}
        </div>
        {equipped && <span className="text-[10px] font-black px-1.5 py-px rounded bg-cyan-500/20 text-cyan-300 shrink-0">EQUIPADO</span>}
      </div>
      <div className="text-[12px] font-bold" style={{ color: c }}>{RARITY_INFO[item.rarity].label}</div>
      <div className="flex justify-between text-[11px] text-[var(--ui-dim)] font-bold">
        <span>{SLOT_LABEL[item.type]} · {itemOrigin(item.itemLevel).text}</span>
        <span className="text-amber-200">⚡ Poder {power.toLocaleString('pt-BR')}</span>
      </div>
      <div className="h-px bg-white/10" />
      {Object.entries(mine).map(([k, v]) => {
        const roll = item.rolls?.[k as StatKey];
        const up = upgradeMult(k as StatKey, item.upgrade);
        const sc = (x: number) => (PCT_STATS.includes(k as StatKey) ? +(x * up).toFixed(4) : Math.round(x * up));
        const top = roll?.tier === 5;
        return (
          <div key={k} className="text-[13px] font-bold text-[var(--ui-text)] flex items-baseline gap-1.5">
            <span>◆ {statText(k as StatKey, v as number)} {STAT_LABEL[k as StatKey]}</span>
            {roll && (
              <span className={`text-[11px] font-black ${top ? 'text-amber-300' : 'text-[var(--ui-dim)]'}`} style={top ? { textShadow: '0 0 6px rgba(251,191,36,.7)' } : undefined}>
                [T{roll.tier}: {fmtStat(k as StatKey, sc(roll.min))}–{fmtStat(k as StatKey, sc(roll.max))}]{top ? ' ★' : ''}
              </span>
            )}
          </div>
        );
      })}
      {!usable && <div className="text-[12px] font-black text-red-300">✖ Só {owners?.map((o) => CLASS_LABEL_SHORT[o]).join('/')} pode usar</div>}
      {usable && !equipped && !canWear(item, save) && <div className="text-[12px] font-black text-red-300">🔒 Para usar, chegue a {stageLabel(equipStage(item))}</div>}
      {!equipped && usable && (
        <>
          <div className="h-px bg-white/10" />
          <div className="flex justify-between items-center">
            <span className="ui-label">{cur ? `vs. ${cur.name}${cur.upgrade ? ` +${cur.upgrade}` : ''}` : 'Espaço vazio — tudo é ganho'}</span>
            {dPower !== 0 && <span className={`text-[12px] font-black ${dPower > 0 ? 'text-emerald-300' : 'text-red-300'}`}>{dPower > 0 ? '+' : ''}{dPower.toLocaleString('pt-BR')} ⚡</span>}
          </div>
          {worn.upgrade > item.upgrade && <div className="text-[11px] text-amber-200">já contando o +{worn.upgrade}, que passa para ele ao equipar</div>}
          {diffs.length === 0 ? <div className="text-[12px] text-[var(--ui-dim)]">Sem diferença</div> : diffs.map(({ k, d }) => (
            <div key={k} className={`text-[12px] font-black ${d > 0 ? 'text-emerald-300' : 'text-red-300'}`}>
              {d > 0 ? '▲ +' : '▼ '}{fmtStat(k, d)} {STAT_LABEL[k]}
            </div>
          ))}
        </>
      )}
      {hint && <div className="text-[10px] text-[var(--ui-dim)] mt-0.5">{hint}</div>}
    </TipBox>
  );
}
