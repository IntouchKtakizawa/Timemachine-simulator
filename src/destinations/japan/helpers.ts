/** Local helpers for the castle town: curved roofs, townhouses, clothed people with accessories. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldBuilder } from '../../kit/builder';
import { flat } from '../../kit/materials';
import { people, type Person } from '../../kit/people';

export function frame(x: number, z: number, ry: number) {
  const cos = Math.cos(ry), sin = Math.sin(ry);
  return (lx: number, y: number, lz: number, rx = 0, rz = 0) => ({ x: x + cos * lx + sin * lz, y, z: z - sin * lx + cos * lz, ry, rx, rz });
}

export interface RoofMats { tile: THREE.Material; ridge: THREE.Material; trim: THREE.Material }

export interface CurvedRoof {
  x: number; y: number; z: number; ry?: number;
  /** Eave extents, including overhang. */
  w: number; d: number; rise: number;
  /** Extents where the slope ends; a tiny topD makes a ridge, larger values a skirt roof. */
  topW: number; topD: number;
  /** How far the corners sweep upward. */
  lift?: number;
  ribs?: number;
}

/** Concave Japanese roof with upturned corners and rows of round tiles. */
export function curvedRoof(b: WorldBuilder, m: RoofMats, o: CurvedRoof): void {
  const lift = o.lift ?? 0.5, ry = o.ry ?? 0, spacing = o.ribs ?? 0.55;
  const NU = 16, NV = 6;
  const place = { x: o.x, y: o.y, z: o.z, ry };
  const point = (side: number, t: number, s: number, up = 0) => {
    const hw = THREE.MathUtils.lerp(o.w / 2, o.topW / 2, t), hd = THREE.MathUtils.lerp(o.d / 2, o.topD / 2, t);
    const y = o.rise * Math.pow(t, 1.6) + lift * (1 - t) * (1 - t) * Math.pow(Math.abs(s), 5) + up;
    if (side === 0) return new THREE.Vector3(s * hw, y, hd);
    if (side === 1) return new THREE.Vector3(-s * hw, y, -hd);
    if (side === 2) return new THREE.Vector3(hw, y, -s * hd);
    return new THREE.Vector3(-hw, y, s * hd);
  };
  for (let side = 0; side < 4; side++) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const s = (i / NU) * 2 - 1, p = point(side, j / NV, s);
      pos.push(p.x, p.y, p.z);
      uv.push((side < 2 ? p.x : p.z) * 0.6, (j / NV) * Math.hypot(o.rise, (o.d - o.topD) / 2) * 0.6);
      if (i < NU && j < NV) {
        const a = j * (NU + 1) + i, c = a + NU + 1;
        idx.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    b.add(g, m.tile, place);
    // Rows of round tiles running down the slope.
    const half = (side < 2 ? o.w : o.d) / 2, topHalf = (side < 2 ? o.topW : o.topD) / 2;
    const n = Math.floor((half * 2) / spacing);
    for (let k = 0; k <= n; k++) {
      const u = -half + 0.12 + (k * (half * 2 - 0.24)) / n;
      const end = Math.abs(u) <= topHalf ? 1 : (half - Math.abs(u)) / (half - topHalf);
      if (end < 0.12) continue;
      const pts = Array.from({ length: 5 }, (_, i) => {
        const t = (i / 4) * end;
        const h = THREE.MathUtils.lerp(half, topHalf, t);
        return point(side, t, THREE.MathUtils.clamp(u / h, -1, 1), 0.035);
      });
      b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 4, 0.065, 3), m.ridge, place, false);
    }
    // Eave edge and hip ridge.
    const eave = Array.from({ length: 13 }, (_, i) => point(side, 0, (i / 12) * 2 - 1, -0.05));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(eave), 24, 0.11, 5), m.trim, place);
    const hip = Array.from({ length: 6 }, (_, i) => point(side, i / 5, 1, 0.09));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 10, 0.14, 6), m.ridge, place);
  }
}

/** Ridge beam with upswept end tiles. */
export function ridge(b: WorldBuilder, m: RoofMats, x: number, y: number, z: number, len: number, ry = 0): void {
  const at = frame(x, z, ry);
  b.box(len, 0.38, 0.4, m.ridge, at(0, y - 0.05, 0));
  b.box(len + 0.15, 0.1, 0.52, m.trim, at(0, y + 0.33, 0));
  for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(0.36, 0.11, 6, 10, Math.PI * 0.6), m.ridge, { ...at((s * len) / 2, y + 0.55, 0), ry: ry + (s > 0 ? 0 : Math.PI), rz: -Math.PI / 2 });
}

/** A frustum-shaped stone base with battered faces. */
export function stoneBase(b: WorldBuilder, material: THREE.Material, x: number, z: number, w: number, d: number, h: number, batter: number, solid = true): void {
  const g = new THREE.BoxGeometry(w, h, d, 1, 6, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, p.getY(i) / h + 0.5));
    const out = batter * Math.pow(1 - t, 1.8);
    p.setX(i, p.getX(i) + Math.sign(p.getX(i)) * out);
    p.setZ(i, p.getZ(i) + Math.sign(p.getZ(i)) * out);
  }
  g.computeVertexNormals();
  b.add(g, material, { x, z, y: h / 2 });
  if (solid) b.colliders.push({ kind: 'box', x, z, hx: w / 2 + batter, hz: d / 2 + batter });
}

export interface Dressed extends Person {
  /** Keep bare arms and shins (field labour). */
  bare?: boolean;
  swords?: boolean;
  spear?: boolean;
  topknot?: boolean;
  /** Pole carried over the shoulder. */
  pole?: boolean;
}

/**
 * `people` paints sleeves and legs with skin tone, so recolour them, and pin swords, spears and
 * topknots to the figures by following their instance matrices.
 */
export function folk(b: WorldBuilder, list: Dressed[]): void {
  const first = b.scene.children.length;
  people(b, list);
  const [torso, head, arms, legs] = [0, 1, 2, 3].map((i) => b.scene.children[first + i] as THREE.InstancedMesh) as [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];
  const c = new THREE.Color();
  list.forEach((p, i) => {
    if (p.bare) return;
    for (const k of [0, 1]) {
      arms.setColorAt(i * 2 + k, c.set(p.top));
      legs.setColorAt(i * 2 + k, c.set(p.bottom));
    }
  });
  arms.instanceColor!.needsUpdate = legs.instanceColor!.needsUpdate = true;

  const part = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(part))!;
  // Two sheathed swords thrust through the sash, edge up, pointing back.
  const swordGeo = merge([0, 1].flatMap((k) => {
    const len = k ? 0.62 : 0.95, lean = -1.28 + k * 0.16;
    return [
      new THREE.CylinderGeometry(0.022, 0.027, len, 6).rotateX(lean).translate(0, -k * 0.07, -0.22),
      new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6).rotateX(lean).translate(0, -k * 0.07 + 0.15, 0.3 - k * 0.14),
    ];
  }));
  const spearGeo = merge([new THREE.CylinderGeometry(0.022, 0.022, 3.4, 6).translate(0, 0.7, 0), new THREE.ConeGeometry(0.045, 0.36, 6).translate(0, 2.58, 0)]);
  const knotGeo = merge([new THREE.CylinderGeometry(0.028, 0.038, 0.14, 7).rotateX(1.2).translate(0, 0.15, -0.015)]);
  const poleGeo = merge([new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6).rotateX(Math.PI / 2), new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(0, -0.16, 0.85), new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(0, -0.16, -0.85)]);
  const follow = (on: (p: Dressed) => boolean | undefined, geo: THREE.BufferGeometry, mat: THREE.Material, source: THREE.InstancedMesh, offset: [number, number, number]) => {
    const owners = list.flatMap((p, i) => (on(p) ? [i] : []));
    if (!owners.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, owners.length);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    b.scene.add(mesh);
    const m = new THREE.Matrix4(), off = new THREE.Matrix4().makeTranslation(...offset);
    b.onUpdate(() => {
      owners.forEach((o, k) => {
        source.getMatrixAt(o, m);
        mesh.setMatrixAt(k, m.multiply(off));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };
  follow((p) => p.swords, swordGeo, flat(0x1b1310, { roughness: 0.3, metalness: 0.3 }), torso, [-0.22, -0.24, 0]);
  follow((p) => p.spear, spearGeo, flat(0x5a4632, { roughness: 0.6 }), torso, [0.34, -0.2, 0.12]);
  follow((p) => p.topknot, knotGeo, flat(0x100b08), head, [0, 0, -0.01]);
  follow((p) => p.pole, poleGeo, flat(0x8a6a3e), torso, [0.2, 0.3, 0]);
}
