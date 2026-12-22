/** Giza, c. 2500 BCE. North is -z; the harbour and floodplain lie east (+x). */
import * as THREE from 'three';
import { WorldBuilder } from '../../kit/builder';
import { beast, flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm, smoothstep } from '../../kit/math';
import { emitter, fire } from '../../kit/particles';
import { people, type Person } from '../../kit/people';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import { water } from '../../kit/water';
import type { BuildContext, Source, World } from '../../core/types';

const LEHNER: Source = { title: 'AERA: Lost City of the Pyramid Builders excavations', url: 'https://aeraweb.org/' };
const MERER: Source = { title: 'P. Tallet, Les papyrus de la mer Rouge I: le « journal de Merer » (IFAO, 2017)', url: 'https://www.ifao.egnet.net/uploads/publications/sommaires/IF1150.pdf' };
const GIZA: Source = { title: 'UNESCO: Memphis and its Necropolis', url: 'https://whc.unesco.org/en/list/86/' };

const WATER_Y = -0.45;
const HARBOUR = 27;

function height(x: number, z: number): number {
  const dunes = smoothstep(55, 110, Math.hypot(x * 0.8, z + 30)) * (1 - smoothstep(10, 40, x));
  let h = dunes * (fbm(x * 0.025, z * 0.025, 4) * 9 - 2) + (fbm(x * 0.15, z * 0.15, 3) - 0.5) * 0.12;
  const basin = smoothstep(HARBOUR, HARBOUR + 5, x) * (1 - smoothstep(58, 66, x));
  h = h * (1 - basin) - basin * 2.2;
  return h;
}

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 2500);
  const size = ctx.quality.textureSize;
  const limestone = pbr('blocks', size, { color: 0xf3e9d2, worldScale: 0.22 });
  const casing = pbr('plaster', size, { color: 0xfff4de, worldScale: 0.05, roughness: 0.5 });
  const core = pbr('blocks', size, { color: 0xd4ab74, worldScale: 0.16 });
  const granite = pbr('stone', size, { color: 0xa4604d, worldScale: 0.3, roughness: 0.45 });
  const mud = pbr('plaster', size, { color: 0xb8875a, worldScale: 0.35 });
  const wood = pbr('wood', size, { color: 0x9a6b3c, worldScale: 0.5 });
  const thatch = pbr('thatch', size, { color: 0xb99a55, worldScale: 0.4 });
  const linen = flat(0xf2ead8, { side: THREE.DoubleSide });
  const pottery = flat(0xa4522e, { roughness: 0.6 });
  const gold = flat(0xd8b25c, { metalness: 1, roughness: 0.22 });
  const sandStone = pbr('stone', size, { color: 0xd8b076, worldScale: 0.12 });

  b.bounds = { minX: -48, maxX: 40, minZ: -82, maxZ: 42 };
  b.spawn = { x: 0, z: 28, yaw: 0 };
  b.portal = [0, 0, 34];
  b.weather = ['clear', 'cloudy', 'dust', 'fog'];
  b.startHour = 9;
  b.grade = { tint: [1.05, 1, 0.92], saturation: 1.1, contrast: 1.07, vignette: 0.28, bloom: 0.28 };
  b.skyKeys = [
    { t: 0, zenith: 0x0a1533, horizon: 0x223660, ground: 0x2a2014, sun: 0xb8ccff, sunIntensity: 1.1, hemi: 0.95, fog: 0x17213a, fogDensity: 0.0028, exposure: 1.35 },
    { t: 5.5, zenith: 0x27407a, horizon: 0xe2906a, ground: 0x4a3524, sun: 0xffa066, sunIntensity: 1.2, hemi: 0.6, fog: 0xb98773, fogDensity: 0.0034 },
    { t: 8, zenith: 0x3d79c9, horizon: 0xf0d9ae, ground: 0x8a6b44, sun: 0xfff0cf, sunIntensity: 2.6, hemi: 0.75, fog: 0xe3cda6, fogDensity: 0.0022, exposure: 0.95 },
    { t: 12, zenith: 0x2f6fc8, horizon: 0xd9e2e4, ground: 0xa08055, sun: 0xfffaee, sunIntensity: 3.1, hemi: 0.85, fog: 0xdcd3bd, fogDensity: 0.0018, exposure: 0.88 },
    { t: 17.5, zenith: 0x30528f, horizon: 0xf4a45c, ground: 0x6d4a2c, sun: 0xffb35e, sunIntensity: 2.4, hemi: 0.6, fog: 0xd99a64, fogDensity: 0.0026 },
    { t: 19.5, zenith: 0x131c40, horizon: 0x74405a, ground: 0x221710, sun: 0xff7a55, sunIntensity: 0.6, hemi: 0.45, fog: 0x3b2a44, fogDensity: 0.003, exposure: 1.1 },
  ];

  const green = (x: number, z: number) => smoothstep(12, 22, x + (fbm(x * 0.1, z * 0.1) - 0.5) * 14) * smoothstep(-44, -30, z + (fbm(z * 0.1, x * 0.1) - 0.5) * 12);
  const sand = new THREE.Color(0xdcb57c), field = new THREE.Color(0x71803a), wet = new THREE.Color(0x6b5538), tmp = new THREE.Color();
  terrain(b, {
    size: 440, height, texture: 'sand', texelScale: 0.13,
    color: (x, z, h) => {
      tmp.copy(sand).offsetHSL(0, 0, (fbm(x * 0.06, z * 0.06) - 0.5) * 0.09).lerp(field, green(x, z) * (x < HARBOUR + 4 || x > 56 ? 0.9 : 0));
      return (h < -0.2 ? tmp.lerp(wet, 0.8) : tmp).getHex();
    },
  });
  b.surfaceAt = (x, z) => (b.groundHeight(x, z) < WATER_Y ? 'water' : x > HARBOUR - 4 && z > -34 && z < 14 ? 'stone' : green(x, z) > 0.5 ? 'grass' : 'sand');
  water(b, { width: 70, depth: 440, x: 62, y: WATER_Y, color: 0x1c4a3c });

  // ── Pyramids ──────────────────────────────────────────────
  const pyramid = (x: number, z: number, base: number, h: number, mat: THREE.Material, capped: boolean) => {
    const half = base / Math.SQRT2;
    b.add(new THREE.ConeGeometry(half, h, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), mat, { x, z, y: h / 2 - 0.5 }, false, true);
    if (capped) b.add(new THREE.ConeGeometry(half * 0.045, h * 0.045, 4, 1).rotateY(Math.PI / 4), gold, { x, z, y: h * 0.978 }, false, false);
  };
  pyramid(62, -205, 108, 68, casing, true);    // Khufu, north-east
  pyramid(-58, -165, 104, 67, casing, true);   // Khafre, south-west of Khufu
  for (const z of [-182, -196, -210]) pyramid(132, z, 11, 7, casing, false); // queens' pyramids east of Khufu

  // Menkaure's pyramid, unfinished: stepped courses, granite casing at the base, supply ramp.
  for (let i = 0; i < 9; i++) {
    const w = 40 - i * 3.6;
    b.box(w, 2, w, core, { x: -78, z: -48, y: i * 2 - 0.2 });
  }
  b.box(41.2, 2.2, 41.2, granite, { x: -78, z: -48, y: -0.5 });
  b.add(new THREE.BoxGeometry(34, 1.2, 6), mud, { x: -47, z: -48, y: 4.2, rz: -0.27 });
  b.colliders.push({ kind: 'box', x: -77, z: -48, hx: 21, hz: 21 }, { kind: 'box', x: -47, z: -48, hx: 16, hz: 3.2 });
  b.minimap.push({ type: 'rect', x: -78, z: -48, w: 41, h: 41, color: '#8d7350' });

  // ── Great Sphinx ──────────────────────────────────────────
  const sx = 4, sz = -68;
  // Local +z is the face; the statue looks east (+x).
  const east = Math.PI / 2;
  b.box(9, 0.7, 22, sandStone, { x: sx, z: sz, ry: east });
  b.colliders.push({ kind: 'box', x: sx + 1, z: sz, hx: 12, hz: 4.8 });
  const lion = (geo: THREE.BufferGeometry, x: number, y: number, z: number, s: [number, number, number], mat: THREE.Material = sandStone, rx = 0) => b.add(geo, mat, { x: sx + z, y, z: sz - x, s, rx, ry: east });
  const ball = () => new THREE.SphereGeometry(1, 28, 20);
  lion(ball(), 0, 3.6, -3, [2.9, 2.8, 7]);               // body
  lion(ball(), 0, 3.4, -8, [3.6, 3.2, 3.6]);             // haunches
  lion(ball(), 0, 4.6, 3, [2.7, 3.6, 2.8]);              // chest
  for (const s of [-1.9, 1.9]) lion(new THREE.CapsuleGeometry(0.85, 6, 6, 12).rotateX(Math.PI / 2), s, 1.8, 7.4, [1, 0.9, 1]);
  lion(new THREE.CylinderGeometry(1.1, 1.5, 2.2, 16), 0, 7.4, 4, [1, 1, 1]);
  lion(ball(), 0, 9.3, 4.4, [1.55, 1.85, 1.55], pbr('stone', size, { color: 0xc77b52, worldScale: 0.3 }));
  // Nemes headcloth with stripes, lappets and uraeus.
  const nemesBlue = flat(0x2c5a8c), nemesGold = flat(0xd6a63e, { metalness: 0.3, roughness: 0.5 });
  for (let i = 0; i < 7; i++) lion(new THREE.CylinderGeometry(1.75 + i * 0.16, 1.86 + i * 0.16, 0.36, 24, 1, true, Math.PI * 0.32, Math.PI * 1.36), 0, 10.6 - i * 0.36, 4.2, [1, 1, 0.82], i % 2 ? nemesBlue : nemesGold);
  lion(new THREE.SphereGeometry(1.75, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), 0, 10.0, 4.1, [1, 0.8, 0.95], nemesGold);
  // Flaring side drapes falling to the shoulders, with lappets over the chest.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) lion(new THREE.BoxGeometry(0.75 + i * 0.13, 0.36, 0.9), s * (1.45 + i * 0.07), 10.1 - i * 0.36, 4.3, [1, 1, 1], i % 2 ? nemesBlue : nemesGold);
    for (let i = 0; i < 6; i++) lion(new THREE.BoxGeometry(0.75, 0.4, 0.3), s * 1.25, 7.6 - i * 0.4, 5.5, [1, 1, 1], i % 2 ? nemesGold : nemesBlue);
  }
  lion(new THREE.ConeGeometry(0.18, 0.7, 8), 0, 10.7, 5.6, [1, 1, 1], gold, 0.35);
  for (const s of [-0.55, 0.55]) lion(ball(), s, 9.55, 5.82, [0.22, 0.1, 0.08], flat(0x1a120c));
  lion(new THREE.ConeGeometry(0.24, 0.62, 8), 0, 9.05, 6, [1, 1, 1]);
  lion(new THREE.BoxGeometry(0.75, 0.12, 0.1), 0, 8.45, 5.82, [1, 1, 1], flat(0x8d4a32));

  // ── Valley temple: granite pillar hall ────────────────────
  const tx = 24, tz = -56;
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    b.box(1.3, 5, 1.3, granite, { x: tx + s * 3, z: tz - 5 + i * 3.4, solid: true });
  }
  for (const s of [-1, 1]) b.box(1.6, 0.9, 12.5, granite, { x: tx + s * 3, z: tz + 0.1, y: 5 });
  b.box(1, 6, 15, limestone, { x: tx + 6.5, z: tz, solid: true });
  b.box(1, 6, 15, limestone, { x: tx - 6.5, z: tz, solid: true });
  b.box(14, 6, 1, limestone, { x: tx, z: tz - 7.5, solid: true });
  for (const s of [-1, 1]) b.box(4.6, 6, 1, limestone, { x: tx + s * 4.6, z: tz + 7.5, solid: true });
  b.box(4.6, 1.1, 1.2, granite, { x: tx, z: tz + 7.5, y: 4.6 });
  b.add(new THREE.PlaneGeometry(13, 15), flat(0xe8e0cd, { roughness: 0.2, metalness: 0.15 }), { x: tx, z: tz, y: 0.06, rx: -Math.PI / 2 }, false);
  // Seated royal statue.
  const diorite = flat(0x33403a, { roughness: 0.25, metalness: 0.4 });
  b.box(1.4, 1.1, 1.6, diorite, { x: tx, z: tz - 6, solid: true });
  b.add(new THREE.CapsuleGeometry(0.42, 0.9, 6, 12), diorite, { x: tx, y: 2.2, z: tz - 6.3 });
  b.add(new THREE.SphereGeometry(0.34, 16, 12), diorite, { x: tx, y: 3.3, z: tz - 6.3 });
  b.box(0.95, 0.35, 0.9, diorite, { x: tx, y: 1.1, z: tz - 5.8 });
  for (const s of [-0.28, 0.28]) b.box(0.3, 1.1, 0.35, diorite, { x: tx + s, z: tz - 5.35 });

  // ── Harbour: quay, boats, cargo ───────────────────────────
  b.box(5, 0.5, 48, limestone, { x: HARBOUR - 2, z: -10, y: -0.38 });
  b.colliders.push({ kind: 'box', x: HARBOUR + 3, z: -10, hx: 2.3, hz: 60 }, { kind: 'box', x: HARBOUR + 3, z: 30, hx: 2.3, hz: 30 }, { kind: 'box', x: HARBOUR + 3, z: -76, hx: 2.3, hz: 16 });
  for (let z = -30; z <= 10; z += 8) b.cylinder(0.18, 0.2, 1.4, wood, { x: HARBOUR + 0.2, z, y: -0.4 });
  const boat = (x: number, z: number, len: number, sail: boolean, ry: number) => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), wood);
    hull.scale.set(len * 0.16, 1.3, len / 2);
    hull.position.y = 0.55;
    g.add(hull);
    const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 24), wood);
    deck.rotation.x = -Math.PI / 2;
    deck.scale.set(len * 0.155, len * 0.49, 1);
    deck.position.y = 0.5;
    g.add(deck);
    for (const end of [-1, 1]) { // raised stem and stern posts
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, len * 0.22, 8), wood);
      post.position.set(0, 1.3, end * len * 0.49);
      post.rotation.x = end * 0.5;
      g.add(post);
    }
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(len * 0.17, 0.9, len * 0.2), thatch);
    cabin.position.set(0, 0.95, len * 0.2);
    g.add(cabin);
    if (sail) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 7, 8), wood);
      mast.position.set(0, 4, -len * 0.05);
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 6), wood);
      yard.rotation.z = Math.PI / 2;
      yard.position.set(0, 7, -len * 0.05);
      const cloth = new THREE.PlaneGeometry(4, 4.6, 12, 12);
      const p = cloth.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, -Math.cos(p.getX(i) / 4 * Math.PI) * 0.6 * (1 - Math.abs(p.getY(i)) / 4));
      cloth.computeVertexNormals();
      const s = new THREE.Mesh(cloth, linen);
      s.position.set(0, 4.6, -len * 0.05);
      g.add(mast, yard, s);
    } else {
      for (let i = 0; i < 4; i++) {
        const block = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1.1), limestone);
        block.position.set(0, 0.9, -len * 0.25 + i * 1.3);
        g.add(block);
      }
    }
    g.position.set(x, WATER_Y, z);
    g.rotation.y = ry;
    b.object(g);
    const phase = b.rand(0, 6);
    b.onUpdate((_, c) => {
      g.position.y = WATER_Y + Math.sin(c.time * 0.9 + phase) * 0.07;
      g.rotation.z = Math.sin(c.time * 0.7 + phase) * 0.025;
    });
  };
  boat(32, -18, 12, false, 0.05);
  boat(33.5, 4, 14, true, -0.08);
  boat(48, -50, 13, true, 0.6);
  b.minimap.push({ type: 'rect', x: HARBOUR + 20, z: -20, w: 34, h: 150, color: '#1f4f63' }, { type: 'rect', x: HARBOUR - 2, z: -10, w: 5, h: 48, color: '#a99d85' });
  for (let i = 0; i < 9; i++) b.box(1.3, 0.9, 1, limestone, { x: 20 + (i % 3) * 1.5, z: -28 + Math.floor(i / 3) * 1.4, ry: b.rand(-0.1, 0.1), solid: true });

  // ── Workers' town: mudbrick houses, bakery, storage ───────
  const house = (x: number, z: number, w: number, d: number, ry = 0) => {
    b.box(w, 2.6, d, mud, { x, z, ry, solid: true });
    b.box(w + 0.3, 0.22, d + 0.3, thatch, { x, z, ry, y: 2.6 });
    for (let i = 0; i < 4; i++) b.box(0.12, 0.12, d + 0.7, wood, { x: x - w * 0.36 + (i * w) / 4, z, y: 2.42 });
    const fx = x + Math.sin(ry) * (d / 2 + 0.03), fz = z + Math.cos(ry) * (d / 2 + 0.03);
    b.box(0.9, 1.8, 0.08, flat(0x241609), { x: fx, z: fz, ry });
    b.box(1.2, 0.16, 0.16, wood, { x: fx, z: fz, ry, y: 1.82 });
    b.minimap.push({ type: 'rect', x, z, w, h: d, color: '#8b6442' });
  };
  house(-18, 14, 6, 5, Math.PI / 2);
  house(-19, 5, 7, 5, Math.PI / 2);
  house(-29, 10, 6, 6, Math.PI / 2);
  house(-31, -1, 8, 5);
  house(-17, -6, 5, 5, 0.3);
  house(-28, 24, 7, 6, Math.PI);
  house(-15, 27, 5, 5, Math.PI);
  const jar = new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.3, 0.3], [0.31, 0.52], [0.18, 0.72], [0.2, 0.82]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  for (const p of b.scatter(b.count(26), [-23, -12, -2, 22], (x) => x > -16 || x < -22)) {
    b.add(jar.clone(), pottery, { x: p.x, z: p.z, s: b.rand(0.7, 1.2) });
    b.colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 0.25 });
  }
  jar.dispose();
  // Bakery: ovens, bread moulds, awning.
  for (const [x, z] of [[-11, 4], [-11, 7]] as const) {
    b.cylinder(0.75, 0.95, 0.8, mud, { x, z, solid: true });
    fire(b, x, 0.9, z, 0.6);
  }
  for (let i = 0; i < 12; i++) b.cylinder(0.2, 0.12, 0.22, pottery, { x: -9.2 + (i % 4) * 0.48, z: 9 + Math.floor(i / 4) * 0.48 });
  for (const [x, z] of [[-13.5, 2.5], [-7.5, 2.5], [-13.5, 11], [-7.5, 11]] as const) b.cylinder(0.09, 0.09, 2.7, wood, { x, z, solid: true });
  b.add(new THREE.PlaneGeometry(6.4, 8.9, 1, 1), linen, { x: -10.5, z: 6.75, y: 2.72, rx: -Math.PI / 2 });
  b.audio.push({ kind: 'market', position: [-12, 1.5, 6], volume: 0.55, radius: 22 });

  // Torches along the lanes so the settlement reads at night.
  for (const [x, z] of [[-14, 18], [-13, -3], [18, -8], [18, 12]] as const) {
    b.cylinder(0.07, 0.09, 2.1, wood, { x, z, solid: true });
    fire(b, x, 2.2, z, 0.45);
  }

  // Scribe's station under a shade.
  b.box(1.2, 0.35, 0.8, wood, { x: 12, z: 8, solid: true });
  b.box(0.5, 0.02, 0.36, linen, { x: 12, z: 8, y: 0.36 });
  for (const [x, z] of [[10.8, 6.8], [13.2, 6.8], [10.8, 9.6], [13.2, 9.6]] as const) b.cylinder(0.07, 0.07, 2.4, wood, { x, z });
  b.add(new THREE.PlaneGeometry(2.9, 3.3), linen, { x: 12, z: 8.2, y: 2.4, rx: -Math.PI / 2 });

  // ── Hauling crew with sledge (moves as one) ───────────────
  const sledge = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.BoxGeometry(2, 1.4, 2.4), limestone);
  stone.position.y = 0.95;
  sledge.add(stone);
  for (const s of [-0.85, 0.85]) {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.25, 3.4), wood);
    runner.position.set(s, 0.13, 0);
    sledge.add(runner);
  }
  for (const s of [-0.7, 0.7]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 6.4, 5), thatch);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(s, 0.85, -4.3);
    sledge.add(rope);
  }
  sledge.position.set(-36, 0, 2);
  sledge.rotation.y = -0.15;
  b.object(sledge);
  b.colliders.push({ kind: 'box', x: -36, z: -1, hx: 1.6, hz: 6 });
  for (let z = -8; z > -34; z -= 2.5) b.box(3, 0.08, 0.3, wood, { x: -37.5, z, y: 0.02 }); // track timbers toward the ramp

  // ── People and animals ────────────────────────────────────
  const kilt = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const skin = b.pick([0x9a5f38, 0xa86b42, 0x8a5232, 0xb0744a]); // bare torso: same tone everywhere
    return { path, skin, top: skin, bottom: 0xede4cf, skirt: 'short', head: b.pick(['hair', 'hair', 'cloth'] as const), headColor: b.pick([0x17100b, 0xe6dcc3]), ...extra };
  };
  const dress = (path: [number, number][], extra: Partial<Person> = {}): Person => ({ path, top: 0xf0e8d6, bottom: 0xf0e8d6, skirt: 'long', head: 'hair', headColor: 0x14100d, ...extra });
  const crew: Person[] = [];
  for (let i = 0; i < 4; i++) for (const s of [-0.75, 0.75]) crew.push(kilt([[-36 + s + (4 + i * 1.3) * 0.15, -2 - i * 1.3]], { activity: 'work', yaw: Math.PI + 0.15 }));
  people(b, [
    ...crew,
    kilt([[-11.9, 5.5]], { activity: 'work', yaw: Math.PI / 2 }),
    dress([[-9, 8.2]], { activity: 'work', yaw: 0 }),
    dress([[-13, 11.5], [-4, 13], [4, 8], [-6, 4]]),
    kilt([[12, 8.8]], { activity: 'sit', yaw: Math.PI, head: 'hair' }),
    kilt([[14.2, 8]], { activity: 'talk', yaw: -Math.PI / 2 }),
    kilt([[22, -24], [23, 2], [21, 3], [20, -23]]),
    kilt([[23, -20], [16, -14], [4, -12], [16, -15]]),
    kilt([[25, -2]], { activity: 'work', yaw: Math.PI / 2 }),
    kilt([[-22, 0], [-40, -8], [-40, -28], [-24, -12]]),
    kilt([[5, -48], [-6, -50], [-8, -40], [8, -42]]),
    dress([[20, -46], [24, -50], [23, -58], [25, -50]], { speed: 0.7 }),
    kilt([[2, 2], [12, -4], [14, 14], [-2, 16]]),
    kilt([[-4.5, -40]], { activity: 'talk', yaw: Math.PI / 2 }),
    dress([[-3.2, -40]], { activity: 'talk', yaw: -Math.PI / 2 }),
    ...Array.from({ length: b.count(10) }, () => {
      const cx = b.rand(-34, -4), cz = b.rand(-30, -14);
      return kilt([[cx, cz], [cx + b.rand(-7, 7), cz + b.rand(-7, 7)], [cx + b.rand(-7, 7), cz + b.rand(-5, 5)]]);
    }),
  ]);
  beast(b, { path: [[14, -18], [18, 4], [8, 14], [6, -10]], length: 1.9, color: 0x8b8176, speed: 0.7, neck: 0.22, tail: 0.25 });
  beast(b, { path: [[20, 20], [22, 32], [16, 30]], length: 2.6, color: 0x7a4a2c, speed: 0.35, neck: 0.14, horns: 0, tail: 0.3 });
  flock(b, 26, [38, 16, -20], 34, 0xf2f2ee, 0.55);

  // ── Planting and atmosphere ───────────────────────────────
  plant(b, 'palm', [...b.scatter(b.count(40), [16, 25, 14, 80]), ...b.scatter(b.count(30), [58, 90, -110, 70]), { x: 18, z: -36 }, { x: 15, z: -40 }, { x: -8, z: 18 }, { x: -24, z: 18 }, { x: 10, z: 26 }, { x: -12, z: -10 }], { solid: true, scale: [0.85, 1.3] });
  plant(b, 'reed', b.scatter(b.count(150), [HARBOUR, HARBOUR + 2.5, 15, 90]).concat(b.scatter(b.count(100), [HARBOUR, HARBOUR + 2.5, -130, -36])), { scale: [0.8, 1.4] });
  plant(b, 'grass', b.scatter(b.count(700), [13, 26, 11, 45], (x, z) => green(x, z) > 0.5), { scale: [0.7, 1.2] });
  plant(b, 'shrub', b.scatter(b.count(50), [-60, -40, 10, 60]), { scale: [0.4, 0.9], tint: 0x8a8a52 });
  emitter(b, { count: 500, area: [80, 9, 90], position: [-6, 3, -20], velocity: [0.6, 0, 0.1], color: 0xf0d29a, size: 0.035, opacity: 0.45, drift: 0.5 });
  b.audio.push(
    { kind: 'wind', volume: 0.35 }, { kind: 'birds', position: [24, 6, 16], volume: 0.5, radius: 34 }, { kind: 'insects', position: [18, 0.5, 26], volume: 0.4, radius: 20 },
    { kind: 'water', position: [HARBOUR + 3, 0, -12], volume: 0.8, radius: 24 }, { kind: 'water', position: [HARBOUR + 3, 0, 18], volume: 0.6, radius: 20 },
    { kind: 'crowd', position: [-34, 1.5, -4], volume: 0.45, radius: 24 }, { kind: 'leaves', position: [20, 5, 24], volume: 0.5, radius: 22 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'khufu', title: 'The Great Pyramid of Khufu', position: [30, 1.3, -78], status: 'evidence', radius: 5,
    body: 'Finished a few decades before this moment, it stood about 146 m tall in a smooth casing of fine white Tura limestone. It remained the tallest human-made structure for roughly 3,800 years.',
    note: 'The monument is real. Its size and distance are compressed here so it fits the scene. The gilded capstone you see is speculative: no capstone from this pyramid has been found.', sources: [GIZA] });
  b.poi({ id: 'menkaure', title: 'A pyramid still rising', position: [-30, 1.3, -48], status: 'reconstruction', radius: 4,
    body: 'King Menkaure’s pyramid, the smallest of the three great Giza pyramids, was begun around now. Its lower courses were cased in red granite from Aswan, and it was never completely finished.',
    note: 'Ramps were certainly used to raise stone, but their exact shape is still debated. This straight ramp is one plausible design. Menkaure’s reign dates are uncertain, so work may have begun a little before 2500 BCE.', sources: [GIZA] });
  b.poi({ id: 'sphinx', title: 'The Great Sphinx', position: [4, 1.3, -61], status: 'evidence', radius: 4.5,
    body: 'Carved from the living bedrock of the plateau, most likely under King Khafre: a lion’s body with a royal head wearing the striped nemes headcloth.',
    note: 'Traces of pigment show it was painted. The exact colour scheme shown here is a reconstruction.', sources: [GIZA, LEHNER] });
  b.poi({ id: 'valley-temple', title: 'Khafre’s valley temple', position: [24, 1.4, -51], status: 'evidence', radius: 4,
    body: 'A hall of square red-granite pillars with a pale alabaster floor. Seated statues of the king, including a famous one in dark gneiss, were found here or set along the walls.',
    note: 'The plan is simplified: the real hall is T-shaped with many more pillars.', sources: [GIZA] });
  b.poi({ id: 'harbour', title: 'The harbour that fed the pyramid', position: [23.5, 1.2, -14], status: 'evidence',
    body: 'Boats delivered limestone and supplies along canals and basins near Giza. The logbook of an official named Merer records crews ferrying Tura limestone to Khufu’s monument.',
    note: 'The papyri are the oldest inscribed papyri yet found in Egypt. The quay and boats here are reconstructed.', sources: [MERER] });
  b.poi({ id: 'bakery', title: 'Bread and beer', position: [-9.5, 1.2, 6], status: 'evidence',
    body: 'Excavations south of the Sphinx uncovered bakeries with large bell-shaped pottery moulds, along with evidence of plentiful cattle, sheep, goat and fish.',
    note: 'Pyramid builders were organised, provisioned labourers, not the chained slaves of later legend.', sources: [LEHNER] });
  b.poi({ id: 'sledge', title: 'Hauling stone', position: [-36, 1.3, 4.6], status: 'reconstruction',
    body: 'Blocks travelled on wooden sledges dragged by teams. Wetting the sand just enough sharply reduces the force needed to pull.',
    note: 'A tomb painting showing water poured before a sledge dates from centuries later, so applying it at Giza is an inference.', sources: [{ title: 'Fall et al., Physical Review Letters 112, 175502 (2014)', url: 'https://doi.org/10.1103/PhysRevLett.112.175502' }] });
  b.poi({ id: 'scribe', title: 'The scribe’s ledger', position: [12, 1, 8], status: 'reconstruction',
    body: 'Scribes tracked rations, crews and deliveries with reed brushes on papyrus. Crews had names, such as “Friends of Khufu”, painted as marks on stones.',
    note: 'This particular desk and shade are invented.', sources: [MERER, LEHNER] });

  b.collectible({ id: 'no-camels', title: 'No camels yet', position: [16, 1, -6], status: 'evidence', fact: 'Domestic camels did not become common in Egypt until many centuries later. Donkeys carried the loads.' });
  b.collectible({ id: 'copper', title: 'Copper, not iron', position: [-22, 1, -12], status: 'evidence', fact: 'Masons cut stone with copper chisels and saws, using sand as an abrasive, plus hard dolerite pounders.' });
  b.collectible({ id: 'inundation', title: 'The flood calendar', position: [22, 1, 24], status: 'evidence', fact: 'The farming year had three seasons: inundation, growing and harvest, all set by the Nile.' });
  b.collectible({ id: 'gangs', title: 'Named crews', position: [-42, 1, 14], status: 'evidence', fact: 'Workers’ marks show teams with proud names, organised into phyles that rotated through duties.' });
  b.collectible({ id: 'khufu-ship', title: 'A ship in a pit', position: [6, 1, -30], status: 'evidence', fact: 'A 43 m cedar ship was found dismantled in a pit beside the Great Pyramid and reassembled in modern times.' });

  return b.finish();
}
