/** A composite northern European market town, c. 1200 CE. North is -z; the mill stream runs east (+x). */
import * as THREE from 'three';
import { arcade } from '../../kit/architecture';
import { WorldBuilder } from '../../kit/builder';
import { beast, flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm, smoothstep } from '../../kit/math';
import { emitter, fire } from '../../kit/particles';
import type { Person } from '../../kit/people';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import { water } from '../../kit/water';
import type { BuildContext, Source, World } from '../../core/types';
import { clothed, cottage, frame, lamp, pointedArcade, rig, type HouseMats } from './helpers';

const BROWN: Source = { title: 'R. Allen Brown, English Castles' };
const FITCHEN: Source = { title: 'J. Fitchen, The Construction of Gothic Cathedrals (1961)' };
const DYER: Source = { title: 'C. Dyer, Standards of Living in the Later Middle Ages (1989)' };
const GRENVILLE: Source = { title: 'J. Grenville, Medieval Housing (1997)' };
const HOLT: Source = { title: 'R. Holt, The Mills of Medieval England (1988)' };
const THEOPHILUS: Source = { title: 'Theophilus, On Divers Arts (12th century)' };
const DOMESDAY: Source = { title: 'Open Domesday (the 1086 survey)', url: 'https://opendomesday.org/' };

const WATER_Y = -0.6;

function height(x: number, z: number): number {
  const hills = smoothstep(95, 185, Math.hypot(x, z + 20));
  let h = hills * (fbm(x * 0.018, z * 0.018, 4) * 26 - 3) + (fbm(x * 0.12, z * 0.12, 3) - 0.5) * 0.08;
  const stream = smoothstep(29.8, 32.6, x) * (1 - smoothstep(39, 42, x));
  h = h * (1 - stream) - stream * 1.9;
  return h;
}

/** Distance from (x, z) to a segment. */
function seg(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 1200);
  const size = ctx.quality.textureSize;
  const stone = pbr('blocks', size, { color: 0xc9bfa8, worldScale: 0.3 });
  const paleStone = pbr('blocks', size, { color: 0xe8ddc2, worldScale: 0.42 });
  const rubble = pbr('cobble', size, { color: 0x9a9284, worldScale: 0.45 });
  const trim = pbr('stone', size, { color: 0xd6cab0, worldScale: 0.3 });
  const wood = pbr('wood', size, { color: 0x8a6238, worldScale: 0.55 });
  const beam = pbr('wood', size, { color: 0x4a3322, worldScale: 0.8 });
  const thatch = pbr('thatch', size, { color: 0xc2a361, worldScale: 0.45 });
  const shingle = pbr('tile', size, { color: 0x7d6448, worldScale: 0.6, side: THREE.DoubleSide });
  const iron = flat(0x34363a, { metalness: 0.8, roughness: 0.45 });
  const dark = flat(0x1c140d);
  const hearth = lamp(b, 0x241a10, 0xff9a3c, 1.5);
  const thrown = flat(0x9c5a36, { roughness: 0.65 });
  const sack = flat(0xb39c74, { roughness: 1 });
  const loaf = flat(0xb9772f, { roughness: 0.8 });
  const green = flat(0x5d7a2e);
  const turnip = flat(0xe4dcc4);
  const cloths = [0xd8cdb4, 0x9b4432, 0x496584, 0xb08a3c].map((c) => flat(c, { side: THREE.DoubleSide, roughness: 1 }));
  const mats: HouseMats = {
    daub: [0xf0e6cf, 0xe3cfa4, 0xd9b58c, 0xe9dcc0].map((color) => pbr('plaster', size, { color, worldScale: 0.45 })),
    beam, thatch, door: dark, shutter: wood, hearth, plinth: rubble,
  };

  b.bounds = { minX: -46, maxX: 30, minZ: -79, maxZ: 46 };
  b.spawn = { x: 0, z: 34, yaw: 0 };
  b.portal = [0, 0, 41];
  b.weather = ['cloudy', 'clear', 'rain', 'fog', 'storm'];
  b.startHour = 10;
  b.grade = { tint: [1.02, 1, 0.95], saturation: 1.06, contrast: 1.08, vignette: 0.32, bloom: 0.3 };
  b.skyKeys = [
    { t: 0, zenith: 0x0a1330, horizon: 0x243456, ground: 0x1c1c18, sun: 0xaec4ff, sunIntensity: 1.1, hemi: 0.95, fog: 0x172038, fogDensity: 0.004, exposure: 1.35 },
    { t: 5.5, zenith: 0x34487a, horizon: 0xd99a80, ground: 0x3a3226, sun: 0xffb080, sunIntensity: 1.1, hemi: 0.65, fog: 0xa89090, fogDensity: 0.0075 },
    { t: 8.5, zenith: 0x5a8ac4, horizon: 0xdfe0d4, ground: 0x6c6448, sun: 0xfff0d4, sunIntensity: 2.4, hemi: 0.85, fog: 0xc4cbc4, fogDensity: 0.0042 },
    { t: 12.5, zenith: 0x437fc6, horizon: 0xcfdde6, ground: 0x776d4e, sun: 0xfff8ea, sunIntensity: 2.8, hemi: 0.9, fog: 0xbfcdd2, fogDensity: 0.003, exposure: 0.92 },
    { t: 17.5, zenith: 0x4a6aa0, horizon: 0xf0b478, ground: 0x6e5a44, sun: 0xffc078, sunIntensity: 2.4, hemi: 0.95, fog: 0xc0a088, fogDensity: 0.0038, exposure: 1.12 },
    { t: 19.8, zenith: 0x141d3e, horizon: 0x6a4660, ground: 0x1f1a16, sun: 0xff8060, sunIntensity: 0.6, hemi: 0.55, fog: 0x332c46, fogDensity: 0.005, exposure: 1.15 },
  ];

  // ── Ground: grass, trodden earth and a cobbled market ─────
  const paths: [number, number, number, number, number][] = [
    [0, 52, 0, -48, 4.2], [0, 0, -26, -2, 3], [0, 2, 24, -2, 2.6], [8, 8, 26, 15, 2], [0, -30, -34, -30, 2], [0, -28, 22, -30, 2], [0, -48, 0, -64, 4], [31, 8, -0, 8, 0.1],
  ];
  const worn = (x: number, z: number) => {
    let d = 1e9;
    for (const [ax, az, bx, bz, w] of paths) d = Math.min(d, seg(x, z, ax, az, bx, bz) - w);
    d = Math.min(d, Math.hypot(x, z - 1) - 13, Math.hypot(x + 2, z + 63) - 11);
    return 1 - smoothstep(-0.6, 1.8, d + (fbm(x * 0.3, z * 0.3, 3) - 0.5) * 3);
  };
  const field = (x: number, z: number) => x > 44 || x < -62 || z > 66;
  const grass = new THREE.Color(0x6f7f3c), earth = new THREE.Color(0x80664a), crop = new THREE.Color(0xc29c4c), furrow = new THREE.Color(0x6e5436), bed = new THREE.Color(0x4e4434), tmp = new THREE.Color();
  terrain(b, {
    size: 440, height, texture: 'ground', texelScale: 0.22, segments: ctx.quality.density > 0.5 ? 160 : 120,
    color: (x, z, h) => {
      tmp.copy(grass).offsetHSL((fbm(x * 0.05, z * 0.05) - 0.5) * 0.05, 0, (fbm(x * 0.1, z * 0.1) - 0.5) * 0.1);
      if (field(x, z) && Math.hypot(x, z) < 130) {
        const strip = Math.floor((x + 400) / 11) % 3;
        tmp.lerp(strip === 0 ? crop : strip === 1 ? furrow : grass, strip === 2 ? 0.2 : 0.85).offsetHSL(0, 0, Math.sin(x * 2.4) * 0.025);
      }
      if (h < -0.35) return tmp.lerp(bed, 0.85).getHex();
      return tmp.lerp(earth, worn(x, z) * 0.92).getHex();
    },
  });
  b.surfaceAt = (x, z) => (b.groundHeight(x, z) < WATER_Y ? 'water' : Math.hypot(x, z - 1) < 12 ? 'stone' : worn(x, z) > 0.5 ? 'mud' : 'grass');
  water(b, { width: 13, depth: 440, x: 35.8, y: WATER_Y, color: 0x2a463c });
  b.colliders.push({ kind: 'box', x: 31, z: -10, hx: 0.5, hz: 90 });
  // Cobbled market with a few loose stones at its edge.
  b.add(new THREE.CircleGeometry(12, 48), rubble, { z: 1, y: 0.05, rx: -Math.PI / 2 }, false);
  const cobble = new THREE.IcosahedronGeometry(0.19, 0);
  b.instanced(cobble, rubble, b.scatter(b.count(180), [-13, 13, -12, 14], (x, z) => Math.abs(Math.hypot(x, z - 1) - 12) < 0.7).map((p) => ({ x: p.x, z: p.z, y: -0.03, ry: b.rand(0, 6), s: [b.rand(0.7, 1.4), 0.35, b.rand(0.7, 1.4)] })), undefined, false);

  // ── Curtain wall, gatehouse and keep ──────────────────────
  const merlons = (ax: number, az: number, bx: number, bz: number, y: number, m: THREE.Material) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 1.8), ry = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      b.box(0.95, 0.8, 1.45, m, { x: ax + (bx - ax) * t, z: az + (bz - az) * t, y, ry });
    }
  };
  const wall = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), x = (ax + bx) / 2, z = (az + bz) / 2;
    b.box(len, 6, 1.6, stone, { x, z, ry, solid: true });
    b.box(len + 0.1, 1.1, 2.1, rubble, { x, z, ry });
    b.box(len, 0.3, 1.9, trim, { x, z, ry, y: 5.8 });
    merlons(ax, az, bx, bz, 6, stone);
    b.minimap.push({ type: 'line', x: ax, z: az, x2: bx, z2: bz, color: '#b9b09c' });
  };
  wall(-27, -48, -7, -48);
  wall(7, -48, 27, -48);
  wall(-27, -81, -27, -48);
  wall(27, -81, 27, -48);
  wall(-27, -81, 27, -81);
  const tower = (x: number, z: number, r: number, h: number) => {
    b.cylinder(r, r * 1.08, h, stone, { x, z, solid: true }, 20);
    b.cylinder(r * 1.14, r * 1.14, 0.4, trim, { x, z, y: h - 0.4 }, 20);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      b.box(0.9, 0.9, 0.5, stone, { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, y: h, ry: a });
    }
    for (let i = 0; i < 3; i++) b.box(0.18, 1.1, 0.2, dark, { x, z: z + r * 1.04, y: 2.2 + i * 2.2 });
  };
  for (const [x, z] of [[-27, -48], [27, -48], [-27, -81], [27, -81]] as const) tower(x, z, 2.8, 8.5);
  for (const x of [-5.4, 5.4]) tower(x, -48, 2.5, 9.5);
  // Gate passage: a round arch between the towers, doors swung open.
  const arch = new THREE.Shape([new THREE.Vector2(-3.2, 3.2), new THREE.Vector2(-3.2, 7.6), new THREE.Vector2(3.2, 7.6), new THREE.Vector2(3.2, 3.2), new THREE.Vector2(2.6, 3.2)]);
  arch.absarc(0, 3.2, 2.6, 0, Math.PI, false);
  b.add(new THREE.ExtrudeGeometry(arch, { depth: 2.4, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -1.2), stone, { z: -48 });
  merlons(-3, -48, 3, -48, 7.6, stone);
  for (const s of [-1, 1]) b.box(0.2, 4.6, 2.4, beam, { x: s * 2.9, z: -49.8, ry: s * 0.12 });

  // Square great tower with pilaster buttresses and corner turrets.
  const kz = -71;
  b.box(15, 17, 12, stone, { z: kz, solid: true });
  b.box(16, 2, 13, rubble, { z: kz });
  for (const x of [-7.4, -2.6, 2.6, 7.4]) for (const z of [6.1, -6.1]) b.box(1, 17, 0.45, trim, { x, z: kz + z });
  for (const z of [-4, 0, 4]) for (const x of [7.6, -7.6]) b.box(0.45, 17, 1, trim, { x, z: kz + z });
  for (const x of [-7.3, 7.3]) for (const z of [-5.8, 5.8]) {
    b.box(2.6, 20, 2.6, stone, { x, z: kz + z });
    b.add(new THREE.ConeGeometry(2.1, 3, 4).rotateY(Math.PI / 4), shingle, { x, z: kz + z, y: 21.5 });
  }
  merlons(-6, kz + 6, 6, kz + 6, 17, stone);
  merlons(-6, kz - 6, 6, kz - 6, 17, stone);
  const keepLight = lamp(b, 0x140e08, 0xffa84a, 1.8);
  for (const [y, n] of [[7, 3], [11.5, 3], [14.5, 4]] as const) for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (n === 4 ? 2.6 : 4.8);
    b.box(0.6, 1.3, 0.1, b.random() < 0.6 ? keepLight : dark, { x, z: kz + 6.05, y });
    b.add(new THREE.CircleGeometry(0.3, 10, 0, Math.PI), dark, { x, z: kz + 6.11, y: y + 1.3 }, false);
    b.add(new THREE.TorusGeometry(0.42, 0.11, 6, 12, Math.PI), trim, { x, z: kz + 6.12, y: y + 1.3 }, false);
  }
  // Forebuilding with its raised door.
  b.box(4, 5, 3.2, stone, { x: 4.5, z: kz + 7.6, solid: true });
  b.roof(4.4, 1.6, 3.6, shingle, { x: 4.5, z: kz + 7.6, y: 5 });
  b.box(1.3, 2.3, 0.1, beam, { x: 4.5, z: kz + 9.25 });
  b.minimap.push({ type: 'rect', x: 0, z: kz, w: 16, h: 13, color: '#a59c8a' });
  // Pennant on the keep (no invented heraldry presented as a real family).
  b.cylinder(0.09, 0.09, 5, wood, { x: 7.3, z: kz + 5.8, y: 22 });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.3, 12, 2).translate(1.6, 0, 0), cloths[1]!);
  flag.position.set(7.3, 26.2, kz + 5.8);
  b.object(flag, false);
  const fp = flag.geometry.attributes.position as THREE.BufferAttribute;
  b.onUpdate((_, c) => {
    for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 2 - c.time * 5) * 0.14 * fp.getX(i));
    fp.needsUpdate = true;
  });
  // Bailey: stables and a stack of dressed stone.
  cottage(b, mats, -19, -69, 8, 5, 2.6, Math.PI / 2);
  cottage(b, mats, 19, -66, 7, 5, 2.6, -Math.PI / 2);

  // ── Church under construction ─────────────────────────────
  const cz = -13;
  // Finished Romanesque nave: round arches, clerestory, timber roof.
  for (const z of [cz - 5, cz + 5]) {
    arcade(b, { x: -32, z, bays: 4, bayWidth: 4, height: 6.4, depth: 1, material: paleStone });
    arcade(b, { x: -32, z, y: 6.4, bays: 8, bayWidth: 2, height: 2.6, depth: 0.8, material: paleStone, solid: false });
    b.box(16.2, 0.3, 1.25, trim, { x: -32, z, y: 6.3 });
    b.box(16.2, 0.35, 1.2, trim, { x: -32, z, y: 9 });
  }
  b.roof(16.6, 4.4, 11.8, shingle, { x: -32, z: cz, y: 9.3 });
  // West tower with a pyramid cap.
  b.box(5.5, 17, 7, paleStone, { x: -42.8, z: cz, solid: true });
  for (const y of [6, 11, 16.6]) b.box(5.9, 0.35, 7.4, trim, { x: -42.8, z: cz, y });
  b.add(new THREE.ConeGeometry(4.6, 5, 4).rotateY(Math.PI / 4), shingle, { x: -42.8, z: cz, y: 19.6, s: [0.9, 1, 1.15] });
  for (const s of [-1, 1]) for (const dx of [-0.8, 0.8]) b.box(0.8, 1.8, 0.1, dark, { x: -42.8 + dx, z: cz + s * 3.55, y: 12.5 });
  // Choir rising in the new pointed style: walls at different stages.
  for (const [z, last] of [[cz - 5, 5.4], [cz + 5, 3.2]] as const) {
    pointedArcade(b, { x: -20, z, bays: 2, bayWidth: 4, height: 7.6, depth: 1, material: paleStone });
    b.box(3.2, last, 1, paleStone, { x: -14.4, z, solid: true });
    for (let i = 0; i < 3; i++) b.box(0.8, 0.5, 0.95, paleStone, { x: -15.4 + i * 0.9, z, y: last + (i % 2) * 0.5 });
    b.box(1.4, z > cz ? 6.4 : 9.2, 1.6, trim, { x: -23.9, z, solid: true });
  }
  b.box(1, 2.6, 11, paleStone, { x: -12.6, z: cz, solid: true });
  // Scaffolding: lashed poles, hurdle platforms and ladders.
  for (const z of [cz + 6.4, cz - 6.4]) {
    for (let x = -23; x <= -11; x += 3) {
      b.cylinder(0.09, 0.11, 10.5, wood, { x, z, solid: true }, 7);
      for (const y of [3.3, 6.6]) b.box(0.12, 0.12, 1.6, beam, { x, z: z - Math.sign(z - cz) * 0.6, y });
    }
    for (const y of [3.4, 6.7]) {
      b.box(12.4, 0.12, 1.1, wood, { x: -17, z: z - Math.sign(z - cz) * 0.5, y });
      b.box(12.4, 0.07, 0.07, beam, { x: -17, z, y: y + 1 });
    }
    b.add(new THREE.BoxGeometry(0.07, 7.6, 0.07), beam, { x: -21.5, z: z + 0.05, y: 3.4, rz: 0.42 });
    for (const s of [-0.28, 0.28]) b.add(new THREE.BoxGeometry(0.09, 4.2, 0.09), wood, { x: -9.9 + s, z: z - Math.sign(z - cz) * 0.3, y: 1.75, rz: 0.5 });
    for (let i = 0; i < 9; i++) b.box(0.56, 0.06, 0.08, wood, { x: -8.95 - i * 0.215, z: z - Math.sign(z - cz) * 0.3, y: i * 0.4 + 0.15 });
  }
  // Masons' yard.
  for (let i = 0; i < 11; i++) b.box(0.95, 0.55, 0.65, paleStone, { x: -23 + (i % 6) * 1.15, z: -3.6 + Math.floor(i / 6) * 0.85, ry: b.rand(-0.15, 0.15), solid: true });
  cottage(b, mats, -35, -2, 6, 4, 2.4, Math.PI);
  // Flagged floor, altar step still waiting, and a mason's trestle in the nave.
  for (let i = 0; i < 16; i++) for (let k = 0; k < 9; k++) b.box(0.98, 0.06, 0.98, (i + k) % 3 ? trim : stone, { x: -39.5 + i, z: cz - 4 + k, y: -0.02 });
  b.box(2.4, 0.1, 0.9, wood, { x: -28, z: cz - 2.5, y: 0.85, solid: true });
  for (const x of [-29, -27]) b.box(0.12, 0.85, 0.8, beam, { x, z: cz - 2.5 });
  b.minimap.push({ type: 'rect', x: -29, z: cz, w: 33, h: 12, color: '#cbbd9a' });

  // Treadwheel crane: the wheel turns, the block rises and falls.
  const crane = { x: -8.5, z: -19 };
  b.box(3.6, 0.25, 3, wood, { x: crane.x, z: crane.z });
  for (const s of [-1.25, 1.25]) {
    for (const lean of [-0.3, 0.3]) b.add(new THREE.BoxGeometry(0.22, 3, 0.22), beam, { x: crane.x + lean * 3, z: crane.z + s, y: 1.45, rz: lean });
  }
  b.cylinder(0.2, 0.26, 9, beam, { x: crane.x - 1.6, z: crane.z });
  b.add(new THREE.BoxGeometry(0.26, 0.3, 6), beam, { x: crane.x - 1.6, z: crane.z + 2.2, y: 8.8, rx: -0.12 });
  b.add(new THREE.BoxGeometry(0.16, 0.16, 4.4), beam, { x: crane.x - 1.6, z: crane.z + 1.4, y: 7.5, rx: -0.72 });
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.16, 0.16, 3, 8).rotateX(Math.PI / 2)];
  for (const s of [-0.75, 0.75]) {
    parts.push(new THREE.TorusGeometry(2, 0.09, 6, 36).translate(0, 0, s));
    for (let i = 0; i < 4; i++) parts.push(new THREE.BoxGeometry(4, 0.11, 0.09).rotateZ((i * Math.PI) / 4).translate(0, 0, s));
  }
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    parts.push(new THREE.BoxGeometry(0.34, 0.06, 1.6).rotateZ(a + Math.PI / 2).translate(Math.cos(a) * 2, Math.sin(a) * 2, 0));
  }
  const timber = pbr('wood', size, { color: 0x8a6238 });
  const wheel = rig(timber, parts);
  wheel.position.set(crane.x, 2.3, crane.z);
  b.object(wheel);
  b.colliders.push({ kind: 'box', x: crane.x, z: crane.z, hx: 2.4, hz: 1.8 });
  const load = new THREE.Group();
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), trim);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5).translate(0, -0.5, 0), sack);
  load.add(block, rope);
  load.position.set(crane.x - 1.6, 0, crane.z + 5);
  b.object(load);
  b.onUpdate((_, c) => {
    const lift = 4.4 + Math.sin(c.time * 0.22) * 1.6;
    wheel.rotation.z = lift * 2.4;
    block.position.y = lift;
    rope.position.y = 9.1;
    rope.scale.y = 9.1 - lift - 0.35;
  });

  // ── Market square ─────────────────────────────────────────
  b.cylinder(1.5, 1.7, 0.3, trim, { x: 3.4, z: -4.5 }, 8);
  b.cylinder(1, 1.15, 0.3, trim, { x: 3.4, z: -4.5, y: 0.3 }, 8);
  b.cylinder(0.17, 0.24, 3.2, trim, { x: 3.4, z: -4.5, y: 0.6 }, 8);
  b.box(0.22, 1.1, 0.22, trim, { x: 3.4, z: -4.5, y: 3.7 });
  b.box(0.85, 0.22, 0.22, trim, { x: 3.4, z: -4.5, y: 4.25 });
  b.colliders.push({ kind: 'circle', x: 3.4, z: -4.5, r: 1.6 });

  // Well with a windlass and little roof.
  const wx = -7, wz = 4;
  b.add(new THREE.CylinderGeometry(1.05, 1.1, 0.95, 18, 1, true), rubble, { x: wx, z: wz, y: 0.47 });
  b.add(new THREE.TorusGeometry(1.02, 0.15, 6, 20), trim, { x: wx, z: wz, y: 0.95, rx: Math.PI / 2 });
  b.add(new THREE.CircleGeometry(0.98, 18), flat(0x0a1a1c, { roughness: 0.1, metalness: 0.4 }), { x: wx, z: wz, y: 0.55, rx: -Math.PI / 2 }, false);
  for (const s of [-1.2, 1.2]) b.box(0.16, 2.3, 0.16, beam, { x: wx + s, z: wz });
  b.add(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 8).rotateZ(Math.PI / 2), wood, { x: wx, z: wz, y: 1.75 });
  b.roof(2.9, 0.8, 1.9, shingle, { x: wx, z: wz, y: 2.25 });
  b.cylinder(0.2, 0.16, 0.32, wood, { x: wx + 0.3, z: wz + 0.2, y: 0.95 });
  b.colliders.push({ kind: 'circle', x: wx, z: wz, r: 1.3 });

  const jar = () => new THREE.LatheGeometry([[0, 0], [0.14, 0.02], [0.27, 0.22], [0.25, 0.42], [0.12, 0.54], [0.15, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const barrel = (x: number, z: number, y = 0) => {
    b.add(new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.43, 0.45], [0.34, 0.9], [0, 0.9]].map(([r, h]) => new THREE.Vector2(r, h)), 14), wood, { x, z, y });
    for (const h of [0.16, 0.74]) b.add(new THREE.TorusGeometry(0.385, 0.025, 4, 16), iron, { x, z, y: y + h, rx: Math.PI / 2 });
    b.colliders.push({ kind: 'circle', x, z, r: 0.42 });
  };
  const stall = (x: number, z: number, ry: number, cloth: THREE.Material, goods: 'bread' | 'pots' | 'greens' | 'cloth') => {
    const at = frame(x, z, ry);
    for (const lx of [-1.45, 1.45]) for (const lz of [-0.8, 0.8]) b.box(0.1, lz > 0 ? 2.15 : 2.55, 0.1, beam, at(lx, 0, lz));
    b.box(2.9, 0.1, 1.1, wood, at(0, 0.85, 0.2));
    for (const lx of [-1.3, 1.3]) b.box(0.1, 0.85, 0.9, beam, at(lx, 0, 0.2));
    b.add(new THREE.PlaneGeometry(3.3, 2.15), cloth, { ...at(0, 2.42, 0), rx: -Math.PI / 2 + 0.22 });
    for (let i = 0; i < 7; i++) b.add(new THREE.CircleGeometry(0.235, 3), cloth, { ...at(-1.41 + i * 0.47, 2.09, 1.06), rz: -Math.PI / 2 });
    for (let i = 0; i < 16; i++) {
      const p = at(-1.2 + (i % 8) * 0.34, 0.95, -0.02 + Math.floor(i / 8) * 0.42);
      if (goods === 'bread') b.add(new THREE.SphereGeometry(0.14, 8, 6), loaf, { ...p, y: 1.02, s: [1, 0.55, 1] });
      else if (goods === 'pots') b.add(jar(), thrown, { ...p, s: b.rand(0.4, 0.6) });
      else if (goods === 'greens') b.add(new THREE.IcosahedronGeometry(0.14, 1), b.random() < 0.6 ? green : turnip, { ...p, y: 1.06 });
      else if (i < 8) b.box(0.26, 0.14, 0.72, b.pick(cloths), at(-1.2 + i * 0.34, 0.95, 0.2));
    }
    b.colliders.push({ kind: 'box', x, z, hx: 1.55, hz: 0.9, rot: ry });
  };
  stall(-8.8, -3.5, Math.PI / 2, cloths[1]!, 'bread');
  stall(8.8, 7, -Math.PI / 2, cloths[2]!, 'pots');
  stall(9, -2, -Math.PI / 2, cloths[0]!, 'greens');
  stall(-8.8, 10, Math.PI / 2, cloths[3]!, 'cloth');
  barrel(6.2, 16.8); barrel(7, 16.2); barrel(-6.5, -8.5); barrel(11, 3);
  for (const [x, z] of [[10.6, 9.6], [11.4, 9], [11, 9.3], [-10.6, -6.2], [-9.8, -6.6]] as const) b.add(new THREE.SphereGeometry(0.42, 10, 8), sack, { x, z, y: x === 11 ? 0.8 : 0.32, s: [1, 0.85, 0.8], ry: b.rand(0, 3) });
  b.audio.push({ kind: 'market', position: [0, 1.5, 2], volume: 0.6, radius: 24 }, { kind: 'crowd', position: [-4, 1.5, 6], volume: 0.35, radius: 20 });

  // ── Houses ────────────────────────────────────────────────
  const E = Math.PI / 2, W = -Math.PI / 2;
  const houses: [number, number, number, number, number, number][] = [
    [-9.5, 39, 6, 5, 2.6, E], [9.5, 39.5, 6, 5, 4.2, W],
    [-9, 29.5, 7, 5, 4.2, E], [9.2, 30.5, 6.5, 5, 2.7, W],
    [-10, 20, 6.5, 5.5, 2.8, E], [9.5, 21, 7.5, 5, 4.3, W],
    [-19, 14, 7, 5, 4.1, 0], [17.5, 12.5, 6, 5, 2.7, W],
    [-20, 26, 7, 5.5, 2.6, E], [20, 31, 7, 5, 2.6, W], [-30, 17, 8, 5, 2.6, 0.2], [-31, 34, 6, 5, 2.6, 1.2],
    [17, -12, 7, 5, 4.2, W], [-10.5, -31.5, 6, 5, 2.7, E],
    [10, -22, 7, 5, 4.1, W], [10.5, -38, 7, 5.5, 2.7, W], [-10, -40, 6.5, 5, 4.2, E],
    [-22, -36, 7, 5, 2.6, 0], [-33, -35, 6, 5, 2.6, 0.15], [20, -37, 7, 5, 2.6, 0], [21, -23, 6, 5, 2.6, W], [-40, 6, 6, 5, 2.6, E], [-40, -34, 6, 5, 2.6, 1.3],
  ];
  for (const [x, z, w, d, h, ry] of houses) cottage(b, mats, x, z, w, d, h, ry);
  // Yard clutter: woodpiles, hurdle fences, barrels.
  const log = new THREE.CylinderGeometry(0.11, 0.11, 0.9, 7).rotateX(Math.PI / 2);
  for (const [x, z] of [[-6.3, 33.4], [6.4, 26], [-13.5, 24.5], [13.8, 35], [-6.2, -35.8]] as const) {
    for (let i = 0; i < 12; i++) b.add(log.clone(), wood, { x: x + (i % 4) * 0.23 - 0.35 + (Math.floor(i / 4) % 2) * 0.11, z, y: 0.11 + Math.floor(i / 4) * 0.2 });
    b.colliders.push({ kind: 'circle', x, z, r: 0.55 });
  }
  log.dispose();
  barrel(5.6, 34.8); barrel(-5.9, 24.6); barrel(-6.1, 23.7);
  const fence = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.55), ry = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i <= n; i++) b.cylinder(0.04, 0.05, 1.05, beam, { x: ax + ((bx - ax) * i) / n, z: az + ((bz - az) * i) / n }, 5);
    for (const y of [0.3, 0.55, 0.8]) b.box(len, 0.07, 0.07, wood, { x: (ax + bx) / 2, z: (az + bz) / 2, ry, y });
    b.colliders.push({ kind: 'box', x: (ax + bx) / 2, z: (az + bz) / 2, hx: len / 2, hz: 0.12, rot: ry });
  };
  // Pig pen and a garden plot.
  fence(14, 20, 22, 20); fence(22, 20, 22, 26); fence(22, 26, 14, 26);
  fence(-25, 2, -14, 2); fence(-25, 2, -25, 9); fence(-14, 2, -14, 9);
  for (let i = 0; i < 5; i++) b.box(9.6, 0.12, 0.6, flat(0x4c3520), { x: -19.5, z: 3 + i * 1.3 });

  // ── Smithy ────────────────────────────────────────────────
  const sx = 18.5, sz = -1;
  for (const lx of [-3, 3]) for (const lz of [-2.6, 2.6]) b.box(0.24, 2.9, 0.24, beam, { x: sx + lx, z: sz + lz, solid: true });
  b.box(0.3, 2.9, 5.2, mats.daub[2]!, { x: sx + 3, z: sz, solid: true });
  b.roof(7, 2.1, 6.4, thatch, { x: sx, z: sz, y: 2.9 });
  b.box(2, 0.9, 1.6, rubble, { x: sx + 1.6, z: sz - 1.2, solid: true });
  b.box(1.5, 0.12, 1.1, dark, { x: sx + 1.6, z: sz - 1.2, y: 0.9 });
  b.add(new THREE.ConeGeometry(1.2, 1.4, 4, 1, true).rotateY(Math.PI / 4), rubble, { x: sx + 1.8, z: sz - 1.2, y: 2.4 });
  b.box(0.7, 2.6, 0.7, rubble, { x: sx + 1.8, z: sz - 1.2, y: 2.9 });
  fire(b, sx + 1.5, 1.05, sz - 1.2, 0.55);
  b.cylinder(0.34, 0.4, 0.6, wood, { x: sx - 0.6, z: sz - 0.3, solid: true });
  b.box(0.85, 0.22, 0.28, iron, { x: sx - 0.6, z: sz - 0.3, y: 0.6 });
  b.add(new THREE.ConeGeometry(0.12, 0.4, 8).rotateZ(Math.PI / 2), iron, { x: sx - 1.2, z: sz - 0.3, y: 0.72 });
  b.box(1.4, 0.55, 0.6, wood, { x: sx - 1.8, z: sz + 1.9, solid: true });
  for (let i = 0; i < 9; i++) b.box(0.05, 0.6, 0.08, iron, { x: sx + 2.8, z: sz - 0.4 + i * 0.32, y: 1.5 + (i % 2) * 0.15 });
  const bellows = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 10).rotateZ(-Math.PI / 2), flat(0x5a3a26));
  bellows.position.set(sx + 1.4, 0.85, sz + 0.2);
  bellows.rotation.y = Math.PI / 2;
  b.object(bellows);
  b.onUpdate((_, c) => { bellows.scale.y = 0.65 + Math.sin(c.time * 2.4) * 0.3; });
  emitter(b, { count: b.count(60), area: [0.8, 3, 0.8], position: [sx + 1.8, 7, sz - 1.2], velocity: [0.3, 0.8, 0], color: 0x6c6862, size: 0.5, opacity: 0.22, drift: 0.4 });
  b.audio.push({ kind: 'fire', position: [sx + 1.6, 1, sz - 1], volume: 0.6, radius: 12 }, { kind: 'machinery', position: [sx - 0.6, 1, sz], volume: 0.5, radius: 16 });
  b.minimap.push({ type: 'rect', x: sx, z: sz, w: 7, h: 6, color: '#7a5236' });

  // ── Watermill ─────────────────────────────────────────────
  const mx = 26, mz = 17;
  b.box(6.6, 3, 8, stone, { x: mx, z: mz, solid: true });
  b.box(6.7, 2.2, 8.1, mats.daub[0]!, { x: mx, z: mz, y: 3 });
  for (const lz of [-4.07, -2, 0, 2, 4.07]) for (const lx of [-3.37, 3.37]) b.box(0.1, 2.2, 0.18, beam, { x: mx + lx, z: mz + lz, y: 3 });
  for (const y of [3, 5.05]) b.box(6.82, 0.18, 8.22, beam, { x: mx, z: mz, y });
  b.roof(8.6, 3.4, 7.8, thatch, { x: mx, z: mz, y: 5.2, ry: Math.PI / 2 });
  b.box(0.1, 2, 1.3, dark, { x: mx - 3.33, z: mz - 1 });
  for (const dx of [-1.8, 0.6]) {
    b.box(0.75, 0.7, 0.08, hearth, { x: mx + dx, z: mz - 4.09, y: 3.7 });
    b.box(0.95, 0.1, 0.16, beam, { x: mx + dx, z: mz - 4.1, y: 3.6 });
  }
  b.box(1.1, 1.9, 0.08, dark, { x: mx + 1.4, z: mz - 4.04 });
  b.box(1.4, 0.18, 0.18, beam, { x: mx + 1.4, z: mz - 4.06, y: 1.9 });
  for (const lz of [-2.4, 1.8]) b.box(0.1, 0.7, 0.6, hearth, { x: mx - 3.4, z: mz + lz, y: 3.8 });
  const wheelParts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.2, 0.2, 3.4, 8).rotateZ(Math.PI / 2).translate(-1, 0, 0)];
  for (const s of [-0.55, 0.55]) {
    wheelParts.push(new THREE.TorusGeometry(2.3, 0.1, 6, 32).rotateY(Math.PI / 2).translate(s, 0, 0));
    for (let i = 0; i < 4; i++) wheelParts.push(new THREE.BoxGeometry(0.11, 4.6, 0.16).rotateX((i * Math.PI) / 4).translate(s, 0, 0));
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    wheelParts.push(new THREE.BoxGeometry(1.35, 0.7, 0.07).rotateX(-a + Math.PI / 2).translate(0, Math.sin(a) * 2.45, Math.cos(a) * 2.45));
  }
  const millWheel = rig(timber, wheelParts);
  millWheel.position.set(31.6, 1.7, mz);
  b.object(millWheel);
  b.onUpdate((_, c) => { millWheel.rotation.x = -c.time * 0.55; });
  emitter(b, { count: b.count(140), area: [1.2, 0.8, 3.4], position: [31.8, -0.2, mz + 1], velocity: [0, 0.4, 0.6], color: 0xdcefef, size: 0.09, opacity: 0.6, drift: 0.5 });
  for (const [x, z] of [[22, 20], [21.7, 19.1], [22.1, 19.6]] as const) b.add(new THREE.SphereGeometry(0.45, 10, 8), sack, { x, z, y: z === 19.6 ? 0.9 : 0.35, s: [1, 0.9, 0.8] });
  b.cylinder(0.75, 0.75, 0.3, rubble, { x: 22.6, z: 14, solid: true });
  b.minimap.push({ type: 'rect', x: mx, z: mz, w: 7, h: 8, color: '#8a6d45' }, { type: 'rect', x: 35.8, z: -10, w: 9, h: 180, color: '#2c5668' });
  b.audio.push({ kind: 'water', position: [31.5, 0, mz], volume: 0.9, radius: 20 }, { kind: 'machinery', position: [30, 2, mz], volume: 0.4, radius: 14 }, { kind: 'water', position: [32, 0, -20], volume: 0.5, radius: 24 });

  // ── Post mill on the far bank ─────────────────────────────
  const pm = { x: 66, z: -34 };
  for (const a of [0.8, -0.8]) b.add(new THREE.BoxGeometry(0.4, 5, 0.4), beam, { x: pm.x, z: pm.z, y: 2, rz: a });
  b.cylinder(0.45, 0.5, 4.4, beam, { x: pm.x, z: pm.z });
  b.box(3.6, 4.2, 4.6, wood, { x: pm.x, z: pm.z, y: 4 });
  b.roof(5, 1.8, 4, shingle, { x: pm.x, z: pm.z, y: 8.2, ry: Math.PI / 2 });
  const sailParts: THREE.BufferGeometry[] = [];
  const canvasParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    sailParts.push(new THREE.BoxGeometry(0.18, 5.6, 0.14).translate(0, 2.8, 0).rotateZ(a));
    for (let k = 0; k < 7; k++) sailParts.push(new THREE.BoxGeometry(1.2, 0.08, 0.08).translate(0.55, 1.3 + k * 0.65, 0).rotateZ(a));
    canvasParts.push(new THREE.PlaneGeometry(0.95, 4.2).translate(0.6, 3.3, -0.06).rotateZ(a));
  }
  const sails = new THREE.Group();
  sails.add(rig(timber, sailParts), rig(cloths[0]!, canvasParts));
  sails.position.set(pm.x, 6.4, pm.z + 2.7);
  const turned = new THREE.Group();
  turned.add(sails);
  turned.position.set(pm.x, 0, pm.z);
  sails.position.set(0, 6.4, 2.7);
  turned.rotation.y = -0.9;
  b.object(turned);
  b.onUpdate((_, c) => { sails.rotation.z = c.time * (c.weather === 'storm' ? 1.3 : 0.45); });

  // Torches by the gate and in the market.
  for (const [x, z] of [[-4.6, -44.6], [4.6, -44.6], [-5.5, 14.5], [5.5, 17], [-12, -20], [12.5, -28]] as const) {
    b.cylinder(0.08, 0.1, 2.1, beam, { x, z, solid: true });
    fire(b, x, 2.25, z, 0.4, z !== -20 && z !== -28);
  }

  // ── Townspeople ───────────────────────────────────────────
  const hose = [0x54402e, 0x6b3b2a, 0x44505e, 0x5e5a34];
  const tunic = [0x8a4632, 0x55663a, 0x4c5f7a, 0x8c7448, 0x6e4a5c, 0x9a8a6a, 0xa46a2c];
  const man = (path: [number, number][], extra: Partial<Person> = {}): Person => ({ path, top: b.pick(tunic), bottom: b.pick(hose), skirt: 'short', head: b.pick(['hair', 'hair', 'cloth'] as const), headColor: b.pick([0x3a2414, 0x6b4a26, 0x8a7a60, 0x6e3a22]), skin: b.pick([0xd9a783, 0xc99270, 0xe2b795]), ...extra });
  const woman = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const dress = b.pick(tunic);
    return { path, top: dress, bottom: dress, skirt: 'long', head: 'cloth', headColor: b.pick([0xeee6d2, 0xe4d8ba, 0xd8c8a8]), skin: b.pick([0xd9a783, 0xe2b795]), ...extra };
  };
  const guard = (x: number, z: number, yaw: number): Person => ({ path: [[x, z]], activity: 'idle', yaw, top: 0x7d8288, bottom: 0x5c6066, skirt: 'short', head: 'helmet', headColor: 0x9aa0a6 });
  const monk = (path: [number, number][], extra: Partial<Person> = {}): Person => ({ path, top: 0x2b2622, bottom: 0x2b2622, skirt: 'long', head: 'hair', headColor: 0x4a3020, speed: 0.7, ...extra });
  for (const x of [-3.6, 3.6]) {
    b.cylinder(0.035, 0.035, 2.7, wood, { x: x * 1.12, z: -43.6 }, 6);
    b.add(new THREE.ConeGeometry(0.08, 0.4, 6), iron, { x: x * 1.12, z: -43.6, y: 2.85 });
  }
  clothed(b, [
    guard(-3.6, -43.9, 0), guard(3.6, -43.9, 0),
    woman([[-10.2, -3.5]], { activity: 'work', yaw: E }),
    man([[10.2, 7]], { activity: 'talk', yaw: W }),
    woman([[10.4, -2]], { activity: 'idle', yaw: W }),
    man([[-10.2, 10]], { activity: 'work', yaw: E }),
    woman([[7.2, -2.2]], { activity: 'talk', yaw: E }),
    man([[-5.5, 3]], { activity: 'idle', yaw: -E }),
    woman([[-7, 5.8]], { activity: 'work', yaw: Math.PI }),
    man([[sx - 1.5, sz - 0.2]], { activity: 'work', yaw: E, top: 0x5a3a26, head: 'hair' }),
    man([[sx + 0.6, sz + 0.6]], { activity: 'work', yaw: Math.PI, scale: 0.85 }),
    man([[-21, -5]], { activity: 'work', yaw: 0 }),
    man([[-17.5, -5]], { activity: 'work', yaw: 0 }),
    man([[-7.6, -14.6]], { activity: 'talk', yaw: 1.03 }),
    monk([[-6.6, -14]], { activity: 'talk', yaw: -2.11 }),
    man([[21.5, 17.6]], { activity: 'work', yaw: E, top: 0xd8cfba }),
    woman([[17, 22.5]], { activity: 'work', yaw: 0 }),
    man([[2, 27], [3, 8], [-3, -2], [-2, 22]]),
    woman([[-3, 12], [-5, -10], [2, -18], [3, 6]]),
    monk([[1, -20], [1, -42], [-2, -42], [-2, -20]]),
    man([[-1, -52], [-10, -58], [10, -58], [1, -52]], { top: 0x7d8288, head: 'helmet', headColor: 0x9aa0a6 }),
    woman([[13, 4], [13, -5], [6, -12], [6, 14]]),
    man([[-13, -25], [-2, -26], [14, -30], [-2, -27]]),
    man([[-20, -2], [-6, -1], [4, 14], [-4, 0]]),
    woman([[-2.5, 6]], { activity: 'talk', yaw: E, scale: 0.95 }),
    man([[-1.3, 6]], { activity: 'talk', yaw: -E }),
    ...Array.from({ length: b.count(8) }, (_, i) => {
      const x = b.rand(-4, 4), z = b.rand(-9, 16);
      const route: [number, number][] = [[x, z], [b.rand(-5, 1), b.rand(8, 16)], [b.rand(-4, 1), b.rand(18, 28)], [b.rand(-1, 4), b.rand(8, 14)]];
      const child = i % 4 === 0;
      return (i % 2 ? woman : man)(route, { scale: child ? 0.65 : 0.97, speed: child ? 1.7 : 1 });
    }),
  ]);

  // Ox cart, pigs, sheep, hens, a dog.
  const cart = frame(-6.5, 17.5, 0.15);
  b.box(1.5, 0.45, 2.4, wood, cart(0, 0.65, 0));
  for (const s of [-0.95, 0.95]) {
    b.add(new THREE.TorusGeometry(0.65, 0.09, 6, 20).rotateY(Math.PI / 2), beam, cart(s, 0.74, 0));
    for (let i = 0; i < 4; i++) b.add(new THREE.BoxGeometry(0.08, 1.3, 0.09).rotateX((i * Math.PI) / 4), wood, cart(s, 0.74, 0));
    b.box(0.08, 0.08, 2, beam, cart(s * 0.4, 0.75, -1.9));
  }
  for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(0.34, 8, 6), sack, { ...cart((i % 2) * 0.6 - 0.3, 1.35, -0.8 + Math.floor(i / 2) * 0.7), s: [1, 0.8, 1.1] });
  b.colliders.push({ kind: 'box', x: -6.5, z: 17, hx: 1.1, hz: 2, rot: 0.15 });
  beast(b, { path: [[-6.9, 14.6]], length: 2.4, color: 0x6e4a30, speed: 0, neck: 0.13, horns: 2, tail: 0.3 }).rotation.y = Math.PI;
  for (let i = 0; i < 3; i++) beast(b, { path: [[15 + i * 2, 21 + i], [20 - i, 24.5], [16, 23 + i * 0.5]], length: 1, color: 0xb98a78, speed: 0.25 + i * 0.08, neck: 0.08, tail: 0.14 });
  for (let i = 0; i < 4; i++) beast(b, { path: [[-19 - i, 36 + i], [-14, 40 - i], [-16 - i, 32]], length: 1.15, color: 0xd8d0bc, speed: 0.22 + i * 0.05, neck: 0.16, tail: 0.1 });
  for (let i = 0; i < 6; i++) {
    const x = i < 3 ? -13 : 13, z = i < 3 ? 33 : -18;
    beast(b, { path: [[x + b.rand(-1.5, 1.5), z + b.rand(-2, 2)], [x + b.rand(-1.5, 1.5), z + b.rand(-2, 2)], [x + b.rand(-1.5, 1.5), z + b.rand(-2, 2)]], length: 0.4, color: b.pick([0xa45a26, 0xe8dcc0, 0x3a2a20]), speed: 0.3, legs: 2, neck: 0.3, tail: 0.3 });
  }
  beast(b, { path: [[2, 18], [-4, 8], [4, 2], [3, 16]], length: 0.8, color: 0x8a7356, speed: 0.9, neck: 0.2, tail: 0.35 });
  flock(b, 24, [0, 24, -68], 18, 0x1c1c20, 0.45);
  flock(b, 10, [-30, 20, -13], 12, 0x1c1c20, 0.45);
  flock(b, 8, [34, 9, 0], 16, 0xd8d8d0, 0.5);

  // ── Planting and skyline ──────────────────────────────────
  const outside = (x: number, z: number) => x < -50 || x > 46 || z < -90 || z > 56;
  plant(b, 'oak', b.scatter(b.count(42), [-105, 105, -135, 95], (x, z) => outside(x, z) && fbm(x * 0.05, z * 0.05) > 0.5), { scale: [0.8, 1.6] });
  // The distant treeline casts no shadows the player could see.
  const unshadowed = () => { b.scene.children[b.scene.children.length - 1]!.castShadow = false; };
  unshadowed();
  plant(b, 'oak', [{ x: -15, z: 37 }, { x: -25, z: -22 }, { x: 25, z: -12 }, { x: 15.5, z: 41 }, { x: -44, z: 24 }], { solid: true, scale: [0.9, 1.2] });
  plant(b, 'pine', b.scatter(b.count(110), [-150, 150, -175, 130], (x, z) => Math.hypot(x, z + 20) > 112), { scale: [1, 2.2] });
  unshadowed();
  plant(b, 'grass', b.scatter(b.count(520), [-46, 30, -46, 46], (x, z) => worn(x, z) < 0.15 && !(x > -41 && x < -12 && z > -20 && z < -6)), { scale: [0.45, 0.9] });
  plant(b, 'grass', b.scatter(b.count(320), [44, 75, -55, 55]), { scale: [1.1, 1.7], tint: 0xc9a44c });
  plant(b, 'reed', b.scatter(b.count(120), [30.6, 31.8, -60, 55], (_, z) => Math.abs(z - 17) > 5), { scale: [0.6, 1] });
  plant(b, 'reed', b.scatter(b.count(100), [40, 42, -60, 55]), { scale: [0.6, 1] });
  plant(b, 'flower', b.scatter(b.count(130), [-44, 28, -40, 44], (x, z) => worn(x, z) < 0.1 && !(x > -41 && x < -12 && z > -20 && z < -6)), { scale: [0.6, 1] });
  plant(b, 'shrub', b.scatter(b.count(70), [-58, -44, -50, 50]), { scale: [0.6, 1.2], solid: false });

  emitter(b, { count: b.count(220), area: [50, 5, 70], position: [-2, 2.6, 0], velocity: [0.25, 0.02, 0.1], color: 0xfff0c8, size: 0.025, opacity: 0.4, drift: 0.4 });
  b.audio.push(
    { kind: 'wind', volume: 0.3 }, { kind: 'birds', position: [0, 16, -66], volume: 0.5, radius: 40 }, { kind: 'birds', position: [-20, 4, 30], volume: 0.45, radius: 24 },
    { kind: 'leaves', position: [-25, 5, -22], volume: 0.45, radius: 20 }, { kind: 'insects', position: [-19, 0.5, 5], volume: 0.3, radius: 14 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'keep', title: 'The great tower', position: [-1.5, 1.3, -61.5], status: 'reconstruction', radius: 4.5,
    body: 'A square stone great tower, the lord’s strongpoint and statement. Its thick walls, small round-headed windows and entrance raised above ground follow the Norman pattern of the 12th century. By 1200 some builders were turning to round or polygonal towers.',
    note: 'No particular castle is copied. The door here is shown in a low forebuilding, and the corner caps are invented.', sources: [BROWN] });
  b.poi({ id: 'gate', title: 'Curtain wall and gatehouse', position: [5.8, 1.3, -43], status: 'reconstruction',
    body: 'A stone curtain wall with towers enclosed the bailey, where stables, stores and workshops stood. The gate was the weak point, so towers flanked it and heavy timber doors could be barred.',
    note: 'Layout is compressed. Real castles usually added a ditch or earthworks, left out here so the ground stays level.', sources: [BROWN] });
  b.poi({ id: 'church', title: 'A church between two styles', position: [-12, 1.3, -3.2], status: 'reconstruction', radius: 4,
    body: 'The finished nave has round Romanesque arches. The new choir beyond is rising with pointed arches, the style spreading outward from the Île-de-France since the 1140s. Building often took decades and styles changed midway.',
    note: 'The church is invented. A small parish church would rarely be this grand, and many places adopted pointed arches later than this.', sources: [FITCHEN] });
  b.poi({ id: 'crane', title: 'The treadwheel crane', position: [-5.3, 1.3, -17], status: 'reconstruction',
    body: 'A person walking inside the great wheel winds the rope, multiplying their strength to lift dressed stone to the wall tops. Scaffolds of lashed poles and woven hurdles rose with the work.',
    note: 'Written and pictured evidence for treadwheel cranes in France dates from about 1225 to 1240, slightly after this scene. Using one here is an inference.', sources: [FITCHEN] });
  b.poi({ id: 'market', title: 'Market day', position: [1.6, 1.3, -2.2], status: 'reconstruction',
    body: 'Markets were held on a set weekly day under a lord’s or king’s licence, often with tolls. Bread, ale, pottery, cloth and garden produce changed hands around the market cross, mostly for silver pennies or in kind.',
    note: 'Stalls, cross and prices are a typical composite. Nothing on sale comes from the Americas: no potatoes, maize or tomatoes.', sources: [DYER] });
  b.poi({ id: 'well', title: 'The town well', position: [-5, 1.3, 2.6], status: 'reconstruction',
    body: 'Water was hauled by bucket from wells or drawn from streams, and fetching it was a daily chore. People also drank a great deal of weak ale, which was food as much as drink.',
    note: 'People did drink water. The idea that medieval folk never touched it is a myth.', sources: [DYER] });
  b.poi({ id: 'smithy', title: 'The smithy', position: [14.5, 1.3, -0.3], status: 'evidence',
    body: 'The smith made and mended tools, horseshoes, nails and fittings, raising the fire with leather bellows. A 12th-century craft handbook describes forges, bellows, anvils and hammers in detail.',
    note: 'This building is invented; the tools and methods are documented.', sources: [THEOPHILUS] });
  b.poi({ id: 'mill', title: 'The lord’s watermill', position: [22.5, 1.3, 11.2], status: 'evidence',
    body: 'Water drove the millstones. The Domesday survey of 1086 already records more than five thousand mills in England. Tenants were often obliged to grind at their lord’s mill and pay with a share of the grain.',
    note: 'The mill, stream and wheel shown are a composite. Across the water stands a post mill, a new invention: the earliest European records date from the 1180s.', sources: [DOMESDAY, HOLT] });
  b.poi({ id: 'house', title: 'Timber, daub and thatch', position: [-6, 1.3, 20], status: 'reconstruction',
    body: 'An oak frame carried the roof. The panels were woven wattle plastered with daub, and thatch was steeply pitched to shed rain. Windows had wooden shutters; glass was a luxury kept for churches and the very rich.',
    note: 'Few ordinary houses of 1200 survive, so details rest on excavation and later buildings. Framing shown is regular and tidier than many were.', sources: [GRENVILLE] });

  b.collectible({ id: 'town-air', title: 'A year and a day', position: [2.5, 1, 44], status: 'evidence', fact: 'A legal treatise of about 1188 says a villein who lived quietly for a year and a day in a chartered town, and was accepted into its guild, became free.' });
  b.collectible({ id: 'pottage', title: 'Pottage', position: [-15.5, 1, 6], status: 'evidence', fact: 'The everyday meal of most households was pottage: a thick pot of grain, peas, beans and leeks. Potatoes would not reach Europe for more than 300 years.' });
  b.collectible({ id: 'penny', title: 'Cutting coins', position: [13, 1, 16.5], status: 'evidence', fact: 'In England the silver penny was the ordinary coin. For small change people cut pennies into halves and quarters.' });
  b.collectible({ id: 'no-glass', title: 'Before the clock', position: [-21, 1, -22], status: 'evidence', fact: 'There are no mechanical clocks yet. Hours are marked by daylight and church bells; weight-driven clocks appear late in the 13th century.' });
  b.collectible({ id: 'scribes', title: 'Every book by hand', position: [-37, 1, -8.6], status: 'evidence', fact: 'Books are copied by hand onto parchment made from animal skin. Printing with movable type reaches Europe around 1450.' });
  b.collectible({ id: 'mail', title: 'Mail, not plate', position: [18, 1, -61], status: 'evidence', fact: 'A well-equipped knight of 1200 wears a mail shirt and often a helmet. The full suit of plate armour belongs to the 15th century.' });

  return b.finish();
}

