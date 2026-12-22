/** Thames-side London, 1850. North is -z: we stand on the south bank looking across to St Paul's. */
import * as THREE from 'three';
import { arcade, building, windowMaterial } from '../../kit/architecture';
import { WorldBuilder } from '../../kit/builder';
import { beast, flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm } from '../../kit/math';
import { emitter, fire } from '../../kit/particles';
import { people, type Person } from '../../kit/people';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import { water } from '../../kit/water';
import { Rig, block, facade, horse, nightGlow, pools, puffs, sign, traffic, axle as wheels2, type Vehicle } from './shared';
import type { BuildContext, Source, World } from '../../core/types';

const MAYHEW: Source = { title: 'Henry Mayhew, London Labour and the London Poor (1851)' };
const STPAULS: Source = { title: 'St Paul’s Cathedral: history', url: 'https://www.stpauls.co.uk/our-timeline' };
const PARL: Source = { title: 'UK Parliament: the great fire of 1834 and the rebuilding', url: 'https://www.parliament.uk/about/living-heritage/building/palace/' };
const SCIENCE: Source = { title: 'Science Museum Group collection', url: 'https://collection.sciencemuseumgroup.org.uk/' };
const MET: Source = { title: 'Metropolitan Police: history', url: 'https://www.met.police.uk/police-forces/metropolitan-police/areas/about-us/about-the-met/met-museums-archives/' };

const WATER_Y = -1.2;
const BANK = -36, FAR_BANK = -118;

const height = (_: number, z: number) => (z < BANK - 0.5 && z > FAR_BANK ? -3.2 : 0);

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 1850);
  const size = ctx.quality.textureSize;
  const brick = [0xb8705a, 0x98695a, 0xc48e6a, 0x857069].map((color) => pbr('brick', size, { color, worldScale: 0.5 }));
  const soot = pbr('brick', size, { color: 0x6e544c, worldScale: 0.45 });
  const portland = pbr('blocks', size, { color: 0xc9c4b6, worldScale: 0.3 });
  const stone = pbr('stone', size, { color: 0x8d8a82, worldScale: 0.5 });
  const slate = pbr('tile', size, { color: 0x4a515c, worldScale: 0.45, roughness: 0.55 });
  const lead = flat(0x8a939c, { roughness: 0.5, metalness: 0.45 });
  const wood = pbr('wood', size, { color: 0x5a4330, worldScale: 0.6 });
  const paint = [0x24402f, 0x4a1f1c, 0x1f2c45, 0x3b2a1a].map((c) => flat(c, { roughness: 0.45 }));
  const trim = flat(0xbdb6a4, { roughness: 0.8 });
  const iron = flat(0x17191c, { roughness: 0.45, metalness: 0.7 });
  const gold = flat(0xc9a54a, { roughness: 0.3, metalness: 0.9 });
  const pane = windowMaterial(b, 0xffb45e, 0.8);
  const flame = nightGlow(b, 0xffa742, 3, 0.04);
  const tarp = flat(0x7c6b52, { side: THREE.DoubleSide });

  b.bounds = { minX: -42, maxX: 42, minZ: -34.8, maxZ: 48 };
  b.spawn = { x: 0, z: 30, yaw: 0 };
  b.portal = [0, 0, 37];
  b.weather = ['cloudy', 'fog', 'rain', 'clear'];
  b.startHour = 13;
  b.grade = { tint: [1.02, 0.99, 0.95], saturation: 0.95, contrast: 1.08, vignette: 0.36, bloom: 0.28 };
  b.skyKeys = [
    { t: 0, zenith: 0x0b1024, horizon: 0x2b2c3c, ground: 0x161210, sun: 0xaebde8, sunIntensity: 1, hemi: 0.95, fog: 0x1b1e2a, fogDensity: 0.0032, exposure: 1.35 },
    { t: 6, zenith: 0x3b4a6e, horizon: 0xd79a78, ground: 0x3a2e28, sun: 0xffa877, sunIntensity: 1.2, hemi: 0.75, fog: 0x9d8a86, fogDensity: 0.0038, exposure: 1.1 },
    { t: 9, zenith: 0x6f8db4, horizon: 0xd5cdbb, ground: 0x6a5c4a, sun: 0xffeac2, sunIntensity: 2.2, hemi: 1.3, fog: 0xbdb6a6, fogDensity: 0.0028 },
    { t: 12, zenith: 0x5c86bc, horizon: 0xd3d4cc, ground: 0x74685a, sun: 0xfff4dc, sunIntensity: 2.5, hemi: 1.35, fog: 0xc3c3bb, fogDensity: 0.0022, exposure: 0.95 },
    { t: 17, zenith: 0x53648f, horizon: 0xeea766, ground: 0x5c4334, sun: 0xffb066, sunIntensity: 2.3, hemi: 1.05, fog: 0xb98f72, fogDensity: 0.0029 },
    { t: 19.5, zenith: 0x1b2040, horizon: 0x7a4a52, ground: 0x221a18, sun: 0xff8560, sunIntensity: 0.7, hemi: 0.7, fog: 0x42343f, fogDensity: 0.0034, exposure: 1.2 },
  ];

  // ── Ground: cobbles, pavements, river bed ─────────────────
  const tmp = new THREE.Color();
  const ground = terrain(b, {
    size: 440, height, texture: 'cobble', texelScale: 0.42,
    color: (x, z) => tmp.set(0x77706a).offsetHSL(0, 0, (fbm(x * 0.12, z * 0.12) - 0.5) * 0.12).getHex(),
  });
  (ground.material as THREE.MeshStandardMaterial).roughness = 0.62; // damp sheen
  b.surfaceAt = () => 'stone';
  water(b, { width: 440, depth: 82, x: 0, z: (BANK + FAR_BANK) / 2, y: WATER_Y, color: 0x2a2c22 });
  const flag = pbr('blocks', size, { color: 0x8b867c, worldScale: 0.4 });
  const pavement = (x: number, z: number, w: number, d: number) => b.box(w, 0.09, d, flag, { x, z });
  for (const s of [-1, 1]) {
    pavement(s * 5.9, 33, 1.7, 29);
    pavement(s * 5.9, -15.5, 1.7, 13);
    pavement(s * 23.8, 18.6, 34, 1.2);
    pavement(s * 23.8, 9.4, 34, 1.2);
  }
  // River wall, parapet and bollards. No Victoria Embankment yet: wharves drop straight into the tide.
  b.box(440, 3.4, 1, soot, { z: BANK - 0.4, y: -3.3 });
  b.box(440, 3.4, 1, soot, { z: FAR_BANK - 0.4, y: -3.3 });
  for (let x = -42; x <= 42; x += 3) {
    b.cylinder(0.14, 0.18, 0.85, iron, { x, z: BANK + 0.35 }, 10);
    b.add(new THREE.SphereGeometry(0.17, 10, 8), iron, { x, z: BANK + 0.35, y: 0.9 });
    b.box(3, 0.06, 0.06, iron, { x: x + 1.5, z: BANK + 0.35, y: 0.68 });
  }
  b.minimap.push({ type: 'rect', x: 0, z: -66, w: 120, h: 58, color: '#3b4438' });

  // ── Brick terraces ────────────────────────────────────────
  const pot = flat(0xa9603c);
  const chimneys = (x: number, z: number, y: number, along: 'x' | 'z') => {
    b.box(along === 'x' ? 1.6 : 0.6, 1.5, along === 'x' ? 0.6 : 1.6, soot, { x, z, y });
    for (const k of [-0.5, 0, 0.5]) b.cylinder(0.11, 0.15, 0.5, pot, { x: x + (along === 'x' ? k : 0), z: z + (along === 'z' ? k : 0), y: y + 1.5 }, 8);
  };
  let n = 0;
  const house = (x: number, z: number, ry: number, floors: number, w = 6.9) => {
    const h = floors * 2.9, wall = brick[n % 4]!;
    n++;
    building(b, { x, z, ry, w, d: 7, h, wall, trim, door: false, roof: { kind: 'gable', material: slate, height: 2.2 }, windows: { floors, spacing: 2.2, width: 0.95, height: 1.5, frame: trim } });
    const fx = Math.sin(ry), fz = Math.cos(ry), sx = Math.cos(ry), sz = -Math.sin(ry);
    chimneys(x + sx * (w / 2 - 0.45), z + sz * (w / 2 - 0.45), h + 0.4, Math.abs(fx) > 0.5 ? 'x' : 'z');
    // Door with fanlight, step and drainpipe.
    const face = (off: number, along: number, y: number) => ({ x: x + fx * off + sx * along, z: z + fz * off + sz * along, ry, y });
    b.box(1.05, 2.15, 0.1, paint[n % 4]!, face(3.53, 0, 0));
    b.box(1.35, 0.14, 0.18, trim, face(3.55, 0, 2.2));
    b.add(new THREE.CircleGeometry(0.5, 12, 0, Math.PI), pane, face(3.56, 0, 2.36), false, false);
    b.box(1.4, 0.16, 0.5, stone, face(3.7, 0, 0));
    b.cylinder(0.06, 0.06, h, iron, face(3.56, w / 2 - 0.15, 0), 6);
  };
  const shop = (x: number, z: number, ry: number, name: string, colour: string) => {
    const fx = Math.sin(ry), fz = Math.cos(ry), sx = Math.cos(ry), sz = -Math.sin(ry);
    const face = (off: number, along: number, y: number) => ({ x: x + fx * off + sx * along, z: z + fz * off + sz * along, ry, y });
    for (const s of [-1, 1]) {
      b.box(2, 1.75, 0.16, pane, face(3.62, s * 1.9, 0.55));
      for (const k of [-0.5, 0, 0.5]) b.box(0.05, 1.75, 0.04, wood, face(3.72, s * 1.9 + k, 0.55));
      b.box(2.1, 0.06, 0.04, wood, face(3.72, s * 1.9, 1.5));
      b.box(2.15, 0.55, 0.24, wood, face(3.62, s * 1.9, 0));
    }
    b.box(6.2, 0.14, 0.5, wood, face(3.75, 0, 3.02));
    sign(b, name, 5.8, 0.6, face(3.66, 0, 2.7), colour);
  };
  // Main street: fronts face the carriageway.
  const E = Math.PI / 2, W = -Math.PI / 2;
  for (const [z, floors] of [[22.7, 3], [29.7, 3], [36.7, 2], [43.7, 3]] as const) {
    house(-10.3, z, E, floors); house(10.3, z, W, floors === 3 ? 2 : 3);
  }
  for (const z of [-11.8, -18.8]) { house(-10.3, z, E, 3); house(10.3, z, W, 3); }
  house(-10.3, 4.8, E, 2); house(10.3, 4.8, W, 3);
  shop(-10.3, 22.7, E, 'J. HOBBS · BAKER', '#3a2416');
  shop(10.3, 29.7, W, 'E. MARLOW · CHANDLER', '#1f3428');
  shop(-10.3, 36.7, E, 'THE LIGHTERMAN’S ARMS', '#4a1c18');
  shop(10.3, -11.8, W, 'WHARFINGER · S. PYE', '#1c2a44');
  shop(-10.3, -18.8, E, 'PENNY PIES & EELS', '#2b2b22');
  // Back rows fill the blocks and frame the cross streets.
  for (const x of [18.5, 25.6, 32.7, 39.8]) for (const s of [-1, 1]) {
    house(s * x, 22.8, Math.PI, x % 2 > 1 ? 3 : 2, 7);
    house(s * x, 5.2, 0, x > 30 ? 3 : 2, 7);
    if (x < 30 || s > 0) house(s * x, -17, Math.PI, 3, 7);
    house(s * x, 40, Math.PI, 2, 7);
  }
  b.colliders.push({ kind: 'box', x: -29, z: 40, hx: 15, hz: 8 }, { kind: 'box', x: 29, z: 40, hx: 15, hz: 8 });

  // ── Factory chimneys and smoke ────────────────────────────
  const stack = (x: number, z: number, h: number, smoke = true) => {
    b.cylinder(h * 0.035, h * 0.062, h, soot, { x, z, solid: true }, 14);
    b.cylinder(h * 0.048, h * 0.044, h * 0.035, soot, { x, z, y: h * 0.96 }, 14);
    if (smoke) puffs(b, () => new THREE.Vector3(x, h + 1, z), { color: 0x524c4a, size: h * 0.2, life: 14, rise: 1.3, wind: 2.2, count: 45, opacity: 0.42 });
  };
  stack(-33, -15, 26); stack(-64, 30, 34); stack(58, -6, 30); stack(34, -140, 38); stack(-52, -135, 30); stack(96, -138, 34, false); stack(20, 92, 36); stack(-44, 100, 30, false); stack(120, 40, 34, false); stack(-130, 20, 40);
  // Foundry hall below the western stack.
  building(b, { x: -34, z: -15, w: 9, d: 7, h: 5, wall: soot, roof: { kind: 'gable', material: slate }, windows: { floors: 1, spacing: 2.2, width: 1.2, height: 2.4, glow: 0xff7a2a }, door: false });
  fire(b, -28.6, 0.9, -11.5, 0.6);
  b.cylinder(0.45, 0.35, 0.9, iron, { x: -28.6, z: -11.5, solid: true }, 10);

  // ── Railway viaduct and steam train ───────────────────────
  const VZ = -4, DECK = 7.1;
  arcade(b, { x: 0, z: VZ, bays: 19, bayWidth: 13, height: 6.6, depth: 5.2, material: brick[2]! });
  b.box(247, 0.5, 5.8, stone, { z: VZ, y: 6.6 });
  for (const s of [-1, 1]) {
    b.box(247, 0.3, 0.35, soot, { z: VZ + s * 2.75, y: DECK });
    b.box(247, 0.1, 0.45, stone, { z: VZ + s * 2.75, y: DECK + 0.3 });
    b.box(247, 0.14, 0.09, iron, { z: VZ + s * 0.75, y: DECK });
  }
  b.minimap.push({ type: 'rect', x: 0, z: VZ, w: 120, h: 5.6, color: '#7a4f3c' });

  const loco = new Rig();
  const green = flat(0x1f4a32, { roughness: 0.35, metalness: 0.4 }), red = flat(0x7a241c, { roughness: 0.4 }), brass = flat(0xc99a3e, { metalness: 0.85, roughness: 0.3 });
  // Early tender engine: long boiler, tall chimney, brass dome, open footplate (no enclosed cab).
  loco.add(new THREE.CylinderGeometry(0.75, 0.75, 3.6, 18).rotateZ(Math.PI / 2), green, { x: 0.6, y: 1.65 });
  loco.add(new THREE.CylinderGeometry(0.8, 0.8, 0.5, 18).rotateZ(Math.PI / 2), iron, { x: 2.6, y: 1.65 });
  loco.add(new THREE.CylinderGeometry(0.17, 0.21, 1.7, 12), iron, { x: 2.45, y: 3.1 });
  loco.add(new THREE.CylinderGeometry(0.3, 0.2, 0.28, 12), brass, { x: 2.45, y: 4 });
  loco.add(new THREE.SphereGeometry(0.48, 14, 10), brass, { x: 0.3, y: 2.45, s: [1, 1.25, 1] });
  for (const x of [-0.8, 0.2, 1.2, 2.1]) loco.add(new THREE.TorusGeometry(0.76, 0.03, 6, 24).rotateY(Math.PI / 2), brass, { x, y: 1.65 });
  loco.box(1.5, 1.5, 1.7, green, -1.8, 1.55).box(0.1, 0.9, 1.7, green, -1.2, 2.6).box(6.2, 0.2, 2, red, 0, 0.85).box(2.6, 1.3, 1.9, green, -4.3, 1.55).box(2.4, 0.3, 1.6, iron, -4.3, 2.3).box(0.2, 0.3, 2.2, red, 3.2, 0.85);
  const wheelsOf = (rig: Rig, xs: number[], r: number) => { for (const x of xs) for (const z of [-0.78, 0.78]) rig.add(new THREE.CylinderGeometry(r, r, 0.12, 18).rotateX(Math.PI / 2), iron, { x, y: r, z }).add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.18, 8).rotateX(Math.PI / 2), brass, { x, y: r, z }); };
  wheelsOf(loco, [2.2, -1.6], 0.45); wheelsOf(loco, [0.3], 0.8); wheelsOf(loco, [-3.6, -5], 0.45);
  const carriage = (rig: Rig, x: number, colour: THREE.Material) => {
    rig.box(4.6, 0.18, 2, iron, x, 0.85).box(4.4, 1.55, 1.95, colour, x, 1.72).box(4.6, 0.16, 2.1, iron, x, 2.58);
    for (const k of [-1.45, 0, 1.45]) for (const z of [-0.99, 0.99]) rig.box(0.7, 0.62, 0.04, pane, x + k, 2, z).box(0.06, 1.45, 0.03, brass, x + k + 0.7, 1.7, z);
    wheelsOf(rig, [x - 1.5, x + 1.5], 0.45);
  };
  const buff = flat(0x8d6a2c, { roughness: 0.4 }), maroon = flat(0x5a1c24, { roughness: 0.4 });
  carriage(loco, -8.6, maroon); carriage(loco, -13.7, buff); carriage(loco, -18.8, maroon);
  const train = b.object(loco.build());
  train.position.set(-10, DECK + 0.1, VZ);
  b.onUpdate((dt) => { train.position.x += dt * 7; if (train.position.x > 135) train.position.x = -130; });
  puffs(b, () => new THREE.Vector3(train.position.x + 2.45, DECK + 4.4, VZ), { color: 0xe6e2da, size: 1.7, life: 5, rise: 0.9, wind: 0.4, count: 70, opacity: 0.55 });
  const chuff = { kind: 'machinery' as const, position: [0, DECK, VZ] as [number, number, number], volume: 0.7, radius: 40 };
  b.audio.push(chuff);
  b.onUpdate(() => { chuff.position[0] = train.position.x; });

  // ── Gas lamps ─────────────────────────────────────────────
  const lamps: [number, number][] = [[-5.4, 40], [5.4, 33], [-5.4, 26], [5.4, 19.5], [-5.4, 8.6], [5.4, -10], [-5.4, -16], [5.4, -23], [-18, 9.4], [18, 18.6], [-31, 18.6], [31, 9.4], [-16, -33.6], [-5, -33.6], [20, -33.6], [-34, -33.6]];
  for (const [x, z] of lamps) {
    b.cylinder(0.14, 0.2, 0.5, iron, { x, z }, 10);
    b.cylinder(0.055, 0.085, 2.9, iron, { x, z, y: 0.4 }, 8);
    b.box(0.6, 0.05, 0.05, iron, { x, z, y: 3 });
    b.add(new THREE.CylinderGeometry(0.22, 0.13, 0.42, 4), flame, { x, z, y: 3.52, ry: Math.PI / 4 }, false, false);
    b.add(new THREE.ConeGeometry(0.3, 0.22, 4), iron, { x, z, y: 3.84, ry: Math.PI / 4 });
    b.colliders.push({ kind: 'circle', x, z, r: 0.2 });
  }
  pools(b, lamps.map(([x, z]) => ({ x, z, r: 3.6 })), 0xff9a3c, 0.5);
  const gas = [[-5.4, 26], [5.4, 33], [-5.4, 8.6], [5.4, -10], [-16, -33.6], [-5, -33.6]].map(([x, z]) => b.light(0xff9a40, 0, 16, { x: x!, z: z!, y: 3.4 }));
  b.onUpdate((_, c) => { const i = Math.max(0, 1 - c.daylight * 1.4) * 16 * (1 + Math.sin(c.time * 13) * 0.04); for (const l of gas) l.intensity = i; });

  // ── Horse-drawn traffic ───────────────────────────────────
  const coats = [0x3b261a, 0x1d1a18, 0x6a4428].map((c) => flat(c, { roughness: 0.85 }));
  const spoke = flat(0xa8862f, { roughness: 0.6 });
  const carriageRig = (kind: 'dray' | 'omnibus' | 'hansom', coat: THREE.Material): Vehicle => {
    const rig = new Rig(), body = new THREE.Group();
    const h = horse(coat, iron);
    h.object.position.z = 1.6;
    const wheels: { node: THREE.Group; r: number }[] = [];
    const axle = (z: number, r: number, hw: number) => {
      const node = wheels2(r, hw, iron, spoke);
      node.position.set(0, r, z);
      body.add(node);
      wheels.push({ node, r });
    };
    for (const s of [-0.48, 0.48]) rig.box(0.07, 0.07, 2.3, wood, s, 1.15, 0.9);
    const driver = (y: number, z: number) => {
      rig.add(new THREE.CapsuleGeometry(0.2, 0.45, 4, 10), paint[2]!, { y: y + 0.42, z });
      rig.add(new THREE.SphereGeometry(0.13, 12, 10), flat(0xc99a78), { y: y + 0.95, z });
      rig.add(new THREE.CylinderGeometry(0.12, 0.13, 0.26, 12), iron, { y: y + 1.14, z });
      rig.add(new THREE.CylinderGeometry(0.19, 0.19, 0.025, 14), iron, { y: y + 1.03, z });
    };
    if (kind === 'dray') {
      rig.box(1.7, 0.16, 3, wood, 0, 1, -1.3).box(1.7, 0.4, 0.08, wood, 0, 1.25, 0.15);
      for (const [x, z] of [[-0.4, -0.7], [0.4, -0.7], [-0.4, -1.55], [0.4, -1.55], [0, -2.35]] as const) rig.add(new THREE.CylinderGeometry(0.36, 0.36, 0.8, 12), wood, { x, y: 1.48, z }).add(new THREE.TorusGeometry(0.37, 0.025, 6, 16).rotateX(Math.PI / 2), iron, { x, y: 1.7, z });
      driver(1.05, -0.02);
      axle(-2, 0.62, 1.02); axle(-0.4, 0.5, 1.02);
    } else if (kind === 'omnibus') {
      rig.box(1.75, 1.6, 3, paint[0]!, 0, 1.9, -1.5).box(1.85, 0.12, 3.15, trim, 0, 2.76, -1.5).box(0.3, 0.3, 2.6, wood, 0, 2.95, -1.5);
      for (const z of [-0.6, -1.5, -2.4]) for (const s of [-0.89, 0.89]) rig.box(0.03, 0.65, 0.66, pane, s, 2.15, z);
      for (const s of [-0.9, 0.9]) rig.box(0.02, 0.3, 2.9, spoke, s, 1.45, -1.5);
      driver(2.35, 0.1);
      axle(-2.55, 0.66, 1.02); axle(-0.5, 0.52, 1.02);
    } else {
      rig.box(1.25, 1.3, 1.2, iron, 0, 1.55, -0.9).box(1.3, 0.1, 1.45, paint[1]!, 0, 2.26, -0.8).box(1.1, 0.55, 0.06, paint[1]!, 0, 1.15, -0.2, -0.3);
      for (const s of [-0.64, 0.64]) rig.box(0.02, 0.5, 0.55, pane, s, 1.75, -0.85);
      driver(2.05, -1.75); // hansom driver sits high at the back
      axle(-0.9, 0.85, 0.78);
    }
    body.add(rig.build(), h.object);
    return { object: body, half: [1.15, 2.9], wheels, animate: h.step };
  };
  // Keep left, as in Britain: eastbound on the north side of each street.
  traffic(b, [[-70, -29.6], [70, -29.6], [70, -25.6], [-70, -25.6]], true, 2.2, [carriageRig('omnibus', coats[0]!), carriageRig('hansom', coats[1]!), carriageRig('dray', coats[2]!), carriageRig('hansom', coats[2]!), carriageRig('dray', coats[0]!), carriageRig('omnibus', coats[1]!)]);
  traffic(b, [[-70, 12], [70, 12], [70, 16], [-70, 16]], true, 1.8, [carriageRig('dray', coats[1]!), carriageRig('hansom', coats[0]!), carriageRig('omnibus', coats[2]!), carriageRig('dray', coats[2]!)]);
  b.audio.push({ kind: 'traffic', position: [0, 1, -28], volume: 0.45, radius: 30 }, { kind: 'traffic', position: [0, 1, 14], volume: 0.4, radius: 24 });

  // ── River craft ───────────────────────────────────────────
  const tan = flat(0x8a4a2c, { side: THREE.DoubleSide, roughness: 0.9 }), tar = flat(0x1c1a19, { roughness: 0.6 });
  const craft = (kind: 'barge' | 'lighter' | 'steamer', x: number, z: number, speed: number) => {
    const rig = new Rig();
    const len = kind === 'lighter' ? 8 : kind === 'barge' ? 13 : 17;
    const shape = new THREE.Shape([[-len / 2, -0.9], [-len / 2, 0.9], [-len / 3, 1.7], [len / 4, 1.7], [len / 2, 0], [len / 4, -1.7], [-len / 3, -1.7]].map(([px, py]) => new THREE.Vector2(px, py)));
    rig.add(new THREE.ExtrudeGeometry(shape, { depth: 1.1, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.2, bevelSegments: 2 }).rotateX(-Math.PI / 2), tar, { y: -0.3 });
    rig.box(len * 0.55, 0.12, 2.6, wood, -0.3, 1.05);
    if (kind === 'barge') {
      for (const [mx, hh] of [[1.8, 9], [-4.5, 4.5]] as const) {
        rig.add(new THREE.CylinderGeometry(0.08, 0.13, hh, 8), wood, { x: mx, y: hh / 2 + 1 });
        const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-hh * 0.48, 0.4), new THREE.Vector2(-hh * 0.42, hh * 0.8), new THREE.Vector2(0, hh * 0.92)]);
        rig.add(new THREE.ShapeGeometry(s), tan, { x: mx, y: 1.6, z: 0.05 });
      }
    } else if (kind === 'lighter') {
      for (let i = 0; i < 6; i++) rig.box(1.1, 0.7, 1.1, i % 2 ? wood : tar, -2.4 + i * 0.95, 1.4, (i % 3) * 0.6 - 0.6, 0, i);
      rig.add(new THREE.CylinderGeometry(0.05, 0.05, 4.5, 6), wood, { x: -3.6, y: 1.8, rz: 1.1 });
    } else {
      for (const s of [-1, 1]) rig.add(new THREE.CylinderGeometry(1.55, 1.55, 0.8, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), paint[1]!, { y: 0.7, z: s * 2 });
      rig.add(new THREE.CylinderGeometry(0.38, 0.42, 4.4, 14), iron, { x: 0.8, y: 3.2 }).add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 14), red, { x: 0.8, y: 4.6 });
      rig.box(3, 0.9, 2, trim, -3, 1.55);
      for (const k of [-4, -3, -2]) rig.box(0.5, 0.4, 2.04, pane, k, 1.65);
    }
    const g = b.object(rig.build());
    g.position.set(x, WATER_Y, z);
    if (speed < 0) g.rotation.y = Math.PI;
    const phase = b.rand(0, 6);
    b.onUpdate((dt, c) => {
      g.position.x += speed * dt;
      if (g.position.x > 130) g.position.x = -130;
      if (g.position.x < -130) g.position.x = 130;
      g.position.y = WATER_Y + Math.sin(c.time * 0.8 + phase) * 0.09;
      g.rotation.x = Math.sin(c.time * 0.6 + phase) * 0.03;
    });
    if (kind === 'steamer') puffs(b, () => new THREE.Vector3(g.position.x + Math.cos(g.rotation.y) * 0.8, 4.6, g.position.z), { color: 0x3a3634, size: 2, life: 7, rise: 0.8, wind: 0.6, count: 40, opacity: 0.45 });
  };
  craft('steamer', -20, -58, 2.6); craft('barge', 14, -80, -0.9); craft('barge', -48, -96, 0.7); craft('barge', 62, -54, 0);
  craft('lighter', -14, -41, 0); craft('lighter', 9, -42.5, 0); craft('lighter', 30, -70, -0.6); craft('lighter', -38, -72, 0.5);
  for (let x = -40; x <= 40; x += 5) b.cylinder(0.16, 0.2, 3.4, wood, { x: x + b.rand(-1, 1), z: BANK - 1.3, y: -2.8 }, 8);

  // ── North bank: St Paul's, City spires and warehouses ─────
  const cathedral = (x: number, z: number) => {
    const at = (dx: number, dz = 0, y = 0) => ({ x: x + dx, z: z + dz, y });
    b.box(78, 27, 24, portland, at(6)); // nave and choir, seen side-on from the south
    b.box(79, 1.2, 25, stone, at(6, 0, 13));
    b.box(80, 1.6, 26, stone, at(6, 0, 27));
    b.roof(78, 6, 20, lead, at(6, 0, 28.5));
    b.box(26, 29, 40, portland, at(2)); // transept
    b.roof(40, 7, 24, lead, { ...at(2, 0, 29), ry: Math.PI / 2 });
    for (let i = -6; i <= 10; i++) for (const y of [3, 17]) b.box(1.8, 7, 0.4, pane, at(i * 4.6 - 3, Math.abs(i * 4.6 - 5) < 13 ? 20.1 : 12.1, y));
    b.cylinder(17, 17, 8, portland, at(2, 0, 29), 32);
    b.cylinder(13, 13, 17, portland, at(2, 0, 37), 32);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      b.cylinder(0.75, 0.85, 12, portland, at(2 + Math.cos(a) * 16, Math.sin(a) * 16, 37), 8);
    }
    b.cylinder(17.2, 17.2, 1.8, stone, at(2, 0, 49), 32);
    b.cylinder(14, 14, 7, portland, at(2, 0, 50.5), 32);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; b.box(1.3, 3, 1.3, pane, at(2 + Math.cos(a) * 13.6, Math.sin(a) * 13.6, 52)); }
    b.add(new THREE.SphereGeometry(14.5, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), lead, { x: x + 2, z, y: 57.5, s: [1, 1.38, 1] });
    for (let i = 0; i < 24; i++) b.add(new THREE.TorusGeometry(14.55, 0.22, 4, 12, Math.PI / 2).rotateZ(0), stone, { x: x + 2, z, y: 57.5, ry: (i / 24) * Math.PI * 2, s: [1, 1.38, 1] });
    b.cylinder(4.2, 5, 3, stone, at(2, 0, 76.5));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.cylinder(0.45, 0.45, 8, portland, at(2 + Math.cos(a) * 3.2, Math.sin(a) * 3.2, 79.5), 8); }
    b.cylinder(2, 2, 8, pane, at(2, 0, 79.5));
    b.cylinder(1.6, 4, 5, lead, at(2, 0, 87.5));
    b.add(new THREE.SphereGeometry(1.8, 16, 12), gold, { x: x + 2, z, y: 94 });
    b.box(0.45, 5, 0.45, gold, at(2, 0, 95));
    b.box(2.6, 0.45, 0.45, gold, at(2, 0, 98));
    for (const dz of [-9, 9]) { // two west towers
      b.box(9, 42, 9, portland, at(-37, dz));
      b.box(10, 1.4, 10, stone, at(-37, dz, 42));
      b.cylinder(3.2, 3.8, 9, portland, at(-37, dz, 43), 12);
      b.cylinder(1.2, 3, 7, lead, at(-37, dz, 52), 12);
      b.add(new THREE.SphereGeometry(0.9, 10, 8), gold, { x: x - 37, z: z + dz, y: 60 });
    }
  };
  cathedral(6, -188);
  const farBrick = [facade(b, '#6e4a3c'), facade(b, '#8a7a68'), facade(b, '#54433c')];
  const farRoof = flat(0x3b3f47, { roughness: 0.7 });
  for (let x = -210; x <= 210; x += 11) {
    if (x < -128) continue; // Westminster stands here
    const h = b.rand(9, 17);
    block(b, 10, h, 10, farBrick[Math.floor(b.random() * 3)]!, farRoof, { x, z: FAR_BANK - 7 }, 2.4, 3);
    b.roof(10, 2.5, 10, slate, { x, z: FAR_BANK - 7, y: h });
    for (const k of [-3, 3]) b.box(1, 1.8, 0.8, soot, { x: x + k, z: FAR_BANK - 7, y: h + 1 });
    for (const dz of [-32, -105]) if (Math.abs(x - 6) > 56 || dz < -90) block(b, b.rand(8, 11), b.rand(10, 20), 10, farBrick[Math.floor(b.random() * 3)]!, farRoof, { x: x + b.rand(-4, 4), z: FAR_BANK + dz }, 2.4, 3);
  }
  // Wren's City churches prick the skyline all round the cathedral.
  for (const [x, z, h] of [[-112, -150, 44], [-76, -168, 36], [-58, -142, 30], [68, -150, 48], [92, -175, 34], [134, -146, 40], [-160, -175, 38], [176, -170, 42]] as const) {
    b.box(6, h * 0.6, 6, portland, { x, z });
    b.cylinder(2.2, 2.6, h * 0.18, portland, { x, z, y: h * 0.6 }, 8);
    b.cylinder(0.1, 2, h * 0.32, lead, { x, z, y: h * 0.78 }, 8);
  }
  // Southern, eastern and western horizons: more roofs and chimneys.
  for (let i = 0; i < b.count(90); i++) {
    const a = b.rand(-0.35, Math.PI + 0.35), r = b.rand(70, 160);
    const x = Math.cos(a) * r, z = Math.max(-30, Math.sin(a) * r);
    if (Math.abs(z - VZ) < 12 || (Math.abs(x) < 50 && z < 56) || (Math.abs(z - 14) < 8)) continue;
    const h = b.rand(6, 13), w = b.rand(8, 14);
    block(b, w, h, 9, farBrick[i % 3]!, farRoof, { x, z }, 2.4, 3);
    b.roof(w, 2.4, 9, slate, { x, z, y: h });
    b.box(1, 2, 0.8, soot, { x: x + w * 0.3, z, y: h + 1 });
  }
  // Parliament, upriver: still a building site.
  const PX = -176, PZ = -126;
  block(b, 70, 22, 16, facade(b, '#b7a57e'), farRoof, { x: PX, z: PZ }, 3, 5.5);
  for (let x = -33; x <= 33; x += 6) b.cylinder(0.1, 0.8, 5, portland, { x: PX + x, z: PZ, y: 22 }, 6);
  b.box(13, 44, 13, portland, { x: PX + 42, z: PZ }); // clock tower shaft, unfinished
  for (const dx of [-8, -2.7, 2.7, 8]) for (const dz of [-8, 8]) b.box(0.35, 56, 0.35, wood, { x: PX + 42 + dx, z: PZ + dz });
  for (let y = 8; y < 58; y += 7) b.box(16.5, 0.35, 16.5, wood, { x: PX + 42, z: PZ, y });
  b.box(0.8, 62, 0.8, wood, { x: PX + 52, z: PZ });
  b.box(26, 0.8, 0.8, wood, { x: PX + 46, z: PZ, y: 62 });

  // ── Street furniture ──────────────────────────────────────
  const barrel = new THREE.LatheGeometry([[0, 0], [0.27, 0], [0.34, 0.25], [0.35, 0.45], [0.27, 0.85], [0, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  for (const [x, z] of [[-18, -33], [-17.2, -33.4], [-17.6, -32.6], [14, -33.2], [15, -33], [-7.3, 40], [7.3, 25.5], [30, -33], [31, -32.6]] as const) {
    b.add(barrel.clone(), wood, { x, z });
    b.colliders.push({ kind: 'circle', x, z, r: 0.36 });
  }
  barrel.dispose();
  for (let i = 0; i < 14; i++) b.box(0.8, 0.6, 0.8, wood, { x: -26 + (i % 5) * 0.85, z: -33.6 - (i % 2) * 0.2, y: Math.floor(i / 5) * 0.6, ry: b.rand(-0.15, 0.15) });
  b.colliders.push({ kind: 'box', x: -24.3, z: -33.7, hx: 2.3, hz: 0.6 });
  // Wharf crane.
  b.cylinder(0.3, 0.45, 5, wood, { x: 10, z: -34, solid: true });
  b.add(new THREE.BoxGeometry(0.25, 0.25, 6), wood, { x: 10, z: -36, y: 5.6, rx: 0.42 });
  b.box(0.04, 3.4, 0.04, iron, { x: 10, z: -38.6, y: 2.9 });
  b.box(1, 0.7, 1, wood, { x: 10, z: -38.6, y: 2.2 });
  // Costermonger's barrow, coffee stall and newsboy's pitch.
  const stall = (x: number, z: number, cloth: THREE.Material, goods: number) => {
    const fruit = flat(goods, { roughness: 0.6 });
    b.box(2, 0.12, 1, wood, { x, z, y: 0.85 });
    for (const dx of [-0.9, 0.9]) for (const dz of [-0.4, 0.4]) b.box(0.08, 2.2, 0.08, wood, { x: x + dx, z: z + dz });
    b.add(new THREE.BoxGeometry(2.3, 0.07, 1.4), cloth, { x, z, y: 2.28, rx: 0.14 });
    for (let i = 0; i < 24; i++) b.add(new THREE.SphereGeometry(0.11, 8, 6), fruit, { x: x - 0.8 + (i % 8) * 0.23, z: z - 0.25 + Math.floor(i / 8) * 0.24, y: 1.04 });
    b.colliders.push({ kind: 'box', x, z, hx: 1.1, hz: 0.6 });
  };
  stall(-7.4, 16.6, tarp, 0x9a3a22);
  stall(8, 8, flat(0x4d5a48, { side: THREE.DoubleSide }), 0xb98a2c);
  stall(16, -33, tarp, 0x6c7a3a);
  fire(b, 17.6, 0.8, -32.6, 0.35, false);
  b.cylinder(0.25, 0.2, 0.75, iron, { x: 17.6, z: -32.6, solid: true }, 10);
  // The constable's tall reinforced hat (he never leaves his beat, so it can be static).
  b.cylinder(0.125, 0.14, 0.3, iron, { x: -3.2, z: 21, y: 1.83 }, 12);
  b.cylinder(0.2, 0.2, 0.025, iron, { x: -3.2, z: 21, y: 1.83 }, 16);
  // Posted bills.
  sign(b, 'GREAT EXHIBITION\nHYDE PARK · 1851', 2.2, 1.5, { x: -6.57, z: 4.8, y: 2.1, ry: E }, '#e8dcc0', '#2a1d14');
  sign(b, 'BANKSIDE', 2.2, 0.45, { x: 6.72, z: -15.3, y: 3.3, ry: W }, '#e8e4d8', '#111111');
  b.box(0.08, 2.9, 2.35, wood, { x: -6.63, z: 4.8 });

  // ── People and animals ────────────────────────────────────
  const man = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const coat = b.pick([0x23201f, 0x33302a, 0x2a3040, 0x4a3426, 0x3a3a38]);
    return { path, top: coat, bottom: b.pick([0x2b2826, 0x4b453c, 0x35302c]), head: 'brim', headColor: 0x141211, speed: b.rand(0.8, 1.3), ...extra };
  };
  const woman = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const dress = b.pick([0x3d2b4a, 0x6a2c2c, 0x2c4a44, 0x5a4a32, 0x28303e]);
    return { path, top: b.pick([dress, 0x7a6a58]), bottom: dress, skirt: 'long', head: 'cloth', headColor: b.pick([0xd8cdb4, 0x3a2a24, 0x8a7a68]), speed: b.rand(0.7, 1.1), ...extra };
  };
  const walk = (xa: number, xb: number, za: number, zb: number): [number, number][] => [[xa, za], [xb, za], [xb, zb], [xa, zb]];
  people(b, [
    man([[-5.9, 45], [-5.9, 19.5]]), woman([[-6.1, 21], [-6.1, 44]]), man([[5.9, 22], [5.9, 40]]), woman([[6.1, 42], [6.1, 20]]),
    man([[-5.8, -9], [-5.8, -22]]), woman([[5.8, -22], [5.8, -9]]), man(walk(-38, -8, 9.4, 9.6)), woman(walk(38, 8, 18.7, 18.5)),
    man(walk(3, -3, 6, -22)), woman(walk(-3.5, 2.5, 8, 0)),
    man([[-20, -33], [12, -33]], { speed: 1.2 }), woman([[34, -32.8], [3, -33.2]]),
    man([[-3.2, 21]], { activity: 'talk', yaw: E, top: 0x1c2440, bottom: 0x1c2440, headColor: 0x0c0c10, scale: 1.05 }), // constable
    man([[-2, 21]], { activity: 'talk', yaw: W }),
    woman([[-7.4, 17.7]], { activity: 'work', yaw: Math.PI }),
    woman([[8, 6.9]], { activity: 'idle', yaw: 0 }),
    man([[16, -32]], { activity: 'work', yaw: Math.PI, head: 'cloth' }),
    man([[-24, -32.4]], { activity: 'work', yaw: Math.PI, head: 'cloth' }),
    man([[-16, -32.2]], { activity: 'work', yaw: Math.PI, head: 'cloth' }),
    man([[9, -33]], { activity: 'work', yaw: Math.PI, head: 'cloth' }),
    man([[5.6, 27]], { activity: 'idle', yaw: W, scale: 0.72, head: 'cloth', headColor: 0x4a3a28, top: 0x6a5238 }), // newsboy
    ...Array.from({ length: b.count(12) }, (_, i) => {
      const s = i % 2 ? 1 : -1, z = b.pick([9.3, 18.6, -23.5, -33.3]);
      return (i % 3 ? man : woman)([[s * b.rand(7, 20), z], [s * b.rand(20, 40), z]]);
    }),
  ]);
  beast(b, { path: [[-4, 3], [3.5, 4], [3, -18], [-4, -20]], length: 0.8, color: 0x5a4a38, speed: 1.3, neck: 0.18, tail: 0.3 }); // stray dog
  flock(b, 22, [0, 16, -62], 40, 0xdfe2e4, 0.5);
  flock(b, 14, [8, 70, -185], 34, 0x35343a, 0.7);

  // ── Atmosphere and planting ───────────────────────────────
  plant(b, 'grass', b.scatter(b.count(90), [-42, 42, -35.5, -34], () => true), { scale: [0.3, 0.6], tint: 0x55603a });
  plant(b, 'oak', [{ x: -18, z: -22.8 }, { x: 36, z: -22.8 }], { solid: true, scale: [0.7, 0.85], tint: 0x5c6336 });
  emitter(b, { count: 350, area: [60, 14, 70], position: [0, 7, 0], velocity: [0.5, -0.15, 0.1], color: 0x3c3631, size: 0.03, opacity: 0.55, drift: 0.6 }); // soot flecks
  b.audio.push(
    { kind: 'wind', volume: 0.25 }, { kind: 'crowd', position: [0, 1.5, 24], volume: 0.5, radius: 26 }, { kind: 'market', position: [0, 1.5, 12], volume: 0.45, radius: 20 },
    { kind: 'water', position: [-14, 0, -37], volume: 0.7, radius: 24 }, { kind: 'water', position: [20, 0, -37], volume: 0.7, radius: 24 },
    { kind: 'bells', position: [8, 40, -90], volume: 0.5, radius: 140 }, { kind: 'birds', position: [0, 6, -40], volume: 0.3, radius: 26 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'stpauls', title: 'St Paul’s across the river', position: [3, 1.3, -33], status: 'evidence', radius: 4,
    body: 'Christopher Wren’s cathedral, rebuilt after the Great Fire of 1666 and finished in the early 1700s. Its dome, about 111 m to the top of the cross, rules the City skyline.',
    note: 'The cathedral is real. It is simplified, moved closer and placed to line up with this invented street.', sources: [STPAULS] });
  b.poi({ id: 'viaduct', title: 'Railway over the rooftops', position: [-8.2, 1.3, 0.2], status: 'reconstruction', radius: 3.5,
    body: 'London’s first passenger railway, the London and Greenwich (opened 1836), ran south of the river on a viaduct of hundreds of brick arches so that it could cross the streets below.',
    note: 'This viaduct, its route and the engine’s livery are invented composites. The first Underground line did not open until 1863.', sources: [SCIENCE] });
  b.poi({ id: 'gaslight', title: 'Gaslight', position: [-4.4, 1.3, 27], status: 'evidence',
    body: 'Coal gas, made at local gasworks and piped under the streets, had been lighting London since the early 1800s. Lamplighters went round at dusk with a pole to light each lantern.',
    note: 'Real gas flames were dimmer than modern eyes expect. They are brightened here so you can see.', sources: [SCIENCE] });
  b.poi({ id: 'coster', title: 'The costermonger’s barrow', position: [-6, 1.3, 16], status: 'reconstruction',
    body: 'Thousands of street sellers hawked fish, fruit, vegetables, coffee and pies. The journalist Henry Mayhew interviewed them for a survey that began appearing in 1849.',
    note: 'This stall, its owner and the shop names on the street are invented.', sources: [MAYHEW] });
  b.poi({ id: 'constable', title: 'A constable in a tall hat', position: [-2.6, 1.3, 22.4], status: 'evidence',
    body: 'The Metropolitan Police, founded in 1829, wore dark blue tail or frock coats and a tall reinforced hat. The familiar rounded helmet was not issued until the 1860s.',
    note: 'The hat is drawn as a simple brimmed shape.', sources: [MET] });
  b.poi({ id: 'river', title: 'The working river', position: [-12, 1.3, -33.4], status: 'reconstruction', radius: 4,
    body: 'The Thames was a highway: sailing barges, coal ships, paddle steamers and flat lighters that carried cargo from ship to wharf. It was also London’s main sewer until works that followed the “Great Stink” of 1858.',
    note: 'There is no stone embankment here yet. Vessel positions and numbers are illustrative.', sources: [MAYHEW] });
  b.poi({ id: 'parliament', title: 'Parliament under scaffolding', position: [-38, 1.3, -33], status: 'evidence', radius: 4,
    body: 'The old Palace of Westminster burned in 1834. In 1850 its replacement is still going up: the Lords have moved in, MPs are only now trying out the new Commons chamber (it opens properly in 1852), and the great towers are unfinished. The clock tower will not be complete until 1859.',
    note: 'Look west across the river. The building is shown far closer and simpler than in life; its progress is approximated.', sources: [PARL] });

  b.collectible({ id: 'exhibition', title: 'Crystal Palace, not yet', position: [-5.8, 1, 4.8], status: 'evidence', fact: 'The Great Exhibition opens in Hyde Park in May 1851. Its glass hall is only now being planned and built.' });
  b.collectible({ id: 'window-tax', title: 'A tax on daylight', position: [6.2, 1, 37], status: 'evidence', fact: 'Householders still pay window tax, which encouraged people to brick windows up. It is repealed in 1851.' });
  b.collectible({ id: 'penny-post', title: 'The Penny Black generation', position: [22, 1, 9.6], status: 'evidence', fact: 'Since 1840 a prepaid letter has gone anywhere in the country for a penny. London has no roadside pillar boxes yet.' });
  b.collectible({ id: 'cholera', title: 'Bad water', position: [27, 1, -33], status: 'evidence', fact: 'Cholera killed about 14,000 Londoners in 1848–49. John Snow argues it travels in water; most doctors still blame foul air.' });
  b.collectible({ id: 'hansom', title: 'The hansom cab', position: [-26, 1, 14], status: 'evidence', fact: 'Joseph Hansom patented his cab design in 1834. The improved two-wheeler, with its driver perched behind, is everywhere.' });
  b.collectible({ id: 'coal', title: 'Sea coal', position: [-29, 1, -32.5], status: 'evidence', fact: 'Much of London’s coal arrives by sea from north-east England and is heaved ashore by hand. Its smoke feeds the city’s fogs.' });

  return b.finish();
}
