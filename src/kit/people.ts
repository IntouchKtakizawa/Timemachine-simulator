/** Articulated, instanced NPCs: all figures share six draw calls and walk, work, idle and look at you. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldBuilder } from './builder';
import { flat } from './materials';

export type Activity = 'walk' | 'idle' | 'work' | 'sit' | 'talk';
export type Headwear = 'none' | 'hair' | 'cloth' | 'brim' | 'helmet' | 'conical' | 'visor';

export interface Person {
  /** Route for walkers (looped); first point is the position for everyone else. */
  path: [number, number][];
  activity?: Activity;
  skin?: number;
  /** Upper garment and limbs. */
  top: number;
  bottom: number;
  /** Long garment (robe, kilt, dress, kimono) instead of visible legs. */
  skirt?: 'none' | 'short' | 'long';
  head?: Headwear;
  headColor?: number;
  yaw?: number;
  speed?: number;
  scale?: number;
}

interface State { p: Person; x: number; z: number; yaw: number; seg: number; phase: number; wait: number }

export function people(b: WorldBuilder, list: Person[]): void {
  const n = list.length;
  if (!n) return;
  for (const p of list) if (p.path.length > 1 && (p.activity ?? 'walk') === 'walk') b.routes.push(p.path);
  const mat = flat(0xffffff, { roughness: 0.9, vertexColors: true });
  const make = (geo: THREE.BufferGeometry, count: number) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = true;
    m.frustumCulled = false;
    b.scene.add(m);
    return m;
  };
  const torso = make(body([
    [new THREE.CapsuleGeometry(0.18, 0.34, 4, 12).scale(1.08, 1, 0.78), 1],
    [new THREE.CapsuleGeometry(0.085, 0.36, 3, 8).rotateZ(Math.PI / 2).translate(0, 0.22, 0), 1], // shoulders
  ]), n);
  // Head geometry carries eyes, nose and neck; vertex colour keeps the eyes dark under any skin tone.
  const head = make(body([
    [new THREE.SphereGeometry(0.128, 16, 14).scale(0.92, 1.08, 0.98), 1],
    [new THREE.CylinderGeometry(0.052, 0.062, 0.14, 10).translate(0, -0.15, -0.005), 0.85],
    [new THREE.ConeGeometry(0.022, 0.055, 6).rotateX(Math.PI / 2).translate(0, -0.012, 0.13), 0.9],
    [new THREE.SphereGeometry(0.016, 6, 5).translate(-0.043, 0.022, 0.113), 0.06],
    [new THREE.SphereGeometry(0.016, 6, 5).translate(0.043, 0.022, 0.113), 0.06],
    [new THREE.BoxGeometry(0.052, 0.01, 0.012).translate(0, -0.058, 0.114), 0.45],
  ]), n);
  const limb = (len: number, r0: number, r1: number) => new THREE.CylinderGeometry(r0, r1, len, 9).translate(0, -len / 2, 0);
  const arms = make(body([
    [limb(0.6, 0.058, 0.036), 1],
    [new THREE.SphereGeometry(0.06, 8, 6), 1],
    [new THREE.SphereGeometry(0.045, 8, 6).scale(0.8, 1.35, 0.55).translate(0, -0.65, 0), 1],
  ]), n * 2);
  const legs = make(body([
    [limb(0.8, 0.092, 0.05), 1],
    [new THREE.BoxGeometry(0.11, 0.07, 0.24).translate(0, -0.825, 0.055), 0.45],
  ]), n * 2);
  const skirtGeo = new THREE.CylinderGeometry(0.19, 0.32, 1, 12, 1, true);
  skirtGeo.translate(0, -0.5, 0);
  const skirts = make(body([[skirtGeo, 1]]), n);
  (skirts.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;

  const hats: Record<Exclude<Headwear, 'none'>, THREE.BufferGeometry> = {
    hair: new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(-0.45),
    cloth: new THREE.SphereGeometry(0.165, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(1, 1, 1.15).rotateX(-0.35),
    brim: new THREE.LatheGeometry([[0, 0.19], [0.13, 0.17], [0.14, 0.06], [0.26, 0.04], [0.27, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 14),
    helmet: new THREE.SphereGeometry(0.165, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0, 0.02, 0),
    conical: new THREE.ConeGeometry(0.33, 0.18, 16, 1, true).translate(0, 0.14, 0),
    visor: new THREE.TorusGeometry(0.14, 0.025, 6, 20, Math.PI).rotateX(Math.PI / 2).translate(0, 0.01, 0),
  };
  const hatMeshes = new Map<string, { mesh: THREE.InstancedMesh; owners: number[] }>();
  list.forEach((p, i) => {
    const kind = p.head ?? 'hair';
    if (kind === 'none') return;
    let e = hatMeshes.get(kind);
    if (!e) hatMeshes.set(kind, (e = { mesh: make(body([[hats[kind], 1]]), list.filter((q) => (q.head ?? 'hair') === kind).length), owners: [] }));
    e.mesh.setColorAt(e.owners.length, new THREE.Color(p.headColor ?? 0x241a14));
    e.owners.push(i);
  });
  for (const g of Object.values(hats)) g.dispose(); // body() works on copies

  const col = new THREE.Color();
  const state: State[] = list.map((p, i) => {
    const skin = p.skin ?? b.pick([0x8d5a3b, 0xa8714b, 0xc68e68, 0x7a4b30, 0xdcae8a]);
    torso.setColorAt(i, col.set(p.top));
    head.setColorAt(i, col.set(skin));
    for (const k of [0, 1]) {
      arms.setColorAt(i * 2 + k, col.set(skin));
      legs.setColorAt(i * 2 + k, col.set(p.skirt && p.skirt !== 'none' ? skin : p.bottom));
    }
    skirts.setColorAt(i, col.set(p.bottom));
    const [x, z] = p.path[0]!;
    return { p, x, z, yaw: p.yaw ?? b.rand(0, 6.28), seg: 1 % p.path.length, phase: b.rand(0, 6.28), wait: 0 };
  });

  const root = new THREE.Object3D(), part = new THREE.Object3D(), m = new THREE.Matrix4(), headMatrix: THREE.Matrix4[] = list.map(() => new THREE.Matrix4());
  const place = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, rz = 0, sy = 1) => {
    part.position.set(x, y, z);
    part.rotation.set(rx, 0, rz);
    part.scale.set(1, sy, 1);
    part.updateMatrix();
    mesh.setMatrixAt(i, m.multiplyMatrices(root.matrix, part.matrix));
    return m;
  };

  b.onUpdate((dt, c) => {
    state.forEach((s, i) => {
      const activity = s.p.activity ?? (s.p.path.length > 1 ? 'walk' : 'idle');
      const dx = c.playerPosition.x - s.x, dz = c.playerPosition.z - s.z;
      const near = dx * dx + dz * dz < 9;
      let moving = false;
      if (activity === 'walk' && s.p.path.length > 1) {
        if (near) s.wait = 1.2; // stop politely rather than walking through the player
        if (s.wait > 0) s.wait -= dt;
        else {
          const [tx, tz] = s.p.path[s.seg]!;
          const ex = tx - s.x, ez = tz - s.z, d = Math.hypot(ex, ez);
          if (d < 0.2) { s.seg = (s.seg + 1) % s.p.path.length; s.wait = b.random() < 0.3 ? 2 : 0; }
          else {
            const step = Math.min(d, (s.p.speed ?? 1.1) * dt);
            s.x += (ex / d) * step;
            s.z += (ez / d) * step;
            turn(s, Math.atan2(ex, ez), dt * 5);
            moving = true;
          }
        }
      }
      if (near && activity !== 'work') turn(s, Math.atan2(dx, dz), dt * 3);
      s.phase += dt * (moving ? (s.p.speed ?? 1.1) * 4.6 : 1.4);
      const swing = moving ? Math.sin(s.phase) * 0.55 : 0;
      const sit = activity === 'sit';
      const bob = moving ? Math.abs(Math.cos(s.phase)) * 0.04 : Math.sin(s.phase) * 0.006;
      const work = activity === 'work' ? (Math.sin(c.time * 2.6 + s.phase) + 1) / 2 : 0;
      const lean = work * 0.5;
      const sc = s.p.scale ?? 1;
      root.position.set(s.x, b.groundHeight(s.x, s.z) + bob - (sit ? 0.45 : 0), s.z);
      root.rotation.y = s.yaw;
      root.scale.setScalar(sc);
      root.updateMatrix();
      const hipY = 0.86;
      const chestZ = Math.sin(lean) * 0.35;
      place(torso, i, 0, hipY + 0.32 - work * 0.06, chestZ, lean);
      headMatrix[i]!.copy(place(head, i, 0, hipY + 0.82 - work * 0.16, chestZ * 2.1, work * 0.25));
      const talk = activity === 'talk' ? Math.max(0, Math.sin(c.time * 1.7 + s.phase * 0.2)) * 0.9 : 0;
      for (const k of [0, 1]) {
        const side = k ? 1 : -1;
        const armRx = -swing * side - work * 1.4 - (k ? talk : 0) - (sit ? 0.5 : 0);
        place(arms, i * 2 + k, side * 0.25, hipY + 0.58 - work * 0.12, chestZ * 1.6, armRx, side * 0.09);
        place(legs, i * 2 + k, side * 0.1, hipY, 0, sit ? -1.5 : swing * side);
      }
      const skirt = s.p.skirt ?? 'none';
      place(skirts, i, 0, skirt === 'none' ? -20 : hipY + 0.14, sit ? 0.12 : 0, sit ? -0.9 : 0, 0, skirt === 'long' ? 0.9 : 0.45);
    });
    for (const { mesh, owners } of hatMeshes.values()) {
      owners.forEach((o, k) => mesh.setMatrixAt(k, headMatrix[o]!));
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const mesh of [torso, head, arms, legs, skirts]) mesh.instanceMatrix.needsUpdate = true;
  });
}

/** Merge parts into one geometry, baking a brightness per part into vertex colours. */
function body(list: [THREE.BufferGeometry, number][]): THREE.BufferGeometry {
  const geos = list.map(([g, shade]) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    c.deleteAttribute('uv');
    c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.attributes.position!.count * 3).fill(shade), 3));
    return c;
  });
  const out = mergeGeometries(geos)!;
  geos.forEach((g) => g.dispose());
  return out;
}

function turn(s: State, target: number, k: number): void {
  const d = Math.atan2(Math.sin(target - s.yaw), Math.cos(target - s.yaw));
  s.yaw += d * Math.min(1, k);
}
