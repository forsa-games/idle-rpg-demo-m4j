// =====================================================================
//  Animações das 24 habilidades.
//  Cada skill monta um grupo de objetos (sprites pixel-art + meshes de chão)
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
