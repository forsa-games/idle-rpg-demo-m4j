// Logos das formas de entrar (Google, Twitch, Kick) e um envelope para email.
// Traçados: Google "G" oficial de 4 cores; Twitch e Kick do Simple Icons (CC0).
import type { LoginMethod } from '../services/authShared';

const TWITCH = 'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z';
const KICK = 'M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z';

/** `onBrand`: versão de uma cor, para usar em cima do fundo da própria marca (botões). */
export function BrandIcon({ m, size = 22, onBrand = false }: { m: LoginMethod; size?: number; onBrand?: boolean }) {
  const box = { width: size, height: size, flex: 'none' } as const;
  if (m === 'google') {
    return (
      <svg viewBox="0 0 48 48" style={box} aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
    );
  }
  if (onBrand && m === 'twitch') return <svg viewBox="0 0 24 24" style={box} aria-hidden><path fill="#fff" d={TWITCH} /></svg>;
  if (onBrand && m === 'kick') return <svg viewBox="0 0 24 24" style={box} aria-hidden><path fill="#0b0b0b" d={KICK} /></svg>;
  if (m === 'twitch') {
    return (
      <svg viewBox="0 0 24 24" style={box} aria-hidden>
        {/* balão branco por dentro, contorno e "olhos" roxos por cima */}
        <path fill="#fff" d="M20.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
        <path fill="#9146FF" d={TWITCH} />
      </svg>
    );
  }
  if (m === 'kick') {
    return (
      <svg viewBox="0 0 24 24" style={box} aria-hidden>
        <rect width="24" height="24" rx="5" fill="#53FC18" />
        <path fill="#0b0b0b" transform="translate(3.6 3.6) scale(.7)" d={KICK} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" style={box} aria-hidden>
      <rect x="2" y="4.5" width="20" height="15" rx="2.5" fill="#f2c35b" />
      <path d="M3.5 6.5 12 13l8.5-6.5" fill="none" stroke="#2b1a03" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
