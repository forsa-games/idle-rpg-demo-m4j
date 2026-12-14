// Monta o cenário estático: cidade (Vila Aurora), floresta por biomas,
// arena do boss e camadas de parallax em estilo animação 2D cel-shaded.
import * as THREE from 'three';
import type { ActDef, BiomeId, GroundKind, ViewMode } from '../types';
import { seeded, textSprite, tiledBox } from './pixel';
import { propSprite, villagerSprite, type PropKind, type SpriteSet } from './sprites';
import {
  ashTex, cloudSoilTex, cloudTex, cobblePathTex, dirtPathTex, facadeTex, forestRowTex, grassTex, lavaGlowTex, lavaSoilTex, lavaTex, mountainRangeTex,
  rockSoilTex, roofTex, sandSoilTex, sandTex, snowSoilTex, snowTex, soilTex, stoneTileTex, wallTex,
  type WallStyle,
} from './textures';


export interface World {
  root: THREE.Group;
  actId: number;
  biome: BiomeId;
  dispose: () => void;
  front: THREE.Group; // decoração à frente da trilha: só no 2.5D (no 2D taparia os personagens)
  obelisks: { pct: number; sprite: THREE.Sprite; on: THREE.SpriteMaterial; off: THREE.SpriteMaterial }[];
  villagers: { sprite: THREE.Sprite; set: SpriteSet; phase: number; baseY: number }[];
  setViewMode: (m: ViewMode) => void;
  update: (camX: number, time: number) => void;
}

const spriteMats = new Map<THREE.Texture, THREE.SpriteMaterial>();
export function spriteMat(tex: THREE.Texture) {
  let m = spriteMats.get(tex);
  if (!m) { m = new THREE.SpriteMaterial({ map: tex, alphaTest: 0.03, transparent: true }); spriteMats.set(tex, m); }
  return m;
}

export function placeSprite(parent: THREE.Object3D, set: SpriteSet, x: number, z: number, y = 0) {
  const s = new THREE.Sprite(spriteMat(set.frames[0]));
  s.center.set(set.centerX, 0);
  s.scale.set(set.w, set.h, 1);
  s.position.set(x, y, z);
  parent.add(s);
  return s;
}

export function buildWorld(parentScene: THREE.Scene, act: ActDef): World {
  // tudo do cenário fica num grupo raiz -> trocar de ato = descartar e reconstruir
  const scene = new THREE.Group();
  parentScene.add(scene);
  const front = new THREE.Group();
  scene.add(front);
  const r = seeded(2024 + act.id * 7 + act.biome.length * 131);
  const L = act.length;
  const th = act.theme;
  const snow = th.ground === 'snow';
  // texturas do chão (topo + face frontal visível no 2D) por tipo de terreno
  const GROUND: Record<GroundKind, { top: () => THREE.Texture; soil: () => THREE.Texture }> = {
    grass: { top: grassTex, soil: soilTex },
    snow: { top: snowTex, soil: snowSoilTex },
    sand: { top: sandTex, soil: sandSoilTex },
    stone: { top: stoneTileTex, soil: rockSoilTex },
    lava: { top: lavaTex, soil: lavaSoilTex },
    ash: { top: ashTex, soil: rockSoilTex },
    cloud: { top: cloudTex, soil: cloudSoilTex },
  };
  const gtex = GROUND[th.ground];

  // ---------------- chão por biomas ----------------
  const biomes: { a: number; b: number; tint: string; path: 'cobble' | 'dirt'; town?: boolean }[] = [
    { a: -75, b: 0, tint: th.tints[0], path: 'cobble', town: true },
    ...th.tints.map((tint, i) => ({ a: i * 0.2 * L, b: (i + 1) * 0.2 * L, tint, path: th.path })),
    { a: L, b: L + 70, tint: th.arenaTint, path: th.path },
  ];
  for (const bm of biomes) {
    const len = bm.b - bm.a;
    const soil = new THREE.MeshLambertMaterial({ map: gtex.soil(), color: bm.tint });
    const top = new THREE.MeshLambertMaterial({ map: gtex.top(), color: bm.tint });
    if (th.ground === 'lava') { top.emissive.set('#ff7a2a'); top.emissiveMap = lavaGlowTex(); top.emissiveIntensity = 0.9; }
    const ground = new THREE.Mesh(tiledBox(len, 4, 32, { top: 2, front: 4, side: 4 }), [soil, soil, top, soil, soil, soil]);
    ground.position.set((bm.a + bm.b) / 2, -2, -10);
    scene.add(ground);

    const pathGeo = new THREE.PlaneGeometry(len, 4.8);
    const uv = pathGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (len / 2));
    const path = new THREE.Mesh(pathGeo, new THREE.MeshLambertMaterial({
      map: bm.path === 'cobble' ? cobblePathTex() : dirtPathTex(), alphaTest: 0.05, transparent: true, color: bm.town && th.path === 'dirt' ? '#ffffff' : th.pathTint,
    }));
    path.rotation.x = -Math.PI / 2;
    path.position.set((bm.a + bm.b) / 2, 0.01, 0);
    scene.add(path);
  }

  // ---------------- cidade ----------------
  const houses: { x: number; w: number; h: number; floors: number; style: WallStyle; roof: string; sign?: string }[] = [
    { x: -66, w: 5, h: 3.6, floors: 1, style: 'wood', roof: '#5f8a3a' },
    { x: -58, w: 5, h: 3.6, floors: 1, style: 'brick', roof: '#b4533a' },
    { x: -49, w: 6, h: 5.2, floors: 2, style: 'plaster', roof: '#3b6ea5' },
    { x: -40, w: 4.5, h: 3.6, floors: 1, style: 'wood', roof: '#7c5a9e' },
    { x: -16, w: 7, h: 5.4, floors: 2, style: 'plaster', roof: '#9f3a2a', sign: 'TAVERNA' },
    { x: -6.5, w: 5, h: 3.8, floors: 1, style: 'stone', roof: '#4b5563', sign: 'FORJA' },
  ];
  if (th.town === 'village') {
    // vila com casas
    houses.forEach((hs, i) => buildHouse(scene, hs.x, -7, hs.w, hs.h, 4, hs.style, hs.roof, hs.floors, hs.sign, 100 + i));
    const townProps: [PropKind, number, number][] = [
      ['well', -31, -3.4], ['stall', -25, -3.7], ['barrel', -22.2, -3.0], ['crate', -21.2, -3.2], ['barrel', -9.4, -3.1],
      ['crate', -3.6, -3.0], ['flowers', -35, -2.9], ['flowers', -19, -2.8], ['flowers', -44, -2.9], ['bush', -27.5, -5.2],
    ];
    townProps.forEach(([k, x, z]) => placeSprite(scene, propSprite(k), x, z));
  } else {
    // acampamento: barracas, fogueiras e caixas + vegetação do próprio cenário
    for (const [x, sc] of [[-62, 1.2], [-50, 1.1], [-38, 1.25], [-14, 1.15]] as [number, number][]) placeSprite(scene, propSprite('tent', sc), x, -4.2);
    for (const x of [-56, -32, -20, -6]) placeSprite(scene, propSprite('campfire'), x, -3.0);
    [['crate', -44, -3.2], ['barrel', -43, -3.0], ['stall', -26, -3.8], ['crate', -9, -3.1]].forEach(([k, x, z]) => placeSprite(scene, propSprite(k as PropKind), x as number, z as number));
    for (let x = -70; x < -2; x += 6 + r() * 4) placeSprite(scene, propSprite(th.trees[0][Math.floor(r() * th.trees[0].length)] as PropKind, 1.2), x, -7.5 - r() * 3);
  }
  for (let x = -60; x <= -4; x += 8) placeSprite(scene, propSprite('lamp'), x, -2.75);
  for (let x = -56; x <= -4; x += 8) placeSprite(front, propSprite('lamp'), x, 2.75);
  [['barrel', -12, 3.4], ['crate', -47, 3.3]].forEach(([k, x, z]) =>
    placeSprite(front, propSprite(k as PropKind), x as number, z as number));

  // muralha + portão (x = 0 = saída da cidade = 0% do ato)
  const stone = new THREE.MeshLambertMaterial({ map: wallTex('stone') });
  const tower = (z: number, parent: THREE.Object3D) => {
    const t = new THREE.Mesh(tiledBox(2.2, 6.5, 2.2, { top: 2, front: 2, side: 2 }), stone);
    t.position.set(0, 3.25, z);
    parent.add(t);
    for (const dx of [-0.8, 0, 0.8]) for (const dz of [-0.8, 0.8]) {
      const c = new THREE.Mesh(tiledBox(0.5, 0.6, 0.5, { top: 2, front: 2, side: 2 }), stone);
      c.position.set(dx, 6.8, z + dz);
      parent.add(c);
    }
  };
  tower(-3.6, scene);
  tower(3.6, front);
  const beam = new THREE.Mesh(tiledBox(1.6, 1.2, 9.4, { top: 2, front: 2, side: 2 }), stone);
  beam.position.set(0, 5.6, 0);
  scene.add(beam);
  const wall = new THREE.Mesh(tiledBox(1.4, 3, 12, { top: 2, front: 2, side: 2 }), stone);
  wall.position.set(0, 1.5, -10.6);
  scene.add(wall);
  placeSprite(scene, propSprite('bannerRed'), -1.2, -2.45, 2.6);
  placeSprite(scene, propSprite('bannerRed'), 1.2, -2.45, 2.6);
  const sign = textSprite(act.townName.toUpperCase(), '#fde68a', 1.1);
  sign.position.set(0, 6.9, 0);
  scene.add(sign);

  // moradores
  const villagers: World['villagers'] = [];
  ([[-37, -2.9], [-28.5, -3.1], [-20, -3.3], [-11.5, -3.0], [-52, -3.0]] as [number, number][]).forEach(([x, z], i) => {
    const set = villagerSprite(i);
    villagers.push({ sprite: placeSprite(scene, set, x, z), set, phase: i * 1.7, baseY: 0 });
  });
  const vf = villagerSprite(4);
  villagers.push({ sprite: placeSprite(front, vf, -30, 3.0), set: vf, phase: 3.3, baseY: 0 });

  // ---------------- floresta ----------------
  const pickFrom = (list: string[]) => list[Math.floor(r() * list.length)] as PropKind;
  const treeFor = (x: number): PropKind => {
    const p = x / L;
    return pickFrom(th.trees[p < 0.4 ? 0 : p < 0.8 ? 1 : 2]);
  };
  const scales = [1, 1.15, 1.3];
  for (let x = 3; x < L + 60; x += 2.4 + r() * 2.6) placeSprite(scene, propSprite(treeFor(x), scales[Math.floor(r() * 3)]), x, -3.6 - r() * 2.6);
  for (let x = -70; x < L + 60; x += 2.2 + r() * 2.2) {
    const kind: PropKind = x < 0 ? pickFrom(th.trees[0]) : treeFor(x);
    placeSprite(scene, propSprite(kind, 1.5), x, -10 - r() * 10);
  }
  const smallFor = (_x: number): PropKind => pickFrom(th.smalls);
  for (let x = 2; x < L + 60; x += 1.2 + r() * 2.5) placeSprite(scene, propSprite(smallFor(x)), x, -2.55 - r() * 0.8);
  for (let x = -70; x < L + 60; x += 1.5 + r() * 3) {
    if (x > -4 && x < 4) continue;
    placeSprite(front, propSprite(x < 0 ? (snow ? 'rock' : smallFor(x)) : smallFor(x)), x, 2.7 + r() * 2.8);
  }

  // sem checkpoints: as fases são curtas e cada uma termina num chefe
  const obelisks: World['obelisks'] = [];

  // ---------------- arena do boss ----------------
  for (const dx of [-1, 10]) {
    const p = new THREE.Mesh(tiledBox(1.2, 7, 1.2, { top: 2, front: 2, side: 2 }), stone);
    p.position.set(L + dx, 3.5, -3.6);
    scene.add(p);
    placeSprite(scene, propSprite('bannerRed', 1.2), L + dx, -2.95, 3.2);
  }
  const bossLabel = textSprite('BOSS', '#fb7185', 1.3);
  bossLabel.position.set(L + 4.5, 7.6, -3.6);
  scene.add(bossLabel);

  // ---------------- parallax pintado (montanhas com névoa + florestas distantes) ----------------
  const layer = (tex: THREE.Texture, tileW: number, factor: number, z: number) => {
    const t = tex.clone();
    t.needsUpdate = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
    mesh.position.z = z;
    mesh.renderOrder = -1;
    scene.add(mesh);
    return { mesh, tex: t, tileW, factor };
  };
  const peaks = th.ground === 'snow' || th.ground === 'cloud' || th.ground === 'grass';
  const conifer = th.ground === 'snow' || th.ground === 'grass';
  const layers = [
    layer(mountainRangeTex(th.mountains[0], th.fog, peaks, true, act.id * 3), 90, 0.05, -95),
    layer(mountainRangeTex(th.mountains[1], th.fog, peaks, false, act.id * 5 + 1), 70, 0.1, -75),
    layer(forestRowTex(th.treeline, th.fog, th.ground === 'snow', 0.55, act.id * 7), 46, 0.22, -48),
    layer(forestRowTex(th.treeline, th.fog, th.ground === 'snow', 0.25, act.id * 11 + 2), 36, 0.36, -30),
  ];
  if (!conifer) { layers[2].mesh.visible = false; }
  // [largura, altura, base y] por câmera
  const layout: Record<ViewMode, [number, number, number][]> = {
    '2d': [[200, 8.4, 0.6], [180, 7.2, 0.2], [140, 4.2, 0.2], [120, 3.4, -0.2]],
    '2.5d': [[420, 22, -2], [340, 17, -2.5], [240, 8, -1.5], [190, 6, -1]],
  };

  return {
    root: scene,
    actId: act.id,
    biome: act.biome,
    dispose() {
      parentScene.remove(scene);
      scene.traverse((o) => {
        if (o instanceof THREE.Sprite) {
          if (o.userData.ownMap) { o.material.map?.dispose(); o.material.dispose(); }
          return; // materiais de sprite são cacheados e a geometria do Sprite é compartilhada
        }
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      for (const ly of layers) ly.tex.dispose();
    },
    front,
    obelisks,
    villagers,
    setViewMode(mode) {
      front.visible = mode === '2.5d';
      layers.forEach((ly, i) => {
        const [w, h, y] = layout[mode][i];
        ly.mesh.scale.set(w, h, 1);
        ly.mesh.position.y = y + h / 2;
        ly.tex.repeat.set(w / ly.tileW, 1);
      });
    },
    update(camX, time) {
      for (const ly of layers) {
        ly.mesh.position.x = camX;
        ly.tex.offset.x = (camX * ly.factor) / ly.tileW;
      }
      for (const v of villagers) {
        const f = Math.floor(time * 1.5 + v.phase) % 2;
        v.sprite.material = spriteMat(v.set.frames[f]);
        v.sprite.position.y = v.baseY + Math.abs(Math.sin(time * 2 + v.phase)) * 0.05;
      }
    },
  };
}

function buildHouse(scene: THREE.Object3D, x: number, z: number, w: number, h: number, d: number, style: WallStyle, roof: string, floors: number, sign: string | undefined, seed: number) {
  const wall = new THREE.MeshLambertMaterial({ map: wallTex(style) });
  const facade = new THREE.MeshLambertMaterial({ map: facadeTex(style, w, h, { floors, sign, seed }) });
  const body = new THREE.Mesh(tiledBox(w, h, d, { top: 2, front: w, frontV: h, side: 2 }), [wall, wall, wall, wall, facade, wall]);
  body.position.set(x, h / 2, z);
  scene.add(body);

  const rh = w * 0.42, ov = 0.45;
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2 - ov, 0), new THREE.Vector2(w / 2 + ov, 0), new THREE.Vector2(0, rh)]);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 0.7, bevelEnabled: false });
  rg.translate(0, 0, -(d + 0.7) / 2);
  const roofMesh = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ map: roofTex(roof) }));
  roofMesh.position.set(x, h - 0.05, z);
  scene.add(roofMesh);

  const ch = new THREE.Mesh(tiledBox(0.6, 1.4, 0.6, { top: 2, front: 2, side: 2 }), new THREE.MeshLambertMaterial({ map: wallTex('brick') }));
  ch.position.set(x + w * 0.25, h + rh * 0.55, z - 0.6);
  scene.add(ch);
}
