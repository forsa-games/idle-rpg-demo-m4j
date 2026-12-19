// =====================================================================
//  SceneRenderer — Three.js num único canvas. Só LÊ o estado da engine.
//  2D  = OrthographicCamera de lado (side-scroller)
//  2.5D = PerspectiveCamera inclinada, profundidade no eixo Z
//  Personagens/monstros/props = sprites pixel art (billboards) que
//  funcionam nas duas câmeras; prédios e chão = 3D texturizado.
// =====================================================================
import { setPixelArt } from './pixelSprites';
import * as THREE from 'three';
import { CLASSES } from '../data/classes';
import { actDef } from '../data/acts';
import { SIM_STEP } from '../data/constants';
import { DEFAULT_SKIN } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { equippedPets, petSpriteDef } from '../data/pets';
import type { BiomeId, FxEvent, MonsterEntity, PlayerSaveState, RunState, ViewMode } from '../types';
import { textSprite } from './pixel';
import { AURA_FRAMES, auraSprite, CHAR_HEAD_Y, characterSprite, fxTexture, walkingSprite, type SpriteSet } from './sprites';
import { petStyle } from '../data/shop';
import { Portal, type PortalPose } from './portal';
import { buildSkillFx } from './skillFx';
import { skyTex } from './textures';
import { buildWorld, type World } from './world';

/** Altura visível no 2D (unidades): herói com ~18% da tela, como em objective2.png. */
const VIEW_HEIGHT_2D = 11;
/** Pés do herói a ~19% da base da tela no 2D. */
const VIEW_CENTER_2D = VIEW_HEIGHT_2D * 0.31;

interface EntityView {
  group: THREE.Group;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  set: SpriteSet;
  hpFg: THREE.Sprite;
  hpW: number;
  lastX: number;
  movingUntil: number;
  /** monstros: quadros de caminhada e distância andada (os passos acompanham o chão) */
  walk?: THREE.Texture[];
  dist?: number;
}

type PetSet = SpriteSet & { walk: THREE.Texture[] };
/** Pet desenhado na cena: guarda o sprite virado para cada lado e o estado da animação. */
interface PetView {
  id: string;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  /** sprite olhando para a direita / para a esquerda */
  setR: PetSet;
  setL: PetSet;
  /** distância andada (os passos acompanham o chão, sem deslizar) */
  dist: number;
  x: number;
  /** posição no quadro anterior (para saber se está andando e para que lado) */
  lastX: number;
  face: 1 | -1;
  /** 0 = parado, 1 = andando (suavizado para não "estalar" entre os dois) */
  walk: number;
  /** recarga da habilidade no quadro anterior: quando ela sobe, o pet acabou de agir */
  lastCd: number;
  actAt: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Pets um pouco maiores que o sprite base (filhote ao lado do herói, como nas referências). */
const PET_SCALE = 1.35;
const WALK_CYCLE = [2, 3, 4, 5];

export class SceneRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  private persp = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  private mode: ViewMode | null = null;
  private camX = 0;
  private fog = new THREE.Fog('#c9909c', 32, 95);
  private world: World;

  private player: EntityView;
  private playerKey = '';
  private pixelArt: boolean | null = null;
  private forceWorld = false;
  private aura: THREE.Sprite;
  private auraSet: SpriteSet | null = null;
  private camDir = new THREE.Vector3();
  private ambient!: THREE.AmbientLight;
  private sun!: THREE.DirectionalLight;
  private monsters = new Map<number, EntityView>();
  /** pets que seguem o herói (um sprite por slot) */
  private pets: PetView[] = [];
  /** portal de fim de fase */
  private portal: Portal;
  private fx = new Map<number, THREE.Object3D>();

  private hpBgMat = new THREE.SpriteMaterial({ color: '#1a1020', depthTest: false, fog: false });
  private hpRedMat = new THREE.SpriteMaterial({ color: '#ef4444', depthTest: false, fog: false });
  private hpGoldMat = new THREE.SpriteMaterial({ color: '#fbbf24', depthTest: false, fog: false });
  private hpGreenMat = new THREE.SpriteMaterial({ color: '#4ade80', depthTest: false, fog: false });
  private shadowMat = new THREE.MeshBasicMaterial({ color: '#0e0918', transparent: true, opacity: 0.24, depthWrite: false });
  private geo = {
    sphere: new THREE.SphereGeometry(1, 16, 12),
    ring: new THREE.RingGeometry(0.85, 1, 40),
    torus: new THREE.TorusGeometry(0.7, 0.06, 8, 32),
    circle: new THREE.CircleGeometry(1, 20),
  };
  private ro: ResizeObserver;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);
    this.scene.background = skyTex(actDef(1).theme.sky);
    this.ambient = new THREE.AmbientLight('#ffffff', 1.5);
    this.scene.add(this.ambient);
    const sun = new THREE.DirectionalLight('#ffe2c4', 1.7);
    this.sun = sun;
    sun.position.set(-6, 14, 10);
    this.scene.add(sun);
    this.world = buildWorld(this.scene, actDef(1));
    this.player = this.createEntity(characterSprite('swordsman'), 1.3, this.hpGreenMat, 0.5, CHAR_HEAD_Y + 0.35);
    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    this.aura.center.set(0.5, 0.02);
    this.aura.visible = false;
    this.player.group.add(this.aura);
    this.portal = new Portal(this.scene);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
  }

  private createEntity(set: SpriteSet, hpW: number, hpMat: THREE.SpriteMaterial, shadow: number, barY?: number): EntityView {
    const group = new THREE.Group();
    const mat = new THREE.SpriteMaterial({ map: set.frames[0], alphaTest: 0.03, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.center.set(set.centerX, 0);
    sprite.scale.set(set.w, set.h, 1);
    const sh = new THREE.Mesh(this.geo.circle, this.shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.03;
    sh.scale.set(shadow, shadow * 0.6, 1);
    const y = barY ?? set.h + 0.25;
    const bg = this.bar(this.hpBgMat, hpW + 0.08, 0.17);
    bg.position.y = y;
    const fg = this.bar(hpMat, hpW, 0.11, true);
    fg.position.set(-hpW / 2, y, 0);
    group.add(sh, sprite, bg, fg);
    this.scene.add(group);
    return { group, sprite, mat, set, hpFg: fg, hpW, lastX: 0, movingUntil: 0 };
  }

  private bar(mat: THREE.SpriteMaterial, w: number, h: number, left = false) {
    const s = new THREE.Sprite(mat);
    s.scale.set(w, h, 1);
    s.renderOrder = 10;
    if (left) s.center.set(0, 0.5);
    return s;
  }

  /** Troca o cenário quando muda o ato ou o cenário sorteado. */
  private ensureAct(actId: number, biome: BiomeId) {
    if (!this.forceWorld && this.world.actId === actId && this.world.biome === biome) return;
    this.forceWorld = false;
    const act = actDef(actId, biome);
    this.world.dispose();
    for (const v of this.monsters.values()) { this.scene.remove(v.group); v.mat.dispose(); }
    this.monsters.clear();
    this.world = buildWorld(this.scene, act);
    this.scene.background = skyTex(act.theme.sky);
    this.fog.color.set(act.theme.fog);
    const l = act.theme.light;
    this.ambient.color.set(l.ambient); this.ambient.intensity = 1.5 * l.intensity;
    this.sun.color.set(l.sun); this.sun.intensity = 1.7 * l.intensity;
    if (this.mode) this.world.setViewMode(this.mode);
  }

  private setViewMode(mode: ViewMode) {
    this.mode = mode;
    this.scene.fog = mode === '2.5d' ? this.fog : null;
    this.world.setViewMode(mode);
  }

  private resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h);
    const aspect = w / h;
    const hh = VIEW_HEIGHT_2D / 2;
    Object.assign(this.ortho, { left: -hh * aspect, right: hh * aspect, top: hh, bottom: -hh });
    this.ortho.updateProjectionMatrix();
    this.persp.aspect = aspect;
    this.persp.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------
  render(run: RunState, save: PlayerSaveState) {
    // estilo da arte (Configurações): ao trocar, refaz herói, monstros, pets e cenário
    const pixel = save.settings.pixelArt !== false;
    if (pixel !== this.pixelArt) {
      this.pixelArt = pixel;
      setPixelArt(pixel);
      this.playerKey = '';
      for (const v of this.pets) if (v) { this.scene.remove(v.sprite); v.mat.dispose(); }
      this.pets.length = 0;
      this.forceWorld = true;
    }
    this.ensureAct(save.currentAct, run.biome);
    if (save.settings.viewMode !== this.mode) this.setViewMode(save.settings.viewMode);
    // tempo e posições interpolados entre passos fixos -> movimento liso em qualquer taxa de quadros
    const a = run.alpha;
    const p = run.player;
    const pz = lerp(p.prevZ, p.z, a), engineX = lerp(p.prevX, p.x, a);
    // venceu a fase: o herói anda até o portal e entra (só visual; a engine está na pausa)
    const pose = this.portal.update(run, save.settings.autoRun, actDef(save.currentAct).isActBoss, engineX, pz);
    const px = engineX + pose.dx;
    const t = run.time + run.alpha * SIM_STEP + pose.clock;
    const walking = pose.clock > 0 ? pose.walking : p.moving;

    // player (troca de sprite quando muda classe/skin/asas)
    const base = CLASSES[save.classId].base;
    const skin = save.skins?.[base] ?? DEFAULT_SKIN[base];
    const wings = activeCosmetic(save.wings, save)?.id ?? null;
    const key = `${save.classId}|${skin}|${wings}`;
    if (key !== this.playerKey) {
      this.playerKey = key;
      const set = characterSprite(save.classId, skin, wings);
      this.player.set = set;
      this.player.sprite.center.set(set.centerX, 0);
      this.player.sprite.scale.set(set.w, set.h, 1);
    }
    const pv = this.player;
    const atkAge = t - p.lastAttackAt;
    const frame = atkAge < 0.12 ? 6 : atkAge < 0.26 ? 7
      : walking ? WALK_CYCLE[Math.floor(t * 9) % 4]
      : Math.floor(t * 1.6) % 2;
    pv.mat.map = pv.set.frames[frame];
    pv.mat.color.set(t - p.lastHitAt < 0.1 ? '#ff7a7a' : '#ffffff');
    const lunge = atkAge < 0.26 ? Math.sin((atkAge / 0.26) * Math.PI) * 0.14 : 0;
    pv.group.position.set(px + lunge, pose.dy, pz);
    pv.group.scale.setScalar(Math.max(0.001, pose.hero));
    pv.group.visible = pose.hero > 0.02;
    pv.hpFg.scale.x = pv.hpW * Math.max(0, p.hp / p.maxHp);

    // aura (sprite aditivo atrás do personagem, animado em tempo real)
    const auraDef = activeCosmetic(save.aura, save);
    this.aura.visible = !!auraDef;
    if (auraDef) {
      if (this.auraSet !== auraSprite(auraDef.id)) {
        this.auraSet = auraSprite(auraDef.id);
        this.aura.scale.set(this.auraSet.w, this.auraSet.h, 1);
      }
      const now = performance.now() / 1000;
      this.aura.material.map = this.auraSet.frames[Math.floor(now * 10) % AURA_FRAMES];
      this.aura.material.opacity = 0.75 + Math.sin(now * 4) * 0.2;
    }

    // câmera
    const targetX = px + (this.mode === '2d' ? 3 : 4);
    this.camX = Math.abs(targetX - this.camX) > 25 ? targetX : this.camX + (targetX - this.camX) * 0.08;
    let cam: THREE.Camera;
    if (this.mode === '2d') {
      this.ortho.position.set(this.camX, VIEW_CENTER_2D, 60);
      this.ortho.lookAt(this.camX, VIEW_CENTER_2D, 0);
      cam = this.ortho;
    } else {
      // ~30° de inclinação, levemente de lado: a estrada cruza na diagonal e o penhasco aparece embaixo
      this.persp.position.set(this.camX - 9, 8, 19.5);
      this.persp.lookAt(this.camX + 1, 2, -1.5);
      cam = this.persp;
    }
    cam.getWorldDirection(this.camDir);
    this.aura.position.copy(this.camDir).multiplyScalar(0.35); // empurra p/ trás do personagem

    this.world.update(this.camX, performance.now() / 1000);
    this.syncMonsters(run.monsters, t, a);
    this.syncPets(save, run, px, pz, t, walking, pose);
    this.syncFx(run.fx, t, base);

    this.renderer.render(this.scene, cam);
  }

  /**
   * Pets equipados andando atrás do herói (mesmas posições que a engine usa para os efeitos).
   * Só visual: parado ele "respira" (sobe e desce e estica de leve), andando dá saltinhos com
   * amassar e esticar e vira para o lado em que anda, e quando usa a habilidade dá um pulo para a frente.
   */
  private syncPets(save: PlayerSaveState, run: RunState, px: number, pz: number, t: number, moving: boolean, pose: PortalPose) {
    const list = equippedPets(save);
    for (let i = 0; i < Math.max(list.length, this.pets.length); i++) {
      const def = list[i];
      const style = def ? petStyle(save, def.id) : null;
      const viewId = def ? `${def.id}|${style?.id ?? ''}` : '';
      let v = this.pets[i];
      if (v && (!def || v.id !== viewId)) { this.scene.remove(v.sprite); v.mat.dispose(); this.pets[i] = undefined as never; v = undefined as never; }
      if (!def) continue;
      const cd = run.petCds[i] ?? 0;
      if (!v) {
        const sdef = petSpriteDef(def, style);
        const setR = walkingSprite(sdef, true);
        const setL = walkingSprite(sdef, false);
        const mat = new THREE.SpriteMaterial({ map: setR.frames[0], alphaTest: 0.03, transparent: true });
        const sprite = new THREE.Sprite(mat);
        sprite.center.set(setR.centerX, 0); // gira e amassa a partir dos pés
        this.scene.add(sprite);
        const x0 = px - 1.2 - i * 0.8;
        v = { id: viewId, sprite, mat, setR, setL, x: x0, lastX: x0, face: 1, walk: 0, dist: 0, lastCd: cd, actAt: -99 };
        this.pets[i] = v;
      }
      const tx = pose.petsTo ?? px - 1.2 - i * 0.8;
      if (Math.abs(tx - v.x) > 12) v.x = v.lastX = tx; // herói teleportou (nova fase): pet vai junto
      v.x += (tx - v.x) * 0.15; // segue com um pouco de atraso
      const tz = pz + (i % 2 ? 0.9 : -0.9);

      // para que lado e se está andando
      const dx = v.x - v.lastX;
      v.lastX = v.x;
      if (dx > 0.004) v.face = 1;
      else if (dx < -0.004) v.face = -1;
      const walking = moving || Math.abs(dx) > 0.004;
      v.dist += Math.abs(dx);
      v.walk += ((walking ? 1 : 0) - v.walk) * 0.12;

      // usou a habilidade agora? (a recarga voltou para cima)
      if (cd > v.lastCd + 0.2) v.actAt = t;
      v.lastCd = cd;
      const actAge = t - v.actAt;
      const ACT = 0.45;
      const acting = actAge >= 0 && actAge < ACT;

      const flyer = def.shape === 'harpy' || def.shape === 'ghost';
      const ph = i * 1.7; // cada pet num ritmo um pouco diferente
      const w = v.walk, idle = 1 - w;
      let y = flyer ? 0.6 : 0;
      let sx = 1, sy = 1, rot = 0, ox = 0;

      // --- parado: respirar ---
      const br = Math.sin(t * 2.6 + ph);
      sy += br * 0.045 * idle;
      sx -= br * 0.03 * idle;
      rot += Math.sin(t * 1.3 + ph) * 0.035 * idle;
      if (flyer) y += Math.sin(t * 2.2 + ph) * 0.14 * idle;
      else {
        // de vez em quando um pulinho de alegria
        const k = ((t + ph) % 4.2) / 0.38;
        if (k < 1) {
          const h = Math.sin(k * Math.PI);
          y += h * 0.16 * idle;
          sy += h * 0.08 * idle; sx -= h * 0.05 * idle;
        }
      }

      // --- andando ---
      const legs = !flyer && def.shape !== 'slime';
      const step = t * 9 + ph;
      if (flyer) {
        y += Math.sin(step * 0.6) * 0.16 * w;
        rot += -0.12 * w; // inclina para a frente ao voar
        sy += Math.sin(step * 1.2) * 0.04 * w;
      } else if (legs) {
        // com patas: os passos estão nos quadros de caminhada; aqui só um leve gingado do corpo
        rot += Math.sin((v.dist / (v.setR.h * PET_SCALE * 1.3)) * Math.PI * 2) * 0.03 * w;
      } else {
        // sem patas (gosma): rasteja esticando e encolhendo, sem sair do chão
        const c = Math.sin((v.dist / (v.setR.h * PET_SCALE * 0.9)) * Math.PI * 2);
        sx += c * 0.12 * w;
        sy -= c * 0.1 * w;
      }

      // --- ação: agacha, pula e investe para a frente ---
      let frameAtk = false;
      if (acting) {
        const k = actAge / ACT;
        if (k < 0.2) { const a2 = k / 0.2; sx += 0.18 * a2; sy -= 0.2 * a2; } // prepara
        else {
          const k2 = (k - 0.2) / 0.8, h = Math.sin(k2 * Math.PI);
          y += h * 0.55;
          ox += h * 0.45;
          sx -= h * 0.1; sy += h * 0.16;
          rot -= h * 0.2;
          frameAtk = k2 < 0.6;
        }
      }

      // quadro da arte: pixel art tem 4 (parado 0–1, ataque 2–3); clássico tem 2 (1 = ataque)
      const set = v.face === 1 ? v.setR : v.setL;
      const four = set.frames.length >= 4;
      if (!frameAtk && walking && !flyer && set.walk.length) {
        // um ciclo de passos a cada ~1,3 altura do pet andada: acompanha a velocidade do herói
        const n = set.walk.length;
        v.mat.map = set.walk[Math.floor((v.dist / (set.h * PET_SCALE * 1.3)) * n) % n];
      } else {
        const frame = frameAtk
          ? (four ? (actAge < ACT * 0.45 ? 2 : 3) : 1)
          : Math.floor(t * (walking ? 6 : 1.5) + i) % 2;
        v.mat.map = set.frames[frame];
      }
      // visuais da Loja com efeito
      if (style?.effect === 'prism') v.mat.color.setHSL((performance.now() / 4000 + i * 0.2) % 1, 0.85, 0.66);
      else if (style?.effect === 'spirit') v.mat.opacity = 0.62 + Math.sin(performance.now() / 420 + i) * 0.16;
      v.mat.rotation = rot * v.face; // "frente" é o lado para onde olha
      // entrando no portal: encolhe ao chegar perto dele
      const near = pose.petsTo === null ? 0 : 1 - Math.min(1, Math.max(0, (pose.petsTo - v.x - 0.1) / 1.2));
      const k = pose.pets * (1 - near);
      v.sprite.visible = k > 0.02;
      v.sprite.scale.set(set.w * PET_SCALE * sx * k, set.h * PET_SCALE * sy * k, 1);
      v.sprite.position.set(v.x + ox * v.face, y + near * 1.2, lerp(tz, pz, near));
    }
    this.pets.length = list.length;
  }

  private syncMonsters(list: MonsterEntity[], t: number, a: number) {
    const alive = new Set<number>();
    for (const m of list) {
      alive.add(m.id);
      let v = this.monsters.get(m.id);
      if (!v) {
        const set = walkingSprite(m.def, false);
        v = this.createEntity(set, m.isBoss ? 3.2 : m.isElite ? 1.7 : 1.1, m.isElite ? this.hpGoldMat : this.hpRedMat, m.isBoss ? 1.6 : m.isElite ? 0.8 : 0.5, m.def.fly ? set.h + m.def.fly + 0.3 : undefined);
        v.lastX = m.x;
        v.walk = m.def.fly ? [] : set.walk;
        v.dist = 0;
        this.monsters.set(m.id, v);
      }
      const mx = lerp(m.prevX, m.x, a), mz = lerp(m.prevZ, m.z, a);
      if (Math.abs(mx - v.lastX) > 0.0005) v.movingUntil = t + 0.12;
      const dist = (v.dist = (v.dist ?? 0) + Math.abs(mx - v.lastX));
      v.lastX = mx;
      const attacking = t - m.lastAttackAt < 0.18;
      const moving = t < v.movingUntil;
      // desenho antigo: 2 quadros (1 = ataque); pixel art: parado 0–1 e ataque 2–3
      const four = v.set.frames.length >= 4;
      const walk = v.walk ?? [];
      const cycle = (dist / (v.set.h * 1.3)) * Math.PI * 2; // um ciclo de passos a cada ~1,3 altura andada
      if (!attacking && moving && walk.length) {
        v.mat.map = walk[Math.floor((cycle / (Math.PI * 2)) * walk.length) % walk.length];
      } else {
        const frame = attacking ? (four ? (t - m.lastAttackAt < 0.09 ? 2 : 3) : 1) : moving ? Math.floor(t * 6 + m.id) % 2 : Math.floor(t * 1.5 + m.id) % 2;
        v.mat.map = v.set.frames[frame];
      }
      // sem patas (gosma) andando no chão: rasteja esticando e encolhendo
      const crawl = !attacking && moving && m.def.shape === 'slime' && !m.def.fly ? Math.sin(cycle) * 0.1 : 0;
      v.sprite.scale.set(v.set.w * (1 + crawl), v.set.h * (1 - crawl * 0.8), 1);
      v.mat.color.set(t - m.lastHitAt < 0.08 ? '#ff8080' : '#ffffff');
      const lunge = attacking ? Math.sin(((t - m.lastAttackAt) / 0.18) * Math.PI) * 0.25 : 0;
      v.group.position.set(mx - lunge, 0, mz);
      if (m.def.fly) v.sprite.position.y = m.def.fly + Math.sin(t * 5 + m.id) * 0.15;
      else if (m.isBoss) v.sprite.position.y = Math.sin(t * 1.5) * 0.06;
      v.hpFg.scale.x = v.hpW * Math.max(0, m.hp / m.maxHp);
    }
    for (const [id, v] of this.monsters) {
      if (alive.has(id)) continue;
      this.scene.remove(v.group);
      v.mat.dispose();
      this.monsters.delete(id);
    }
  }

  private syncFx(list: FxEvent[], t: number, base: string) {
    const alive = new Set<number>();
    for (const f of list) {
      alive.add(f.id);
      let o = this.fx.get(f.id);
      if (!o) { o = this.createFx(f, base); this.fx.set(f.id, o); this.scene.add(o); }
      animateFx(o, f, Math.min(1, Math.max(0, (t - f.t) / f.ttl)));
    }
    for (const [id, o] of this.fx) {
      if (alive.has(id)) continue;
      this.scene.remove(o);
      o.traverse((c) => {
        const mat = (c as THREE.Mesh | THREE.Sprite).material as (THREE.Material & { map?: THREE.Texture | null }) | undefined;
        if (!mat) return;
        if (c.userData.ownMap) mat.map?.dispose(); // só texturas de texto; as de sprite são cacheadas
        mat.dispose();
      });
      this.fx.delete(id);
    }
  }

  private createFx(f: FxEvent, base: string): THREE.Object3D {
    const basic = (opacity = 0.9) => new THREE.MeshBasicMaterial({ color: f.color, transparent: true, opacity, depthWrite: false });
    const sprite = (tex: THREE.Texture) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: f.color, transparent: true, depthTest: false, fog: false }));
      s.renderOrder = 15;
      return s;
    };
    switch (f.kind) {
      case 'text': return textSprite(f.text ?? '', f.color, f.size ?? 1);
      case 'slash': return sprite(fxTexture('slash'));
      case 'projectile': return sprite(fxTexture(base === 'archer' ? 'arrow' : 'orb'));
      case 'death': return sprite(fxTexture('puff'));
      case 'aoe': {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(this.geo.ring, basic());
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        const dome = new THREE.Mesh(this.geo.sphere, basic(0.22));
        g.add(ring, dome);
        return g;
      }
      case 'buff': {
        const m = new THREE.Mesh(this.geo.torus, basic());
        m.rotation.x = Math.PI / 2;
        return m;
      }
      case 'skill': {
        // animação própria da habilidade (renderer/skillFx.ts)
        const fx = buildSkillFx(f);
        fx.obj.userData.update = fx.update;
        fx.update(0);
        return fx.obj;
      }
    }
  }

  dispose() {
    this.ro.disconnect();
    this.portal.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

// ---------------------------------------------------------------------
function animateFx(o: THREE.Object3D, f: FxEvent, u: number) {
  const fade = (obj: THREE.Object3D, a: number) => obj.traverse((c) => {
    const m = (c as THREE.Mesh).material as THREE.Material | undefined;
    if (m) m.opacity = a;
  });
  const size = f.size ?? 1;
  switch (f.kind) {
    case 'text':
      o.position.set(f.x, (f.y ?? 2) + u * 1.1, f.z + 0.5);
      fade(o, u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3);
      break;
    case 'projectile': {
      o.position.set(f.x + ((f.toX ?? f.x) - f.x) * u, 1.15, f.z + ((f.toZ ?? f.z) - f.z) * u);
      const isArrow = (o as THREE.Sprite).material.map === fxTexture('arrow');
      if (isArrow) o.scale.set(1.1 * size * 0.8, 0.4 * size * 0.8, 1);
      else o.scale.setScalar(0.45 * size);
      break;
    }
    case 'slash':
      o.position.set(f.x - 0.2, 0.9, f.z + 0.3);
      o.scale.setScalar((0.9 + u * 0.5) * size);
      fade(o, 1 - u);
      break;
    case 'death':
      o.position.set(f.x, (f.y ?? 0.5) + u * 0.4, f.z);
      o.scale.setScalar(size * (0.8 + u * 1.2));
      fade(o, 0.9 * (1 - u));
      break;
    case 'aoe': {
      const r = (f.radius ?? 2) * (0.3 + 0.7 * u);
      o.position.set(f.x, 0, f.z);
      o.children[0].scale.setScalar(r);
      o.children[1].scale.set(r, r * 0.6, r);
      fade(o.children[0], 0.9 * (1 - u));
      fade(o.children[1], 0.28 * (1 - u));
      break;
    }
    case 'skill':
      (o.userData.update as ((u: number) => void) | undefined)?.(u);
      break;
    case 'buff':
      o.position.set(f.x, 0.2 + u * 1.8, f.z);
      o.scale.setScalar(size * (0.8 + u * 0.4));
      fade(o, 1 - u);
      break;
  }
}
