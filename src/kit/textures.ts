/** Procedural tiling PBR texture sets (albedo, normal, roughness). No downloaded assets. */
import * as THREE from 'three';
import { clamp, fbm, noise2 } from './math';

export const TEXTURE_KINDS = ['sand', 'stone', 'blocks', 'plaster', 'wood', 'bark', 'ground', 'brick', 'tile', 'metal', 'thatch', 'cobble'] as const;
export type TextureKind = 'sand' | 'stone' | 'blocks' | 'plaster' | 'wood' | 'bark' | 'ground' | 'brick' | 'tile' | 'metal' | 'thatch' | 'cobble';

interface Sample { h: number; shade: number; rough: number }

const P = 8; // noise period per tile

function sample(kind: TextureKind, u: number, v: number): Sample {
  const x = u * P, y = v * P;
  const n = fbm(x, y, 5, P);
  const fine = noise2(u * 128, v * 128, 128);
  switch (kind) {
    case 'sand': {
      const ripple = Math.sin((v * 14 + fbm(x, y, 3, P) * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      return { h: ripple * 0.35 + fine * 0.25, shade: 0.86 + n * 0.18 + fine * 0.1 - 0.05, rough: 0.95 };
    }
    case 'blocks':
    case 'brick': {
      const rows = kind === 'brick' ? 12 : 4, cols = kind === 'brick' ? 6 : 3;
      const row = Math.floor(v * rows);
      const bu = u * cols + (row % 2) * 0.5;
      const fu = bu - Math.floor(bu), fv = v * rows - row;
      const gap = kind === 'brick' ? 0.07 : 0.025;
      const mortar = fu < gap || fv < gap * (cols / rows) * 2.2;
      const block = noise2((Math.floor(bu) % cols) * 7.3 + row * 3.1, row * 5.7);
      return mortar
        ? { h: 0, shade: kind === 'brick' ? 1.25 : 0.62, rough: 1 }
        : { h: 0.6 + n * 0.35, shade: 0.72 + block * 0.34 + n * 0.16, rough: 0.82 + fine * 0.15 };
    }
    case 'stone':
      return { h: n * 0.8 + fine * 0.2, shade: 0.7 + n * 0.5 + fine * 0.1 - 0.05, rough: 0.8 + n * 0.15 };
    case 'plaster':
      return { h: n * 0.25 + fine * 0.15, shade: 0.9 + n * 0.16, rough: 0.9 };
    case 'wood': {
      const plank = Math.floor(u * 6);
      const grain = fbm(u * 48, v * 4 + plank * 3, 4, 0);
      const seam = u * 6 - plank < 0.04;
      return { h: seam ? 0 : 0.5 + grain * 0.4, shade: seam ? 0.45 : 0.65 + grain * 0.6 + noise2(plank, 9) * 0.15, rough: 0.7 };
    }
    case 'bark': {
      const ridge = Math.abs(fbm(u * 24, v * 4, 4, 0) - 0.5) * 2;
      return { h: ridge, shade: 0.55 + ridge * 0.8, rough: 0.95 };
    }
    case 'ground':
      return { h: n * 0.6 + fine * 0.4, shade: 0.72 + n * 0.45 + fine * 0.2 - 0.1, rough: 0.96 };
    case 'tile': {
      const fu = (u * 8) % 1, fv = (v * 8) % 1;
      const curve = Math.sin(fu * Math.PI);
      return { h: curve * 0.8 + fv * 0.2, shade: 0.6 + curve * 0.35 + fv * 0.15 + n * 0.15, rough: 0.6 };
    }
    case 'metal': {
      const panel = (u * 4) % 1 < 0.012 || (v * 4) % 1 < 0.012;
      return { h: panel ? 0 : 0.5 + fine * 0.05, shade: panel ? 0.5 : 0.9 + fbm(u * 64, v * 2, 3, 0) * 0.2, rough: 0.28 + n * 0.25 };
    }
    case 'thatch': {
      const s = fbm(u * 64, v * 8, 4, 0);
      return { h: s, shade: 0.5 + s * 1.0, rough: 1 };
    }
    case 'cobble': {
      const g = 7;
      const px = u * g, py = v * g;
      let d1 = 9, d2 = 9, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = Math.floor(px) + i, cy = Math.floor(py) + j;
        const wx = (cx + g) % g, wy = (cy + g) % g;
        const d = Math.hypot(px - cx - 0.15 - noise2(wx * 3.7, wy * 5.1) * 0.7, py - cy - 0.15 - noise2(wx * 9.2, wy * 2.3) * 0.7);
        if (d < d1) { d2 = d1; d1 = d; id = noise2(wx * 11.1, wy * 13.7); } else if (d < d2) d2 = d;
      }
      const edge = clamp((d2 - d1) * 4);
      return { h: edge * (0.8 + n * 0.2), shade: 0.45 + edge * (0.35 + id * 0.35) + n * 0.15, rough: 0.72 };
    }
  }
}

export interface TextureSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }

const cache = new Map<string, TextureSet>();

function toTexture(data: Uint8ClampedArray, size: number, srgb: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array(data.buffer), size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Albedo is near-white and tinted by material colour, so one set serves many looks. */
export function textureSet(kind: TextureKind, size = 512): TextureSet {
  const key = `${kind}:${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const height = new Float32Array(size * size);
  const albedo = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  const normal = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const s = sample(kind, x / size, y / size);
    height[i] = s.h;
    const c = clamp(s.shade * 0.82) * 255;
    albedo.set([c, c, c, 255], i * 4);
    const r = s.rough * 255;
    rough.set([r, r, r, 255], i * 4);
  }
  const strength = (kind === 'plaster' ? 1.5 : kind === 'metal' ? 2 : 4) * (size / 512);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const h = (ax: number, ay: number) => height[((ay + size) % size) * size + ((ax + size) % size)]!;
    const nx = (h(x - 1, y) - h(x + 1, y)) * strength;
    const ny = (h(x, y - 1) - h(x, y + 1)) * strength;
    const len = Math.hypot(nx, ny, 1);
    normal.set([(nx / len * 0.5 + 0.5) * 255, (ny / len * 0.5 + 0.5) * 255, (1 / len * 0.5 + 0.5) * 255, 255], (y * size + x) * 4);
  }
  const set = { map: toTexture(albedo, size, true), normalMap: toTexture(normal, size, false), roughnessMap: toTexture(rough, size, false) };
  cache.set(key, set);
  return set;
}
