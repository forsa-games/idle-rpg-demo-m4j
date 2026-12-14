// =====================================================================
//  Animações das 36 habilidades.
//  Cada skill monta um grupo de objetos (sprites 2D estilizados + meshes de chão)
//  e devolve `update(u)` com u = 0..1 ao longo do ttl do evento.
//  Texturas vêm cacheadas de sprites.ts; geometrias são compartilhadas aqui.
//  Ao terminar, o SceneRenderer remove o grupo e descarta os MATERIAIS
//  (texturas e geometrias compartilhadas nunca são descartadas).
// =====================================================================
import * as THREE from 'three';
import type { FxEvent } from '../types';
import { seeded } from './pixel';
import { fxTexture, skillTexture, type SkillTexKind } from './sprites';

export interface SkillFx { obj: THREE.Group; update: (u: number) => void }

// ---------- geometrias compartilhadas (nunca descartadas) ----------
const GEO = {
  ring: new THREE.RingGeometry(0.82, 1, 40),
  thinRing: new THREE.RingGeometry(0.93, 1, 48),
  disc: new THREE.CircleGeometry(1, 32),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  plane: new THREE.PlaneGeometry(1, 1),
  torus: new THREE.TorusGeometry(0.75, 0.07, 8, 32),
};

// ---------- utilidades ----------
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** progresso local entre a e b */
const seg = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeIn = (t: number) => t * t;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function spr(tex: THREE.Texture, color = '#ffffff', w = 1, h = w): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  s.scale.set(w, h, 1);
  s.renderOrder = 16;
  return s;
}
const sk = (k: SkillTexKind, color = '#ffffff', w = 1, h = w) => spr(skillTexture(k), color, w, h);

/** Malha deitada no chão (anel, disco ou textura). */
function ground(geo: THREE.BufferGeometry, color: string, opacity = 0.9, map?: THREE.Texture): THREE.Mesh {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, map: map ?? null, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.07;
  m.renderOrder = 14;
  return m;
}
function glow(color: string, opacity = 0.5): THREE.Mesh {
  const m = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false }));
  m.renderOrder = 15;
  return m;
}
function setOpacity(o: THREE.Object3D, a: number) {
  const m = (o as THREE.Mesh).material as THREE.Material | undefined;
  if (m) { m.opacity = Math.max(0, a); o.visible = a > 0.01; }
}

/** Partículas que saem de um ponto (velocidade inicial + gravidade). */
interface Particle { s: THREE.Sprite; v: THREE.Vector3; size: number }
function burst(g: THREE.Group, n: number, make: () => THREE.Sprite, rnd: () => number, speed: number, up = 1): Particle[] {
  const out: Particle[] = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const sp = speed * (0.5 + rnd() * 0.7);
    const s = make();
    s.visible = false;
    g.add(s);
    out.push({ s, v: new THREE.Vector3(Math.cos(a) * sp, (0.6 + rnd()) * speed * up, Math.sin(a) * sp * 0.5), size: s.scale.x });
  }
  return out;
}
function updBurst(ps: Particle[], t: number, ox: number, oy: number, oz: number, gravity = 9) {
  for (const p of ps) {
    if (t <= 0 || t >= 1) { p.s.visible = false; continue; }
    p.s.visible = true;
    const tt = t * 0.6;
    p.s.position.set(ox + p.v.x * tt, Math.max(0.05, oy + p.v.y * tt - gravity * tt * tt * 0.5), oz + p.v.z * tt);
    p.s.scale.setScalar(p.size * (1 - t * 0.5));
    setOpacity(p.s, 1 - t);
  }
}

/** Ponto aleatório dentro de um raio (z achatado como a área do jogo). */
const inRadius = (rnd: () => number, r: number) => { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r; return [Math.cos(a) * d, Math.sin(a) * d * 0.5] as const; };

// ---------------------------------------------------------------------
//  Construtores por habilidade
// ---------------------------------------------------------------------
type Builder = (f: FxEvent, g: THREE.Group, rnd: () => number) => (u: number) => void;

const P = (f: FxEvent) => ({ ox: f.x, oz: f.z, tx: f.toX ?? f.x + 3, tz: f.toZ ?? f.z, r: f.radius ?? 2.5 });

/** Projétil reto da origem ao alvo (para skills de longe). */
function projectile(g: THREE.Group, s: THREE.Sprite, ox: number, oz: number, tx: number, tz: number, y = 1.15) {
  g.add(s);
  return (t: number) => {
    s.visible = t > 0 && t < 1;
    s.position.set(lerp(ox, tx, t), y, lerp(oz, tz, t));
  };
}

const BUILDERS: Record<string, Builder> = {
  // ================= ESPADACHIM =================
  bash: (f, g, rnd) => { // corte pesado dourado + faíscas
    const { tx, tz } = P(f);
    const arc = sk('arc', '#fbbf24', 2.6); g.add(arc);
    const arc2 = sk('arc', '#fff7d6', 2.0); g.add(arc2);
    const sparks = burst(g, 10, () => sk('spark', '#fde047', 0.45), rnd, 7);
    return (u) => {
      const a = seg(u, 0, 0.5);
      arc.position.set(tx - 0.3, 1.0, tz + 0.3); arc2.position.copy(arc.position);
      (arc.material as THREE.SpriteMaterial).rotation = lerp(0.9, -0.9, easeOut(a));
      (arc2.material as THREE.SpriteMaterial).rotation = lerp(0.8, -1.0, easeOut(a));
      arc.scale.setScalar(2.2 + a * 1.2); arc2.scale.setScalar(1.6 + a);
      setOpacity(arc, 1 - seg(u, 0.4, 0.8)); setOpacity(arc2, 1 - seg(u, 0.3, 0.6));
      updBurst(sparks, seg(u, 0.25, 1), tx, 1.0, tz);
    };
  },
  whirl: (f, g) => { // lâminas girando 360° ao redor do jogador
    const { ox, oz } = P(f);
    const r = (f.radius ?? 2.5) * 0.75;
    const blades = [0, 1, 2].map(() => sk('arc', '#e5e7eb', 1.6));
    blades.forEach((b) => g.add(b));
    const ring = ground(GEO.ring, '#e5e7eb', 0.8); g.add(ring);
    return (u) => {
      const ang = easeOut(u) * Math.PI * 2.4;
      blades.forEach((b, i) => {
        const a = ang + (i * Math.PI * 2) / 3;
        b.position.set(ox + Math.cos(a) * r, 0.9 + Math.sin(a * 2) * 0.1, oz + Math.sin(a) * r * 0.55);
        (b.material as THREE.SpriteMaterial).rotation = -a;
        setOpacity(b, 1 - seg(u, 0.7, 1));
      });
      ring.position.set(ox, 0.07, oz);
      ring.scale.setScalar(r * (0.6 + u * 0.6));
      setOpacity(ring, 0.7 * (1 - u));
    };
  },
  holy: (f, g, rnd) => { // feixe de luz descendo + brilho sagrado
    const { tx, tz } = P(f);
    const beam = sk('beam', '#fde68a', 1.1, 7); beam.center.set(0.5, 0); g.add(beam);
    const flash = glow('#fef9c3', 0.7); g.add(flash);
    const disc = ground(GEO.disc, '#fde68a', 0.5); g.add(disc);
    const motes = burst(g, 10, () => sk('mote', '#fef08a', 0.3), rnd, 4, 1.4);
    return (u) => {
      const d = easeIn(seg(u, 0, 0.35));
      beam.position.set(tx, lerp(7, 0, d), tz);
      beam.scale.set(lerp(0.6, 1.4, seg(u, 0.3, 0.5)) * (1 - seg(u, 0.75, 1) * 0.6), 7, 1);
      setOpacity(beam, 1 - seg(u, 0.7, 1));
      const h = seg(u, 0.3, 0.8);
      flash.position.set(tx, 0.8, tz); flash.scale.setScalar(0.2 + easeOut(h) * 1.4);
      setOpacity(flash, h > 0 ? 0.7 * (1 - h) : 0);
      disc.position.set(tx, 0.07, tz); disc.scale.setScalar(0.3 + easeOut(seg(u, 0.3, 1)) * 1.6);
      setOpacity(disc, 0.55 * (1 - seg(u, 0.4, 1)));
      updBurst(motes, seg(u, 0.35, 1), tx, 0.4, tz, 1);
    };
  },
  quake: (f, g, rnd) => { // ondas sísmicas + pedras subindo
    const { tx, tz, r } = P(f);
    const rings = [0, 1, 2].map(() => { const m = ground(GEO.ring, '#f97316', 0.85); g.add(m); return m; });
    const rocks = Array.from({ length: 9 }, () => { const [dx, dz] = inRadius(rnd, r * 0.9); const s = sk('rock', '#ffffff', 0.35 + rnd() * 0.3); g.add(s); return { s, dx, dz, t0: rnd() * 0.35, h: 1 + rnd() * 1.4 }; });
    return (u) => {
      rings.forEach((m, i) => {
        const t = seg(u, i * 0.18, i * 0.18 + 0.55);
        m.position.set(tx, 0.07, tz); m.scale.set(r * easeOut(t), r * easeOut(t) * 0.55, 1);
        setOpacity(m, t > 0 && t < 1 ? 0.85 * (1 - t) : 0);
      });
      for (const k of rocks) {
        const t = seg(u, k.t0, k.t0 + 0.55);
        k.s.visible = t > 0 && t < 1;
        k.s.position.set(tx + k.dx, Math.sin(t * Math.PI) * k.h, tz + k.dz);
        (k.s.material as THREE.SpriteMaterial).rotation = t * 4;
      }
    };
  },
  hammer: (f, g, rnd) => { // martelo dourado cai + onda de impacto
    const { tx, tz, r } = P(f);
    const ham = sk('hammer', '#ffffff', 1.4, 2.1); ham.center.set(0.5, 0); g.add(ham);
    const ring = ground(GEO.ring, '#fde047', 0.9); g.add(ring);
    const ring2 = ground(GEO.thinRing, '#ffffff', 0.9); g.add(ring2);
    const sparks = burst(g, 14, () => sk('spark', '#fde047', 0.5), rnd, 8);
    return (u) => {
      const fall = easeIn(seg(u, 0, 0.4));
      ham.position.set(tx, lerp(7, 0.1, fall), tz);
      (ham.material as THREE.SpriteMaterial).rotation = (1 - fall) * 0.6;
      setOpacity(ham, 1 - seg(u, 0.6, 0.85));
      const imp = seg(u, 0.4, 1);
      ring.position.set(tx, 0.07, tz); ring.scale.set(r * easeOut(imp), r * easeOut(imp) * 0.55, 1);
      ring2.position.set(tx, 0.08, tz); ring2.scale.set(r * 1.2 * easeOut(seg(u, 0.45, 1)), r * 0.65 * easeOut(seg(u, 0.45, 1)), 1);
      setOpacity(ring, imp > 0 ? 0.9 * (1 - imp) : 0); setOpacity(ring2, imp > 0 ? 0.7 * (1 - imp) : 0);
      updBurst(sparks, imp, tx, 0.3, tz);
    };
  },
  consecrate: (f, g, rnd) => { // selo sagrado pulsando no chão
    const { tx, tz, r } = P(f);
    const rune = ground(GEO.plane, '#fde047', 0.95, skillTexture('rune')); g.add(rune);
    const rune2 = ground(GEO.plane, '#ffffff', 0.5, skillTexture('rune')); g.add(rune2);
    const motes = Array.from({ length: 14 }, () => { const [dx, dz] = inRadius(rnd, r * 0.9); const s = sk('mote', '#fef08a', 0.3); g.add(s); return { s, dx, dz, t0: rnd() * 0.6 }; });
    return (u) => {
      const open = easeOut(seg(u, 0, 0.25));
      const pulse = 1 + Math.sin(u * Math.PI * 6) * 0.04;
      rune.position.set(tx, 0.07, tz); rune.rotation.z = u * 1.5;
      rune.scale.set(r * 2 * open * pulse, r * 2 * open * pulse * 0.55, 1);
      rune2.position.set(tx, 0.08, tz); rune2.rotation.z = -u * 2;
      rune2.scale.set(r * 1.3 * open, r * 1.3 * open * 0.55, 1);
      setOpacity(rune, 0.95 * (1 - seg(u, 0.75, 1))); setOpacity(rune2, (0.4 + Math.sin(u * 20) * 0.2) * (1 - seg(u, 0.7, 1)));
      for (const m of motes) {
        const t = seg(u, m.t0, m.t0 + 0.4);
        m.s.visible = t > 0 && t < 1;
        m.s.position.set(tx + m.dx, 0.2 + t * 2, tz + m.dz);
        setOpacity(m.s, 1 - t);
      }
    };
  },
  judgment: (f, g, rnd) => { // espada gigante cai + explosão dourada
    const { tx, tz, r } = P(f);
    const sword = sk('bigsword', '#ffffff', 1.6, 5); sword.center.set(0.5, 0); g.add(sword);
    const boom = glow('#fde047', 0.8); g.add(boom);
    const ring = ground(GEO.ring, '#fbbf24', 0.9); g.add(ring);
    const sparks = burst(g, 18, () => sk('spark', '#fef08a', 0.55), rnd, 10);
    return (u) => {
      const fall = easeIn(seg(u, 0, 0.38));
      sword.position.set(tx, lerp(10, -0.6, fall), tz);
      setOpacity(sword, 1 - seg(u, 0.55, 0.85));
      const ex = seg(u, 0.38, 0.95);
      boom.position.set(tx, 0.9, tz); boom.scale.setScalar(0.3 + easeOut(ex) * 2.4);
      setOpacity(boom, ex > 0 ? 0.75 * (1 - ex) : 0);
      ring.position.set(tx, 0.07, tz); ring.scale.set(r * 1.3 * easeOut(ex), r * 0.7 * easeOut(ex), 1);
      setOpacity(ring, ex > 0 ? 0.9 * (1 - ex) : 0);
      updBurst(sparks, ex, tx, 0.6, tz);
    };
  },
  cataclysm: (f, g, rnd) => { // erupção de lava com várias ondas
    const { tx, tz, r } = P(f);
    const rings = [0, 1, 2].map((i) => { const m = ground(GEO.ring, i % 2 ? '#fde047' : '#ea580c', 0.9); g.add(m); return m; });
    const lava = ground(GEO.disc, '#7c2d12', 0.6); g.add(lava);
    const flames = Array.from({ length: 12 }, () => { const [dx, dz] = inRadius(rnd, r * 0.85); const s = sk('flame', '#ffffff', 0.7, 0.95); s.center.set(0.5, 0); g.add(s); return { s, dx, dz, t0: rnd() * 0.5 }; });
    return (u) => {
      lava.position.set(tx, 0.06, tz); lava.scale.set(r * easeOut(seg(u, 0, 0.3)), r * 0.55 * easeOut(seg(u, 0, 0.3)), 1);
      setOpacity(lava, 0.6 * (1 - seg(u, 0.7, 1)));
      rings.forEach((m, i) => {
        const t = seg(u, i * 0.22, i * 0.22 + 0.5);
        m.position.set(tx, 0.08, tz); m.scale.set(r * easeOut(t), r * 0.55 * easeOut(t), 1);
        setOpacity(m, t > 0 && t < 1 ? 0.9 * (1 - t) : 0);
      });
      for (const fl of flames) {
        const t = seg(u, fl.t0, fl.t0 + 0.45);
        fl.s.visible = t > 0 && t < 1;
        fl.s.position.set(tx + fl.dx, 0, tz + fl.dz);
        fl.s.scale.set(0.7, 0.95 * Math.sin(t * Math.PI) * 2.2, 1);
      }
    };
  },

  // ================= MAGO =================
  fireball: (f, g, rnd) => { // esfera de fogo viaja + explode
    const { ox, oz, tx, tz } = P(f);
    const ball = sk('fireball', '#ffffff', 0.8);
    const fly = projectile(g, ball, ox, oz, tx, tz);
    const trail = Array.from({ length: 6 }, () => { const s = sk('flame', '#ffffff', 0.35, 0.45); g.add(s); return s; });
    const boom = glow('#f97316', 0.8); g.add(boom);
    const flames = burst(g, 10, () => sk('flame', '#ffffff', 0.5, 0.65), rnd, 6);
    return (u) => {
      const t = easeIn(seg(u, 0, 0.45));
      fly(t >= 1 ? 1 : t); ball.visible = u < 0.45;
      (ball.material as THREE.SpriteMaterial).rotation = u * 12;
      trail.forEach((s, i) => {
        const tt = Math.max(0, t - (i + 1) * 0.05);
        s.visible = u < 0.45 && tt > 0;
        s.position.set(lerp(ox, tx, tt), 1.15 + Math.sin(i + u * 30) * 0.05, lerp(oz, tz, tt));
        setOpacity(s, 0.8 - i * 0.12);
      });
      const ex = seg(u, 0.45, 1);
      boom.position.set(tx, 1, tz); boom.scale.setScalar(0.3 + easeOut(ex) * 1.8);
      setOpacity(boom, ex > 0 ? 0.8 * (1 - ex) : 0);
      updBurst(flames, ex, tx, 1, tz, 4);
    };
  },
  frostnova: (f, g) => { // anel de espinhos de gelo explodindo para fora
    const { tx, tz, r } = P(f);
    const N = 12;
    const shards = Array.from({ length: N }, () => { const s = sk('shard', '#ffffff', 0.45, 1.0); s.center.set(0.5, 0); g.add(s); return s; });
    const ring = ground(GEO.ring, '#a5f3fc', 0.9); g.add(ring);
    const frost = ground(GEO.disc, '#e0f2fe', 0.35); g.add(frost);
    return (u) => {
      const t = easeOut(seg(u, 0, 0.5));
      shards.forEach((s, i) => {
        const a = (i / N) * Math.PI * 2;
        const d = r * t * 0.9;
        s.position.set(tx + Math.cos(a) * d, 0, tz + Math.sin(a) * d * 0.55);
        s.scale.set(0.45, 1.0 * Math.sin(seg(u, 0, 0.9) * Math.PI) * 1.3 + 0.01, 1);
        (s.material as THREE.SpriteMaterial).rotation = -Math.cos(a) * 0.5;
      });
      ring.position.set(tx, 0.07, tz); ring.scale.set(r * t, r * t * 0.55, 1); setOpacity(ring, 0.9 * (1 - u));
      frost.position.set(tx, 0.06, tz); frost.scale.set(r * t, r * t * 0.55, 1); setOpacity(frost, 0.35 * (1 - seg(u, 0.5, 1)));
    };
  },
  meteor: (f, g, rnd) => { // meteoro na diagonal + explosão
    const { tx, tz, r } = P(f);
    const met = sk('meteor', '#ffffff', 1.8); g.add(met);
    const trail = Array.from({ length: 5 }, () => { const s = sk('flame', '#ffffff', 0.7, 0.9); g.add(s); return s; });
    const boom = glow('#f97316', 0.85); g.add(boom);
    const ring = ground(GEO.ring, '#ef4444', 0.9); g.add(ring);
    const rocks = burst(g, 10, () => sk('rock', '#ffffff', 0.35), rnd, 8);
    const flames = burst(g, 8, () => sk('flame', '#ffffff', 0.6, 0.8), rnd, 5);
    return (u) => {
      const t = easeIn(seg(u, 0, 0.45));
      const sx = tx + 5, sy = 10;
      met.visible = u < 0.45;
      met.position.set(lerp(sx, tx, t), lerp(sy, 0.6, t), tz);
      trail.forEach((s, i) => {
        const tt = Math.max(0, t - (i + 1) * 0.06);
        s.visible = u < 0.45;
        s.position.set(lerp(sx, tx, tt), lerp(sy, 0.6, tt), tz);
        setOpacity(s, 0.9 - i * 0.15);
      });
      const ex = seg(u, 0.45, 1);
      boom.position.set(tx, 0.8, tz); boom.scale.setScalar(0.4 + easeOut(ex) * r * 0.9);
      setOpacity(boom, ex > 0 ? 0.8 * (1 - ex) : 0);
      ring.position.set(tx, 0.07, tz); ring.scale.set(r * easeOut(ex), r * 0.55 * easeOut(ex), 1);
      setOpacity(ring, ex > 0 ? 0.9 * (1 - ex) : 0);
      updBurst(rocks, ex, tx, 0.5, tz); updBurst(flames, ex, tx, 0.6, tz, 3);
    };
  },
  storm: (f, g, rnd) => { // vários raios em pontos aleatórios da área
    const { tx, tz, r } = P(f);
    const bolts = Array.from({ length: 7 }, (_, i) => {
      const [dx, dz] = inRadius(rnd, r * 0.9);
      const s = sk('bolt', '#a855f7', 1.3, 4.5); s.center.set(0.5, 0); g.add(s);
      const fl = ground(GEO.disc, '#e9d5ff', 0.8); g.add(fl);
      return { s, fl, dx, dz, t0: i * 0.1 + rnd() * 0.05, flip: rnd() > 0.5 };
    });
    const ring = ground(GEO.thinRing, '#c084fc', 0.6); g.add(ring);
    return (u) => {
      ring.position.set(tx, 0.07, tz); ring.scale.set(r, r * 0.55, 1); setOpacity(ring, 0.5 * Math.sin(u * Math.PI));
      for (const b of bolts) {
        const t = seg(u, b.t0, b.t0 + 0.22);
        const on = t > 0 && t < 1;
        b.s.visible = on;
        b.s.position.set(tx + b.dx, 0, tz + b.dz);
        b.s.scale.set((b.flip ? -1.3 : 1.3) * (1 - t * 0.4), 4.5, 1);
        setOpacity(b.s, on ? (Math.floor(t * 8) % 2 ? 0.6 : 1) : 0);
        b.fl.position.set(tx + b.dx, 0.07, tz + b.dz); b.fl.scale.set(0.6 + t * 0.6, (0.6 + t * 0.6) * 0.55, 1);
        setOpacity(b.fl, on ? 0.8 * (1 - t) : 0);
      }
    };
  },
  comet: (f, g, rnd) => { // cometa azul com rastro + explosão gelada
    const { tx, tz, r } = P(f);
    const com = sk('comet', '#ffffff', 2.6, 1.1); g.add(com);
    const boom = glow('#7dd3fc', 0.85); g.add(boom);
    const ring = ground(GEO.ring, '#38bdf8', 0.9); g.add(ring);
    const shards = burst(g, 12, () => sk('shard', '#ffffff', 0.3, 0.65), rnd, 7);
    return (u) => {
      const t = easeIn(seg(u, 0, 0.45));
      const sx = tx - 6, sy = 9;
      com.visible = u < 0.45;
      com.position.set(lerp(sx, tx, t), lerp(sy, 0.7, t), tz);
      (com.material as THREE.SpriteMaterial).rotation = -Math.atan2(sy - 0.7, tx - sx);
      const ex = seg(u, 0.45, 1);
      boom.position.set(tx, 0.8, tz); boom.scale.setScalar(0.4 + easeOut(ex) * r * 0.8);
      setOpacity(boom, ex > 0 ? 0.8 * (1 - ex) : 0);
      ring.position.set(tx, 0.07, tz); ring.scale.set(r * easeOut(ex), r * 0.55 * easeOut(ex), 1);
      setOpacity(ring, ex > 0 ? 0.9 * (1 - ex) : 0);
      updBurst(shards, ex, tx, 0.6, tz);
    };
  },
  prism: (f, g) => { // orbes multicoloridos girando e estourando
    const { tx, tz, r } = P(f);
    const COLORS = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6'];
    const orbs = COLORS.map((c) => { const s = spr(fxTexture('orb'), c, 0.55); g.add(s); return s; });
    const pops = COLORS.map((c) => { const m = glow(c, 0.7); g.add(m); return m; });
    const beams = COLORS.map((c) => { const s = sk('beam', c, 0.25, 2.2); s.center.set(0.5, 0); g.add(s); return s; });
    return (u) => {
      const spin = u * Math.PI * 4;
      const rad = r * (0.35 + 0.5 * Math.sin(seg(u, 0, 0.7) * Math.PI * 0.5));
      orbs.forEach((s, i) => {
        const a = spin + (i / COLORS.length) * Math.PI * 2;
        const x = tx + Math.cos(a) * rad, z = tz + Math.sin(a) * rad * 0.55;
        s.visible = u < 0.72;
        s.position.set(x, 1 + Math.sin(a * 2) * 0.25, z);
        beams[i].position.set(x, 0, z); setOpacity(beams[i], u < 0.72 ? 0.45 : 0);
        const pt = seg(u, 0.72 + i * 0.02, 0.98);
        pops[i].position.set(x, 1, z); pops[i].scale.setScalar(0.2 + easeOut(pt) * 0.9);
        setOpacity(pops[i], pt > 0 ? 0.75 * (1 - pt) : 0);
      });
    };
  },
  starfall: (f, g, rnd) => { // estrelas caem e implodem no centro
    const { tx, tz, r } = P(f);
    const stars = Array.from({ length: 7 }, (_, i) => {
      const [dx, dz] = inRadius(rnd, r);
      const s = sk('star', '#ffffff', 0.7); g.add(s);
      return { s, dx, dz, t0: i * 0.06 };
    });
    const core = glow('#a78bfa', 0.8); g.add(core);
    const halo = ground(GEO.ring, '#c4b5fd', 0.9); g.add(halo);
    return (u) => {
      for (const st of stars) {
        const t = easeIn(seg(u, st.t0, st.t0 + 0.4));
        const pull = seg(u, 0.5, 0.75);
        st.s.visible = t > 0 && u < 0.78;
        st.s.position.set(tx + st.dx * (1 - pull), lerp(8, 0.8, t), tz + st.dz * (1 - pull));
        (st.s.material as THREE.SpriteMaterial).rotation = u * 10;
      }
      // implosão: cresce, depois colapsa num ponto brilhante
      const im = seg(u, 0.45, 0.8), fl = seg(u, 0.8, 1);
      core.position.set(tx, 0.9, tz);
      core.scale.setScalar(fl > 0 ? 0.2 + easeOut(fl) * r * 0.9 : r * 0.7 * (1 - easeIn(im)) + 0.15);
      setOpacity(core, fl > 0 ? 0.8 * (1 - fl) : im > 0 ? 0.6 : 0);
      halo.position.set(tx, 0.07, tz); halo.scale.set(r * (1 - easeIn(im) * 0.8) + r * easeOut(fl), (r * (1 - easeIn(im) * 0.8) + r * easeOut(fl)) * 0.55, 1);
      setOpacity(halo, u > 0.2 ? 0.8 * (1 - fl) : 0);
    };
  },
  rift: (f, g, rnd) => { // fenda roxa no chão + descargas subindo
    const { tx, tz, r } = P(f);
    const portal = ground(GEO.plane, '#ffffff', 0.95, skillTexture('portal')); g.add(portal);
    const sparks = Array.from({ length: 8 }, () => { const [dx, dz] = inRadius(rnd, r * 0.6); const s = sk('bolt', '#d8b4fe', 0.5, 2.4); s.center.set(0.5, 0); g.add(s); return { s, dx, dz, t0: 0.15 + rnd() * 0.5 }; });
    const motes = burst(g, 12, () => sk('mote', '#e9d5ff', 0.3), rnd, 3, 2);
    return (u) => {
      const open = easeOut(seg(u, 0, 0.3)) * (1 - easeIn(seg(u, 0.8, 1)));
      portal.position.set(tx, 0.07, tz); portal.rotation.z = u * 4;
      portal.scale.set(r * 1.6 * open, r * 0.9 * open, 1);
      for (const b of sparks) {
        const t = seg(u, b.t0, b.t0 + 0.25);
        b.s.visible = t > 0 && t < 1;
        b.s.position.set(tx + b.dx, t * 1.5, tz + b.dz);
        setOpacity(b.s, 1 - t);
      }
      updBurst(motes, seg(u, 0.2, 1), tx, 0.2, tz, 0);
    };
  },

  // ================= ARQUEIRO =================
  double: (f, g) => { // duas flechas seguidas com rastro verde
    const { ox, oz, tx, tz } = P(f);
    const arrows = [0, 1].map(() => {
      const a = spr(fxTexture('arrow'), '#a3e635', 1.7, 0.6); g.add(a);
      const tr = [0, 1, 2].map((i) => { const s = spr(fxTexture('arrow'), '#65a30d', 1.6 - i * 0.3, 0.45); g.add(s); return s; });
      return { a, tr };
    });
    const hits = [0, 1].map(() => { const s = sk('spark', '#a3e635', 0.7); g.add(s); return s; });
    return (u) => {
      arrows.forEach(({ a, tr }, k) => {
        const t = seg(u, k * 0.25, k * 0.25 + 0.4);
        const fly = t > 0 && t < 1;
        a.visible = fly; a.position.set(lerp(ox, tx, t), 1.15 + k * 0.15, lerp(oz, tz, t));
        tr.forEach((s, i) => { const tt = Math.max(0, t - (i + 1) * 0.08); s.visible = fly && tt > 0; s.position.set(lerp(ox, tx, tt), 1.15 + k * 0.15, lerp(oz, tz, tt)); setOpacity(s, 0.6 - i * 0.18); });
        const h = seg(u, k * 0.25 + 0.4, k * 0.25 + 0.6);
        hits[k].position.set(tx, 1.15 + k * 0.15, tz); hits[k].scale.setScalar(0.3 + h); setOpacity(hits[k], h > 0 ? 1 - h : 0);
      });
    };
  },
  rain: (f, g, rnd) => { // flechas caindo espalhadas na área
    const { tx, tz, r } = P(f);
    const arrows = Array.from({ length: 12 }, () => { const [dx, dz] = inRadius(rnd, r); const s = sk('arrowDown', '#84cc16', 0.5, 1.45); s.center.set(0.5, 0); g.add(s); return { s, dx, dz, t0: rnd() * 0.5 }; });
    const ring = ground(GEO.thinRing, '#84cc16', 0.6); g.add(ring);
    const puffs = arrows.map(() => { const m = ground(GEO.disc, '#a3e635', 0.6); g.add(m); return m; });
    return (u) => {
      ring.position.set(tx, 0.07, tz); ring.scale.set(r, r * 0.55, 1); setOpacity(ring, 0.5 * Math.sin(u * Math.PI));
      arrows.forEach((a, i) => {
        const t = easeIn(seg(u, a.t0, a.t0 + 0.3));
        a.s.visible = t > 0 && t < 1;
        a.s.position.set(tx + a.dx + (1 - t) * 0.8, lerp(7, 0, t), tz + a.dz);
        const h = seg(u, a.t0 + 0.3, a.t0 + 0.45);
        puffs[i].position.set(tx + a.dx, 0.07, tz + a.dz); puffs[i].scale.set(0.15 + h * 0.4, (0.15 + h * 0.4) * 0.55, 1);
        setOpacity(puffs[i], h > 0 && h < 1 ? 0.6 * (1 - h) : 0);
      });
    };
  },
  snipe: (f, g) => { // flecha dourada veloz + rastro + flash crítico
    const { ox, oz, tx, tz } = P(f);
    const arrow = spr(fxTexture('arrow'), '#facc15', 1.8, 0.65); g.add(arrow);
    const trail = sk('beam', '#fde68a', 0.25, 1); trail.center.set(0.5, 0); g.add(trail);
    const star = sk('spark', '#fef08a', 1); g.add(star);
    const flash = glow('#fef9c3', 0.8); g.add(flash);
    return (u) => {
      const t = easeOut(seg(u, 0, 0.3));
      arrow.visible = u < 0.3; arrow.position.set(lerp(ox, tx, t), 1.15, lerp(oz, tz, t));
      // rastro: feixe deitado da origem até a flecha (textura vertical girada)
      const len = Math.max(0.01, (lerp(ox, tx, t) - ox));
      trail.position.set(ox, 1.15, oz); trail.scale.set(0.25, len, 1);
      (trail.material as THREE.SpriteMaterial).rotation = -Math.PI / 2;
      setOpacity(trail, 0.8 * (1 - seg(u, 0.3, 0.8)));
      const h = seg(u, 0.3, 1);
      star.position.set(tx, 1.15, tz); star.scale.setScalar(0.5 + easeOut(h) * 2); (star.material as THREE.SpriteMaterial).rotation = h * 2;
      setOpacity(star, h > 0 ? 1 - h : 0);
      flash.position.set(tx, 1.15, tz); flash.scale.setScalar(0.2 + easeOut(h) * 0.9); setOpacity(flash, h > 0 ? 0.8 * (1 - h) : 0);
    };
  },
  frenzy: (f, g, rnd) => { // linhas de vento + aura pulsante ao redor do jogador
    const { ox, oz } = P(f);
    const streaks = Array.from({ length: 10 }, () => { const a = rnd() * Math.PI * 2; const s = sk('wind', '#fda4af', 0.18, 1.1); g.add(s); return { s, a, t0: rnd() * 0.5, d: 0.6 + rnd() * 0.5 }; });
    const tor = new THREE.Mesh(GEO.torus, new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
    tor.rotation.x = Math.PI / 2; tor.renderOrder = 15; g.add(tor);
    const tor2 = tor.clone(); tor2.material = (tor.material as THREE.MeshBasicMaterial).clone(); g.add(tor2);
    return (u) => {
      for (const st of streaks) {
        const t = seg(u, st.t0, st.t0 + 0.4);
        st.s.visible = t > 0 && t < 1;
        st.s.position.set(ox + Math.cos(st.a) * st.d, 0.2 + t * 2.2, oz + Math.sin(st.a) * st.d * 0.5);
        setOpacity(st.s, 1 - t);
      }
      const p1 = (u * 2) % 1, p2 = (u * 2 + 0.5) % 1;
      tor.position.set(ox, 0.2 + p1 * 1.6, oz); tor.scale.setScalar(1 + p1 * 0.4); setOpacity(tor, 0.8 * (1 - p1) * (1 - seg(u, 0.8, 1)));
      tor2.position.set(ox, 0.2 + p2 * 1.6, oz); tor2.scale.setScalar(1 + p2 * 0.4); setOpacity(tor2, 0.8 * (1 - p2) * (1 - seg(u, 0.8, 1)));
    };
  },
  pierceshot: (f, g, rnd) => { // lança de energia com rastro longo + impacto forte
    const { ox, oz, tx, tz, r } = P(f);
    const lance = sk('lance', '#facc15', 2.2, 0.6); g.add(lance);
    const trail = Array.from({ length: 6 }, (_, i) => { const s = sk('lance', '#facc15', 1.9 - i * 0.2, 0.35); g.add(s); return s; });
    const ring = ground(GEO.ring, '#fde047', 0.9); g.add(ring);
    const sparks = burst(g, 12, () => sk('spark', '#fef08a', 0.45), rnd, 7);
    return (u) => {
      const t = easeIn(seg(u, 0, 0.35));
      lance.visible = u < 0.35; lance.position.set(lerp(ox, tx, t), 1.15, lerp(oz, tz, t));
      trail.forEach((s, i) => { const tt = Math.max(0, t - (i + 1) * 0.06); s.visible = u < 0.4 && tt > 0; s.position.set(lerp(ox, tx, tt), 1.15, lerp(oz, tz, tt)); setOpacity(s, 0.6 - i * 0.09); });
      const h = seg(u, 0.35, 1);
      ring.position.set(tx, 0.07, tz); ring.scale.set(r * 0.6 * easeOut(h) + 0.2, (r * 0.6 * easeOut(h) + 0.2) * 0.55, 1);
      setOpacity(ring, h > 0 ? 0.9 * (1 - h) : 0);
      updBurst(sparks, h, tx, 1.1, tz);
    };
  },
  volley: (f, g, rnd) => { // chuva concentrada de flechas rápidas
    const { tx, tz, r } = P(f);
    const arrows = Array.from({ length: 18 }, () => { const [dx, dz] = inRadius(rnd, r * 0.75); const s = sk('arrowDown', '#65a30d', 0.42, 1.2); s.center.set(0.5, 0); g.add(s); return { s, dx, dz, t0: rnd() * 0.45 }; });
    const ring = ground(GEO.ring, '#84cc16', 0.7); g.add(ring);
    return (u) => {
      ring.position.set(tx, 0.07, tz); const k = 0.4 + 0.6 * easeOut(seg(u, 0, 0.3)); ring.scale.set(r * 0.75 * k, r * 0.4 * k, 1);
      setOpacity(ring, 0.6 * (1 - seg(u, 0.7, 1)));
      for (const a of arrows) {
        const t = easeIn(seg(u, a.t0, a.t0 + 0.2));
        a.s.visible = t > 0 && t < 1;
        a.s.position.set(tx + a.dx + (1 - t) * 1.2, lerp(6, 0, t), tz + a.dz);
        (a.s.material as THREE.SpriteMaterial).rotation = 0.2;
      }
    };
  },
  deathmark: (f, g) => { // sigilo carmesim sobre o alvo + corte letal em X
    const { tx, tz } = P(f);
    const sigil = sk('sigil', '#ffffff', 1.4); g.add(sigil);
    const x1 = sk('arc', '#f43f5e', 2.4), x2 = sk('arc', '#f43f5e', 2.4); g.add(x1, x2);
    const flash = glow('#be123c', 0.7); g.add(flash);
    return (u) => {
      const a = easeOut(seg(u, 0, 0.45));
      sigil.position.set(tx, 2.6 - a * 0.3, tz);
      sigil.scale.setScalar(0.3 + a * 1.1 + Math.sin(u * 30) * 0.04);
      (sigil.material as THREE.SpriteMaterial).rotation = u * 3;
      setOpacity(sigil, 1 - seg(u, 0.55, 0.75));
      const c = seg(u, 0.5, 0.75);
      x1.position.set(tx, 1, tz); x2.position.set(tx, 1, tz);
      (x1.material as THREE.SpriteMaterial).rotation = Math.PI / 4 + lerp(0.8, 0, c);
      (x2.material as THREE.SpriteMaterial).rotation = Math.PI * 1.25 - lerp(0.8, 0, c);
      setOpacity(x1, c > 0 ? 1 - seg(u, 0.75, 1) : 0); setOpacity(x2, c > 0 ? 1 - seg(u, 0.75, 1) : 0);
      const h = seg(u, 0.55, 1);
      flash.position.set(tx, 1, tz); flash.scale.setScalar(0.2 + easeOut(h) * 1.2); setOpacity(flash, h > 0 ? 0.7 * (1 - h) : 0);
    };
  },
  shadowrain: (f, g, rnd) => { // lâminas sombrias roxas caindo
    const { tx, tz, r } = P(f);
    const blades = Array.from({ length: 13 }, () => { const [dx, dz] = inRadius(rnd, r); const s = sk('blade', '#ffffff', 0.55, 1.45); s.center.set(0.5, 0); g.add(s); return { s, dx, dz, t0: rnd() * 0.5 }; });
    const puffs = blades.map(() => { const m = ground(GEO.disc, '#4c1d95', 0.7); g.add(m); return m; });
    const mist = ground(GEO.disc, '#2e1065', 0.4); g.add(mist);
    return (u) => {
      mist.position.set(tx, 0.06, tz); mist.scale.set(r * easeOut(seg(u, 0, 0.3)), r * 0.55 * easeOut(seg(u, 0, 0.3)), 1);
      setOpacity(mist, 0.4 * (1 - seg(u, 0.7, 1)));
      blades.forEach((b, i) => {
        const t = easeIn(seg(u, b.t0, b.t0 + 0.28));
        b.s.visible = t > 0 && t < 1;
        b.s.position.set(tx + b.dx, lerp(7, 0, t), tz + b.dz);
        const h = seg(u, b.t0 + 0.28, b.t0 + 0.45);
        puffs[i].position.set(tx + b.dx, 0.08, tz + b.dz); puffs[i].scale.set(0.15 + h * 0.5, (0.15 + h * 0.5) * 0.55, 1);
        setOpacity(puffs[i], h > 0 && h < 1 ? 0.7 * (1 - h) : 0);
      });
    };
  },

  // ================= ESPADACHIM T4 / T5 =================
  conquest: (f, g, rnd) => { // espada imperial dourada + estandarte de corte
    const { tx, tz } = P(f);
    const sword = sk('bigsword', '#f59e0b', 2.8); g.add(sword);
    const slash = sk('arc', '#fef08a', 2.7); g.add(slash);
    const rune = ground(GEO.plane, '#fbbf24', 0.9, skillTexture('rune')); rune.position.set(tx, 0.06, tz); g.add(rune);
    const ring = ground(GEO.ring, '#f97316', 0.9); ring.position.set(tx, 0.07, tz); g.add(ring);
    const sparks = burst(g, 14, () => sk('spark', '#fde047', 0.45), rnd, 8, 1.2);
    return (u) => {
      const drop = easeIn(seg(u, 0, 0.28));
      sword.position.set(tx, lerp(5.2, 1.1, drop), tz);
      sword.visible = u < 0.85;
      setOpacity(sword, 1 - seg(u, 0.55, 0.85));
      const sw = seg(u, 0.22, 0.6);
      slash.position.set(tx, 1.0, tz);
      (slash.material as THREE.SpriteMaterial).rotation = lerp(1.1, -1.1, easeOut(sw));
      slash.scale.setScalar(1.8 + sw * 1.8);
      setOpacity(slash, sw > 0 ? 1 - seg(u, 0.4, 0.7) : 0);
      const imp = easeOut(seg(u, 0.25, 0.95));
      rune.scale.setScalar(0.6 + imp * 2.4); rune.rotation.z = u * 1.4;
      setOpacity(rune, (1 - imp) * 0.85);
      ring.scale.setScalar(0.4 + imp * 2.9);
      setOpacity(ring, 1 - imp);
      updBurst(sparks, seg(u, 0.26, 1), tx, 0.7, tz);
    };
  },
  warcry: (f, g, rnd) => { // rugido dourado de guerra irradiando em ondas
    const { ox, oz, r } = P(f);
    const col = f.color || '#f59e0b';
    const pillar = sk('beam', '#fef08a', 2.4, 6.5); pillar.position.set(ox, 2.8, oz); g.add(pillar);
    const core = glow(col, 0.45); core.position.set(ox, 1.0, oz); g.add(core);
    const rings = [0, 0.16, 0.32].map((d, idx) => {
      const m = ground(GEO.ring, idx === 1 ? '#fef08a' : col, 0.9);
      m.position.set(ox, 0.07 + idx * 0.01, oz); g.add(m);
      return { m, d };
    });
    const sparks = burst(g, 16, () => sk('star', '#fde047', 0.4), rnd, 7.5, 1.3);
    return (u) => {
      pillar.scale.set(2.2 - u * 0.8, 4.5 + u * 3.5, 1);
      setOpacity(pillar, Math.sin(seg(u, 0, 0.75) * Math.PI) * 0.85);
      core.scale.setScalar(0.8 + easeOut(seg(u, 0, 0.4)) * 1.6);
      setOpacity(core, (1 - u) * 0.45);
      rings.forEach(({ m, d }) => {
        const t = easeOut(seg(u, d, d + 0.65));
        m.scale.setScalar(0.4 + t * r);
        setOpacity(m, t > 0 && t < 1 ? 0.9 * (1 - t) : 0);
      });
      updBurst(sparks, seg(u, 0.08, 0.95), ox, 1.0, oz, 5);
    };
  },
  divinewrath: (f, g, rnd) => { // pilar celestial + espadas cruzadas de julgamento
    const { tx, tz } = P(f);
    const beam = sk('beam', '#fef08a', 2.6, 10); beam.position.set(tx, 4.5, tz); g.add(beam);
    const swordL = sk('bigsword', '#38bdf8', 2.4); g.add(swordL);
    const swordR = sk('bigsword', '#fbbf24', 2.4); g.add(swordR);
    (swordL.material as THREE.SpriteMaterial).rotation = 0.45;
    (swordR.material as THREE.SpriteMaterial).rotation = -0.45;
    const flash = glow('#fef08a', 0.65); flash.position.set(tx, 1.1, tz); g.add(flash);
    const r1 = ground(GEO.ring, '#38bdf8', 0.95); r1.position.set(tx, 0.07, tz); g.add(r1);
    const r2 = ground(GEO.thinRing, '#fef08a', 0.95); r2.position.set(tx, 0.08, tz); g.add(r2);
    const stars = burst(g, 16, () => sk('star', '#e0f2fe', 0.45), rnd, 8.5, 1.5);
    return (u) => {
      const drop = easeIn(seg(u, 0, 0.3));
      swordL.position.set(tx - lerp(1.5, 0.2, drop), lerp(6.2, 1.15, drop), tz);
      swordR.position.set(tx + lerp(1.5, 0.2, drop), lerp(6.2, 1.15, drop), tz);
      const fadeS = 1 - seg(u, 0.6, 0.9);
      setOpacity(swordL, fadeS); setOpacity(swordR, fadeS);
      const b = seg(u, 0.22, 0.95);
      beam.scale.set(2.8 * (1 - b * 0.4), 9.5, 1);
      setOpacity(beam, Math.sin(b * Math.PI));
      const imp = easeOut(seg(u, 0.28, 0.95));
      flash.scale.setScalar(0.6 + imp * 2.2); setOpacity(flash, (1 - imp) * 0.65);
      r1.scale.setScalar(0.4 + imp * 3.4); setOpacity(r1, 1 - imp);
      r2.scale.setScalar(0.2 + imp * 2.6); setOpacity(r2, 1 - imp);
      updBurst(stars, seg(u, 0.28, 1), tx, 0.9, tz, 6);
    };
  },
  ragnarok: (f, g, rnd) => { // dilúvio apocalíptico de lâminas celestiais + magma
    const cx = f.toX ?? f.x, cz = f.toZ ?? f.z, r = f.radius ?? 5.5;
    const disc = ground(GEO.disc, '#991b1b', 0.35); disc.position.set(cx, 0.05, cz); g.add(disc);
    const ring = ground(GEO.ring, '#fbbf24', 0.95); ring.position.set(cx, 0.07, cz); g.add(ring);
    const heroBlade = sk('bigsword', '#fef08a', 3.4); g.add(heroBlade);
    const swords = Array.from({ length: 6 }, (_, i) => {
      const [dx, dz] = inRadius(rnd, r * 0.85);
      const s = sk('bigsword', i % 2 === 0 ? '#f87171' : '#fde047', 1.9);
      const sh = ground(GEO.ring, '#fb923c', 0.8); sh.position.set(cx + dx, 0.07, cz + dz);
      g.add(s); g.add(sh);
      return { s, sh, dx, dz, t0: (i / 6) * 0.36 };
    });
    const sparks = burst(g, 20, () => sk('flame', '#f97316', 0.6), rnd, 9, 1.4);
    return (u) => {
      const open = easeOut(seg(u, 0, 0.25));
      const fade = 1 - seg(u, 0.72, 1);
      disc.scale.setScalar(r * open); setOpacity(disc, 0.38 * fade);
      ring.scale.setScalar(0.6 + easeOut(seg(u, 0.3, 0.98)) * r); setOpacity(ring, 1 - seg(u, 0.3, 0.98));
      const hd = easeIn(seg(u, 0.15, 0.45));
      heroBlade.position.set(cx, lerp(7.5, 1.4, hd), cz);
      setOpacity(heroBlade, hd > 0 ? 1 - seg(u, 0.68, 0.98) : 0);
      swords.forEach((b) => {
        const t = easeIn(seg(u, b.t0, b.t0 + 0.26));
        b.s.position.set(cx + b.dx, lerp(6.8, 0.9, t), cz + b.dz);
        b.s.visible = t > 0 && u < b.t0 + 0.65;
        setOpacity(b.s, 1 - seg(u, b.t0 + 0.35, b.t0 + 0.65));
        const h = easeOut(seg(u, b.t0 + 0.24, b.t0 + 0.55));
        b.sh.scale.setScalar(0.3 + h * 1.5);
        setOpacity(b.sh, h > 0 && h < 1 ? 1 - h : 0);
      });
      updBurst(sparks, seg(u, 0.38, 1), cx, 0.8, cz);
    };
  },

  // ================= MAGO T4 / T5 =================
  genesis: (f, g, rnd) => { // círculos prismáticos entrelaçados + feixes cristalinos
    const cx = f.toX ?? f.x, cz = f.toZ ?? f.z, r = f.radius ?? 4.5;
    const rune = ground(GEO.plane, '#c4b5fd', 0.85, skillTexture('rune')); rune.position.set(cx, 0.06, cz); g.add(rune);
    const ring = ground(GEO.ring, '#fde047', 0.9); ring.position.set(cx, 0.07, cz); g.add(ring);
    const prism = sk('prism', '#e9d5ff', 2.8); prism.position.set(cx, 1.8, cz); g.add(prism);
    const beams = [0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) / 2;
      const b = sk('beam', i % 2 === 0 ? '#a855f7' : '#38bdf8', 1.2, 6.5);
      b.position.set(cx + Math.cos(a) * r * 0.45, 2.8, cz + Math.sin(a) * r * 0.22);
      g.add(b);
      return b;
    });
    const motes = burst(g, 18, () => sk('star', '#fef08a', 0.38), rnd, 6.5, 1.6);
    return (u) => {
      const pulse = Math.sin(u * Math.PI);
      rune.scale.setScalar(r * 1.7 * easeOut(seg(u, 0, 0.3)));
      rune.rotation.z = u * 2.2;
      setOpacity(rune, pulse * 0.85);
      ring.scale.setScalar(0.5 + easeOut(u) * r); setOpacity(ring, 1 - u);
      prism.scale.setScalar(1.4 + pulse * 1.6);
      (prism.material as THREE.SpriteMaterial).rotation = u * 2.8;
      setOpacity(prism, pulse);
      beams.forEach((b, i) => {
        const t = seg(u, 0.12 + i * 0.06, 0.82);
        b.scale.set(1.25 * (1 - t * 0.3), 2 + Math.sin(t * Math.PI) * 5.5, 1);
        setOpacity(b, Math.sin(t * Math.PI) * 0.85);
      });
      updBurst(motes, seg(u, 0.15, 0.98), cx, 0.6, cz, 3.5);
    };
  },
  voidstorm: (f, g, rnd) => { // vórtice violeta do vazio + relâmpagos
    const cx = f.toX ?? f.x, cz = f.toZ ?? f.z, r = f.radius ?? 6;
    const portal = sk('portal', '#a855f7', 3.4); portal.position.set(cx, 2.9, cz); g.add(portal);
    const ring = ground(GEO.ring, '#7c3aed', 0.9); ring.position.set(cx, 0.07, cz); g.add(ring);
    const bolts = Array.from({ length: 6 }, (_, i) => {
      const [dx, dz] = inRadius(rnd, r * 0.82);
      const b = sk('bolt', i % 2 === 0 ? '#c084fc' : '#38bdf8', 1.3, 4.2);
      b.position.set(cx + dx, 1.9, cz + dz);
      const sr = ground(GEO.ring, '#c084fc', 0.8); sr.position.set(cx + dx, 0.07, cz + dz);
      g.add(b); g.add(sr);
      return { b, sr, t0: (i / 6) * 0.52 };
    });
    const swirls = burst(g, 16, () => sk('mote', '#a78bfa', 0.42), rnd, 7.5, 0.7);
    return (u) => {
      const fade = Math.sin(u * Math.PI);
      (portal.material as THREE.SpriteMaterial).rotation = u * 5.2;
      portal.scale.setScalar(2.6 + fade * 1.3); setOpacity(portal, fade * 0.95);
      ring.scale.setScalar(r * (0.4 + easeOut(u) * 0.7)); setOpacity(ring, fade * 0.85);
      bolts.forEach(({ b, sr, t0 }) => {
        const t = seg(u, t0, t0 + 0.28);
        setOpacity(b, t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0);
        sr.scale.setScalar(0.3 + t * 1.4); setOpacity(sr, t > 0 && t < 1 ? 1 - t : 0);
      });
      updBurst(swirls, seg(u, 0.08, 0.95), cx, 1.4, cz, 2.5);
    };
  },
  supernova: (f, g, rnd) => { // implosão seguida de detonação estelar multicolorida
    const cx = f.toX ?? f.x, cz = f.toZ ?? f.z, r = f.radius ?? 5;
    const core = glow('#fef08a', 0.85); core.position.set(cx, 1.25, cz); g.add(core);
    const star = sk('star', '#ffffff', 3.0); star.position.set(cx, 1.25, cz); g.add(star);
    const wave = glow('#f97316', 0.5); wave.position.set(cx, 1.0, cz); g.add(wave);
    const rings = ['#fde047', '#f97316', '#ec4899'].map((c, i) => {
      const m = ground(GEO.ring, c, 0.95); m.position.set(cx, 0.07 + i * 0.01, cz); g.add(m); return m;
    });
    const rays = burst(g, 20, () => sk('comet', '#fde047', 0.55), rnd, 10, 0.9);
    return (u) => {
      if (u < 0.3) {
        const c = seg(u, 0, 0.3);
        core.scale.setScalar(lerp(1.5, 0.22, easeIn(c))); setOpacity(core, 0.85);
        star.scale.setScalar(lerp(3.2, 0.5, c));
        (star.material as THREE.SpriteMaterial).rotation = u * 8;
        setOpacity(star, 1); setOpacity(wave, 0);
        rings.forEach((m) => setOpacity(m, 0));
      } else {
        const e = easeOut(seg(u, 0.3, 1));
        core.scale.setScalar(0.4 + e * 2.4); setOpacity(core, (1 - e) * 0.9);
        star.scale.setScalar(0.8 + e * 4.5); setOpacity(star, 1 - e);
        wave.scale.setScalar(0.5 + e * r * 0.85); setOpacity(wave, (1 - e) * 0.45);
        rings.forEach((m, i) => {
          const ri = easeOut(seg(u, 0.3 + i * 0.06, 1));
          m.scale.setScalar(0.4 + ri * r * (1 + i * 0.12));
          setOpacity(m, 1 - ri);
        });
      }
      updBurst(rays, seg(u, 0.3, 1), cx, 1.2, cz, 4);
    };
  },
  blackhole: (f, g, rnd) => { // singularidade que suga partículas e explode no final
    const cx = f.toX ?? f.x, cz = f.toZ ?? f.z, r = f.radius ?? 6.5;
    const hole = glow('#090d16', 0.98); hole.position.set(cx, 1.35, cz); g.add(hole);
    const halo = sk('eclipse', '#a855f7', 3.4); halo.position.set(cx, 1.35, cz); g.add(halo);
    const torus = new THREE.Mesh(GEO.torus, new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    torus.position.set(cx, 1.35, cz); torus.rotation.x = 1.15; torus.renderOrder = 15; g.add(torus);
    const gRing = ground(GEO.thinRing, '#7c3aed', 0.85); gRing.position.set(cx, 0.07, cz); g.add(gRing);
    const pull = Array.from({ length: 18 }, () => {
      const a0 = rnd() * Math.PI * 2, dist = r * (0.45 + rnd() * 0.55);
      const s = sk('mote', rnd() > 0.5 ? '#c084fc' : '#e0f2fe', 0.42);
      g.add(s);
      return { s, a0, dist };
    });
    return (u) => {
      const pullT = seg(u, 0, 0.78);
      const endPop = easeOut(seg(u, 0.78, 1));
      const scaleH = u < 0.78 ? 0.5 + easeOut(seg(u, 0, 0.25)) * 0.65 : lerp(1.15, 0.05, endPop);
      hole.scale.setScalar(scaleH); setOpacity(hole, u < 0.92 ? 0.98 : 0);
      halo.scale.setScalar(scaleH * 2.9); (halo.material as THREE.SpriteMaterial).rotation = u * 4.5;
      setOpacity(halo, 1 - seg(u, 0.8, 1));
      torus.scale.setScalar(scaleH * 1.45); torus.rotation.z = u * 6;
      setOpacity(torus, (1 - seg(u, 0.78, 0.98)) * 0.85);
      gRing.scale.setScalar(u < 0.78 ? r * (1 - pullT * 0.7) : lerp(r * 0.3, r, endPop));
      setOpacity(gRing, u < 0.78 ? 0.65 : 1 - endPop);
      pull.forEach(({ s, a0, dist }) => {
        if (u >= 0.8) { s.visible = false; return; }
        s.visible = true;
        const rad = dist * (1 - easeIn(pullT));
        const ang = a0 + pullT * 5.2;
        s.position.set(cx + Math.cos(ang) * rad, lerp(0.5, 1.35, pullT), cz + Math.sin(ang) * rad * 0.5);
        setOpacity(s, Math.sin(pullT * Math.PI));
      });
    };
  },

  // ================= ARQUEIRO T4 / T5 =================
  soulreap: (f, g, rnd) => { // flecha espectral + foices duplas ceifando almas
    const { ox, oz, tx, tz } = P(f);
    const arrow = sk('lance', '#c084fc', 1.4);
    const move = projectile(g, arrow, ox, oz, tx, tz);
    const s1 = sk('scythe', '#a855f7', 2.6); g.add(s1);
    const s2 = sk('scythe', '#22d3ee', 2.4); g.add(s2);
    const sig = ground(GEO.plane, '#a855f7', 0.9, skillTexture('sigil')); sig.position.set(tx, 0.06, tz); g.add(sig);
    const souls = burst(g, 12, () => sk('mote', '#5eead4', 0.45), rnd, 5.5, 1.7);
    return (u) => {
      move(seg(u, 0, 0.25));
      const c1 = seg(u, 0.22, 0.65);
      const c2 = seg(u, 0.34, 0.78);
      s1.position.set(tx, 1.05, tz); s2.position.set(tx, 1.05, tz);
      (s1.material as THREE.SpriteMaterial).rotation = lerp(1.3, -1.2, easeOut(c1));
      (s2.material as THREE.SpriteMaterial).rotation = lerp(-1.3, 1.2, easeOut(c2));
      setOpacity(s1, c1 > 0 && c1 < 1 ? 1 - seg(u, 0.48, 0.68) : 0);
      setOpacity(s2, c2 > 0 && c2 < 1 ? 1 - seg(u, 0.58, 0.8) : 0);
      const sg = seg(u, 0.22, 0.95);
      sig.scale.setScalar(1.2 + sg * 1.4); setOpacity(sig, (1 - sg) * 0.85);
      updBurst(souls, seg(u, 0.28, 1), tx, 0.9, tz, 2.5);
    };
  },
  phantomvolley: (f, g, rnd) => { // leque de flechas fantasmas violeta/ciano em área
    const { ox, oz } = P(f);
    const cx = f.toX ?? f.x, cz = f.toZ ?? f.z, r = f.radius ?? 4;
    const shots = Array.from({ length: 7 }, (_, i) => {
      const [dx, dz] = inRadius(rnd, r * 0.85);
      const arr = sk('lance', i % 2 === 0 ? '#c084fc' : '#22d3ee', 1.2);
      const sr = ground(GEO.ring, '#a855f7', 0.85); sr.position.set(cx + dx, 0.07, cz + dz); g.add(sr);
      const move = projectile(g, arr, ox, oz, cx + dx, cz + dz, 1.15);
      const ang = Math.atan2(cz + dz - oz, cx + dx - ox);
      (arr.material as THREE.SpriteMaterial).rotation = -ang * 0.35;
      return { move, sr, t0: (i / 7) * 0.35 };
    });
    const wisps = burst(g, 14, () => sk('wind', '#c4b5fd', 0.5), rnd, 6.5, 0.8);
    return (u) => {
      shots.forEach((b) => {
        b.move(seg(u, b.t0, b.t0 + 0.3));
        const h = easeOut(seg(u, b.t0 + 0.28, b.t0 + 0.62));
        b.sr.scale.setScalar(0.25 + h * 1.35);
        setOpacity(b.sr, h > 0 && h < 1 ? 1 - h : 0);
      });
      updBurst(wisps, seg(u, 0.25, 0.95), cx, 0.8, cz, 4);
    };
  },
  eclipseshot: (f, g, rnd) => { // disparo perfurante do eclipse + explosão sombria dourada
    const { ox, oz, tx, tz } = P(f);
    const portal = sk('eclipse', '#818cf8', 1.9); portal.position.set(ox, 1.15, oz); g.add(portal);
    const bolt = sk('lance', '#fef08a', 1.7);
    const move = projectile(g, bolt, ox, oz, tx, tz);
    const burstEcl = sk('eclipse', '#fef08a', 3.2); burstEcl.position.set(tx, 1.15, tz); g.add(burstEcl);
    const ring = ground(GEO.ring, '#6366f1', 0.95); ring.position.set(tx, 0.07, tz); g.add(ring);
    const stars = burst(g, 14, () => sk('star', '#fde047', 0.42), rnd, 8.5, 1.1);
    return (u) => {
      const p0 = seg(u, 0, 0.3);
      portal.scale.setScalar(0.8 + p0 * 1.4); setOpacity(portal, 1 - seg(u, 0.2, 0.4));
      move(seg(u, 0.14, 0.42));
      const imp = easeOut(seg(u, 0.4, 1));
      burstEcl.scale.setScalar(0.5 + imp * 3.0);
      (burstEcl.material as THREE.SpriteMaterial).rotation = u * 3.5;
      setOpacity(burstEcl, imp > 0 ? 1 - imp : 0);
      ring.scale.setScalar(0.3 + imp * 3.2); setOpacity(ring, imp > 0 ? 1 - imp : 0);
      updBurst(stars, seg(u, 0.4, 1), tx, 1.0, tz);
    };
  },
  darksun: (f, g, rnd) => { // sol negro suspenso + chuva de raios eclipse-dourados
    const cx = f.toX ?? f.x, cz = f.toZ ?? f.z, r = f.radius ?? 4.5;
    const sun = sk('eclipse', '#f59e0b', 3.4); sun.position.set(cx, 3.0, cz); g.add(sun);
    const disc = ground(GEO.disc, '#1e1b4b', 0.45); disc.position.set(cx, 0.05, cz); g.add(disc);
    const ring = ground(GEO.ring, '#fbbf24', 0.95); ring.position.set(cx, 0.07, cz); g.add(ring);
    const rays = Array.from({ length: 10 }, (_, i) => {
      const [dx, dz] = inRadius(rnd, r * 0.9);
      const s = sk('arrowDown', i % 2 === 0 ? '#fbbf24' : '#818cf8', 1.2, 2.2);
      const h = ground(GEO.ring, '#f59e0b', 0.8); h.position.set(cx + dx, 0.07, cz + dz);
      g.add(s); g.add(h);
      return { s, h, dx, dz, t0: (i / 10) * 0.5 };
    });
    const sparks = burst(g, 16, () => sk('star', '#fef08a', 0.4), rnd, 7, 1.2);
    return (u) => {
      const rise = easeOut(seg(u, 0, 0.25));
      const fade = 1 - seg(u, 0.78, 1);
      sun.scale.setScalar(2.4 + rise * 1.4);
      (sun.material as THREE.SpriteMaterial).rotation = u * 2.2;
      setOpacity(sun, fade);
      disc.scale.setScalar(r * rise); setOpacity(disc, 0.45 * fade);
      ring.scale.setScalar(r * (0.4 + easeOut(u) * 0.65)); setOpacity(ring, fade * 0.9);
      rays.forEach((b) => {
        const t = easeIn(seg(u, b.t0, b.t0 + 0.25));
        b.s.visible = t > 0 && t < 1;
        b.s.position.set(cx + b.dx, lerp(4.2, 0, t), cz + b.dz);
        const hh = easeOut(seg(u, b.t0 + 0.24, b.t0 + 0.48));
        b.h.scale.setScalar(0.2 + hh * 1.3);
        setOpacity(b.h, hh > 0 && hh < 1 ? 1 - hh : 0);
      });
      updBurst(sparks, seg(u, 0.35, 1), cx, 0.8, cz, 5);
    };
  },
};

/** Monta a animação da habilidade. Skill desconhecida: anel simples. */
export function buildSkillFx(f: FxEvent): SkillFx {
  const obj = new THREE.Group();
  const rnd = seeded(f.id * 7919 + 13);
  const make = BUILDERS[f.skillId ?? ''];
  if (make) return { obj, update: make(f, obj, rnd) };
  const ring = ground(GEO.ring, f.color, 0.9); obj.add(ring);
  return { obj, update: (u) => { ring.position.set(f.toX ?? f.x, 0.07, f.toZ ?? f.z); ring.scale.setScalar((f.radius ?? 2) * u); setOpacity(ring, 1 - u); } };
}

export const SKILL_FX_IDS = Object.keys(BUILDERS);
