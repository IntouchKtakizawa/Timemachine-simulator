import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import type { WorldBuilder } from './builder';
import { fbm } from './math';

let normals: THREE.DataTexture | null = null;
function waterNormals(): THREE.DataTexture {
  if (normals) return normals;
  const n = 256, data = new Uint8Array(n * n * 4);
  const h = (x: number, y: number) => fbm(((x + n) % n) / 16, ((y + n) % n) / 16, 4, 16);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = new THREE.Vector3((h(x - 1, y) - h(x + 1, y)) * 5, (h(x, y - 1) - h(x, y + 1)) * 5, 1).normalize();
    data.set([(v.x * 0.5 + 0.5) * 255, (v.y * 0.5 + 0.5) * 255, (v.z * 0.5 + 0.5) * 255, 255], (y * n + x) * 4);
  }
  normals = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  normals.minFilter = THREE.LinearMipmapLinearFilter;
  normals.magFilter = THREE.LinearFilter;
  normals.generateMipmaps = true;
  normals.needsUpdate = true;
  return normals;
}

export interface WaterOptions { width: number; depth: number; x?: number; y?: number; z?: number; color?: number }

/** Animated water. Real planar reflection on high/ultra, environment-mapped waves otherwise. */
export function water(b: WorldBuilder, o: WaterOptions): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(o.width, o.depth);
  const color = o.color ?? 0x0d3b44;
  if (b.ctx.quality.reflections) {
    const w = new Water(geo, {
      textureWidth: 512, textureHeight: 512, waterNormals: waterNormals(), waterColor: color,
      sunColor: 0xfff0d0, distortionScale: 2.2, fog: true,
    });
    w.rotation.x = -Math.PI / 2;
    w.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    const u = w.material.uniforms;
    u['size']!.value = 3;
    b.scene.add(w);
    b.onUpdate((dt, c) => {
      u['time']!.value += dt * 0.4;
      u['sunDirection']!.value.copy(c.sunDirection);
    });
    b.onDispose(() => { const rt = (u['mirrorSampler']!.value as THREE.Texture).renderTarget; rt?.dispose(); });
    return w;
  }
  const map = waterNormals().clone();
  map.repeat.set(o.width / 12, o.depth / 12);
  map.needsUpdate = true;
  map.userData.owned = true;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.35, normalMap: map, normalScale: new THREE.Vector2(0.45, 0.45) });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  mesh.receiveShadow = true;
  b.scene.add(mesh);
  b.onUpdate((_, c) => map.offset.set(c.time * 0.012, c.time * 0.021));
  b.onDispose(() => map.dispose());
  return mesh;
}
