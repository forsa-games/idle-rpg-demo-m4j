// Ícones ilustrados em SVG (estilo animação 2D cel-shaded) para os 14 tipos base de itens e skills.
import type { ReactNode } from 'react';
import { RARITY_INFO } from '../data/constants';
import type { BaseClassId, Rarity } from '../types';

const INK = '#150d20';

/** Paleta metálica/mágica sutil de destaque por raridade (sem apagar o material natural do item). */
function accentFor(rarity?: Rarity) {
  if (!rarity) return { gem: '#94a3b8', glow: '#cbd5e1', metal: '#cbd5e1', metalD: '#64748b' };
  const c = RARITY_INFO[rarity].color;
  switch (rarity) {
    case 'common': return { gem: '#d4d4d8', glow: '#f4f4f5', metal: '#cbd5e1', metalD: '#64748b' };
    case 'uncommon': return { gem: '#4ade80', glow: '#bbf7d0', metal: '#d1fae5', metalD: '#3f6212' };
    case 'rare': return { gem: c, glow: '#bae6fd', metal: '#93c5fd', metalD: '#1e40af' };
    case 'epic': return { gem: c, glow: '#f5d0fe', metal: '#d8b4fe', metalD: '#581c87' };
    case 'legendary': return { gem: '#fde047', glow: '#fef9c3', metal: '#fbbf24', metalD: '#92400e' };
    case 'mythic': return { gem: '#fb7185', glow: '#fecdd3', metal: '#fda4af', metalD: '#881337' };
    case 'divine': return { gem: '#a5f3fc', glow: '#ffffff', metal: '#ecfeff', metalD: '#0e7490' };
  }
}

export function slotBaseId(slotOrType: string, baseClass?: BaseClassId): string {
  switch (slotOrType) {
    case 'mainHand': return baseClass === 'mage' ? 'staff' : baseClass === 'archer' ? 'bow' : 'sword';
    case 'offHand': return baseClass === 'mage' ? 'tome' : baseClass === 'archer' ? 'quiver' : 'shield';
    case 'helmet': return 'helm';
    case 'shoulders': return 'pauldrons';
    case 'armor': return 'chest';
    case 'gloves': return 'gauntlets';
    case 'pants': return 'greaves';
    case 'boots': return 'boots';
    case 'amulet': return 'amulet';
    case 'ring1': case 'ring2': case 'ring': return 'ring';
    default: return slotOrType;
  }
}

/** Ilustração vetorial 2D cel-shaded de cada item base. */
export function ItemArt({ baseId, rarity, size = 32, className = '' }: { baseId: string; rarity?: Rarity; size?: number; className?: string }) {
  const a = accentFor(rarity);
  const strokeProps = { stroke: INK, strokeWidth: 2.3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let art: ReactNode;

  switch (baseId) {
    case 'sword':
      art = (
        <g {...strokeProps}>
          {/* lâmina diagonal cel-shaded */}
          <path d="M38 8 L41 7 L40 12 L20 32 L16 28 Z" fill={a.metal} />
          <path d="M38 8 L41 7 L19 29 L16 28 Z" fill={a.glow} stroke="none" opacity="0.6" />
          <path d="M23 31 L14 22 L12 24 L21 33 Z" fill="#f59e0b" />
          <path d="M16 32 L10 38 L12 40 L18 34 Z" fill="#7c2d12" />
          <circle cx="10" cy="39" r="3" fill={a.gem} />
        </g>
      );
      break;
    case 'staff':
      art = (
        <g {...strokeProps}>
          <path d="M11 41 L31 19" stroke="#7c2d12" strokeWidth="4.6" />
          <path d="M11 41 L31 19" stroke="#b45309" strokeWidth="2.2" />
          <path d="M28 16 C28 9 38 7 40 14 C42 21 34 25 29 21" fill="#d97706" />
          <circle cx="34" cy="14" r="5.5" fill={a.gem} />
          <circle cx="32.5" cy="12.5" r="2" fill={a.glow} stroke="none" />
        </g>
      );
      break;
    case 'bow':
      art = (
        <g {...strokeProps}>
          <line x1="15" y1="10" x2="15" y2="38" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M15 9 C32 9 36 18 36 24 C36 30 32 39 15 39 C26 34 29 29 29 24 C29 19 26 14 15 9 Z" fill="#b45309" />
          <rect x="28" y="21" width="6" height="6" rx="1.5" fill={a.gem} />
          <path d="M11 26 L38 20" stroke="#e2e8f0" strokeWidth="2" />
          <polygon points="41,19 35,17 36,23" fill={a.glow} />
        </g>
      );
      break;
    case 'shield':
      art = (
        <g {...strokeProps}>
          <path d="M11 11 L24 7 L37 11 L35 28 C34 35 24 41 24 41 C24 41 14 35 13 28 Z" fill={a.metalD} />
          <path d="M15 14 L24 11 L33 14 L31.5 27 C30.5 32 24 36.5 24 36.5 C24 36.5 17.5 32 16.5 27 Z" fill={a.metal} />
          <path d="M15 14 L24 11 L24 36.5 C24 36.5 17.5 32 16.5 27 Z" fill={a.glow} stroke="none" opacity="0.25" />
          <polygon points="24,17 28,23 24,29 20,23" fill={a.gem} />
        </g>
      );
      break;
    case 'tome':
      art = (
        <g {...strokeProps}>
          <rect x="12" y="9" width="25" height="31" rx="3" fill="#4c1d95" />
          <path d="M12 10 L17 10 L17 39 L12 39 Z" fill="#f59e0b" />
          <path d="M16 36 L35 36 L35 39 L16 39 Z" fill="#fef3c7" />
          <rect x="21" y="15" width="11" height="14" rx="2" fill={a.metalD} />
          <polygon points="26.5,18 30,22 26.5,26 23,22" fill={a.gem} />
        </g>
      );
      break;
    case 'quiver':
      art = (
        <g {...strokeProps}>
          <path d="M15 13 L21 10 M21 11 L27 8 M26 14 L32 11" stroke="#e2e8f0" strokeWidth="2" />
          <polygon points="15,13 13,8 19,10" fill={a.gem} />
          <polygon points="21,11 20,6 25,8" fill={a.glow} />
          <polygon points="26,14 26,8 31,11" fill={a.gem} />
          <path d="M15 16 L31 15 L28 39 C28 41 20 41 18 39 Z" fill="#92400e" />
          <path d="M15 16 L31 15 L30 21 L16 22 Z" fill="#d97706" />
          <line x1="17" y1="29" x2="29" y2="29" stroke={a.metal} strokeWidth="3" />
        </g>
      );
      break;
    case 'helm':
      art = (
        <g {...strokeProps}>
          <path d="M21 8 L27 8 L25 14 L23 14 Z" fill={a.gem} />
          <path d="M12 25 C12 15 17 11 24 11 C31 11 36 15 36 25 L36 37 L29 37 L27 29 L21 29 L19 37 L12 37 Z" fill={a.metal} />
          <path d="M14 23 C14 16 18 13 24 13 L24 27 L14 27 Z" fill={a.glow} stroke="none" opacity="0.3" />
          <path d="M16 23 L32 23 L30 27 L18 27 Z" fill="#1e1b4b" />
          <circle cx="24" cy="17" r="2.2" fill={a.gem} />
        </g>
      );
      break;
    case 'pauldrons':
      art = (
        <g {...strokeProps}>
          <path d="M7 28 C7 18 14 14 21 15 L21 28 C16 29 11 31 7 28 Z" fill={a.metal} />
          <path d="M41 28 C41 18 34 14 27 15 L27 28 C32 29 37 31 41 28 Z" fill={a.metal} />
          <path d="M9 32 C10 27 15 24 21 25 L20 33 Z" fill={a.metalD} />
          <path d="M39 32 C38 27 33 24 27 25 L28 33 Z" fill={a.metalD} />
          <circle cx="15" cy="21" r="2.5" fill={a.gem} />
          <circle cx="33" cy="21" r="2.5" fill={a.gem} />
        </g>
      );
      break;
    case 'chest':
      art = (
        <g {...strokeProps}>
          <path d="M14 11 L19 11 L24 15 L29 11 L34 11 L38 17 L34 22 L34 38 L14 38 L14 22 L10 17 Z" fill={a.metal} />
          <path d="M14 11 L19 11 L24 15 L24 38 L14 38 Z" fill={a.glow} stroke="none" opacity="0.22" />
          <path d="M14 31 L34 31 L34 35 L14 35 Z" fill="#7c2d12" />
          <polygon points="24,18 28,23 24,28 20,23" fill={a.gem} />
        </g>
      );
      break;
    case 'gauntlets':
      art = (
        <g {...strokeProps}>
          <path d="M14 21 C14 13 18 10 24 10 C30 10 33 13 33 19 L33 27 L14 27 Z" fill={a.metal} />
          <path d="M12 26 L35 26 L33 38 L15 38 Z" fill={a.metalD} />
          <line x1="19" y1="12" x2="19" y2="21" />
          <line x1="24" y1="11" x2="24" y2="21" />
          <line x1="29" y1="12" x2="29" y2="21" />
          <circle cx="24" cy="32" r="2.6" fill={a.gem} />
        </g>
      );
      break;
    case 'greaves':
      art = (
        <g {...strokeProps}>
          <path d="M14 11 L34 11 L36 38 L27 38 L24 22 L21 38 L12 38 Z" fill={a.metalD} />
          <rect x="14" y="11" width="20" height="5" fill="#7c2d12" />
          <rect x="22" y="11" width="4" height="5" fill={a.gem} />
          <path d="M14 25 L22 25 L21 31 L13 31 Z" fill={a.metal} />
          <path d="M26 25 L34 25 L35 31 L27 31 Z" fill={a.metal} />
        </g>
      );
      break;
    case 'boots':
      art = (
        <g {...strokeProps}>
          <path d="M14 11 L26 11 L26 28 L37 31 C39 32 39 37 36 37 L13 37 Z" fill="#7c2d12" />
          <path d="M13 11 L27 11 L27 17 L13 17 Z" fill={a.metal} />
          <path d="M26 28 L35 31 L35 35 L25 35 Z" fill={a.metalD} />
          <rect x="13" y="34" width="25" height="4" rx="1.5" fill="#292524" />
          <circle cx="20" cy="14" r="2" fill={a.gem} />
        </g>
      );
      break;
    case 'amulet':
      art = (
        <g {...strokeProps}>
          <path d="M15 11 C15 21 33 21 33 11" fill="none" stroke="#f59e0b" strokeWidth="2.8" />
          <polygon points="24,18 32,27 24,39 16,27" fill="#f59e0b" />
          <polygon points="24,22 28.5,27 24,34 19.5,27" fill={a.gem} />
          <circle cx="22.5" cy="25" r="1.5" fill={a.glow} stroke="none" />
        </g>
      );
      break;
    case 'ring':
      art = (
        <g {...strokeProps}>
          <circle cx="24" cy="27" r="11" fill="none" stroke="#b45309" strokeWidth="6.2" />
          <circle cx="24" cy="27" r="11" fill="none" stroke="#fbbf24" strokeWidth="3.5" />
          <polygon points="24,11 30,17 24,23 18,17" fill={a.gem} />
          <circle cx="22.5" cy="15.5" r="1.5" fill={a.glow} stroke="none" />
        </g>
      );
      break;
    default:
      art = <circle cx="24" cy="24" r="10" fill={a.metal} {...strokeProps} />;
  }

  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden>
      {art}
    </svg>
  );
}

/** Ícone SVG ilustrado das habilidades na SkillBar. */
export function SkillArt({ kind, color, size = 26 }: { kind: 'strike' | 'aoe' | 'buff'; color: string; size?: number }) {
  const strokeProps = { stroke: INK, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      {kind === 'strike' && (
        <g {...strokeProps}>
          <path d="M9 28 C16 14 27 9 33 10 C27 16 21 25 14 31 Z" fill={color} />
          <path d="M29 10 L35 6 L31 15 Z" fill="#ffffff" stroke="none" />
          <polygon points="27,22 30,27 35,28 29,31 28,36 25,31 20,29 25,27" fill="#fde047" />
        </g>
      )}
      {kind === 'aoe' && (
        <g {...strokeProps}>
          <circle cx="20" cy="20" r="13" fill="none" stroke={color} strokeWidth="3.5" strokeDasharray="16 6" />
          <circle cx="20" cy="20" r="7.5" fill={color} opacity="0.45" />
          <polygon points="20,8 23,17 32,20 23,23 20,32 17,23 8,20 17,17" fill="#fef08a" />
        </g>
      )}
      {kind === 'buff' && (
        <g {...strokeProps}>
          <path d="M20 6 C26 14 31 19 30 27 C29 33 25 36 20 36 C15 36 11 33 10 27 C9 20 14 14 20 6 Z" fill={color} />
          <path d="M20 15 C23 20 25 24 24 29 C23 32 21.5 34 20 34 C18.5 34 17 32 16 29 C15 24 17 20 20 15 Z" fill="#fef08a" stroke="none" />
        </g>
      )}
    </svg>
  );
}
