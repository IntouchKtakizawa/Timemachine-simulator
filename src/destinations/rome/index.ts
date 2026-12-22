/**
 * Rome, 100 CE, under Trajan: the Colosseum valley and the eastern end of the Forum.
 * North is -z. The Forum end is west (-x), the amphitheatre east (+x), the aqueduct south (+z).
 * Distances are compressed; monument heights are kept close to life.
 */
import * as THREE from 'three';
import { WorldBuilder, type Place } from '../../kit/builder';
import { column, building } from '../../kit/architecture';
import { beast, flock } from '../../kit/fauna';
import { flat, glow, pbr } from '../../kit/materials';
import { fbm, smoothstep } from '../../kit/math';
import { emitter, fire } from '../../kit/particles';
import { people, type Person } from '../../kit/people';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import type { BuildContext, Source, World } from '../../core/types';
import { inscription, merge, procession, stonePine, stillWater } from './parts';

const COLOSSEO: Source = { title: 'Parco archeologico del Colosseo', url: 'https://colosseo.it/en/' };
const UNESCO: Source = { title: 'UNESCO: Historic Centre of Rome', url: 'https://whc.unesco.org/en/list/91/' };
const SUETONIUS: Source = { title: 'Suetonius, Life of Titus 7' };
const DIO: Source = { title: 'Cassius Dio, Roman History 66.25' };
const PLINY_COL: Source = { title: 'Pliny the Elder, Natural History 34.45' };
const PLINY_BAS: Source = { title: 'Pliny the Elder, Natural History 36.102' };
const FRONTINUS: Source = { title: 'Frontinus, On the Aqueducts of Rome' };
const PLUTARCH: Source = { title: 'Plutarch, Life of Numa 9–11' };
const HATERII: Source = { title: 'Tomb of the Haterii reliefs (Vatican Museums)' };

/** Colosseum: centre and outer semi-axes of the ellipse (real building: 188 × 156 m). */
const CX = 112, CZ = -4, AX = 94, BZ = 78;
const BAYS = 80;
const ARCH_X = -18, ARCH_Z = -9;
const SUDANS_X = 3, SUDANS_Z = 16;

const paved = (x: number, z: number) => Math.hypot((x - CX) / (AX + 26), (z - CZ) / (BZ + 26)) < 1;
const road = (x: number, z: number) => x > -92 && x < 6 && Math.abs(z - viaZ(x)) < 4.6;
/** Centre line of the Via Sacra: it passes through the Arch of Titus. */
const viaZ = (x: number) => ARCH_Z + 13 * smoothstep(0, 24, ARCH_X - x);

const height = (x: number, z: number) =>
  // Flat where the player walks; low hills rise outside.
  smoothstep(58, 100, Math.abs(z)) * (z < 0 || x < 0 ? 1 : 0) * (fbm(x * 0.02, z * 0.02) * 9) +
  smoothstep(96, 140, -x) * 8;

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 100);
  const size = ctx.quality.textureSize;

  const travertine = pbr('blocks', size, { color: 0xf1e2c4, worldScale: 0.24, roughness: 0.85 });
  const travDark = pbr('blocks', size, { color: 0x8d7a62, worldScale: 0.24 });
  const marble = pbr('plaster', size, { color: 0xf2eee4, worldScale: 0.25, roughness: 0.42 });
  const tufa = pbr('blocks', size, { color: 0xb59a78, worldScale: 0.3 });
  const brick = pbr('brick', size, { color: 0xb9825f, worldScale: 0.5 });
  const basalt = pbr('cobble', size, { color: 0x676269, worldScale: 0.3, roughness: 0.62 });
  const plazaStone = pbr('blocks', size, { color: 0xd9ccb2, worldScale: 0.11, roughness: 0.6 });
  const roofTile = pbr('tile', size, { color: 0xc4633a, worldScale: 0.35 });
  const wood = pbr('wood', size, { color: 0x8c6239, worldScale: 0.5 });
  const stucco = [0xd9a066, 0xc7744e, 0xe4c590, 0xb9583f].map((c) => pbr('plaster', size, { color: c, worldScale: 0.25 }));
  const bronze = flat(0x8a6a3a, { metalness: 0.95, roughness: 0.38 });
  const gilt = flat(0xe0aa42, { metalness: 1, roughness: 0.42 });
  const dark = flat(0x1c140f, { roughness: 1 });
  const terracotta = flat(0xa9502f, { roughness: 0.55 });
  const lamp = flat(0x3a2414, { emissive: 0xff9a3c, emissiveIntensity: 0 });
  b.onUpdate((_, c) => { lamp.emissiveIntensity = Math.max(0, 1 - c.daylight * 1.5) * 2.4; });

  b.bounds = { minX: -76, maxX: 15, minZ: -46, maxZ: 40 };
  b.spawn = { x: -31, z: 3.5, yaw: -1.47 };
  b.portal = [-39, 0, 4];
  b.weather = ['clear', 'cloudy', 'rain', 'fog'];
  b.startHour = 16.2;
  b.grade = { tint: [1.05, 1, 0.93], saturation: 1.1, contrast: 1.08, vignette: 0.3, bloom: 0.3 };
  b.skyKeys = [
    { t: 0, zenith: 0x0a1431, horizon: 0x25365f, ground: 0x1f1a16, sun: 0xb4c6ff, sunIntensity: 1.4, hemi: 1.7, fog: 0x1a2440, fogDensity: 0.0019, exposure: 1.55 },
    { t: 5.5, zenith: 0x2a447c, horizon: 0xe9a076, ground: 0x45342a, sun: 0xffab74, sunIntensity: 1.3, hemi: 0.65, fog: 0xb99083, fogDensity: 0.0024 },
    { t: 8, zenith: 0x3b7acb, horizon: 0xeadbc0, ground: 0x7d6750, sun: 0xfff0d4, sunIntensity: 2.6, hemi: 0.75, fog: 0xd8ccb6, fogDensity: 0.0016, exposure: 0.95 },
    { t: 12, zenith: 0x2c6dc8, horizon: 0xcfdfec, ground: 0x8e7b62, sun: 0xfff8ea, sunIntensity: 3, hemi: 0.85, fog: 0xcbd4da, fogDensity: 0.0013, exposure: 0.88 },
    { t: 16.5, zenith: 0x3a68ae, horizon: 0xf3cf98, ground: 0x76593d, sun: 0xffcf87, sunIntensity: 2.9, hemi: 0.72, fog: 0xd9bc94, fogDensity: 0.0016, exposure: 0.95 },
    { t: 18, zenith: 0x35508c, horizon: 0xf59a55, ground: 0x5f4030, sun: 0xff9c52, sunIntensity: 2.3, hemi: 0.95, fog: 0xcc8c66, fogDensity: 0.002, exposure: 1.3 },
    { t: 19.5, zenith: 0x141d42, horizon: 0x7a4560, ground: 0x241a18, sun: 0xff7a58, sunIntensity: 1, hemi: 1.4, fog: 0x3c2d48, fogDensity: 0.0022, exposure: 1.45 },
  ];

  // ── Ground ────────────────────────────────────────────────
  const earth = new THREE.Color(0xa8906c), grass = new THREE.Color(0x68753c), tmp = new THREE.Color();
  terrain(b, {
    size: 520, height, texture: 'ground', texelScale: 0.18,
    color: (x, z) => tmp.copy(earth).lerp(grass, smoothstep(0.45, 0.62, fbm(x * 0.05, z * 0.05)) * smoothstep(20, 44, Math.abs(z))).getHex(),
  });
  b.surfaceAt = (x, z) => (road(x, z) || paved(x, z) || (x < -17 && x > -89 && z > -20 && z < 24) ? 'stone' : 'sand');
  // Travertine piazza round the amphitheatre, and a paved forum square at the west end.
  b.add(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), plazaStone, { x: CX, z: CZ, y: 0.015, s: [AX + 26, 1, BZ + 26] }, false);
  b.add(new THREE.PlaneGeometry(72, 44).rotateX(-Math.PI / 2), plazaStone, { x: -53, z: 2, y: 0.02 }, false);
  // Via Sacra: polygonal basalt with travertine kerbs.
  for (let x = -92; x < 6; x += 2) {
    const z = viaZ(x + 1), slope = viaZ(x + 2) - viaZ(x), ry = Math.atan2(-slope, 2), len = Math.hypot(2, slope) + 0.08;
    b.add(new THREE.PlaneGeometry(len, 8).rotateX(-Math.PI / 2), basalt, { x: x + 1, z, y: 0.035, ry }, false);
    for (const s of [-1, 1]) b.box(len, 0.09, 0.45, travertine, { x: x + 1, z: z + s * 4.2, ry });
  }
  b.minimap.push({ type: 'line', x: -76, z: viaZ(-76), x2: -40, z2: viaZ(-40), color: '#6a6570' }, { type: 'line', x: -40, z: viaZ(-40), x2: 6, z2: viaZ(6), color: '#6a6570' });

  amphitheatre();
  colossus(-3, -34);
  archOfTitus(ARCH_X, ARCH_Z);
  metaSudans(SUDANS_X, SUDANS_Z);
  vesta(-58, 20);
  basilica(-59, -29);
  trajanWorks(-27, -46);
  aqueduct(62);
  backdrop();

  // ── Amphitheatre ──────────────────────────────────────────
  function amphitheatre(): void {
    // Equal arc-length stations round the ellipse, so bays meet without gaps.
    const stations = (a: number, c: number) => {
      const N = 4000, pts: [number, number, number][] = [];
      let total = 0, px = a, pz = 0;
      for (let i = 1; i <= N; i++) {
        const t = (i / N) * Math.PI * 2, x = Math.cos(t) * a, z = Math.sin(t) * c;
        total += Math.hypot(x - px, z - pz);
        pts.push([total, x, z]);
        px = x; pz = z;
      }
      const chord = total / BAYS;
      let k = 0;
      return Array.from({ length: BAYS }, (_, i) => {
        const want = (i + 0.5) * chord;
        while (pts[k]![0] < want) k++;
        const [, x, z] = pts[k]!;
        const nx = x / (a * a), nz = z / (c * c);
        return { x: CX + x, z: CZ + z, ry: Math.atan2(nx, nz), chord };
      });
    };
    const outer = stations(AX, BZ), inner = stations(AX - 7, BZ - 7);
    const bw = outer[0]!.chord;
    const heights = [10.6, 11.8, 11.6];

    const bay = (w: number, h: number, order: number, detail: boolean) => {
      const open = w * 0.64, spring = h - 1.5 - 0.5 - open / 2;
      const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(-w / 2, h), new THREE.Vector2(w / 2, h), new THREE.Vector2(w / 2, 0)]);
      const hole = new THREE.Path();
      hole.moveTo(-open / 2, 0.001);
      hole.lineTo(open / 2, 0.001);
      hole.lineTo(open / 2, spring);
      hole.absarc(0, spring, open / 2, 0, Math.PI, false);
      hole.lineTo(-open / 2, 0.001);
      shape.holes.push(hole);
      const g: THREE.BufferGeometry[] = [new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -2.4)];
      const box = (bx: number, by: number, bz: number, x: number, y: number, z: number) => g.push(new THREE.BoxGeometry(bx, by, bz).translate(x, y, z));
      box(w + 0.08, 0.95, 1.15, 0, h - 0.48, -0.1); // cornice
      box(w + 0.08, 0.6, 0.75, 0, h - 1.25, -0.12); // architrave
      box(w, 0.45, 5.4, 0, h - 0.3, -4.9); // vault floor behind the facade
      if (detail) {
        g.push(new THREE.TorusGeometry(open / 2 + 0.24, 0.2, 5, 14, Math.PI).translate(0, spring, 0.03)); // archivolt
        box(0.45, 0.9, 0.3, 0, spring + open / 2 + 0.4, 0.12); // keystone
        for (const s of [-1, 1]) box((w - open) / 2 + 0.25, 0.35, 2.7, s * (w + open) / 4, spring, -1.2);
        const colH = h - 1.55, r = 0.46;
        g.push(new THREE.CylinderGeometry(r * 0.86, r, colH - 0.8, 14, 1, true).translate(-w / 2, 0.35 + (colH - 0.8) / 2, 0.14));
        box(1.25, 0.35, 0.95, -w / 2, 0.175, 0.1);
        if (order === 0) box(1.2, 0.45, 0.95, -w / 2, colH - 0.23, 0.14);
        else if (order === 1) {
          box(1.35, 0.25, 0.95, -w / 2, colH - 0.13, 0.14);
          for (const s of [-1, 1]) g.push(new THREE.TorusGeometry(0.17, 0.09, 6, 12).translate(-w / 2 + s * 0.5, colH - 0.4, 0.55));
        } else {
          g.push(new THREE.CylinderGeometry(0.68, 0.4, 0.8, 8).translate(-w / 2, colH - 0.45, 0.14));
          box(1.35, 0.14, 1.1, -w / 2, colH - 0.02, 0.14);
        }
        if (order > 0) box(open, 1.05, 0.35, 0, 0.53, -0.7); // parapet under the statues
      }
      return merge(g);
    };

    const ry = (s: { x: number; z: number; ry: number }, y: number): Place => ({ x: s.x, y, z: s.z, ry: s.ry });
    let y = 1.0;
    heights.forEach((h, i) => {
      b.instanced(bay(bw, h, i, true), travertine, outer.map((s) => ry(s, y)));
      b.instanced(bay(inner[0]!.chord, h, i, false), travDark, inner.map((s) => ry(s, y)), undefined, false);
      y += h;
    });
    // Stepped plinth.
    b.instanced(merge([new THREE.BoxGeometry(bw + 0.1, 0.55, 2).translate(0, 0.27, 0.35), new THREE.BoxGeometry(bw + 0.1, 0.45, 1).translate(0, 0.77, 0.1)]), travertine, outer.map((s) => ry(s, 0)));

    // Statues in the upper arches (shown on coins).
    const statue = merge([
      new THREE.BoxGeometry(1.1, 0.5, 0.8).translate(0, 0.25, 0),
      new THREE.CylinderGeometry(0.3, 0.55, 2.7, 10).translate(0, 1.85, 0),
      new THREE.CapsuleGeometry(0.36, 0.5, 2, 8).translate(0, 3.3, 0),
      new THREE.SphereGeometry(0.28, 8, 6).translate(0, 4.15, 0),
      new THREE.CylinderGeometry(0.1, 0.08, 1.3, 6).rotateZ(0.9).translate(0.6, 3.5, 0),
    ]);
    const push = (s: { x: number; z: number; ry: number }, out: number, at: number): Place => ({ x: s.x + Math.sin(s.ry) * out, y: at, z: s.z + Math.cos(s.ry) * out, ry: s.ry });
    b.instanced(statue, marble, [1, 2].flatMap((i) => outer.map((s) => push(s, -0.7, 1 + heights.slice(0, i).reduce((a, c) => a + c, 0) + 1.05))), undefined, false);

    // Attic: pilasters, windows, bronze shields, mast corbels and masts.
    const AH = 13.4;
    const wall = merge([
      new THREE.BoxGeometry(bw + 0.1, AH, 1.7).translate(0, AH / 2, -0.85),
      new THREE.BoxGeometry(0.85, AH - 1.2, 0.3).translate(-bw / 2, (AH - 1.2) / 2 + 0.4, 0.14),
      new THREE.BoxGeometry(1.15, 0.5, 0.5).translate(-bw / 2, AH - 0.85, 0.18),
      new THREE.BoxGeometry(bw + 0.1, 0.7, 2.8).translate(0, AH - 0.2, -0.6),
      new THREE.BoxGeometry(bw + 0.1, 0.4, 2.1).translate(0, 0.2, -0.75),
      new THREE.BoxGeometry(bw + 0.1, 0.25, 2).translate(0, 8.1, -0.75),
      ...[-1, 0, 1].map((k) => new THREE.BoxGeometry(0.4, 0.45, 0.85).translate(k * bw * 0.27, 8.5, 0.35)),
    ]);
    b.instanced(wall, travertine, outer.map((s) => ry(s, y)));
    b.instanced(new THREE.BoxGeometry(1.5, 1.9, 0.12).translate(0, 4.6, 0.02), dark, outer.filter((_, i) => i % 2 === 0).map((s) => ry(s, y)), undefined, false);
    b.instanced(new THREE.CylinderGeometry(1.25, 1.25, 0.18, 20).rotateX(Math.PI / 2).translate(0, 5.2, 0.1), gilt, outer.filter((_, i) => i % 2 === 1).map((s) => ry(s, y)), undefined, false);
    b.instanced(merge([-1, 0, 1].map((k) => new THREE.CylinderGeometry(0.13, 0.17, 9.4, 6).translate(k * bw * 0.27, 13.4, 0.55))), wood, outer.map((s) => ry(s, y)), undefined, false);

    // Core wall behind the two arcade rings, so nothing shows straight through.
    b.add(new THREE.CylinderGeometry(1, 1, y + 6, 96, 1, true), flat(0x3a2c22, { side: THREE.DoubleSide }), { x: CX, z: CZ, y: (y + 6) / 2, s: [AX - 13, 1, BZ - 13] }, false);
    // Oil lamps in the ground arches after dark.
    b.instanced(new THREE.PlaneGeometry(0.9, 1.3).translate(0, 4.6, 0), lamp, inner.map((s) => push(s, -0.6, 1)), undefined, false);
    for (const s of outer) b.colliders.push({ kind: 'box', x: s.x, z: s.z, hx: bw / 2 + 0.2, hz: 1.6, rot: s.ry });
    for (const s of outer) b.minimap.push({ type: 'circle', x: s.x, z: s.z, r: 3, color: '#b9a582' });
  }

  // ── Colossus: Nero's bronze, recast as the Sun ────────────
  function colossus(x: number, z: number): void {
    b.box(9, 1.2, 9, travertine, { x, z, solid: true });
    b.box(7, 5.4, 7, marble, { x, z, y: 1.2 });
    b.box(7.8, 0.7, 7.8, travertine, { x, z, y: 6.6 });
    // Built facing +z, then turned to look west down the Sacred Way.
    const at = (geo: THREE.BufferGeometry, lx: number, ly: number, lz = 0, rz = 0, s: [number, number, number] = [1, 1, 1], rx = 0) =>
      b.add(geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(lx, ly, lz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(...s))), gilt, { x, z, y: 7.3, ry: -1.9 });
    const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 8, 20);
    at(cap(0.85, 9), -1.15, 5.6, 0, -0.03);       // legs
    at(cap(0.85, 9), 1.3, 5.6, 0.2, 0.06);
    at(new THREE.SphereGeometry(2, 24, 16), 0.05, 11.4, 0, 0, [1, 0.85, 0.75]); // hips
    at(cap(1.9, 4.4), 0, 14.6, 0, 0, [1.05, 1, 0.72]); // torso
    at(cap(0.95, 3.2), 0, 17, 0, Math.PI / 2, [1, 1, 0.8]); // shoulders
    at(new THREE.CylinderGeometry(0.65, 0.8, 1.6, 16), 0, 18.6);
    at(new THREE.SphereGeometry(1.35, 28, 22), 0, 20.3, 0, 0, [0.95, 1.12, 1]);
    at(new THREE.SphereGeometry(1.48, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 20.45, -0.18, 0, [1, 1.05, 1], -0.5);
    for (let i = 0; i < 7; i++) { // the sun's seven rays
      const a = -Math.PI / 2 + (i - 3) * 0.42;
      at(new THREE.ConeGeometry(0.26, 3.6, 8), Math.cos(a) * 2.8, 20.6 - Math.sin(a) * 2.8, -0.2, -a - Math.PI / 2);
    }
    // Right arm resting on a ship's rudder, left arm holding a globe.
    at(cap(0.55, 6), -3.1, 13.6, 0, -0.2);
    at(new THREE.CylinderGeometry(0.22, 0.22, 12, 10), -4.1, 6.2, 0.2, -0.04);
    at(new THREE.BoxGeometry(1.6, 2.4, 0.3), -3.9, 1.3, 0.2, -0.04);
    at(cap(0.55, 2.8), 3, 15.2, 0.1, 0.5);
    at(cap(0.45, 2.6), 3.4, 14.1, 1.4, 0, [1, 1, 1], Math.PI / 2);
    at(new THREE.SphereGeometry(1.25, 24, 18), 3.4, 14.5, 3.6);
    at(cap(0.7, 7), 0.2, 9.6, -1.6, 0.02, [2.2, 1, 0.35]); // cloak
    b.colliders.push({ kind: 'box', x, z, hx: 4.5, hz: 4.5 });
    b.minimap.push({ type: 'circle', x, z, r: 5, color: '#e0b04c' });
  }

  // ── Arch of Titus ─────────────────────────────────────────
  function archOfTitus(x: number, z: number): void {
    const W = 13.5, H = 9.6, D = 4.8, open = 5.4, spring = 5.6;
    const shape = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(-W / 2, H), new THREE.Vector2(W / 2, H), new THREE.Vector2(W / 2, 0)]);
    const hole = new THREE.Path();
    hole.moveTo(-open / 2, 0.001);
    hole.lineTo(open / 2, 0.001);
    hole.lineTo(open / 2, spring);
    hole.absarc(0, spring, open / 2, 0, Math.PI, false);
    hole.lineTo(-open / 2, 0.001);
    shape.holes.push(hole);
    // Local x runs north-south; the passage runs east-west.
    const turn = Math.PI / 2;
    b.add(new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -D / 2), marble, { x, z, ry: turn });
    for (const face of [-1, 1]) {
      const fx = x + face * (D / 2);
      for (const off of [-6.1, -3.5, 3.5, 6.1]) {
        b.box(0.9, 2.2, 1.15, travertine, { x: fx + face * 0.28, z: z + off });
        column(b, fx + face * 0.45, z + off, 2.2, { height: 6.9, radius: 0.34, material: marble, style: 'corinthian', solid: false });
      }
      b.add(new THREE.TorusGeometry(open / 2 + 0.25, 0.22, 8, 32, Math.PI), marble, { x: fx + face * 0.04, z, y: spring, ry: turn });
      for (const s of [-1, 1]) { // winged Victories in the spandrels
        b.add(new THREE.CapsuleGeometry(0.2, 1, 4, 8), marble, { x: fx + face * 0.1, z: z + s * 2.35, y: 8.3, rx: s * 0.85 });
        b.add(new THREE.SphereGeometry(0.2, 10, 8), marble, { x: fx + face * 0.14, z: z + s * 1.82, y: 8.72 });
        b.add(new THREE.ConeGeometry(0.35, 1.3, 3), marble, { x: fx + face * 0.06, z: z + s * 2.7, y: 8.6, rx: s * 1.9 });
      }
    }
    b.box(D + 0.8, 0.7, W + 0.8, marble, { x, z, y: H });
    b.box(D + 0.3, 0.55, W + 0.3, travertine, { x, z, y: H + 0.7 });
    b.box(D + 1.3, 0.45, W + 1.3, marble, { x, z, y: H + 1.25 });
    b.box(D, 3.5, W - 0.5, marble, { x, z, y: H + 1.7 });
    b.box(D + 0.7, 0.45, W + 0.2, marble, { x, z, y: H + 5.2 });
    // The dedication faces east, toward the amphitheatre.
    const text = inscription(['SENATVS', 'POPVLVSQVE ROMANVS', 'DIVO TITO DIVI VESPASIANI F', 'VESPASIANO AVGVSTO']);
    b.add(new THREE.PlaneGeometry(7.6, 2.7), text, { x: x + D / 2 + 0.012, z, y: H + 3.45, ry: turn }, false);
    // Passage reliefs: the triumph of 71.
    const spoils = procession(true), chariot = procession(false);
    b.add(new THREE.PlaneGeometry(4.1, 2.6), chariot, { x, z: z - open / 2 + 0.02, y: 3.5 }, false);
    b.add(new THREE.PlaneGeometry(4.1, 2.6), spoils, { x, z: z + open / 2 - 0.02, y: 3.5, ry: Math.PI }, false);
    // Bronze four-horse chariot on top.
    b.box(2.4, 0.4, 6, marble, { x, z, y: H + 5.65 });
    for (const s of [-1.8, -0.6, 0.6, 1.8]) {
      const hz = z + s;
      b.add(new THREE.CapsuleGeometry(0.34, 1, 5, 10), bronze, { x: x + 0.5, z: hz, y: H + 7.3, rz: Math.PI / 2 });
      b.add(new THREE.CapsuleGeometry(0.18, 0.7, 4, 8), bronze, { x: x + 1.35, z: hz, y: H + 7.85, rz: -0.6 });
      b.add(new THREE.CapsuleGeometry(0.14, 0.34, 4, 8), bronze, { x: x + 1.72, z: hz, y: H + 8.2, rz: 1.15 });
      for (const [lx, lift] of [[0.05, 0], [0.2, 0], [0.95, 0], [1.1, 0.35]] as const) b.cylinder(0.08, 0.06, 0.95, bronze, { x: x + lx, z: hz + (lx > 0.5 ? 0.14 : -0.14), y: H + 6.05 + lift }, 6);
    }
    b.add(new THREE.CylinderGeometry(0.75, 0.75, 1, 16, 1, true, 0, Math.PI), bronze, { x: x - 0.8, z, y: H + 6.9 });
    b.add(new THREE.CapsuleGeometry(0.28, 1.1, 4, 10), gilt, { x: x - 0.9, z, y: H + 7.6 });
    b.add(new THREE.SphereGeometry(0.25, 12, 10), gilt, { x: x - 0.9, z, y: H + 8.6 });
    for (const s of [-1, 1]) b.colliders.push({ kind: 'box', x, z: z + s * (open / 2 + (W - open) / 4), hx: D / 2 + 0.6, hz: (W - open) / 4 });
    b.minimap.push({ type: 'rect', x, z, w: D, h: W, color: '#e8e2d2' });
  }

  // ── Meta Sudans: the sweating cone ────────────────────────
  function metaSudans(x: number, z: number): void {
    const ring = (r: number, h: number, mat: THREE.Material, y = 0, thick = 0.55) =>
      b.add(new THREE.LatheGeometry([[r - thick, 0], [r, 0], [r, h], [r + 0.12, h + 0.16], [r - thick - 0.1, h + 0.16], [r - thick, h]].map(([a, c]) => new THREE.Vector2(a, c)), 48), mat, { x, z, y });
    ring(5.2, 0.85, travertine);
    b.colliders.push({ kind: 'circle', x, z, r: 5.3 });
    stillWater(b, x, 0.72, z, 4.75);
    b.cylinder(2.3, 2.5, 3, tufa, { x, z }, 32);
    for (let i = 0; i < 8; i++) { // niches round the drum
      const a = (i / 8) * Math.PI * 2;
      b.box(0.8, 1.6, 0.2, dark, { x: x + Math.sin(a) * 2.42, z: z + Math.cos(a) * 2.42, y: 0.9, ry: a });
    }
    b.cylinder(2.7, 2.4, 0.45, marble, { x, z, y: 3 }, 32);
    b.cylinder(0.45, 2.1, 9.8, tufa, { x, z, y: 3.45 }, 32);
    b.add(new THREE.SphereGeometry(0.75, 20, 14), gilt, { x, z, y: 13.8 });
    // Water sheeting down the cone.
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 420; i++) {
      g.fillStyle = `rgba(225,244,255,${b.rand(0.1, 0.6)})`;
      g.fillRect(b.rand(0, 256), b.rand(0, 256), b.rand(1, 3), b.rand(14, 70));
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.userData.owned = true;
    const sheet = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 2.18, 9.8, 40, 1, true), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.1, emissive: 0x335566, emissiveIntensity: 0.25 }));
    sheet.position.set(x, 3.45 + 4.9, z);
    b.scene.add(sheet);
    b.onUpdate((dt) => { tex.offset.y += dt * 0.5; });
    b.onDispose(() => tex.dispose());
    emitter(b, { count: 220, area: [5.4, 2.2, 5.4], position: [x, 2.1, z], velocity: [0, -1.3, 0], color: 0xd8f0ff, size: 0.06, opacity: 0.7, drift: 0.12 });
    b.audio.push({ kind: 'water', position: [x, 1.5, z], volume: 0.9, radius: 24 });
    b.minimap.push({ type: 'circle', x, z, r: 5.2, color: '#4d8e96' });
  }

  // ── Temple of Vesta ───────────────────────────────────────
  function vesta(x: number, z: number): void {
    b.cylinder(6.4, 6.7, 0.7, travertine, { x, z }, 40);
    b.cylinder(5.9, 6.1, 1.3, tufa, { x, z, y: 0.7 }, 40);
    b.cylinder(6.3, 6.2, 0.3, marble, { x, z, y: 2 }, 40);
    b.colliders.push({ kind: 'circle', x, z, r: 6.7 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      column(b, x + Math.sin(a) * 5.3, z + Math.cos(a) * 5.3, 2.3, { height: 6.2, radius: 0.3, material: marble, style: 'corinthian', solid: false });
    }
    b.cylinder(3.5, 3.5, 6.2, marble, { x, z, y: 2.3 }, 40);
    b.box(1.7, 3.6, 0.3, bronze, { x: x + 3.45, z, y: 2.3, ry: Math.PI / 2 });
    b.cylinder(6.1, 6.1, 0.9, marble, { x, z, y: 8.5 }, 40);
    b.cylinder(6.4, 6.4, 0.3, travertine, { x, z, y: 9.4 }, 40);
    b.cylinder(0.9, 6.3, 3.4, bronze, { x, z, y: 9.7 }, 40);
    b.cylinder(0.75, 0.9, 0.9, bronze, { x, z, y: 13.1 }, 16);
    // The sacred fire: smoke from the roof vent, glow at the door.
    emitter(b, { count: 40, area: [1, 7, 1], position: [x, 14, z], color: 0x8b8580, size: 0.9, opacity: 0.3, plume: true, velocity: [0.3, 0, 0.1] });
    b.box(1.7, 0.6, 2, travertine, { x: x + 8, z, solid: true });
    fire(b, x + 8, 0.75, z, 0.8);
    b.minimap.push({ type: 'circle', x, z, r: 6.5, color: '#efe9da' });
  }

  // ── Basilica Aemilia (facade to the south) ────────────────
  function basilica(x: number, z: number): void {
    const bays = 10, w = 3.4, W = bays * w;
    const front = z + 6;
    b.box(W + 2, 9.6, 8, stucco[2]!, { x, z: z - 3, solid: true });
    for (const [y, h, order] of [[0, 6.4, 'doric'], [6.9, 5.2, 'ionic']] as const) {
      for (let i = 0; i <= bays; i++) {
        const cx = x - W / 2 + i * w;
        b.box(0.75, h - 1.3, 1, travertine, { x: cx, z: front, y, solid: y === 0 });
        column(b, cx, front + 0.62, y, { height: h - 0.2, radius: 0.27, material: marble, style: order, solid: false });
        if (i < bays) {
          b.add(new THREE.TorusGeometry(w / 2 - 0.38, 0.2, 6, 20, Math.PI), travertine, { x: cx + w / 2, z: front + 0.3, y: y + h - 1.3 - (w / 2 - 0.38) });
          b.box(w - 0.7, h - 1.4, 0.1, stucco[y === 0 ? 3 : 0]!, { x: cx + w / 2, z: z + 1.05, y });
          b.box(1.4, y === 0 ? 3.2 : 1.8, 0.12, dark, { x: cx + w / 2, z: z + 1.09, y: y === 0 ? 0 : y + 1 });
          if (y === 0) b.box(0.3, 0.45, 0.1, lamp, { x: cx + w / 2, z: z + 1.16, y: 2.4 });
        }
      }
      b.box(W + 1.2, 0.55, 5.4, marble, { x, z: z + 3.8, y: y + h - 0.2 });
      b.box(W + 1.6, 0.25, 5.8, travertine, { x, z: z + 3.8, y: y + h + 0.35 });
    }
    for (let i = 0; i <= bays; i++) b.box(0.5, 1.1, 0.5, marble, { x: x - W / 2 + i * w, z: front + 0.2, y: 12.7 });
    b.box(W + 1, 1, 0.3, marble, { x, z: front + 0.1, y: 12.7 });
    b.roof(W + 2, 3.2, 10, roofTile, { x, z: z - 2, y: 12.9 });
    b.box(W + 2, 3.4, 8, stucco[2]!, { x, z: z - 3, y: 9.6 });
    b.colliders.push({ kind: 'box', x, z: z - 1, hx: W / 2 + 1, hz: 5 });
    b.minimap.push({ type: 'rect', x, z, w: W, h: 13, color: '#d8c9a4' });
  }

  // ── Trajan's Market, under construction ───────────────────
  function trajanWorks(x: number, z: number): void {
    // Brick-faced concrete hemicycle, its eastern end still unfinished.
    const R = 17, n = 11;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 1.04 + (i / (n - 1)) * Math.PI * 0.92; // northern half circle
      const px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R * 0.75;
      const ry = Math.atan2(x - px, z - pz);
      const storeys = i < 6 ? 3 : i < 8 ? 2 : 1;
      for (let s = 0; s < storeys; s++) {
        const y = s * 3.9;
        for (const side of [-1, 1]) b.box(1.1, 3.9, 2.4, brick, { x: px + Math.cos(ry) * side * 1.9, z: pz - Math.sin(ry) * side * 1.9, y, ry });
        b.box(5, 0.9, 2.5, brick, { x: px, z: pz, y: y + 3, ry });
        b.box(2.9, 3, 0.3, dark, { x: px - Math.sin(ry) * 0.9, z: pz - Math.cos(ry) * 0.9, y, ry });
        b.box(3, 0.28, 0.5, travertine, { x: px + Math.sin(ry) * 1.1, z: pz + Math.cos(ry) * 1.1, y: y + 2.7, ry });
      }
      // Scaffolding on the rising bays.
      if (i >= 5) {
        const out = 2.1, top = storeys * 3.9 + 2;
        for (const side of [-2.4, 2.4]) b.cylinder(0.09, 0.11, top, wood, { x: px + Math.sin(ry) * out + Math.cos(ry) * side, z: pz + Math.cos(ry) * out - Math.sin(ry) * side }, 6);
        for (let y = 2.4; y < top; y += 2.6) b.box(5.2, 0.14, 1.3, wood, { x: px + Math.sin(ry) * 1.9, z: pz + Math.cos(ry) * 1.9, y, ry });
      }
      b.colliders.push({ kind: 'box', x: px, z: pz, hx: 2.6, hz: 1.4, rot: ry });
      b.minimap.push({ type: 'circle', x: px, z: pz, r: 2.2, color: '#a4604a' });
    }
    // Treadwheel crane, as carved on the Haterii tomb.
    const cx = -17, cz = -41.5;
    for (const s of [-1.3, 1.3]) b.add(new THREE.CylinderGeometry(0.16, 0.2, 13, 8), wood, { x: cx + s * 0.55, z: cz, y: 6.2, rz: s * 0.11 });
    for (let y = 2; y < 12; y += 2.3) b.box(2.6 - y * 0.17, 0.14, 0.2, wood, { x: cx, z: cz, y });
    b.box(0.3, 0.3, 3, wood, { x: cx, z: cz + 1.2, y: 12.4 });
    for (const s of [-1, 1]) b.cylinder(0.14, 0.18, 2.6, wood, { x: cx + s * 1.3, z: cz - 0.6 });
    const wheel = new THREE.Group();
    const rim = new THREE.TorusGeometry(2.1, 0.12, 8, 36);
    const spoke = new THREE.BoxGeometry(4.1, 0.14, 0.14);
    const wm = flat(0x7a5433);
    for (const s of [-0.55, 0.55]) {
      const r = new THREE.Mesh(rim, wm);
      r.position.z = s;
      wheel.add(r);
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(spoke, wm);
        sp.rotation.z = (i / 4) * Math.PI;
        sp.position.z = s;
        wheel.add(sp);
      }
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 1.2), wm);
      tread.position.set(Math.cos(a) * 2.05, Math.sin(a) * 2.05, 0);
      tread.rotation.z = a + Math.PI / 2;
      wheel.add(tread);
    }
    wheel.position.set(cx - 2.3, 2.5, cz);
    b.object(wheel);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5), flat(0xc9b183));
    const load = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, 1), marble);
    b.object(rope);
    b.object(load);
    b.onUpdate((_, c) => {
      const lift = (Math.sin(c.time * 0.22) + 1) / 2;
      const y = 1 + lift * 7.5;
      wheel.rotation.z = lift * 11;
      load.position.set(cx, y, cz + 2.7);
      load.rotation.y = Math.sin(c.time * 0.5) * 0.25;
      rope.position.set(cx, (y + 12.5) / 2, cz + 2.7);
      rope.scale.y = 12.5 - y;
    });
    b.colliders.push({ kind: 'box', x: cx - 1, z: cz, hx: 3.6, hz: 1.3 });
    b.audio.push({ kind: 'machinery', position: [cx, 2.5, cz], volume: 0.4, radius: 18 });
  }

  // ── Aqueduct on the southern skyline ──────────────────────
  function aqueduct(z: number): void {
    const bayW = 7.4, n = 34, H = 19;
    const open = bayW * 0.72, spring = H - 1.6 - open / 2;
    const shape = new THREE.Shape([new THREE.Vector2(-bayW / 2, 0), new THREE.Vector2(-bayW / 2, H), new THREE.Vector2(bayW / 2, H), new THREE.Vector2(bayW / 2, 0)]);
    const hole = new THREE.Path();
    hole.moveTo(-open / 2, 0.001);
    hole.lineTo(open / 2, 0.001);
    hole.lineTo(open / 2, spring);
    hole.absarc(0, spring, open / 2, 0, Math.PI, false);
    hole.lineTo(-open / 2, 0.001);
    shape.holes.push(hole);
    const geo = merge([
      new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -1.2),
      new THREE.BoxGeometry(bayW + 0.1, 0.5, 3.1).translate(0, H + 0.25, 0),
      new THREE.BoxGeometry(bayW + 0.1, 1.7, 2.2).translate(0, H + 1.3, 0),
      new THREE.BoxGeometry(bayW + 0.1, 0.35, 2.8).translate(0, H + 2.3, 0),
      new THREE.BoxGeometry(bayW * 0.3, 0.45, 3).translate(-bayW / 2, spring, 0),
    ]);
    b.instanced(geo, tufa, Array.from({ length: n }, (_, i) => ({ x: -120 + i * bayW, z })));
    for (let i = 0; i <= n; i++) b.colliders.push({ kind: 'box', x: -120 + (i - 0.5) * bayW, z, hx: (bayW - open) / 2, hz: 1.4 });
    b.minimap.push({ type: 'line', x: -90, z, x2: 80, z2: z, color: '#9b8a6e' });
  }

  // ── The city all around ───────────────────────────────────
  function backdrop(): void {
    const house = (x: number, z: number, w: number, d: number, floors: number, i: number) => {
      const y = height(x, z) - 0.3;
      building(b, { x, z, y, w, d, h: floors * 3.1, wall: stucco[i % 4]!, trim: wood, roof: { kind: 'hip', material: roofTile, height: 2 }, windows: { floors, spacing: 2.6, width: 0.85, height: 1.25, frame: wood }, door: false, solid: false });
    };
    // Insulae on the Esquiline slope to the north and beyond the Forum to the west.
    let i = 0;
    for (let x = -84; x < 40; x += 13) house(x + b.rand(-2, 2), -80 - b.rand(0, 8) - (i % 2) * 14, b.rand(8, 11), 9, 3 + (i++ % 3), i);
    for (let z = -44; z <= 40; z += 14) house(-108 - (i % 2) * 8, z, 10, b.rand(9, 12), 3 + (i++ % 2), i);
    for (let x = -84; x < 0; x += 16) house(x, 84 + (i % 2) * 8, 11, 9, 3 + (i++ % 2), i);
    // Palatine: terraces of the imperial palace, south-west.
    const px = -74, pz = 49;
    b.box(40, 9, 14, brick, { x: px, z: pz, solid: true });
    for (let k = 0; k < 8; k++) {
      b.box(3, 5.6, 0.2, dark, { x: px - 17.5 + k * 5, z: pz - 7.05, y: 0.6 });
      b.add(new THREE.TorusGeometry(1.6, 0.3, 6, 16, Math.PI), travertine, { x: px - 17.5 + k * 5, z: pz - 7.1, y: 6.2 });
    }
    b.box(41, 0.8, 15, travertine, { x: px, z: pz, y: 9 });
    for (let k = 0; k <= 12; k++) column(b, px - 18 + k * 3, pz - 5.5, 9.8, { height: 7, radius: 0.34, material: marble, style: 'corinthian', solid: false });
    b.box(38, 0.9, 3, marble, { x: px, z: pz - 5, y: 16.8 });
    b.box(34, 7, 7, stucco[1]!, { x: px, z: pz + 1, y: 9.8 });
    b.roof(39, 3, 12, roofTile, { x: px, z: pz - 1, y: 17.7 });
  }

  // ── Street furniture: stalls, jars, braziers, statues ─────
  const jar = new THREE.LatheGeometry([[0, 0], [0.08, 0.05], [0.24, 0.35], [0.26, 0.62], [0.1, 0.82], [0.08, 0.98], [0.13, 1.02]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const awnings = [0x9c3b2c, 0xd9c9a0, 0x3f5f7a, 0xb57f2e, 0x5b6e3a].map((c) => flat(c, { side: THREE.DoubleSide }));
  const goods = [0xc8462f, 0xd69b30, 0x6d8c35, 0x8c4a7a, 0xd9b77a].map((c) => flat(c, { roughness: 0.7 }));
  const fruit = new THREE.IcosahedronGeometry(0.11, 1);
  /** A stall whose counter faces +z after rotation by ry. */
  const stall = (x: number, z: number, ry: number, k: number) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx: number, y: number, lz: number): Place => ({ x: x + c * lx + s * lz, y, z: z - s * lx + c * lz, ry });
    b.box(3, 0.9, 1.1, wood, { ...at(0, 0, 0), solid: true });
    b.box(3.2, 0.08, 1.3, wood, at(0, 0.9, 0));
    for (const lx of [-1.6, 1.6]) for (const lz of [-0.9, 0.9]) b.cylinder(0.06, 0.06, lz < 0 ? 2.7 : 2.35, wood, at(lx, 0, lz), 6);
    for (let i = 0; i < 6; i++) b.add(new THREE.PlaneGeometry(0.6, 2.25).rotateX(-Math.PI / 2 + 0.19), awnings[i % 2 ? (k + 1) % 5 : k % 5]!, { ...at(-1.5 + i * 0.6, 2.53, 0) }, true);
    for (let tray = 0; tray < 3; tray++) {
      b.box(0.85, 0.12, 0.85, wood, at(-1 + tray, 0.98, 0));
      for (let i = 0; i < 14; i++) b.add(fruit.clone(), goods[(k + tray) % 5]!, at(-1 + tray + b.rand(-0.3, 0.3), 1.14 + (i > 9 ? 0.14 : 0), b.rand(-0.3, 0.3)), false);
    }
    for (let i = 0; i < 3; i++) b.add(jar.clone(), terracotta, { ...at(-2.1 + i * 0.15, 0, -0.5 + i * 0.5), s: 1.1 });
    b.minimap.push({ type: 'rect', x, z, w: 3, h: 1.4, color: '#b5623f' });
  };
  stall(-44, 17.5, Math.PI, 0);
  stall(-38.5, 17.8, Math.PI, 1);
  stall(-33, 17.2, Math.PI, 2);
  stall(-27.5, 17.6, Math.PI - 0.1, 3);
  stall(-36, -13, 0.15, 4);
  stall(-29.5, -19.5, 0.3, 0);
  b.audio.push({ kind: 'market', position: [-36, 1.5, 15], volume: 0.75, radius: 24 });

  // Honorific statues along the road.
  const figure = (x: number, z: number, ry: number) => {
    b.box(1.3, 0.3, 1.3, travertine, { x, z, solid: true });
    b.box(1, 1.7, 1, marble, { x, z, y: 0.3 });
    b.box(1.25, 0.2, 1.25, travertine, { x, z, y: 2 });
    const c = Math.cos(ry), sn = Math.sin(ry);
    const world = (lx: number, ly: number, lz: number) => new THREE.Vector3(x + c * lx + sn * lz, ly + 2.2, z - sn * lx + c * lz);
    const limb = (p: [number, number, number], q: [number, number, number], r: number, mat: THREE.Material = marble) => {
      const from = world(...p), dir = world(...q).sub(from), len = dir.length();
      const geo = new THREE.CapsuleGeometry(r, len, 3, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
      const mid = from.addScaledVector(dir, len / 2);
      b.add(geo, mat, { x: mid.x, y: mid.y, z: mid.z });
    };
    for (const side of [-1, 1]) limb([side * 0.14, 0.05, side * 0.08], [side * 0.11, 0.95, 0], 0.085); // legs
    b.add(new THREE.CylinderGeometry(0.22, 0.34, 0.95, 9, 1, true), marble, { x, z, y: 3.05, ry }); // toga
    limb([0, 1.15, 0], [0, 1.75, 0], 0.23);
    b.add(new THREE.SphereGeometry(0.17, 14, 10), marble, { x, z, y: 4.46 });
    limb([0.28, 1.8, 0], [0.55, 1.6, 0.25], 0.07);
    limb([0.55, 1.6, 0.25], [0.72, 2.05, 0.5], 0.055); // orator's gesture
    limb([-0.28, 1.8, 0], [-0.34, 1.2, 0.1], 0.07);
    limb([-0.34, 1.2, 0.1], [-0.15, 1.15, 0.35], 0.055);
    limb([-0.3, 1.75, -0.14], [0.1, 0.5, -0.24], 0.11); // fold of cloth down the back
  };
  for (const [x, z, ry] of [[-44, -4, 0], [-52, -4, 0], [-60, -4, 0], [-68, -4, 0], [-52, 12, Math.PI], [-64, 12, Math.PI]] as const) figure(x, z, ry);

  // Braziers that burn at night.
  for (const [x, z] of [[-23.5, -3.5], [-23.5, -14.5], [-10, 4], [-46, 14]] as const) {
    b.cylinder(0.1, 0.22, 1.1, bronze, { x, z, solid: true }, 8);
    b.cylinder(0.45, 0.2, 0.3, bronze, { x, z, y: 1.1 }, 12);
    fire(b, x, 1.45, z, 0.45);
  }
  // Ox cart with travertine for the building site.
  const cart = (x: number, z: number, ry: number) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx: number, y: number, lz: number): Place => ({ x: x + c * lx + s * lz, y, z: z - s * lx + c * lz, ry });
    b.box(1.8, 0.2, 2.8, wood, at(0, 0.75, 0));
    for (const lx of [-1.05, 1.05]) b.add(new THREE.CylinderGeometry(0.7, 0.7, 0.16, 18).rotateZ(Math.PI / 2), wood, at(lx, 0.7, 0));
    b.box(0.12, 0.12, 2.2, wood, at(0, 0.7, 2.3));
    b.box(1.3, 0.8, 1.6, travertine, at(0, 0.95, -0.2));
    b.colliders.push({ kind: 'box', x, z, hx: 1.2, hz: 1.6, rot: ry });
  };
  cart(-28, -30, -0.5);
  // Stacked blocks and brick piles at the works.
  for (const [x, z, m] of [[-12, -34, travertine], [-11.8, -35.6, travertine], [-24, -34, brick], [-34, -33, brick], [-33, -35, travertine]] as const) {
    b.box(1.6, 0.8, 1.1, m, { x, z, ry: b.rand(-0.3, 0.3), solid: true });
    b.box(1.1, 0.6, 0.9, m, { x, z, y: 0.8, ry: b.rand(-0.4, 0.4) });
  }
  jar.dispose();
  fruit.dispose();

  // ── People and animals ────────────────────────────────────
  const cloth = [0xb9452f, 0x8a6a3c, 0x566f8a, 0x6e7c44, 0xd8c7a2, 0x7a4868, 0xc08a3a];
  const tunic = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const c = b.pick(cloth);
    return { path, top: c, bottom: c, skirt: 'short', head: 'hair', headColor: b.pick([0x17100b, 0x3a2414, 0x54341c]), ...extra };
  };
  const toga = (path: [number, number][], extra: Partial<Person> = {}): Person => ({ path, top: 0xf2eee2, bottom: 0xf2eee2, skirt: 'long', head: 'hair', headColor: 0x4a3f37, ...extra });
  const stola = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const c = b.pick([0x8c3f52, 0x3f6070, 0xc29a4a, 0x6a5a86]);
    return { path, top: c, bottom: c, skirt: 'long', head: 'cloth', headColor: b.pick([0xe2d3b0, 0xa4553a, 0xd9c9a0]), ...extra };
  };
  const soldier = (path: [number, number][], extra: Partial<Person> = {}): Person => ({ path, top: 0x8f969c, bottom: 0x9c2f24, skirt: 'short', head: 'helmet', headColor: 0xb59a58, ...extra });
  people(b, [
    // Vendors behind their counters and shoppers in front.
    tunic([[-44, 19]], { activity: 'work', yaw: Math.PI }),
    stola([[-38.5, 19.3]], { activity: 'talk', yaw: Math.PI }),
    tunic([[-33, 18.7]], { activity: 'work', yaw: Math.PI }),
    tunic([[-27.3, 19.1]], { activity: 'idle', yaw: Math.PI }),
    stola([[-38, 16]], { activity: 'talk', yaw: 0 }),
    tunic([[-43.4, 15.8]], { activity: 'idle', yaw: 0.2 }),
    tunic([[-36.2, -14.4]], { activity: 'work', yaw: 0.15 }),
    // A conversation between senators on the Sacred Way.
    toga([[-23, 3.2]], { activity: 'talk', yaw: 1.6 }),
    toga([[-21.6, 3.4]], { activity: 'talk', yaw: -1.6, headColor: 0xc9c4ba }),
    toga([[-45, 2], [-64, 3], [-70, 8], [-46, 5]], { speed: 0.8 }),
    stola([[-32, 12.5], [-44, 12.5], [-50, 6], [-28, 9]], { speed: 0.8 }),
    tunic([[-70, 2], [-48, 1], [-30, -6], [-18, -9], [-6, -8], [-18, -9], [-30, -6], [-48, 1]]),
    tunic([[-25, 14], [-2, 9], [9, 6], [-6, 4]]),
    stola([[10, 8], [12, 23], [4, 27], [-6, 22], [-6, 8]], { speed: 0.7 }),
    tunic([[-48, -16], [-70, -18], [-56, -19]]),
    soldier([[-11, -4], [-11, -22], [-13, -22], [-13, -4]]),
    soldier([[-9.6, -5], [-9.6, -23], [-11.6, -23], [-11.6, -5]]),
    soldier([[6, -14]], { activity: 'idle', yaw: -1.6 }),
    stola([[-51.4, 22]], { activity: 'idle', yaw: 1.57, top: 0xf4f0e6, bottom: 0xf4f0e6, headColor: 0xf4f0e6 }),
    stola([[-50, 16.4]], { activity: 'work', yaw: -0.4, top: 0xf4f0e6, bottom: 0xf4f0e6, headColor: 0xf4f0e6 }),
    // Builders.
    tunic([[-22.6, -41]], { activity: 'work', yaw: 1.57 }),
    tunic([[-15.5, -36]], { activity: 'work', yaw: Math.PI }),
    tunic([[-31, -34]], { activity: 'work', yaw: -0.6 }),
    tunic([[-14, -31], [-22, -31], [-24, -26], [-19, -27]]),
    tunic([[4, -10]], { activity: 'sit', yaw: -1.2 }),
    ...Array.from({ length: b.count(18) }, () => {
      const cx = b.rand(-6, 12), cz = b.rand(-24, 4);
      const make = b.pick([tunic, tunic, toga, stola]);
      return make([[cx, cz], [cx + b.rand(-4, 3), cz + b.rand(-8, 8)], [cx + b.rand(-6, 2), cz + b.rand(-6, 6)]], { speed: b.rand(0.7, 1.2) });
    }),
  ]);
  b.box(1.4, 0.42, 0.7, travertine, { x: 4, z: -10, ry: -1.2, solid: true });
  beast(b, { path: [[-30, -24], [-52, -14], [-62, 4], [-34, -2], [-24, -23]], length: 2.7, color: 0xb8a68c, speed: 0.55, neck: 0.14, tail: 0.3 });
  beast(b, { path: [[-20, 24], [-4, 30], [-28, 32]], length: 1.8, color: 0x77685a, speed: 0.6, neck: 0.14, tail: 0.2 });
  flock(b, 34, [20, 34, -8], 44, 0x4a4a55, 0.45);
  flock(b, 12, [-44, 17, 8], 16, 0x6c6c76, 0.35);

  // ── Planting and air ──────────────────────────────────────
  stonePine(b, [[-10, 34], [2, 36], [-22, 37], [-68, 34], [-48, 36], [-4, -52], [8, -46], [2, -62], [-50, -50], [-64, -46], [-76, -52], [-40, -64], [-88, 26], [-90, -18], [14, 46], [28, 52], [-12, 52], [36, -92], [-90, -60], [-30, 74]].map(([x, z]) => ({ x: x!, z: z! })));
  plant(b, 'cypress', [{ x: -73, z: 26 }, { x: -73, z: 16 }, { x: -50, z: 30 }, { x: -66, z: 30 }, { x: -74, z: -14 }, { x: -76, z: -40 }, { x: -46, z: -40 }, { x: -52, z: -44 }], { solid: true, scale: [0.9, 1.3] });
  plant(b, 'grass', b.scatter(b.count(320), [-76, 14, 24, 56], (x, z) => !paved(x, z) && !road(x, z)), { scale: [0.6, 1.2] });
  plant(b, 'grass', b.scatter(b.count(160), [-76, 0, -70, -36], (x, z) => !paved(x, z) && Math.hypot(x + 27, z + 46) > 22), { scale: [0.6, 1.2] });
  plant(b, 'shrub', b.scatter(b.count(40), [-72, 6, 30, 52], (x, z) => !paved(x, z)), { scale: [0.6, 1.1] });
  emitter(b, { count: 320, area: [60, 7, 60], position: [-26, 3, 0], velocity: [0.35, 0.03, 0.1], color: 0xffe2b0, size: 0.028, opacity: 0.4, drift: 0.5 });
  // A sacrificial glow by the colossus at night.
  b.box(1.4, 1, 1.4, travertine, { x: -9.5, z: -31, solid: true });
  b.box(0.8, 0.12, 0.8, glow(0xff8a30, 1.6), { x: -9.5, z: -31, y: 1 });

  b.audio.push(
    { kind: 'crowd', volume: 0.22 }, { kind: 'crowd', position: [20, 6, -4], volume: 0.75, radius: 46 },
    { kind: 'wind', volume: 0.2 }, { kind: 'birds', position: [-62, 8, 30], volume: 0.45, radius: 28 },
    { kind: 'traffic', position: [-44, 1, -2], volume: 0.3, radius: 26 }, { kind: 'machinery', position: [-26, 3, -40], volume: 0.35, radius: 20 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'colosseum', title: 'The Flavian Amphitheatre', position: [13.5, 1.3, -4], status: 'evidence', radius: 5,
    body: 'Opened by Titus in 80 CE with a hundred days of games, it is now twenty years old. Three storeys of arches carry half-columns in Tuscan, Ionic and Corinthian order beneath a tall attic. It seated roughly 50,000. Romans did not yet call it the Colosseum; the name came in the Middle Ages, from the colossal statue nearby.',
    note: 'The building survives in part. The statues and gilded shields follow ancient coin images and are reconstructed. The outline is true to size, but the rest of the city is compressed around it. Capacity is an estimate; some put it well above 50,000.', sources: [SUETONIUS, DIO, COLOSSEO] });
  b.poi({ id: 'colossus', title: 'The colossus of the Sun', position: [-9, 1.3, -26], status: 'reconstruction', radius: 4.5,
    body: 'Nero had a bronze giant more than 30 m tall made for the entrance of his Golden House. After his death Vespasian had it rededicated to the Sun, with a crown of rays. Hadrian later moved it beside the amphitheatre using, it is said, 24 elephants; in 100 CE it has not moved yet.',
    note: 'Nothing of the statue survives. Its pose, gilding and exact spot are reconstructed from writers, coins and gems.', sources: [PLINY_COL, { title: 'Historia Augusta, Life of Hadrian 19' }] });
  b.poi({ id: 'titus', title: 'The Arch of Titus', position: [-13, 1.3, -9], status: 'evidence', radius: 4,
    body: 'Set up after the death of Titus, this arch celebrates his capture of Jerusalem. Inside the passage, one relief shows the triumphal procession carrying the Temple menorah and silver trumpets; the one opposite shows Titus in his four-horse chariot. For Jews the arch records a catastrophe.',
    note: 'The arch still stands, much restored in 1821. The reliefs here are simplified paintings, and the bronze chariot group on top is inferred. Traces of yellow paint were detected on the menorah.', sources: [UNESCO, COLOSSEO] });
  b.poi({ id: 'sudans', title: 'The Meta Sudans', position: [-3.5, 1.3, 13], status: 'reconstruction', radius: 4,
    body: 'This tall cone in a round basin was a Flavian fountain. Its name means the sweating turning-post: water seeped down the cone like a racetrack marker that sweats. It stood where several city districts met.',
    note: 'Its concrete core survived until 1936 and the foundations have been excavated. The finish, ball on top and water flow are reconstructed from coins.', sources: [COLOSSEO] });
  b.poi({ id: 'vesta', title: 'The fire of Vesta', position: [-47.5, 1.3, 20], status: 'reconstruction', radius: 4,
    body: 'Six Vestal priestesses tended a flame in this round temple. If it went out, it was taken as a grave danger to Rome. Vestals served for thirty years under a vow of chastity and held privileges other Roman women did not.',
    note: 'The columns standing today are a partial re-erection, begun in 1929, of a later rebuilding after the fire of 191 CE. The form of the temple in 100 CE is inferred from coins and reliefs.', sources: [PLUTARCH, UNESCO] });
  b.poi({ id: 'basilica', title: 'Basilica Aemilia', position: [-59, 1.3, -20.5], status: 'reconstruction', radius: 4.5,
    body: 'A basilica was a great roofed hall for law, banking and business, with shops along its front. Pliny counted this one, rebuilt by the family of Aemilius Paullus, among the most beautiful buildings in the world.',
    note: 'Only the lower courses and fragments survive. The two arcaded storeys and roof here are a simplified reconstruction.', sources: [PLINY_BAS] });
  b.poi({ id: 'works', title: 'Trajan’s builders', position: [-17, 1.3, -35.5], status: 'reconstruction', radius: 4.5,
    body: 'The great brick-faced complex now called Trajan’s Market is rising against the Quirinal hill. Its concrete vaults allow shops and halls to be stacked in curving tiers. A treadwheel crane, turned by men walking inside it, lifts stone.',
    note: 'The exact building dates are debated; brick stamps suggest work may have begun under Domitian. The stage of construction shown is invented. The crane follows a relief from the Haterii tomb.', sources: [HATERII, UNESCO] });
  b.poi({ id: 'aqueduct', title: 'Water on arches', position: [-10, 1.3, 38], status: 'evidence', radius: 5,
    body: 'Nine aqueducts serve Rome. The arches of the Claudian system bring water in from springs far up the Anio valley, falling gently the whole way. Sextus Julius Frontinus, appointed water commissioner in 97, has just written a book about managing them.',
    note: 'The line, height and position of the arcade here are arranged for the view.', sources: [FRONTINUS] });
  b.poi({ id: 'market', title: 'A street market', position: [-36, 1.3, 14.5], status: 'reconstruction',
    body: 'Stalls sold vegetables, fruit, oil and cooked food; many Romans in crowded apartment blocks had little means to cook. Amphorae carried oil, wine and fish sauce from across the empire.',
    note: 'These stalls, their goods and their owners are invented.', sources: [UNESCO] });

  b.collectible({ id: 'velarium', title: 'Sails over the arena', position: [13, 1, 30], status: 'evidence', fact: 'A huge awning could shade the amphitheatre’s seats. It hung from masts set in stone brackets round the top, and was worked by sailors from the fleet at Misenum.' });
  b.collectible({ id: 'concrete', title: 'Concrete that set wet', position: [-36, 1, -33], status: 'evidence', fact: 'Roman concrete mixed lime with volcanic ash, which lets it harden even under water and made vast vaults possible.' });
  b.collectible({ id: 'numerals', title: 'Numbered gates', position: [14, 1, -26], status: 'evidence', fact: 'The amphitheatre’s public arches carry carved Roman numerals. They most likely matched marks on spectators’ tokens, though no such ticket survives to prove it.' });
  b.collectible({ id: 'milestone', title: 'No wheels by day', position: [-46, 1, 6], status: 'evidence', fact: 'A law attributed to Julius Caesar kept most carts out of the city in daytime. Building materials for public works were an exception.' });
  b.collectible({ id: 'timber', title: 'Trajan the emperor', position: [-70, 1, -12], status: 'evidence', fact: 'Trajan, born in Spain, became emperor in 98. He is often called the first provincial emperor: Claudius was born in Gaul, but to Rome’s ruling family, while Trajan’s family had settled in Spain.' });
  b.collectible({ id: 'sacra', title: 'The Sacred Way', position: [-55, 1, 6], status: 'evidence', fact: 'Triumphal processions followed the Sacra Via up to the Capitol, past the oldest shrines of the city.' });

  return b.finish();
}
