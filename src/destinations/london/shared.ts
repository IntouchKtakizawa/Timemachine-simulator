/** Local helpers shared by the London and New York destinations. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Place, type WorldBuilder, matrix } from '../../kit/builder';
import type { Collider } from '../../core/types';

const night = (daylight: number) => Math.max(0, 1 - daylight * 1.4);

/** Emissive material that comes on at dusk (and, a little, in fog or rain). */
export function nightGlow(b: WorldBuilder, color: number, strength = 1.8, day = 0.05): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x2a2418, roughness: 0.3, emissive: color, emissiveIntensity: day });
  b.onUpdate((_, c) => {
    const gloom = c.weather === 'fog' || c.weather === 'rain' || c.weather === 'snow' ? 0.3 : 0;
    m.emissiveIntensity = day + Math.max(night(c.daylight), gloom) * strength;
  });
  return m;
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.owned = true;
  return t;
}

/** Painted signboard with invented lettering, facing local +z. */
export function sign(b: WorldBuilder, text: string, w: number, h: number, p: Place, bg = '#1d2a22', fg = '#e8d9a8'): void {
  const map = canvasTexture(512, Math.max(64, Math.round((512 * h) / w)), (g) => {
    const { width: W, height: H } = g.canvas;
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(7, 7, W - 14, H - 14);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      let size = (H / lines.length) * 0.62;
      g.font = `bold ${size}px Georgia, serif`;
      const wide = g.measureText(line).width;
      if (wide > W - 40) size *= (W - 40) / wide;
      g.font = `bold ${size}px Georgia, serif`;
      g.fillText(line, W / 2, ((i + 0.5) * H) / lines.length + 2);
    });
  });
  b.add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), p, false);
}

/** Soft pools of light on the ground under lamps: far cheaper than real lights. */
export function pools(b: WorldBuilder, spots: { x: number; z: number; r: number }[], color = 0xffa64a, strength = 0.55): void {
  const map = canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  });
  const mat = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  b.instanced(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat, spots.map((s) => ({ x: s.x, z: s.z, y: 0.11, s: [s.r, 1, s.r] })), undefined, false);
  b.onUpdate((_, c) => { mat.opacity = night(c.daylight) * strength; });
  b.onDispose(() => map.dispose());
}

/** Smoke or steam: puffs are left behind in world space, so a moving source leaves a trail. */
export function puffs(b: WorldBuilder, source: () => THREE.Vector3, o: { color: number; size: number; life: number; rise: number; wind?: number; count?: number; opacity?: number }): void {
  const n = b.count(o.count ?? 60);
  const pos = new Float32Array(n * 3), age = new Float32Array(n).fill(1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const uniforms = { uColor: { value: new THREE.Color(o.color) }, uSize: { value: o.size }, uOpacity: { value: o.opacity ?? 0.4 }, uLight: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute float age; uniform float uSize; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(220.0, uSize * (0.35 + age * 1.5) * 700.0 / max(0.5, -mv.z));
        vA = smoothstep(0.0, 0.08, age) * (1.0 - age);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity, uLight; varying float vA;
      void main() {
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * uOpacity * vA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor * uLight, a);
      }`,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  b.scene.add(points);
  let started = false;
  b.onUpdate((dt, c) => {
    const s = source();
    uniforms.uLight.value = 0.25 + c.daylight * 0.75;
    for (let i = 0; i < n; i++) {
      if (!started) { age[i] = i / n; pos.set([s.x + age[i]! * (o.wind ?? 1) * o.life, s.y + age[i]! * o.rise * o.life, s.z], i * 3); }
      age[i]! += dt / o.life;
      if (age[i]! >= 1) {
        age[i]! %= 1;
        pos.set([s.x + (b.random() - 0.5) * 0.4, s.y, s.z + (b.random() - 0.5) * 0.4], i * 3);
      }
      pos[i * 3]! += (o.wind ?? 1) * dt;
      pos[i * 3 + 1]! += o.rise * dt;
      pos[i * 3 + 2]! += Math.sin(c.time + i) * dt * 0.25;
    }
    started = true;
    g.attributes.position!.needsUpdate = true;
    g.attributes.age!.needsUpdate = true;
  });
}

/** Shared by every non-glowing part of moving things, so each rig is a single draw call. */
const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15, side: THREE.DoubleSide });

/** Collects parts, then emits one vertex-coloured mesh (plus one per emissive material). */
export class Rig {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(geo: THREE.BufferGeometry, mat: THREE.Material, p: Place = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    g.applyMatrix4(matrix(p));
    const m = mat as THREE.MeshStandardMaterial;
    const glows = m.emissive.getHex() !== 0;
    if (!glows) {
      const col = new Float32Array(g.attributes.position!.count * 3);
      for (let i = 0; i < col.length; i += 3) m.color.toArray(col, i);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.deleteAttribute('uv');
    }
    const key = glows ? mat : painted;
    let list = this.parts.get(key);
    if (!list) this.parts.set(key, (list = []));
    list.push(g);
    return this;
  }
  box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), mat, { x, y, z, rx, ry, rz });
  }
  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [mat, list] of this.parts) {
      group.add(new THREE.Mesh(mergeGeometries(list)!, mat));
      list.forEach((g) => g.dispose());
    }
    this.parts.clear();
    return group;
  }
}

/** Pair of spoked wheels on one axle (one draw call), spinning about local x. */
export function axle(r: number, halfTrack: number, rimMat: THREE.Material, spokeMat: THREE.Material, spokes = 10, tyre = 0.06): THREE.Group {
  const rig = new Rig();
  for (const x of [-halfTrack, halfTrack]) {
    rig.add(new THREE.TorusGeometry(r - tyre, tyre, 6, 20).rotateY(Math.PI / 2), rimMat, { x });
    for (let i = 0; i < spokes / 2; i++) rig.box(0.04, (r - tyre) * 2, 0.05, spokeMat, x, 0, 0, (i / spokes) * Math.PI * 2);
    rig.add(new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.16, 10).rotateZ(Math.PI / 2), spokeMat, { x });
  }
  return rig.build();
}

export interface Vehicle {
  /** Built facing local +z, origin on the ground at the centre. */
  object: THREE.Group;
  /** Half width and half length of the footprint. */
  half: [number, number];
  wheels?: { node: THREE.Object3D; r: number }[];
  /** Called every frame with the distance moved, for legs and trailers. */
  animate?: (moved: number, time: number) => void;
}

/**
 * Drive vehicles along a polyline. They keep their spacing, wait for the player and block movement.
 * With `closed` false the route wraps from its end back to its start (put both out of sight).
 */
export function traffic(b: WorldBuilder, route: [number, number][], closed: boolean, speed: number, vehicles: Vehicle[]): void {
  const pts = closed ? [...route, route[0]!] : route;
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]));
  const total = lens.reduce((a, c) => a + c, 0);
  const at = (s: number): [number, number] => {
    let d = ((s % total) + total) % total, i = 0;
    while (i < lens.length - 1 && d > lens[i]!) d -= lens[i++]!;
    const k = d / lens[i]!;
    return [pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * k, pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * k];
  };
  const cars = vehicles.map((v, i) => {
    const collider: Extract<Collider, { kind: 'box' }> = { kind: 'box', x: 0, z: 0, hx: v.half[0], hz: v.half[1], rot: 0 };
    b.colliders.push(collider);
    b.object(v.object);
    return { v, s: (total * i) / vehicles.length, speed: 0, collider };
  });
  b.onUpdate((dt, c) => {
    for (const car of cars) {
      const [x, z] = at(car.s);
      const [ax, az] = at(car.s + 1.5), [bx, bz] = at(car.s - 1.5);
      const yaw = Math.atan2(ax - bx, az - bz);
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const dx = c.playerPosition.x - x, dz = c.playerPosition.z - z;
      const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      let blocked = ahead > 0 && ahead < car.v.half[1] + 3.5 && side < car.v.half[0] + 1;
      for (const other of cars) {
        const gap = (other.s - car.s + total) % total;
        if (other !== car && gap < car.v.half[1] + other.v.half[1] + 3) blocked = true;
      }
      car.speed += ((blocked ? 0 : speed) - car.speed) * Math.min(1, dt * (blocked ? 8 : 1.2));
      const moved = car.speed * dt;
      car.s += moved;
      car.v.object.position.set(x, b.groundHeight(x, z), z);
      car.v.object.rotation.y = yaw;
      car.v.object.visible = dx * dx + dz * dz < 65 * 65;
      car.collider.x = x; car.collider.z = z; car.collider.rot = yaw;
      for (const w of car.v.wheels ?? []) w.node.rotation.x += moved / w.r;
      car.v.animate?.(moved, c.time);
    }
  });
}

/** Draught horse with swinging legs, built facing +z. */
export function horse(coat: THREE.Material, dark: THREE.Material): { object: THREE.Group; step: (moved: number) => void } {
  const rig = new Rig();
  rig.add(new THREE.SphereGeometry(0.5, 18, 14), coat, { y: 1.3, s: [0.78, 0.9, 1.5] });
  rig.add(new THREE.SphereGeometry(0.36, 14, 10), coat, { y: 1.34, z: 0.55 });
  rig.add(new THREE.SphereGeometry(0.4, 14, 10), coat, { y: 1.35, z: -0.52 });
  rig.add(new THREE.CylinderGeometry(0.15, 0.3, 0.95, 12), coat, { y: 1.77, z: 0.93, rx: 0.65 });
  rig.add(new THREE.CapsuleGeometry(0.15, 0.36, 4, 10), coat, { y: 2.04, z: 1.37, rx: 2.05 });
  for (const s of [-1, 1]) rig.add(new THREE.ConeGeometry(0.05, 0.18, 6), coat, { x: s * 0.09, y: 2.32, z: 1.22 });
  rig.box(0.07, 0.42, 0.9, dark, 0, 1.95, 0.8, -0.9); // mane
  rig.add(new THREE.ConeGeometry(0.14, 0.85, 8), dark, { y: 1.1, z: -0.98, rx: 0.32 });
  rig.add(new THREE.TorusGeometry(0.32, 0.05, 8, 18), dark, { y: 1.5, z: 0.72, rx: 0.35 }); // collar
  const object = rig.build();
  const legs: { g: THREE.Group; phase: number }[] = [];
  for (const [x, z, phase] of [[-0.22, 0.55, 0], [0.22, 0.55, Math.PI], [-0.22, -0.55, Math.PI], [0.22, -0.55, 0]] as const) {
    const leg = new Rig();
    leg.add(new THREE.CylinderGeometry(0.13, 0.065, 0.6, 8), coat, { y: -0.3 });
    leg.add(new THREE.CylinderGeometry(0.062, 0.055, 0.55, 8), coat, { y: -0.85 });
    leg.add(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8), dark, { y: -1.14 });
    const g = leg.build();
    g.position.set(x, 1.2, z);
    object.add(g);
    legs.push({ g, phase });
  }
  let t = 0;
  return { object, step: (moved) => { t += moved * 3.2; for (const l of legs) l.g.rotation.x = moved > 0.001 ? Math.sin(t + l.phase) * 0.42 : 0; } };
}

/** Tiling facade with a grid of windows: albedo plus a matching night mask. One tile = 4 x 4 windows. */
export function facade(b: WorldBuilder, wall: string, lit = 0xffc070): THREE.MeshStandardMaterial {
  const draw = (mask: boolean) => canvasTexture(256, 256, (g) => {
    g.fillStyle = mask ? '#000' : wall; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const on = (x * 7 + y * 5 + 3) % 8 < 3;
      g.fillStyle = mask ? (on ? '#fff' : '#000') : '#222a33';
      g.fillRect(x * 64 + 18, y * 64 + 12, 28, 40);
      if (!mask) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x * 64 + 15, y * 64 + 52, 34, 4); }
    }
  });
  const map = draw(false), emissiveMap = draw(true);
  for (const t of [map, emissiveMap]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: lit, emissiveIntensity: 0, roughness: 0.8 });
  b.onUpdate((_, c) => { m.emissiveIntensity = night(c.daylight) * 0.9; });
  b.onDispose(() => emissiveMap.dispose());
  return m;
}

/** Box with facade UVs: windows every `bay` metres across and `floor` metres up. Roof is plain. */
export function block(b: WorldBuilder, w: number, h: number, d: number, mat: THREE.Material, roof: THREE.Material, p: Place, bay = 3, floor = 3.6): void {
  const faces: [number, number, number, number][] = [[w, 0, d / 2, 0], [w, 0, -d / 2, Math.PI], [d, w / 2, 0, Math.PI / 2], [d, -w / 2, 0, -Math.PI / 2]];
  const cos = Math.cos(p.ry ?? 0), sin = Math.sin(p.ry ?? 0);
  for (const [len, lx, lz, turn] of faces) {
    const g = new THREE.PlaneGeometry(len, h);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const u = Math.max(1, Math.round(len / bay)) / 4, v = Math.max(1, Math.round(h / floor)) / 4;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    b.add(g, mat, { x: (p.x ?? 0) + cos * lx + sin * lz, z: (p.z ?? 0) - sin * lx + cos * lz, y: (p.y ?? 0) + h / 2, ry: (p.ry ?? 0) + turn }, false, false);
  }
  b.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), roof, { x: p.x, z: p.z, ry: p.ry, y: (p.y ?? 0) + h }, false, false);
}
