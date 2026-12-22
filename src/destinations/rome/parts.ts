/** Local helpers for Rome: geometry merging, painted surfaces and umbrella pines. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldBuilder } from '../../kit/builder';
import { flat } from '../../kit/materials';

/** Merge mixed indexed and non-indexed parts into one geometry; the inputs are consumed. */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    return n;
  });
  const out = mergeGeometries(list)!;
  list.forEach((g) => g.dispose());
  return out;
}

function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.userData.owned = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
}

export const inscription = (lines: string[]) => painted(1024, 364, (g) => {
  g.fillStyle = '#e9e3d4';
  g.fillRect(0, 0, 1024, 364);
  g.strokeStyle = '#a2957c';
  g.lineWidth = 14;
  g.strokeRect(10, 10, 1004, 344);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((text, i) => {
    g.font = `${i < 2 ? 66 : 52}px "Times New Roman", serif`;
    g.fillStyle = '#8a6a1e'; // gilded bronze letters
    g.fillText(text, 512, 62 + i * 80, 960);
  });
});

/** Simplified relief of the triumph: bearers with the menorah, or the emperor's chariot. */
export const procession = (spoils: boolean) => painted(640, 408, (g) => {
  g.fillStyle = '#ddd5c2';
  g.fillRect(0, 0, 640, 408);
  const ink = '#9c8f76';
  const person = (x: number, y: number, s: number) => {
    g.fillStyle = ink;
    g.beginPath();
    g.arc(x, y - 112 * s, 17 * s, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(x - 18 * s, y - 94 * s);
    g.lineTo(x + 18 * s, y - 94 * s);
    g.lineTo(x + 30 * s, y);
    g.lineTo(x - 30 * s, y);
    g.fill();
    g.strokeStyle = '#eee8da';
    g.lineWidth = 3;
    g.stroke();
  };
  for (let i = 0; i < 9; i++) person(40 + i * 70, 388 - (i % 2) * 16, 1 + (i % 3) * 0.06);
  g.strokeStyle = '#b88f2e';
  g.fillStyle = '#b88f2e';
  g.lineCap = 'round';
  if (spoils) {
    g.lineWidth = 11;
    for (const r of [30, 60, 90]) {
      g.beginPath();
      g.arc(330, 80, r, 0, Math.PI);
      g.stroke();
    }
    g.fillRect(324, 66, 12, 170);
    g.fillRect(292, 230, 76, 22);
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(90, 190);
    g.lineTo(215, 80);
    g.moveTo(130, 205);
    g.lineTo(235, 112);
    g.stroke();
  } else {
    g.strokeStyle = '#8f8169';
    g.lineWidth = 12;
    g.beginPath();
    g.arc(190, 320, 62, 0, 7);
    g.stroke();
    g.fillStyle = '#8f8169';
    g.fillRect(130, 190, 120, 110);
    person(190, 230, 1.2);
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(360 + i * 55, 265 - i * 4, 55, 34, -0.2, 0, 7);
      g.fill();
      g.beginPath();
      g.ellipse(405 + i * 55, 205 - i * 4, 20, 45, 0.7, 0, 7);
      g.fill();
    }
  }
});

/** Mediterranean stone pine: tall bare trunk, flat umbrella crown. */
export function stonePine(b: WorldBuilder, points: { x: number; z: number }[]): void {
  const trunk = merge([
    new THREE.CylinderGeometry(0.22, 0.42, 8, 9).translate(0, 4, 0),
    ...[0, 1, 2, 3, 4].map((i) => new THREE.CylinderGeometry(0.08, 0.14, 3.4, 6).translate(0, 1.6, 0).rotateZ(1).rotateY(i * 1.26).translate(0, 6.9, 0)),
  ]);
  const crown = merge(Array.from({ length: 26 }, () => {
    const a = b.rand(0, 6.28), r = Math.sqrt(b.random()) * 3.9;
    return new THREE.IcosahedronGeometry(b.rand(0.9, 1.55), 1).scale(1, 0.5, 1).translate(Math.cos(a) * r, 9.5 + b.rand(-0.35, 0.5) - r * 0.14, Math.sin(a) * r);
  }));
  const places = points.map((p) => ({ x: p.x, z: p.z, y: b.groundHeight(p.x, p.z), ry: b.rand(0, 6.28), s: b.rand(0.85, 1.25) }));
  b.instanced(trunk, flat(0x6a4c35), places);
  b.instanced(crown, flat(0x3d5a2e, { roughness: 1 }), places);
  for (const p of points) b.colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 0.5 });
}

/** Rippling basin water without a second reflection render pass (the kit's water() redraws the scene). */
export function stillWater(b: WorldBuilder, x: number, y: number, z: number, radius: number): void {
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
  map.repeat.set(radius / 1.6, radius / 1.6);
  map.userData.owned = true;
  map.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f5c66, roughness: 0.06, metalness: 0.55, normalMap: map, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.8 }));
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  b.scene.add(mesh);
  b.onUpdate((_, c) => map.offset.set(c.time * 0.04, c.time * 0.07));
  b.onDispose(() => map.dispose());
}
