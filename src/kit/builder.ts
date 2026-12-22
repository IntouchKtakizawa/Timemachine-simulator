/**
 * WorldBuilder: the one way to assemble a destination. Static meshes are merged per material at
 * finish(), so authors can be generous with detail without paying a draw call for each part.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AudioZone, BuildContext, Collectible, Collider, FrameContext, Grade, MinimapShape, PointOfInterest, SkyKey, Surface, WeatherKind, World } from '../core/types';
import { rng } from './math';
import { clearRoutes } from './routes';

export interface Place { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number | [number, number, number] }

export interface BoxOptions extends Place {
  /** Add an oriented box collider matching the footprint. */
  solid?: boolean;
}

type Updater = (dt: number, ctx: FrameContext) => void;

export class WorldBuilder {
  readonly scene = new THREE.Scene();
  readonly colliders: Collider[] = [];
  readonly pois: PointOfInterest[] = [];
  readonly collectibles: Collectible[] = [];
  readonly audio: AudioZone[] = [];
  readonly minimap: MinimapShape[] = [];
  /** Walking loops of NPCs, so tests can check they do not cross solid things. */
  readonly routes: [number, number][][] = [];
  readonly updaters: Updater[] = [];
  readonly random: () => number;
  spawn = { x: 0, z: 20, yaw: 0 };
  bounds = { minX: -80, maxX: 80, minZ: -80, maxZ: 80 };
  portal: [number, number, number] = [0, 0, 26];
  weather: WeatherKind[] = ['clear'];
  skyKeys: SkyKey[] = [];
  startHour = 10;
  grade: Grade = { tint: [1, 1, 1], saturation: 1, contrast: 1, vignette: 0.3, bloom: 0.35 };
  groundHeight: (x: number, z: number) => number = () => 0;
  surfaceAt: (x: number, z: number) => Surface = () => 'stone';
  private statics = new Map<string, { material: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }>();
  private disposers: (() => void)[] = [];

  constructor(readonly ctx: BuildContext, seed: number) {
    this.random = rng(seed);
  }

  rand(a: number, b: number): number { return a + this.random() * (b - a); }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.random() * list.length)]!; }
  /** Count scaled by the graphics preset. */
  count(n: number): number { return Math.max(1, Math.round(n * this.ctx.quality.density)); }

  /** Queue a static geometry for merging. The geometry is consumed. */
  add(geometry: THREE.BufferGeometry, material: THREE.Material, p: Place = {}, cast = true, receive = true): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    g.applyMatrix4(matrix(p));
    const key = `${material.uuid}:${+cast}${+receive}`;
    let entry = this.statics.get(key);
    if (!entry) this.statics.set(key, (entry = { material, cast, receive, geos: [] }));
    entry.geos.push(g);
  }

  /** Box resting on p.y (bottom face), optionally collidable. */
  box(w: number, h: number, d: number, material: THREE.Material, p: BoxOptions = {}): void {
    this.add(new THREE.BoxGeometry(w, h, d), material, { ...p, y: (p.y ?? 0) + h / 2 });
    if (p.solid) this.colliders.push({ kind: 'box', x: p.x ?? 0, z: p.z ?? 0, hx: w / 2, hz: d / 2, rot: p.ry ?? 0 });
  }

  /** Cylinder or cone resting on p.y. */
  cylinder(rTop: number, rBottom: number, h: number, material: THREE.Material, p: BoxOptions = {}, segments = 16): void {
    this.add(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material, { ...p, y: (p.y ?? 0) + h / 2 });
    if (p.solid) this.colliders.push({ kind: 'circle', x: p.x ?? 0, z: p.z ?? 0, r: Math.max(rTop, rBottom) });
  }

  /** Gable roof (triangular prism) with ridge along local x, base at p.y. */
  roof(w: number, h: number, d: number, material: THREE.Material, p: Place = {}): void {
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    this.add(g, material, p);
  }

  /** Non-merged object (animated, or with its own draw state). */
  object<T extends THREE.Object3D>(o: T, cast = true): T {
    o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = cast; c.receiveShadow = true; } });
    this.scene.add(o);
    return o;
  }

  instanced(geometry: THREE.BufferGeometry, material: THREE.Material, places: Place[], colors?: THREE.ColorRepresentation[], cast = true): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, places.length);
    const c = new THREE.Color();
    places.forEach((p, i) => {
      mesh.setMatrixAt(i, matrix(p));
      if (colors) mesh.setColorAt(i, c.set(colors[i % colors.length]!));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    this.scene.add(mesh);
    return mesh;
  }

  light(color: THREE.ColorRepresentation, intensity: number, distance: number, p: Place, flicker = 0): THREE.PointLight {
    const l = new THREE.PointLight(color, intensity, distance, 1.6);
    l.position.set(p.x ?? 0, p.y ?? 2, p.z ?? 0);
    this.scene.add(l);
    if (flicker) {
      const phase = this.random() * 10;
      this.updaters.push((_, c) => {
        l.intensity = intensity * (1 + flicker * (Math.sin(c.time * 11 + phase) * 0.6 + Math.sin(c.time * 23.7 + phase) * 0.4));
      });
    }
    return l;
  }

  onUpdate(fn: Updater): void { this.updaters.push(fn); }
  onDispose(fn: () => void): void { this.disposers.push(fn); }

  poi(p: PointOfInterest): void { this.pois.push(p); }
  collectible(c: Collectible): void { this.collectibles.push(c); }

  /** Scatter points inside a rectangle, rejecting anything `keep` refuses. */
  scatter(n: number, area: [number, number, number, number], keep: (x: number, z: number) => boolean = () => true): { x: number; z: number }[] {
    const out: { x: number; z: number }[] = [];
    for (let i = 0; i < n * 8 && out.length < n; i++) {
      const x = this.rand(area[0], area[1]), z = this.rand(area[2], area[3]);
      if (keep(x, z)) out.push({ x, z });
    }
    return out;
  }

  finish(): World {
    clearRoutes(this.routes, this.colliders); // every collider is in place by now
    for (const { material, cast, receive, geos } of this.statics.values()) {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) throw new Error('Static merge failed: mismatched geometry attributes');
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      this.scene.add(mesh);
    }
    this.statics.clear();
    const { scene, updaters, disposers } = this;
    return {
      scene,
      spawn: this.spawn,
      bounds: this.bounds,
      groundHeight: this.groundHeight,
      surfaceAt: this.surfaceAt,
      colliders: this.colliders,
      pois: this.pois,
      collectibles: this.collectibles,
      portal: this.portal,
      audio: this.audio,
      weather: this.weather,
      skyKeys: this.skyKeys,
      startHour: this.startHour,
      grade: this.grade,
      minimap: this.minimap,
      routes: this.routes,
      update: (dt, c) => { for (const u of updaters) u(dt, c); },
      dispose: () => {
        disposers.forEach((d) => d());
        // Shared cached textures survive; per-world geometry, materials and render targets do not.
        scene.traverse((o) => {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
          mats.forEach((mat) => {
            const uniforms = (mat as THREE.ShaderMaterial).uniforms;
            const values = [...Object.values(mat), ...(uniforms ? Object.values(uniforms).map((u) => u.value) : [])];
            for (const v of values) if ((v as THREE.Texture | null)?.isTexture && (v as THREE.Texture).userData.owned) (v as THREE.Texture).dispose();
            mat.dispose();
          });
          if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
        });
        scene.clear();
      },
    };
  }
}

const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
export function matrix(p: Place): THREE.Matrix4 {
  pos.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  quat.setFromEuler(eul.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ'));
  if (Array.isArray(p.s)) scl.set(...p.s); else scl.setScalar(p.s ?? 1);
  return m4.compose(pos, quat, scl);
}
