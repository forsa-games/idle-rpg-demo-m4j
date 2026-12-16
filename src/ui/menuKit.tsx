// Peças de layout das telas de menu (janela central): painéis com cabeçalho, blocos de número e
// estados vazios. Cada tela monta a própria grade e usa a janela inteira (os painéis rolam sozinhos).
import { tipIf } from './Tooltip';
import type { CSSProperties, ReactNode } from 'react';
import { ArtIcon } from './artIcons';
import { CLASSES } from '../data/classes';
import { DEFAULT_SKIN } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';

/** Painel com cabeçalho (ícone pintado + título + ações à direita). `scroll` = o corpo rola sozinho. */
export function Panel({ title, icon, right, children, className = '', bodyClass = '', scroll = false, fill = false, accent, style }: {
  title?: ReactNode; icon?: string; right?: ReactNode; children: ReactNode; className?: string; bodyClass?: string;
  /** fill = o corpo ocupa a altura e NÃO rola (o conteúdo decide o que rola por dentro) */
  scroll?: boolean; fill?: boolean; accent?: string; style?: CSSProperties;
}) {
  return (
    <section className={`ui-pane flex flex-col ${scroll || fill ? 'min-h-0' : 'shrink-0'} ${className}`} style={{ ...(accent ? { ['--pane-accent' as string]: accent } : {}), ...style }}>
      {(title || right) && (
        <header className="ui-pane-head">
          {icon && <ArtIcon name={icon} size={22} />}
          {title && <h3 className="flex-1 min-w-0 truncate">{title}</h3>}
          {right && <div className="flex items-center gap-1.5 shrink-0">{right}</div>}
        </header>
      )}
      <div className={`ui-pane-body ${scroll ? 'flex-1 min-h-0 overflow-y-auto ui-scroll' : fill ? 'flex-1 min-h-0 flex flex-col' : ''} ${bodyClass}`}>{children}</div>
    </section>
  );
}

/** Número grande com rótulo (para resumos no topo das telas). */
export function StatTile({ icon, label, value, sub, color, title }: { icon?: string; label: ReactNode; value: ReactNode; sub?: ReactNode; color?: string; title?: string }) {
  return (
    <div className="ui-tile" {...tipIf(title)}>
      {icon && <ArtIcon name={icon} size={30} />}
      <div className="min-w-0">
        <div className="text-[10.5px] font-black uppercase tracking-wide text-[var(--ui-dim)] truncate">{label}</div>
        <div className="text-[18px] font-black tabular-nums leading-tight truncate" style={{ color }}>{value}</div>
        {sub && <div className="text-[11px] text-[var(--ui-dim)] leading-tight truncate">{sub}</div>}
      </div>
    </div>
  );
}

/** Linha "rótulo ........ valor". */
export function KV({ k, v, color }: { k: ReactNode; v: ReactNode; color?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[12.5px] py-[3px] border-b border-white/[0.05] last:border-0">
      <span className="text-[var(--ui-dim)]">{k}</span>
      <b className="tabular-nums" style={{ color }}>{v}</b>
    </div>
  );
}

/** Estado vazio ilustrado, com ação opcional (CTA). */
export function Empty({ icon = 'map', children, action }: { icon?: string; children: ReactNode; action?: { label: ReactNode; onClick: () => void } }) {
  return (
    <div className="h-full min-h-[120px] flex flex-col items-center justify-center gap-2 text-center text-[13px] text-[var(--ui-dim)] p-4">
      <div style={{ opacity: 0.55, filter: 'grayscale(.4)' }}><ArtIcon name={icon} size={48} /></div>
      <div className="max-w-[320px]">{children}</div>
      {action && <button className="ui-btn ui-btn-gold ui-btn-sm mt-1" onClick={action.onClick}>{action.label}</button>}
    </div>
  );
}

/** Item de checklist de requisito: ✔ cumprido · 🔒 falta (com o que falta à direita). */
export function Check({ ok, children, detail }: { ok: boolean; children: ReactNode; detail?: ReactNode }) {
  return (
    <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] font-bold ${ok ? 'bg-emerald-400/10 text-emerald-200' : 'bg-white/[0.04] text-[var(--ui-text)]'}`}>
      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${ok ? 'bg-emerald-400 text-[#06281a]' : 'bg-white/10 text-[var(--ui-dim)]'}`} aria-hidden>{ok ? '✓' : '🔒'}</span>
      <span className="flex-1 min-w-0 truncate">{children}</span>
      {detail && <span className="text-[12px] tabular-nums shrink-0 text-[var(--ui-dim)]">{detail}</span>}
    </div>
  );
}

/** Barra de progresso com rótulo opcional à direita. */
export function Meter({ value, max, color = '#f2c35b', label, height = 8 }: { value: number; max: number; color?: string; label?: ReactNode; height?: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="flex items-center gap-2" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <div className="flex-1 rounded-full bg-black/40 overflow-hidden" style={{ height }}>
        <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}aa, ${color})` }} />
      </div>
      {label && <span className="text-[11.5px] font-bold tabular-nums text-[var(--ui-dim)] shrink-0">{label}</span>}
    </div>
  );
}

/** Linha de recompensa: ícone + texto curto (valor em destaque). */
export function Reward({ icon, children, color = '#86efac' }: { icon: ReactNode; children: ReactNode; color?: string }) {
  return (
    <div className="flex items-center gap-2 text-[13px] py-1">
      <span className="w-6 flex justify-center shrink-0">{icon}</span>
      <span className="font-bold" style={{ color }}>{children}</span>
    </div>
  );
}

/** Abas internas (segmentos) de uma tela. */
export function SubTabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, ReactNode, string?, ReactNode?][]; label?: string }) {
  return (
    <div className="ui-subtabs" role="tablist" aria-label={label}>
      {items.map(([id, text, icon, badge]) => (
        <button key={id} role="tab" aria-selected={value === id} className={`relative ${value === id ? 'on' : ''}`} onClick={() => onChange(id)}>
          {icon && <ArtIcon name={icon} size={18} />}{text}
          {badge && <span className="ml-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10.5px] font-black leading-[18px] text-center bg-[var(--ui-red,#ef4444)] text-white tabular-nums">{badge}</span>}
        </button>
      ))}
    </div>
  );
}

/** Retrato do herói com a roupa, asas e aura atuais (fundo na cor da classe). */
export function HeroPortrait({ height = 190, width = 200 }: { height?: number; width?: number }) {
  const save = useGame((s) => s.snap!.save);
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const wings = activeCosmetic(save.wings, save)?.id ?? null;
  const aura = activeCosmetic(save.aura, save)?.id ?? null;
  return (
    <div className="rounded-xl flex items-end justify-center overflow-hidden border border-white/10 shrink-0"
      style={{ height, background: `radial-gradient(circle at 50% 62%, ${cls.color}55, #0d0912 72%)` }}>
      <img src={characterPreviewURL(save.classId, skin, wings, aura)} alt="" className="shrink-0 ui-float" style={{ width }} />
    </div>
  );
}
