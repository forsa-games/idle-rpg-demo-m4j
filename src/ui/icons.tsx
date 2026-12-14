// Ícones SVG da interface (traço 1.8, estilo linha). Uso: <Icon name="bag" />
import type { SVGProps } from 'react';

const P: Record<string, string> = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  bag: 'M6 8h12l-1 12H7L6 8Zm3 0V6a3 3 0 0 1 6 0v2',
  anvil: 'M4 7h11a5 5 0 0 0 5 4v1h-6l1 4h2v3H7v-3h2l1-4H8A4 4 0 0 1 4 8V7Z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4Zm8 1h3v2a3 3 0 0 1-3 3M8 5H5v2a3 3 0 0 0 3 3m4 3v4m-4 3h8',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 2h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm6 12 .8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15Z',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  shield: 'M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6l-7-3Z',
  sword: 'M14 4h6v6L9 21l-3-3L17 7m-11 8 3 3m-5 1 2 2',
  skull: 'M12 3a8 8 0 0 0-8 8c0 2.6 1.3 4.4 3 5.5V20h10v-3.5c1.7-1.1 3-2.9 3-5.5a8 8 0 0 0-8-8Zm-3 8.5h.01M15 11.5h.01M10 20v-2m4 2v-2',
  crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v10m3-8.5c-.6-.9-1.8-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.3 0-2.5-.6-3-1.5',
  loop: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  close: 'M6 6l12 12M18 6 6 18',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  paw: 'M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm8 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm14 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-7 6c-2.5 0-4-1.5-4-3s1.8-4 4-4 4 2.5 4 4-1.5 3-4 3Z',
  swords: 'M4 4l9 9m-3 3 3-3M4 4v4l9 9M20 4l-9 9m3 3-3-3m9-9v4l-9 9M5 19l2-2m12 2-2-2',
  chat: 'M4 5h16v10H9l-5 4V5Zm4 4h8m-8 3h5',
  castle: 'M4 21V9h3V6h2v3h2V4h2v5h2V6h2v3h3v12h-6v-5a2 2 0 0 0-4 0v5H4Z',
  shirt: 'M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0Z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z',
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      <path d={P[name]} />
    </svg>
  );
}

/** Moeda de ouro ilustrada (cel-shaded, com contorno). */
export function CoinArt({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <circle cx="12" cy="12" r="10" fill="#f2b632" stroke="#3a2306" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="6.6" fill="#ffd45e" stroke="#b47a12" strokeWidth="1.2" />
      <path d="M6.5 8.5a7 7 0 0 1 6-4.2" stroke="#fff3c4" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M12 8.5v7M10 10.2h3.2a1.3 1.3 0 0 1 0 2.6h-2.4a1.3 1.3 0 0 0 0 2.6H14" stroke="#9a6406" strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Gema facetada ilustrada (cor da raridade). */
export function GemArt({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M7 3h10l5 6-10 12L2 9z" fill={color} stroke="#140d1c" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M2 9h20L12 21z" fill="#000" opacity=".22" />
      <path d="M7 3l2 6h6l2-6M9 9l3 12 3-12" stroke="#140d1c" strokeWidth="1" fill="none" opacity=".55" />
      <path d="M7.5 4.5L9 8.5H4.5z" fill="#fff" opacity=".75" />
    </svg>
  );
}
