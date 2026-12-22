import * as THREE from 'three';
import type { WorldBuilder } from './builder';
import { pbr } from './materials';
import type { TextureKind } from './textures';

export interface TerrainOptions {
  size: number;
  height: (x: number, z: number) => number;
  texture: TextureKind;
  /** Vertex tint per position, multiplied with the albedo map. */
  color: (x: number, z: number, h: number) => THREE.ColorRepresentation;
  segments?: number;
  texelScale?: number;
}

/** Displaced ground plane; also installs groundHeight so movement and props agree with it. */
export function terrain(b: WorldBuilder, o: TerrainOptions): THREE.Mesh {
  const seg = o.segments ?? (b.ctx.quality.density > 0.5 ? 220 : 120);
  const g = new THREE.PlaneGeometry(o.size, o.size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = o.height(x, z);
    p.setY(i, h);
    c.set(o.color(x, z, h)).toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mat = pbr(o.texture, b.ctx.quality.textureSize, { worldScale: o.texelScale ?? 0.16 });
  mat.vertexColors = true;
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  b.scene.add(mesh);
  b.groundHeight = o.height;
  return mesh;
}
