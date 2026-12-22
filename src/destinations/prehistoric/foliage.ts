/** Leaf-card trees, horsetails and ground litter, instanced with a light wind. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Place, WorldBuilder } from '../../kit/builder';
import { flat } from '../../kit/materials';

export type TreeKind = 'broadleaf' | 'redwood' | 'horsetail' | 'fern' | 'bush' | 'distant';

interface Part { geo: THREE.BufferGeometry; color: THREE.Color; sway: number }

/** A cloud of diamond leaves whose normals point away from the clump centre, for soft shading. */
function leaves(r: () => number, at: THREE.Vector3, radius: THREE.Vector3, count: number, size: number, droop = 0): THREE.BufferGeometry {
  const pos = new Float32Array(count * 18), nor = new Float32Array(count * 18);
  const c = new THREE.Vector3(), a = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, t = r() * Math.PI * 2, k = 0.45 + 0.55 * Math.cbrt(r());
    const q = Math.sqrt(1 - u * u);
    c.set(Math.cos(t) * q * radius.x, u * radius.y, Math.sin(t) * q * radius.z).multiplyScalar(k);
    n.copy(c).divide(radius).normalize().addScaledVector(v.set(0, 1, 0), 0.5).normalize();
    a.set(r() - 0.5, r() * 0.6 - 0.3 - droop, r() - 0.5).normalize().multiplyScalar(size * (0.7 + r() * 0.6));
    s.crossVectors(a, n).normalize().multiplyScalar(size * 0.42);
    c.add(at);
    const tip = [c.x + a.x, c.y + a.y, c.z + a.z], tail = [c.x - a.x, c.y - a.y, c.z - a.z];
    const l = [c.x + s.x, c.y + s.y, c.z + s.z], rr = [c.x - s.x, c.y - s.y, c.z - s.z];
    pos.set([...tail, ...l, ...tip, ...tail, ...tip, ...rr], i * 18);
    for (let j = 0; j < 6; j++) nor.set([n.x, n.y, n.z], i * 18 + j * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

function limb(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, sides = 7): THREE.BufferGeometry {
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), sides, 1, true).translate(0, dir.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate(from.x, from.y, from.z);
  return g;
}

/** Arching frond: paired, pointed leaflets along a curved stalk. */
function frond(r: () => number, yaw: number, length: number, lift: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const n = 11;
  const at = (t: number) => new THREE.Vector3(Math.sin(yaw) * length * t, 0.05 + length * (lift * t - (0.55 + lift * 0.45) * t * t), Math.cos(yaw) * length * t);
  const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const a = at(t), c = at(t + 0.075);
    const reach = length * 0.2 * Math.sin(Math.PI * Math.min(0.92, t * 0.85 + 0.1)) * (0.85 + r() * 0.3);
    for (const s of [-1, 1]) {
      const tip = a.clone().addScaledVector(side, s * reach).lerp(at(t + 0.14), 0.3);
      tip.y -= reach * 0.18;
      pos.push(a.x, a.y, a.z, tip.x, tip.y, tip.z, c.x, c.y, c.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

function parts(kind: TreeKind, r: () => number): Part[] {
  const out: Part[] = [];
  const add = (geo: THREE.BufferGeometry, color: number, sway: number) => out.push({ geo, color: new THREE.Color(color), sway });
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  if (kind === 'broadleaf') {
    const top = v((r() - 0.5) * 0.8, 3.4 + r(), (r() - 0.5) * 0.8);
    add(limb(v(0, -0.2, 0), top, 0.38, 0.2, 9), 0x5a4533, 0);
    const greens = [0x4c6b25, 0x5d7d2c, 0x3e5c24, 0x6c8434];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2 + r();
      const reach = i === n ? 0.2 : 1.6 + r() * 1.3;
      const end = v(top.x + Math.cos(a) * reach, top.y + (i === n ? 2.8 : 0.5 + r() * 1.9), top.z + Math.sin(a) * reach);
      add(limb(top, end, 0.15, 0.04, 5), 0x5a4533, 0.15);
      add(leaves(r, end, v(1.35, 0.95, 1.35), 95, 0.25), greens[i % greens.length]!, 1);
    }
  } else if (kind === 'redwood') {
    const h = 11 + r() * 3;
    add(limb(v(0, -0.2, 0), v(0, h, 0), 0.5, 0.05, 9), 0x6a432e, 0);
    const tiers = 10;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, y = 2.4 + t * (h - 2.4), w = 2.5 * (1 - t) + 0.35;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + i * 0.9 + r() * 0.5;
        const c = v(Math.cos(a) * w * 0.6, y - 0.15, Math.sin(a) * w * 0.6);
        add(leaves(r, c, v(w * 0.55, 0.3, w * 0.55), Math.round(10 + 14 * (1 - t)), 0.3, 0.25), k % 2 ? 0x3c5c2c : 0x4a6a30, 0.7);
      }
    }
    add(leaves(r, v(0, h, 0), v(0.4, 0.8, 0.4), 24, 0.22), 0x4a6a30, 1);
  } else if (kind === 'horsetail') {
    for (let s = 0; s < 7; s++) {
      const x = (r() - 0.5) * 1.1, z = (r() - 0.5) * 1.1, h = 0.6 + r() * 1.1, lean = (r() - 0.5) * 0.25;
      for (let j = 0; j < 4; j++) {
        const y0 = (j / 4) * h, y1 = ((j + 1) / 4) * h;
        add(limb(v(x + lean * y0, y0, z), v(x + lean * y1, y1, z), 0.028, 0.022, 5), 0x5f7a34, 0.5);
        add(leaves(r, v(x + lean * y1, y1, z), v(0.11, 0.03, 0.11), 5, 0.1, 0.3), 0x6f8a3a, 0.8);
      }
    }
  } else if (kind === 'bush') {
    for (let i = 0; i < 5; i++) {
      const c = v((r() - 0.5) * 1.1, 0.35 + r() * 0.5, (r() - 0.5) * 1.1);
      add(limb(v(0, 0, 0), c, 0.04, 0.015, 4), 0x4a3a28, 0.2);
      add(leaves(r, c, v(0.55, 0.42, 0.55), 42, 0.13), [0x55752a, 0x466522, 0x688232][i % 3]!, 0.8);
    }
  } else if (kind === 'fern') {
    for (let i = 0; i < 9; i++) add(frond(r, (i / 9) * 6.283 + r() * 0.5, 0.95 + r() * 0.6, 0.75 + r() * 0.5), [0x4a7a2a, 0x3d6826, 0x5b8a30][i % 3]!, 0.35);
  } else {
    add(limb(v(0, 0, 0), v(0, 3, 0), 0.4, 0.25, 5), 0x46382a, 0);
    add(new THREE.IcosahedronGeometry(1, 1).scale(2.6, 4.2, 2.6).translate(0, 5.6, 0), 0x3d5430, 0);
  }
  return out;
}

export interface GroveOptions { scale?: [number, number]; solid?: number; variants?: number; cast?: boolean }

export function grove(b: WorldBuilder, kind: TreeKind, points: { x: number; z: number }[], o: GroveOptions = {}): void {
  if (!points.length) return;
  const uniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
  const mat = flat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.82 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'attribute float sway;\nuniform float uTime;\nuniform float uWind;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float phase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      transformed.x += sin(uTime * 1.2 + phase + position.y * 0.6 + position.z) * sway * 0.07 * uWind;
      transformed.z += sin(uTime * 1.7 + phase * 1.7 + position.x * 1.3) * sway * 0.05 * uWind;`,
    );
    // Both faces of a leaf are lit from the clump's outward normal.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);\n#ifdef DOUBLE_SIDED\nnormal = normalize(vNormal);\n#endif');
  };
  mat.customProgramCacheKey = () => 'grove';
  b.onUpdate((_, c) => {
    uniforms.uTime.value = c.time;
    uniforms.uWind.value = c.weather === 'storm' ? 3 : c.weather === 'rain' ? 1.6 : 1;
  });

  const variants = Math.min(o.variants ?? 3, points.length);
  const [lo, hi] = o.scale ?? [0.8, 1.25];
  for (let variant = 0; variant < variants; variant++) {
    const geos = parts(kind, b.random).map(({ geo, color, sway }) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      g.deleteAttribute('uv');
      const n = g.attributes.position!.count;
      const col = new Float32Array(n * 3), sw = new Float32Array(n).fill(sway);
      const shade = 0.85 + b.random() * 0.3;
      for (let i = 0; i < n; i++) col.set([color.r * shade, color.g * shade, color.b * shade], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('sway', new THREE.BufferAttribute(sw, 1));
      return g;
    });
    const geo = mergeGeometries(geos)!;
    geos.forEach((g) => g.dispose());
    const places: Place[] = points.filter((_, i) => i % variants === variant).map((p) => ({ x: p.x, y: b.groundHeight(p.x, p.z) - 0.05, z: p.z, ry: b.rand(0, 6.28), s: b.rand(lo, hi) }));
    if (places.length) b.instanced(geo, mat, places, undefined, o.cast ?? true);
  }
  if (o.solid) for (const p of points) b.colliders.push({ kind: 'circle', x: p.x, z: p.z, r: o.solid });
}

/** Flat fallen leaves and pebbles that break up bare ground. */
export function litter(b: WorldBuilder, points: { x: number; z: number }[]): void {
  const leaf = new THREE.CircleGeometry(0.11, 5).rotateX(-Math.PI / 2).scale(1, 1, 1.6);
  const places: Place[] = points.map((p) => ({ x: p.x, y: b.groundHeight(p.x, p.z) + 0.02 + b.rand(0, 0.03), z: p.z, ry: b.rand(0, 6.28), rx: b.rand(-0.25, 0.25), s: b.rand(0.6, 1.5) }));
  b.instanced(leaf, flat(0xffffff, { roughness: 1, side: THREE.DoubleSide }), places, [0x7a5a26, 0x8c6a2c, 0x5c4a24, 0x6b6a2c, 0x9a4f24], false);
}
