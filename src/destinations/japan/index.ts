/** A composite castle town in autumn 1600, before Sekigahara. North is -z; rice fields lie east (+x). */
import * as THREE from 'three';
import { WorldBuilder } from '../../kit/builder';
import { beast, flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm, smoothstep } from '../../kit/math';
import { emitter, fire } from '../../kit/particles';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import { water } from '../../kit/water';
import type { BuildContext, Source, World } from '../../core/types';
import { curvedRoof, folk, frame, ridge, stoneBase, type Dressed, type RoofMats } from './helpers';

const TURNBULL: Source = { title: 'S. Turnbull, Japanese Castles 1540–1640 (Osprey, 2003)' };
const COALDRAKE: Source = { title: 'W. H. Coaldrake, Architecture and Authority in Japan (1996)' };
const BRYANT: Source = { title: 'A. J. Bryant, Sekigahara 1600 (Osprey, 1995)' };
const BERRY: Source = { title: 'M. E. Berry, Hideyoshi (Harvard University Press, 1982)' };
const JAANUS: Source = { title: 'JAANUS: ishioki itabuki (stone-weighted board roofs)', url: 'https://projects.mcah.columbia.edu/jaanus/node/3709' };
const JAANUS_M: Source = { title: 'JAANUS: machiya (townhouses)', url: 'https://projects.mcah.columbia.edu/jaanus/node/2637' };

const WATER_Y = -0.7;
const RIVER_Z = -14;
const DECK_Y = 0.12;

function height(x: number, z: number): number {
  const hills = smoothstep(100, 190, Math.hypot(x, z + 10));
  let h = hills * (fbm(x * 0.016, z * 0.016, 4) * 52 - 8) + (fbm(x * 0.14, z * 0.14, 3) - 0.5) * 0.07;
  const river = smoothstep(RIVER_Z - 6, RIVER_Z - 3.6, z) * (1 - smoothstep(RIVER_Z + 3.6, RIVER_Z + 6, z));
  h = h * (1 - river) - river * 2;
  return h;
}

function seg(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 1600);
  const size = ctx.quality.textureSize;
  const ishi = pbr('cobble', size, { color: 0xaaa392, worldScale: 0.3 });
  const granite = pbr('stone', size, { color: 0xb4b0a4, worldScale: 0.6 });
  const plaster = pbr('plaster', size, { color: 0xf2ede0, worldScale: 0.3 });
  const earthWall = pbr('plaster', size, { color: 0xc9a878, worldScale: 0.4 });
  const wood = pbr('wood', size, { color: 0x8c6440, worldScale: 0.55 });
  const darkWood = pbr('wood', size, { color: 0x4c3626, worldScale: 0.8 });
  const black = pbr('wood', size, { color: 0x2c2826, worldScale: 0.6 });
  const vermilion = flat(0xb8371f, { roughness: 0.55 });
  const thatch = pbr('thatch', size, { color: 0xb59a5e, worldScale: 0.45 });
  const straw = flat(0xc9a95a, { roughness: 1 });
  const boards = pbr('wood', size, { color: 0x857764, worldScale: 0.7, side: THREE.DoubleSide });
  const iron = flat(0x26282c, { metalness: 0.8, roughness: 0.45 });
  const gold = flat(0xd2a84a, { metalness: 0.9, roughness: 0.3 });
  const ink = flat(0x14100c);
  const indigo = flat(0x233a5e, { side: THREE.DoubleSide, roughness: 1 });
  const rust = flat(0x8a3b24, { side: THREE.DoubleSide, roughness: 1 });
  const white = flat(0xeee8d8, { side: THREE.DoubleSide, roughness: 1 });
  const sack = flat(0xbfa676, { roughness: 1 });
  const pottery = flat(0x6d4a34, { roughness: 0.4 });
  const roofs: RoofMats = {
    tile: pbr('tile', size, { color: 0x7a8490, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }),
    ridge: flat(0x4c545e, { roughness: 0.45, metalness: 0.25 }),
    trim: flat(0x2e343b, { roughness: 0.5 }),
  };
  /** Paper lit from within: cream by day, glowing after dusk. */
  const paper = new THREE.MeshStandardMaterial({ color: 0xf0e2c0, emissive: 0xff9a3a, emissiveIntensity: 0, roughness: 0.95 });
  b.onUpdate((_, c) => { paper.emissiveIntensity = Math.max(0, 1 - c.daylight * 1.5) * 1.3; });

  b.bounds = { minX: -46, maxX: 42, minZ: -80, maxZ: 46 };
  b.spawn = { x: 0, z: 35, yaw: 0 };
  b.portal = [0, 0, 42];
  b.weather = ['clear', 'cloudy', 'fog', 'rain', 'storm'];
  b.startHour = 9.5;
  b.grade = { tint: [1.04, 0.99, 0.94], saturation: 1.1, contrast: 1.08, vignette: 0.3, bloom: 0.3 };
  b.skyKeys = [
    { t: 0, zenith: 0x0a1233, horizon: 0x26345c, ground: 0x1c1a18, sun: 0xb4c8ff, sunIntensity: 1.15, hemi: 0.95, fog: 0x172038, fogDensity: 0.0035, exposure: 1.35 },
    { t: 5.8, zenith: 0x35487e, horizon: 0xeaa080, ground: 0x40332a, sun: 0xffa878, sunIntensity: 1.2, hemi: 0.7, fog: 0xbc9490, fogDensity: 0.006 },
    { t: 8.5, zenith: 0x4a86c8, horizon: 0xe9e2d0, ground: 0x7a6a4c, sun: 0xffeed0, sunIntensity: 2.5, hemi: 0.85, fog: 0xc8d0d4, fogDensity: 0.0034 },
    { t: 12.5, zenith: 0x2f74c4, horizon: 0xcadfea, ground: 0x857452, sun: 0xfff6e6, sunIntensity: 2.9, hemi: 0.9, fog: 0xbdd0da, fogDensity: 0.0025, exposure: 0.92 },
    { t: 17.3, zenith: 0x4a68a4, horizon: 0xf7ae6a, ground: 0x6c5038, sun: 0xffae62, sunIntensity: 2.4, hemi: 0.9, fog: 0xc89c80, fogDensity: 0.0034, exposure: 1.08 },
    { t: 19.6, zenith: 0x171f46, horizon: 0x7c4866, ground: 0x221a18, sun: 0xff7c60, sunIntensity: 0.6, hemi: 0.6, fog: 0x382c48, fogDensity: 0.004, exposure: 1.18 },
  ];

  // ── Ground ────────────────────────────────────────────────
  const paths: [number, number, number, number, number][] = [
    [0, 50, 0, -28, 4.4], [0, 14, -30, 14, 2.2], [0, -2, 22, -2, 2.4], [0, 16, 40, 16, 0.9], [0, -30, 0, -54, 6], [-20, -38, 20, -38, 5], [0, 30, -20, 34, 1.5],
  ];
  const worn = (x: number, z: number) => {
    let d = 1e9;
    for (const [ax, az, bx, bz, w] of paths) d = Math.min(d, seg(x, z, ax, az, bx, bz) - w);
    return 1 - smoothstep(-0.5, 1.6, d + (fbm(x * 0.35, z * 0.35, 3) - 0.5) * 2.4);
  };
  const paddy = (x: number, z: number) => (x > 18 && z > -6 && z < 70 && Math.abs(z - 16) > 1.4 && Math.abs(x - 30) > 0.8) || x > 55 || (z > 54 && Math.abs(x) > 6);
  const grass = new THREE.Color(0x7d7a3a), earth = new THREE.Color(0x93795a), gravel = new THREE.Color(0xb0a48c), rice = new THREE.Color(0xc59a3c), stubble = new THREE.Color(0x9a8450), bed = new THREE.Color(0x454234), forest = new THREE.Color(0x3c4a2a), red = new THREE.Color(0x8c3a1e), amber = new THREE.Color(0xb8762a), tmp = new THREE.Color();
  terrain(b, {
    size: 460, height, texture: 'ground', texelScale: 0.24, segments: ctx.quality.density > 0.5 ? 140 : 110,
    color: (x, z, h) => {
      tmp.copy(grass).offsetHSL((fbm(x * 0.05, z * 0.05) - 0.5) * 0.05, 0, (fbm(x * 0.11, z * 0.11) - 0.5) * 0.1);
      if (h > 3) {
        // Autumn mosaic on the mountains.
        const n = fbm(x * 0.06, z * 0.06, 3);
        return tmp.copy(forest).lerp(amber, smoothstep(0.48, 0.62, n)).lerp(red, smoothstep(0.55, 0.7, fbm(z * 0.08, x * 0.08, 3))).getHex();
      }
      if (paddy(x, z)) tmp.lerp(Math.floor((x + 400) / 12) % 2 ? rice : stubble, 0.85).offsetHSL(0, 0, Math.sin(z * 4) * 0.02);
      if (z < -21 && z > -82 && Math.abs(x) < 34) tmp.lerp(gravel, 0.85);
      if (h < -0.35) return tmp.lerp(bed, 0.85).getHex();
      return tmp.lerp(earth, worn(x, z) * 0.93).getHex();
    },
  });
  // The deck is level with the street, so the channel beneath must not drop the player or NPCs.
  const ground = b.groundHeight;
  const onBridge = (x: number, z: number) => Math.abs(x) < 3.4 && Math.abs(z - RIVER_Z) < 7;
  b.groundHeight = (x, z) => (onBridge(x, z) ? DECK_Y : ground(x, z));
  b.surfaceAt = (x, z) => (onBridge(x, z) ? 'wood' : b.groundHeight(x, z) < WATER_Y ? 'water' : worn(x, z) > 0.5 || (z < -21 && Math.abs(x) < 34) ? 'sand' : 'grass');
  water(b, { width: 440, depth: 11.6, z: RIVER_Z, y: WATER_Y, color: 0x24453f });
  for (const s of [-1, 1]) {
    for (const bank of [-4.6, 4.6]) b.colliders.push({ kind: 'box', x: s * 50, z: RIVER_Z + bank, hx: 46.6, hz: 0.5 });
    b.colliders.push({ kind: 'box', x: s * 3.35, z: RIVER_Z, hx: 0.2, hz: 6 });
  }
  // Stone embankments.
  for (const bank of [-5, 5]) for (const s of [-1, 1]) b.box(68, 0.9, 0.8, ishi, { x: s * 37.4, z: RIVER_Z + bank, y: -0.75 });

  // ── Bridge: level deck, arched timbers below ──────────────
  for (let i = 0; i < 30; i++) b.box(6.6, 0.14, 0.45, wood, { x: 0, z: RIVER_Z - 6.75 + i * 0.466, y: -0.02 });
  for (const s of [-3.15, 3.15]) {
    b.box(0.35, 0.32, 14, darkWood, { x: s, z: RIVER_Z, y: -0.2 });
    for (let i = 0; i <= 6; i++) {
      const z = RIVER_Z - 6 + i * 2;
      b.box(0.2, 1.15, 0.2, darkWood, { x: s, z, y: DECK_Y });
      if (i % 3 === 0) {
        // Onion-shaped bronze post caps.
        b.cylinder(0.15, 0.15, 0.14, iron, { x: s, z, y: 1.27 }, 10);
        b.add(new THREE.SphereGeometry(0.15, 10, 8), iron, { x: s, z, y: 1.55, s: [1, 1.1, 1] });
        b.add(new THREE.ConeGeometry(0.07, 0.16, 8), iron, { x: s, z, y: 1.76 });
      }
    }
    for (const y of [0.72, 1.14]) b.box(0.14, 0.12, 12.2, vermilion, { x: s, z: RIVER_Z, y });
    // Curved arch rib under each side.
    b.add(new THREE.TorusGeometry(7.2, 0.17, 5, 32, Math.PI * 0.56).rotateZ(Math.PI * 0.22).rotateY(Math.PI / 2), darkWood, { x: s, z: RIVER_Z, y: -7.55 });
    for (const dz of [-2.6, 2.6]) b.box(0.3, 2, 0.3, darkWood, { x: s, z: RIVER_Z + dz, y: -2 });
  }

  // ── Townhouses ────────────────────────────────────────────
  const stonesGeo = new THREE.IcosahedronGeometry(0.17, 0);
  const stoneSpots: { x: number; y: number; z: number; ry: number; s: [number, number, number] }[] = [];
  const machiya = (x: number, z: number, w: number, ry: number, tiled: boolean, shop: boolean) => {
    const d = 5.6, h = b.pick([2.9, 3.1, 3.9]);
    const at = frame(x, z, ry);
    b.box(w, h, d, b.random() < 0.6 ? earthWall : plaster, { x, z, ry, solid: true });
    b.box(w + 0.1, 0.22, d + 0.1, granite, { x, z, ry });
    for (let i = 0; i <= 4; i++) b.box(0.16, h, 0.14, darkWood, at(-w / 2 + (i * w) / 4, 0, d / 2 + 0.02));
    for (const y of [2.15, h - 0.14]) b.box(w + 0.12, 0.16, 0.18, darkWood, at(0, y, d / 2 + 0.02));
    for (const s of [-1, 1]) b.box(0.08, 1.2, d, darkWood, at(s * (w / 2 + 0.02), 0, 0));
    // Ground floor: lattice window on one side, door or open shopfront on the other.
    const door = w / 4;
    b.box(w / 2 - 0.2, 1.5, 0.04, shop ? ink : paper, at(-w / 4, 0.55, d / 2 + 0.04));
    for (let lx = -w / 2 + 0.22; lx < -0.14; lx += 0.17) b.box(0.055, 1.6, 0.07, darkWood, at(lx, 0.5, d / 2 + 0.11));
    for (const y of [0.5, 1.25, 2]) b.box(w / 2 - 0.15, 0.07, 0.08, darkWood, at(-w / 4, y, d / 2 + 0.11));
    b.box(w / 2 - 0.5, 2.05, 0.05, shop ? ink : darkWood, at(door, 0.05, d / 2 + 0.04));
    // Split curtain over the entrance, with a plain invented mark.
    const curtain = b.random() < 0.6 ? indigo : rust;
    const panels = 4, pw = (w / 2 - 0.5) / panels;
    for (let i = 0; i < panels; i++) b.box(pw - 0.04, 0.68, 0.02, curtain, at(door - (w / 2 - 0.5) / 2 + pw * (i + 0.5), 1.45, d / 2 + 0.3));
    b.add(new THREE.TorusGeometry(0.16, 0.035, 4, 16), white, at(door, 1.78, d / 2 + 0.325), false);
    b.box(w / 2 - 0.3, 0.05, 0.05, wood, at(door, 2.14, d / 2 + 0.3));
    if (h > 3.5) for (const lx of [-w / 4, w / 4]) {
      b.box(1.3, 0.55, 0.04, paper, at(lx, 2.7, d / 2 + 0.03));
      for (let k = -3; k <= 3; k++) b.box(0.05, 0.6, 0.06, darkWood, at(lx + k * 0.2, 2.68, d / 2 + 0.07));
    }
    // Pent roof over the front.
    b.add(new THREE.BoxGeometry(w + 0.3, 0.1, 1.25), tiled ? roofs.tile : boards, { ...at(0, 2.45, d / 2 + 0.52), rx: 0.26 });
    for (let i = 0; i <= 4; i++) b.add(new THREE.BoxGeometry(0.08, 0.1, 1.1), darkWood, { ...at(-w / 2 + (i * w) / 4, 2.34, d / 2 + 0.46), rx: 0.26 });
    // Main roof, ridge parallel to the street.
    const rh = 1.35, run = d / 2 + 0.65, slope = Math.atan2(rh, d / 2), len = run / Math.cos(slope);
    b.roof(w - 0.02, rh, d, plaster, { x, y: h, z, ry });
    for (const s of [-1, 1]) {
      const p = at(0, h + rh - (run / 2) * Math.tan(slope) + 0.1, (s * run) / 2);
      b.add(new THREE.BoxGeometry(w + 0.5, 0.16, len), tiled ? roofs.tile : boards, { ...p, rx: s * slope });
      if (tiled) {
        const n = Math.round(w / 0.42);
        for (let k = 0; k <= n; k++) {
          const q = at(-w / 2 - 0.2 + (k * (w + 0.4)) / n, p.y + 0.09, (s * run) / 2);
          b.add(new THREE.CylinderGeometry(0.07, 0.07, len, 5, 1, true).rotateX(Math.PI / 2), roofs.ridge, { ...q, rx: s * slope }, false);
        }
      } else {
        for (let row = 0; row < 3; row++) {
          const t = 0.18 + row * 0.3;
          const yy = h + rh - t * run * Math.tan(slope) + 0.22;
          b.add(new THREE.BoxGeometry(w + 0.45, 0.07, 0.08), darkWood, { ...at(0, yy, s * t * run), rx: s * slope });
          for (let k = 0; k < Math.floor(w / 0.75); k++) {
            const q = at(-w / 2 + 0.4 + k * 0.75 + b.rand(-0.12, 0.12), yy + 0.1, s * (t * run - 0.06));
            stoneSpots.push({ x: q.x, y: q.y, z: q.z, ry: b.rand(0, 6), s: [b.rand(0.8, 1.3), 0.65, b.rand(0.7, 1.1)] });
          }
        }
      }
    }
    if (tiled) ridge(b, roofs, x, h + rh + 0.08, z, w + 0.45, ry);
    else b.box(w + 0.6, 0.14, 0.34, darkWood, { x, z, ry, y: h + rh + 0.05 });
    b.minimap.push({ type: 'rect', x, z, w: Math.abs(Math.sin(ry)) > 0.5 ? d : w, h: Math.abs(Math.sin(ry)) > 0.5 ? w : d, color: tiled ? '#5c636c' : '#86735a' });
  };
  const E = Math.PI / 2, W = -Math.PI / 2;
  // West side (faces east), leaving the shrine lane open.
  for (const [z, w, tiled, shop] of [[41, 6, false, false], [33.8, 7, false, true], [27, 5.6, true, true], [21, 5.4, false, false], [7, 6.2, false, true], [0.2, 6.4, true, false]] as const) machiya(-9.6, z, w, E, tiled, shop);
  // East side (faces west), leaving the field path and gunsmith lane open.
  for (const [z, w, tiled, shop] of [[41, 6, true, false], [33.8, 7, false, true], [26.6, 6.4, false, false], [22.2, 1.9, false, false], [9.4, 7, true, true], [3.6, 3.6, false, false]] as const) machiya(9.6, z, w, W, tiled, shop);
  // Back lanes.
  for (const [x, z, w, ry, tiled] of [[-19, 33, 7, E, false], [-19, 25, 6, E, false], [-20, 2, 7, E, false], [-30, 2, 6, E, true], [-31, 33, 7, E, false], [-40, 26, 6, E, false], [18.5, 34, 6, W, false], [-40, 2, 6, E, false]] as const) machiya(x, z, w, ry, tiled, false);

  // Goods on the shop benches.
  const bench = (x: number, z: number, ry: number, goods: 'jars' | 'cloth' | 'food') => {
    const at = frame(x, z, ry);
    b.box(2.2, 0.08, 0.8, wood, at(0, 0.46, 0));
    for (const lx of [-0.95, 0.95]) b.box(0.1, 0.46, 0.65, darkWood, at(lx, 0, 0));
    for (let i = 0; i < 7; i++) {
      const lx = -0.9 + i * 0.3;
      if (goods === 'jars') b.add(new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.15, 0.14], [0.13, 0.25], [0.06, 0.3], [0.08, 0.34]].map(([r, h]) => new THREE.Vector2(r, h)), 10), pottery, { ...at(lx, 0.54, 0), s: b.rand(0.8, 1.2) });
      else if (goods === 'cloth') b.box(0.24, 0.16, 0.62, b.pick([indigo, rust, white]), at(lx, 0.54, 0));
      else b.add(new THREE.SphereGeometry(0.11, 8, 6), i % 3 ? straw : rust, { ...at(lx, 0.63, b.rand(-0.15, 0.15)) });
    }
    b.colliders.push({ kind: 'box', x, z, hx: 1.1, hz: 0.45, rot: ry });
  };
  bench(-6.2, 32.6, E, 'food');
  bench(-6.2, 26.6, E, 'jars');
  bench(-6.2, 7, E, 'cloth');
  bench(6.2, 34, W, 'cloth');
  bench(6.2, 10.6, W, 'jars');
  const bale = (x: number, z: number, y = 0, ry = 0) => {
    b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.8, 12).rotateZ(Math.PI / 2), sack, { x, z, y: y + 0.34, ry });
    for (const s of [-0.22, 0.22]) b.add(new THREE.TorusGeometry(0.345, 0.022, 4, 14).rotateY(Math.PI / 2), darkWood, { x: x + Math.cos(ry) * s, z: z - Math.sin(ry) * s, y: y + 0.34, ry });
  };
  for (const [x, z, y] of [[6, 7.4, 0], [6.9, 7.4, 0], [6.45, 7.4, 0.62], [5.8, 1.6, 0], [13.5, 14, 0], [13.5, 13.2, 0]] as const) {
    bale(x, z, y);
    if (!y) b.colliders.push({ kind: 'circle', x, z, r: 0.45 });
  }
  for (const [x, z] of [[-6.1, 23.3], [-6.4, 22.5], [6.1, 29.8], [-6.3, -2.6], [6.2, 24.2]] as const) {
    b.cylinder(0.34, 0.3, 0.66, wood, { x, z, solid: true }, 14);
    for (const y of [0.1, 0.52]) b.add(new THREE.TorusGeometry(0.335, 0.025, 4, 16), darkWood, { x, z, y, rx: Math.PI / 2 });
  }
  // Paper lanterns by the doors and along the street.
  for (const [x, z] of [[-6.4, 36], [6.4, 30.5], [-6.4, 20], [6.4, 12.8], [-6.4, 3], [6.4, 0], [-4.6, -6.8], [4.6, -6.8]] as const) {
    b.box(0.12, 2, 0.12, darkWood, { x, z, solid: true });
    b.add(new THREE.SphereGeometry(0.27, 14, 10), paper, { x, z, y: 2.3, s: [1, 1.3, 1] }, false);
    for (const y of [1.96, 2.64]) b.cylinder(0.17, 0.17, 0.08, ink, { x, z, y }, 10);
    for (let i = -2; i <= 2; i++) b.add(new THREE.TorusGeometry(0.27 * Math.cos(i * 0.36), 0.006, 3, 16), darkWood, { x, z, y: 2.3 + i * 0.12, rx: Math.PI / 2 }, false);
  }
  const lamps = [b.light(0xff9a44, 0, 16, { x: -6.1, y: 2.4, z: 20 }), b.light(0xff9a44, 0, 16, { x: 6.1, y: 2.4, z: 30.5 })];
  b.onUpdate((_, c) => { for (const l of lamps) l.intensity = Math.max(0, 1 - c.daylight * 1.5) * 14; });
  b.audio.push({ kind: 'market', position: [0, 1.5, 24], volume: 0.45, radius: 22 }, { kind: 'crowd', position: [-4, 1.5, 6], volume: 0.35, radius: 20 });

  // Town well.
  b.box(1.5, 0.75, 1.5, granite, { x: -14.5, z: 7, solid: true });
  b.box(1.1, 0.04, 1.1, ink, { x: -14.5, z: 7, y: 0.74 });
  for (const s of [-0.8, 0.8]) b.box(0.14, 2.2, 0.14, darkWood, { x: -14.5 + s, z: 7 });
  b.box(1.9, 0.14, 0.14, darkWood, { x: -14.5, z: 7, y: 2.1 });

  // ── Gunsmith ──────────────────────────────────────────────
  const gx = 20, gz = -3.6;
  for (const lx of [-3.2, 3.2]) for (const lz of [-2, 2]) b.box(0.2, 2.8, 0.2, darkWood, { x: gx + lx, z: gz + lz, solid: true });
  b.box(6.6, 2.8, 0.2, earthWall, { x: gx, z: gz - 2.1, solid: true });
  b.add(new THREE.BoxGeometry(7.4, 0.16, 5.4), boards, { x: gx, z: gz, y: 3, rx: 0.16 });
  b.box(1.6, 0.7, 1.1, granite, { x: gx - 1.8, z: gz - 0.9, solid: true });
  fire(b, gx - 1.8, 0.85, gz - 0.9, 0.5);
  b.box(2.6, 0.75, 0.8, wood, { x: gx + 1.4, z: gz - 0.8, solid: true });
  for (let i = 0; i < 6; i++) {
    const lx = gx - 0.9 + i * 0.5;
    b.add(new THREE.CylinderGeometry(0.028, 0.035, 1.25, 6), iron, { x: lx, z: gz - 1.75, y: 1.45, rz: 0.08 });
    b.add(new THREE.BoxGeometry(0.09, 0.55, 0.12), darkWood, { x: lx + 0.055, z: gz - 1.75, y: 0.72, rz: 0.08 });
  }
  b.box(3.6, 0.1, 0.12, darkWood, { x: gx + 0.35, z: gz - 1.85, y: 1.5 });
  b.audio.push({ kind: 'machinery', position: [gx, 1, gz], volume: 0.45, radius: 14 }, { kind: 'fire', position: [gx - 1.8, 1, gz - 0.9], volume: 0.5, radius: 10 });
  b.minimap.push({ type: 'rect', x: gx, z: gz, w: 7, h: 5, color: '#7a5236' });

  // ── Castle wall and gate ──────────────────────────────────
  const dobei = (x: number, z: number, len: number, ry = 0) => {
    const at = frame(x, z, ry);
    b.box(len, 1.5, 1.5, ishi, { x, z, ry, solid: true });
    b.box(len, 1.7, 0.7, plaster, at(0, 1.5, 0));
    for (let lx = -len / 2 + 1.2; lx < len / 2 - 0.6; lx += 2.2) for (const s of [-0.36, 0.36]) b.box(0.22, 0.34, 0.02, ink, at(lx, 2.3, s));
    curvedRoof(b, roofs, { x, z, ry, y: 3.15, w: len + 0.3, d: 1.7, rise: 0.55, topW: len, topD: 0.1, lift: 0.08, ribs: 0.7 });
    b.minimap.push({ type: 'line', x: at(-len / 2, 0, 0).x, z: at(-len / 2, 0, 0).z, x2: at(len / 2, 0, 0).x, z2: at(len / 2, 0, 0).z, color: '#e3ddcc' });
  };
  dobei(-19, -24, 29);
  dobei(19, -24, 29);
  dobei(-33.5, -52.5, 58, E);
  dobei(33.5, -52.5, 58, E);
  // Tower gate with a tiled upper storey.
  for (const s of [-1, 1]) {
    stoneBase(b, ishi, s * 4.6, -24, 2.6, 3.4, 3.6, 0.25);
    for (const z of [-22.9, -25.1]) b.box(0.55, 3.6, 0.55, darkWood, { x: s * 3, z, solid: true });
    b.box(0.2, 3.2, 2.4, black, { x: s * 2.9, z: -26.6, ry: -s * 0.14 });
    for (let k = 0; k < 4; k++) b.box(0.24, 0.12, 2.3, iron, { x: s * 2.9, z: -26.6, y: 0.4 + k * 0.8, ry: -s * 0.14 });
  }
  for (const z of [-22.9, -25.1]) b.box(12, 0.55, 0.6, darkWood, { z, y: 3.55 });
  curvedRoof(b, roofs, { x: 0, z: -24, y: 4.1, w: 13.4, d: 5.6, rise: 0.8, topW: 10, topD: 3, lift: 0.35 });
  b.box(9.6, 1.9, 2.8, plaster, { z: -24, y: 4.6 });
  for (let i = -4; i <= 4; i++) b.box(0.45, 0.9, 2.86, i % 2 ? black : ink, { x: i * 1.05, z: -24, y: 5 });
  curvedRoof(b, roofs, { x: 0, z: -24, y: 6.4, w: 12, d: 5, rise: 1.6, topW: 8, topD: 0.1, lift: 0.5 });
  ridge(b, roofs, 0, 8.05, -24, 8);
  for (const x of [-4, 4]) {
    b.cylinder(0.06, 0.06, 1.3, iron, { x, z: -20.9 }, 6);
    b.cylinder(0.32, 0.18, 0.34, iron, { x, z: -20.9, y: 1.25 }, 10);
    fire(b, x, 1.6, -20.9, 0.5);
    b.colliders.push({ kind: 'circle', x, z: -20.9, r: 0.35 });
  }

  // ── Keep (tenshu) ─────────────────────────────────────────
  const kz = -68;
  stoneBase(b, ishi, 0, kz, 19, 15, 5.4, 2.6);
  const storey = (y: number, w: number, d: number, h: number) => {
    b.box(w, h, d, plaster, { z: kz, y });
    b.box(w + 0.12, h * 0.45, d + 0.12, black, { z: kz, y });
    for (const [len, out, turn] of [[w, d / 2, 0], [d, w / 2, E], [d, w / 2, W]] as const) {
      const n = Math.floor(len / 2);
      for (let i = 0; i < n; i++) {
        const along = (i - (n - 1) / 2) * 1.8;
        const at = frame(Math.sin(turn) * (out + 0.08), kz + Math.cos(turn) * (out + 0.08), turn);
        b.box(0.75, 0.7, 0.05, b.random() < 0.4 ? paper : ink, at(along, y + h * 0.55, 0));
        for (const k of [-0.2, 0, 0.2]) b.box(0.06, 0.76, 0.07, black, at(along + k, y + h * 0.53, 0.03));
      }
    }
  };
  storey(5.4, 16, 12.4, 3.6);
  curvedRoof(b, roofs, { x: 0, z: kz, y: 8.7, w: 19.6, d: 16, rise: 1.7, topW: 12.6, topD: 9.6, lift: 0.9 });
  storey(10.2, 12.4, 9.4, 3);
  curvedRoof(b, roofs, { x: 0, z: kz, y: 12.9, w: 15.4, d: 12.4, rise: 1.6, topW: 9.4, topD: 7, lift: 0.8 });
  storey(14.3, 9.2, 6.8, 2.7);
  curvedRoof(b, roofs, { x: 0, z: kz, y: 16.7, w: 11.8, d: 9.4, rise: 1.3, topW: 6.8, topD: 5, lift: 0.7 });
  storey(17.8, 6.6, 4.8, 2.4);
  b.box(8, 0.14, 6.2, darkWood, { z: kz, y: 17.75 });
  for (let i = -4; i <= 4; i++) for (const s of [-3.05, 3.05]) b.box(0.1, 0.7, 0.1, vermilion, { x: i * 0.98, z: kz + s, y: 17.85 });
  for (const s of [-3.05, 3.05]) b.box(8, 0.1, 0.12, vermilion, { z: kz + s, y: 18.55 });
  curvedRoof(b, roofs, { x: 0, z: kz, y: 20.1, w: 9.4, d: 7.6, rise: 2.5, topW: 4.6, topD: 0.1, lift: 0.9 });
  ridge(b, roofs, 0, 22.7, kz, 4.6);
  for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(0.5, 0.13, 7, 12, Math.PI * 0.75), gold, { x: s * 2.25, z: kz, y: 23.65, ry: s > 0 ? Math.PI : 0, rz: -0.3 });
  // Decorative triangular gables facing the town.
  const gable = (x: number, y: number, z: number, w: number, h: number) => {
    b.roof(2.6, h, w, plaster, { x, y, z, ry: E });
    const slope = Math.atan2(h, w / 2), len = Math.hypot(h, w / 2) + 0.45;
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(len, 0.2, 3), roofs.tile, { x: x + (s * w) / 4, z, y: y + h / 2 + 0.08, rz: -s * slope });
      b.add(new THREE.BoxGeometry(len, 0.26, 0.16), roofs.trim, { x: x + (s * w) / 4, z: z + 1.5, y: y + h / 2 + 0.06, rz: -s * slope });
    }
    b.add(new THREE.CircleGeometry(0.28, 16), gold, { x, y: y + h * 0.55, z: z + 1.34 });
  };
  gable(0, 9.3, kz + 6.3, 6.4, 2.3);
  gable(-3, 13.5, kz + 4.9, 3.4, 1.4);
  gable(3, 13.5, kz + 4.9, 3.4, 1.4);
  b.minimap.push({ type: 'rect', x: 0, z: kz, w: 22, h: 18, color: '#e8e2d2' });
  // Corner turret and a retainers' hall.
  for (const x of [-27, 27]) {
    stoneBase(b, ishi, x, -31, 6, 6, 2.6, 0.9);
    b.box(5.2, 2.6, 5.2, plaster, { x, z: -31, y: 2.6 });
    b.box(5.3, 1, 5.3, black, { x, z: -31, y: 2.6 });
    curvedRoof(b, roofs, { x, z: -31, y: 5.1, w: 7.4, d: 7.4, rise: 1.9, topW: 1.6, topD: 0.1, lift: 0.55 });
    ridge(b, roofs, x, 6.95, -31, 1.6);
  }
  b.box(9, 0.5, 14, granite, { x: -26, z: -50, solid: true });
  b.box(8, 2.8, 13, plaster, { x: -26, z: -50, y: 0.5 });
  for (let i = -6; i <= 6; i += 1.5) b.box(0.18, 2.8, 0.18, darkWood, { x: -21.9, z: -50 + i, y: 0.5 });
  curvedRoof(b, roofs, { x: -26, z: -50, ry: E, y: 3.2, w: 15.6, d: 10.8, rise: 2.8, topW: 9, topD: 0.1, lift: 0.5 });
  ridge(b, roofs, -26, 6, -50, 9, E);

  // Muster: banners, spear racks, matchlock stand, supplies.
  
  const banner = (x: number, z: number, cloth: THREE.Material, mark: THREE.Material) => {
    b.cylinder(0.05, 0.06, 4.6, darkWood, { x, z, solid: true }, 6);
    b.box(0.95, 0.06, 0.06, darkWood, { x: x + 0.45, z, y: 4.45 });
    const flag = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 3, 4, 12), cloth);
    sheet.position.set(0.47, -1.5, 0);
    const mon = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 4, 20), mark);
    mon.position.set(0.47, -0.65, 0.02);
    flag.add(sheet, mon);
    flag.position.set(x, 4.42, z);
    b.object(flag, false);
    const phase = b.rand(0, 6);
    b.onUpdate((_, c) => { flag.rotation.y = Math.sin(c.time * 1.6 + phase) * 0.18; });
  };
  for (let i = 0; i < 4; i++) { banner(-13 + i * 2.6, -53, indigo, white); banner(6 + i * 2.6, -53, white, indigo); }
  banner(-6.6, -20.6, indigo, white);
  banner(5.8, -20.6, indigo, white);
  for (const x of [-14, 14]) {
    for (const s of [-1.4, 1.4]) b.box(0.14, 1.3, 0.14, darkWood, { x: x + s, z: -30, solid: true });
    b.box(3, 0.12, 0.12, darkWood, { x, z: -30, y: 1.2 });
    for (let i = 0; i < 9; i++) {
      b.cylinder(0.022, 0.022, 3.6, wood, { x: x - 1.2 + i * 0.3, z: -30.12 }, 5);
      b.add(new THREE.ConeGeometry(0.05, 0.4, 6), iron, { x: x - 1.2 + i * 0.3, z: -30.12, y: 3.8 });
    }
    b.colliders.push({ kind: 'box', x, z: -30, hx: 1.5, hz: 0.25 });
  }
  for (let i = 0; i < 12; i++) bale(17 + (i % 4) * 0.9, -44 + Math.floor(i / 8) * 0.4, Math.floor(i / 4) * 0.6);
  b.colliders.push({ kind: 'box', x: 18.4, z: -44, hx: 2, hz: 0.6 });
  for (let i = 0; i < 3; i++) { // archery / gun targets
    b.box(0.1, 1.2, 0.1, darkWood, { x: 24 + i * 2.4, z: -52, solid: true });
    b.add(new THREE.CircleGeometry(0.5, 20), white, { x: 24 + i * 2.4, z: -51.93, y: 1.5 });
    b.add(new THREE.CircleGeometry(0.18, 16), ink, { x: 24 + i * 2.4, z: -51.92, y: 1.5 });
  }
  b.audio.push({ kind: 'crowd', position: [0, 1.5, -42], volume: 0.4, radius: 24 }, { kind: 'wind', position: [0, 14, -66], volume: 0.5, radius: 36 });

  // ── Shrine ────────────────────────────────────────────────
  const torii = (x: number, z: number, ry: number, s: number) => {
    const at = frame(x, z, ry);
    for (const lx of [-1.8 * s, 1.8 * s]) {
      const p = at(lx, 0, 0);
      b.cylinder(0.19 * s, 0.24 * s, 4 * s, vermilion, { x: p.x, z: p.z, solid: true }, 14);
      b.cylinder(0.31 * s, 0.33 * s, 0.4 * s, black, { x: p.x, z: p.z }, 14);
    }
    b.box(4.5 * s, 0.26 * s, 0.22 * s, vermilion, at(0, 3.05 * s, 0));
    b.box(0.25 * s, 0.65 * s, 0.16 * s, vermilion, at(0, 3.3 * s, 0));
    b.box(4.7 * s, 0.26 * s, 0.34 * s, vermilion, at(0, 3.93 * s, 0));
    b.box(3, 0.22 * s, 0.4 * s, black, at(0, 4.17 * s, 0));
    for (const dir of [-1, 1]) b.add(new THREE.BoxGeometry(1.5 * s + (s - 1), 0.22 * s, 0.4 * s), black, { ...at(dir * 2.1 * s, 4.25 * s, 0), rz: dir * 0.13 });
  };
  torii(-13.5, 14, E, 1.15);
  torii(-20.5, 14, E, 0.92);
  // Sacred rope with paper streamers on the first gate.
  b.add(new THREE.CylinderGeometry(0.09, 0.09, 4, 8).rotateX(Math.PI / 2), straw, { x: -13.3, z: 14, y: 3.2 });
  for (let i = -2; i <= 2; i++) for (let k = 0; k < 3; k++) b.box(0.02, 0.17, 0.12, white, { x: -13.28, z: 14 + i * 0.7 + (k % 2) * 0.09, y: 2.92 - k * 0.17 });
  for (let i = 0; i < 9; i++) b.box(0.9, 0.05, 1.7, granite, { x: -15 - i * 1.15, z: 14 + b.rand(-0.08, 0.08), y: -0.01, ry: b.rand(-0.05, 0.05) });
  const toro = (x: number, z: number) => {
    b.cylinder(0.3, 0.36, 0.2, granite, { x, z }, 8);
    b.cylinder(0.13, 0.17, 0.85, granite, { x, z, y: 0.2 }, 8);
    b.cylinder(0.3, 0.18, 0.18, granite, { x, z, y: 1.05 }, 8);
    b.box(0.32, 0.3, 0.32, paper, { x, z, y: 1.23 });
    for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) b.box(0.07, 0.32, 0.07, granite, { x: x + sx, z: z + sz, y: 1.22 });
    b.add(new THREE.ConeGeometry(0.46, 0.3, 6), granite, { x, z, y: 1.68 });
    b.add(new THREE.SphereGeometry(0.09, 8, 6), granite, { x, z, y: 1.9 });
    b.colliders.push({ kind: 'circle', x, z, r: 0.38 });
  };
  for (const x of [-16.5, -19, -23.5, -26]) for (const z of [11.6, 16.4]) toro(x, z);
  // Guardian lion-dogs.
  for (const z of [11.8, 16.2]) {
    b.box(0.8, 0.8, 1.1, granite, { x: -28.6, z, solid: true });
    b.add(new THREE.SphereGeometry(0.34, 12, 10), granite, { x: -28.75, z, y: 1.15, s: [1.1, 1, 0.8] });
    b.add(new THREE.CylinderGeometry(0.2, 0.3, 0.55, 10), granite, { x: -28.5, z, y: 1.35, rz: -0.35 });
    b.add(new THREE.SphereGeometry(0.27, 12, 10), granite, { x: -28.35, z, y: 1.72 });
    for (const s of [-0.14, 0.14]) b.add(new THREE.ConeGeometry(0.08, 0.2, 6), granite, { x: -28.42, z: z + s, y: 2 });
  }
  // Worship hall with a sweeping roof.
  b.box(8, 0.6, 9, granite, { x: -36, z: 14, solid: true });
  b.box(5.6, 3, 7, darkWood, { x: -36.6, z: 14, y: 0.6 });
  for (let i = -3; i <= 3; i += 1.5) b.cylinder(0.14, 0.16, 3, vermilion, { x: -32.6, z: 14 + i, y: 0.6 }, 10);
  for (const s of [-1, 1]) b.box(0.06, 2.2, 2.2, paper, { x: -33.75, z: 14 + s * 2.2, y: 0.9 });
  b.box(0.08, 2.4, 1.8, ink, { x: -33.76, z: 14, y: 0.7 });
  curvedRoof(b, roofs, { x: -35.4, z: 14, ry: E, y: 3.55, w: 12.4, d: 11, rise: 3.2, topW: 5.5, topD: 0.1, lift: 1.1, ribs: 0.5 });
  ridge(b, roofs, -35.4, 6.85, 14, 5.5, E);
  // Offering box and bell rope.
  b.box(0.7, 0.6, 1.3, wood, { x: -31.6, z: 14, solid: true });
  b.cylinder(0.04, 0.04, 2.2, straw, { x: -32.3, z: 14, y: 1.3 }, 6);
  b.add(new THREE.SphereGeometry(0.17, 12, 10), gold, { x: -32.3, z: 14, y: 3.5 });
  fire(b, -30.6, 0.3, 9.6, 0.3);
  b.box(0.5, 0.3, 0.5, iron, { x: -30.6, z: 9.6, solid: true });
  b.minimap.push({ type: 'rect', x: -36, z: 14, w: 8, h: 9, color: '#b8452c' }, { type: 'rect', x: -13.5, z: 14, w: 0.8, h: 5, color: '#e0563a' });
  b.audio.push({ kind: 'bells', position: [-33, 3, 14], volume: 0.25, radius: 20 }, { kind: 'leaves', position: [-28, 4, 14], volume: 0.7, radius: 22 }, { kind: 'birds', position: [-34, 6, 20], volume: 0.5, radius: 26 });

  // ── Rice harvest ──────────────────────────────────────────
  // Drying racks hung with sheaves.
  const sheaf = new THREE.ConeGeometry(0.2, 0.75, 6).rotateX(Math.PI);
  for (const [x, z] of [[24, 9], [36, 9], [24, 23], [36, 24], [24, 37]] as const) {
    for (let i = 0; i <= 3; i++) b.box(0.1, 1.45, 0.1, darkWood, { x: x - 3 + i * 2, z });
    for (const y of [0.85, 1.4]) {
      b.box(6.2, 0.08, 0.08, wood, { x, z, y });
      for (let i = 0; i < 22; i++) for (const s of [-0.09, 0.09]) b.add(sheaf.clone(), straw, { x: x - 2.9 + i * 0.275, z: z + s, y: y - 0.28, rx: s });
    }
    b.colliders.push({ kind: 'box', x, z, hx: 3.1, hz: 0.3 });
  }
  sheaf.dispose();
  // Raised dikes between paddies (low enough to step over).
  for (const z of [-6, 2, 30]) b.box(24, 0.18, 0.7, earthWall, { x: 31, z, y: -0.05 });
  for (const x of [18.5, 30, 42]) b.box(0.7, 0.18, 44, earthWall, { x, z: 20, y: -0.04 });
  const farmhouse = (x: number, z: number, ry: number) => {
    b.box(7, 2.3, 5, earthWall, { x, z, ry, solid: true });
    b.box(1.2, 1.8, 0.1, ink, frame(x, z, ry)(1, 0, 2.52));
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
    g.computeVertexNormals();
    b.add(g, thatch, { x, z, ry, y: 3.75, s: [8.6, 3, 6.6] });
    b.box(3, 0.3, 0.5, darkWood, { x, z, ry, y: 4.85 });
    b.minimap.push({ type: 'rect', x, z, w: 7, h: 5, color: '#9a8450' });
  };
  farmhouse(36, -2.6, -0.4);
  farmhouse(52, 30, W);
  farmhouse(-58, 46, 1);
  b.audio.push({ kind: 'insects', position: [28, 0.5, 18], volume: 0.45, radius: 26 }, { kind: 'birds', position: [34, 5, 30], volume: 0.35, radius: 26 });
  b.audio.push({ kind: 'water', position: [0, 0, RIVER_Z], volume: 0.8, radius: 20 }, { kind: 'water', position: [20, 0, RIVER_Z], volume: 0.5, radius: 24 }, { kind: 'water', position: [-22, 0, RIVER_Z], volume: 0.5, radius: 24 }, { kind: 'wind', volume: 0.3 });
  b.minimap.push({ type: 'rect', x: 0, z: RIVER_Z, w: 200, h: 10, color: '#2c5668' }, { type: 'rect', x: 0, z: RIVER_Z, w: 6.6, h: 14, color: '#a9824f' }, { type: 'rect', x: 31, z: 20, w: 23, h: 44, color: '#8c7a38' });

  const stones = b.instanced(stonesGeo, granite, stoneSpots);
  stones.castShadow = false;

  // ── People and animals ────────────────────────────────────
  const skin = () => b.pick([0xc99a72, 0xd8ab84, 0xb9875f]);
  const hair = 0x140f0b;
  const samurai = (path: [number, number][], extra: Partial<Dressed> = {}): Dressed => {
    const top = b.pick([0x2c3a52, 0x3e3430, 0x4a2c2a, 0x2f4034]);
    return { path, top, bottom: b.pick([0x24262e, 0x3a3228, 0x1f2a40]), skirt: 'long', head: 'hair', headColor: hair, skin: skin(), swords: true, topknot: true, speed: 0.9, ...extra };
  };
  const ashigaru = (path: [number, number][], extra: Partial<Dressed> = {}): Dressed => ({ path, top: 0x2b2a2e, bottom: 0x3d4a62, skirt: 'short', head: 'conical', headColor: 0x1c1a1c, skin: skin(), swords: true, ...extra });
  const merchant = (path: [number, number][], extra: Partial<Dressed> = {}): Dressed => {
    const c = b.pick([0x6a5a40, 0x3f5468, 0x7a4632, 0x55604a]);
    return { path, top: c, bottom: c, skirt: 'long', head: 'hair', headColor: hair, skin: skin(), topknot: true, speed: 0.9, ...extra };
  };
  const woman = (path: [number, number][], extra: Partial<Dressed> = {}): Dressed => {
    const c = b.pick([0xa03c3c, 0x2f5a72, 0x86602c, 0x5c3f66, 0x6f7f4c, 0xc07a60]);
    return { path, top: c, bottom: c, skirt: 'long', head: 'hair', headColor: hair, skin: skin(), speed: 0.75, ...extra };
  };
  const farmer = (path: [number, number][], extra: Partial<Dressed> = {}): Dressed => ({ path, top: b.pick([0x556074, 0x7a6a50, 0x4f5c46]), bottom: 0x3a4050, skirt: 'short', head: 'conical', headColor: 0xc9ab64, skin: skin(), bare: true, ...extra });
  folk(b, [
    ashigaru([[-2.6, -21.4]], { activity: 'idle', yaw: 0, spear: true }),
    ashigaru([[2.6, -21.4]], { activity: 'idle', yaw: 0, spear: true }),
    samurai([[1.6, -28.5]], { activity: 'talk', yaw: -E }),
    samurai([[0.2, -28.5]], { activity: 'talk', yaw: E }),
    // Muster ranks before the keep.
    ...Array.from({ length: 10 }, (_, i) => ashigaru([[(i < 5 ? -12.5 : 5.5) + (i % 5) * 1.7, -48]], { activity: 'idle', yaw: 0, spear: true })),
    samurai([[-2, -43]], { activity: 'idle', yaw: Math.PI, top: 0x5a1f1c }),
    samurai([[2.5, -43]], { activity: 'talk', yaw: Math.PI }),
    ashigaru([[-18, -36], [18, -36], [18, -40], [-18, -40]], { spear: true }),
    ashigaru([[15.5, -43]], { activity: 'work', yaw: E }),
    samurai([[0, -8], [0, 4], [2, 28], [1.5, 8]]),
    samurai([[-1.8, -20], [-1.8, 0], [-2.5, 20], [-2, -2]]),
    merchant([[-6.1, 25]], { activity: 'idle', yaw: E }),
    merchant([[-5.2, 8]], { activity: 'talk', yaw: -E }),
    woman([[-3.9, 8]], { activity: 'talk', yaw: E }),
    woman([[-5.1, 32]], { activity: 'idle', yaw: -E }),
    merchant([[5, 10.4]], { activity: 'work', yaw: E }),
    woman([[-14.5, 8.4]], { activity: 'work', yaw: Math.PI }),
    merchant([[gx - 0.4, gz + 0.4]], { activity: 'work', yaw: Math.PI, top: 0x3a3430, bottom: 0x3a3430 }),
    merchant([[gx - 1.8, gz + 0.4]], { activity: 'work', yaw: Math.PI, scale: 0.92 }),
    // Priest and worshipper at the shrine.
    { path: [[-30, 12]], activity: 'work', yaw: -E, top: 0xf0ece0, bottom: 0x8aa0b8, skirt: 'long', head: 'hair', headColor: hair, topknot: true },
    woman([[-30.6, 14]], { activity: 'idle', yaw: -E }),
    // A travelling monk.
    { path: [[-2, 30], [-2, 15], [-24, 14.6], [-2, 13]], top: 0x26221e, bottom: 0x3a342c, skirt: 'long', head: 'conical', headColor: 0x8a7448, speed: 0.6 },
    merchant([[3, 38], [3, 14], [4, 1], [2.5, 20]], { pole: true }),
    farmer([[3, 16], [28, 16], [16, 16], [2, 15]], { pole: true }),
    farmer([[22, 11]], { activity: 'work', yaw: Math.PI }),
    farmer([[26, 11]], { activity: 'work', yaw: Math.PI }),
    farmer([[34, 12]], { activity: 'work', yaw: 0.4 }),
    farmer([[26.5, 25.5]], { activity: 'work', yaw: Math.PI, head: 'cloth', headColor: 0xe8e0c8 }),
    farmer([[38, 18]], { activity: 'work', yaw: -1 }),
    farmer([[31.5, 27], [40, 30], [40, 16], [31.5, 18]]),
    woman([[2, 24], [-3, 30], [-3, 10], [2, 6]]),
    woman([[2.4, 2], [2.4, -5], [1.5, -18], [1.5, -3]]),
    ...Array.from({ length: b.count(6) }, (_, i) => {
      const route: [number, number][] = [[b.rand(-3, 3), b.rand(0, 30)], [b.rand(-4, 0), b.rand(18, 36)], [b.rand(-4, 1), b.rand(-2, 10)], [b.rand(1, 4), b.rand(14, 30)]];
      return i % 3 === 0 ? woman(route, { scale: 0.65, speed: 1.6 }) : i % 3 === 1 ? woman(route) : merchant(route);
    }),
  ]);
  // Pack horse, dogs, hens.
  beast(b, { path: [[4.6, 17.6]], length: 2.2, color: 0x5a3a26, speed: 0, neck: 0.3, tail: 0.28 }).rotation.y = Math.PI;
  for (const s of [-0.45, 0.45]) bale(4.6 + s, 17.6, 0.75, E);
  b.colliders.push({ kind: 'box', x: 4.6, z: 17.6, hx: 0.6, hz: 1.2 });
  beast(b, { path: [[20, 16], [30, 16.4], [24, 15.6]], length: 0.8, color: 0xc9a578, speed: 0.9, neck: 0.2, tail: 0.35 });
  beast(b, { path: [[-15, 20], [-22, 18], [-24, 22]], length: 0.75, color: 0xe4dcc8, speed: 0.6, neck: 0.2, tail: 0.35 });
  for (let i = 0; i < 5; i++) beast(b, { path: [[-15 + b.rand(-2, 2), 29 + b.rand(-3, 3)], [-14 + b.rand(-2, 2), 34 + b.rand(-3, 3)], [-15 + b.rand(-1, 1), 39]], length: 0.4, color: b.pick([0x8a3a1c, 0xe0d4bc, 0x241c18]), speed: 0.3, legs: 2, neck: 0.3, tail: 0.4 });
  flock(b, 18, [20, 30, -40], 55, 0x3a3228, 0.8);
  flock(b, 7, [-14, 1.2, RIVER_Z], 4, 0x6a5238, 0.25);

  // ── Autumn planting ───────────────────────────────────────
  const RED = 0xb8341a, ORANGE = 0xd8691c, GOLD = 0xd9a520;
  plant(b, 'cherry', [{ x: -13, z: 20 }, { x: -17, z: 8 }, { x: -24, z: 21 }, { x: -29, z: 7 }, { x: -13, z: -5.5 }, { x: 13, z: -5.5 }, { x: -40, z: -5 }], { solid: true, tint: RED, scale: [0.9, 1.25] });
  plant(b, 'cherry', [{ x: -22, z: 7 }, { x: -33, z: 23 }, { x: 14, z: 19.5 }, { x: 27, z: -6.5 }, { x: -21, z: -5.5 }, { x: 14.5, z: 42 }, { x: -30, z: -57 }], { solid: true, tint: ORANGE, scale: [0.9, 1.2] });
  plant(b, 'oak', [{ x: -41, z: 14 }, { x: 29, z: -64 }, { x: -14.5, z: 44 }], { solid: true, tint: GOLD, scale: [1.1, 1.5] }); // ginkgo-like gold
  plant(b, 'pine', [{ x: -40, z: 8 }, { x: -41, z: 20 }, { x: -44, z: 14 }, { x: -37, z: 23 }, { x: -38, z: 5.5 }, { x: 12, z: -28 }, { x: -12, z: -28 }, { x: 24, z: -68 }, { x: -22, z: -70 }, { x: 22, z: -28 }], { solid: true, scale: [0.9, 1.5] });
  const beyond = (x: number, z: number) => (x < -50 || x > 62 || z < -90 || z > 74) && Math.abs(z - RIVER_Z) > 9;
  // The distant treeline casts no shadows the player could see.
  const unshadowed = () => { b.scene.children[b.scene.children.length - 1]!.castShadow = false; };
  for (const [tint, n] of [[RED, 13], [ORANGE, 14], [GOLD, 8]] as const) {
    plant(b, 'cherry', b.scatter(b.count(n), [-120, 120, -140, 110], beyond), { tint, scale: [1, 1.8] });
    unshadowed();
  }
  plant(b, 'pine', b.scatter(b.count(130), [-170, 170, -190, 150], (x, z) => Math.hypot(x, z + 10) > 108), { scale: [1.2, 2.6] });
  unshadowed();
  plant(b, 'cypress', b.scatter(b.count(26), [-80, -48, -20, 50]), { scale: [1, 1.7] });
  unshadowed();
  plant(b, 'grass', b.scatter(b.count(300), [-46, 17, -8, 46], (x, z) => worn(x, z) < 0.12), { scale: [0.4, 0.85], tint: 0xb09a4c });
  plant(b, 'grass', b.scatter(b.count(340), [19, 44, -5, 46], (x, z) => paddy(x, z)), { scale: [0.9, 1.3], tint: 0xd4a93e });
  plant(b, 'reed', [...b.scatter(b.count(60), [-60, -6, RIVER_Z - 4.6, RIVER_Z - 3.8]), ...b.scatter(b.count(60), [6, 60, RIVER_Z + 3.8, RIVER_Z + 4.6]), ...b.scatter(b.count(40), [-46, -40, 36, 46])], { scale: [0.8, 1.3], tint: 0xcdbd92 });
  plant(b, 'shrub', b.scatter(b.count(50), [-46, -24, -8, 46], (x, z) => worn(x, z) < 0.1 && x < -41), { scale: [0.6, 1.1], tint: 0x9a5a28 });

  // Drifting maple leaves and river mist.
  emitter(b, { count: b.count(260), area: [34, 6, 34], position: [-22, 3, 14], velocity: [0.35, -0.45, 0.12], color: 0xd9501c, size: 0.09, opacity: 0.95, drift: 0.8 });
  emitter(b, { count: b.count(120), area: [30, 6, 40], position: [0, 3, 20], velocity: [0.3, -0.4, 0.1], color: 0xe8922a, size: 0.08, opacity: 0.9, drift: 0.8 });

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'keep', title: 'The lord’s keep', position: [0, 1.3, -52], status: 'reconstruction', radius: 5,
    body: 'The tenshu was the tallest building in a castle town: a lookout, storehouse and statement of power on a sloping stone base. Keeps built in the decades before 1600, such as Azuchi (1570s) and Matsumoto (1590s), set the style.',
    note: 'This castle is invented. Its tiers, gables, golden ornaments and black-and-white walls combine features from several keeps.', sources: [TURNBULL, COALDRAKE] });
  b.poi({ id: 'gate', title: 'Stone walls and the tower gate', position: [-5.4, 1.3, -20.6], status: 'reconstruction',
    body: 'Castles of this age rest on walls of fitted stone that lean back as they rise. Plastered walls above carry tiled caps and loopholes for bows and guns.',
    note: 'The plan is greatly simplified. Real castles had mazes of baileys, moats and turning gateways, and the keep rarely stood straight ahead of the entrance.', sources: [TURNBULL] });
  b.poi({ id: 'bridge', title: 'The town bridge', position: [1.8, 1.3, -10], status: 'reconstruction',
    body: 'Timber bridges joined the townspeople’s quarters to the castle side. Rivers and moats were both highways and defences, and a wooden bridge could be torn up if an enemy came.',
    note: 'The bridge is invented. Its deck is level so you can cross it easily; the arched timbers and bronze post caps follow traditional styles.', sources: [COALDRAKE] });
  b.poi({ id: 'machiya', title: 'Townhouses and shops', position: [-4.6, 1.3, 29.5], status: 'reconstruction',
    body: 'Merchants and artisans lived behind their shopfronts in narrow timber houses. Many roofs were wooden boards held down with stones; fired tiles were costly and mostly marked castles, temples and the well-off.',
    note: 'Few town buildings of 1600 survive. The mix of tiled and board roofs, the curtains, their marks and the street lantern posts are inferred or invented.', sources: [JAANUS, JAANUS_M] });
  b.poi({ id: 'shrine', title: 'The shrine gate', position: [-13.5, 1.3, 14], status: 'reconstruction', radius: 3,
    body: 'A torii marks the passage from everyday ground to a kami’s sacred precinct. Stone lanterns line the approach, and a straw rope with paper streamers signals a holy place.',
    note: 'This shrine is invented. In 1600 shrines and Buddhist temples were closely intertwined; they were not formally separated until 1868.', sources: [COALDRAKE] });
  b.poi({ id: 'gunsmith', title: 'The gunsmith', position: [19.5, 1.3, 0.2], status: 'evidence',
    body: 'Matchlock guns reached Japan through Portuguese traders at Tanegashima in 1543. Japanese smiths were soon making them in large numbers, and massed gunners were a normal part of armies by 1600.',
    note: 'The technology is documented; this workshop is a reconstruction.', sources: [{ title: 'O. G. Lidin, Tanegashima: The Arrival of Europe in Japan (2002)' }] });
  b.poi({ id: 'muster', title: 'On the eve of Sekigahara', position: [0, 1.3, -38], status: 'evidence', radius: 4,
    body: 'After Toyotomi Hideyoshi died in 1598, his great vassals split. In autumn 1600 the forces of Tokugawa Ieyasu and a coalition assembled by Ishida Mitsunari were marching. They met at Sekigahara on 21 October, and Ieyasu won.',
    note: 'The war is historical. This lord, his troops and banner marks are invented and belong to neither side.', sources: [BRYANT] });
  b.poi({ id: 'harvest', title: 'The rice harvest', position: [23, 1.3, 14], status: 'reconstruction', radius: 3.5,
    body: 'Rice was food, tax and the measure of wealth: a domain was rated in koku, one koku being about 180 litres. Harvested sheaves were hung on racks to dry before threshing.',
    note: 'Field layout and drying racks are typical forms, not copied from a particular village.', sources: [BERRY] });

  b.collectible({ id: 'sword-hunt', title: 'The sword hunt', position: [27, 1, 19], status: 'evidence', fact: 'In 1588 Hideyoshi ordered farmers to hand in swords and other weapons, sharpening the line between warriors and cultivators.' });
  b.collectible({ id: 'not-shogun', title: 'No shogun yet', position: [13, 1, -34], status: 'evidence', fact: 'Tokugawa Ieyasu is not shogun yet. The court grants him that title in 1603, which opens the Edo period.' });
  b.collectible({ id: 'no-sakura', title: 'Autumn, not spring', position: [-24, 1, 14], status: 'evidence', fact: 'In the old lunar calendar this is the ninth month of Keicho 5. Maple viewing belongs to the season; cherry blossom does not.' });
  b.collectible({ id: 'adams', title: 'A sailor from England', position: [-14, 1, -6.5], status: 'evidence', fact: 'In April 1600 the Dutch ship Liefde reached Japan with the English pilot William Adams aboard. He later advised Ieyasu.' });
  b.collectible({ id: 'swords', title: 'Two swords', position: [-19, 1, -46], status: 'evidence', fact: 'Samurai wore a long and a shorter sword together, thrust through the sash with the cutting edge upward.' });
  b.collectible({ id: 'koku', title: 'Wealth in rice', position: [14, 1, 16.6], status: 'evidence', fact: 'Lords were ranked by the rice their lands were assessed to yield. In the Edo system that followed, a daimyo was a lord rated at 10,000 koku or more.' });

  return b.finish();
}
