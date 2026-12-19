// =====================================================================
//  Sprites em pixel art (PixelLab) — src/assets/sprites/**.png
//  Carregados uma vez no início (preloadPixelSprites). Quando existe PNG para
//  um herói / corpo de monstro / chefe / prop, ele substitui o desenho por
//  código; o que não tem PNG continua no desenho antigo. O jogador escolhe o
//  estilo em Configurações (settings.pixelArt, padrão: ligado).
//  Convenções (ver CRIACOES.md): tudo olha para a DIREITA, pés na última linha;
//  monstros em cinza neutro (o jogo tinge pela cor do cenário).
// =====================================================================
import * as THREE from 'three';

const URLS = import.meta.glob('../assets/sprites/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const imgs = new Map<string, HTMLImageElement>();
const keyOf = (path: string) => path.replace(/^.*assets\/sprites\//, '').replace(/\.png$/, '');

/** Carrega todos os PNGs (são poucos e pequenos; no build vêm embutidos no index.html). */
export function preloadPixelSprites(): Promise<void> {
  return Promise.all(Object.entries(URLS).map(([path, url]) => new Promise<void>((res) => {
    const im = new Image();
    im.onload = () => { imgs.set(keyOf(path), im); res(); };
    im.onerror = () => res();
    im.src = url;
  }))).then(() => undefined);
}

let enabled = true;
/** Liga/desliga o estilo pixel art (Configurações). */
export function setPixelArt(on: boolean) { enabled = on; }
export const pixelArtOn = () => enabled && imgs.size > 0;

/** Quadros disponíveis de `<pasta>/<nome>_<anim>_<n>` (vazio se faltar algum). */
export function pxFrames(folder: string, name: string, anim: string, n: number): HTMLImageElement[] {
  const out: HTMLImageElement[] = [];
  for (let i = 0; i < n; i++) {
    const im = imgs.get(`${folder}/${name}_${anim}_${i}`);
    if (!im) return [];
    out.push(im);
  }
  return out;
}
export const pxImage = (key: string) => imgs.get(key) ?? null;

/** Altura do conteúdo (px opacos) da imagem — para casar a escala com o desenho antigo. */
const boxCache = new WeakMap<HTMLImageElement, { top: number; bottom: number; left: number; right: number }>();
export function contentBox(im: HTMLImageElement) {
  let b = boxCache.get(im);
  if (b) return b;
  const c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(im, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let top = c.height, bottom = 0, left = c.width, right = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] > 20) { top = Math.min(top, y); bottom = Math.max(bottom, y + 1); left = Math.min(left, x); right = Math.max(right, x + 1); }
  }
  b = top < bottom ? { top, bottom, left, right } : { top: 0, bottom: c.height, left: 0, right: c.width };
  boxCache.set(im, b);
  return b;
}

const hex = (h: string) => { const n = parseInt(h.replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/**
 * Canvas do quadro no tamanho nativo. `flip` espelha (olhar para a esquerda);
 * `tint` pinta o cinza neutro com a cor do monstro (sombra → cor escura, luz → cor clara, brilho quase branco).
 */
export function pxCanvas(im: HTMLImageElement, opts: { flip?: boolean; tint?: string } = {}) {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: !!opts.tint })!;
  ctx.imageSmoothingEnabled = false;
  if (opts.flip) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(im, 0, 0);
  if (opts.tint) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const [tr, tg, tb] = hex(opts.tint);
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (sat > 40) continue; // partes já coloridas (olhos, gemas) ficam como estão
      const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // l < 0,7: cor × luz (com um pouco de piso); acima: mistura para branco (brilhos)
      const k = Math.min(1, l / 0.7);
      const w = Math.max(0, (l - 0.7) / 0.3) * 0.6;
      d[i] = Math.round((tr * (0.18 + 0.82 * k)) * (1 - w) + 255 * w);
      d[i + 1] = Math.round((tg * (0.18 + 0.82 * k)) * (1 - w) + 255 * w);
      d[i + 2] = Math.round((tb * (0.18 + 0.82 * k)) * (1 - w) + 255 * w);
    }
    ctx.putImageData(data, 0, 0);
  }
  return c;
}

// ---------------------------------------------------------------------
//  Roupas no pixel art: todos os heróis usam a mesma paleta, então cada cor
//  do desenho pertence a um grupo (cabelo, roupa, detalhe…) e troca de cor
//  mantendo o claro/escuro original.
// ---------------------------------------------------------------------
const set = (s: string) => new Set(s.split(' ').map((h) => parseInt(h, 16)));
const STEEL = set('232234 272438 353241 4d4b5b 5b5869 656372 6d6e7e 93909f a7a6b9 b3b3c4');
const WINE = set('4d1e2d 712c36 773d43 5d2833 9a595d');
const GOLD = set('8c6226 9e6f2d 7c5620 6e4918 53330d bd7e3b f8ec82');
const HAIR = set('613d46 5a3542 402230 321c2e 291a26 20161c a9748a');
const MAGE_TRIM = set('f2c67c');
export interface HeroColors { hair: string; cloth: string; clothDark: string; trim: string; orb?: string }

export function recolorHero(c: HTMLCanvasElement, base: 'swordsman' | 'mage' | 'archer', pal: HeroColors) {
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, c.width, c.height), d = data.data;
  const W = c.width, headEnd = c.height * 0.52;
  /** `mid` = claridade do desenho que vira a cor cheia; acima dela clareia */
  const paint = (i: number, color: string, mid: number) => {
    const [r, g, b] = hex(color);
    const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    const k = 0.3 + 0.7 * Math.min(1, l / mid), w = Math.max(0, (l - mid) / (1 - mid)) * 0.65;
    d[i] = r * k * (1 - w) + 255 * w; d[i + 1] = g * k * (1 - w) + 255 * w; d[i + 2] = b * k * (1 - w) + 255 * w;
  };
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const x = (i / 4) % W, y = Math.floor(i / 4 / W);
    const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
    if (base === 'mage' && x > W * 0.68 && hi > 110 && d[i] > d[i + 2] + 40) paint(i, pal.orb ?? pal.trim, 0.62); // fogo do cajado
    else if (base !== 'mage' && HAIR.has(key)) paint(i, y < headEnd ? pal.hair : pal.clothDark, y < headEnd ? 0.3 : 0.24);
    else if (STEEL.has(key)) {
      // olhos (cinza dentro do rosto) ficam como estão
      const face = y > c.height * 0.3 && y < c.height * 0.47 && x > W * (base === 'archer' ? 0.46 : 0.4) && x < W * 0.64 && l255(d, i) > 70;
      if (!face) paint(i, pal.cloth, base === 'mage' ? 0.2 : 0.36);
    } else if (WINE.has(key)) paint(i, pal.clothDark, 0.3);
    else if (GOLD.has(key) || (base === 'mage' && (MAGE_TRIM.has(key) || (hi > 235 && lo < 150)))) paint(i, pal.trim, 0.6);
  }
  ctx.putImageData(data, 0, 0);
  return c;
}
const l255 = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/** Textura nítida (sem borrar os pixels). */
export function pxTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Corpos de monstro com PNG (o resto continua desenhado por código). */
export const PX_MONSTER_SHAPES = new Set(['slime', 'wolf', 'skeleton', 'golem', 'orc', 'bat', 'goblin']);
/** Chefes com arte própria (id do monstro → nome do arquivo em bosses/). */
export const PX_BOSSES: Record<string, string> = { b_floresta: 'forest_guardian' };
/** Props com PNG. */
export const PX_PROPS = new Set(['oak', 'pine', 'rock', 'bush']);
