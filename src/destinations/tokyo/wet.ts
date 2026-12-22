/**
 * Wet-street layer: a planar reflection drawn translucently over the lit road, with puddles,
 * vertically smeared highlights and rain rings. Local helper; the kit has no planar reflector.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { WorldBuilder } from '../../kit/builder';

const shader = {
  name: 'WetStreet',
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uWet: { value: 1 }, uRain: { value: 1 } },
  ]),
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    #include <fog_pars_vertex>
    void main(){
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime, uWet, uRain;
    varying vec4 vUv;
    varying vec3 vWorld;
    #include <fog_pars_fragment>
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.0), f.x), f.y); }
    vec2 rings(vec2 p, float t){
      vec2 o = vec2(0.0);
      for (int k = 0; k < 2; k++) {
        vec2 q = p * (1.7 + float(k) * 0.9) + float(k) * 17.3;
        vec2 c = floor(q), f = fract(q) - 0.5;
        float ph = fract(t * (0.9 + h(c) * 0.6) + h(c + 3.1));
        vec2 d = f - (vec2(h(c + 7.0), h(c + 9.0)) - 0.5) * 0.4;
        float r = length(d);
        float w = sin((r - ph * 0.45) * 55.0) * smoothstep(0.07, 0.0, abs(r - ph * 0.45)) * (1.0 - ph);
        o += d / max(r, 0.001) * w;
      }
      return o;
    }
    void main(){
      vec3 toEye = cameraPosition - vWorld;
      float dist = length(toEye);
      float cosv = clamp(toEye.y / dist, 0.0, 1.0);
      float puddle = smoothstep(0.45, 0.68, n(vWorld.xz * 0.23) * 0.65 + n(vWorld.xz * 0.9) * 0.35);
      float grain = n(vWorld.xz * 9.0) - 0.5;
      vec2 ripple = rings(vWorld.xz, uTime) * uRain * smoothstep(30.0, 6.0, dist);
      vec2 bend = vec2(grain, n(vWorld.xz * 11.0 + 5.0) - 0.5) * mix(0.008, 0.001, puddle)
                + vec2(n(vWorld.xz * 2.2) - 0.5, 0.0) * 0.003 + ripple * 0.008;
      vec2 base = vUv.xy / vUv.w + bend;
      float smear = mix(0.05, 0.006, puddle);
      vec3 col = vec3(0.0);
      float total = 0.0;
      for (int i = -5; i <= 5; i++) {
        float fi = float(i) / 5.0;
        float w = 1.0 - abs(fi) * 0.75;
        col += texture2D(tDiffuse, base + vec2(grain * 0.004 * fi, fi * smear + (h(vWorld.xz * 40.0 + float(i)) - 0.5) * smear * 0.25)).rgb * w;
        total += w;
      }
      col /= total;
      float fresnel = 0.22 + 0.78 * pow(1.0 - cosv, 2.4);
      float a = clamp(uWet * fresnel * mix(0.62, 1.25, puddle), 0.0, 0.94);
      gl_FragColor = vec4(col * 1.08, a);
      #include <fog_fragment>
    }`,
};

export function wetStreet(b: WorldBuilder, width: number, depth: number, x: number, z: number): void {
  const geo = new THREE.PlaneGeometry(width, depth);
  const scale = b.ctx.quality.name === 'ultra' ? 0.75 : 0.5;
  const mirror = new Reflector(geo, {
    shader,
    clipBias: 0.002,
    textureWidth: Math.round(window.innerWidth * scale),
    textureHeight: Math.round(window.innerHeight * scale),
    multisample: 0,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(x, 0.045, z);
  const material = mirror.material as THREE.ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  material.fog = true;
  material.needsUpdate = true;
  b.scene.add(mirror);
  const u = material.uniforms;
  let wet = 1, rain = 1;
  b.onUpdate((dt, c) => {
    const raining = c.weather === 'rain' || c.weather === 'storm';
    const k = Math.min(1, dt * 0.5);
    wet += ((raining ? 1 : c.weather === 'clear' ? 0.62 : 0.75) - wet) * k;
    rain += ((raining ? 1 : 0) - rain) * k;
    u['uTime']!.value = c.time;
    u['uWet']!.value = wet;
    u['uRain']!.value = rain;
  });
  b.onDispose(() => mirror.dispose());
}
