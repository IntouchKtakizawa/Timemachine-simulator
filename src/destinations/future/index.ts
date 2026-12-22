/**
 * FICTION: an imagined adaptive coastal city, 2200 CE. North is -z. A tidal canal runs north from the
 * arrival plaza to the sea wall; open sea with surge gates and wind turbines lies beyond.
 */
import * as THREE from 'three';
import { WorldBuilder, type Place } from '../../kit/builder';
import { flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm, smoothstep } from '../../kit/math';
import { emitter } from '../../kit/particles';
import { people, type Person } from '../../kit/people';
import { terrain } from '../../kit/terrain';
import { water } from '../../kit/water';
import type { BuildContext, Source, World } from '../../core/types';
import { foliage, hologram, materials, tower, turbines } from './city';

const WATER_Y = -0.9;
const CANAL = 5; // half width of the walled channel
const COAST = -72;
const BRIDGES = [-30, 0];

const inCanal = (x: number, z: number) => Math.abs(x) < 4.5 && z < 9 && z >= COAST;
const height = (x: number, z: number) => (z < COAST - 0.5 || inCanal(x, z) ? -3.2 : 0);

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 2200);
  const size = ctx.quality.textureSize;
  const m = materials(b);
  const stone = pbr('blocks', size, { color: 0xc3c6c4, worldScale: 0.28, roughness: 0.7 });
  const wall = pbr('plaster', size, { color: 0x9aa3a6, worldScale: 0.2 });
  const glassRail = flat(0x9fe0ea, { transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.6, depthWrite: false });
  const solar = flat(0x14264a, { roughness: 0.12, metalness: 0.9 });
  const green: THREE.Vector3[] = [];

  b.bounds = { minX: -46, maxX: 46, minZ: -69.5, maxZ: 46 };
  b.spawn = { x: 0, z: 26, yaw: 0 };
  b.portal = [0, 0, 33];
  b.weather = ['clear', 'cloudy', 'rain', 'fog', 'storm'];
  b.startHour = 17.6;
  b.grade = { tint: [0.98, 1.01, 1.05], saturation: 1.12, contrast: 1.07, vignette: 0.3, bloom: 0.26 };
  b.skyKeys = [
    { t: 0, zenith: 0x0b1540, horizon: 0x3a3f7a, ground: 0x232a3a, sun: 0xaac4ff, sunIntensity: 1.1, hemi: 1.15, fog: 0x1e2850, fogDensity: 0.0035, exposure: 1.3 },
    { t: 5.8, zenith: 0x2c4886, horizon: 0xf0a08c, ground: 0x3a3840, sun: 0xffb08a, sunIntensity: 1.4, hemi: 0.75, fog: 0xb792a0, fogDensity: 0.0042, exposure: 1.05 },
    { t: 8.5, zenith: 0x3f86cc, horizon: 0xd4e8ee, ground: 0x6a6e70, sun: 0xfff1d4, sunIntensity: 2.6, hemi: 0.9, fog: 0xc0d6de, fogDensity: 0.003, exposure: 0.95 },
    { t: 12.5, zenith: 0x2a70c4, horizon: 0xcde6f0, ground: 0x767a7a, sun: 0xfffaf0, sunIntensity: 3, hemi: 0.95, fog: 0xbdd5e0, fogDensity: 0.0022, exposure: 0.88 },
    { t: 17.6, zenith: 0x33478c, horizon: 0xffa273, ground: 0x4a3c48, sun: 0xffac6a, sunIntensity: 2.3, hemi: 0.8, fog: 0xc88a8c, fogDensity: 0.0032, exposure: 1 },
    { t: 19.6, zenith: 0x161c54, horizon: 0x9a4f8a, ground: 0x2a2440, sun: 0xff7a8a, sunIntensity: 0.9, hemi: 1.0, fog: 0x45356a, fogDensity: 0.0036, exposure: 1.2 },
  ];

  // ── Ground, water and walls ───────────────────────────────
  const paving = new THREE.Color(0xb9bcb8), path = new THREE.Color(0x8d9294), moss = new THREE.Color(0x5f7a48), tmp = new THREE.Color();
  terrain(b, {
    size: 440, height, texture: 'blocks', texelScale: 0.3,
    color: (x, z) => {
      const ax = Math.abs(x);
      tmp.copy(paving);
      if (ax > 7 && ax < 10) tmp.copy(path);
      if (ax > 12 && fbm(x * 0.09, z * 0.09, 3) > 0.56) tmp.lerp(moss, 0.85);
      return tmp.offsetHSL(0, 0, (fbm(x * 0.2, z * 0.2) - 0.5) * 0.06 - smoothstep(60, 130, Math.hypot(x, z)) * 0.12).getHex();
    },
  });
  const onBridge = (x: number, z: number) => Math.abs(x) < 6.5 && BRIDGES.some((bz) => Math.abs(z - bz) < 2.6);
  b.groundHeight = (x, z) => (onBridge(x, z) ? 0 : height(x, z));
  b.surfaceAt = (x, z) => (onBridge(x, z) ? 'metal' : 'stone');
  water(b, { width: 600, depth: 600, y: WATER_Y, z: -120, color: 0x0b3f4c });

  // Canal quays, with a lit waterline strip and glass balustrades between the bridges.
  const reaches: [number, number][] = [[COAST, -32.6], [-27.4, -2.6], [2.6, 9]];
  for (const s of [-1, 1]) {
    b.box(1.8, 3.2, 81, wall, { x: s * (CANAL + 0.1), z: -31.5, y: -3.15 });
    b.box(0.1, 0.12, 81, m.cyan, { x: s * (CANAL - 0.84), z: -31.5, y: -0.45 });
    for (const [z0, z1] of reaches) {
      const len = z1 - z0, mid = (z0 + z1) / 2;
      b.box(0.08, 0.9, len, glassRail, { x: s * 4.6, z: mid, y: 0.1 });
      b.box(0.14, 0.08, len, m.metal, { x: s * 4.6, z: mid, y: 1.0 });
      b.colliders.push({ kind: 'box', x: s * 4.7, z: mid, hx: 0.3, hz: len / 2 });
    }
  }
  b.box(12, 3.2, 1.8, wall, { x: 0, z: 9.1, y: -3.15 });
  b.box(9.2, 0.9, 0.08, glassRail, { x: 0, z: 8.7, y: 0.1 });
  b.box(9.3, 0.08, 0.14, m.metal, { x: 0, z: 8.7, y: 1.0 });
  b.colliders.push({ kind: 'box', x: 0, z: 8.7, hx: 4.7, hz: 0.3 });
  for (const z of BRIDGES) {
    b.box(12.6, 0.4, 5.2, m.white, { x: 0, z, y: -0.37 });
    b.add(new THREE.TorusGeometry(6.4, 0.2, 8, 40, Math.PI), m.white, { x: 0, z: z - 2.6, y: -3.4, s: [1, 0.5, 1] });
    for (const s of [-1, 1]) {
      b.box(10.4, 0.9, 0.08, glassRail, { x: 0, z: z + s * 2.5, y: 0.06 });
      b.box(10.4, 0.08, 0.14, m.amber, { x: 0, z: z + s * 2.5, y: 0.96 });
      b.colliders.push({ kind: 'box', x: 0, z: z + s * 2.6, hx: 4.6, hz: 0.2 });
    }
    b.minimap.push({ type: 'rect', x: 0, z, w: 12, h: 5, color: '#c9cdd0' });
  }
  b.minimap.push({ type: 'rect', x: 0, z: -31.5, w: 9, h: 81, color: '#1d6273' }, { type: 'rect', x: 0, z: COAST - 14, w: 100, h: 26, color: '#1d6273' });

  // Sea wall: a low parapet on the promenade, a tall curved face toward the ocean.
  for (const s of [-1, 1]) {
    const cx = s * 61, len = 112;
    b.box(len, 4, 3, wall, { x: cx, z: COAST + 0.2, y: -3.95 });
    b.add(new THREE.CylinderGeometry(2.6, 2.6, len, 16, 1, false, Math.PI, Math.PI / 2).rotateZ(Math.PI / 2), stone, { x: cx, z: COAST + 0.6, y: -2.6 });
    b.box(len, 0.85, 0.5, m.white, { x: cx, z: COAST + 1.4, y: 0 });
    b.box(len, 0.1, 0.56, m.cyan, { x: cx, z: COAST + 1.4, y: 0.86 });
    b.colliders.push({ kind: 'box', x: cx, z: COAST + 1.4, hx: len / 2, hz: 0.4 });
  }
  b.colliders.push({ kind: 'box', x: 0, z: COAST + 1.4, hx: 5, hz: 0.4 });
  b.minimap.push({ type: 'line', x: -46, z: COAST + 1, x2: 46, z2: COAST + 1, color: '#e8f4f6' });

  // ── Surge barrier at the canal mouth ──────────────────────
  for (const s of [-1, 1]) {
    b.cylinder(1.5, 2.4, 15, m.white, { x: s * 7.4, z: COAST - 3, y: -3 }, 20);
    b.add(new THREE.SphereGeometry(2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.metal, { x: s * 7.4, z: COAST - 3, y: 12 });
    b.add(new THREE.TorusGeometry(1.75, 0.14, 8, 28).rotateX(Math.PI / 2), m.amber, { x: s * 7.4, z: COAST - 3, y: 9.5 });
  }
  b.add(new THREE.CylinderGeometry(7.4, 7.4, 1.6, 28, 1, true, Math.PI * 0.5, Math.PI).rotateX(Math.PI / 2), m.metal, { x: 0, z: COAST - 3, y: 9, s: [1, 0.45, 1] });
  // Outer barrier line across the bay.
  for (let i = -5; i <= 5; i++) {
    const x = i * 24, z = -128 - Math.abs(i) * -3;
    b.cylinder(2, 3, 11, m.white, { x, z, y: -3.5 }, 12);
    b.box(2.4, 0.5, 2.4, m.cyan, { x, z, y: 7.4 });
    if (i < 5) b.add(new THREE.CylinderGeometry(2.6, 2.6, 19, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), m.dark, { x: x + 12, z, y: -1.6 });
  }
  turbines(b, m, [[-52, -150], [-24, -178], [6, -158], [38, -186], [66, -152], [-84, -184], [98, -180], [18, -228]]);
  // Floating solar rafts.
  for (let i = 0; i < 36; i++) {
    const x = -44 + (i % 9) * 5.4 + (i % 9 > 4 ? 42 : -16), z = -92 - Math.floor(i / 9) * 5.4;
    b.add(new THREE.CylinderGeometry(2.5, 2.5, 0.2, 6), solar, { x, z, y: WATER_Y + 0.12 }, false);
    b.add(new THREE.TorusGeometry(2.45, 0.1, 4, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6), m.metal, { x, z, y: WATER_Y + 0.24 }, false);
  }

  // ── Skyline ───────────────────────────────────────────────
  tower(b, m, green, { x: -24, z: -16, r: 7, h: 58, sides: 24, taper: 0.28, garden: 4 });
  tower(b, m, green, { x: 25, z: -30, r: 6.5, h: 72, sides: 4, taper: 0.2, twist: 0.075, crown: m.magenta });
  tower(b, m, green, { x: -27, z: -53, r: 6, h: 84, sides: 6, taper: 0.45, twist: -0.04, crown: m.amber });
  tower(b, m, green, { x: 28, z: -56, r: 7, h: 46, sides: 24, taper: 0.15, garden: 3 });
  tower(b, m, green, { x: 33, z: 4, r: 7, h: 54, sides: 8, taper: 0.3, garden: 5, crown: m.amber });
  tower(b, m, green, { x: -34, z: 14, r: 6.5, h: 66, sides: 3, taper: 0.1, twist: 0.06, crown: m.magenta });
  const outer: [number, number, number, number, number][] = [
    [-66, -38, 8, 96, 6], [-70, 6, 9, 62, 24], [-58, 48, 8, 78, 4], [-30, 72, 9, 56, 8], [6, 92, 10, 112, 24], [42, 66, 8, 74, 6],
    [66, 34, 9, 90, 4], [72, -14, 8, 60, 24], [62, -26, 9, 104, 8], [-104, -20, 11, 70, 6], [104, 20, 11, 82, 24], [-96, 62, 12, 118, 8], [88, 80, 11, 66, 4], [-20, 130, 13, 90, 6], [50, 130, 12, 70, 24], [128, -28, 12, 100, 6], [-128, -30, 12, 88, 24],
  ];
  outer.forEach(([x, z, r, h, sides], i) => tower(b, m, green, { x, z, r, h: h * (ctx.quality.density < 0.5 ? 0.8 : 1), sides: Math.min(sides, 12), taper: 0.3, pane: 3.2, twist: i % 3 === 0 ? 0.035 : 0, crown: [m.cyan, m.amber, m.magenta][i % 3] }));
  // Sky bridges between near towers.
  for (const [x0, z0, x1, z1, y] of [[-24, -16, -27, -53, 29], [25, -30, 28, -56, 22]] as const) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) - 10;
    const p: Place = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: Math.atan2(dx, dz) };
    b.box(3, 0.4, len, m.white, { ...p, y });
    b.box(2.6, 2.2, len, glassRail, { ...p, y: y + 0.4 });
    b.box(3, 0.25, len, m.white, { ...p, y: y + 2.6 });
    b.box(0.2, 0.14, len, m.amber, { ...p, y: y - 0.14 });
  }
  // Low-rise terraces with green roofs along the edges of the district.
  for (const [x, z, w, d, h] of [[-42, -32, 8, 12, 7], [-42, -62, 8, 9, 5], [43, -42, 7, 14, 8], [43, -12, 7, 11, 5], [-24, 42, 12, 8, 6], [24, 43, 12, 8, 7], [43, 30, 7, 14, 6]] as const) {
    b.box(w, h, d, m.white, { x, z, solid: true });
    for (let y = 1.1; y < h - 1; y += 2.6) {
      b.box(w + 0.1, 1.3, d - 0.8, m.glass[b.random() < 0.5 ? 0 : 1]!, { x, z, y });
      b.box(w - 0.8, 1.3, d + 0.1, m.glass[b.random() < 0.5 ? 0 : 2]!, { x, z, y });
      b.box(w + 0.9, 0.18, d + 0.9, m.wood, { x, z, y: y + 1.5 });
    }
    b.box(w + 0.4, 0.3, d + 0.4, m.soil, { x, z, y: h });
    for (let i = 0; i < w * d * 0.22; i++) green.push(new THREE.Vector3(x + b.rand(-w / 2, w / 2), h + 0.6, z + b.rand(-d / 2, d / 2)));
    b.minimap.push({ type: 'rect', x, z, w, h: d, color: '#7f97a8' });
  }

  // ── Elevated maglev ───────────────────────────────────────
  const RAIL = 10.5;
  const track = (x: number) => -48 + 9 * Math.cos(x / 34);
  const rail = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const x = -144 + i * 12; return new THREE.Vector3(x, RAIL, track(x)); }));
  b.add(new THREE.TubeGeometry(rail, 120, 0.55, 8), m.white);
  b.add(new THREE.TubeGeometry(rail, 120, 0.12, 5), m.cyan, { y: -0.55 }, false, false);
  for (let x = -132; x <= 132; x += 22) {
    if (Math.abs(x) < 8) continue;
    b.cylinder(0.35, 0.6, RAIL - 0.3, m.metal, { x: x + 1, z: track(x + 1), solid: true }, 10);
  }
  const train = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 4.6, 6, 14).rotateZ(Math.PI / 2), m.white);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 4.4, 14, 1, true).rotateZ(Math.PI / 2), m.glass[0]!);
    band.scale.y = 0.62;
    band.position.y = 0.15;
    const keel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 0.6), m.magenta);
    keel.position.y = -1.14;
    car.add(shell, band, keel);
    train.add(car);
  }
  b.object(train, false);
  b.onUpdate((_, c) => {
    const head = ((c.time * 17) % 340) - 170;
    train.children.forEach((car, i) => {
      const x = head - i * 7.4;
      car.visible = x > -144 && x < 144;
      car.position.set(x, RAIL + 1.6, track(x));
      car.rotation.y = -Math.atan(-(9 / 34) * Math.sin(x / 34));
    });
  });

  // ── Water taxis ───────────────────────────────────────────
  const hull = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.35, 0.7, 3.2);
  const canopy = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.0, 0.85, 1.7);
  const lid = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(1.35, 1, 3.2);
  for (const [lane, speed, offset, near, far] of [[-1.9, 2.2, 10, -6, -23.5], [1.9, -1.7, 45, -36, -64]] as const) {
    const g = new THREE.Group();
    const parts = [new THREE.Mesh(hull, m.white), new THREE.Mesh(lid, m.wood), new THREE.Mesh(canopy, glassRail), new THREE.Mesh(lid, m.cyan)];
    parts[3]!.scale.setScalar(1.04);
    parts[3]!.position.y = -0.14;
    g.add(...parts);
    b.object(g, false);
    b.onUpdate((_, c) => {
      const span = near - far;
      const u = (((c.time * speed + offset) % (span * 2)) + span * 2) % (span * 2);
      const z = u < span ? near - u : near - (span * 2 - u);
      g.position.set(lane, WATER_Y + 0.42 + Math.sin(c.time * 1.4 + offset) * 0.05, z);
      g.rotation.z = Math.sin(c.time + offset) * 0.02;
    });
  }

  // ── Drones ────────────────────────────────────────────────
  const n = b.count(22);
  const droneBody = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 10, 8).scale(1, 0.45, 1.3), m.white, n);
  const rotors = new THREE.InstancedMesh(new THREE.TorusGeometry(0.22, 0.035, 5, 14).rotateX(Math.PI / 2), m.dark, n * 4);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), m.amber, n);
  droneBody.frustumCulled = rotors.frustumCulled = lamps.frustumCulled = false;
  b.scene.add(droneBody, rotors, lamps);
  const flights = Array.from({ length: n }, () => ({ x: b.rand(-7, 7), z: b.rand(-55, 15), rx: b.rand(3, 7), rz: b.rand(6, 24), y: b.rand(6, 26), s: b.rand(0.1, 0.32) * (b.random() < 0.5 ? -1 : 1), a: b.rand(0, 6.3) }));
  const o = new THREE.Object3D();
  b.onUpdate((_, c) => {
    flights.forEach((f, i) => {
      const a = f.a + c.time * f.s;
      const x = f.x + Math.cos(a) * f.rx, z = f.z + Math.sin(a) * f.rz, y = f.y + Math.sin(a * 3) * 0.8;
      o.rotation.set(0, -a + (f.s < 0 ? Math.PI : 0), 0);
      o.position.set(x, y, z);
      o.updateMatrix();
      droneBody.setMatrixAt(i, o.matrix);
      o.position.y = y - 0.2;
      o.updateMatrix();
      lamps.setMatrixAt(i, o.matrix);
      for (let k = 0; k < 4; k++) {
        o.position.set(x + (k % 2 ? 0.45 : -0.45), y + 0.1, z + (k < 2 ? 0.45 : -0.45));
        o.updateMatrix();
        rotors.setMatrixAt(i * 4 + k, o.matrix);
      }
    });
    droneBody.instanceMatrix.needsUpdate = rotors.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
  });

  // ── Plaza furniture, planting and energy ──────────────────
  // Solar canopies shaped like leaves on a mast.
  const solarTree = (x: number, z: number) => {
    b.cylinder(0.14, 0.3, 4.6, m.white, { x, z, solid: true }, 10);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const petal = (r: number) => new THREE.CircleGeometry(r, 6).rotateX(-Math.PI / 2).scale(0.72, 1, 1.25);
      const p = { x: x + Math.sin(a) * 1.55, z: z + Math.cos(a) * 1.55, y: 4.75, ry: a, rx: -0.2 };
      b.add(petal(1.05), solar, p);
      b.add(petal(1.12).rotateX(Math.PI), m.white, { ...p, y: 4.72 });
    }
    b.add(new THREE.TorusGeometry(0.45, 0.07, 8, 24).rotateX(Math.PI / 2), m.cyan, { x, z, y: 4.5 });
  };
  for (const [x, z] of [[-13, 17], [-19, 25], [-12, 30], [13, -10], [15, -18]] as const) solarTree(x, z);

  // Street trees in raised planters.
  const crowns: Place[] = [];
  const planter = (x: number, z: number) => {
    b.cylinder(0.95, 0.85, 0.55, m.white, { x, z, solid: true }, 18);
    b.cylinder(0.97, 0.97, 0.06, m.amber, { x, z, y: 0.44 }, 18);
    b.cylinder(0.85, 0.85, 0.05, m.soil, { x, z, y: 0.55 }, 18);
    b.cylinder(0.09, 0.14, 2.4, m.wood, { x, z, y: 0.55 }, 8);
    crowns.push({ x, z, y: 3.5, s: [1.25, 1.2, 1.25], ry: b.rand(0, 6) }, { x: x + b.rand(-0.6, 0.6), z: z + b.rand(-0.6, 0.6), y: 2.9, s: 0.85, ry: b.rand(0, 6) });
    for (let k = 0; k < 4; k++) green.push(new THREE.Vector3(x + Math.sin(k * 1.57) * 0.55, 0.72, z + Math.cos(k * 1.57) * 0.55));
  };
  for (let z = -62; z <= 4; z += 11) for (const s of [-1, 1]) if (!(s < 0 && ((z > -20 && z < -8) || z === 4))) planter(s * 11.3, z);
  for (const [x, z] of [[-8, 17], [8, 17], [-17, 37], [17, 37], [18, 12]] as const) planter(x, z);

  // Benches and light masts.
  for (const [x, z, ry] of [[-8, 13, 0], [8, 13, 0], [-9, -18, Math.PI / 2], [9, -40, -Math.PI / 2], [-14, -66, 0], [14, -66, 0]] as const) {
    b.box(2.4, 0.14, 0.7, m.wood, { x, z, ry, y: 0.42, solid: true });
    b.box(2.1, 0.42, 0.45, m.white, { x, z, ry });
    b.box(2.1, 0.06, 0.5, m.cyan, { x, z, ry, y: 0.08 });
  }
  for (const [x, z] of [[-7, 22], [7, 22], [-7, -12], [7, -12], [-7, -44], [7, -44], [-20, -66], [20, -66]] as const) {
    b.cylinder(0.06, 0.1, 4.2, m.metal, { x, z, solid: true }, 8);
    b.add(new THREE.TorusGeometry(0.42, 0.06, 8, 24).rotateX(Math.PI / 2), m.amber, { x, z, y: 4.3 });
  }
  b.light(0x5fe8ff, 22, 18, { x: 0, y: 1.2, z: 6 });
  b.light(0xffb060, 26, 20, { x: -12, y: 3.5, z: 22 });
  b.light(0xffb060, 20, 18, { x: 0, y: 2.5, z: -30 });
  b.light(0xff6ab8, 24, 20, { x: 17, y: 4, z: -34 });

  // Vertical farm: stacked trays under violet grow lights.
  const vx = 20, vz = 22;
  const grow = new THREE.MeshStandardMaterial({ color: 0x201030, emissive: 0xc05cff, emissiveIntensity: 1.1 });
  for (const dx of [-3.4, 3.4]) for (const dz of [-2, 2]) b.cylinder(0.12, 0.12, 6.4, m.metal, { x: vx + dx, z: vz + dz }, 8);
  for (let level = 0; level < 5; level++) {
    const y = 0.5 + level * 1.3;
    b.box(7, 0.16, 4.2, m.white, { x: vx, z: vz, y });
    b.box(6.6, 0.06, 0.12, grow, { x: vx, z: vz + 1.6, y: y + 1.12 });
    b.box(6.6, 0.06, 0.12, grow, { x: vx, z: vz - 1.6, y: y + 1.12 });
    for (let i = 0; i < 16; i++) for (const dz of [-1.3, 0, 1.3]) green.push(new THREE.Vector3(vx - 3 + i * 0.4, y + 0.34, vz + dz));
  }
  b.colliders.push({ kind: 'box', x: vx, z: vz, hx: 3.6, hz: 2.3 });
  b.minimap.push({ type: 'rect', x: vx, z: vz, w: 7, h: 4, color: '#8c6fb0' });

  // Tide pillar: bands mark where the sea has stood in this story.
  b.cylinder(0.55, 0.75, 4.6, m.dark, { x: -10, z: 4, solid: true }, 20);
  [m.cyan, m.cyan, m.amber, m.magenta].forEach((mat, i) => b.cylinder(0.78 - i * 0.03, 0.78 - i * 0.03, 0.1, mat, { x: -10, z: 4, y: 0.8 + i * 0.95 }, 20));

  // Drone dock.
  b.cylinder(1.8, 2.1, 0.3, m.dark, { x: -18, z: -36, solid: true }, 6);
  b.add(new THREE.TorusGeometry(1.5, 0.08, 8, 6).rotateX(Math.PI / 2), m.amber, { x: -18, z: -36, y: 0.34 });
  for (const [dx, dz] of [[-0.6, -0.4], [0.6, 0.3], [-0.1, 0.8]] as const) b.add(new THREE.SphereGeometry(0.34, 12, 8), m.white, { x: -18 + dx, z: -36 + dz, y: 0.5, s: [1, 0.45, 1.3] });

  // Arrival arch.
  b.add(new THREE.TorusGeometry(5.2, 0.28, 10, 48, Math.PI), m.white, { x: 0, z: 14, y: 0, s: [1, 1.15, 1] });
  b.add(new THREE.TorusGeometry(4.82, 0.07, 6, 48, Math.PI), m.cyan, { x: 0, z: 14, y: 0, s: [1, 1.15, 1] });
  for (const s of [-1, 1]) b.colliders.push({ kind: 'circle', x: s * 5.2, z: 14, r: 0.4 });
  hologram(b, ['TIDEHAVEN', 'the city that moved with the sea'], '#8ffcff', 0, 7.4, 14, 0, 4.2);
  hologram(b, ['CANAL LINE', 'water taxi · 4 min'], '#ffd08a', -7, 3, 2, 0.5, 2.4);
  hologram(b, ['SKY FARM', 'harvest open today'], '#d7a8ff', 15.6, 3.2, 22, -Math.PI / 2, 2.6);
  hologram(b, ['SEA LEVEL', 'gates: open · calm'], '#8ffcff', 8.6, 3, -66, 0, 2.6);

  // Waterfront greenery and terrace planting share two instanced meshes.
  for (let i = 0; i < b.count(130); i++) {
    const s = b.random() < 0.5 ? -1 : 1, x = s * b.rand(14, 44), z = b.rand(-66, 40);
    if (fbm(x * 0.09, z * 0.09, 3) > 0.56) green.push(new THREE.Vector3(x, 0.25, z));
  }
  foliage(b, crowns, 260, 0.17, true);
  foliage(b, green.map((v) => ({ x: v.x, y: v.y, z: v.z, ry: b.rand(0, 6), s: b.rand(0.35, 0.65) })), 36, 0.3, false);

  // ── People and birds ──────────────────────────────────────
  const wear = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const top = b.pick([0xf0efe9, 0x2f8f9d, 0xd96b4a, 0x384a78, 0x7a5ca8, 0xe0b24a, 0x2e3b44]);
    return { path, top, bottom: b.pick([0x23292f, 0xd8d5cc, 0x3b4a5a, top]), skirt: b.random() < 0.35 ? 'long' : 'none', head: b.pick(['visor', 'visor', 'visor', 'hair', 'cloth'] as const), headColor: b.pick([0x6ff2ff, 0xffb45c, 0xff7ac0, 0x2a211c]), ...extra };
  };
  people(b, [
    wear([[-8, 12.2]], { activity: 'sit', yaw: 0 }),
    wear([[3, 17]], { activity: 'talk', yaw: -Math.PI / 2 }), wear([[1.9, 17]], { activity: 'talk', yaw: Math.PI / 2 }),
    wear([[20, 26.2]], { activity: 'work', yaw: Math.PI }), wear([[17.5, 25.6]], { activity: 'work', yaw: Math.PI }),
    wear([[-16.4, -35]], { activity: 'work', yaw: -1.2 }),
    wear([[-8, -67]], { activity: 'talk', yaw: Math.PI / 2 }), wear([[-6.8, -67]], { activity: 'talk', yaw: -Math.PI / 2 }),
    wear([[16, -68.3]], { activity: 'idle', yaw: Math.PI }),
    wear([[-8, 0], [-8, -30], [8, -30], [8, 0]]),
    wear([[7, -34], [7, -64], [9.8, -64], [9.8, -34]]),
    wear([[-6.4, 0], [6.4, 0], [6.3, 19], [-6.3, 19]]),
    wear([[14, 14], [14, 32], [10, 40], [-10, 40], [-14, 32]]),
    wear([[-14, -12], [-15, -28], [-9, -44], [-9, -12]]),
    wear([[13, -24], [20, -44], [10, -60], [9.9, -26]]),
    ...Array.from({ length: b.count(22) }, () => {
      const s = b.random() < 0.5 ? -1 : 1, z = b.rand(-62, 2), x = s * b.rand(6.2, 9.6);
      return wear([[x, z], [s * b.rand(6.2, 9.6), Math.max(-66, z - b.rand(5, 16))], [s * b.rand(12.6, 14), Math.max(-64, z - b.rand(0, 8))]], { speed: b.rand(0.7, 1.3) });
    }),
  ]);
  flock(b, 18, [-10, 20, -90], 30, 0xf4f6f6, 0.45);

  // ── Atmosphere ────────────────────────────────────────────
  emitter(b, { count: 260, area: [60, 14, 90], position: [0, 6, -22], velocity: [0.3, 0.05, 0.1], color: 0xbff8ff, size: 0.04, opacity: 0.5, drift: 0.8 });
  emitter(b, { count: 140, area: [110, 1.2, 8], position: [0, -0.4, COAST - 5], velocity: [1.4, 0.3, 0], color: 0xeafcff, size: 0.5, opacity: 0.16, drift: 0.6 }); // spray at the wall
  b.audio.push(
    { kind: 'hum', volume: 0.3 }, { kind: 'wind', volume: 0.25 },
    { kind: 'water', position: [0, 0, 7], volume: 0.6, radius: 18 }, { kind: 'water', position: [0, 0, -68], volume: 0.9, radius: 34 },
    { kind: 'crowd', position: [-9, 1.5, -12], volume: 0.4, radius: 26 }, { kind: 'traffic', position: [0, 10, -40], volume: 0.3, radius: 40 },
    { kind: 'machinery', position: [-18, 1, -36], volume: 0.3, radius: 14 }, { kind: 'birds', position: [-14, 8, -64], volume: 0.45, radius: 30 },
  );

  // ── Sites and knowledge (all fiction) ─────────────────────
  const AR6: Source = { title: 'IPCC (2021), Climate Change 2021: The Physical Science Basis, Summary for Policymakers', url: 'https://www.ipcc.ch/report/ar6/wg1/' };
  const SROCC: Source = { title: 'IPCC (2019), Special Report on the Ocean and Cryosphere in a Changing Climate', url: 'https://www.ipcc.ch/srocc/' };
  const COOL: Source = { title: 'Bowler et al. (2010), “Urban greening to cool towns and cities: a systematic review of the empirical evidence”, Landscape and Urban Planning 97: 147–155' };
  const WIND: Source = { title: 'International Energy Agency (2019), Offshore Wind Outlook 2019' };
  const FICTION = 'Invented for this story. Tidehaven does not exist and this is not a forecast. ';

  b.poi({ id: 'tide-pillar', title: 'The tide pillar', position: [-10, 1.3, 5.6], status: 'speculative',
    body: 'In this story each band marks a generation’s highest everyday tide. The city stopped fighting every centimetre and gave the water places to go.',
    note: `${FICTION}For comparison, present-day assessments project roughly 0.3 to 1 m of global sea-level rise by 2100, depending mainly on emissions. What happens by 2200 is far less certain.`, sources: [AR6, SROCC] });
  b.poi({ id: 'sea-wall', title: 'The living sea wall', position: [-14, 1.3, -68.3], status: 'speculative', radius: 4,
    body: 'A curved face throws storm waves back, while the promenade behind it stays low enough to see the sea. Offshore, a second line of gates can close against surges.',
    note: `${FICTION}Movable storm-surge barriers already protect places such as the Thames estuary and Rotterdam.`, sources: [SROCC] });
  b.poi({ id: 'wind', title: 'Power from the horizon', position: [16, 1.3, -68], status: 'speculative', radius: 4,
    body: 'Offshore turbines and floating solar rafts feed the city, with storage hidden in the foundations of the barrier.',
    note: `${FICTION}Offshore wind and floating solar are real technologies today; this arrangement and its output are imagined.`, sources: [WIND] });
  b.poi({ id: 'sky-garden', title: 'Sky gardens', position: [-16, 1.3, -13], status: 'speculative', radius: 4,
    body: 'Every fourth floor of this tower is an open garden: shade, rain capture and a cooler street below.',
    note: `${FICTION}Studies of present-day cities find that green areas can lower local temperatures; towers this green are an extrapolation.`, sources: [COOL] });
  b.poi({ id: 'sky-farm', title: 'The vertical farm', position: [20, 1.3, 26.4], status: 'speculative', radius: 3.5,
    body: 'Stacked trays under tuned lamps grow greens a few steps from where they are eaten, using water again and again.',
    note: `${FICTION}Indoor vertical farms exist today but use a great deal of electricity; this one assumes that problem was solved.`, sources: [] });
  b.poi({ id: 'maglev', title: 'The coast line', position: [-10, 1.3, -46], status: 'speculative', radius: 4,
    body: 'Silent magnetic trains run above the streets, leaving the ground to people and water.',
    note: `${FICTION}Magnetic levitation trains carry passengers today; this route and vehicle are invented.`, sources: [] });
  b.poi({ id: 'drone-dock', title: 'Drone dock', position: [-18, 1.3, -33], status: 'speculative',
    body: 'Small flyers inspect the wall, ferry parcels and sample the water, then return here to charge.',
    note: `${FICTION}The rules that would allow this many aircraft over a crowd are left to the imagination.`, sources: [] });
  b.poi({ id: 'water-taxi', title: 'Streets of water', position: [0, 1.3, -30], status: 'speculative',
    body: 'Where roads once flooded, the city cut them into canals. Quiet electric boats now do the work of buses.',
    note: `${FICTION}Electric ferries already operate today; a canal network replacing roads is one imagined response.`, sources: [SROCC] });

  b.collectible({ id: 'sponge', title: 'Sponge streets', position: [-20, 1, 6], status: 'speculative', fact: 'In Tidehaven, paving lets rain soak through into gardens and cisterns instead of rushing to drains.' });
  b.collectible({ id: 'amphibious', title: 'Homes that rise', position: [38, 1, -26], status: 'speculative', fact: 'The oldest waterfront homes here float on their foundations when a surge tops the outer gates.' });
  b.collectible({ id: 'repair', title: 'The repair guild', position: [-38, 1, -46], status: 'speculative', fact: 'Almost nothing is thrown away: every façade panel carries a record so it can be unbolted and reused.' });
  b.collectible({ id: 'dark-sky', title: 'Lights with manners', position: [14, 1, 34], status: 'speculative', fact: 'Street lamps shine downward and dim after midnight so that migrating birds, and people, can see the stars.' });
  b.collectible({ id: 'wetland', title: 'Marsh as armour', position: [20, 1, -62], status: 'speculative', fact: 'Restored salt marsh beyond the gates takes the energy out of waves. Coastal wetlands do help with this today.' });
  b.collectible({ id: 'memory', title: 'What the water kept', position: [-6, 1, -56], status: 'speculative', fact: 'Divers still tend a memorial garden on the streets of the old town, now several metres down.' });

  return b.finish();
}
