/** Local helpers for Athens: faceted rock, painted panels, fountain water. */
import * as THREE from 'three';
import type { WorldBuilder } from '../../kit/builder';

/**
 * Faceted limestone outcrop: stacked irregular rings joined with flat-shaded faces.
 * `levels` are [height, spread] pairs from the foot upward. Returns walls, lower scree, flat top
 * and the top outline (for walls built on the edge).
 */
export function outcrop(random: () => number, a: number, c: number, levels: [number, number][], sides: number) {
  const rand = (lo: number, hi: number) => lo + random() * (hi - lo);
  const base = Array.from({ length: sides }, (_, i) => {
    const t = (i / sides) * Math.PI * 2, cos = Math.cos(t), sin = Math.sin(t);
    const k = rand(0.9, 1.08);
    return new THREE.Vector2(Math.sign(cos) * Math.abs(cos) ** 0.7 * a * k, Math.sign(sin) * Math.abs(sin) ** 0.7 * c * k);
  });
  const rings = levels.map(([y, spread], li) => base.map((p) => {
    const j = li === levels.length - 1 ? 1 : rand(0.93, 1.07);
    return new THREE.Vector3(p.x * spread * j, y + (li === 0 || li === levels.length - 1 ? 0 : rand(-1.6, 1.6)), p.y * spread * j);
  }));
  const geometry = (tris: THREE.Vector3[]) => {
    const g = new THREE.BufferGeometry().setFromPoints(tris);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tris.length * 2), 2));
    g.computeVertexNormals();
    return g;
  };
  const cliff: THREE.Vector3[] = [], scree: THREE.Vector3[] = [], top: THREE.Vector3[] = [];
  for (let l = 0; l < rings.length - 1; l++) for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, lo = rings[l]!, hi = rings[l + 1]!;
    (l === 0 ? scree : cliff).push(lo[i]!, hi[i]!, lo[j]!, lo[j]!, hi[i]!, hi[j]!);
  }
  const rim = rings[rings.length - 1]!;
  const centre = new THREE.Vector3(0, levels[levels.length - 1]![0], 0);
  for (let i = 0; i < sides; i++) top.push(centre, rim[(i + 1) % sides]!, rim[i]!);
  return { cliff: geometry(cliff), scree: geometry(scree), top: geometry(top), rim };
}

/** The Painted Stoa's wooden panels: simplified battle friezes in a red-figure-like palette. */
export function paintedPanel(b: WorldBuilder, ground: string): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 384;
  const g = c.getContext('2d')!;
  g.fillStyle = ground;
  g.fillRect(0, 0, 1024, 384);
  const inks = ['#8e3b22', '#2b1d17', '#e8dcc0', '#33586b', '#a9772f'];
  const fighter = (x: number, y: number, dir: number) => {
    const ink = b.pick(inks);
    g.strokeStyle = g.fillStyle = ink;
    g.lineCap = 'round';
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(x - dir * 36, y);
    g.lineTo(x, y - 74);
    g.lineTo(x + dir * 30, y - 34);
    g.lineTo(x + dir * 28, y);
    g.stroke();
    g.lineWidth = 34;
    g.beginPath();
    g.moveTo(x, y - 80);
    g.lineTo(x + dir * 10, y - 142);
    g.stroke();
    g.beginPath();
    g.arc(x + dir * 16, y - 178, 20, 0, 7);
    g.fill();
    g.lineWidth = 10; // crest
    g.beginPath();
    g.arc(x + dir * 12, y - 184, 30, Math.PI * 1.05, Math.PI * 1.85);
    g.stroke();
    g.lineWidth = 6; // spear
    g.beginPath();
    g.moveTo(x - dir * 80, y - 190);
    g.lineTo(x + dir * 120, y - 112);
    g.stroke();
    g.fillStyle = b.pick(inks);
    g.beginPath(); // shield
    g.arc(x + dir * 42, y - 112, 40, 0, 7);
    g.fill();
    g.lineWidth = 5;
    g.stroke();
  };
  for (let i = 0; i < 11; i++) fighter(60 + i * 90 + b.rand(-20, 20), 345 - (i % 3) * 26, i < 6 ? 1 : -1);
  g.strokeStyle = '#6e2f1c';
  g.lineWidth = 22;
  g.strokeRect(11, 11, 1002, 362);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.userData.owned = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.75 });
}

/** Rippling basin water without a second reflection render pass. */
export function stillWater(b: WorldBuilder, x: number, y: number, z: number, w: number, d: number): void {
  const n = 128, data = new Uint8Array(n * n * 4);
  const h = (i: number, j: number) => Math.sin((i / n) * Math.PI * 8 + Math.sin((j / n) * Math.PI * 4) * 2) + Math.sin(((i + j * 2) / n) * Math.PI * 6);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3(h(i - 1, j) - h(i + 1, j), h(i, j - 1) - h(i, j + 1), 1).normalize();
    data.set([(v.x * 0.5 + 0.5) * 255, (v.y * 0.5 + 0.5) * 255, (v.z * 0.5 + 0.5) * 255, 255], (j * n + i) * 4);
  }
  const map = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.repeat.set(w / 3, d / 3);
  map.userData.owned = true;
  map.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a6a68, roughness: 0.06, metalness: 0.55, normalMap: map, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.8 }));
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  b.scene.add(mesh);
  b.onUpdate((_, c) => map.offset.set(c.time * 0.04, c.time * 0.07));
  b.onDispose(() => map.dispose());
}
