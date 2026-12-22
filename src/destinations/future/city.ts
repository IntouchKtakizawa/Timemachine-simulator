/** Building blocks of the imagined city: towers, greenery, turbines, lamps and signs. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Place, WorldBuilder } from '../../kit/builder';
import { flat } from '../../kit/materials';

export interface CityMats {
  white: THREE.Material; metal: THREE.Material; dark: THREE.Material; wood: THREE.Material; soil: THREE.Material;
  glass: THREE.Material[];
  cyan: THREE.Material; amber: THREE.Material; magenta: THREE.Material;
}

/** Sky-reflecting glass whose interior lights come on at dusk. */
function glass(b: WorldBuilder, tint: number, light: number, strength: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: tint, metalness: 0.85, roughness: 0.1, emissive: light, emissiveIntensity: 0 });
  b.onUpdate((_, c) => { m.emissiveIntensity = 0.02 + Math.max(0, 1 - c.daylight * 1.25) * strength; });
  return m;
}

/** Accent light: soft by day, blooming at night. */
function accent(b: WorldBuilder, color: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.3, emissive: color, emissiveIntensity: 1 });
  b.onUpdate((_, c) => { m.emissiveIntensity = 0.6 + Math.max(0, 1 - c.daylight * 1.2) * 0.75; });
  return m;
}

export function materials(b: WorldBuilder): CityMats {
  return {
    white: flat(0xe4e6e2, { roughness: 0.42, metalness: 0.15 }),
    metal: flat(0x8e9aa3, { roughness: 0.28, metalness: 0.85 }),
    dark: flat(0x2a333b, { roughness: 0.5, metalness: 0.5 }),
    wood: flat(0x9b6f47, { roughness: 0.75 }),
    soil: flat(0x3b2c1e, { roughness: 1 }),
    glass: [
      glass(b, 0x6f96ad, 0xffc980, 0.5), glass(b, 0x557d9c, 0x9adcff, 0.4), glass(b, 0x40617c, 0x000000, 0),
    ],
    cyan: accent(b, 0x35e6e0), amber: accent(b, 0xffa53c), magenta: accent(b, 0xff4fa8),
  };
}

export interface TowerOptions {
  x: number; z: number; r: number; h: number;
  /** Plan shape: corner count (4 = square, 24 = round). */
  sides: number;
  taper?: number;
  /** Rotation added per floor, radians. */
  twist?: number;
  /** A planted terrace every n floors. */
  garden?: number;
  crown?: THREE.Material;
  /** Target window width in metres. */
  pane?: number;
}

/** Floor-by-floor tower: glazed panels, projecting slabs and optional sky gardens. */
export function tower(b: WorldBuilder, m: CityMats, green: THREE.Vector3[], o: TowerOptions): void {
  const floorH = 3.2;
  const floors = Math.floor(o.h / floorH);
  const n = o.sides;
  const glassBoxes: number[][] = [[], [], []];
  const mullions: number[] = [];
  const slab = (r: number, y: number, t: number, mat: THREE.Material, rot: number) =>
    b.add(new THREE.CylinderGeometry(r, r, t, n), mat, { x: o.x, y, z: o.z, ry: rot }, false, false);
  for (let f = 0; f < floors; f++) {
    const t = f / floors;
    const r = o.r * (1 - (o.taper ?? 0.25) * t * t);
    const rot = Math.PI / n + (o.twist ?? 0) * f;
    const y = f * floorH;
    const lit = b.random(); // whole floors tend to share a mood
    for (let k = 0; k < n; k++) {
      const a0 = rot + (k / n) * Math.PI * 2, a1 = rot + ((k + 1) / n) * Math.PI * 2;
      const x0 = o.x + Math.sin(a0) * r, z0 = o.z + Math.cos(a0) * r, x1 = o.x + Math.sin(a1) * r, z1 = o.z + Math.cos(a1) * r;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const cols = Math.max(1, Math.round(len / (o.pane ?? 1.7)));
      const dx = (x1 - x0) / cols, dz = (z1 - z0) / cols;
      for (let c = 0; c < cols; c++) {
        const roll = b.random();
        const which = roll > 0.68 ? (lit > 0.72 ? 1 : 0) : 2;
        const ax = x0 + dx * c, az = z0 + dz * c, bx = ax + dx, bz = az + dz;
        glassBoxes[which]!.push(ax, y, az, bx, y, bz, bx, y + floorH, bz, ax, y, az, bx, y + floorH, bz, ax, y + floorH, az);
        // A slim frame between panes keeps the building's scale readable.
        const mid = (a0 + a1) / 2, ox = Math.sin(mid) * 0.03, oz = Math.cos(mid) * 0.03;
        const wx = (dx * cols / len) * 0.07, wz = (dz * cols / len) * 0.07;
        mullions.push(ax - wx + ox, y, az - wz + oz, ax + wx + ox, y, az + wz + oz, ax + wx + ox, y + floorH, az + wz + oz, ax - wx + ox, y, az - wz + oz, ax + wx + ox, y + floorH, az + wz + oz, ax - wx + ox, y + floorH, az - wz + oz);
      }
    }
    const isGarden = o.garden && f > 0 && f % o.garden === 0;
    slab(r * (isGarden ? 1.24 : 1.035), y, isGarden ? 0.45 : 0.22, m.white, rot);
    if (isGarden) {
      slab(r * 1.19, y + 0.3, 0.2, m.soil, rot);
      for (let k = 0; k < Math.round(r * 3.2); k++) {
        const a = b.rand(0, Math.PI * 2);
        green.push(new THREE.Vector3(o.x + Math.sin(a) * r * 1.12, y + 0.65, o.z + Math.cos(a) * r * 1.12));
      }
    }
  }
  [...glassBoxes, mullions].forEach((pos, i) => {
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.computeVertexNormals();
    b.add(g, m.glass[i] ?? m.metal, {}, false, false);
  });
  const topR = o.r * (1 - (o.taper ?? 0.25));
  const top = floors * floorH;
  const rot = Math.PI / n + (o.twist ?? 0) * floors;
  // Vertical fins follow the twist.
  for (let k = 0; k < n; k += n > 8 ? 3 : 1) {
    const pts = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, r = o.r * (1 - (o.taper ?? 0.25) * t * t) * 1.045;
      const a = Math.PI / n + (o.twist ?? 0) * floors * t + (k / n) * Math.PI * 2;
      return new THREE.Vector3(o.x + Math.sin(a) * r, t * top, o.z + Math.cos(a) * r);
    });
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.14, 4), m.white, {}, false, false);
  }
  slab(topR * 1.12, top + 0.2, 0.5, m.white, rot);
  slab(topR * 1.16, top + 0.2, 0.12, o.crown ?? m.cyan, rot);
  b.add(new THREE.CylinderGeometry(topR * 0.55, topR * 0.8, 3, n), m.metal, { x: o.x, y: top + 1.9, z: o.z, ry: rot }, false, false);
  b.add(new THREE.CylinderGeometry(0.08, 0.22, 9, 6), m.metal, { x: o.x, y: top + 7.8, z: o.z }, false, false);
  b.add(new THREE.SphereGeometry(0.35, 8, 6), o.crown ?? m.cyan, { x: o.x, y: top + 12.4, z: o.z }, false, false);
  // Street-level podium.
  slab(o.r * 1.3, 4.3, 0.35, m.white, Math.PI / n);
  slab(o.r * 1.31, 4.05, 0.1, o.crown ?? m.cyan, Math.PI / n);
  b.colliders.push({ kind: 'circle', x: o.x, z: o.z, r: o.r * 1.02 });
  b.minimap.push({ type: 'circle', x: o.x, z: o.z, r: o.r, color: '#7f97a8' });
}

function leafClump(r: () => number, count: number, radius: number, size: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [];
  const c = new THREE.Vector3(), a = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, t = r() * 6.283, k = radius * (0.5 + 0.5 * Math.cbrt(r())), q = Math.sqrt(1 - u * u);
    c.set(Math.cos(t) * q * k, u * k * 0.75, Math.sin(t) * q * k);
    n.copy(c).normalize().add(a.set(0, 0.6, 0)).normalize();
    a.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(size);
    s.crossVectors(a, n).normalize().multiplyScalar(size * 0.5);
    const p = [c.clone().sub(a), c.clone().add(s), c.clone().add(a), c.clone().sub(s)];
    for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(p[j]!.x, p[j]!.y, p[j]!.z); nor.push(n.x, n.y, n.z); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Planting: instanced leaf clumps, used for street trees, planters and terraces. */
export function foliage(b: WorldBuilder, places: Place[], detail: number, size: number, cast: boolean): void {
  if (!places.length) return;
  const geo = leafClump(b.random, detail, 1, size);
  const mat = flat(0xffffff, { side: THREE.DoubleSide, roughness: 0.8 });
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  mat.customProgramCacheKey = () => 'leafclump';
  b.instanced(geo, mat, places, [0x4f8a3a, 0x3c7434, 0x6a9c42, 0x2f6a46, 0x86a84c, 0xb0486e, 0x4f8a3a, 0x3c7434], cast);
}

/** Three-bladed turbines; each rotor is one mesh so it can turn. */
export function turbines(b: WorldBuilder, m: CityMats, sites: [number, number][]): void {
  const blade = new THREE.ConeGeometry(0.9, 17, 6).scale(1, 1, 0.25).translate(0, 9, 0);
  const parts = [0, 1, 2].map((i) => blade.clone().rotateZ((i / 3) * Math.PI * 2));
  const hub = new THREE.SphereGeometry(1.1, 10, 8);
  const rotorGeo = mergeGeometries([...parts.map((p) => p.toNonIndexed()), hub.toNonIndexed()])!;
  [blade, hub, ...parts].forEach((g) => g.dispose());
  for (const [x, z] of sites) {
    b.cylinder(0.55, 1.3, 31, m.white, { x, z, y: -2 }, 10);
    b.cylinder(3, 3, 1.4, m.amber, { x, z, y: -1.6 }, 10);
    b.add(new THREE.BoxGeometry(1.6, 1.6, 3.4), m.white, { x, y: 29.4, z });
    const rotor = new THREE.Mesh(rotorGeo, m.white);
    rotor.position.set(x, 29.4, z + 2.3);
    const phase = b.rand(0, 6);
    b.object(rotor, false);
    b.onUpdate((_, c) => { rotor.rotation.z = phase + c.time * (c.weather === 'storm' ? 1.9 : 0.7); });
  }
}

/** Invented holographic signage drawn on a canvas. */
export function hologram(b: WorldBuilder, lines: string[], color: string, x: number, y: number, z: number, ry: number, w = 3.2): void {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d')!;
  g.fillStyle = 'rgba(10,40,56,0.55)';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.strokeRect(10, 10, 492, 236);
  g.fillStyle = color;
  g.textAlign = 'center';
  lines.forEach((line, i) => {
    g.font = `${i ? 500 : 700} ${i ? 34 : 56}px system-ui, sans-serif`;
    g.fillText(line, 256, 88 + i * 56);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.userData.owned = true;
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 1.2, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, map });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  b.scene.add(mesh);
  b.onUpdate((_, c) => { mesh.position.y = y + Math.sin(c.time * 1.3 + x) * 0.05; });
}
