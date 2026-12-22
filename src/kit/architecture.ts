/** Reusable architecture: columns, arches, and buildings whose windows light up at night. */
import * as THREE from 'three';
import type { Place, WorldBuilder } from './builder';

export interface ColumnOptions {
  height: number;
  radius: number;
  material: THREE.Material;
  style?: 'doric' | 'ionic' | 'corinthian' | 'plain';
  solid?: boolean;
  /** Fraction of the shaft that is standing; below 1 gives a ruin or a column under construction. */
  built?: number;
}

export function column(b: WorldBuilder, x: number, z: number, y: number, o: ColumnOptions): void {
  const { radius: r, height: h, material: m } = o, style = o.style ?? 'doric', built = o.built ?? 1;
  const shaft = new THREE.CylinderGeometry(r * 0.82, r, h * built * 0.86, style === 'plain' ? 24 : 64, 6, style === 'plain' ? false : true);
  if (style !== 'plain') { // flutes: scallop the radius
    const p = shaft.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 - 0.07 * Math.abs(Math.sin(a * 10));
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    shaft.computeVertexNormals();
  }
  const base = style === 'doric' ? 0 : h * 0.04;
  if (base) b.add(new THREE.CylinderGeometry(r * 1.12, r * 1.28, base, 24), m, { x, z, y: y + base / 2 });
  b.add(shaft, m, { x, z, y: y + base + (h * built * 0.86) / 2 });
  if (built >= 1) {
    const top = y + base + h * 0.86;
    if (style === 'corinthian') {
      b.add(new THREE.CylinderGeometry(r * 1.25, r * 0.82, h * 0.09, 16), m, { x, z, y: top + h * 0.045 });
      const leaf = new THREE.ConeGeometry(r * 0.22, h * 0.07, 5);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        b.add(leaf.clone(), m, { x: x + Math.cos(a) * r * 0.95, z: z + Math.sin(a) * r * 0.95, y: top + h * 0.04, ry: -a });
      }
      leaf.dispose();
    } else if (style === 'ionic') {
      for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(r * 0.3, r * 0.12, 8, 20), m, { x: x + s * r * 0.95, z, y: top + h * 0.01 });
      b.box(r * 2.2, h * 0.035, r * 1.7, m, { x, z, y: top + h * 0.025 });
    } else {
      b.add(new THREE.CylinderGeometry(r * 1.18, r * 0.82, h * 0.05, 24), m, { x, z, y: top + h * 0.025 });
    }
    b.box(r * 2.5, h - base - h * 0.95, r * 2.5, m, { x, z, y: y + base + h * 0.95 });
  }
  if (o.solid ?? true) b.colliders.push({ kind: 'circle', x, z, r: r * 1.1 });
}

/** A wall pierced by round arches, along local x. Each pier gets a collider. */
export function arcade(b: WorldBuilder, o: { x: number; z: number; y?: number; ry?: number; bays: number; bayWidth: number; height: number; depth: number; material: THREE.Material; solid?: boolean }): void {
  const W = o.bays * o.bayWidth, pier = o.bayWidth * 0.22, open = o.bayWidth - pier;
  const spring = Math.max(0.2, o.height - open / 2 - o.height * 0.14);
  const shape = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(-W / 2, o.height), new THREE.Vector2(W / 2, o.height), new THREE.Vector2(W / 2, 0)]);
  for (let i = 0; i < o.bays; i++) {
    const cx = -W / 2 + (i + 0.5) * o.bayWidth;
    const hole = new THREE.Path();
    hole.moveTo(cx - open / 2, 0.001);
    hole.lineTo(cx + open / 2, 0.001);
    hole.lineTo(cx + open / 2, spring);
    hole.absarc(cx, spring, open / 2, 0, Math.PI, false);
    hole.lineTo(cx - open / 2, 0.001);
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: o.depth, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, -o.depth / 2);
  b.add(g, o.material, { x: o.x, y: o.y ?? 0, z: o.z, ry: o.ry ?? 0 });
  if (o.solid ?? true) {
    const cos = Math.cos(o.ry ?? 0), sin = Math.sin(o.ry ?? 0);
    for (let i = 0; i <= o.bays; i++) {
      const lx = -W / 2 + i * o.bayWidth;
      b.colliders.push({ kind: 'box', x: o.x + cos * lx, z: o.z - sin * lx, hx: pier / 2, hz: o.depth / 2, rot: o.ry ?? 0 });
    }
  }
}

export interface BuildingOptions {
  x: number; z: number; y?: number; ry?: number;
  w: number; d: number; h: number;
  wall: THREE.Material;
  trim?: THREE.Material;
  roof?: { kind: 'flat' | 'gable' | 'hip'; material: THREE.Material; height?: number };
  /** Window grid on all four faces; omit for blank walls. */
  windows?: { floors: number; spacing: number; width: number; height: number; glow?: number; frame?: THREE.Material };
  door?: boolean;
  solid?: boolean;
}

const glass = new WeakMap<WorldBuilder, Map<string, THREE.MeshStandardMaterial>>();

/** Window glass that stays dark by day and lights up at night. About a third of panes stay dark. */
export function windowMaterial(b: WorldBuilder, color = 0xffc878, strength = 1.3): THREE.MeshStandardMaterial {
  let byColor = glass.get(b);
  if (!byColor) glass.set(b, (byColor = new Map()));
  const key = `${color}:${strength}`;
  let m = byColor.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: 0x3a5270, roughness: 0.08, metalness: 0.75, emissive: color, emissiveIntensity: 0 });
    byColor.set(key, m);
    const mat = m;
    b.onUpdate((_, c) => { mat.emissiveIntensity = Math.max(0, 1 - c.daylight * 1.4) * strength; });
  }
  return m;
}

export function building(b: WorldBuilder, o: BuildingOptions): void {
  const y = o.y ?? 0, ry = o.ry ?? 0;
  const local = (lx: number, ly: number, lz: number, extraRy = 0): Place => {
    const cos = Math.cos(ry), sin = Math.sin(ry);
    return { x: o.x + cos * lx + sin * lz, y: y + ly, z: o.z - sin * lx + cos * lz, ry: ry + extraRy };
  };
  b.box(o.w, o.h, o.d, o.wall, { x: o.x, z: o.z, y, ry, solid: o.solid ?? true });
  const trim = o.trim ?? o.wall;
  const rh = o.roof?.height ?? Math.min(o.w, o.d) * 0.3;
  if (o.roof?.kind === 'gable') b.roof(o.w + 0.5, rh, o.d + 0.6, o.roof.material, local(0, o.h, 0));
  else if (o.roof?.kind === 'hip') {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
    g.computeVertexNormals();
    b.add(g, o.roof.material, { ...local(0, o.h + rh / 2, 0), s: [o.w + 0.8, rh, o.d + 0.8] });
  } else if (o.roof) b.box(o.w + 0.3, o.roof.height ?? 0.35, o.d + 0.3, o.roof.material, { x: o.x, z: o.z, y: y + o.h, ry });

  const win = o.windows;
  if (win) {
    const pane = windowMaterial(b, win.glow);
    const dark = windowMaterial(b, 0x000000, 0);
    const floorH = o.h / win.floors;
    const faces: [number, number, number][] = [[o.w, o.d / 2, 0], [o.w, o.d / 2, Math.PI], [o.d, o.w / 2, Math.PI / 2], [o.d, o.w / 2, -Math.PI / 2]];
    const plane = new THREE.PlaneGeometry(win.width, win.height);
    for (const [len, out, turn] of faces) {
      const cols = Math.max(1, Math.floor(len / win.spacing));
      for (let f = 0; f < win.floors; f++) for (let c = 0; c < cols; c++) {
        const along = (c - (cols - 1) / 2) * win.spacing;
        if (o.door !== false && turn === 0 && f === 0 && Math.abs(along) < win.spacing * 0.6) continue;
        const cy = f * floorH + floorH * 0.55;
        const at = (dist: number): Place => local(Math.sin(turn) * dist + Math.cos(turn) * along, cy, Math.cos(turn) * dist - Math.sin(turn) * along, turn);
        b.add(plane.clone(), b.random() < 0.34 ? dark : pane, at(out + 0.02), false, false);
        const sill = at(out + 0.05);
        b.box(win.width + 0.16, 0.1, 0.14, win.frame ?? trim, { ...sill, y: (sill.y ?? 0) - win.height / 2 - 0.1 });
        b.box(win.width + 0.12, 0.1, 0.1, win.frame ?? trim, { ...sill, y: (sill.y ?? 0) + win.height / 2 });
        b.box(0.05, win.height, 0.06, win.frame ?? trim, { ...sill, y: (sill.y ?? 0) - win.height / 2 });
      }
    }
    plane.dispose();
  }
  if (o.door !== false) b.box(1.2, 2.2, 0.1, trim, local(0, 0, o.d / 2 + 0.05));
  b.minimap.push({ type: 'rect', x: o.x, z: o.z, w: o.w, h: o.d, color: '#6d6252' });
}

