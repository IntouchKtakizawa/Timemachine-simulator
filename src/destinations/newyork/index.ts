/** Lower Manhattan, 1920. North is -z, up an avenue toward the Woolworth Building. */
import * as THREE from 'three';
import { building, windowMaterial } from '../../kit/architecture';
import { WorldBuilder, type Place } from '../../kit/builder';
import { beast, flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm } from '../../kit/math';
import { emitter } from '../../kit/particles';
import { people, type Person } from '../../kit/people';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import { Rig, axle, block, facade, horse, nightGlow, pools, puffs, sign, traffic, type Vehicle } from '../london/shared';
import type { BuildContext, Source, World } from '../../core/types';

const LPC: Source = { title: 'NYC Landmarks Preservation Commission: Woolworth Building designation report (1983)', url: 'https://s-media.nyc.gov/agencies/lpc/lp/1273.pdf' };
const TRANSIT: Source = { title: 'New York Transit Museum', url: 'https://www.nytransitmuseum.org/' };
const NARA18: Source = { title: 'US National Archives: the Constitution, Amendments 11–27', url: 'https://www.archives.gov/founding-docs/amendments-11-27' };
const NARA19: Source = { title: 'US National Archives: the 19th Amendment', url: 'https://www.archives.gov/milestone-documents/19th-amendment' };
const FORD: Source = { title: 'The Henry Ford: the Model T', url: 'https://www.thehenryford.org/' };

const EL_X = -6.5, DECK = 6.3, SIDE_Z = -28;

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 1920);
  const size = ctx.quality.textureSize;
  const brick = [0xb36a50, 0x93584a, 0xc69a72, 0x8a6a58].map((color) => pbr('brick', size, { color, worldScale: 0.5 }));
  const terracotta = [0xe6dcc6, 0xd9b48c, 0xc9c6bc].map((color) => pbr('blocks', size, { color, worldScale: 0.35, roughness: 0.55 }));
  const granite = pbr('stone', size, { color: 0x8c8a88, worldScale: 0.45 });
  const flag = pbr('blocks', size, { color: 0xb0aca2, worldScale: 0.4 });
  const wood = pbr('wood', size, { color: 0x7a5a3c, worldScale: 0.7 });
  const trim = flat(0xd8d0bc, { roughness: 0.75 });
  const darkTrim = flat(0x3a332c, { roughness: 0.6 });
  const steel = flat(0x39453f, { roughness: 0.5, metalness: 0.65 });
  const iron = flat(0x1a1c1e, { roughness: 0.45, metalness: 0.7 });
  const copper = flat(0x5f9a84, { roughness: 0.55, metalness: 0.35 });
  const gold = flat(0xd2ab52, { roughness: 0.3, metalness: 0.9 });
  const pane = windowMaterial(b, 0xffd08a, 0.4);
  const bulb = nightGlow(b, 0xffd9a0, 3, 0.05);
  const tar = flat(0x33312f, { roughness: 0.9 });
  const awnings = [0x8a2f28, 0x26503c, 0x2a3c5e, 0xb8892e].map((c) => flat(c, { side: THREE.DoubleSide, roughness: 0.9 }));

  b.bounds = { minX: -16.5, maxX: 16.5, minZ: -74, maxZ: 46 };
  b.spawn = { x: 12, z: 30, yaw: 0.3 };
  b.portal = [12, 0, 37];
  b.weather = ['clear', 'cloudy', 'rain', 'snow', 'fog'];
  b.startHour = 14;
  b.grade = { tint: [1.03, 1, 0.95], saturation: 1.02, contrast: 1.08, vignette: 0.32, bloom: 0.28 };
  b.skyKeys = [
    { t: 0, zenith: 0x0a1330, horizon: 0x2c3450, ground: 0x181614, sun: 0xb4c6f0, sunIntensity: 1, hemi: 0.9, fog: 0x1a2032, fogDensity: 0.0026, exposure: 1.15 },
    { t: 6, zenith: 0x3a5488, horizon: 0xeaa882, ground: 0x3e322a, sun: 0xffab78, sunIntensity: 1.4, hemi: 0.9, fog: 0xac929a, fogDensity: 0.0028, exposure: 1.1 },
    { t: 9, zenith: 0x4c8ad0, horizon: 0xdfe4e0, ground: 0x7a6e60, sun: 0xfff0cc, sunIntensity: 2.6, hemi: 1.3, fog: 0xc4ccd0, fogDensity: 0.0018 },
    { t: 12, zenith: 0x3474c6, horizon: 0xcfe0ec, ground: 0x857a6c, sun: 0xfffaec, sunIntensity: 2.8, hemi: 1.35, fog: 0xc6d4de, fogDensity: 0.0015, exposure: 0.92 },
    { t: 17, zenith: 0x44639c, horizon: 0xf6b473, ground: 0x66503e, sun: 0xffbc70, sunIntensity: 2.6, hemi: 1.05, fog: 0xc89a7a, fogDensity: 0.0022 },
    { t: 19.5, zenith: 0x172248, horizon: 0x8a5266, ground: 0x231c1a, sun: 0xff8a66, sunIntensity: 0.7, hemi: 0.75, fog: 0x453650, fogDensity: 0.0026, exposure: 1.2 },
  ];

  // ── Street: granite setts, pavements, car tracks ──────────
  const tmp = new THREE.Color();
  terrain(b, {
    size: 440, height: () => 0, texture: 'cobble', texelScale: 0.75, segments: 40,
    color: (x, z) => tmp.set(0x6c6a68).offsetHSL(0, 0, (fbm(x * 0.09, z * 0.09) - 0.5) * 0.1).getHex(),
  });
  b.surfaceAt = () => 'stone';
  for (const s of [-1, 1]) for (const [z0, z1] of [[SIDE_Z + 6, 62], [-130, SIDE_Z - 6]] as const) {
    b.box(5, 0.09, z1 - z0, flag, { x: s * 12.5, z: (z0 + z1) / 2 });
    b.box(0.25, 0.11, z1 - z0, granite, { x: s * 9.9, z: (z0 + z1) / 2 });
  }
  b.minimap.push({ type: 'rect', x: 0, z: -20, w: 20, h: 150, color: '#45464a' }, { type: 'rect', x: 0, z: SIDE_Z, w: 60, h: 12, color: '#45464a' });
  for (const x of [-3, 3]) for (const z of [-49, -15, 19, 47]) b.cylinder(0.42, 0.42, 0.02, iron, { x, z, y: 0.01 }, 18);

  // ── Elevated railway ──────────────────────────────────────
  for (let z = -168; z <= 96; z += 9) {
    if (Math.abs(z - SIDE_Z) < 4) continue;
    for (const s of [-1, 1]) {
      const x = EL_X + s * 2.9;
      b.box(0.3, DECK - 0.5, 0.3, steel, { x, z });
      b.box(0.6, 0.45, 0.6, steel, { x, z });
      for (const d of [-1, 1]) b.add(new THREE.BoxGeometry(0.1, 0.1, 1.9), steel, { x, z: z + d * 0.65, y: DECK - 1.05, rx: d * 0.78 });
      if (z > -75 && z < 48) b.colliders.push({ kind: 'circle', x, z, r: 0.36 });
    }
    b.box(6.6, 0.55, 0.3, steel, { x: EL_X, z, y: DECK - 0.55 });
  }
  for (const s of [-2.9, -0.75, 0.75, 2.9]) b.box(0.28, 0.5, 290, steel, { x: EL_X + s, z: -40, y: DECK - 0.05 });
  for (const s of [-0.75, 0.75]) b.box(0.1, 0.14, 290, iron, { x: EL_X + s, z: -40, y: DECK + 0.45 });
  for (let z = -130; z <= 70; z += 0.95) b.box(5.6, 0.1, 0.34, wood, { x: EL_X, z, y: DECK + 0.33 });
  for (const s of [-3.3, 3.3]) {
    b.box(0.07, 0.07, 290, iron, { x: EL_X + s, z: -40, y: DECK + 1.45 });
    for (let z = -130; z <= 70; z += 2.2) b.box(0.07, 1.1, 0.07, iron, { x: EL_X + s, z, y: DECK + 0.4 });
  }
  b.minimap.push({ type: 'line', x: EL_X, z: -100, x2: EL_X, z2: 70, color: '#6f8076' });
  // Station: platform, canopy and a stair from the pavement.
  b.box(2.6, 0.25, 16, wood, { x: -2.3, z: -10, y: DECK + 0.3 });
  for (let z = -17; z <= -3; z += 3.5) b.box(0.14, 2.6, 0.14, steel, { x: -1.2, z, y: DECK + 0.55 });
  b.box(3, 0.14, 17, copper, { x: -2.3, z: -10, y: DECK + 3.15 });
  sign(b, 'UPTOWN TRAINS · 5 CENTS', 5, 0.55, { x: -0.95, z: -10, y: DECK + 2.3, ry: Math.PI / 2 }, '#14231c');
  for (let i = 0; i < 18; i++) b.box(2, 0.14, 0.38, iron, { x: -12, z: -1.5 - i * 0.38, y: 0.18 + i * 0.35 });
  for (const x of [-13.05, -10.95]) {
    b.add(new THREE.BoxGeometry(0.1, 0.1, 9.3), steel, { x, z: -4.7, y: 4.25, rx: 0.745 });
    for (let i = 0; i < 6; i++) b.box(0.08, 1.05, 0.08, steel, { x, z: -1.5 - i * 1.2, y: 0.3 + i * 1.1 });
  }
  b.box(11, 0.16, 2, wood, { x: -7, z: -9, y: DECK - 0.1 });
  b.colliders.push({ kind: 'box', x: -12, z: -4.7, hx: 1.15, hz: 3.6 });

  // The train: wooden cars with clerestory roofs, electric since the early 1900s.
  const carPaint = flat(0x5a3124, { roughness: 0.4 }), roofPaint = flat(0x3c4440, { roughness: 0.6 });
  const el = new Rig();
  for (let k = 0; k < 4; k++) {
    const z = -k * 12.4;
    el.box(2.5, 2.1, 11.6, carPaint, 0, 1.6, z).box(2.6, 0.16, 12, roofPaint, 0, 2.73, z).box(1.3, 0.36, 10, roofPaint, 0, 2.98, z).box(2.2, 0.35, 11, iron, 0, 0.4, z);
    for (let i = -4; i <= 4; i++) for (const x of [-1.26, 1.26]) el.box(0.03, 0.82, 0.86, pane, x, 2, z + i * 1.18);
    for (const x of [-0.55, 0.55]) el.box(0.6, 0.8, 0.03, pane, x, 2, z + 5.81).box(0.6, 0.8, 0.03, pane, x, 2, z - 5.81);
    for (const dz of [-4, 4]) for (const x of [-0.75, 0.75]) el.add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 14).rotateZ(Math.PI / 2), iron, { x, y: 0.34, z: z + dz });
  }
  const train = b.object(el.build());
  train.position.set(EL_X, DECK + 0.6, -20);
  const rumble = { kind: 'machinery' as const, position: [EL_X, DECK, 0] as [number, number, number], volume: 0.75, radius: 36 };
  b.audio.push(rumble);
  b.onUpdate((dt) => { train.position.z += dt * 9; if (train.position.z > 130) train.position.z = -170; rumble.position[2] = train.position.z - 18; });

  // ── Towers, shops, water tanks and fire escapes ───────────
  const tank = (x: number, z: number, y: number) => {
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) b.box(0.16, 2.6, 0.16, iron, { x: x + dx, z: z + dz, y });
    b.box(2.4, 0.16, 2.4, iron, { x, z, y: y + 2.4 });
    b.cylinder(1.5, 1.6, 3, wood, { x, z, y: y + 2.55 }, 16);
    for (const k of [0.3, 1.5, 2.7]) b.add(new THREE.TorusGeometry(1.57 - k * 0.033, 0.035, 4, 24).rotateX(Math.PI / 2), iron, { x, z, y: y + 2.55 + k });
    b.cylinder(0.05, 1.75, 1.1, darkTrim, { x, z, y: y + 5.55 }, 16);
  };
  const fireEscape = (side: number, z: number, floors: number, floorH: number) => {
    const x = side * 14.45; // facades face the avenue at |x| = 15
    for (let f = 1; f < floors; f++) {
      const y = f * floorH + 0.35;
      b.box(1.1, 0.07, 3.6, iron, { x, z, y });
      b.box(0.05, 0.05, 3.6, iron, { x: x - side * 0.53, z, y: y + 1 });
      for (let k = -1.75; k <= 1.8; k += 0.5) b.box(0.04, 1, 0.04, iron, { x: x - side * 0.53, z: z + k, y });
      if (f < floors - 1) {
        const lean = f % 2 ? 1 : -1;
        for (const off of [-0.25, 0.25]) b.add(new THREE.BoxGeometry(0.05, 0.05, Math.hypot(floorH, 2.4)), iron, { x: x + off, z, y: y + floorH / 2, rx: lean * Math.atan2(floorH, 2.4) });
        for (let k = 1; k < 8; k++) b.box(0.55, 0.04, 0.16, iron, { x, z: z - lean * (-1.2 + k * 0.3), y: y + (k / 8) * floorH });
      }
    }
    b.box(0.05, floorH - 1.2, 0.5, iron, { x: x - side * 0.5, z: z + 1.2, y: 1.6 });
  };
  const shopNames = ['ROSEN · TAILOR', 'LUNCH ROOM\nCOFFEE 5¢', 'D. MORETTI · BARBER', 'HARBOR HARDWARE', 'NOVAK BAKERY', 'CIGARS · CANDY', 'KEANE & SONS\nSTATIONERS', 'SODA FOUNTAIN', 'CHEN HAND LAUNDRY', 'SHOE REPAIRING', 'DRUGS · SODA', 'O. LINDQVIST · TYPEWRITERS'];
  const shopInk = ['#3a1a16', '#173226', '#18243c', '#2c2a26'];
  let n = 0;
  const tower = (side: number, z: number, w: number, floors: number, style: number, escape: boolean) => {
    const floorH = 3.6, x = side * 21, h = floors * floorH;
    const wall = style < 4 ? brick[style]! : terracotta[style - 4]!;
    const front = -side * Math.PI / 2; // local +z faces the avenue
    building(b, { x, z, ry: front, w, d: 12, h, wall, trim, door: false, windows: { floors, spacing: 2.3, width: 1.1, height: 2, glow: 0xffc070, frame: trim } });
    const f = (dist: number, along: number, y: number): Place => ({ x: side * (15 - dist), z: z + along, y, ry: front });
    b.box(w + 0.4, 0.5, 0.7, trim, f(0.2, 0, floorH - 0.1)); // string course over the storefront
    b.box(w + 0.8, 0.45, 1.2, trim, f(0.3, 0, h - 0.5)); // cornice
    b.box(w + 0.5, 0.3, 0.8, darkTrim, f(0.2, 0, h - 0.8));
    for (let k = -w / 2 + 0.4; k < w / 2; k += 0.9) b.box(0.25, 0.35, 0.55, trim, f(0.3, k, h - 0.85));
    b.box(w, 0.9, 0.4, wall, f(-0.2, 0, h));
    b.box(w, 0.15, 12, tar, { x, z, y: h });
    for (let k = -w / 2 + 0.3; k <= w / 2; k += (w - 0.6) / 3) b.box(0.45, floorH - 0.6, 0.3, trim, f(0.05, k, 0));
    // Storefront glass, door, awning and invented signboard.
    for (const s of [-1, 1]) {
      b.box(w / 2 - 1.2, 2.1, 0.12, pane, f(0.05, s * (w / 4 + 0.2), 0.55));
      b.box(w / 2 - 1.1, 0.55, 0.2, darkTrim, f(0.08, s * (w / 4 + 0.2), 0));
    }
    b.box(1.1, 2.4, 0.12, darkTrim, f(0.08, 0, 0));
    sign(b, shopNames[n % 12]!, w - 1.6, 0.62, f(0.16, 0, 2.98), shopInk[n % 4]!);
    if (n % 3 !== 2) b.add(new THREE.BoxGeometry(w - 1.4, 0.06, 1.7), awnings[n % 4]!, { x: side * 14.2, z, y: 2.5, rz: side * 0.26 });
    if (escape) fireEscape(side, z + (n % 2 ? w / 4 : -w / 4), Math.min(floors, 8), floorH);
    if (floors >= 6 && n % 2 === 0) tank(x - side * 1.5, z + (w / 4) * (n % 4 ? 1 : -1), h);
    b.box(2.2, 2.4, 2.2, wall, { x: x + side * 2, z: z - w / 4, y: h });
    n++;
  };
  // [z centre, width, floors, style, fire escape]
  const east: [number, number, number, number, boolean][] = [[50, 12, 6, 1, false], [37.5, 12, 5, 0, true], [25, 12, 9, 4, false], [12.5, 12, 6, 2, true], [0, 12, 11, 1, false], [-12.5, 12, 5, 0, true], [-40, 12, 8, 5, false], [-53, 13, 6, 0, true], [-67, 14, 12, 6, false], [-83, 16, 7, 1, true], [-101, 18, 10, 2, false], [-121, 18, 8, 4, false]];
  const west: [number, number, number, number, boolean][] = [[50, 12, 7, 2, false], [37.5, 12, 10, 6, false], [25, 12, 6, 0, true], [12.5, 12, 7, 5, false], [0, 12, 5, 3, true], [-12.5, 12, 9, 4, false], [-40, 12, 6, 1, true], [-53, 13, 10, 2, false], [-67, 14, 5, 0, true], [-83, 16, 8, 6, false], [-101, 18, 6, 1, false]];
  for (const t of east) tower(1, ...t);
  for (const t of west) tower(-1, ...t);
  // Close the block faces so nobody walks between or behind buildings.
  for (const s of [-1, 1]) for (const [z0, z1] of [[-74, SIDE_Z - 6], [SIDE_Z + 6, 56]] as const) b.colliders.push({ kind: 'box', x: s * 16.2, z: (z0 + z1) / 2, hx: 1.2, hz: (z1 - z0) / 2 });

  // ── Woolworth Building (1913), 241 m, cream terracotta with a green roof ──
  const glazed = facade(b, '#d9d0b8', 0xffe0a8), roofFlat = flat(0x54504a);
  const WX = -22, WZ = -186;
  block(b, 34, 88, 30, glazed, roofFlat, { x: WX, z: WZ }, 2.6, 4);
  block(b, 18, 62, 18, glazed, roofFlat, { x: WX, z: WZ + 5, y: 88 }, 2.6, 4);
  block(b, 13, 14, 13, glazed, roofFlat, { x: WX, z: WZ + 5, y: 150 }, 2.6, 4);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    for (const [r, y, hh] of [[1.6, 150, 12], [1.1, 164, 8]] as const) b.cylinder(r * 0.15, r, hh, copper, { x: WX + dx * (y === 150 ? 8 : 5.6), z: WZ + 5 + dz * (y === 150 ? 8 : 5.6), y }, 8);
    b.box(2.6, 8, 2.6, trim, { x: WX + dx * 16, z: WZ + dz * 14, y: 88 });
  }
  b.add(new THREE.ConeGeometry(9.6, 30, 4).rotateY(Math.PI / 4).toNonIndexed(), copper, { x: WX, z: WZ + 5, y: 179 });
  b.cylinder(1.6, 1.8, 6, trim, { x: WX, z: WZ + 5, y: 194 }, 8);
  b.cylinder(0.1, 1.7, 9, gold, { x: WX, z: WZ + 5, y: 200 }, 8);
  for (const k of [-15, -9, -3, 3, 9, 15]) b.box(0.9, 90, 0.7, trim, { x: WX + k, z: WZ + 15.2 });

  // ── Skyline: downtown towers in every direction ───────────
  const far = [facade(b, '#8c5a48'), facade(b, '#c9bda4'), facade(b, '#9b9690'), facade(b, '#a87a5c')];
  for (let i = 0; i < b.count(120); i++) {
    const x = b.rand(-150, 150), z = b.rand(-230, 150);
    if ((Math.abs(x) < 36 && z > -135 && z < 62) || (Math.abs(x - WX) < 32 && z < -130) || Math.abs(x) < 16 || Math.abs(z - SIDE_Z) < 16) continue;
    const w = b.rand(10, 18), h = b.rand(20, i % 7 === 0 ? 92 : 52);
    block(b, w, h, b.rand(10, 16), far[i % 4]!, roofFlat, { x, z });
    b.box(w + 0.8, 1, 3, trim, { x, z, y: h });
    if (i % 2 === 0) tank(x, z, h);
  }
  // Both ends of the side street are closed by buildings further off.
  for (const s of [-1, 1]) {
    block(b, 14, 34, 22, far[s > 0 ? 0 : 3]!, roofFlat, { x: s * 58, z: SIDE_Z });
    block(b, 24, 22, 8, far[2]!, roofFlat, { x: s * 40, z: SIDE_Z + 12 });
    block(b, 24, 28, 8, far[1]!, roofFlat, { x: s * 40, z: SIDE_Z - 12 });
    b.colliders.push({ kind: 'box', x: s * 18, z: SIDE_Z, hx: 0.4, hz: 6 });
    for (let z = SIDE_Z - 5; z <= SIDE_Z + 5; z += 1.4) b.box(0.12, 1.05, 0.12, wood, { x: s * 17.4, z });
    b.box(0.1, 0.22, 11, awnings[3]!, { x: s * 17.4, z: SIDE_Z, y: 0.85 });
  }

  // ── Traffic: motor cars, a truck and horse wagons ─────────
  const lacquer = [0x14161a, 0x14161a, 0x1c2a22, 0x2a1a18].map((c) => flat(c));
  const spoke = flat(0xa07c3c), rubber = flat(0x101010), glass = flat(0x8fa4b0), brass = flat(0xc9a050), leather = flat(0x23201d);
  const headlamp = nightGlow(b, 0xfff0c0, 4, 0.1);
  const coatCloth = flat(0x2f333c), face = flat(0xc99a78);
  const person = (rig: Rig, x: number, y: number, z: number) => {
    rig.add(new THREE.CapsuleGeometry(0.19, 0.4, 4, 10), coatCloth, { x, y: y + 0.4, z });
    rig.add(new THREE.SphereGeometry(0.125, 12, 10), face, { x, y: y + 0.9, z });
    rig.add(new THREE.CylinderGeometry(0.11, 0.135, 0.14, 12), leather, { x, y: y + 1.03, z });
  };
  const motorcar = (paint: THREE.Material, kind: 'touring' | 'sedan' | 'truck'): Vehicle => {
    const rig = new Rig();
    // Tall, narrow body on a ladder chassis: radiator, bonnet, separate mudguards, running boards.
    rig.box(0.95, 0.14, 3.2, iron, 0, 0.62, 0);
    rig.box(0.72, 0.52, 0.85, paint, 0, 0.98, 1.05).box(0.66, 0.62, 0.1, brass, 0, 1, 1.52);
    rig.add(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), brass, { y: 1.36, z: 1.52 });
    for (const s of [-1, 1]) {
      rig.add(new THREE.SphereGeometry(0.13, 12, 10), headlamp, { x: s * 0.5, y: 1.08, z: 1.46 });
      for (const z of [1.2, -1.15]) rig.add(new THREE.TorusGeometry(0.47, 0.07, 4, 14, Math.PI).rotateY(Math.PI / 2), paint, { x: s * 0.76, y: 0.4, z, s: [1.8, 1, 1] });
      rig.box(0.3, 0.06, 1.45, iron, s * 0.74, 0.5, 0.02);
    }
    if (kind === 'truck') {
      rig.box(1.35, 1, 0.85, paint, 0, 1.15, 0.2).box(1.4, 0.1, 1, leather, 0, 2.15, 0.2).box(1.55, 0.14, 1.7, wood, 0, 0.8, -1.05);
      for (const s of [-0.75, 0.75]) rig.box(0.07, 0.55, 1.7, wood, s, 1.15, -1.05).box(0.06, 0.55, 0.06, paint, s * 0.85, 1.85, 0.6);
      for (const [x, z] of [[-0.35, -0.7], [0.35, -0.7], [0, -1.45]] as const) rig.box(0.65, 0.6, 0.65, wood, x, 1.18, z, 0, x);
      person(rig, -0.3, 1, 0.15);
    } else {
      rig.box(1.25, 0.6, 1.9, paint, 0, 1, -0.45).box(1.15, 0.35, 0.3, paint, 0, 1.3, 0.55);
      rig.box(1.2, 0.5, 0.04, glass, 0, 1.75, 0.62);
      for (const s of [-0.6, 0.6]) for (const z of [0.6, -0.25, -1.35]) rig.box(0.05, 0.85, 0.05, iron, s, 1.7, z);
      rig.box(1.36, 0.09, 2.15, leather, 0, 2.15, -0.38);
      if (kind === 'sedan') {
        for (const s of [-0.62, 0.62]) rig.box(0.03, 0.55, 1.9, glass, s, 1.6, -0.38).box(0.06, 0.55, 0.1, paint, s * 1.01, 1.6, -0.35);
        rig.box(1.25, 0.85, 0.07, paint, 0, 1.7, -1.38);
      }
      person(rig, -0.28, 0.9, 0.05);
      if (kind === 'touring') person(rig, 0.3, 0.9, -0.85);
      rig.add(new THREE.TorusGeometry(0.34, 0.07, 8, 18), rubber, { y: 1.05, z: -1.48 }); // spare
    }
    const body = rig.build();
    const wheels = [1.2, -1.15].map((z) => {
      const node = axle(0.4, 0.76, rubber, spoke, 12, 0.055);
      node.position.set(0, 0.4, z);
      body.add(node);
      return { node, r: 0.4 };
    });
    return { object: body, half: [0.92, 1.75], wheels };
  };
  const coats = [0x4a2e1e, 0x8a8078].map((c) => flat(c));
  const wagon = (coat: THREE.Material, side: string): Vehicle => {
    const rig = new Rig(), h = horse(coat, iron), object = new THREE.Group();
    h.object.position.z = 1.65;
    rig.box(1.6, 0.14, 2.8, wood, 0, 1, -1.2).box(1.55, 1.15, 2.2, flat(side), 0, 1.65, -1.5).box(1.7, 0.1, 2.35, trim, 0, 2.27, -1.5);
    for (const s of [-0.45, 0.45]) rig.box(0.07, 0.07, 2.2, wood, s, 1.1, 0.9);
    person(rig, 0, 1.05, -0.1);
    object.add(rig.build(), h.object);
    const wheels = ([[-2, 0.6], [-0.4, 0.48]] as const).map(([z, r]) => {
      const node = axle(r, 0.96, iron, spoke);
      node.position.set(0, r, z);
      object.add(node);
      return { node, r };
    });
    return { object, half: [1.05, 2.8], wheels, animate: h.step };
  };
  traffic(b, [[3, 90], [3, -150]], false, 5.2, [motorcar(lacquer[0]!, 'touring'), motorcar(lacquer[1]!, 'sedan'), motorcar(lacquer[2]!, 'truck'), motorcar(lacquer[3]!, 'sedan'), motorcar(lacquer[1]!, 'touring'), motorcar(lacquer[0]!, 'sedan'), motorcar(lacquer[2]!, 'touring')]);
  traffic(b, [[7.3, 90], [7.3, -150]], false, 1.7, [wagon(coats[0]!, '#7a2c22'), wagon(coats[1]!, '#2a4a3a'), wagon(coats[0]!, '#c2a15a')]);
  traffic(b, [[EL_X, -150], [EL_X, 90]], false, 4.4, [motorcar(lacquer[0]!, 'sedan'), motorcar(lacquer[2]!, 'truck'), motorcar(lacquer[1]!, 'touring'), motorcar(lacquer[3]!, 'sedan'), motorcar(lacquer[0]!, 'truck')]);
  b.audio.push({ kind: 'traffic', position: [3, 1, 14], volume: 0.6, radius: 30 }, { kind: 'traffic', position: [-4, 1, -35], volume: 0.5, radius: 32 });

  // ── Street furniture ──────────────────────────────────────
  // Bishop's-crook lamp posts.
  const lamps: [number, number][] = [[10.4, 42], [10.4, 23], [10.4, 3], [10.4, -18], [-10.4, 32], [-10.4, 13], [-10.4, -16], [10.4, -40], [-10.4, -42], [10.4, -62], [-10.4, -64]];
  for (const [x, z] of lamps) {
    const s = -Math.sign(x);
    b.cylinder(0.18, 0.28, 0.7, iron, { x, z }, 10);
    b.cylinder(0.07, 0.11, 5, iron, { x, z, y: 0.6 }, 10);
    b.add(new THREE.TorusGeometry(0.55, 0.05, 6, 20, Math.PI * 1.15), iron, { x: x + s * 0.55, z, y: 5.55, ry: s > 0 ? 0 : Math.PI, rz: -0.15 });
    b.add(new THREE.SphereGeometry(0.2, 14, 10), bulb, { x: x + s * 1.1, z, y: 5.15, s: [1, 1.3, 1] }, false, false);
    b.add(new THREE.ConeGeometry(0.26, 0.22, 12), iron, { x: x + s * 1.1, z, y: 5.47 });
    b.colliders.push({ kind: 'circle', x, z, r: 0.28 });
  }
  pools(b, lamps.map(([x, z]) => ({ x: x - Math.sign(x) * 1.1, z, r: 4.5 })), 0xffcf8a, 0.35);
  pools(b, [...east, ...west].map((t, i) => ({ x: i < east.length ? 13.6 : -13.6, z: t[0], r: 3 })), 0xffb860, 0.16); // spill from shop windows
  const street = [[9.3, 23], [9.3, 3], [-9.3, 13], [9.3, -18], [9.3, 42], [-9.3, -16]].map(([x, z]) => b.light(0xffd090, 0, 18, { x: x!, z: z!, y: 5 }));
  b.onUpdate((_, c) => { const i = Math.max(0, 1 - c.daylight * 1.4) * 22; for (const l of street) l.intensity = i; });

  // Newsstand.
  const NX = 13.6, NZ = 18;
  const stand = flat(0x3f7458, { roughness: 0.6 });
  const glazing = flat(0xbfd8d8, { roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const papers = [flat(0xe6dfcc), flat(0xc9bc9a)];
  b.box(1.4, 1, 3, stand, { x: NX, z: NZ, solid: true });
  b.box(0.15, 2.5, 3, stand, { x: NX + 0.65, z: NZ });
  b.box(1.9, 0.12, 3.4, stand, { x: NX - 0.1, z: NZ, y: 2.5 });
  for (let i = 0; i < 24; i++) b.box(0.34, 0.05 + (i % 3) * 0.03, 0.42, i % 5 === 0 ? awnings[0]! : papers[i % 2]!, { x: NX - 0.35 + (i % 3) * 0.4, z: NZ - 1.25 + Math.floor(i / 3) * 0.36, y: 1 });
  sign(b, 'NEWS · MAGAZINES', 2.9, 0.42, { x: NX - 0.98, z: NZ, y: 2.72, ry: -Math.PI / 2 }, '#1d3a2c');
  sign(b, 'THE EVENING LEDGER\nPROHIBITION IN FORCE', 1.2, 0.75, { x: NX - 0.73, z: NZ + 0.7, y: 0.55, ry: -Math.PI / 2 }, '#e8e0cc', '#151210');
  sign(b, 'THE MORNING CALL\nWOMEN PREPARE TO\nVOTE NATIONWIDE', 1.2, 0.75, { x: NX - 0.73, z: NZ - 0.7, y: 0.55, ry: -Math.PI / 2 }, '#e8e0cc', '#151210');
  // Subway kiosk (IRT, open since 1904): glass and iron with a domed roof.
  const KZ = -6;
  b.box(1.9, 0.25, 3.4, granite, { x: 13.6, z: KZ });
  for (const dx of [-0.85, 0.85]) for (const dz of [-1.6, 0, 1.6]) b.box(0.12, 2.4, 0.12, steel, { x: 13.6 + dx, z: KZ + dz });
  for (const dx of [-0.85, 0.85]) b.box(0.05, 1.2, 3.2, glazing, { x: 13.6 + dx, z: KZ, y: 1 });
  b.box(2.2, 0.2, 3.8, copper, { x: 13.6, z: KZ, y: 2.4 });
  b.add(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), copper, { x: 13.6, z: KZ, y: 2.6, s: [1, 0.75, 1.7] });
  sign(b, 'SUBWAY', 1.4, 0.34, { x: 13.6, z: KZ + 1.93, y: 2.5 }, '#10241a');
  b.colliders.push({ kind: 'box', x: 13.6, z: KZ, hx: 1, hz: 1.75 });
  // Hydrants, post box, barrels and crates.
  const red = flat(0x8a2a20, { roughness: 0.4 });
  for (const [x, z] of [[10.5, 8], [-10.5, 24], [10.5, -48], [-10.5, -24]] as const) {
    b.cylinder(0.17, 0.2, 0.7, red, { x, z, solid: true }, 10);
    b.add(new THREE.SphereGeometry(0.18, 10, 8), red, { x, z, y: 0.72 });
    b.box(0.55, 0.14, 0.14, red, { x, z, y: 0.42 });
  }
  const olive = flat(0x4a5a34);
  b.box(0.55, 1.05, 0.5, olive, { x: 10.6, z: 33.5, y: 0.25, solid: true });
  b.add(new THREE.CylinderGeometry(0.275, 0.275, 0.5, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), olive, { x: 10.6, z: 33.5, y: 1.3 });
  for (const [x, z, k] of [[14.2, 8, 0], [14.3, 9, 1], [-14.2, 20, 0], [-14, 21, 1], [14.2, -37, 0], [-14.2, 6, 1], [14, 41.5, 1]] as const) {
    if (k) b.box(0.75, 0.65, 0.75, wood, { x, z, ry: z * 0.3, solid: true });
    else b.cylinder(0.34, 0.3, 0.9, wood, { x, z, solid: true }, 12);
  }
  // Pushcart with fruit.
  b.box(1.2, 0.14, 2.2, wood, { x: -13, z: 30, y: 0.8 });
  for (const s of [-0.65, 0.65]) b.add(new THREE.TorusGeometry(0.45, 0.04, 6, 18).rotateY(Math.PI / 2), iron, { x: -13 + s, z: 30, y: 0.45 });
  const orange = flat(0xd07a22), apple = flat(0x9a2c22);
  for (let i = 0; i < 40; i++) b.add(new THREE.SphereGeometry(0.11, 8, 6), i % 8 < 4 ? orange : apple, { x: -13.4 + (i % 4) * 0.27, z: 29.2 + Math.floor(i / 4) * 0.19, y: 1.04 + (i % 3) * 0.015 });
  b.colliders.push({ kind: 'box', x: -13, z: 30, hx: 0.75, hz: 1.2 });
  // Steam rising from street vents (district steam has served Manhattan since 1882).
  for (const [x, z] of [[0, 8], [-1.2, -33], [1, -58]] as const) puffs(b, () => new THREE.Vector3(x, 0.1, z), { color: 0xe8e6e2, size: 0.55, life: 4, rise: 0.8, wind: 0.3, count: 26, opacity: 0.2 });
  for (const x of [-40, 30]) puffs(b, () => new THREE.Vector3(x, 58, x < 0 ? -80 : -95), { color: 0xcfcac4, size: 5, life: 10, rise: 1.2, wind: 2, count: 30, opacity: 0.4 });

  // ── People and animals ────────────────────────────────────
  const man = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const suit = b.pick([0x2c2a28, 0x3f3a32, 0x28303f, 0x55493a, 0x454648]);
    return { path, top: suit, bottom: suit, head: 'brim', headColor: b.pick([0x1a1816, 0x4a3c2c, 0xd8c796]), speed: b.rand(0.9, 1.5), ...extra };
  };
  const woman = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const dress = b.pick([0x2e3a58, 0x6a2e34, 0x3c5446, 0x74603e, 0x35303a, 0xc9bca4]);
    return { path, top: dress, bottom: dress, skirt: 'long', head: 'cloth', headColor: b.pick([0x241c1a, 0x7a5a48, 0x9a2f30, 0xd8cdb4]), speed: b.rand(0.9, 1.3), ...extra };
  };
  people(b, [
    man([[11.2, 22], [11.2, 6], [12, 4], [12, 22]]), woman([[11.6, -16], [11.6, 14]]), man([[-11.5, 44], [-11.5, 2]]), woman([[-12.8, -18], [-12.8, 27]]),
    man([[-11.4, -20], [-11.4, -68]]), woman([[11.4, -70], [11.4, -36]]),
    man([[11.9, 17.6]], { activity: 'talk', yaw: Math.PI / 2 }), // customer
    man([[14, 17]], { activity: 'idle', yaw: -Math.PI / 2, head: 'cloth', headColor: 0x4a4038 }), // newsie
    man([[11.6, 12]], { activity: 'idle', yaw: -2.2, scale: 0.72, head: 'cloth', headColor: 0x5a4a38 }),
    man([[9.6, -22.5]], { activity: 'talk', yaw: -1.4, top: 0x14203a, bottom: 0x14203a, head: 'helmet', headColor: 0x14203a, scale: 1.06 }), // policeman
    woman([[12.4, 1.5]], { activity: 'talk', yaw: 0 }), woman([[12.4, 2.8]], { activity: 'talk', yaw: Math.PI }),
    man([[-11.8, 30]], { activity: 'work', yaw: -Math.PI / 2 }),
    man([[13.8, -37.8]], { activity: 'work', yaw: 0, head: 'cloth' }),
    man([[-12.5, 8.5]], { activity: 'talk', yaw: 0 }), man([[-12.5, 10]], { activity: 'talk', yaw: Math.PI }),
    ...Array.from({ length: b.count(22) }, (_, i) => {
      // The east pavement around the arrival point stays clear.
      const s = i % 2 ? 1 : -1, x = s * b.rand(11.2, 13), z = b.pick([b.rand(-70, -36), b.rand(-20, -10), s < 0 ? b.rand(22, 44) : b.rand(2, 16)]);
      const end = z + b.rand(8, 20) * (z > 24 || (z < -10 && z > -21) ? -0.5 : 1);
      return (i % 3 ? man : woman)([[x, z], [x, s > 0 ? Math.min(end, 19) : end]]);
    }),
  ]);
  beast(b, { path: [[14, -34], [14, -44], [11.5, -40]], length: 0.75, color: 0x8a6a48, speed: 0.9, neck: 0.18, tail: 0.3 });
  flock(b, 30, [0, 34, -40], 30, 0x8a8c92, 0.4); // pigeons

  // ── Trees and air ─────────────────────────────────────────
  const trees = [{ x: 10.6, z: 46 }, { x: -10.6, z: 40 }, { x: 10.6, z: -54 }];
  plant(b, 'oak', trees, { solid: true, scale: [0.6, 0.75], tint: 0x5c7436 });
  for (const t of trees) b.box(1, 0.12, 1, iron, { x: t.x, z: t.z });
  emitter(b, { count: 220, area: [26, 8, 60], position: [0, 4, -5], velocity: [0.8, 0.02, 0.2], color: 0xd8c8a0, size: 0.03, opacity: 0.4, drift: 0.7 });
  b.audio.push(
    { kind: 'crowd', position: [12, 1.5, 14], volume: 0.55, radius: 30 }, { kind: 'crowd', position: [-12, 1.5, -42], volume: 0.45, radius: 28 },
    { kind: 'market', position: [-13, 1.5, 30], volume: 0.35, radius: 16 }, { kind: 'wind', volume: 0.18 },
    { kind: 'birds', position: [10.6, 4, 46], volume: 0.3, radius: 18 }, { kind: 'bells', position: [-30, 30, -90], volume: 0.3, radius: 110 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'woolworth', title: 'The Woolworth Building', position: [12, 1.3, 23.5], status: 'evidence',
    body: 'Completed in 1913 to designs by Cass Gilbert, this Gothic tower clad in terracotta rises about 241 m. In 1920 it is the tallest building in the world.',
    note: 'Look north-west up the avenue. The building is real; its position, distance and detail are simplified.', sources: [LPC] });
  b.poi({ id: 'elevated', title: 'The elevated railway', position: [-11.4, 1.3, 1], status: 'evidence', radius: 4,
    body: 'Trains on iron viaducts ran above several Manhattan avenues from about 1870, after an experimental line of 1868. Steam engines gave way to electric cars in the early 1900s. They were fast, loud and cast the street into shadow.',
    note: 'This station, stair and train are a composite, not a specific line or stop.', sources: [TRANSIT] });
  b.poi({ id: 'newsstand', title: 'The newsstand', position: [11.6, 1.3, 19], status: 'reconstruction',
    body: 'New Yorkers in 1920 got their news on paper, from many competing daily editions in several languages. Stands like this crowded busy corners and station stairs.',
    note: 'The newspapers, headlines and vendor are invented. The headlines refer to real events of 1920.', sources: [NARA18, NARA19] });
  b.poi({ id: 'subway', title: 'Down to the subway', position: [11.8, 1.3, -6], status: 'evidence',
    body: 'The first IRT subway line opened on 27 October 1904, with ornate iron-and-glass kiosks marking the stairs. By 1920 the underground network is growing fast.',
    note: 'The kiosk is a simplified replica of the period type; the stairs cannot be entered.', sources: [TRANSIT] });
  b.poi({ id: 'modelt', title: 'Motors and horses', position: [10.6, 1.3, 13], status: 'evidence',
    body: 'Ford’s Model T, built from 1908, had made the motor car affordable, and by 1920 it was the most common car in America. Horse-drawn wagons still made many city deliveries.',
    note: 'The cars here are generic Model T-style shapes, and the mix of traffic is illustrative.', sources: [FORD] });
  b.poi({ id: 'watertank', title: 'Water tanks on the roofs', position: [-11.6, 1.3, 14], status: 'evidence',
    body: 'City water pressure lifts water only about six storeys. Taller buildings pump it to wooden tanks on the roof and let gravity do the rest.',
    note: 'Look up. Tank sizes and placement are illustrative.', sources: [{ title: 'NYC Department of Environmental Protection: water supply', url: 'https://www.nyc.gov/site/dep/water/water-supply.page' }] });
  b.poi({ id: 'fireescape', title: 'Iron fire escapes', position: [12, 1.3, 15.5], status: 'reconstruction', radius: 3,
    body: 'Laws passed after deadly tenement fires required a second way out of many residential buildings. Outside iron stairs became a signature of New York streets, and doubled as balconies and storage.',
    note: 'The buildings and their shops are invented composites.', sources: [{ title: 'New York State Tenement House Act (1901)' }] });

  b.collectible({ id: 'prohibition', title: 'Dry since January', position: [-12, 1, 24], status: 'evidence', fact: 'Nationwide Prohibition took effect on 17 January 1920. Selling alcoholic drinks is now illegal, though hidden bars are quick to appear.' });
  b.collectible({ id: 'suffrage', title: 'Votes for women', position: [12.5, 1, 5], status: 'evidence', fact: 'The 19th Amendment was ratified in August 1920. New York State women already won the vote in 1917.' });
  b.collectible({ id: 'radio', title: 'No radio on this street', position: [-12.5, 1, -17], status: 'evidence', fact: 'Pittsburgh’s KDKA began regular commercial broadcasts in November 1920. Home radio sets are still a novelty; New York’s big stations are yet to start.' });
  b.collectible({ id: 'skyline', title: 'Buildings not yet here', position: [12.5, 1, -46], status: 'evidence', fact: 'The Chrysler Building (1930) and Empire State Building (1931) do not exist yet.' });
  b.collectible({ id: 'zoning', title: 'Why towers step back', position: [-12.5, 1, -52], status: 'evidence', fact: 'A 1916 zoning rule makes new skyscrapers set back as they rise, to let daylight reach the street.' });
  b.collectible({ id: 'census', title: 'Five and a half million', position: [13, 1, 45], status: 'evidence', fact: 'The 1920 census counts about 5.6 million New Yorkers. More than a third were born outside the United States.' });

  return b.finish();
}
