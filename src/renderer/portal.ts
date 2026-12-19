// =====================================================================
//  Portal de fim de fase (só visual): ao vencer, abre um portal na frente
//  do herói, ele entra, o portal fecha e a próxima fase começa com ele
//  saindo do outro lado. Cabe na pausa do modo Auto (AUTO_RESTART_DELAY);
//  com o Auto desligado o herói espera na frente do portal aberto.
// =====================================================================
import * as THREE from 'three';
import type { RunState } from '../types';

const FRAMES = 12;
const W = 72, H = 108;
/** tamanho no mundo (o herói tem ~2 de altura) */
const PW = 2.3, PH = 3.45;
/** distância do herói até o portal */
const AHEAD = 3;
// linha do tempo (s)
const OPEN = 0.35, WALK_AT = 0.2, WALK = 0.95, ENTER = 0.45, PETS = 0.35, CLOSE = 0.3;
const ARRIVE = 0.7;

type Palette = [string, string, string, string, string];
const STAGE: Palette = ['#1d1147', '#4c1d95', '#7c3aed', '#38bdf8', '#e0f2fe'];
const ACT: Palette = ['#4a1d05', '#b45309', '#f59e0b', '#fde047', '#fffbeb'];

const cache = new Map<Palette, THREE.Texture[]>();
/** Redemoinho em pixel art: 3 braços que giram um terço de volta por ciclo (emenda sem salto). */
function frames(pal: Palette): THREE.Texture[] {
  const hit = cache.get(pal);
  if (hit) return hit;
  const rgb = pal.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const out = Array.from({ length: FRAMES }, (_, f) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(W, H);
    const ph = (f / FRAMES) * Math.PI * 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      // blocos de 2x2: mesma cara de pixel art do resto
      const u = ((x & ~1) + 1 - W / 2) / (W / 2 - 3), v = ((y & ~1) + 1 - H / 2) / (H / 2 - 3);
      const ang = Math.atan2(v, u);
      const r = Math.hypot(u, v) / (1 + 0.035 * Math.sin(ang * 6 + ph));
      if (r > 1) continue;
      let k: number;
      if (r > 0.93) k = 2;
      else if (r > 0.84) k = 4;
      else if (r > 0.77) k = 3;
      else {
        const s = Math.sin(ang * 3 + r * 10 - ph);
        k = r < 0.16 ? 4 : r < 0.26 ? 3 : s > 0.72 ? 3 : s > 0.1 ? 2 : s > -0.6 ? 1 : 0;
      }
      const i = (y * W + x) * 4;
      img.data.set([...rgb[k], 255], i);
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  });
  cache.set(pal, out);
  return out;
}

let glowTex: THREE.Texture | null = null;
function glow(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.45, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return (glowTex = new THREE.CanvasTexture(c));
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k); };
/** abre passando um pouco do tamanho e volta */
const pop = (v: number) => { const k = clamp(v) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };

/** Como desenhar o herói e os pets neste quadro. */
export interface PortalPose {
  /** deslocamento do herói em x */
  dx: number;
  /** altura extra (é puxado para o meio do portal) */
  dy: number;
  /** 0..1: tamanho do herói / dos pets */
  hero: number;
  pets: number;
  walking: boolean;
  /** os pets correm para cá (x no mundo) */
  petsTo: number | null;
  /** segundos desde a vitória (o relógio da engine fica parado na pausa) */
  clock: number;
}
const REST: PortalPose = { dx: 0, dy: 0, hero: 1, pets: 1, walking: false, petsTo: null, clock: 0 };

export class Portal {
  private group = new THREE.Group();
  private swirl = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.03, fog: false }));
  private halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  private floor: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private pal: Palette = STAGE;
  private run: RunState | null = null;
  private last = performance.now() / 1000;
  /** tempo desde a vitória / desde que começou a entrar / desde que chegou (-1 = não está chegando) */
  private won = 0;
  private enter = 0;
  private arrive = -1;

  constructor(scene: THREE.Scene) {
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(1, 24),
      new THREE.MeshBasicMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = 0.05;
    this.swirl.position.y = this.halo.position.y = PH * 0.5;
    this.halo.renderOrder = -1;
    this.group.add(this.floor, this.halo, this.swirl);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** Avança a animação. `x`/`z` = posição do herói na engine. */
  update(run: RunState, auto: boolean, isActBoss: boolean, x: number, z: number): PortalPose {
    const now = performance.now() / 1000;
    const dt = Math.max(0, now - this.last); // tempo real: aba em segundo plano desenha poucos quadros
    this.last = now;
    if (run !== this.run) {
      // fase nova logo depois de uma vitória: o herói sai de um portal
      this.arrive = this.won > 0 && !run.arena ? 0 : -1;
      this.won = this.enter = 0;
      this.run = run;
      if (this.arrive === 0) this.group.position.set(x, 0, z - 0.25);
    }

    const won = !run.arena && (run.status === 'cleared' || (run.status === 'choosing' && this.won > 0));
    if (won) {
      if (this.won === 0) { this.pal = isActBoss ? ACT : STAGE; this.group.position.set(x + AHEAD, 0, z - 0.25); }
      this.won += dt;
      const there = this.won - WALK_AT - WALK;
      if (there > 0 && (auto || this.enter > 0)) this.enter += dt;
      const walk = clamp((this.won - WALK_AT) / WALK);
      const inside = smooth(this.enter / ENTER);
      const close = smooth((this.enter - ENTER - PETS) / CLOSE);
      this.draw(pop(this.won / OPEN) * (1 - close), 1 + Math.sin(inside * Math.PI) * 0.12, now);
      return {
        // para a um passo do portal; entrando, é puxado para o meio dele
        dx: walk * (AHEAD - 0.9) + inside * 0.9, dy: inside * PH * 0.42, hero: 1 - inside,
        pets: 1, walking: walk > 0 && walk < 1,
        petsTo: this.enter > ENTER * 0.4 ? x + AHEAD : null, clock: this.won,
      };
    }

    if (this.arrive >= 0) {
      this.arrive += dt;
      const k = this.arrive / ARRIVE;
      if (k >= 1) this.arrive = -1;
      const grow = smooth(k / 0.55);
      this.draw(1 - smooth((k - 0.35) / 0.65), 1, now);
      return { ...REST, hero: grow, pets: grow };
    }
    this.won = 0;
    this.group.visible = false;
    return REST;
  }

  private draw(open: number, pulse: number, now: number) {
    this.group.visible = open > 0.01;
    if (!this.group.visible) return;
    const f = frames(this.pal);
    this.swirl.material.map = f[Math.floor(now * 14) % FRAMES];
    const big = this.pal === ACT ? 1.18 : 1;
    const w = PW * open * pulse * big, h = PH * (0.35 + 0.65 * open) * pulse * big;
    this.swirl.scale.set(w, h, 1);
    this.swirl.position.y = this.halo.position.y = PH * 0.5 * big;
    this.halo.material.color.set(this.pal[2]);
    this.halo.material.opacity = (0.75 + Math.sin(now * 5) * 0.12) * open;
    this.halo.scale.set(w * 2.1, h * 1.6, 1);
    this.floor.material.color.set(this.pal[2]);
    this.floor.material.opacity = 0.8 * open;
    this.floor.scale.set(2.1 * open * big, 1.1 * open * big, 1);
  }

  dispose() {
    this.swirl.material.dispose(); this.halo.material.dispose();
    this.floor.material.dispose(); this.floor.geometry.dispose();
  }
}
