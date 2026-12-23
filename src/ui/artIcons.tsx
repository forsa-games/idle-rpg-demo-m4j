// =====================================================================
//  Ícones pintados (cel-shaded) da interface: contorno escuro grosso, cor base,
//  sombra em corte seco na metade de baixo e brilho no topo — o mesmo estilo
//  dos itens e personagens. Tudo em SVG (nítido em qualquer tamanho, sem PNG).
//  Uso: <ArtIcon name="bag" size={28} />  ·  <PerkArt id="vamp" />  ·  <SkillIcon id="fireball" color="#f97316" />
// =====================================================================
import { useId } from 'react';
import type { ReactNode } from 'react';

const K = '#1d1229'; // contorno

/** caminho de círculo (para usar como "parte" pintada) */
const circ = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ell = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

type Ctx = { shade: string; hl: string };
/** Uma parte pintada: base + sombra (corte seco) + brilho + contorno. */
function part(ctx: Ctx, d: string, fill: string, key: string | number, opts: { sw?: number; flat?: boolean } = {}) {
  return (
    <g key={key}>
      <path d={d} fill={fill} />
      {!opts.flat && <path d={d} fill={`url(#${ctx.shade})`} />}
      {!opts.flat && <path d={d} fill={`url(#${ctx.hl})`} />}
      <path d={d} fill="none" stroke={K} strokeWidth={opts.sw ?? 3} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}
/** traço com contorno (linha grossa colorida com borda escura) */
function line(d: string, color: string, w: number, key: string | number) {
  return (
    <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={K} strokeWidth={w + 3} />
      <path d={d} stroke={color} strokeWidth={w} />
    </g>
  );
}
/** brilho branco solto (sem contorno) */
const shine = (d: string, key: string | number, o = 0.75) => <path key={key} d={d} fill="#fff" opacity={o} />;
/** estrelinha de 4 pontas */
const spark = (x: number, y: number, r: number, color: string, key: string | number) =>
  <path key={key} d={`M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`} fill={color} stroke={K} strokeWidth={1.6} strokeLinejoin="round" />;

function Svg({ size, children, title }: { size: number; children: (ctx: Ctx) => ReactNode; title?: string }) {
  const id = useId().replace(/:/g, '');
  const ctx = { shade: `s${id}`, hl: `h${id}` };
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden={!title} role={title ? 'img' : undefined} style={{ flexShrink: 0, overflow: 'visible' }}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={ctx.shade} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0.56" stopColor="#000" stopOpacity="0" />
          <stop offset="0.56" stopColor="#000" stopOpacity="0.26" />
        </linearGradient>
        <linearGradient id={ctx.hl} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {children(ctx)}
    </svg>
  );
}

// ---------------------------------------------------------------------
//  Desenhos (grade 64×64)
// ---------------------------------------------------------------------
type Draw = (c: Ctx, color?: string) => ReactNode[];

const SWORD = (c: Ctx, blade = '#dfe6f2', grip = '#7a4a2a', guard = '#f2b632', k = 'sw'): ReactNode[] => [
  part(c, 'M44 8 54 10 52 20 26 46 18 38Z', blade, `${k}b`),
  shine('M45 12 50 12.5 30 33 28 31Z', `${k}s`, 0.6),
  part(c, 'M14 34 30 50 26 54 10 38Z', guard, `${k}g`),
  part(c, 'M15 47 8 54 10 56 17 49Z', grip, `${k}h`, { sw: 2.6 }),
  part(c, circ(8, 56, 4), guard, `${k}p`),
];

const DRAW: Record<string, Draw> = {
  // ---------------- menus ----------------
  train: (c) => [
    part(c, circ(24, 36, 20), '#e8e2d4', 'ta'),
    part(c, circ(24, 36, 13), '#e25555', 'tb'),
    part(c, circ(24, 36, 6), '#f4efe2', 'tc'),
    ...SWORD(c),
  ],
  bag: (c) => [
    part(c, 'M18 18c0-8 6-12 14-12s14 4 14 12', 'none', 'bs', { flat: true }),
    part(c, 'M12 24c0-6 4-9 9-9h22c5 0 9 3 9 9v28c0 4-3 6-6 6H18c-3 0-6-2-6-6Z', '#b0703a', 'bb'),
    part(c, 'M12 24c0-6 4-9 9-9h22c5 0 9 3 9 9v8c-6 4-14 5-20 5s-14-1-20-5Z', '#cf8a49', 'bf'),
    part(c, 'M26 30h12v10H26Z', '#f2c35b', 'bk', { sw: 2.6 }),
    part(c, 'M30 33h4v4h-4Z', '#6b4220', 'bh', { flat: true, sw: 2 }),
    part(c, 'M16 44h32v9H16Z', '#9a5f30', 'bp'),
  ],
  forge: (c) => [
    part(c, 'M6 22h36c0 7 6 11 16 11v5H40l3 8h6v8H14v-8h6l3-8H16C10 38 6 32 6 26Z', '#6d7586', 'fa'),
    shine('M9 24h30v3H10Z', 'fs', 0.45),
    part(c, 'M34 4 46 16 40 22 28 10Z', '#9aa3b3', 'fh'),
    part(c, 'M38 15 52 29 48 33 34 19Z', '#8a5a33', 'fg', { sw: 2.6 }),
    spark(14, 12, 6, '#ffd45e', 'f1'), spark(24, 6, 4, '#ff9a3c', 'f2'), spark(52, 44, 4, '#ffd45e', 'f3'),
  ],
  perks: (c) => [
    part(c, 'M32 4l8 16 18 3-13 12 3 18-16-9-16 9 3-18L6 23l18-3Z', '#f2b632', 'ps'),
    part(c, 'M32 20l8 7v10l-8 7-8-7V27Z', '#5ec8ff', 'pc'),
    shine('M28 26l4-3v8l-4 3Z', 'pl', 0.7),
  ],
  pets: (c) => [
    part(c, circ(32, 34, 26), '#2fb8a6', 'pb'),
    part(c, ell(32, 42, 11, 9), '#fbe3d0', 'p0'),
    part(c, ell(18, 28, 5, 6.5), '#fbe3d0', 'p1'),
    part(c, ell(27, 19, 5, 6.5), '#fbe3d0', 'p2'),
    part(c, ell(37, 19, 5, 6.5), '#fbe3d0', 'p3'),
    part(c, ell(46, 28, 5, 6.5), '#fbe3d0', 'p4'),
  ],
  class: (c) => [
    part(c, 'M32 4 54 12v18c0 14-9 24-22 30C19 54 10 44 10 30V12Z', '#f2b632', 'cs'),
    part(c, 'M32 11 48 17v13c0 10-6 18-16 23-10-5-16-13-16-23V17Z', '#3b6fd8', 'ci'),
    part(c, 'M32 18l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z', '#ffe9a8', 'cx', { sw: 2.4 }),
  ],
  arenas: (c) => [
    part(c, circ(32, 34, 17), '#c0392b', 'ah'),
    part(c, circ(32, 34, 7), '#f2b632', 'ab'),
    part(c, 'M8 6 14 4 46 36 40 42Z', '#dfe6f2', 'a1'),
    part(c, 'M56 6 50 4 18 36 24 42Z', '#dfe6f2', 'a2'),
    part(c, 'M36 40 46 50 42 54 32 44Z', '#f2b632', 'a3', { sw: 2.6 }),
    part(c, 'M28 40 18 50 22 54 32 44Z', '#f2b632', 'a4', { sw: 2.6 }),
    part(c, circ(48, 56, 4), '#7a4a2a', 'a5'), part(c, circ(16, 56, 4), '#7a4a2a', 'a6'),
  ],
  ranking: (c) => [
    part(c, 'M14 12H6v6c0 8 6 12 12 12M50 12h8v6c0 8-6 12-12 12', 'none', 'rh', { flat: true, sw: 4 }),
    part(c, 'M16 6h32v14c0 10-7 17-16 17S16 30 16 20Z', '#f2b632', 'rc'),
    shine('M20 9h5v14c0 3 1 6 3 8-4-1-8-5-8-10Z', 'rs', 0.55),
    part(c, 'M28 36h8v8h-8Z', '#d79a2b', 'rn'),
    part(c, 'M18 44h28l2 12H16Z', '#6b4220', 'rb'),
    part(c, 'M26 48h12v4H26Z', '#f2c35b', 'rp', { flat: true, sw: 2 }),
  ],
  guild: (c) => [
    part(c, 'M10 26h44v32H10Z', '#9aa3b3', 'gw'),
    part(c, 'M8 18h10v8H8ZM27 18h10v8H27ZM46 18h10v8H46Z', '#b7bfcc', 'gt'),
    part(c, 'M26 58V46a6 6 0 0 1 12 0v12Z', '#5a3a22', 'gd'),
    part(c, 'M31 4v14', 'none', 'gp', { flat: true, sw: 3 }),
    part(c, 'M32 5h18l-5 5 5 5H32Z', '#e25555', 'gf'),
    part(c, 'M14 34h6v6h-6ZM44 34h6v6h-6Z', '#2a2236', 'gwin', { flat: true, sw: 2 }),
  ],
  market: (c) => [
    // barraca com toldo listrado e moeda
    part(c, 'M12 28h40v30H12Z', '#8a5a34', 'mkb'),
    part(c, 'M8 42h48v8H8Z', '#b97a45', 'mkc'),
    part(c, 'M12 8h40l6 18H6Z', '#e25555', 'mkt'),
    part(c, 'M22 8h8l-2 18H17Z', '#f6ead2', 'mk1', { flat: true, sw: 2 }),
    part(c, 'M38 8h8l6 18H41Z', '#f6ead2', 'mk2', { flat: true, sw: 2 }),
    part(c, circ(32, 40, 8), '#f2c35b', 'mkg'),
  ],
  shop: (c) => [
    // sacola com um rubi
    part(c, 'M20 24v-6a12 12 0 0 1 24 0v6', 'none', 'shh', { flat: true, sw: 4 }),
    part(c, 'M10 22h44l4 36H6Z', '#8b5cf6', 'shb'),
    part(c, 'M24 32h16l7 8-15 15-15-15Z', '#f43f5e', 'shr'),
    shine('M25 34h6l-3 5h-7Z', 'shs', 0.6),
  ],
  ruby: (c) => [
    part(c, 'M18 10h28l14 17-28 30L4 27Z', '#f43f5e', 'rba'),
    part(c, 'M4 27h56M18 10l6 17 8 30 8-30 6-17', 'none', 'rbf', { flat: true, sw: 2 }),
    shine('M20 14h9l-3 9H12Z', 'rbs', 0.6),
  ],
  friends: (c) => [
    // dois amigos lado a lado (um atrás, um na frente) + coraçãozinho
    part(c, 'M30 58v-7c0-8 6-14 13-14s13 6 13 14v7Z', '#5ec8ff', 'fb2'),
    part(c, circ(43, 24, 8.5), '#f3c9a0', 'fh2'),
    part(c, 'M6 58v-7c0-9 7-16 16-16s16 7 16 16v7Z', '#f2b632', 'fb1'),
    part(c, circ(22, 22, 10), '#f6d2ad', 'fh1'),
    part(c, 'M50 6c3-3 8-1 8 3 0 4-5 7-8 9-3-2-8-5-8-9 0-4 5-6 8-3Z', '#e25555', 'fhe', { sw: 2.4 }),
  ],
  visual: (c) => [
    part(c, 'M22 6h20l14 8-6 12-6-3v35H20V23l-6 3-6-12Z', '#8b5cf6', 'vs'),
    part(c, 'M24 6c2 5 5 7 8 7s6-2 8-7', '#f2c35b', 'vc', { flat: true, sw: 2.6 }),
    part(c, 'M20 44h24v6H20Z', '#f2b632', 'vb'),
    spark(50, 44, 7, '#ffe9a8', 'v1'), spark(12, 40, 5, '#ffffff', 'v2'),
  ],
  settings: (c) => [
    part(c, 'M27 4h10l2 7 6 3 7-3 6 8-5 6v6l5 6-6 8-7-3-6 3-2 7H27l-2-7-6-3-7 3-6-8 5-6v-6L6 19l6-8 7 3 6-3Z', '#b7bfcc', 'sg'),
    part(c, circ(32, 32, 9), '#4a4458', 'sc'),
    shine('M16 17l5 2-3 3Z', 'ss', 0.6),
  ],
  // ---------------- recursos ----------------
  coin: (c) => [
    part(c, circ(34, 36, 22), '#c98a1c', 'cb'),
    part(c, circ(30, 30, 22), '#f2b632', 'ca'),
    part(c, circ(30, 30, 15), '#ffd45e', 'ci', { sw: 2.4 }),
    <path key="cs" d="M30 20v20M35 23.5c-1-1.6-3-2.5-5-2.5-3 0-5 1.5-5 3.7 0 5 10 2.6 10 7.6 0 2.2-2.2 3.7-5 3.7-2.2 0-4.2-1-5-2.5" fill="none" stroke="#9a6406" strokeWidth="2.6" strokeLinecap="round" />,
    shine('M14 26c2-7 8-11 14-12-5 3-9 7-11 13Z', 'csh', 0.7),
  ],
  gem: (c, col = '#5ec8ff') => [
    part(c, 'M18 8h28l12 16-26 34L6 24Z', col, 'ga'),
    part(c, 'M6 24h52L32 58Z', col, 'gb', { sw: 2.2 }),
    <path key="gl" d="M18 8l6 16h16l6-16M24 24l8 34 8-34" fill="none" stroke={K} strokeWidth="1.8" opacity=".6" />,
    shine('M20 11h8l-3 11h-9Z', 'gs', 0.65),
  ],
  core: (c) => [
    part(c, 'M32 4 52 16v24L32 60 12 40V16Z', '#4aa8ff', 'kc'),
    part(c, 'M32 4 52 16 32 26 12 16Z', '#9ad8ff', 'kt', { sw: 2.4 }),
    part(c, 'M32 26v34', 'none', 'kl', { flat: true, sw: 2 }),
    shine('M16 19l8 4v14l-8-4Z', 'ks', 0.45),
  ],
  power: (c) => [
    part(c, 'M36 4 12 36h16l-6 24 28-34H34l8-22Z', '#ffd23f', 'pw'),
    shine('M33 9 20 30h6Z', 'ps', 0.6),
  ],
  xp: (c) => [
    part(c, circ(32, 32, 26), '#7c5cff', 'xb'),
    part(c, 'M32 12l5.5 11.5 12.5 1.8-9 8.7 2.1 12.5L32 40.6l-11.1 5.9L23 34l-9-8.7 12.5-1.8Z', '#ffe066', 'xs'),
  ],
  skull: (c) => [
    part(c, 'M32 6C18 6 10 15 10 28c0 8 4 13 9 16v12h26V44c5-3 9-8 9-16C54 15 46 6 32 6Z', '#efe8da', 'ks'),
    part(c, ell(23, 30, 6, 7), '#2a1d33', 'k1', { flat: true }),
    part(c, ell(41, 30, 6, 7), '#2a1d33', 'k2', { flat: true }),
    part(c, 'M32 38l-3 6h6Z', '#2a1d33', 'kn', { flat: true, sw: 2 }),
    part(c, 'M26 50v6M32 50v6M38 50v6', 'none', 'kt', { flat: true, sw: 2.4 }),
  ],
  tower: (c) => [
    part(c, 'M20 22h24l4 36H16Z', '#9aa3b3', 'tb'),
    part(c, 'M14 10h8v5h6v-5h8v5h6v-5h8v14H14Z', '#b9c2d0', 'tt'),
    part(c, 'M26 58V46c0-8 12-8 12 0v12Z', '#6b4220', 'td'),
    part(c, 'M29 29h6v9h-6Z', '#7dd3fc', 'tw', { flat: true, sw: 2 }),
  ],
  codex: (c) => [
    part(c, 'M8 12c8-4 17-3 24 2v42c-7-5-16-6-24-2Z', '#efdcae', 'xl'),
    part(c, 'M56 12c-8-4-17-3-24 2v42c7-5 16-6 24-2Z', '#e3cb92', 'xr'),
    part(c, 'M38 24l8 3v7c0 5-4 8-8 10V24Z', '#c084fc', 'xs', { flat: true, sw: 2 }),
    line('M14 24h11M14 32h11M14 40h8', '#8a6a3a', 2.6, 'xt'),
  ],
  crown: (c) => [
    part(c, 'M6 20l12 12 14-20 14 20 12-12-6 32H12Z', '#f2b632', 'cr'),
    part(c, 'M12 46h40v8H12Z', '#d79a2b', 'cb'),
    part(c, circ(32, 34, 4), '#e25555', 'c1'), part(c, circ(19, 40, 3), '#5ec8ff', 'c2'), part(c, circ(45, 40, 3), '#5ec8ff', 'c3'),
    part(c, circ(6, 18, 3.5), '#f2b632', 'c4'), part(c, circ(32, 10, 3.5), '#f2b632', 'c5'), part(c, circ(58, 18, 3.5), '#f2b632', 'c6'),
  ],
  chest: (c) => [
    part(c, 'M8 30h48v26H8Z', '#a8632e', 'cb'),
    part(c, 'M8 30c0-12 8-20 24-20s24 8 24 20Z', '#c47a3c', 'cl'),
    part(c, 'M14 12v44M50 12v44', 'none', 'cs', { flat: true }),
    part(c, 'M12 28h40v4H12Z', '#f2b632', 'cg', { sw: 2.4 }),
    part(c, 'M27 26h10v12H27Z', '#f2c35b', 'ck'),
    part(c, circ(32, 32, 2), K, 'ch', { flat: true, sw: 1 }),
  ],
  map: (c) => [
    part(c, 'M6 12l16-6 20 6 16-6v46l-16 6-20-6-16 6Z', '#efdcae', 'mp'),
    part(c, 'M22 6v46M42 12v46', 'none', 'mf', { flat: true, sw: 2 }),
    <path key="mr" d="M12 44c6-4 10 2 16-4s8-10 14-8" fill="none" stroke="#b4553a" strokeWidth="2.6" strokeDasharray="4 4" strokeLinecap="round" />,
    line('M44 24l8 8M52 24l-8 8', '#e25555', 3, 'mx'),
  ],
  heart: (c) => [
    part(c, 'M32 56S6 40 6 22C6 12 13 6 21 6c5 0 9 3 11 7 2-4 6-7 11-7 8 0 15 6 15 16 0 18-26 34-26 34Z', '#ef4d5a', 'hh'),
    shine('M13 16c2-4 6-5 9-4-4 1-6 4-6 8Z', 'hs', 0.7),
  ],
  hourglass: (c) => [
    part(c, 'M12 4h40v7H12ZM12 53h40v7H12Z', '#8a5a33', 'hf'),
    part(c, 'M16 11h32c0 12-10 16-10 21s10 9 10 21H16c0-12 10-16 10-21S16 23 16 11Z', '#cfe9ff', 'hg'),
    part(c, 'M22 47c3-6 7-8 10-8s7 2 10 8Z', '#f2c35b', 'hs', { flat: true, sw: 2 }),
    part(c, 'M24 18h16c-2 4-6 6-8 8-2-2-6-4-8-8Z', '#f2c35b', 'ht', { flat: true, sw: 2 }),
  ],

  // ---------------- perks ----------------
  frenzy: (c) => [
    part(c, 'M32 4l6 14 14-8-4 15 14 3-12 9 9 12-15-2-2 15-10-11-10 11-2-15-15 2 9-12-12-9 14-3-4-15 14 8Z', '#fb6b2d', 'fz'),
    part(c, 'M32 20l3 8 8-3-3 8 7 3-8 3 2 8-9-4-9 4 2-8-8-3 7-3-3-8 8 3Z', '#ffd23f', 'fi', { sw: 2.2 }),
  ],
  vamp: (c) => [
    part(c, 'M32 4C24 18 14 28 14 40a18 18 0 0 0 36 0C50 28 40 18 32 4Z', '#d21f3c', 'vd'),
    shine('M22 36c0-6 4-12 8-17-2 6-4 12-3 18Z', 'vs', 0.55),
    part(c, 'M24 42l4 9 4-9M32 42l4 9 4-9', '#fff', 'vf', { flat: true, sw: 2 }),
  ],
  haste: (c) => DRAW.hourglass(c),
  bosshunter: (c) => [
    ...DRAW.crown(c),
    line('M32 6v8M32 54v6M4 34h6M54 34h6', '#ff5d5d', 2.6, 'bc'),
  ],
  bastion: (c) => [
    part(c, 'M10 6h44v24c0 14-10 24-22 30C20 54 10 44 10 30Z', '#7fb1ff', 'bs'),
    part(c, 'M18 14h28v16c0 9-6 16-14 20-8-4-14-11-14-20Z', '#3b6fd8', 'bi'),
    part(c, 'M28 18h8v12h8v8h-8v8h-8v-8h-8v-8h8Z', '#e6efff', 'bx', { sw: 2.2 }),
  ],
  journey: (c) => [
    part(c, circ(32, 32, 26), '#c89b5a', 'jo'),
    part(c, circ(32, 32, 20), '#f3e7c8', 'ji'),
    part(c, 'M32 12l6 20h-12Z', '#e25555', 'jn', { sw: 2.2 }),
    part(c, 'M32 52l-6-20h12Z', '#5a6476', 'js', { sw: 2.2 }),
    part(c, circ(32, 32, 3), '#f2b632', 'jc', { sw: 2 }),
  ],
  double: (c) => [
    ...SWORD(c, '#dfe6f2', '#7a4a2a', '#9aa3b3', 'd1').map((n, i) => <g key={`d1${i}`} transform="translate(-6 -2)">{n}</g>),
    ...SWORD(c, '#ffe9a8', '#7a4a2a', '#f2b632', 'd2').map((n, i) => <g key={`d2${i}`} transform="translate(6 4)">{n}</g>),
  ],
  bond: (c) => [
    ...DRAW.pets(c),
    part(c, 'M46 8c-3-3-8-1-8 3 0 5 8 9 8 9s8-4 8-9c0-4-5-6-8-3Z', '#ff6b8a', 'bh', { sw: 2.4 }),
  ],
  executor: (c) => [
    ...DRAW.skull(c),
    part(c, 'M40 4l18 6-14 14Z', '#9aa3b3', 'ea'),
    part(c, 'M44 20 22 50', 'none', 'eh', { flat: true, sw: 4 }),
  ],
  second: (c) => [
    part(c, 'M32 18c-6-10-26-14-28 2 8-2 14 2 16 8-6-2-12 0-14 6 8-2 14 2 20 6Z', '#fff4c8', 'w1'),
    part(c, 'M32 18c6-10 26-14 28 2-8-2-14 2-16 8 6-2 12 0 14 6-8-2-14 2-20 6Z', '#fff4c8', 'w2'),
    part(c, 'M32 58S16 48 16 37c0-6 4-10 9-10 3 0 6 2 7 5 1-3 4-5 7-5 5 0 9 4 9 10 0 11-16 21-16 21Z', '#ef4d5a', 'wh'),
    spark(32, 9, 5, '#ffe066', 'ws'),
  ],
  fortune: (c) => [
    part(c, 'M22 14h20l-4 8c10 4 16 14 16 22 0 9-8 14-22 14S10 53 10 44c0-8 6-18 16-22Z', '#c8913f', 'fb'),
    part(c, 'M20 10h24l-4 6H24Z', '#a8742e', 'ft', { sw: 2.4 }),
    part(c, circ(32, 42, 9), '#f2b632', 'fc', { sw: 2.4 }),
    <text key="fd" x="32" y="47" textAnchor="middle" fontSize="13" fontWeight="900" fill="#8a5a10">$</text>,
  ],
  wisdom: (c) => [
    part(c, 'M32 16C24 10 14 10 6 12v38c8-2 18-2 26 4 8-6 18-6 26-4V12c-8-2-18-2-26 4Z', '#f3e7c8', 'wb'),
    part(c, 'M6 50c8-2 18-2 26 4 8-6 18-6 26-4v6c-8-2-18-2-26 4-8-6-18-6-26-4Z', '#7c5cff', 'wc'),
    part(c, 'M32 16v38', 'none', 'wl', { flat: true, sw: 2.4 }),
    <path key="wt" d="M12 22h14M12 29h14M12 36h10M38 22h14M38 29h14M38 36h10" stroke="#a89a7a" strokeWidth="2" strokeLinecap="round" />,
  ],
  recycle: (c) => [
    line('M18 26a16 16 0 0 1 26-10', '#3ccf8e', 6, 'r1'),
    part(c, 'M40 8l10 10-14 2Z', '#3ccf8e', 'r1h', { sw: 2.4 }),
    line('M48 34a16 16 0 0 1-12 16', '#3ccf8e', 6, 'r2'),
    part(c, 'M42 56 30 50l12-8Z', '#3ccf8e', 'r2h', { sw: 2.4 }),
    line('M24 48a16 16 0 0 1-10-14', '#3ccf8e', 6, 'r3'),
    part(c, 'M6 36l10-10 4 14Z', '#3ccf8e', 'r3h', { sw: 2.4 }),
  ],
  chestPerk: (c) => DRAW.chest(c),
  luck: (c) => [
    part(c, 'M33 34c3 8 4 16 1 24', 'none', 'ls', { flat: true, sw: 3.4 }),
    part(c, 'M32 30c-8 2-16-2-16-9 0-5 5-7 9-5-1-5 3-9 8-7 2-4 7-3 7 2', '#3bb558', 'l1'),
    part(c, 'M32 30c-2-8 2-16 9-16 5 0 7 5 5 9 5-1 9 3 7 8 4 2 3 7-2 7', '#43c463', 'l2'),
    part(c, 'M32 32c2 8-2 16-9 16-5 0-7-5-5-9-5 1-9-3-7-8-4-2-3-7 2-7', '#43c463', 'l3'),
    part(c, 'M32 32c8-2 16 2 16 9 0 5-5 7-9 5 1 5-3 9-8 7-2 4-7 3-7-2', '#3bb558', 'l4'),
    shine('M20 18c3-2 6-1 7 1-3 0-5 0-7-1Z', 'lh', 0.6),
  ],
};

export type ArtIconName = keyof typeof DRAW;

/** Ícone pintado da interface (menus, recursos, perks). `color` pinta os desenhos que aceitam cor (gema). */
export function ArtIcon({ name, size = 26, title, color }: { name: string; size?: number; title?: string; color?: string }) {
  const draw = DRAW[name] ?? DRAW.core;
  return <Svg size={size} title={title}>{(c) => draw(c, color)}</Svg>;
}
export const CoinIcon = ({ size = 22 }: { size?: number }) => <ArtIcon name="coin" size={size} />;
export const GemIcon = ({ color, size = 18 }: { color: string; size?: number }) => <ArtIcon name="gem" color={color} size={size} />;

/** Ícone de perk pelo id (os perks antes usavam emoji). */
const PERK_ART: Record<string, string> = {
  frenzy: 'frenzy', vamp: 'vamp', haste: 'haste', bosshunter: 'bosshunter', bastion: 'bastion', journey: 'journey',
  double: 'double', bond: 'bond', executor: 'executor', second: 'second', fortune: 'fortune', wisdom: 'wisdom',
  recycle: 'recycle', chest: 'chestPerk', luck: 'luck',
};
export const hasPerkArt = (id: string) => id in PERK_ART;
export function PerkArt({ id, size = 26 }: { id: string; size?: number }) {
  return <ArtIcon name={PERK_ART[id] ?? 'perks'} size={size} />;
}

// ---------------------------------------------------------------------
//  Habilidades: um desenho por "motivo", pintado com a cor da habilidade
// ---------------------------------------------------------------------
const lighten = (hex: string, k: number) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

const SKILL_MOTIF: Record<string, string> = {
  bash: 'slash', holy: 'slash', hammer: 'hammer', judgment: 'kingsword', conquest: 'kingsword', divinewrath: 'sunsword',
  whirl: 'spin', quake: 'quake', cataclysm: 'quake', consecrate: 'sunburst', warcry: 'roar', ragnarok: 'flamesword',
  fireball: 'fireball', frostnova: 'snowflake', meteor: 'meteor', storm: 'lightning', comet: 'meteor', prism: 'prism',
  starfall: 'stars', rift: 'vortex', genesis: 'orb', voidstorm: 'vortex', supernova: 'sunburst', blackhole: 'blackhole',
  double: 'arrows2', rain: 'arrowrain', volley: 'arrowrain', shadowrain: 'arrowrain', snipe: 'crosshair',
  pierceshot: 'crosshair', deathmark: 'mark', frenzy: 'speed',
  soulreap: 'vortex', phantomvolley: 'arrowrain', eclipseshot: 'crosshair', darksun: 'sunburst',
};

const ARROW = (c: Ctx, x: number, y: number, ang: number, col: string, k: string, len = 30) => (
  <g key={k} transform={`translate(${x} ${y}) rotate(${ang})`}>
    {line(`M${-len / 2} 0H${len / 2 - 6}`, '#8a5a33', 3, `${k}l`)}
    {part(c, `M${len / 2} 0l-9-5v10Z`, '#dfe6f2', `${k}h`, { sw: 2.2 })}
    {part(c, `M${-len / 2} 0l-5-5h6l4 5-4 5h-6Z`, col, `${k}f`, { sw: 2 })}
  </g>
);

const MOTIF: Record<string, (c: Ctx, col: string) => ReactNode[]> = {
  slash: (c, col) => [
    part(c, 'M8 52C20 26 38 12 58 6 46 20 32 38 16 58Z', col, 'sl'),
    shine('M14 50C24 32 38 20 52 12 42 24 30 38 20 52Z', 'ss', 0.5),
    spark(46, 42, 8, '#fff7c2', 'sk'),
  ],
  hammer: (c, col) => [
    part(c, 'M30 30 38 38 16 60 8 52Z', '#8a5a33', 'hh'),
    part(c, 'M22 14 40 4 60 24 50 42Z', col, 'hb'),
    shine('M28 14 40 8 46 14 34 20Z', 'hs', 0.55),
    spark(10, 16, 7, '#fff7c2', 'hk'),
  ],
  kingsword: (c, col) => [
    ...SWORD(c, lighten(col, 0.65), '#7a4a2a', col, 'kg'),
    part(c, 'M40 6l4 6 4-6 4 6 4-6-2 12H42Z', '#f2b632', 'kc', { sw: 2 }),
  ],
  sunsword: (c, col) => [
    part(c, circ(40, 22, 18), lighten(col, 0.4), 'su', { flat: true }),
    ...SWORD(c, '#fffbe6', '#7a4a2a', col, 'ss'),
  ],
  spin: (c, col) => [
    line('M32 10a22 22 0 1 1-20 13', col, 6, 'sp1'),
    part(c, 'M8 16l10 2-6 9Z', col, 'sph', { sw: 2.2 }),
    line('M32 22a10 10 0 1 1-9 6', lighten(col, 0.5), 4, 'sp2'),
    spark(32, 32, 6, '#fff', 'spk'),
  ],
  quake: (c, col) => [
    part(c, 'M4 40h56v20H4Z', '#7a5a44', 'qg'),
    part(c, 'M30 40l-4 8 6 4-4 8h8l4-8-6-4 4-8Z', '#2a1d33', 'qc', { flat: true, sw: 2 }),
    part(c, 'M10 40l6-14 6 8 6-16 8 14 6-10 6 18Z', col, 'qr'),
    spark(50, 12, 6, '#ffe9a8', 'qk'),
  ],
  sunburst: (c, col) => [
    part(c, 'M32 2l6 16 16-8-8 16 16 6-16 6 8 16-16-8-6 16-6-16-16 8 8-16-16-6 16-6-8-16 16 8Z', col, 'sb'),
    part(c, circ(32, 32, 11), '#fff7c2', 'sc'),
  ],
  roar: (c, col) => [
    line('M40 18a20 20 0 0 1 0 28', col, 5, 'r1'),
    line('M48 10a30 30 0 0 1 0 44', lighten(col, 0.35), 4, 'r2'),
    part(c, 'M6 24h10l14-12v40L16 40H6Z', '#9aa3b3', 'rm'),
  ],
  flamesword: (c, col) => [
    part(c, 'M40 2c6 10 22 14 18 30-2 8-10 12-16 14 4-8 2-14-4-18 0 8-6 12-10 12 4-10 2-24 12-38Z', col, 'ff'),
    ...SWORD(c, '#dfe6f2', '#7a4a2a', '#f2b632', 'fs'),
  ],
  fireball: (c, col) => [
    part(c, 'M8 56C10 40 22 34 30 30 26 22 32 12 40 6 38 14 44 18 50 16 48 22 56 26 58 34 56 50 42 60 28 58 20 58 12 58 8 56Z', col, 'fb'),
    part(c, circ(34, 40, 10), '#ffd23f', 'fc'),
    shine('M28 36c2-3 5-4 8-3-3 1-5 3-6 6Z', 'fs', 0.7),
  ],
  snowflake: (c, col) => [
    line('M32 4v56M8 18l48 28M8 46l48-28', col, 5, 'sf'),
    line('M26 10l6 6 6-6M26 54l6-6 6 6M10 26l8 2-2 8M54 38l-8-2 2-8M10 38l8-2-2-8M54 26l-8 2 2 8', lighten(col, 0.4), 3, 'sb'),
    part(c, 'M32 24l7 8-7 8-7-8Z', '#fff', 'sc', { sw: 2 }),
  ],
  meteor: (c, col) => [
    line('M8 8 34 34', lighten(col, 0.55), 10, 'mt'),
    line('M16 4 36 24M4 18l22 20', lighten(col, 0.3), 4, 'mt2'),
    part(c, circ(42, 42, 16), col, 'mb'),
    part(c, circ(38, 38, 5), '#2a1d33', 'mc', { flat: true, sw: 2 }),
    part(c, circ(48, 48, 3), '#2a1d33', 'mc2', { flat: true, sw: 2 }),
  ],
  lightning: (c, col) => [
    part(c, 'M10 20c0-8 8-14 16-12 4-6 14-6 18 0 8-2 14 4 12 12H10Z', '#6c6a86', 'lc'),
    part(c, 'M34 22 22 42h10l-6 20 18-26H34l6-14Z', col, 'lb'),
    shine('M33 26 26 38h4Z', 'ls', 0.7),
  ],
  prism: (c, col) => [
    part(c, 'M32 6 54 52H10Z', lighten(col, 0.55), 'pp'),
    line('M2 30h20', '#fff', 3, 'pi'),
    line('M42 30l20-6', '#ff6b6b', 3, 'p1'), line('M43 34l20 2', '#ffd23f', 3, 'p2'), line('M44 38l18 10', '#5ec8ff', 3, 'p3'),
  ],
  stars: (_c, col) => [
    spark(20, 20, 14, col, 's1'), spark(44, 36, 12, lighten(col, 0.4), 's2'), spark(22, 48, 8, '#fff7c2', 's3'),
    line('M46 8 54 16', lighten(col, 0.6), 3, 'st'),
  ],
  vortex: (c, col) => [
    part(c, circ(32, 32, 26), col, 'vo'),
    line('M32 12a20 20 0 0 1 18 22a14 14 0 0 1-22 8a8 8 0 0 1 2-14a4 4 0 0 1 6 2', lighten(col, 0.55), 4, 'vs'),
  ],
  blackhole: (c, col) => [
    part(c, ell(32, 32, 28, 12), col, 'bd'),
    part(c, circ(32, 32, 12), '#0b0612', 'bh', { flat: true }),
    line('M8 32a24 10 0 0 0 48 0', lighten(col, 0.5), 3, 'br'),
  ],
  orb: (c, col) => [
    part(c, circ(32, 34, 22), col, 'ob'),
    part(c, 'M32 34c-2-10 4-18 14-18-2 10-8 16-14 18Z', '#7ee081', 'ol', { sw: 2.2 }),
    part(c, 'M32 34c0-8-6-14-14-14 2 8 8 13 14 14Z', '#5fd06c', 'ol2', { sw: 2.2 }),
    shine('M18 28c2-6 7-10 13-11-6 3-9 7-10 12Z', 'os', 0.6),
  ],
  arrows2: (c, col) => [ARROW(c, 30, 24, -20, col, 'a1', 40), ARROW(c, 34, 40, -20, col, 'a2', 40)],
  arrowrain: (c, col) => [
    ARROW(c, 16, 26, 70, col, 'a1', 30), ARROW(c, 32, 30, 70, col, 'a2', 34), ARROW(c, 48, 26, 70, col, 'a3', 30),
    part(c, 'M4 56h56v4H4Z', '#7a5a44', 'ag', { sw: 2 }),
  ],
  crosshair: (c, col) => [
    line(circ(32, 32, 20), col, 4, 'cr'),
    line('M32 4v16M32 44v16M4 32h16M44 32h16', col, 4, 'cl'),
    part(c, circ(32, 32, 6), col, 'cc'),
  ],
  mark: (c, col) => [
    part(c, circ(32, 32, 24), col, 'mb'),
    ...DRAW.skull(c).map((n, i) => <g key={`ms${i}`} transform="translate(12 12) scale(0.62)">{n}</g>),
  ],
  speed: (c, col) => [
    line('M4 20h18M2 32h16M4 44h18', lighten(col, 0.5), 3, 'sl'),
    ARROW(c, 38, 32, 0, col, 'sa', 40),
  ],
};

/** Ícone pintado da habilidade (pela id; cai num motivo genérico pelo tipo). */
export function SkillIcon({ id, color, kind, size = 30 }: { id: string; color: string; kind?: 'strike' | 'aoe' | 'buff'; size?: number }) {
  const motif = SKILL_MOTIF[id] ?? (kind === 'aoe' ? 'sunburst' : kind === 'buff' ? 'speed' : 'slash');
  return <Svg size={size}>{(c) => MOTIF[motif](c, color)}</Svg>;
}

/** Brasão da passiva (escudo com a cor da classe). */
export function PassiveIcon({ color, size = 30 }: { color: string; size?: number }) {
  return (
    <Svg size={size}>{(c) => [
      part(c, 'M32 4 54 12v18c0 14-9 24-22 30C19 54 10 44 10 30V12Z', '#f2b632', 'ps'),
      part(c, 'M32 11 48 17v13c0 10-6 18-16 23-10-5-16-13-16-23V17Z', color, 'pi'),
      ...DRAW.crown(c).map((n, i) => <g key={`pc${i}`} transform="translate(19 17) scale(0.4)">{n}</g>),
    ]}</Svg>
  );
}

/** Lista de todos os nomes (folha de teste). */
export const ART_ICON_NAMES = Object.keys(DRAW);
export const SKILL_IDS = Object.keys(SKILL_MOTIF);
