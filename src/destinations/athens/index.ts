/**
 * Athens, c. 450 BCE: the Agora, thirty years after the Persian sack, with the ruined Acropolis
 * to the south-east. North is -z. The Parthenon (begun 447) is deliberately absent.
 */
import * as THREE from 'three';
import { WorldBuilder, type Place } from '../../kit/builder';
import { building, column } from '../../kit/architecture';
import { beast, flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm, rng, smoothstep } from '../../kit/math';
import { emitter, fire } from '../../kit/particles';
import { people, type Person } from '../../kit/people';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import type { BuildContext, Source, World } from '../../core/types';
import { outcrop, paintedPanel, stillWater } from './parts';

const AGORA: Source = { title: 'ASCSA Athenian Agora Excavations', url: 'https://www.agathe.gr/' };
const UNESCO: Source = { title: 'UNESCO: Acropolis, Athens', url: 'https://whc.unesco.org/en/list/404/' };
const HERODOTUS: Source = { title: 'Herodotus, Histories 8.53' };
const PAUSANIAS_STOA: Source = { title: 'Pausanias, Description of Greece 1.15' };
const PAUSANIAS_ACR: Source = { title: 'Pausanias, Description of Greece 1.28' };
const THUCYDIDES: Source = { title: 'Thucydides 6.54' };
const ARISTOTLE: Source = { title: 'Aristotle, Constitution of the Athenians 43–44' };
const DIOGENES: Source = { title: 'Diogenes Laertius, Lives of the Philosophers 2.5' };

/** Centre line of the Panathenaic Way, running from the north-west gate up toward the Acropolis. */
const wayX = (z: number) => -10 + (z + 22) * 0.45;

const height = (x: number, z: number) => {
  // Flat in the square; Kolonos hill to the west and mountains far off.
  const kolonos = smoothstep(46, 68, -x) * (1 - smoothstep(20, 60, Math.abs(z))) * (7 + fbm(x * 0.08, z * 0.08) * 3);
  const far = smoothstep(130, 270, Math.hypot(x, z - 30)) * (10 + fbm(x * 0.012, z * 0.012) * 46);
  return kolonos + far;
};

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 450);
  const size = ctx.quality.textureSize;

  const limestone = pbr('blocks', size, { color: 0xe6d6b4, worldScale: 0.3 });
  const poros = pbr('blocks', size, { color: 0xcbb089, worldScale: 0.22 });
  const rock = pbr('stone', size, { color: 0xd6bd98, worldScale: 0.075 });
  const scree = pbr('ground', size, { color: 0x99895e, worldScale: 0.14 });
  const marble = pbr('plaster', size, { color: 0xf1ece0, worldScale: 0.25, roughness: 0.5 });
  const mud = pbr('plaster', size, { color: 0xd4ab7c, worldScale: 0.3 });
  const white = pbr('plaster', size, { color: 0xeee2c8, worldScale: 0.3 });
  const tile = pbr('tile', size, { color: 0xc25f37, worldScale: 0.45 });
  const wood = pbr('wood', size, { color: 0x86603a, worldScale: 0.6 });
  const gravel = pbr('ground', size, { color: 0xbcb09a, worldScale: 0.45 });
  const paint = flat(0x9c3d28);
  const blue = flat(0x2e5575);
  const bronze = flat(0xa87a38, { metalness: 0.95, roughness: 0.34 });
  const soot = flat(0x4a3a2e, { roughness: 1 });
  const dark = flat(0x21160f, { roughness: 1 });
  const clay = flat(0xb65a30, { roughness: 0.45 });
  const black = flat(0x1a1311, { roughness: 0.3 });

  b.bounds = { minX: -40, maxX: 34, minZ: -39, maxZ: 34 };
  b.spawn = { x: -10, z: -22, yaw: -2.72 };
  b.portal = [-13, 0, -29];
  b.weather = ['clear', 'cloudy', 'rain', 'dust'];
  b.startHour = 16.2;
  b.grade = { tint: [1.04, 1, 0.94], saturation: 1.1, contrast: 1.07, vignette: 0.28, bloom: 0.28 };
  b.skyKeys = [
    { t: 0, zenith: 0x09163a, horizon: 0x243a6a, ground: 0x221c14, sun: 0xb8ceff, sunIntensity: 1.4, hemi: 1.7, fog: 0x1a2746, fogDensity: 0.0018, exposure: 1.55 },
    { t: 5.5, zenith: 0x2b4a86, horizon: 0xf0a47c, ground: 0x49372a, sun: 0xffad78, sunIntensity: 1.3, hemi: 0.65, fog: 0xbd9288, fogDensity: 0.0022 },
    { t: 8, zenith: 0x2f78cf, horizon: 0xdfe6ea, ground: 0x8a7250, sun: 0xfff2d8, sunIntensity: 2.6, hemi: 0.8, fog: 0xd3dbe0, fogDensity: 0.0014, exposure: 0.93 },
    { t: 12, zenith: 0x1f66cc, horizon: 0xc4dcf2, ground: 0x9c855c, sun: 0xfffbf0, sunIntensity: 3, hemi: 0.85, fog: 0xc3d6e8, fogDensity: 0.0011, exposure: 0.85 },
    { t: 16.5, zenith: 0x3369b2, horizon: 0xf2d4a0, ground: 0x7e603e, sun: 0xffd08a, sunIntensity: 2.9, hemi: 0.75, fog: 0xd6bd98, fogDensity: 0.0014, exposure: 0.93 },
    { t: 18, zenith: 0x38528c, horizon: 0xf79c58, ground: 0x62422e, sun: 0xff9e54, sunIntensity: 2.3, hemi: 0.65, fog: 0xcd8f6a, fogDensity: 0.0018, exposure: 1.2 },
    { t: 19.5, zenith: 0x151f47, horizon: 0x7d4868, ground: 0x261b18, sun: 0xff7c5c, sunIntensity: 1, hemi: 1.3, fog: 0x3e2f4c, fogDensity: 0.002, exposure: 1.4 },
  ];

  // ── Ground ────────────────────────────────────────────────
  const earth = new THREE.Color(0xd6bb8a), grass = new THREE.Color(0x7c8246), bare = new THREE.Color(0xb59e7a), tmp = new THREE.Color();
  const square = (x: number, z: number) => x > -40 && x < 34 && z > -40 && z < 34;
  terrain(b, {
    size: 640, height, texture: 'ground', texelScale: 0.19,
    color: (x, z, h) => {
      tmp.copy(earth).lerp(grass, smoothstep(0.46, 0.64, fbm(x * 0.055, z * 0.055)) * (square(x, z) ? 0.25 : 1));
      return (h > 3 ? tmp.lerp(bare, smoothstep(0.4, 0.6, fbm(x * 0.03, z * 0.03))) : tmp).getHex();
    },
  });
  b.surfaceAt = (x, z) => (square(x, z) ? 'sand' : 'grass');
  // Panathenaic Way: packed gravel between stone drains.
  for (let z = -52; z < 40; z += 2) {
    const ry = Math.atan(0.45), x = wayX(z + 1);
    b.add(new THREE.PlaneGeometry(5.4, 2.3).rotateX(-Math.PI / 2), gravel, { x, z: z + 1, y: 0.02 + (z % 4 ? 0.002 : 0), ry }, false);
    for (const s of [-1, 1]) b.box(0.28, 0.07, 2.26, limestone, { x: x + s * 3, z: z + 1, ry });
  }
  b.minimap.push({ type: 'line', x: wayX(-40), z: -40, x2: wayX(34), z2: 34, color: '#c8b48a' });

  stoaPoikile(12, -35);
  royalStoa(-35, -17);
  tholos(-26, 13);
  oldCouncilHouse(-33, 28);
  altar(7, -5);
  tyrannicides(-1, 9);
  fountainHouse(25, 24);
  potter(-31, -32);
  sculptorYard(-2, 28);
  acropolis(38, 77);
  town();

  // ── Stoa Poikile: the Painted Stoa ────────────────────────
  function stoaPoikile(x: number, z: number): void {
    const W = 36, n = 13, step = W / (n - 1);
    b.box(W + 2.4, 0.04, 8.6, limestone, { x, z: z + 0.1 });
    b.box(W + 2, 6.5, 0.6, white, { x, z: z - 3.6, solid: true });
    for (const s of [-1, 1]) b.box(0.6, 6.5, 7, white, { x: x + s * (W / 2 + 0.7), z: z - 0.4, solid: true });
    b.box(W + 1.9, 0.9, 0.08, paint, { x, z: z - 3.27 });
    const grounds = ['#d9b77e', '#c9a46c', '#e0c38c', '#cdae7a'];
    for (let i = 0; i < 4; i++) {
      const px = x - 13.5 + i * 9;
      b.add(new THREE.PlaneGeometry(8.2, 3.1), paintedPanel(b, grounds[i]!), { x: px, z: z - 3.27, y: 2.75 }, false);
      b.box(8.5, 0.14, 0.12, wood, { x: px, z: z - 3.25, y: 1.06 });
      b.box(8.5, 0.14, 0.12, wood, { x: px, z: z - 3.25, y: 4.3 });
    }
    for (let i = 0; i < n; i++) column(b, x - W / 2 + i * step, z + 3.6, 0, { height: 5.2, radius: 0.42, material: limestone });
    for (let i = 1; i < 6; i++) column(b, x - W / 2 + i * 6, z - 0.2, 0, { height: 6.3, radius: 0.28, material: marble, style: 'ionic' });
    b.box(W + 1.6, 0.6, 1, limestone, { x, z: z + 3.6, y: 5.2 });
    for (let i = 0; i < 37; i++) { // triglyph frieze
      const tx = x - 18 + i;
      if (i % 2 === 0) b.box(0.42, 0.62, 0.12, blue, { x: tx, z: z + 4.12, y: 5.8 });
    }
    b.box(W + 1.6, 0.62, 0.95, marble, { x, z: z + 3.6, y: 5.8 });
    b.box(W + 2, 0.22, 1.3, paint, { x, z: z + 3.65, y: 6.42 });
    b.roof(W + 2.2, 2.2, 9.6, tile, { x, z: z - 0.1, y: 6.5 });
    for (let i = 0; i <= 24; i++) b.add(new THREE.ConeGeometry(0.2, 0.55, 5), clay, { x: x - 18 + i * 1.5, z: z + 4.7, y: 6.85 });
    b.box(W - 6, 0.45, 0.8, limestone, { x, z: z - 2.7, solid: true });
    for (const s of [-9, 9]) { // bronze braziers for evening talk
      b.cylinder(0.08, 0.2, 1, bronze, { x: x + s, z: z + 1.4, solid: true }, 8);
      b.cylinder(0.36, 0.16, 0.24, bronze, { x: x + s, z: z + 1.4, y: 1 }, 10);
      fire(b, x + s, 1.3, z + 1.4, 0.8);
    }
    b.minimap.push({ type: 'rect', x, z, w: W, h: 8, color: '#d8a878' });
  }

  // ── Royal Stoa and herms ──────────────────────────────────
  function royalStoa(x: number, z: number): void {
    b.box(0.6, 4, 16, poros, { x: x - 2.6, z, solid: true });
    for (const s of [-1, 1]) b.box(5.6, 4, 0.6, poros, { x, z: z + s * 8, solid: true });
    for (let i = 0; i < 7; i++) column(b, x + 2.4, z - 6.6 + i * 2.2, 0, { height: 3.8, radius: 0.3, material: limestone });
    b.box(0.8, 0.55, 16.6, limestone, { x: x + 2.4, z, y: 3.8 });
    b.roof(17.4, 1.5, 7, tile, { x, z, y: 4.35, ry: Math.PI / 2 });
    b.minimap.push({ type: 'rect', x, z, w: 6, h: 16, color: '#c99a6c' });
    for (let i = 0; i < 5; i++) herm(x + 6, z - 6 + i * 3, Math.PI / 2);
  }
  function herm(x: number, z: number, ry: number): void {
    b.box(0.36, 1.5, 0.3, marble, { x, z, ry, solid: true });
    b.box(0.9, 0.16, 0.16, marble, { x, z, y: 1.22, ry });
    b.add(new THREE.SphereGeometry(0.19, 14, 10), marble, { x, z, y: 1.7 });
    b.add(new THREE.ConeGeometry(0.15, 0.34, 8), marble, { x: x + Math.sin(ry) * 0.12, z: z + Math.cos(ry) * 0.12, y: 1.49, rx: Math.PI });
  }

  // ── Tholos: the round house of the presidents ─────────────
  function tholos(x: number, z: number): void {
    const R = 8, gap = 0.34;
    b.cylinder(R + 0.5, R + 0.6, 0.35, poros, { x, z }, 48);
    const wall = (r: number, y: number, h: number, mat: THREE.Material, door: boolean) =>
      b.add(new THREE.CylinderGeometry(r, r, h, 48, 1, true, door ? Math.PI / 2 + gap / 2 : 0, door ? Math.PI * 2 - gap : Math.PI * 2), mat, { x, z, y: y + h / 2 });
    wall(R, 0.35, 3.4, mud, true);
    wall(R + 0.04, 0.35, 0.9, limestone, true);
    wall(R + 0.05, 3.75, 0.5, paint, false);
    wall(R, 4.25, 0.5, white, false);
    b.add(new THREE.PlaneGeometry(2.6, 3.4), dark, { x: x + R - 0.35, z, y: 2.05, ry: Math.PI / 2 }, false);
    for (const s of [-1.35, 1.35]) b.box(0.35, 3.45, 0.35, wood, { x: x + R - 0.1, z: z + s, y: 0.35 });
    b.box(0.45, 0.35, 3.1, wood, { x: x + R - 0.1, z, y: 3.8 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.22;
      if (Math.abs(Math.sin(a) - 1) < 0.15) continue;
      b.box(0.7, 0.9, 0.12, dark, { x: x + Math.sin(a) * (R + 0.02), z: z + Math.cos(a) * (R + 0.02), y: 2.2, ry: a });
    }
    b.add(new THREE.ConeGeometry(R + 1, 4, 48, 1, true), tile, { x, z, y: 6.75 });
    b.add(new THREE.RingGeometry(R - 0.1, R + 1, 48).rotateX(Math.PI / 2), wood, { x, z, y: 4.76 }, false); // eaves seen from below
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      b.add(new THREE.ConeGeometry(0.14, 0.3, 5), clay, { x: x + Math.sin(a) * (R + 0.95), z: z + Math.cos(a) * (R + 0.95), y: 4.85 });
    }
    b.add(new THREE.SphereGeometry(0.45, 16, 10), clay, { x, z, y: 8.8 });
    b.colliders.push({ kind: 'circle', x, z, r: R + 0.6 });
    b.minimap.push({ type: 'circle', x, z, r: R, color: '#d8946a' });
    // The hearth smoke: a fire was kept for the presidents on duty.
    emitter(b, { count: 30, area: [1, 6, 1], position: [x, 9, z], color: 0x8d857c, size: 0.8, opacity: 0.28, plume: true, velocity: [0.3, 0, 0.1] });
  }

  function oldCouncilHouse(x: number, z: number): void {
    building(b, { x, z, w: 12, d: 9, h: 5, wall: poros, trim: wood, roof: { kind: 'hip', material: tile, height: 2.2 }, windows: { floors: 1, spacing: 2.8, width: 0.6, height: 0.8, frame: wood }, door: true });
  }

  // ── Altar of the Twelve Gods ──────────────────────────────
  function altar(x: number, z: number): void {
    const half = 4.2;
    b.box(half * 2 + 0.6, 0.04, half * 2 + 0.6, limestone, { x, z });
    const fence = (cx: number, cz: number, w: number, d: number) => {
      b.box(w, 0.2, d, poros, { x: cx, z: cz, solid: true });
      const along = w > d, len = along ? w : d;
      for (let t = -len / 2 + 0.15; t <= len / 2; t += 1.05) b.box(0.22, 0.95, 0.22, marble, { x: cx + (along ? t : 0), z: cz + (along ? 0 : t), y: 0.2 });
      b.box(along ? w : 0.3, 0.16, along ? 0.3 : d, marble, { x: cx, z: cz, y: 1.15 });
    };
    fence(x, z - half, half * 2, 0.4);
    fence(x + half, z, 0.4, half * 2);
    fence(x, z + half, half * 2, 0.4);
    for (const s of [-1, 1]) fence(x - half, z + s * 2.85, 0.4, 2.7); // entrance faces the Way
    b.box(2.6, 0.35, 1.8, poros, { x, z, solid: true });
    b.box(2.1, 0.9, 1.3, marble, { x, z, y: 0.35 });
    b.box(2.4, 0.2, 1.6, marble, { x, z, y: 1.25 });
    for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.17, 0.17, 1.6, 10), marble, { x: x + s * 1.05, z, y: 1.6, rx: Math.PI / 2 });
    fire(b, x, 1.55, z, 0.45);
    b.minimap.push({ type: 'rect', x, z, w: half * 2, h: half * 2, color: '#efe6d2' });
  }

  // ── Bronze statues ────────────────────────────────────────
  function tyrannicides(x: number, z: number): void {
    b.box(3.4, 0.35, 2.2, poros, { x, z, solid: true });
    b.box(2.9, 1.1, 1.7, marble, { x, z, y: 0.35 });
    const limb = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number) => {
      const from = new THREE.Vector3(ax, ay, az), dir = new THREE.Vector3(bx, by, bz).sub(from), len = dir.length();
      const g = new THREE.CapsuleGeometry(r, len, 4, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
      const mid = from.addScaledVector(dir, len / 2);
      b.add(g, bronze, { x: x + mid.x, y: 1.45 + mid.y, z: z + mid.z });
    };
    // Both stride north, toward anyone coming down the Way.
    for (const [ox, raised] of [[-0.65, true], [0.7, false]] as const) {
      limb(ox - 0.12, 0.95, 0, ox - 0.2, 0.05, -0.6, 0.11);
      limb(ox + 0.12, 0.95, 0, ox + 0.22, 0.05, 0.5, 0.11);
      limb(ox, 1.0, 0, ox, 1.55, -0.1, 0.22);
      b.add(new THREE.SphereGeometry(0.17, 16, 12), bronze, { x: x + ox, z: z - 0.14, y: 3.45 });
      if (raised) { // Harmodius: sword swung back over his head
        limb(ox - 0.25, 1.62, -0.1, ox - 0.35, 2.2, 0, 0.075);
        limb(ox - 0.35, 2.2, 0, ox - 0.1, 2.4, 0.3, 0.065);
        limb(ox - 0.1, 2.4, 0.3, ox + 0.2, 2.45, 0.85, 0.028);
        limb(ox + 0.25, 1.6, -0.1, ox + 0.45, 1.05, -0.35, 0.075);
      } else { // Aristogeiton: cloak over the outstretched arm
        limb(ox + 0.25, 1.62, -0.1, ox + 0.45, 1.55, -0.85, 0.075);
        b.box(0.04, 0.8, 0.5, bronze, { x: x + ox + 0.45, z: z - 0.65, y: 2.15 });
        limb(ox - 0.25, 1.6, -0.1, ox - 0.4, 1.0, 0.25, 0.075);
        limb(ox - 0.4, 1.0, 0.25, ox - 0.45, 1.05, -0.35, 0.028);
      }
    }
    b.minimap.push({ type: 'circle', x, z, r: 1.8, color: '#c9973f' });
  }

  // ── South-east fountain house ─────────────────────────────
  function fountainHouse(x: number, z: number): void {
    b.box(10, 4, 0.6, poros, { x, z: z + 3, solid: true });
    for (const s of [-1, 1]) b.box(0.6, 4, 6, poros, { x: x + s * 4.7, z, solid: true });
    for (const s of [-1.6, 1.6]) column(b, x + s, z - 2.8, 0, { height: 3.8, radius: 0.3, material: limestone });
    b.box(10, 0.45, 0.8, limestone, { x, z: z - 2.8, y: 3.8 });
    b.roof(10.6, 1.6, 7.4, tile, { x, z, y: 4.25 });
    b.box(8.8, 0.8, 0.35, limestone, { x, z: z - 0.4, solid: true });
    b.box(8.8, 0.3, 3, dark, { x, z: z + 1.2 });
    stillWater(b, x, 0.66, z + 1.2, 8.8, 3);
    for (const s of [-2.6, 0, 2.6]) {
      b.add(new THREE.SphereGeometry(0.28, 12, 10), marble, { x: x + s, z: z + 2.62, y: 1.9 });
      b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8), bronze, { x: x + s, z: z + 2.38, y: 1.82, rx: Math.PI / 2 });
      emitter(b, { count: 40, area: [0.07, 1.15, 0.07], position: [x + s, 1.25, z + 2.2], velocity: [0, -2.2, 0], color: 0xd4f0ff, size: 0.05, opacity: 0.8, drift: 0.01 });
    }
    b.colliders.push({ kind: 'box', x, z: z + 1.3, hx: 4.6, hz: 1.8 });
    b.audio.push({ kind: 'water', position: [x, 1.2, z], volume: 0.9, radius: 20 });
    b.minimap.push({ type: 'rect', x, z, w: 10, h: 6, color: '#5a93a0' });
  }

  // ── Pottery, painted vases, the kiln ──────────────────────
  function vase(x: number, y: number, z: number, s: number): void {
    const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([a, c]) => new THREE.Vector2(a, c)), 14);
    b.add(lathe([[0, 0], [0.11, 0.02], [0.08, 0.08], [0.24, 0.3], [0.27, 0.46]]), black, { x, y, z, s });
    b.add(lathe([[0.27, 0.46], [0.24, 0.6]]), clay, { x, y, z, s });
    b.add(lathe([[0.24, 0.6], [0.09, 0.72], [0.08, 0.86], [0.14, 0.9]]), black, { x, y, z, s });
    for (const side of [-1, 1]) b.add(new THREE.TorusGeometry(0.1, 0.022, 5, 10, Math.PI), black, { x: x + side * 0.19 * s, y: y + 0.68 * s, z, rz: -side * Math.PI / 2, s });
  }
  function potter(x: number, z: number): void {
    b.cylinder(1.35, 1.55, 1.2, mud, { x: x - 4, z, solid: true }, 20);
    b.add(new THREE.SphereGeometry(1.35, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mud, { x: x - 4, z, y: 1.2 });
    b.cylinder(0.3, 0.4, 0.5, mud, { x: x - 4, z, y: 2.4 });
    b.box(0.7, 0.6, 0.2, dark, { x: x - 4, z: z + 1.45 });
    fire(b, x - 4, 0.15, z + 1.7, 0.5);
    emitter(b, { count: 36, area: [1, 7, 1], position: [x - 4, 2.9, z], color: 0x6d655e, size: 0.8, opacity: 0.35, plume: true, velocity: [0.25, 0, 0.1] });
    for (let i = 0; i < 3; i++) {
      b.box(4, 0.08, 0.6, wood, { x: x + 2, z: z - 2.6, y: 0.5 + i * 0.8 });
      for (let k = 0; k < 6; k++) vase(x + 0.4 + k * 0.65, 0.58 + i * 0.8, z - 2.6, b.rand(0.5, 0.7));
    }
    for (const s of [0, 4]) b.box(0.12, 2.6, 0.6, wood, { x: x + s, z: z - 2.6 });
    b.colliders.push({ kind: 'box', x: x + 2, z: z - 2.6, hx: 2.1, hz: 0.4 });
    for (const [px, pz] of [[-1, 2], [0, 2.6], [5, -0.5], [4.6, 0.4]] as const) vase(x + px, 0, z + pz, b.rand(0.8, 1.15));
    // The wheel, spun by an assistant.
    b.cylinder(0.18, 0.3, 0.55, wood, { x: x + 2, z: z + 0.6, solid: true });
    const wheel = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 24), wood);
    const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.22, 0.2], [0.14, 0.36], [0.19, 0.46]].map(([a, c]) => new THREE.Vector2(a, c)), 16), flat(0x93603f, { roughness: 0.3, side: THREE.DoubleSide }));
    pot.position.y = 0.05;
    const nub = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), clay);
    nub.position.set(0.4, 0.08, 0);
    wheel.add(disc, pot, nub);
    wheel.position.set(x + 2, 0.6, z + 0.6);
    b.object(wheel);
    b.onUpdate((dt) => { wheel.rotation.y += dt * 4; });
    // Sun shade.
    for (const [px, pz] of [[0.3, -0.6], [4, -0.6], [0.3, 2], [4, 2]] as const) b.cylinder(0.07, 0.07, 2.4, wood, { x: x + px, z: z + pz }, 6);
    b.add(new THREE.PlaneGeometry(4, 3), flat(0xb99a66, { side: THREE.DoubleSide }), { x: x + 2.15, z: z + 0.7, y: 2.42, rx: -Math.PI / 2 });
    b.audio.push({ kind: 'machinery', position: [x + 2, 1, z + 0.6], volume: 0.25, radius: 10 });
    b.minimap.push({ type: 'rect', x: x - 1, z, w: 9, h: 5, color: '#a96a46' });
  }

  function sculptorYard(x: number, z: number): void {
    for (const [px, pz, w, h] of [[-2.2, 1.2, 1.4, 0.9], [2.4, 1.6, 1.1, 1.3], [2.8, -0.8, 1.6, 0.6], [-2.8, -1, 0.8, 0.5]] as const) {
      b.box(w, h, 0.9, marble, { x: x + px, z: z + pz, ry: b.rand(-0.5, 0.5), solid: true });
    }
    // A half-finished standing figure on its block.
    b.box(0.8, 0.5, 0.8, poros, { x, z: z + 1.6, solid: true });
    b.cylinder(0.2, 0.34, 1.3, marble, { x, z: z + 1.6, y: 0.5 }, 9);
    b.box(0.55, 0.62, 0.3, marble, { x, z: z + 1.6, y: 1.8, ry: 0.3 });
    b.add(new THREE.SphereGeometry(0.2, 8, 6), marble, { x, z: z + 1.6, y: 2.64 });
    emitter(b, { count: 60, area: [2.2, 1.6, 2.2], position: [x, 1, z + 0.8], velocity: [0.1, -0.1, 0], color: 0xfff4e0, size: 0.025, opacity: 0.6, drift: 0.2 });
    b.minimap.push({ type: 'rect', x, z: z + 1, w: 7, h: 4, color: '#dcd6c8' });
  }

  // ── The Acropolis, still in ruins ─────────────────────────
  function acropolis(cx: number, cz: number): void {
    const RY = 0.7, TOP = 30, cos = Math.cos(RY), sin = Math.sin(RY);
    const world = (lx: number, lz: number) => ({ x: cx + cos * lx + sin * lz, z: cz - sin * lx + cos * lz });
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, lx: number, y: number, lz: number, extra: Place = {}) =>
      b.add(geo, mat, { ...extra, ...world(lx, lz), y, ry: RY + (extra.ry ?? 0) });
    const rockShape = outcrop(rng(450), 48, 24, [[-1, 1.5], [7, 1.2], [12, 1.1], [17, 1.09], [22, 1.02], [26, 1.04], [TOP, 1]], 58);
    put(rockShape.scree, scree, 0, 0, 0);
    put(rockShape.cliff, rock, 0, 0, 0);
    put(rockShape.top, scree, 0, 0, 0);

    // Circuit wall on the rim. The north side carries stones of the burned temples.
    let drums = 0;
    rockShape.rim.forEach((p, i) => {
      const q = rockShape.rim[(i + 1) % rockShape.rim.length]!;
      const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, len = Math.hypot(q.x - p.x, q.z - p.z);
      const ry = Math.atan2(-(q.z - p.z), q.x - p.x);
      let nx = Math.sin(ry), nz = Math.cos(ry);
      if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
      const h = mz < 0 ? 4.6 : 3.6 + b.rand(-0.8, 0.6);
      put(new THREE.BoxGeometry(len + 0.5, h + 2, 2.2), poros, mx - nx * 0.8, TOP - 2 + (h + 2) / 2, mz - nz * 0.8, { ry });
      if (mz >= 0) return;
      const out = Math.atan2(nx, nz);
      if (mx > -26 && mx < 8 && drums < 16) {
        // Unfinished column drums of the Older Parthenon, laid on their sides.
        for (let k = -1; k <= 0; k++) {
          const t = (k + 0.5) * Math.min(2.6, len / 2);
          const dx = mx + Math.cos(ry) * t + nx * 0.25, dz = mz - Math.sin(ry) * t + nz * 0.25;
          const face = new THREE.CylinderGeometry(1.15, 1.15, 1.5, 22).rotateX(Math.PI / 2);
          put(face, marble, dx, TOP + 2.2, dz, { ry: out });
          put(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 8).rotateX(Math.PI / 2), soot, dx + nx * 0.76, TOP + 2.2, dz + nz * 0.76, { ry: out });
          drums++;
        }
      } else if (mx >= 8 && mx < 34) {
        // Frieze blocks from the old temple of Athena.
        put(new THREE.BoxGeometry(len + 0.2, 0.45, 0.8), marble, mx + nx * 0.2, TOP + 1.3, mz + nz * 0.2, { ry });
        put(new THREE.BoxGeometry(len + 0.2, 0.4, 1), poros, mx + nx * 0.3, TOP + 3.5, mz + nz * 0.3, { ry });
        for (let t = -len / 2 + 0.5; t < len / 2; t += 1.7) {
          const dx = mx + Math.cos(ry) * t, dz = mz - Math.sin(ry) * t;
          for (const s of [-0.3, 0, 0.3]) put(new THREE.BoxGeometry(0.18, 1.75, 0.3), blue, dx + Math.cos(ry) * s + nx * 0.42, TOP + 2.4, dz - Math.sin(ry) * s + nz * 0.42, { ry });
          put(new THREE.BoxGeometry(0.8, 1.75, 0.12), marble, dx + Math.cos(ry) * 0.85 + nx * 0.36, TOP + 2.4, dz - Math.sin(ry) * 0.85 + nz * 0.36, { ry });
        }
      }
    });

    // Older Parthenon: the great platform and the stumps left by the fire.
    put(new THREE.BoxGeometry(40, 3.4, 17), limestone, 9, TOP + 1.7, 4);
    put(new THREE.BoxGeometry(38, 0.8, 15), limestone, 9, TOP + 3.8, 4);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const lx = -8 + i * 4.3, lz = 4 + s * 6, n = 1 + Math.floor(b.random() * 3);
      for (let k = 0; k < n; k++) put(new THREE.CylinderGeometry(0.85 - k * 0.03, 0.9 - k * 0.03, 1.1, 18), k === 0 ? soot : marble, lx + b.rand(-0.12, 0.12), TOP + 4.75 + k * 1.1, lz, { ry: b.rand(0, 1) });
    }
    for (let i = 0; i < 16; i++) { // fallen drums and blocks
      const lx = b.rand(-24, 30), lz = b.rand(-16, -8);
      if (i % 2) put(new THREE.CylinderGeometry(0.9, 0.9, 1.1, 18).rotateZ(Math.PI / 2), i % 4 === 1 ? soot : marble, lx, TOP + 0.9, lz, { ry: b.rand(0, 3) });
      else put(new THREE.BoxGeometry(2.2, 1, 1.2), i % 4 ? poros : soot, lx, TOP + 0.5, lz, { ry: b.rand(0, 3) });
    }
    // Temporary shelter for the old wooden statue of Athena.
    put(new THREE.BoxGeometry(7, 3.6, 5), mud, -22, TOP + 1.8, 6);
    const roofShape = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, 1.5)]);
    put(new THREE.ExtrudeGeometry(roofShape, { depth: 7.6, bevelEnabled: false }).translate(0, 0, -3.8), tile, -22, TOP + 3.6, 6, { ry: Math.PI / 2 });

    // Athena Promachos: Pheidias' great bronze.
    const ax = -13, az = -18.5;
    const G = 1.3; // figure scale
    put(new THREE.BoxGeometry(5, 1, 5), poros, ax, TOP + 0.5, az);
    put(new THREE.BoxGeometry(4, 2.4, 4), marble, ax, TOP + 2.2, az);
    const Y = TOP + 3.4;
    const fig = (geo: THREE.BufferGeometry, lx: number, dy: number, lz: number, extra: Place = {}) => {
      const sc = (extra.s as [number, number, number] | undefined) ?? [1, 1, 1];
      put(geo, bronze, ax + lx * G, Y + dy * G, az + lz * G, { ...extra, s: [sc[0] * G, sc[1] * G, sc[2] * G] });
    };
    const skirt = new THREE.CylinderGeometry(0.85, 1.45, 5, 40, 1);
    const pos = skirt.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const k = 1 + 0.09 * Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 13);
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
    skirt.computeVertexNormals();
    // The figure faces the sanctuary gate, to the west.
    fig(skirt, 0, 2.5, 0);
    fig(new THREE.CapsuleGeometry(0.9, 1.3, 8, 18), 0, 6, 0, { s: [0.85, 1, 1.15] });
    fig(new THREE.SphereGeometry(0.68, 24, 18), 0, 8.3, 0);
    fig(new THREE.SphereGeometry(0.76, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 8.45, 0);
    fig(new THREE.TorusGeometry(0.85, 0.22, 8, 24, Math.PI), 0, 8.6, 0);
    fig(new THREE.CylinderGeometry(0.11, 0.11, 13, 10), 0, 5.6, +2.4);
    fig(new THREE.ConeGeometry(0.34, 1.3, 8), 0, 12.7, +2.4);
    fig(new THREE.CapsuleGeometry(0.28, 1.7, 4, 10), 0, 6.2, +1.75, { rx: -1 });
    fig(new THREE.CapsuleGeometry(0.28, 1.5, 4, 10), -0.2, 5.6, -1.45, { rx: 0.7 });
    fig(new THREE.CylinderGeometry(1.9, 1.9, 0.25, 32).rotateZ(Math.PI / 2), -0.5, 2.6, -2.3);
    fig(new THREE.SphereGeometry(0.5, 16, 10), -0.7, 2.6, -2.3);

    // The olive said to have sprouted again after the fire, and a few others.
    const trees = [world(-18, -9), world(32, -12), world(-32, -4), world(36, 8)];
    const sacred = flat(0x6f7d54);
    for (const t of trees) {
      b.add(new THREE.CylinderGeometry(0.2, 0.35, 2, 7), wood, { ...t, y: TOP + 1 });
      for (let i = 0; i < 7; i++) b.add(new THREE.IcosahedronGeometry(b.rand(0.7, 1.2), 1), sacred, { x: t.x + b.rand(-1, 1), z: t.z + b.rand(-1, 1), y: TOP + 2.6 + b.rand(-0.4, 0.7) });
    }
    // Ramp climbing the western slope to the old gate.
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      put(new THREE.BoxGeometry(3.4, 1.2, 6), poros, -74 + t * 27, t * TOP - 0.2, -2 + Math.sin(t * 4) * 2, { rz: Math.atan(TOP / 27) });
    }
    for (const s of [-4, 4]) put(new THREE.BoxGeometry(3, 6, 3), limestone, -46, TOP + 2, s);
    put(new THREE.BoxGeometry(2.6, 1, 11.6), limestone, -46, TOP + 5.4, 0);
    // Boulders at the foot, and lamps of the guard on the summit.
    for (let i = 0; i < 70; i++) {
      const a = b.rand(2.6, 6.9), r = b.rand(1.28, 1.55);
      const lx = Math.cos(a) * 48 * r, lz = Math.sin(a) * 24 * r, w = world(lx, lz);
      if (w.z < 42) continue;
      put(new THREE.IcosahedronGeometry(b.rand(0.8, 2.8), 0), rock, lx, 0.4, lz, { rx: b.rand(0, 3), ry: b.rand(0, 3), s: [1, 0.65, 1] });
    }
    for (const [lx, lz] of [[-40, -8], [-6, -20], [26, -18]] as const) {
      const w = world(lx, lz);
      emitter(b, { count: 20, area: [0.8, 2, 0.8], position: [w.x, TOP + 5.4, w.z], color: 0xff8a2a, size: 0.9, additive: true, plume: true, drift: 0.05 });
    }
  }

  // ── Houses around the square ──────────────────────────────
  function town(): void {
    const house = (x: number, z: number, w: number, d: number, floors: number, i: number) =>
      building(b, { x, z, y: height(x, z) - 0.3, w, d, h: floors * 2.8 + 0.5, wall: i % 3 ? mud : white, trim: wood, roof: { kind: i % 2 ? 'gable' : 'hip', material: tile, height: 1.7 }, windows: { floors, spacing: 3.2, width: 0.6, height: 0.75, frame: wood }, door: false, solid: false });
    let i = 0;
    for (let x = -46; x <= 48; x += 11) house(x + b.rand(-1.5, 1.5), -50 - b.rand(0, 4) - (i % 2) * 11, b.rand(7, 9.5), 7, 1 + (i++ % 2), i);
    for (let z = -36; z <= 44; z += 11) house(43 + (i % 2) * 10, z, 8, b.rand(7, 9), 1 + (i++ % 2), i);
    for (let z = -38; z <= 46; z += 13) if (Math.abs(z) > 22) house(-49 - (i % 2) * 9, z, 8, 8, 1 + (i++ % 2), i);
    for (let x = -44; x <= -6; x += 12) house(x, 46 + (i % 2) * 8, 8, 8, 1 + (i++ % 2), i);
    for (let k = 0; k < 26; k++) {
      const x = b.rand(-95, 95), z = b.rand(-115, -75);
      house(x, z, b.rand(7, 10), 8, 1 + (k % 2), k);
    }
    // Edges of the square that the player cannot pass: a low wall on the east.
    for (let z = -28; z < 34; z += 6) b.box(0.6, 1.1 + b.rand(-0.1, 0.1), 5.2, poros, { x: 35, z, solid: true });
  }

  // ── Market stalls ─────────────────────────────────────────
  const cloths = [0xb8563a, 0xe0cfa2, 0x4d6f86, 0xc4923c].map((c) => flat(c, { side: THREE.DoubleSide }));
  const goods = [0x7b3d63, 0xc9a23a, 0x5f7d33, 0xbb4a2f].map((c) => flat(c, { roughness: 0.7 }));
  const bit = new THREE.IcosahedronGeometry(0.1, 1);
  const stall = (x: number, z: number, ry: number, k: number) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx: number, y: number, lz: number): Place => ({ x: x + c * lx + s * lz, y, z: z - s * lx + c * lz, ry });
    b.box(2.6, 0.8, 1, wood, { ...at(0, 0, 0), solid: true });
    for (const lx of [-1.4, 1.4]) for (const lz of [-0.8, 0.8]) b.cylinder(0.05, 0.05, lz < 0 ? 2.5 : 2.15, wood, at(lx, 0, lz), 6);
    for (let i = 0; i < 5; i++) b.add(new THREE.PlaneGeometry(0.6, 2).rotateX(-Math.PI / 2 + 0.2), cloths[i % 2 ? (k + 1) % 4 : k % 4]!, at(-1.2 + i * 0.6, 2.33, 0));
    for (let tray = 0; tray < 3; tray++) {
      b.box(0.75, 0.1, 0.75, wood, at(-0.85 + tray * 0.85, 0.8, 0));
      for (let i = 0; i < 14; i++) b.add(bit.clone(), goods[(k + tray) % 4]!, at(-0.85 + tray * 0.85 + b.rand(-0.27, 0.27), 0.95 + (i > 9 ? 0.13 : 0), b.rand(-0.27, 0.27)), false);
    }
    vase(x + c * 1.9, 0, z - s * 1.9, 0.9);
    b.minimap.push({ type: 'rect', x, z, w: 2.6, h: 1.2, color: '#b5623f' });
  };
  stall(17, -17, -0.2, 0);
  stall(23, -14, -0.6, 1);
  stall(18, -6, -1.5, 2);
  stall(19, 2, -1.6, 3);
  stall(25, 9, -1.4, 0);
  stall(14, 13, -2.6, 1);
  stall(-20, -9, 1.2, 2);
  bit.dispose();
  b.audio.push({ kind: 'market', position: [19, 1.5, -4], volume: 0.8, radius: 24 });

  // Boundary stone of the Agora, the public weights table, and the notice bases.
  b.box(0.5, 1.05, 0.22, marble, { x: -17, z: -8, ry: 0.5, solid: true });
  for (let k = 0; k < 4; k++) b.box(0.3, 0.03, 0.02, paint, { x: -17 + 0.11, z: -8 + 0.11, y: 0.45 + k * 0.14, ry: 0.5 });
  // Benches under the trees.
  for (const [x, z, ry] of [[11, -26, 0], [-12, 5, 1.2]] as const) b.box(2.6, 0.42, 0.6, limestone, { x, z, ry, solid: true });
  // Lamps that burn after dark.
  for (const [x, z] of [[-18, -18], [-16, 13], [13, 18], [-4, -30]] as const) {
    b.cylinder(0.09, 0.16, 1.5, poros, { x, z, solid: true }, 8);
    b.cylinder(0.32, 0.14, 0.22, clay, { x, z, y: 1.5 }, 10);
    fire(b, x, 1.75, z, 0.4, x < 0);
  }
  // Donkey cart load of jars.
  b.box(1.5, 0.18, 2.2, wood, { x: 11, z: -13, y: 0.65, ry: 0.6, solid: true });
  for (const s of [-0.9, 0.9]) b.add(new THREE.CylinderGeometry(0.58, 0.58, 0.14, 18).rotateZ(Math.PI / 2), wood, { x: 11 + Math.cos(0.6) * s, z: -13 - Math.sin(0.6) * s, y: 0.58, ry: 0.6 });
  for (let i = 0; i < 4; i++) vase(10.7 + (i % 2) * 0.6, 0.83, -13.4 + Math.floor(i / 2) * 0.7, 0.8);

  // ── People and animals ────────────────────────────────────
  const hair = () => b.pick([0x17100b, 0x35200f, 0x4a2f18]);
  const himation = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const c = b.pick([0xf0ead8, 0xe0d3b0, 0xb98a55, 0x93533a, 0x6d7a86, 0xf4efe2]);
    return { path, top: c, bottom: c, skirt: 'long', head: 'hair', headColor: hair(), ...extra };
  };
  const chiton = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const c = b.pick([0xd9c7a0, 0xa4643f, 0x8a7a52, 0xcdbb96, 0x7c4a34]);
    return { path, top: c, bottom: c, skirt: 'short', head: 'hair', headColor: hair(), ...extra };
  };
  const peplos = (path: [number, number][], extra: Partial<Person> = {}): Person => {
    const c = b.pick([0xc9a35a, 0x7d3f4f, 0x3f6072, 0xe9ddc0]);
    return { path, top: c, bottom: c, skirt: 'long', head: 'cloth', headColor: b.pick([0xe6dcc3, 0x8d4a35, 0xcaa35c]), ...extra };
  };
  people(b, [
    // Stallholders.
    chiton([[16.8, -18.5]], { activity: 'work', yaw: -0.2 }),
    peplos([[24.2, -15]], { activity: 'talk', yaw: -0.6 }),
    chiton([[19.6, -6]], { activity: 'work', yaw: -1.5 }),
    peplos([[20.6, 2]], { activity: 'idle', yaw: -1.6 }),
    chiton([[26.6, 9.3]], { activity: 'work', yaw: -1.4 }),
    peplos([[16, -5.8]], { activity: 'talk', yaw: 1.5 }),
    chiton([[16.6, 1.6]], { activity: 'talk', yaw: 1.4 }),
    // Talk in the Painted Stoa.
    himation([[6, -34]], { activity: 'talk', yaw: 1.5, headColor: 0xbab4aa }),
    himation([[7.6, -34.2]], { activity: 'talk', yaw: -1.5 }),
    himation([[6.8, -32.8]], { activity: 'idle', yaw: Math.PI }),
    himation([[18, -36.8]], { activity: 'idle', yaw: Math.PI }),
    himation([[0, -32.6], [24, -32.6], [24, -32.9], [0, -32.9]], { speed: 0.6 }),
    // Potters, the young stonemason, water carriers.
    chiton([[-29, -30.2]], { activity: 'work', yaw: Math.PI }),
    chiton([[-34.6, -29.2]], { activity: 'work', yaw: 2.7 }),
    chiton([[-2, 28]], { activity: 'work', yaw: 0, top: 0xc9b48a, bottom: 0xc9b48a }),
    himation([[-4.4, 26.6]], { activity: 'talk', yaw: 1, headColor: 0x8f877c }),
    peplos([[23, 20.4]], { activity: 'work', yaw: 0 }),
    peplos([[27.5, 19.5], [20, 17], [12, 6], [4, 14], [20, 19]], { speed: 0.8 }),
    peplos([[24, 18], [8, 22], [-8, 18], [8, 24]], { speed: 0.7 }),
    // Presidents of the council at the Tholos door.
    himation([[-16.6, 11.8]], { activity: 'talk', yaw: 0 }),
    himation([[-16.6, 13.6]], { activity: 'talk', yaw: Math.PI }),
    // Passers-by on the Way and across the square.
    himation([[wayX(-10), -10], [wayX(28), 28]], { speed: 0.9 }),
    chiton([[wayX(20) + 1.6, 20], [wayX(-10) + 1.6, -10]], { speed: 1.2 }),
    himation([[-20, -4], [-30, -8], [-16, -22], [-12, -6]], { speed: 0.8 }),
    chiton([[2, -22], [9, -23], [2, -28], [-6, -18]]),
    himation([[-10, 20], [-16, 3], [-12, -2], [-7, -1], [-4, 16]], { speed: 0.7 }),
    peplos([[12, -22], [15, -10], [13, 6], [13, -10]], { speed: 0.8 }),
    himation([[11, -25.3]], { activity: 'sit', yaw: 0, headColor: 0xc4beb4 }),
    himation([[11.8, -23.6]], { activity: 'talk', yaw: Math.PI + 0.4 }),
    ...Array.from({ length: b.count(14) }, () => {
      const cx = b.rand(9, 14), cz = b.rand(-24, 14);
      const make = b.pick([himation, chiton, chiton, peplos]);
      return make([[cx, cz], [cx + b.rand(-3, 2), cz + b.rand(-7, 7)], [cx + b.rand(-4, 1), cz + b.rand(-6, 6)]], { speed: b.rand(0.6, 1.1) });
    }),
  ]);
  beast(b, { path: [[9, -16], [8, -29], [2, -30], [1, -18]], length: 1.8, color: 0x8b7d6e, speed: 0.55, neck: 0.14, tail: 0.2 });
  beast(b, { path: [[-27, -4], [-20, -22], [-26, -24]], length: 1.3, color: 0xd9cfbd, speed: 0.3, neck: 0.12, tail: 0.1 });
  beast(b, { path: [[14, 28], [2, 18], [16, 20]], length: 1.2, color: 0x4d4038, speed: 0.4, neck: 0.12, tail: 0.24 });
  flock(b, 18, [40, 44, 76], 34, 0x35353d, 0.55);
  flock(b, 14, [2, 13, -6], 18, 0x8c8c96, 0.3);

  // ── Trees and air ─────────────────────────────────────────
  // Kimon's plane trees, along the Way.
  const planes = [{ x: wayX(1) - 10, z: 1 }, { x: wayX(18) - 8, z: 18 }, { x: wayX(29) - 7, z: 29 }];
  plant(b, 'oak', [...planes, { x: 33, z: -28 }, { x: -17, z: 31 }], { solid: true, scale: [1, 1.35] });
  plant(b, 'olive', [{ x: -20, z: -30 }, { x: -12, z: 27 }, { x: 30, z: 16 }, { x: 31, z: -6 }, { x: -37, z: 2 }, { x: 8, z: 30 }, { x: -37, z: -34 }], { solid: true, scale: [0.9, 1.3] });
  plant(b, 'olive', b.scatter(b.count(90), [-4, 74, 38, 66]), { scale: [0.8, 1.4] });
  plant(b, 'olive', b.scatter(b.count(60), [-110, -58, -60, 80]), { scale: [0.8, 1.5] });
  plant(b, 'cypress', b.scatter(b.count(16), [38, 72, -46, 50]), { scale: [0.8, 1.2] });
  plant(b, 'shrub', b.scatter(b.count(130), [-20, 80, 37, 70]), { scale: [0.5, 1.3], tint: 0x6f7c42 });
  plant(b, 'grass', b.scatter(b.count(400), [-40, 34, -39, 34], (x, z) => Math.abs(x - wayX(z)) > 4 && fbm(x * 0.055, z * 0.055) > 0.56), { scale: [0.5, 0.9] });
  plant(b, 'grass', b.scatter(b.count(500), [-30, 70, 34, 60]), { scale: [0.8, 1.3] });
  emitter(b, { count: 380, area: [60, 6, 60], position: [0, 3, 0], velocity: [0.4, 0.02, 0.15], color: 0xf6dcae, size: 0.028, opacity: 0.4, drift: 0.5 });

  b.audio.push(
    { kind: 'crowd', volume: 0.2 }, { kind: 'crowd', position: [6, 1.5, -32], volume: 0.5, radius: 18 },
    { kind: 'wind', volume: 0.3 }, { kind: 'insects', position: [8, 1, 30], volume: 0.45, radius: 26 },
    { kind: 'birds', position: [-10, 5, 27], volume: 0.5, radius: 28 }, { kind: 'leaves', position: [wayX(1) - 10, 4, 1], volume: 0.45, radius: 18 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'acropolis', title: 'The burned Acropolis', position: [wayX(22), 1.3, 22], status: 'evidence', radius: 5,
    body: 'In 480 BCE a Persian army took the citadel and burned its temples. Thirty years later there is still no great temple on top. Look at the north wall: column drums from the unfinished temple of Athena, and blocks from the older one, are built into it, in view of the city below.',
    note: 'The drums and frieze blocks are still in the wall today. Work on the Parthenon begins in 447, three years from now. The shape of the rock, the ruins on top and the gate are reconstructed and compressed.', sources: [HERODOTUS, UNESCO] });
  b.poi({ id: 'promachos', title: 'Athena Promachos', position: [14, 1.3, 31], status: 'reconstruction', radius: 4,
    body: 'Above the wall stands a huge bronze Athena by the sculptor Pheidias, paid for from the spoils of war against Persia. Pausanias says sailors rounding Cape Sounion could see the sun on her spear point and helmet crest.',
    note: 'The statue is lost and its date is debated, roughly the 460s to 450s. Its pose, size and shield here are inferred from coins and later descriptions.', sources: [PAUSANIAS_ACR] });
  b.poi({ id: 'poikile', title: 'The Painted Stoa', position: [12, 1.3, -30], status: 'reconstruction', radius: 6,
    body: 'A new colonnade, built about fifteen years ago, hung with large painted wooden panels. They showed the Athenians’ victory at Marathon, a battle with the Amazons and the fall of Troy. Anyone could stroll here and talk; much later, the Stoic philosophers took their name from this stoa.',
    note: 'Part of the foundations has been excavated. The paintings are lost: these panels are invented shorthand, not copies of the work of Polygnotos or Mikon.', sources: [PAUSANIAS_STOA, AGORA] });
  b.poi({ id: 'tholos', title: 'The Tholos', position: [-15.5, 1.3, 14], status: 'evidence', radius: 4,
    body: 'This round building was the headquarters of the fifty presidents of the Council. They ate here at public expense, and some of them slept here so that officials were on hand day and night.',
    note: 'The circular plan is certain from excavation. Wall height, windows and roof are reconstructed.', sources: [ARISTOTLE, AGORA] });
  b.poi({ id: 'altar', title: 'Altar of the Twelve Gods', position: [1.2, 1.3, -5], status: 'evidence', radius: 3.5,
    body: 'Dedicated by a grandson of the tyrant Peisistratos around 522 BCE, this altar was a place where people could seek refuge. Distances from Athens were measured from it.',
    note: 'One corner of its enclosure survives by the railway line today. It suffered in the Persian sack, and the repaired fence shown is a reconstruction.', sources: [THUCYDIDES, AGORA] });
  b.poi({ id: 'tyrant', title: 'The tyrant-slayers', position: [-1, 1.3, 6], status: 'reconstruction', radius: 3,
    body: 'Harmodios and Aristogeiton killed the tyrant’s brother in 514 BCE and became heroes of the democracy. The Persians carried off their first statues; this replacement pair was set up in 477.',
    note: 'The bronzes are lost. Their poses are known from Roman marble copies.', sources: [AGORA, THUCYDIDES] });
  b.poi({ id: 'mason', title: 'A young stonemason', position: [-2, 1.3, 25], status: 'reconstruction',
    body: 'Among the young men of the city is Socrates, about twenty, son of a stonemason called Sophroniskos. He has written nothing and never will. Plato will not be born for more than twenty years.',
    note: 'That Socrates worked stone as a young man is a later tradition. This workshop and his place in it are invented.', sources: [DIOGENES] });
  b.poi({ id: 'kiln', title: 'Potters and painted ware', position: [-29, 1.3, -28], status: 'reconstruction',
    body: 'Athenian potters shaped fine tableware on the wheel. In the red-figure style, painters left the figures the colour of the clay and filled the background with a glossy slip that turned black in a three-stage firing.',
    note: 'The craft is well documented; the main potters’ quarter, the Kerameikos, lay just north-west. This workshop is placed here for play.', sources: [AGORA] });
  b.poi({ id: 'fountain', title: 'The fountain house', position: [25, 1.3, 18], status: 'reconstruction', radius: 4,
    body: 'Clay pipes brought fresh water into the square. Filling a jar was one of the chores that took women, many of them enslaved, out into public space.',
    note: 'Fountain houses in the Agora are attested by foundations; the building’s upper parts and lion spouts are reconstructed.', sources: [AGORA] });

  b.collectible({ id: 'horos', title: 'I am the boundary', position: [-15.8, 1, -8], status: 'evidence', fact: 'Marker stones set around the square read “I am the boundary of the Agora”. Some have been found still standing where they were set about 500 BCE.' });
  b.collectible({ id: 'planes', title: 'Cimon’s trees', position: [wayX(18) - 6.5, 1, 19], status: 'evidence', fact: 'Plutarch says the statesman Cimon had plane trees planted in the Agora, giving shade to a square that had been bare.' });
  b.collectible({ id: 'ostracism', title: 'Voting on a pot', position: [-9, 1, -34], status: 'evidence', fact: 'In an ostracism, citizens scratched a name on a broken piece of pottery. The man named most often had to leave for ten years. Thousands of these sherds have been found.' });
  b.collectible({ id: 'owl', title: 'Owls of Athens', position: [15, 1, -11], status: 'evidence', fact: 'Athenian silver coins carried Athena’s head on one side and her owl on the other. The silver came from the mines at Laurion.' });
  b.collectible({ id: 'league', title: 'The treasury moves', position: [30, 1, 4], status: 'evidence', fact: 'In 454 BCE the treasury of the Delian League, an alliance led by Athens, was moved from Delos to Athens. Some of that wealth helped pay for the building to come.' });
  b.collectible({ id: 'citizens', title: 'Who could vote', position: [-33, 1, 22], status: 'evidence', fact: 'Athenian democracy was direct but narrow: adult male citizens voted. Women, enslaved people and resident foreigners could not.' });

  return b.finish();
}
