/** Flocks and quadrupeds. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

/** One continuous skin through elliptical cross-sections [y, z, halfWidth, halfHeight]. */
function loft(rings: [number, number, number, number][], sides = 18): THREE.BufferGeometry {
  const curveA = new THREE.CatmullRomCurve3(rings.map(([y, z]) => new THREE.Vector3(0, y, z)));
  const curveB = new THREE.CatmullRomCurve3(rings.map(([, , w, h]) => new THREE.Vector3(w, h, 0)));
  const steps = rings.length * 5;
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = curveA.getPoint(t), r = curveB.getPoint(t), d = curveA.getTangent(t);
    const up = new THREE.Vector3(0, d.z, -d.y).normalize(); // perpendicular to the spine, in the y/z plane
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const u = Math.sin(a) * Math.max(0.001, r.y);
      pos.push(Math.cos(a) * Math.max(0.001, r.x), c.y + up.y * u, c.z + up.z * u);
      uv.push(k / sides, t);
      if (i < steps && k < sides) {
        const p = i * (sides + 1) + k, q = p + sides + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Procedural animal (ox, donkey, sauropod, theropod, horned dinosaur) walking a loop. */
export function beast(b: WorldBuilder, o: Beast): THREE.Group {
  const L = o.length, g = new THREE.Group();
  const skin = flat(o.color, { roughness: 0.95, side: THREE.DoubleSide });
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const hip = L * (o.legs === 2 ? 0.5 : 0.4);
  const neck = (o.neck ?? 0.22) * L, tail = (o.tail ?? 0.35) * L;
  const headY = hip + neck * 0.75, headZ = L * 0.34 + neck * 0.65;
  const ring = (y: number, z: number, w: number, h: number): [number, number, number, number] => [y, z, w * L, h * L];
  add(skin, loft([
    ring(hip * 0.55, -L * 0.3 - tail, 0.004, 0.004),
    ring(hip * 0.72, -L * 0.3 - tail * 0.6, 0.03, 0.035),
    ring(hip * 0.95, -L * 0.3 - tail * 0.2, 0.07, 0.08),
    ring(hip + L * 0.03, -L * 0.22, 0.14, 0.16),
    ring(hip, -L * 0.02, 0.17, 0.19),
    ring(hip + L * 0.02, L * 0.18, 0.15, 0.17),
    ring(hip + L * 0.06, L * 0.3, 0.095, 0.11),
    ring(hip + (headY - hip) * 0.6, L * 0.3 + (headZ - L * 0.3) * 0.55, 0.055, 0.065),
    ring(headY, headZ, 0.052, 0.058),
    ring(headY + L * 0.005, headZ + L * 0.07, 0.066, 0.062),
    ring(headY - L * 0.02, headZ + L * 0.15, 0.038, 0.036),
    ring(headY - L * 0.028, headZ + L * 0.185, 0.004, 0.004),
  ]));
  const eye = flat(0x0a0a08, { roughness: 0.2 });
  const dot = new THREE.SphereGeometry(L * 0.012, 8, 6);
  for (const s of [-1, 1]) add(eye, dot, s * L * 0.062, headY + L * 0.022, headZ + L * 0.07);
  if (o.horns) {
    const horn = flat(0xd9ccaa);
    const cone = new THREE.ConeGeometry(L * 0.018, L * 0.17, 9).translate(0, L * 0.085, 0);
    for (let i = 0; i < o.horns; i++) add(horn, cone, (i - (o.horns - 1) / 2) * L * 0.07, headY + L * 0.045, headZ + L * 0.08).rotation.x = 0.95;
    add(skin, new THREE.SphereGeometry(L * 0.14, 20, 12).scale(1, 0.95, 0.16), 0, headY + L * 0.06, headZ - L * 0.01).rotation.x = -0.5;
  }
  const legGeo = mergeGeometries([
    new THREE.SphereGeometry(L * 0.062, 12, 10).scale(0.8, 1.5, 1.1).translate(0, -L * 0.04, 0).toNonIndexed(),
    new THREE.CylinderGeometry(L * 0.045, L * 0.028, hip, 10).translate(0, -hip / 2, 0).toNonIndexed(),
    new THREE.SphereGeometry(L * 0.038, 10, 6).scale(1, 0.5, 1.4).translate(0, -hip + L * 0.015, L * 0.012).toNonIndexed(),
  ])!;
  const zs = o.legs === 2 ? [-0.04] : [0.19, -0.19];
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
