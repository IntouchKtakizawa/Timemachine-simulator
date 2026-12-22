/** GPU particle fields: all motion is computed in the vertex shader. */
import * as THREE from 'three';
import type { WorldBuilder } from './builder';

export interface EmitterOptions {
  count: number;
  /** Box the particles live in, centred on position. */
  area: [number, number, number];
  position?: [number, number, number];
  velocity?: [number, number, number];
  size?: number;
  color?: THREE.ColorRepresentation;
  opacity?: number;
  drift?: number;
  additive?: boolean;
  /** Rising particles (smoke, embers) grow and fade over their life. */
  plume?: boolean;
  /** Render as falling streaks (rain). */
  streak?: boolean;
  seed?: () => number;
}

export function makeParticles(o: EmitterOptions): { points: THREE.Points; uniforms: { uTime: { value: number }; uOpacity: { value: number }; uOrigin: { value: THREE.Vector3 } } } {
  const r = o.seed ?? Math.random;
  const g = new THREE.BufferGeometry();
  const data = new Float32Array(o.count * 3), seed = new Float32Array(o.count);
  for (let i = 0; i < o.count; i++) {
    data.set([r(), r(), r()], i * 3);
    seed[i] = r();
  }
  g.setAttribute('position', new THREE.BufferAttribute(data, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: { value: 0 }, uOpacity: { value: o.opacity ?? 0.8 }, uOrigin: { value: new THREE.Vector3(...(o.position ?? [0, 0, 0])) },
    uArea: { value: new THREE.Vector3(...o.area) }, uVel: { value: new THREE.Vector3(...(o.velocity ?? [0, 0, 0])) },
    uSize: { value: o.size ?? 0.08 }, uDrift: { value: o.drift ?? 0.3 }, uColor: { value: new THREE.Color(o.color ?? 0xffffff) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    defines: { ...(o.plume && { PLUME: 1 }), ...(o.streak && { STREAK: 1 }) },
    vertexShader: `
      attribute float seed;
      uniform float uTime, uSize, uDrift;
      uniform vec3 uArea, uVel, uOrigin;
      varying float vFade;
      void main() {
        vec3 p = position;
        float grow = 1.0;
        #ifdef PLUME
          float life = fract(seed + uTime * (0.08 + seed * 0.05));
          p = vec3((position.x - 0.5) * (0.2 + life), life, (position.z - 0.5) * (0.2 + life)) * uArea;
          p += uVel * life * 4.0;
          grow = 0.4 + life * 2.2;
          vFade = smoothstep(0.0, 0.1, life) * (1.0 - life);
        #else
          // Anchored in world space: the box follows its origin but particles do not.
          p = (fract(position + (uVel * uTime - uOrigin) / max(uArea, vec3(0.001))) - 0.5) * uArea;
          vFade = 1.0;
        #endif
        p.x += sin(uTime * 0.7 + seed * 43.0) * uDrift;
        p.z += cos(uTime * 0.6 + seed * 71.0) * uDrift;
        vec4 mv = viewMatrix * vec4(p + uOrigin, 1.0);
        gl_PointSize = min(64.0, uSize * grow * 700.0 / max(0.1, -mv.z));
        #ifdef STREAK
          gl_PointSize = min(64.0, gl_PointSize * 6.0);
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        #ifdef STREAK
          d = max(abs(gl_PointCoord.x - 0.5) * 9.0, abs(gl_PointCoord.y - 0.5));
        #endif
        float a = smoothstep(0.5, 0.05, d) * uOpacity * vFade;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  return { points, uniforms };
}

export function emitter(b: WorldBuilder, o: EmitterOptions): void {
  const { points, uniforms } = makeParticles({ ...o, count: b.count(o.count), seed: b.random });
  b.scene.add(points);
  b.onUpdate((_, c) => { uniforms.uTime.value = c.time; });
}

/** Flame, embers, smoke and a flickering light: torches, hearths, braziers. */
export function fire(b: WorldBuilder, x: number, y: number, z: number, size = 1, light = true): void {
  emitter(b, { count: 40, area: [0.5 * size, 1.1 * size, 0.5 * size], position: [x, y, z], color: 0xff8a2a, size: 0.28 * size, additive: true, plume: true, drift: 0.05 });
  emitter(b, { count: 24, area: [0.8 * size, 5 * size, 0.8 * size], position: [x, y + 0.8 * size, z], color: 0x55504c, size: 0.5 * size, opacity: 0.25, plume: true, velocity: [0.15, 0, 0.08] });
  if (light) b.light(0xff9a45, 14 * size, 14 * size, { x, y: y + 0.6 * size, z }, 0.18);
  b.audio.push({ kind: 'fire', position: [x, y, z], volume: 0.5 * size, radius: 14 });
}
