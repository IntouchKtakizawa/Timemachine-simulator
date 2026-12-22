/**
 * Jointed, vertex-painted Late Cretaceous animals. Each species is a small rig (body, tail, neck,
 * jaw, two-part legs); geometry is built once per species and shared by every individual.
 * Model space: metres, feet on y = 0, head toward +z.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldBuilder } from '../../kit/builder';
import { fbm, smoothstep } from '../../kit/math';
import { textureSet } from '../../kit/textures';

type V3 = [number, number, number];
/** [x, y, z, halfWidth, halfHeight] */
type Ring = [number, number, number, number, number];

export type SpeciesName = 'rex' | 'triceratops' | 'edmontosaurus' | 'thescelosaurus' | 'ankylosaurus' | 'azhdarchid' | 'croc';
export type Behaviour = 'walk' | 'graze' | 'watch' | 'rest';

interface Hide { back: number; flank: number; belly: number; stripe: number; freq: number; strength: number }
interface Leg { upper: THREE.BufferGeometry; lower: THREE.BufferGeometry; hip: V3; knee: V3; phase: number; swing: number; bend: number }
interface Species {
  body: THREE.BufferGeometry; bodyAt: V3;
  tail?: THREE.BufferGeometry; tailAt: V3;
  neck: THREE.BufferGeometry; neckAt: V3;
  jaw?: THREE.BufferGeometry; jawAt: V3;
  legs: Leg[];
  /** Neck pitch while feeding (positive lowers the head). */
  graze: number;
  length: number;
}

// ── Geometry helpers ──────────────────────────────────────────

/** Elliptical tube swept through rings. Cross-sections stay square to the path. */
function tube(rings: Ring[], sides = 16, detail = 3): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[0], r[1], r[2])), false, 'centripetal');
  const radii = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[3], r[4], 0)), false, 'centripetal');
  sides = Math.max(6, Math.round(sides * 0.8));
  const steps = (rings.length - 1) * detail;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3();
  let along = 0;
  let last = path.getPoint(0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = path.getPoint(t), r = radii.getPoint(t);
    path.getTangent(t, dir);
    side.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
    up.crossVectors(dir, side).normalize();
    along += c.distanceTo(last);
    last = c;
    const w = Math.max(0.004, r.x), h = Math.max(0.004, r.y);
    const girth = Math.PI * (w + h);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const cs = Math.cos(a) * w, sn = Math.sin(a) * h;
      pos.push(c.x + side.x * cs + up.x * sn, c.y + side.y * cs + up.y * sn, c.z + side.z * cs + up.z * sn);
      uv.push((k / sides) * Math.max(1, Math.round(girth * 1.3)), along * 1.3);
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
  const n = g.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) { // close the shading seam
    const a = i * (sides + 1), z = a + sides;
    v.set(n.getX(a) + n.getX(z), n.getY(a) + n.getY(z), n.getZ(a) + n.getZ(z)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(z, v.x, v.y, v.z);
  }
  return g;
}

function prep(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) return g;
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

/** Countershaded, striped and mottled hide. */
function paint(g: THREE.BufferGeometry, h: Hide): THREE.BufferGeometry {
  const out = prep(g);
  const p = out.attributes.position as THREE.BufferAttribute, n = out.attributes.normal as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const back = new THREE.Color(h.back), flank = new THREE.Color(h.flank), belly = new THREE.Color(h.belly), stripe = new THREE.Color(h.stripe), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
    c.copy(flank).lerp(back, smoothstep(0.15, 0.85, ny)).lerp(belly, smoothstep(0.1, 0.8, -ny));
    const band = Math.sin(z * h.freq + fbm(y * 1.7 + x, z * 0.9, 3) * 7);
    c.lerp(stripe, smoothstep(0.25, 0.75, band) * h.strength * smoothstep(-0.35, 0.35, ny));
    c.multiplyScalar(0.78 + fbm(z * 4.5 + x * 3, y * 4.5, 3) * 0.45);
    c.toArray(col, i * 3);
  }
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/** One flat colour (teeth, horn, claw, eye). */
function tint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const out = prep(g);
  const col = new Float32Array(out.attributes.position!.count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

function merge(list: THREE.BufferGeometry[], pivot: V3): THREE.BufferGeometry {
  const g = mergeGeometries(list, false);
  if (!g) throw new Error('creature merge failed');
  list.forEach((x) => x.dispose());
  g.translate(-pivot[0], -pivot[1], -pivot[2]);
  g.computeBoundingSphere();
  return g;
}

/** Tapered spike from `from` to `to`, optionally bowed toward `bow`. */
function spike(from: V3, to: V3, r: number, color: number, bow: V3 = [0, 0, 0], sides = 8): THREE.BufferGeometry {
  const at = (t: number, k: number): Ring => [
    from[0] + (to[0] - from[0]) * t + bow[0] * Math.sin(Math.PI * t), from[1] + (to[1] - from[1]) * t + bow[1] * Math.sin(Math.PI * t),
    from[2] + (to[2] - from[2]) * t + bow[2] * Math.sin(Math.PI * t), r * k, r * k,
  ];
  return tint(tube([at(0, 1), at(0.35, 0.76), at(0.7, 0.42), at(1, 0.02)], sides, 1), color);
}

function blob(at: V3, sx: number, sy: number, sz: number, segments = 10): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, segments, Math.max(6, segments - 3)).scale(sx, sy, sz).translate(...at);
}

function eyes(x: number, y: number, z: number, r: number, iris = 0xd89a1c): THREE.BufferGeometry[] {
  return [-1, 1].flatMap((s) => [
    tint(blob([s * x, y, z], r * 0.7, r, r), iris),
    tint(blob([s * (x + r * 0.55), y, z + r * 0.1], r * 0.3, r * 0.6, r * 0.32, 8), 0x050403),
    tint(blob([s * (x + r * 0.78), y + r * 0.28, z + r * 0.4], r * 0.09, r * 0.12, r * 0.12, 6), 0xffffff),
  ]);
}

/** Splayed toes with claws, or a hoofed pad. */
function foot(hide: Hide, x: number, z: number, r: number, toes: number, claw: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < toes; i++) {
    const a = (i - (toes - 1) / 2) * 0.48;
    const tx = x + Math.sin(a) * r * 3, tz = z + Math.cos(a) * r * 3;
    out.push(paint(tube([[x, r * 1.1, z - r * 0.4, r * 0.8, r * 0.8], [(x + tx) / 2, r * 0.85, (z + tz) / 2, r * 0.6, r * 0.6], [tx, r * 0.5, tz, r * 0.38, r * 0.42]], 10, 3), hide));
    out.push(spike([tx, r * 0.6, tz - r * 0.2], [tx + Math.sin(a) * claw, 0.02, tz + Math.cos(a) * claw], r * 0.32, 0x2a231b, [0, claw * 0.35, 0], 6));
  }
  return out;
}

// ── Species ───────────────────────────────────────────────────

/** Two-legged animals: theropods and small or large ornithopods share the leg plan. */
function bipedLegs(hide: Hide, s: number, toes: number, claw: number): Leg[] {
  return [-1, 1].map((side) => {
    const x = side * 0.62 * s;
    const hip: V3 = [x, 3.25 * s, -0.15 * s], knee: V3 = [x * 1.08, 2.0 * s, 0.62 * s];
    const upper = merge([paint(tube([
      [x * 0.75, 3.55 * s, -0.3 * s, 0.24 * s, 0.4 * s], [x, 3.05 * s, -0.02 * s, 0.38 * s, 0.7 * s],
      [x * 1.08, 2.45 * s, 0.34 * s, 0.3 * s, 0.48 * s], [knee[0], knee[1], knee[2], 0.19 * s, 0.25 * s],
      [knee[0], knee[1] - 0.14 * s, knee[2] + 0.04 * s, 0.1 * s, 0.1 * s],
    ], 14), hide)], hip);
    const lower = merge([
      paint(tube([
        [knee[0], knee[1] + 0.14 * s, knee[2] - 0.02 * s, 0.14 * s, 0.18 * s], [knee[0], 1.6 * s, 0.34 * s, 0.17 * s, 0.26 * s],
        [x * 1.1, 0.92 * s, -0.3 * s, 0.11 * s, 0.14 * s], [x * 1.1, 0.5 * s, -0.22 * s, 0.11 * s, 0.12 * s],
        [x * 1.12, 0.17 * s, 0.14 * s, 0.14 * s, 0.13 * s],
      ], 12), hide),
      ...foot(hide, x * 1.12, 0.14 * s, 0.15 * s, toes, claw * s),
    ], knee);
    return { upper, lower, hip, knee, phase: side > 0 ? 0 : Math.PI, swing: 0.34, bend: 0.75 };
  });
}

function rex(): Species {
  const hide: Hide = { back: 0x2f241a, flank: 0x6b4c30, belly: 0xb59a70, stripe: 0x1d150f, freq: 3.4, strength: 0.75 };
  const bodyAt: V3 = [0, 3.3, 0], tailAt: V3 = [0, 3.45, -1.5], neckAt: V3 = [0, 3.7, 1.75], jawAt: V3 = [0, 4.56, 3.18];
  const body = [paint(tube([
    [0, 3.5, -2.0, 0.34, 0.45], [0, 3.42, -1.2, 0.62, 0.82], [0, 3.22, -0.2, 0.82, 1.02], [0, 3.16, 0.7, 0.8, 1.05], [0, 3.42, 1.55, 0.6, 0.82], [0, 3.8, 2.1, 0.4, 0.55], [0, 4.0, 2.35, 0.2, 0.25],
  ], 22), hide)];
  for (const s of [-1, 1]) { // the famously small, two-fingered arms
    body.push(paint(tube([[s * 0.62, 3.0, 1.45, 0.17, 0.2], [s * 0.74, 2.45, 1.55, 0.11, 0.12], [s * 0.7, 2.32, 2.0, 0.07, 0.08], [s * 0.68, 2.2, 2.18, 0.05, 0.05]], 10), hide));
    for (const f of [-0.06, 0.06]) body.push(spike([s * 0.68 + f, 2.21, 2.16], [s * 0.68 + f * 1.8, 1.96, 2.34], 0.04, 0x231c15, [0, 0.07, 0.03], 6));
  }
  const tail = [paint(tube([
    [0, 3.5, -1.2, 0.5, 0.68], [0, 3.55, -2.3, 0.36, 0.54], [0, 3.52, -3.6, 0.22, 0.34], [0, 3.46, -5.0, 0.12, 0.19], [0, 3.52, -6.4, 0.05, 0.08], [0, 3.62, -7.2, 0.01, 0.01],
  ], 18), hide)];
  const neck = [
    paint(tube([[0, 3.45, 1.45, 0.52, 0.72], [0, 3.95, 2.25, 0.34, 0.52], [0, 4.55, 2.72, 0.3, 0.46], [0, 4.9, 3.15, 0.36, 0.42]], 18), hide),
    // Deep, broad-backed skull with a narrow snout.
    paint(tube([[0, 4.92, 2.78, 0.18, 0.2], [0, 4.98, 3.15, 0.5, 0.44], [0, 4.96, 3.6, 0.44, 0.4], [0, 4.87, 4.05, 0.27, 0.34], [0, 4.83, 4.5, 0.23, 0.29], [0, 4.77, 4.82, 0.17, 0.2], [0, 4.72, 4.94, 0.02, 0.02]], 20), hide),
    tint(tube([[0, 4.6, 3.2, 0.2, 0.05], [0, 4.57, 3.9, 0.19, 0.06], [0, 4.58, 4.75, 0.09, 0.04]], 10), 0x4a1c18),
    ...eyes(0.45, 5.14, 3.55, 0.085),
  ];
  for (const s of [-1, 1]) {
    neck.push(paint(tube([[s * 0.34, 5.18, 3.2, 0.06, 0.05], [s * 0.4, 5.31, 3.52, 0.12, 0.1], [s * 0.3, 5.22, 3.85, 0.05, 0.05]], 10), hide)); // brow ridge
    neck.push(tint(blob([s * 0.15, 4.97, 4.72], 0.035, 0.035, 0.07, 8), 0x14100c)); // nostril
    for (let i = 0; i < 13; i++) {
      const t = i / 12, z = 3.55 + t * 1.3;
      const x = s * (0.32 - 0.21 * t), y = 4.64 - 0.01 * Math.sin(t * 3);
      const len = 0.11 + 0.13 * Math.sin(Math.PI * (t * 0.8 + 0.12)) * (i % 3 === 1 ? 0.7 : 1);
      neck.push(spike([x, y + 0.04, z], [x * 1.04, y - len, z - 0.04], 0.034, 0xe9dfc2, [0, 0, 0.025], 5));
    }
  }
  const jaw = [
    paint(tube([[0, 4.5, 3.0, 0.24, 0.16], [0, 4.33, 3.35, 0.35, 0.2], [0, 4.34, 3.95, 0.23, 0.15], [0, 4.4, 4.5, 0.15, 0.12], [0, 4.46, 4.76, 0.08, 0.08], [0, 4.48, 4.84, 0.01, 0.01]], 16), hide),
    tint(tube([[0, 4.46, 3.3, 0.2, 0.035], [0, 4.45, 3.9, 0.17, 0.035], [0, 4.5, 4.66, 0.06, 0.02]], 8), 0x7a332c),
  ];
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) {
    const t = i / 10, x = s * (0.23 - 0.15 * t), z = 3.7 + t * 1.02;
    jaw.push(spike([x, 4.45, z], [x * 1.02, 4.6 + 0.05 * Math.sin(t * 3), z - 0.02], 0.026, 0xdfd3b2, [0, 0, 0.015], 5));
  }
  return {
    body: merge(body, bodyAt), bodyAt, tail: merge(tail, tailAt), tailAt, neck: merge(neck, neckAt), neckAt, jaw: merge(jaw, jawAt), jawAt,
    legs: bipedLegs(hide, 1, 3, 0.26), graze: 0.55, length: 12,
  };
}

/** Sturdy four-legged plan shared by the ceratopsian, hadrosaur and ankylosaur. */
function quadLegs(hide: Hide, o: { fx: number; fy: number; fz: number; hx: number; hy: number; hz: number; r: number }): Leg[] {
  const leg = (x: number, top: number, z: number, r: number, hind: boolean, phase: number): Leg => {
    const hip: V3 = [x, top, z], knee: V3 = [x * 1.08, top * 0.52, z + (hind ? 0.24 : -0.16)];
    const upper = merge([paint(tube([
      [x * 0.72, top + r * 0.6, z, r * 0.75, r * 1.2], [x, top - top * 0.1, z, r * 1.15, r * (hind ? 2.1 : 1.6)],
      [(x + knee[0]) / 2, top * 0.72, (z + knee[2]) / 2 + (hind ? 0.04 : -0.04), r * 1.05, r * 1.35],
      [knee[0], knee[1], knee[2], r * 0.92, r * 0.98], [knee[0], knee[1] - r * 0.8, knee[2], r * 0.5, r * 0.5],
    ], 14), hide)], hip);
    const fz = z + (hind ? 0.02 : 0.06);
    const lower: THREE.BufferGeometry[] = [
      paint(tube([[knee[0], knee[1] + r * 0.6, knee[2], r * 0.7, r * 0.75], [knee[0], top * 0.32, (knee[2] + fz) / 2 - 0.05, r * 0.72, r * 0.8], [x * 1.1, r * 1.1, fz, r * 0.62, r * 0.66], [x * 1.1, r * 0.55, fz + r * 0.25, r * 0.95, r * 0.98], [x * 1.1, 0.03, fz + r * 0.3, r * 1.0, r * 1.05]], 12), hide),
    ];
    for (let i = -1; i <= 1; i++) lower.push(tint(blob([x * 1.1 + i * r * 0.55, r * 0.34, fz + r * 1.2], r * 0.27, r * 0.34, r * 0.3, 8), 0x2e261d));
    return { upper, lower: merge(lower, knee), hip, knee, phase, swing: 0.27, bend: 0.6 };
  };
  return [
    leg(-o.fx, o.fy, o.fz, o.r * 0.85, false, 0), leg(o.fx, o.fy, o.fz, o.r * 0.85, false, Math.PI),
    leg(-o.hx, o.hy, o.hz, o.r, true, Math.PI), leg(o.hx, o.hy, o.hz, o.r, true, 0),
  ];
}

/** Curved ceratopsian frill: a thick fan behind the skull, rimmed with small bony points. */
function frill(centre: V3, rx: number, ry: number, hide: Hide, face: Hide): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const R = 5, A = 22;
  const point = (i: number, j: number, depth: number): V3 => {
    const t = i / R, a = -2.05 + (j / A) * 4.1;
    const edge = 1 + 0.03 * Math.cos(a * 11);
    return [centre[0] + Math.sin(a) * rx * t * edge, centre[1] + Math.cos(a) * ry * t * edge, centre[2] - t * t * (0.62 + 0.18 * Math.cos(a)) + depth * (1 - t * 0.7)];
  };
  for (const [depth, flip, h] of [[0.09, false, face], [-0.09, true, hide]] as const) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) {
      pos.push(...point(i, j, depth));
      uv.push(j / 6, i / 4);
      if (i < R && j < A) {
        const p = i * (A + 1) + j, q = p + A + 1;
        if (flip) idx.push(p, p + 1, q, p + 1, q + 1, q);
        else idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    out.push(paint(g, h));
  }
  out.push(paint(tube(Array.from({ length: 14 }, (_, k): Ring => { const p = point(R, k * 2, 0); return [p[0], p[1], p[2], 0.075, 0.075]; }), 8, 3), hide));
  for (let j = 1; j < A; j += 2) {
    const p = point(R, j, 0), inner = point(R - 1, j, 0);
    out.push(spike(p, [p[0] + (p[0] - inner[0]) * 0.75, p[1] + (p[1] - inner[1]) * 0.75, p[2] + (p[2] - inner[2]) * 0.75], 0.085, 0xc9b78e, [0, 0, 0], 6));
  }
  return out;
}

function triceratops(): Species {
  const hide: Hide = { back: 0x4a4032, flank: 0x7d6b50, belly: 0xb8a27c, stripe: 0x352c20, freq: 2.2, strength: 0.5 };
  const face: Hide = { back: 0x8a3f26, flank: 0xa85a33, belly: 0x9a7a55, stripe: 0x2b1b12, freq: 6, strength: 0.6 };
  const bodyAt: V3 = [0, 2.2, 0], tailAt: V3 = [0, 2.45, -1.7], neckAt: V3 = [0, 2.3, 1.55], jawAt: V3 = [0, 2.05, 2.65];
  const body = [paint(tube([[0, 2.4, -2.2, 0.35, 0.4], [0, 2.45, -1.4, 1.0, 0.98], [0, 2.18, -0.3, 1.26, 1.18], [0, 2.05, 0.7, 1.12, 1.08], [0, 2.2, 1.5, 0.78, 0.82], [0, 2.3, 2.0, 0.4, 0.45]], 24), hide)];
  const tail = [paint(tube([[0, 2.42, -1.6, 0.66, 0.66], [0, 2.3, -2.7, 0.38, 0.42], [0, 1.9, -3.8, 0.18, 0.2], [0, 1.45, -4.7, 0.02, 0.02]], 16), hide)];
  const neck = [
    paint(tube([[0, 2.25, 1.4, 0.64, 0.68], [0, 2.32, 2.0, 0.52, 0.62], [0, 2.45, 2.45, 0.56, 0.64], [0, 2.36, 2.95, 0.44, 0.52], [0, 2.14, 3.45, 0.27, 0.34], [0, 1.95, 3.82, 0.19, 0.25]], 20), hide),
    tint(tube([[0, 1.98, 3.7, 0.2, 0.26], [0, 1.9, 3.98, 0.13, 0.2], [0, 1.72, 4.16, 0.05, 0.1], [0, 1.6, 4.17, 0.006, 0.006]], 12, 4), 0x3a3126), // beak
    spike([0, 2.33, 3.5], [0, 2.92, 3.76], 0.14, 0xd8c8a0, [0, 0, 0.05], 10),
    ...frill([0, 2.55, 2.45], 1.32, 1.3, hide, face),
    ...eyes(0.53, 2.56, 2.86, 0.08, 0xb8772a),
  ];
  for (const s of [-1, 1]) {
    neck.push(spike([s * 0.3, 2.78, 2.82], [s * 0.66, 3.55, 4.05], 0.17, 0xd9caa2, [0, 0.24, -0.04], 10));
    neck.push(paint(tube([[s * 0.34, 2.72, 2.7, 0.2, 0.2], [s * 0.34, 2.9, 2.96, 0.13, 0.13]], 10), hide));
    neck.push(spike([s * 0.46, 2.1, 2.78], [s * 0.86, 1.8, 2.66], 0.15, 0x9c8766)); // cheek point
    neck.push(tint(blob([s * 0.23, 2.2, 3.5], 0.04, 0.07, 0.05, 8), 0x17120d));
  }
  const jaw = [paint(tube([[0, 2.0, 2.45, 0.38, 0.24], [0, 1.82, 2.95, 0.3, 0.2], [0, 1.68, 3.5, 0.17, 0.14], [0, 1.66, 3.85, 0.09, 0.1], [0, 1.72, 4.0, 0.01, 0.01]], 14), hide)];
  neck.push(...jaw);
  return {
    body: merge(body, bodyAt), bodyAt, tail: merge(tail, tailAt), tailAt, neck: merge(neck, neckAt), neckAt, jawAt,
    legs: quadLegs(hide, { fx: 0.92, fy: 1.8, fz: 1.1, hx: 0.95, hy: 2.3, hz: -1.25, r: 0.3 }), graze: 0.2, length: 8.5,
  };
}

function edmontosaurus(): Species {
  const hide: Hide = { back: 0x3c4a34, flank: 0x76785a, belly: 0xc2b48c, stripe: 0x252f22, freq: 2.8, strength: 0.6 };
  const bodyAt: V3 = [0, 2.4, 0], tailAt: V3 = [0, 2.75, -1.5], neckAt: V3 = [0, 2.5, 1.75], jawAt: V3 = [0, 3.54, 3.3];
  const body = [paint(tube([[0, 2.75, -1.9, 0.34, 0.55], [0, 2.7, -1.2, 0.68, 0.98], [0, 2.42, -0.1, 0.84, 1.1], [0, 2.28, 0.85, 0.7, 0.92], [0, 2.4, 1.65, 0.46, 0.65], [0, 2.55, 2.15, 0.25, 0.35]], 22), hide)];
  const tail = [paint(tube([[0, 2.72, -1.3, 0.54, 0.82], [0, 2.78, -2.6, 0.3, 0.7], [0, 2.68, -4.0, 0.15, 0.46], [0, 2.5, -5.4, 0.06, 0.2], [0, 2.35, -6.2, 0.008, 0.01]], 16), hide)];
  const neck = [
    paint(tube([[0, 2.4, 1.6, 0.42, 0.62], [0, 2.75, 2.35, 0.26, 0.42], [0, 3.3, 2.75, 0.21, 0.32], [0, 3.75, 3.1, 0.22, 0.3]], 16), hide),
    paint(tube([[0, 3.8, 2.85, 0.16, 0.2], [0, 3.82, 3.2, 0.28, 0.32], [0, 3.7, 3.65, 0.19, 0.24], [0, 3.55, 4.05, 0.15, 0.15], [0, 3.46, 4.34, 0.25, 0.09]], 18), hide),
    tint(tube([[0, 3.47, 4.28, 0.26, 0.085], [0, 3.43, 4.47, 0.27, 0.065], [0, 3.38, 4.55, 0.18, 0.035], [0, 3.35, 4.57, 0.01, 0.01]], 12, 4), 0x35301f), // broad bill
    ...eyes(0.265, 3.9, 3.33, 0.068, 0xc08a2a),
  ];
  for (let i = 0; i < 22; i++) { // low frill of skin along the spine
    const z = 1.6 - i * 0.28, y = z > -1.2 ? 3.34 - Math.abs(z - -0.4) * 0.16 : 3.5 - (-1.2 - z) * 0.14;
    (z < -1.3 ? tail : body).push(paint(new THREE.ConeGeometry(0.1, 0.17, 4).scale(0.35, 1, 1.3).translate(0, y + 0.02, z), hide));
  }
  const jaw = [paint(tube([[0, 3.6, 3.05, 0.2, 0.15], [0, 3.44, 3.55, 0.15, 0.11], [0, 3.35, 4.0, 0.12, 0.07], [0, 3.31, 4.36, 0.2, 0.045], [0, 3.31, 4.44, 0.01, 0.01]], 12), hide)];
  neck.push(...jaw);
  return {
    body: merge(body, bodyAt), bodyAt, tail: merge(tail, tailAt), tailAt, neck: merge(neck, neckAt), neckAt, jawAt,
    legs: quadLegs(hide, { fx: 0.52, fy: 1.95, fz: 1.25, hx: 0.66, hy: 2.55, hz: -0.8, r: 0.21 }), graze: 0.95, length: 10,
  };
}

function thescelosaurus(): Species {
  const hide: Hide = { back: 0x54391f, flank: 0x96713c, belly: 0xd9c394, stripe: 0x2a1c10, freq: 9, strength: 0.7 };
  const s = 0.34;
  const q = (x: number, y: number, z: number, w: number, h: number): Ring => [x * s, y * s, z * s, w * s, h * s];
  const bodyAt: V3 = [0, 3.3 * s, 0], tailAt: V3 = [0, 3.4 * s, -1.4 * s], neckAt: V3 = [0, 3.55 * s, 1.55 * s];
  const body = [paint(tube([q(0, 3.5, -1.9, 0.3, 0.4), q(0, 3.4, -1.1, 0.62, 0.8), q(0, 3.15, 0, 0.75, 0.95), q(0, 3.25, 1.0, 0.6, 0.78), q(0, 3.6, 1.9, 0.3, 0.42)], 14), hide)];
  for (const side of [-1, 1]) body.push(paint(tube([q(side * 0.55, 3.0, 1.3, 0.18, 0.2), q(side * 0.72, 2.2, 1.35, 0.11, 0.11), q(side * 0.65, 1.8, 2.0, 0.07, 0.07)], 8), hide));
  const tail = [paint(tube([q(0, 3.45, -1.2, 0.5, 0.65), q(0, 3.5, -3.0, 0.24, 0.34), q(0, 3.5, -5.2, 0.1, 0.13), q(0, 3.6, -7.2, 0.02, 0.02)], 10), hide)];
  const neck = [
    paint(tube([q(0, 3.4, 1.4, 0.45, 0.62), q(0, 4.3, 2.4, 0.22, 0.32), q(0, 5.0, 2.8, 0.22, 0.3)], 12), hide),
    paint(tube([q(0, 5.0, 2.55, 0.18, 0.22), q(0, 5.1, 3.0, 0.4, 0.42), q(0, 4.9, 3.55, 0.24, 0.27), q(0, 4.72, 4.0, 0.12, 0.13), q(0, 4.66, 4.12, 0.01, 0.01)], 12), hide),
    ...eyes(0.36 * s, 5.2 * s, 3.1 * s, 0.11 * s, 0xc98a1a),
  ];
  body.push(...tail);
  return { body: merge(body, bodyAt), bodyAt, tailAt, neck: merge(neck, neckAt), neckAt, jawAt: [0, 0, 0], legs: bipedLegs(hide, s, 3, 0.2), graze: 0.85, length: 3.4 };
}

function ankylosaurus(): Species {
  const hide: Hide = { back: 0x4b3b28, flank: 0x715a39, belly: 0xab9266, stripe: 0x2e2317, freq: 4, strength: 0.4 };
  const bodyAt: V3 = [0, 1.25, 0], tailAt: V3 = [0, 1.3, -1.6], neckAt: V3 = [0, 1.15, 1.55];
  const body = [paint(tube([[0, 1.3, -2.1, 0.3, 0.25], [0, 1.35, -1.4, 1.15, 0.55], [0, 1.28, 0, 1.35, 0.68], [0, 1.18, 1.0, 1.05, 0.56], [0, 1.15, 1.7, 0.45, 0.35]], 24), hide)];
  for (let i = 0; i < 9; i++) for (let j = -3; j <= 3; j++) {
    const z = 1.2 - i * 0.34, w = 1.35 - Math.abs(z + 0.1) * 0.16, a = j * 0.34;
    const x = Math.sin(a) * w, y = 1.28 + Math.cos(a) * (0.67 - Math.max(0, z) * 0.06);
    body.push(spike([x, y - 0.06, z], [x * 1.12, y + (Math.abs(j) === 3 ? 0.04 : 0.17), z - 0.1], Math.abs(j) === 3 ? 0.13 : 0.09, 0x8d7a54, [0, 0, 0], 5));
  }
  const tail = [
    paint(tube([[0, 1.3, -1.5, 0.55, 0.36], [0, 1.15, -2.7, 0.28, 0.22], [0, 0.95, -3.8, 0.13, 0.12], [0, 0.9, -4.5, 0.11, 0.1]], 14), hide),
    paint(tube([[0, 0.9, -4.3, 0.1, 0.1], [0, 0.9, -4.65, 0.45, 0.2], [0, 0.9, -4.95, 0.36, 0.18], [0, 0.9, -5.1, 0.02, 0.02]], 16), hide),
  ];
  const neck = [
    paint(tube([[0, 1.15, 1.45, 0.45, 0.35], [0, 1.05, 2.05, 0.34, 0.29], [0, 0.98, 2.5, 0.42, 0.29], [0, 0.85, 2.95, 0.22, 0.17], [0, 0.8, 3.05, 0.02, 0.02]], 16), hide),
    ...eyes(0.37, 1.07, 2.55, 0.055, 0xa86a20),
  ];
  for (const s of [-1, 1]) neck.push(spike([s * 0.3, 1.18, 2.22], [s * 0.66, 1.34, 1.9], 0.12, 0x9a875f), spike([s * 0.32, 0.86, 2.3], [s * 0.66, 0.66, 2.1], 0.11, 0x9a875f));
  return { body: merge(body, bodyAt), bodyAt, tail: merge(tail, tailAt), tailAt, neck: merge(neck, neckAt), neckAt, jawAt: [0, 0, 0], legs: quadLegs(hide, { fx: 0.9, fy: 1.0, fz: 0.95, hx: 0.95, hy: 1.15, hz: -1.1, r: 0.21 }), graze: 0.25, length: 8 };
}

/** Grounded azhdarchid: walking on folded wings and hind feet, with a very long neck and beak. */
function azhdarchid(): Species {
  const hide: Hide = { back: 0x6b5a48, flank: 0xa8957a, belly: 0xd8ccb0, stripe: 0x3a2e24, freq: 7, strength: 0.35 };
  const membrane: Hide = { back: 0x4a2f22, flank: 0x6e4632, belly: 0x8a604a, stripe: 0x2a1a12, freq: 12, strength: 0.4 };
  const bodyAt: V3 = [0, 2.0, 0], neckAt: V3 = [0, 2.3, 0.55];
  const body = [paint(tube([[0, 1.55, -0.95, 0.03, 0.03], [0, 1.75, -0.6, 0.27, 0.3], [0, 2.02, 0.05, 0.4, 0.45], [0, 2.3, 0.6, 0.27, 0.32], [0, 2.45, 0.8, 0.1, 0.12]], 16), hide)];
  const neck = [
    paint(tube([[0, 2.25, 0.5, 0.2, 0.24], [0, 2.9, 1.05, 0.11, 0.14], [0, 3.7, 1.25, 0.095, 0.11], [0, 4.35, 1.5, 0.11, 0.13]], 12), hide),
    paint(tube([[0, 4.33, 1.38, 0.1, 0.11], [0, 4.45, 1.65, 0.19, 0.23], [0, 4.3, 2.05, 0.13, 0.17]], 14), hide),
    tint(tube([[0, 4.3, 1.95, 0.12, 0.15], [0, 3.95, 2.75, 0.07, 0.095], [0, 3.6, 3.55, 0.028, 0.035], [0, 3.45, 3.9, 0.003, 0.003]], 10), 0xc59a5a),
    paint(tube([[0, 4.6, 1.55, 0.03, 0.07], [0, 4.76, 1.85, 0.025, 0.13], [0, 4.52, 2.25, 0.015, 0.03]], 10), { ...membrane, flank: 0xb0462c, back: 0xb0462c }), // crest (hypothetical)
    ...eyes(0.17, 4.47, 1.8, 0.05, 0xd9a82c),
  ];
  const limb = (side: number, front: boolean, phase: number): Leg => {
    if (front) {
      const x = side * 0.5;
      const hip: V3 = [side * 0.34, 2.2, 0.4], knee: V3 = [x * 1.55, 1.2, 0.2];
      const upper = merge([
        paint(tube([[side * 0.26, 2.22, 0.42, 0.15, 0.2], [side * 0.55, 1.75, 0.3, 0.1, 0.13], [knee[0], knee[1], knee[2], 0.075, 0.08]], 10), hide),
        paint(tube([[side * 0.3, 2.05, 0.2, 0.02, 0.18], [side * 0.55, 1.55, -0.05, 0.02, 0.35], [knee[0], knee[1], knee[2] - 0.12, 0.015, 0.14]], 8), membrane),
      ], hip);
      const lower = merge([
        paint(tube([[knee[0], knee[1], knee[2], 0.075, 0.08], [x * 1.2, 0.5, 0.68, 0.055, 0.06], [x * 1.1, 0.07, 0.95, 0.065, 0.06]], 10), hide),
        // The hugely long fourth finger folds back up alongside the arm.
        paint(tube([[x * 1.15, 0.14, 0.9, 0.05, 0.05], [x * 1.75, 0.95, 0.1, 0.035, 0.035], [x * 2.0, 2.05, -0.8, 0.018, 0.018], [x * 1.7, 2.6, -1.5, 0.005, 0.005]], 8), hide),
        paint(tube([[x * 1.2, 0.3, 0.78, 0.008, 0.02], [x * 1.62, 1.1, -0.15, 0.014, 0.28], [x * 1.85, 1.95, -0.95, 0.008, 0.14]], 8), membrane),
        ...[-0.06, 0, 0.06].map((f) => spike([x * 1.1 + f, 0.08, 0.98], [x * 1.1 + f * 2, 0.02, 1.22], 0.035, 0x2a231b, [0, 0.05, 0], 5)),
      ], knee);
      return { upper, lower, hip, knee, phase, swing: 0.3, bend: 0.5 };
    }
    const x = side * 0.28;
    const hip: V3 = [x, 1.85, -0.45], knee: V3 = [x * 1.25, 1.05, -0.12];
    const upper = merge([paint(tube([[x * 0.8, 1.9, -0.5, 0.13, 0.2], [x * 1.1, 1.5, -0.32, 0.11, 0.14], [knee[0], knee[1], knee[2], 0.065, 0.07]], 10), hide)], hip);
    const lower = merge([paint(tube([[knee[0], knee[1], knee[2], 0.065, 0.07], [x * 1.3, 0.5, -0.45, 0.045, 0.05], [x * 1.3, 0.08, -0.4, 0.055, 0.05]], 10), hide), ...foot(hide, x * 1.3, -0.4, 0.055, 4, 0.08)], knee);
    return { upper, lower, hip, knee, phase, swing: 0.3, bend: 0.5 };
  };
  return { body: merge(body, bodyAt), bodyAt, tailAt: [0, 0, 0], neck: merge(neck, neckAt), neckAt, jawAt: [0, 0, 0], legs: [limb(-1, true, 0), limb(1, true, Math.PI), limb(-1, false, Math.PI), limb(1, false, 0)], graze: 0.95, length: 3.5 };
}

function croc(): Species {
  const hide: Hide = { back: 0x26301f, flank: 0x4a5034, belly: 0x9a9468, stripe: 0x141a10, freq: 8, strength: 0.6 };
  const bodyAt: V3 = [0, 0.36, 0], tailAt: V3 = [0, 0.36, -0.7], neckAt: V3 = [0, 0.38, 0.8];
  const body = [paint(tube([[0, 0.36, -1.0, 0.24, 0.17], [0, 0.36, -0.2, 0.46, 0.27], [0, 0.36, 0.5, 0.4, 0.24], [0, 0.38, 1.05, 0.22, 0.17]], 18), hide)];
  for (let i = 0; i < 9; i++) for (const s of [-0.11, 0.11]) body.push(spike([s, 0.55, 0.6 - i * 0.18], [s, 0.69, 0.53 - i * 0.18], 0.055, 0x1f2718, [0, 0, 0], 5));
  const tail = [paint(tube([[0, 0.36, -0.6, 0.3, 0.22], [0, 0.3, -1.5, 0.13, 0.17], [0, 0.22, -2.3, 0.05, 0.11], [0, 0.17, -2.9, 0.005, 0.01]], 12), hide)];
  const neck = [paint(tube([[0, 0.38, 0.7, 0.27, 0.19], [0, 0.42, 1.2, 0.27, 0.16], [0, 0.34, 1.6, 0.11, 0.09], [0, 0.32, 2.05, 0.08, 0.07], [0, 0.31, 2.14, 0.01, 0.01]], 14), hide), ...eyes(0.17, 0.55, 1.25, 0.05, 0xc9a41e)];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) neck.push(spike([s * (0.14 - i * 0.008), 0.31, 1.35 + i * 0.08], [s * (0.15 - i * 0.008), 0.22, 1.35 + i * 0.08], 0.016, 0xdcd2b0, [0, 0, 0], 4));
  const legs: Leg[] = [[-1, 0.55], [1, 0.55], [-1, -0.55], [1, -0.55]].map(([s, z], i) => {
    const hip: V3 = [s! * 0.3, 0.34, z!], knee: V3 = [s! * 0.62, 0.22, z! + 0.02];
    return {
      upper: merge([paint(tube([[s! * 0.25, 0.34, z!, 0.12, 0.13], [knee[0], knee[1], knee[2], 0.08, 0.085]], 8), hide)], hip),
      lower: merge([paint(tube([[knee[0], knee[1], knee[2], 0.08, 0.085], [s! * 0.66, 0.05, z! + 0.1, 0.06, 0.05]], 8), hide), ...foot(hide, s! * 0.66, z! + 0.1, 0.045, 4, 0.05)], knee),
      hip, knee, phase: i % 3 ? Math.PI : 0, swing: 0.2, bend: 0.2,
    };
  });
  body.push(...tail);
  return { body: merge(body, bodyAt), bodyAt, tailAt, neck: merge(neck, neckAt), neckAt, jawAt: [0, 0, 0], legs, graze: 0.05, length: 5 };
}

const BUILDERS: Record<SpeciesName, () => Species> = { rex, triceratops, edmontosaurus, thescelosaurus, ankylosaurus, azhdarchid, croc };

// ── Individuals ───────────────────────────────────────────────

export interface Animal {
  species: SpeciesName;
  /** Loop for walkers; the first point is the position otherwise. */
  path: [number, number][];
  behaviour?: Behaviour;
  yaw?: number;
  speed?: number;
  scale?: number;
}

export function skinMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.78, side: THREE.DoubleSide,
    normalMap: textureSet('cobble', 256).normalMap, normalScale: new THREE.Vector2(0.38, 0.38),
  });
}

export function herd(b: WorldBuilder, material: THREE.Material, list: Animal[]): void {
  const cache = new Map<SpeciesName, Species>();
  for (const a of list) {
    let sp = cache.get(a.species);
    if (!sp) cache.set(a.species, (sp = BUILDERS[a.species]()));
    spawn(b, sp, material, a);
  }
}

function spawn(b: WorldBuilder, sp: Species, material: THREE.Material, a: Animal): void {
  const root = new THREE.Group();
  const mesh = (geo: THREE.BufferGeometry, parent: THREE.Object3D, at: V3, from: V3 = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    parent.add(m);
    return m;
  };
  const body = mesh(sp.body, root, sp.bodyAt);
  const tail = sp.tail ? mesh(sp.tail, root, sp.tailAt) : null;
  const neck = mesh(sp.neck, root, sp.neckAt);
  const jaw = sp.jaw ? mesh(sp.jaw, neck, sp.jawAt, sp.neckAt) : null;
  const legs = sp.legs.map((l) => {
    const upper = mesh(l.upper, root, l.hip);
    return { upper, lower: mesh(l.lower, upper, l.knee, l.hip), l };
  });
  const scale = a.scale ?? 1;
  root.scale.setScalar(scale);
  b.object(root);
  if (sp.length < 6) for (const { lower } of legs) lower.castShadow = false;

  const behaviour = a.behaviour ?? (a.path.length > 1 ? 'walk' : 'watch');
  const speed = a.speed ?? 1;
  let [x, z] = a.path[0]!;
  let seg = 1 % a.path.length, yaw = a.yaw ?? b.rand(0, 6.28), phase = b.rand(0, 6), gait = 0;
  const offset = b.rand(0, 40);
  root.position.set(x, b.groundHeight(x, z), z);
  root.rotation.y = yaw;
  if (behaviour !== 'walk') {
    // Standing animals block the player along their body, not their tail tip.
    const fx = Math.sin(yaw), fz = Math.cos(yaw), L = sp.length * scale;
    for (const k of [-0.14, 0.02, 0.18]) b.colliders.push({ kind: 'circle', x: x + fx * L * k, z: z + fz * L * k, r: L * 0.11 });
  }

  b.onUpdate((dt, c) => {
    const time = c.time + offset;
    const near = Math.hypot(c.playerPosition.x - x, c.playerPosition.z - z) < sp.length * scale * 0.55;
    let moving = false;
    if (behaviour === 'walk' && a.path.length > 1 && !near) {
      const [tx, tz] = a.path[seg]!;
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
      if (d < 0.6) seg = (seg + 1) % a.path.length;
      else {
        x += (dx / d) * speed * dt;
        z += (dz / d) * speed * dt;
        const want = Math.atan2(dx, dz);
        yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * Math.min(1, dt * 1.2);
        phase += (dt * speed * 4.2) / Math.max(0.8, sp.length * scale * 0.32);
        moving = true;
      }
      root.position.set(x, b.groundHeight(x, z), z);
      root.rotation.y = yaw;
    }
    gait += ((moving ? 1 : 0) - gait) * Math.min(1, dt * 3);
    for (const { upper, lower, l } of legs) {
      upper.rotation.x = behaviour === 'rest' ? 0 : Math.sin(phase + l.phase) * l.swing * gait;
      lower.rotation.x = behaviour === 'rest' ? 0 : Math.max(0, -Math.cos(phase + l.phase)) * l.bend * gait;
    }
    const breath = Math.sin(time * 1.3);
    body.scale.set(1 + breath * 0.012, 1 + breath * 0.014, 1);
    body.position.y = sp.bodyAt[1] + Math.abs(Math.sin(phase)) * 0.05 * gait;
    if (tail) tail.rotation.set(Math.sin(time * 0.55) * 0.03, Math.sin(time * 0.7 + phase * 0.5) * (0.07 + gait * 0.05), 0);

    let pitch = Math.sin(time * 0.6) * 0.04, turn = Math.sin(time * 0.23) * 0.22, open = 0;
    if (behaviour === 'graze') {
      const feeding = smoothstep(-0.55, -0.1, Math.sin(time * 0.21)); // head down most of the time
      pitch = sp.graze * feeding + Math.sin(time * 0.6) * 0.03;
      turn = Math.sin(time * 0.37) * 0.25;
      open = Math.max(0, Math.sin(time * 6)) * 0.1 * feeding;
    } else if (behaviour === 'watch' && sp.jaw) { // the hunter
      const call = smoothstep(0.9, 0.99, Math.sin(time * 0.33)); // periodic bellow
      pitch = Math.sin(time * 0.6) * 0.05 - call * 0.2;
      open = 0.07 + Math.max(0, Math.sin(time * 1.3)) * 0.05 + call * 0.5;
    } else if (behaviour === 'rest') {
      pitch = 0.02 * Math.sin(time * 0.4);
      turn = Math.sin(time * 0.11) * 0.08;
    }
    neck.rotation.set(pitch, turn * (1 - gait * 0.6), 0);
    if (jaw) jaw.rotation.x = open;
  });
}

/** Soaring azhdarchids. Wings are separate meshes so they can flap slowly. */
export function soarers(b: WorldBuilder, material: THREE.Material, list: { centre: V3; radius: number; speed: number; phase: number }[]): void {
  const hide: Hide = { back: 0x5a4636, flank: 0x9a8468, belly: 0xd5c8aa, stripe: 0x2e2218, freq: 6, strength: 0.4 };
  const body = merge([
    paint(tube([[0, 0, -1.1, 0.02, 0.02], [0, 0, -0.4, 0.3, 0.3], [0, 0.05, 0.4, 0.28, 0.3], [0, 0.35, 1.2, 0.11, 0.13], [0, 0.6, 2.0, 0.12, 0.13]], 10), hide),
    paint(tube([[0, 0.6, 1.9, 0.12, 0.13], [0, 0.68, 2.2, 0.17, 0.22], [0, 0.55, 2.6, 0.1, 0.13]], 10), hide),
    tint(tube([[0, 0.55, 2.55, 0.09, 0.12], [0, 0.25, 3.4, 0.03, 0.05], [0, 0.12, 3.9, 0.004, 0.004]], 8), 0xc59a5a),
  ], [0, 0, 0]);
  const wingGeo = (s: number) => merge([
    paint(tube([[s * 0.15, 0.05, 0.25, 0.14, 0.09], [s * 1.5, 0.12, 0.55, 0.08, 0.06], [s * 2.5, 0.12, 0.6, 0.05, 0.045], [s * 5.0, 0, -0.1, 0.008, 0.008]], 8), hide),
    paint(tube([[s * 0.2, 0.03, -0.25, 0.04, 0.55], [s * 1.5, 0.08, 0.02, 0.03, 0.55], [s * 2.6, 0.08, 0.22, 0.02, 0.42], [s * 3.9, 0.03, 0.1, 0.015, 0.2], [s * 5.0, 0, -0.1, 0.004, 0.005]], 8, 6).rotateX(0), { back: 0x3c261b, flank: 0x6e4632, belly: 0x8a604a, stripe: 0x24150e, freq: 9, strength: 0.4 }),
  ], [0, 0, 0]);
  const left = wingGeo(-1), right = wingGeo(1);
  for (const o of list) {
    const g = new THREE.Group();
    const l = new THREE.Mesh(left, material), r = new THREE.Mesh(right, material);
    g.add(new THREE.Mesh(body, material), l, r);
    b.object(g, false);
    b.onUpdate((_, c) => {
      const a = o.phase + c.time * o.speed;
      g.position.set(o.centre[0] + Math.cos(a) * o.radius, o.centre[1] + Math.sin(a * 2.3) * 2.5, o.centre[2] + Math.sin(a) * o.radius);
      g.rotation.set(0, -a, -0.18, 'YXZ');
      const flap = Math.sin(c.time * 1.5 + o.phase * 7) * 0.22 * smoothstep(-0.2, 0.6, Math.sin(c.time * 0.4 + o.phase));
      l.rotation.z = -0.08 - flap;
      r.rotation.z = 0.08 + flap;
    });
  }
}
