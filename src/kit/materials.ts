import * as THREE from 'three';
import { textureSet, type TextureKind } from './textures';

export interface MatOptions {
  color?: THREE.ColorRepresentation;
  repeat?: [number, number] | number;
  metalness?: number;
  roughness?: number;
  side?: THREE.Side;
  /** Scale texture by world position (triplanar) so big and small meshes share texel density. */
  worldScale?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
}

/**
 * Standard PBR material using procedural maps. With `worldScale`, UVs are derived from world
 * position and normal, so boxes, instanced blocks and terrain never show stretched texels.
 */
export function pbr(kind: TextureKind, size: number, o: MatOptions = {}): THREE.MeshStandardMaterial {
  const set = textureSet(kind, size);
  const clone = (t: THREE.Texture) => {
    if (o.worldScale || o.repeat === undefined) return t;
    const c = t.clone();
    const [u, v] = typeof o.repeat === 'number' ? [o.repeat, o.repeat] : o.repeat;
    c.repeat.set(u, v);
    c.needsUpdate = true;
    c.userData.owned = true; // disposed with its world
    return c;
  };
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? 0xffffff,
    map: clone(set.map),
    normalMap: clone(set.normalMap),
    roughnessMap: clone(set.roughnessMap),
    metalness: o.metalness ?? 0,
    roughness: o.roughness ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
  if (o.emissive !== undefined) { m.emissive.set(o.emissive); m.emissiveIntensity = o.emissiveIntensity ?? 1; }
  if (o.worldScale) worldUv(m, o.worldScale);
  return m;
}

function worldUv(m: THREE.MeshStandardMaterial, scale: number): void {
  const s = scale.toFixed(4);
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      {
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp;
        wn = normalize(mat3(modelMatrix) * wn);
        vec3 an = abs(wn);
        vec2 tuv = an.y > max(an.x, an.z) ? wp.xz : (an.x > an.z ? wp.zy : wp.xy);
        tuv *= ${s};
        #ifdef USE_MAP
          vMapUv = tuv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = tuv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = tuv;
        #endif
      }`,
    );
  };
  m.customProgramCacheKey = () => `worlduv:${s}`;
}

export const flat = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });

export const glow = (color: THREE.ColorRepresentation, intensity = 2) =>
  new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity });
