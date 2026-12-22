/** Instanced plants with vertex-shader wind. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Place, WorldBuilder } from './builder';
import { flat } from './materials';

export type PlantKind = 'palm' | 'cypress' | 'pine' | 'oak' | 'olive' | 'cherry' | 'fern' | 'cycad' | 'grass' | 'reed' | 'shrub' | 'flower';

interface Part { geo: THREE.BufferGeometry; color: number; sway: number }

function at(g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  g.scale(...s);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  g.translate(x, y, z);
  return g;
}

/** Tapered, drooping leaf blade along +z, used by palms, ferns, cycads, grass. */
function blade(length: number, width: number, droop: number, segments = 5): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(width, length, 2, segments);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, length / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) / length;
    p.setX(i, p.getX(i) * Math.sin(Math.PI * Math.min(0.95, t * 0.85 + 0.08)));
    p.setY(i, -droop * t * t * length + Math.abs(p.getX(i)) * 0.35);
  }
  g.computeVertexNormals();
  return g;
}

function parts(kind: PlantKind, r: () => number): Part[] {
  const clumps = (n: number, radius: number, y: number, spread: number, color: number, squash = 0.75): Part[] =>
    Array.from({ length: n }, () => ({
      geo: at(new THREE.IcosahedronGeometry(radius * (0.6 + r() * 0.6), 1), (r() - 0.5) * spread, y + (r() - 0.5) * spread * 0.6, (r() - 0.5) * spread, r(), r(), r(), [1, squash, 1]),
      color, sway: 1,
    }));
  const trunk = (h: number, r0: number, r1: number, color = 0x5b4330): Part => ({ geo: at(new THREE.CylinderGeometry(r1, r0, h, 8), 0, h / 2, 0), color, sway: 0 });
  const fronds = (n: number, y: number, len: number, w: number, droop: number, tilt: number, color: number): Part[] =>
    Array.from({ length: n }, (_, i) => ({ geo: at(blade(len, w, droop), 0, y, 0, -tilt * (0.4 + r()), (i / n) * Math.PI * 2 + r() * 0.4), color, sway: 1 }));

  switch (kind) {
    case 'palm': return [trunk(7, 0.34, 0.2, 0x7a5c3c), ...fronds(11, 7, 4, 1.1, 0.55, 0.6, 0x4f7a2c), ...clumps(3, 0.2, 6.7, 0.5, 0x8a5a1e, 1)];
    case 'cypress': return [trunk(1.2, 0.2, 0.16), { geo: at(new THREE.ConeGeometry(0.9, 6.5, 10), 0, 4.2, 0), color: 0x24422a, sway: 0.6 }, ...clumps(10, 0.45, 3.5, 1, 0x2c4d30, 1.6)];
    case 'pine': return [trunk(3, 0.3, 0.18), ...[0, 1, 2, 3].map((i): Part => ({ geo: at(new THREE.ConeGeometry(2.2 - i * 0.42, 2.2, 9), 0, 2.6 + i * 1.1, 0, 0, r()), color: 0x274a30, sway: 0.5 }))];
    case 'oak': return [trunk(3.2, 0.42, 0.26), ...clumps(14, 1.1, 4.6, 3.2, 0x47682a)];
    case 'olive': return [trunk(1.7, 0.34, 0.18, 0x6b5a45), ...clumps(11, 0.65, 2.6, 2.2, 0x74835a)];
    case 'cherry': return [trunk(2.4, 0.28, 0.16, 0x4a342c), ...clumps(14, 0.85, 3.5, 3, 0xeeb4c6)];
    case 'fern': return fronds(9, 0.25, 1.7, 0.6, 0.7, 0.9, 0x3f6b2a);
    case 'cycad': return [trunk(1.6, 0.42, 0.36, 0x54422c), ...fronds(13, 1.6, 2.2, 0.55, 0.5, 0.8, 0x3c5f28)];
    case 'grass': return Array.from({ length: 9 }, (): Part => ({ geo: at(blade(0.45 + r() * 0.4, 0.07, 0.35, 3), (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3, -1.2 - r() * 0.3, r() * 6.3), color: 0x7f8c3f, sway: 1 }));
    case 'reed': return Array.from({ length: 8 }, (): Part => ({ geo: at(blade(1.6 + r(), 0.09, 0.12, 4), (r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8, -1.45, r() * 6.3), color: 0x8a9147, sway: 1 }));
    case 'shrub': return clumps(7, 0.45, 0.45, 1, 0x52702f);
    case 'flower': return [...Array.from({ length: 6 }, (): Part => ({ geo: at(new THREE.IcosahedronGeometry(0.07, 0), (r() - 0.5) * 0.7, 0.2 + r() * 0.2, (r() - 0.5) * 0.7), color: r() > 0.5 ? 0xe8d44d : 0xd96a8b, sway: 1 })), ...clumps(2, 0.2, 0.08, 0.5, 0x4d6b2c, 0.4)];
  }
}

export interface PlantOptions { tint?: number; scale?: [number, number]; solid?: boolean; wind?: number }

/** Places one species at the given points, following the ground. */
export function plant(b: WorldBuilder, kind: PlantKind, points: { x: number; z: number }[], o: PlantOptions = {}): void {
  if (!points.length) return;
  const geos: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();
  for (const part of parts(kind, b.random)) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    g.deleteAttribute('uv');
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3), sway = new Float32Array(n);
    color.set(part.color);
    if (o.tint !== undefined && part.sway > 0) color.set(o.tint);
    for (let i = 0; i < n; i++) {
      color.toArray(col, i * 3);
      sway[i] = part.sway * Math.max(0, g.attributes.position!.getY(i));
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('sway', new THREE.BufferAttribute(sway, 1));
    geos.push(g);
  }
  const geo = mergeGeometries(geos)!;
  geos.forEach((g) => g.dispose());
  const mat = flat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  const uniforms = { uTime: { value: 0 }, uWind: { value: o.wind ?? 1 } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'attribute float sway;\nuniform float uTime;\nuniform float uWind;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float phase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      transformed.x += sin(uTime * 1.3 + phase + position.y * 0.4) * sway * 0.018 * uWind;
      transformed.z += sin(uTime * 1.9 + phase * 1.7 + position.x) * sway * 0.012 * uWind;`,
    );
  };
  mat.customProgramCacheKey = () => 'wind';
  const [lo, hi] = o.scale ?? [0.8, 1.25];
  const places: Place[] = points.map((p) => ({ x: p.x, y: b.groundHeight(p.x, p.z) - 0.05, z: p.z, ry: b.rand(0, Math.PI * 2), s: b.rand(lo, hi) }));
  const small = kind === 'grass' || kind === 'flower' || kind === 'reed' || kind === 'fern';
  b.instanced(geo, mat, places, undefined, !small);
  b.onUpdate((_, c) => {
    uniforms.uTime.value = c.time;
    uniforms.uWind.value = (o.wind ?? 1) * (c.weather === 'storm' ? 3 : c.weather === 'dust' ? 2.2 : c.weather === 'rain' ? 1.6 : 1);
  });
  if (o.solid) for (const p of points) b.colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 0.35 });
}
