/** Local helpers for the medieval town. Candidates for the shared kit. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldBuilder } from '../../kit/builder';
import { people, type Person } from '../../kit/people';

/** Local-to-world placement for a structure at (x, z) turned by ry. */
export function frame(x: number, z: number, ry: number) {
  const cos = Math.cos(ry), sin = Math.sin(ry);
  return (lx: number, y: number, lz: number, rx = 0, rz = 0) => ({ x: x + cos * lx + sin * lz, y, z: z - sin * lx + cos * lz, ry, rx, rz });
}

/** `people` paints sleeves and hose with skin tone; recolour them so tunics have sleeves. */
export function clothed(b: WorldBuilder, list: (Person & { bare?: boolean })[]): void {
  const first = b.scene.children.length;
  people(b, list);
  const arms = b.scene.children[first + 2] as THREE.InstancedMesh, legs = b.scene.children[first + 3] as THREE.InstancedMesh;
  const c = new THREE.Color();
  list.forEach((p, i) => {
    for (const k of [0, 1]) {
      if (!p.bare) arms.setColorAt(i * 2 + k, c.set(p.top));
      legs.setColorAt(i * 2 + k, c.set(p.bottom));
    }
  });
  arms.instanceColor!.needsUpdate = legs.instanceColor!.needsUpdate = true;
}

/** Material that glows like firelight or lamplight after dusk. */
export function lamp(b: WorldBuilder, color: number, emissive: number, strength: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0, roughness: 0.9 });
  b.onUpdate((_, c) => { m.emissiveIntensity = Math.max(0, 1 - c.daylight * 1.5) * strength; });
  return m;
}

/** Wall pierced by pointed (early Gothic) arches, along local x. */
export function pointedArcade(b: WorldBuilder, o: { x: number; z: number; y?: number; ry?: number; bays: number; bayWidth: number; height: number; depth: number; material: THREE.Material; solid?: boolean }): void {
  const W = o.bays * o.bayWidth, pier = o.bayWidth * 0.24, open = o.bayWidth - pier;
  const rise = open * 0.82, spring = Math.max(0.3, o.height - rise - o.height * 0.1);
  const shape = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(-W / 2, o.height), new THREE.Vector2(W / 2, o.height), new THREE.Vector2(W / 2, 0)]);
  for (let i = 0; i < o.bays; i++) {
    const cx = -W / 2 + (i + 0.5) * o.bayWidth, h = open / 2;
    const hole = new THREE.Path();
    hole.moveTo(cx - h, 0.001);
    hole.lineTo(cx + h, 0.001);
    hole.lineTo(cx + h, spring);
    hole.quadraticCurveTo(cx + h, spring + rise * 0.65, cx, spring + rise);
    hole.quadraticCurveTo(cx - h, spring + rise * 0.65, cx - h, spring);
    hole.lineTo(cx - h, 0.001);
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: o.depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -o.depth / 2);
  b.add(g, o.material, { x: o.x, y: o.y ?? 0, z: o.z, ry: o.ry ?? 0 });
  if (o.solid ?? true) {
    const at = frame(o.x, o.z, o.ry ?? 0);
    for (let i = 0; i <= o.bays; i++) {
      const p = at(-W / 2 + i * o.bayWidth, 0, 0);
      b.colliders.push({ kind: 'box', x: p.x, z: p.z, hx: pier / 2, hz: o.depth / 2, rot: o.ry ?? 0 });
    }
  }
}

export interface HouseMats { daub: THREE.Material[]; beam: THREE.Material; thatch: THREE.Material; door: THREE.Material; shutter: THREE.Material; hearth: THREE.Material; plinth: THREE.Material }

/** Timber-framed, wattle-and-daub house with a steep thatched roof. Front faces local +z. */
export function cottage(b: WorldBuilder, m: HouseMats, x: number, z: number, w: number, d: number, h: number, ry: number): void {
  const at = frame(x, z, ry);
  const daub = b.pick(m.daub);
  b.box(w + 0.16, 0.35, d + 0.16, m.plinth, { x, z, ry });
  b.box(w, h, d, daub, { x, z, ry, solid: true });
  const two = h > 3.4;
  // Frame on all four faces: posts, studs, rails and braces.
  const faces: [number, number, number][] = [[w, d / 2, 0], [w, d / 2, Math.PI], [d, w / 2, Math.PI / 2], [d, w / 2, -Math.PI / 2]];
  faces.forEach(([len, out, turn], f) => {
    const face = frame(at(Math.sin(turn) * out, 0, Math.cos(turn) * out).x, at(Math.sin(turn) * out, 0, Math.cos(turn) * out).z, ry + turn);
    const bays = Math.max(2, Math.round(len / 1.35)), step = len / bays;
    for (let i = 0; i <= bays; i++) {
      const t = i === 0 || i === bays ? 0.2 : 0.11;
      b.box(t, h, 0.09, m.beam, face(-len / 2 + i * step, 0, 0.02));
    }
    for (const y of two ? [0.3, h * 0.5, h - 0.16] : [0.3, h * 0.55, h - 0.16]) b.box(len + 0.1, 0.16, 0.11, m.beam, face(0, y, 0.025));
    const braceH = h * 0.42, angle = Math.atan2(step, braceH);
    for (const s of [-1, 1]) {
      const bx = s * (len / 2 - step / 2);
      const len2 = Math.hypot(step, braceH);
      b.box(0.1, len2, 0.07, m.beam, face(bx, h - 0.16 - braceH / 2 - len2 / 2, 0.03, 0, s * angle));
    }
    // Unglazed openings with shutters.
    const rows = two ? [h * 0.66] : [h * 0.55];
    for (const y of rows) for (let i = 1; i < bays - 1; i += 2) {
      const cx = -len / 2 + (i + 0.5) * step;
      if (f === 0 && !two && Math.abs(cx) < 0.9) continue;
      if (f === 1 && b.random() < 0.5) continue;
      b.box(0.52, 0.6, 0.05, b.random() < 0.7 ? m.hearth : m.door, face(cx, y + 0.12, 0.03));
      b.box(0.66, 0.08, 0.14, m.beam, face(cx, y + 0.04, 0.06));
      b.box(0.04, 0.6, 0.05, m.beam, face(cx, y + 0.12, 0.07));
      b.box(0.3, 0.62, 0.05, m.shutter, { ...face(cx + 0.44, y + 0.11, 0.14), ry: ry + turn + 0.45 });
    }
  });
  const door = at(0, 0, d / 2 + 0.06);
  b.box(0.95, 1.9, 0.07, m.door, door);
  b.box(1.25, 0.16, 0.16, m.beam, at(0, 1.9, d / 2 + 0.08));
  for (const s of [-0.56, 0.56]) b.box(0.14, 1.95, 0.14, m.beam, at(s, 0, d / 2 + 0.08));
  b.box(1.3, 0.14, 0.55, m.plinth, at(0, 0, d / 2 + 0.3));
  // Roof: daub gable, then thatch slopes with deep eaves.
  const rh = d * 0.62;
  b.roof(w - 0.02, rh, d, daub, { x, y: h, z, ry });
  for (const s of [-1, 1]) {
    const end = frame(at(s * (w / 2), 0, 0).x, at(s * (w / 2), 0, 0).z, ry + (s * Math.PI) / 2);
    b.box(0.14, rh * 0.95, 0.08, m.beam, end(0, h, 0.02));
    b.box(d * 0.56, 0.14, 0.09, m.beam, end(0, h + rh * 0.42, 0.02));
    b.box(d, 0.16, 0.1, m.beam, end(0, h - 0.02, 0.025));
  }
  const slope = Math.atan2(rh, d / 2), run = d / 2 + 0.55, len = run / Math.cos(slope);
  for (const s of [-1, 1]) {
    const p = at(0, h + rh - (run / 2) * Math.tan(slope) - 0.12, (s * run) / 2);
    b.add(new THREE.BoxGeometry(w + 0.7, 0.3, len), m.thatch, { ...p, y: p.y + 0.14, rx: s * slope });
  }
  b.add(new THREE.CylinderGeometry(0.24, 0.24, w + 0.8, 8).rotateZ(Math.PI / 2), m.thatch, { x, y: h + rh + 0.08, z, ry });
  b.minimap.push({ type: 'rect', x, z, w: Math.abs(Math.cos(ry)) * w + Math.abs(Math.sin(ry)) * d, h: Math.abs(Math.sin(ry)) * w + Math.abs(Math.cos(ry)) * d, color: '#8a6d45' });
}

/** Merge a list of placed parts into one mesh, for things that move as a unit. */
export function rig(material: THREE.Material, parts: THREE.BufferGeometry[]): THREE.Mesh {
  const flatParts = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flatParts)!;
  parts.forEach((g) => g.dispose());
  return new THREE.Mesh(merged, material);
}
