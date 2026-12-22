/** Flocks and quadrupeds. */
import * as THREE from 'three';
import type { WorldBuilder } from './builder';
import { flat } from './materials';

/** Birds (or drones / pterosaurs) circling with flapping wings. */
export function flock(b: WorldBuilder, count: number, centre: [number, number, number], radius: number, color = 0x2b2b30, size = 1): void {
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.15, 1.1, 0, -0.1], 3));
  wing.computeVertexNormals();
  const mat = flat(color, { side: THREE.DoubleSide });
  const n = b.count(count);
  const left = new THREE.InstancedMesh(wing, mat, n), right = new THREE.InstancedMesh(wing, mat, n);
  left.frustumCulled = right.frustumCulled = false;
  b.scene.add(left, right);
  const birds = Array.from({ length: n }, () => ({ r: b.rand(0.35, 1) * radius, a: b.rand(0, 6.28), h: b.rand(-4, 6), s: b.rand(0.06, 0.16), f: b.rand(5, 9) }));
  const o = new THREE.Object3D();
  b.onUpdate((dt, c) => {
    birds.forEach((q, i) => {
      q.a += dt * q.s;
      const flap = Math.sin(c.time * q.f / Math.sqrt(size) + i) * 0.7;
      o.position.set(centre[0] + Math.cos(q.a) * q.r, centre[1] + q.h + Math.sin(q.a * 3) * 1.5, centre[2] + Math.sin(q.a) * q.r);
      for (const [mesh, side] of [[left, 1], [right, -1]] as const) {
        o.rotation.set(0, -q.a, flap * side, 'YXZ');
        o.scale.set(side * size, size, size);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      }
    });
    left.instanceMatrix.needsUpdate = right.instanceMatrix.needsUpdate = true;
  });
}

export interface Beast {
  path: [number, number][];
  /** Body length in metres. */
  length: number;
  color: number;
  speed?: number;
  neck?: number;
  tail?: number;
  legs?: 2 | 4;
  horns?: number;
}

/** Procedural animal (ox, horse, sauropod, theropod, horned dinosaur) walking a loop. */
export function beast(b: WorldBuilder, o: Beast): THREE.Group {
  const L = o.length, g = new THREE.Group();
  const skin = flat(o.color, { roughness: 0.95, flatShading: false });
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.x = rx;
    g.add(m);
    return m;
  };
  const hip = L * (o.legs === 2 ? 0.5 : 0.36);
  add(skin, sphere, 0, hip, 0, L * 0.17, L * 0.18, L * 0.36);
  const chain = (from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, n: number, sag: number) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = r0 + (r1 - r0) * t;
      const p = from.clone().lerp(to, t);
      add(skin, sphere, p.x, p.y - Math.sin(t * Math.PI) * sag, p.z, r, r, r * 1.6);
    }
  };
  const neck = (o.neck ?? 0.22) * L;
  const headAt = new THREE.Vector3(0, hip + neck * 0.75, L * 0.34 + neck * 0.65);
  chain(new THREE.Vector3(0, hip + L * 0.05, L * 0.28), headAt, L * 0.1, L * 0.055, 8, -neck * 0.05);
  add(skin, sphere, 0, headAt.y, headAt.z + L * 0.06, L * 0.065, L * 0.06, L * 0.12);
  const eye = flat(0x0a0a08, { roughness: 0.2 });
  for (const s of [-1, 1]) add(eye, sphere, s * L * 0.052, headAt.y + L * 0.02, headAt.z + L * 0.1, L * 0.012, L * 0.012, L * 0.012);
  if (o.horns) {
    const horn = flat(0xd9ccaa);
    const cone = new THREE.ConeGeometry(L * 0.018, L * 0.16, 8);
    for (let i = 0; i < o.horns; i++) add(horn, cone, (i - (o.horns - 1) / 2) * L * 0.07, headAt.y + L * 0.09, headAt.z + L * 0.1, 1, 1, 1, 0.9);
    add(skin, sphere, 0, headAt.y + L * 0.05, headAt.z - L * 0.02, L * 0.14, L * 0.13, L * 0.025);
  }
  const tail = (o.tail ?? 0.35) * L;
  chain(new THREE.Vector3(0, hip, -L * 0.28), new THREE.Vector3(0, hip * 0.55, -L * 0.3 - tail), L * 0.1, L * 0.018, 10, -tail * 0.08);
  const legGeo = new THREE.CylinderGeometry(L * 0.045, L * 0.032, hip, 10);
  legGeo.translate(0, -hip / 2, 0);
  const zs = o.legs === 2 ? [-0.04] : [0.2, -0.2];
  const legs = zs.flatMap((z, row) => [-1, 1].map((s) => ({ m: add(skin, legGeo, s * L * 0.12, hip, z * L), phase: (s > 0 ? 0 : Math.PI) + row * Math.PI })));
  b.object(g);
  let [x, z] = o.path[0]!;
  let seg = 1 % o.path.length, yaw = 0, t = b.rand(0, 6);
  b.onUpdate((dt, c) => {
    const [tx, tz] = o.path[seg]!;
    const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz), speed = o.speed ?? 0.8;
    const close = Math.hypot(c.playerPosition.x - x, c.playerPosition.z - z) < L * 0.8;
    if (d < 0.5) seg = (seg + 1) % o.path.length;
    else if (!close && speed > 0) {
      x += (dx / d) * speed * dt;
      z += (dz / d) * speed * dt;
      yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw)) * Math.min(1, dt * 2);
      t += dt * speed * 5 / Math.max(1, L * 0.25);
    }
    g.position.set(x, b.groundHeight(x, z), z);
    g.rotation.y = yaw;
    for (const l of legs) l.m.rotation.x = Math.sin(t + l.phase) * (close ? 0 : 0.35);
  });
  return g;
}
