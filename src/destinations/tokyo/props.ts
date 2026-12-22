/** Local geometry helpers: beams, sagging wires, cars, train and the lattice broadcast tower. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldBuilder } from '../../kit/builder';

export type V3 = [number, number, number];

const up = new THREE.Vector3(0, 1, 0);

/** Cylinder spanning two points. */
export function beam(a: V3, c: V3, r: number, sides = 5): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...c);
  const d = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r, r, d.length(), sides, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
  g.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
  return g;
}

/** Hanging cable with a parabolic sag. */
export function wire(a: V3, c: V3, sag: number, r = 0.016): THREE.BufferGeometry {
  const points = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return new THREE.Vector3(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, r, 4, false);
}

/** Merge a list of parts into one mesh with a single material. */
export function lump(parts: THREE.BufferGeometry[], material: THREE.Material): THREE.Mesh {
  const flatParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(flatParts)!;
  for (const p of [...parts, ...flatParts]) p.dispose();
  return new THREE.Mesh(g, material);
}

export const boxAt = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Side profile extruded to a car body; faces +x. */
function profile(points: [number, number][], width: number, bevel = 0.08): THREE.BufferGeometry {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  return g;
}

export interface CarMaterials { glass: THREE.Material; tyre: THREE.Material; head: THREE.Material; tail: THREE.Material }

export function car(paint: THREE.Material, m: CarMaterials, kind: 'sedan' | 'kei'): THREE.Group {
  const g = new THREE.Group();
  const kei = kind === 'kei';
  const L = kei ? 3.3 : 4.4, W = kei ? 1.48 : 1.72;
  const h = L / 2;
  const body = kei
    ? profile([[-h, 0.34], [h - 0.05, 0.34], [h, 0.82], [h - 0.55, 1.02], [-h, 1.0]], W)
    : profile([[-h, 0.36], [h - 0.1, 0.34], [h, 0.66], [h - 1.1, 0.92], [-h + 0.8, 0.95], [-h, 0.86]], W);
  const cabin = kei
    ? profile([[-h + 0.06, 1.0], [h - 0.6, 1.0], [h - 0.95, 1.72], [-h + 0.1, 1.74]], W - 0.08, 0.06)
    : profile([[-h + 0.75, 0.93], [h - 1.15, 0.9], [h - 1.9, 1.44], [-h + 1.35, 1.45]], W - 0.16, 0.06);
  const roof = kei ? boxAt(L - 1.15, 0.07, W - 0.14, -0.38, 1.79, 0) : boxAt(1.25, 0.06, W - 0.22, -0.2, 1.49, 0);
  g.add(lump([body, roof], paint), new THREE.Mesh(cabin, m.glass));
  const tyres: THREE.BufferGeometry[] = [], heads: THREE.BufferGeometry[] = [], tails: THREE.BufferGeometry[] = [];
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) tyres.push(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16).rotateX(Math.PI / 2).translate(sx * (h - 0.65), 0.32, sz * (W / 2 - 0.08)));
    heads.push(boxAt(0.06, 0.14, 0.3, h + 0.06, 0.66, sz * (W / 2 - 0.3)));
    tails.push(boxAt(0.06, 0.16, 0.26, -h - 0.07, 0.76, sz * (W / 2 - 0.26)));
  }
  g.add(lump(tyres, m.tyre), lump(heads, m.head), lump(tails, m.tail));
  return g;
}

/** Four-car commuter set running along x, lit from inside. */
export function train(b: WorldBuilder, y: number, z: number): { group: THREE.Group; length: number } {
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9cfd6, metalness: 0.85, roughness: 0.3 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0x7b3fb0, emissive: 0x3a1460, roughness: 0.4 });
  const lit = new THREE.MeshStandardMaterial({ color: 0x1c242c, emissive: 0xffe9c0, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.7 });
  const bodies: THREE.BufferGeometry[] = [], stripes: THREE.BufferGeometry[] = [], windows: THREE.BufferGeometry[] = [], under: THREE.BufferGeometry[] = [];
  const car = 15, gap = 0.6, n = 4, length = n * (car + gap);
  for (let i = 0; i < n; i++) {
    const cx = -length / 2 + i * (car + gap) + car / 2;
    bodies.push(boxAt(car, 2.5, 2.7, cx, 1.75, 0), new THREE.CylinderGeometry(1.35, 1.35, car, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.3, 1).translate(cx, 3.0, 0));
    for (const s of [-1.37, 1.37]) {
      stripes.push(boxAt(car, 0.22, 0.04, cx, 1.18, s));
      for (let w = 0; w < 7; w++) windows.push(boxAt(w % 3 === 1 ? 0.9 : 1.45, 0.95, 0.04, cx - 6 + w * 2, 2.15, s));
    }
    under.push(boxAt(2.6, 0.5, 2.2, cx - 5, 0.3, 0), boxAt(2.6, 0.5, 2.2, cx + 5, 0.3, 0), boxAt(3, 0.35, 2, cx, 0.35, 0));
  }
  const group = new THREE.Group();
  group.add(lump(bodies, steel), lump(stripes, stripe), lump(windows, lit), lump(under, dark));
  group.position.set(0, y, z);
  b.object(group, false);
  return { group, length };
}

/** Tapering four-legged lattice mast with two observation rings, visible far down the street. */
export function broadcastTower(b: WorldBuilder, x: number, z: number): void {
  const steel = new THREE.MeshStandardMaterial({ color: 0x8f98ad, metalness: 0.6, roughness: 0.45, emissive: 0x5a62d8, emissiveIntensity: 0 });
  const deck = new THREE.MeshStandardMaterial({ color: 0x3a4152, emissive: 0xbfe6ff, emissiveIntensity: 0 });
  const beacon = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a20, emissiveIntensity: 3 });
  const H = 150, parts: THREE.BufferGeometry[] = [];
  const half = (y: number) => 2.2 + 17 * Math.pow(1 - y / H, 1.9);
  const corner = (y: number, k: number): V3 => {
    const h = half(y), sx = k === 0 || k === 3 ? -1 : 1, sz = k < 2 ? -1 : 1;
    return [x + sx * h, y, z + sz * h];
  };
  const levels: number[] = [0];
  while (levels[levels.length - 1]! < H) levels.push(Math.min(H, levels[levels.length - 1]! + 5 + half(levels[levels.length - 1]!) * 0.55));
  for (let i = 0; i < levels.length - 1; i++) {
    const a = levels[i]!, c = levels[i + 1]!;
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      parts.push(beam(corner(a, k), corner(c, k), 0.55), beam(corner(c, k), corner(c, n), 0.28), beam(corner(a, k), corner(c, n), 0.22), beam(corner(a, n), corner(c, k), 0.22));
    }
  }
  parts.push(beam([x, H, z], [x, H + 34, z], 0.7, 8), beam([x, H + 34, z], [x, H + 52, z], 0.3, 6));
  const tower = lump(parts, steel);
  b.scene.add(tower);
  const rings = lump([92, 122].flatMap((y) => [
    new THREE.CylinderGeometry(half(y) * 1.9, half(y) * 1.5, 3.4, 24).translate(x, y, z),
  ]), deck);
  b.scene.add(rings);
  const lamps = lump([50, 92, 124, H, H + 34, H + 52].flatMap((y) => [-1, 1].map((s) => new THREE.SphereGeometry(0.9, 8, 6).translate(x + s * (y > H ? 0.5 : half(y) * (y === 92 || y === 124 ? 1.9 : 1)), y + 2, z))), beacon);
  b.scene.add(lamps);
  b.onUpdate((_, c) => {
    const night = Math.max(0, 1 - c.daylight * 1.4);
    steel.emissiveIntensity = night * 0.9;
    deck.emissiveIntensity = night * 2.2;
    beacon.emissiveIntensity = Math.sin(c.time * 2.4) > 0 ? 4 : 0.4;
  });
}
