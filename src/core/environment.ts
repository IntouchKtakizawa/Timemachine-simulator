/** Sky, sun/moon, fog, day/night interpolation, weather and image-based lighting. */
import * as THREE from 'three';
import { makeParticles } from '../kit/particles';
import { clamp, smoothstep } from '../kit/math';
import type { QualitySettings, SkyKey, WeatherKind, World } from './types';

const skyVert = `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`;
const skyFrag = `
uniform vec3 zenith, horizon, ground, sunColor, sunDir;
uniform float night, cloud, time, flash;
varying vec3 vDir;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.0), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += n(p)*a; p = p*2.03 + 1.7; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float up = d.y;
  vec3 col = up > 0.0 ? mix(horizon, zenith, pow(clamp(up,0.0,1.0), 0.55)) : mix(horizon, ground, clamp(-up*5.0, 0.0, 1.0));
  float s = max(dot(d, sunDir), 0.0);
  col += sunColor * (pow(s, 900.0) * 9.0 + pow(s, 12.0) * 0.22) * (1.0 - cloud * 0.8);
  if (night > 0.01 && up > 0.0) {
    vec2 sp = d.xz / (d.y + 0.25) * 140.0;
    float star = step(0.9925, h(floor(sp))) * smoothstep(0.5, 0.1, length(fract(sp) - 0.5));
    col += vec3(star) * night * (1.0 - cloud) * (0.6 + 0.4 * sin(time * 2.0 + h(floor(sp)) * 30.0));
  }
  if (up > 0.0) {
    vec2 cp = d.xz / (up + 0.12) * 1.4 + vec2(time * 0.006, time * 0.003);
    float c = smoothstep(1.0 - cloud * 0.85 - 0.12, 1.15 - cloud * 0.45, fbm(cp) + 0.08);
    vec3 cc = mix(horizon * 1.15 + sunColor * 0.12, zenith * 0.6 + horizon * 0.35, fbm(cp * 2.3));
    col = mix(col, cc, c * smoothstep(0.0, 0.12, up) * 0.92);
  }
  col += flash * vec3(0.6, 0.65, 0.8);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const ca = new THREE.Color(), cb = new THREE.Color();
const lightRight = new THREE.Vector3(), lightUp = new THREE.Vector3();
const mixHex = (out: THREE.Color, a: number, b: number, t: number) => out.copy(ca.setHex(a)).lerp(cb.setHex(b), t);

interface WeatherLook { cloud: number; fog: number; light: number; tint: number; precip?: { color: number; size: number; vel: [number, number, number]; count: number; opacity: number; drift: number } }

const WEATHER: Record<WeatherKind, WeatherLook> = {
  clear: { cloud: 0.22, fog: 1, light: 1, tint: 0xffffff },
  cloudy: { cloud: 0.7, fog: 1.3, light: 0.65, tint: 0xdfe4ea },
  rain: { cloud: 0.9, fog: 2.1, light: 0.45, tint: 0xaeb8c4, precip: { color: 0x9fb4c8, size: 0.05, vel: [0.6, -14, 0], count: 6000, opacity: 0.55, drift: 0 } },
  storm: { cloud: 1, fog: 2.6, light: 0.3, tint: 0x8d97a8, precip: { color: 0x9fb4c8, size: 0.06, vel: [4, -18, 1], count: 9000, opacity: 0.6, drift: 0.1 } },
  fog: { cloud: 0.6, fog: 4.2, light: 0.6, tint: 0xd8dade },
  dust: { cloud: 0.35, fog: 3.2, light: 0.8, tint: 0xe8c48c, precip: { color: 0xd8b27a, size: 0.07, vel: [7, -0.3, 1.5], count: 3500, opacity: 0.45, drift: 0.8 } },
  snow: { cloud: 0.85, fog: 2, light: 0.65, tint: 0xdce6f2, precip: { color: 0xffffff, size: 0.075, vel: [0.3, -1.3, 0.1], count: 4000, opacity: 0.85, drift: 0.7 } },
  ash: { cloud: 0.75, fog: 2.4, light: 0.55, tint: 0xc9b8ac, precip: { color: 0x6f6862, size: 0.06, vel: [0.5, -0.8, 0.2], count: 2500, opacity: 0.75, drift: 0.9 } },
};

export class Environment {
  readonly sunDirection = new THREE.Vector3(0.4, 0.8, 0.3);
  daylight = 1;
  weather: WeatherKind = 'clear';
  lightning = 0;
  private sun = new THREE.DirectionalLight(0xffffff, 3);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.FogExp2(0x99aabb, 0.004);
  private precip: ReturnType<typeof makeParticles> | null = null;
  private precipTarget = 0;
  private fading: ReturnType<typeof makeParticles>[] = [];
  private look = { cloud: 0.22, fog: 1, light: 1, tint: new THREE.Color(0xffffff) };
  private pmrem: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envScene = new THREE.Scene();
  private envAge = Infinity;
  private nextStrike = 5;

  constructor(private renderer: THREE.WebGLRenderer, private world: World, private quality: QualitySettings, private onThunder: () => void) {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() },
        sunColor: { value: new THREE.Color() }, sunDir: { value: this.sunDirection },
        night: { value: 0 }, cloud: { value: 0.2 }, time: { value: 0 }, flash: { value: 0 },
      },
      vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene.add(new THREE.Mesh(this.sky.geometry, this.skyMat));
    world.scene.add(this.sky, this.hemi, this.sun, this.sun.target);
    world.scene.fog = this.fog;
    if (quality.shadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.setScalar(quality.shadowMapSize);
      const c = this.sun.shadow.camera;
      c.left = c.bottom = -55; c.right = c.top = 55; c.near = 10; c.far = 320;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.04;
    }
  }

  setWeather(w: WeatherKind): void {
    this.weather = w;
    if (this.precip) this.fading.push(this.precip);
    this.precip = null;
    const p = WEATHER[w].precip;
    if (p) {
      this.precip = makeParticles({ count: Math.round(p.count * this.quality.density), area: [50, 24, 50], velocity: p.vel, size: p.size, color: p.color, opacity: 0, drift: p.drift, streak: w === 'rain' || w === 'storm' });
      this.precipTarget = p.opacity;
      this.world.scene.add(this.precip.points);
    }
    this.envAge = Infinity;
  }

  update(dt: number, time: number, hour: number, player: THREE.Vector3): void {
    const keys = this.world.skyKeys;
    let i = keys.findIndex((k) => k.t > hour);
    const b: SkyKey = keys[i < 0 ? 0 : i]!, a: SkyKey = keys[i <= 0 ? keys.length - 1 : i - 1]!;
    const span = ((b.t - a.t + 24) % 24) || 24;
    const t = clamp(((hour - a.t + 24) % 24) / span);

    const target = WEATHER[this.weather];
    const k = Math.min(1, dt * 0.6);
    this.look.cloud += (target.cloud - this.look.cloud) * k;
    this.look.fog += (target.fog - this.look.fog) * k;
    this.look.light += (target.light - this.look.light) * k;
    this.look.tint.lerp(ca.setHex(target.tint), k);

    const angle = ((hour - 6) / 24) * Math.PI * 2;
    const elevation = Math.sin(angle);
    const moon = elevation < 0;
    // Key light and disc fade to nothing while sun and moon trade places.
    const twilight = smoothstep(0, 0.16, Math.abs(elevation));
    this.sunDirection.set(Math.cos(angle) * (moon ? -1 : 1), Math.max(0.12, Math.abs(elevation)), 0.35).normalize();
    this.daylight = smoothstep(-0.15, 0.25, elevation);

    const u = this.skyMat.uniforms;
    mixHex(u.zenith!.value, a.zenith, b.zenith, t).multiply(this.look.tint);
    mixHex(u.horizon!.value, a.horizon, b.horizon, t).multiply(this.look.tint);
    mixHex(u.ground!.value, a.ground, b.ground, t);
    mixHex(u.sunColor!.value, a.sun, b.sun, t).multiplyScalar(twilight);
    u.night!.value = 1 - this.daylight;
    u.cloud!.value = this.look.cloud;
    u.time!.value = time;

    // Lightning: random double flash with delayed thunder.
    if (this.weather === 'storm') {
      this.nextStrike -= dt;
      if (this.nextStrike < 0) { this.nextStrike = 5 + Math.random() * 10; this.lightning = 1; this.onThunder(); }
    }
    this.lightning = Math.max(0, this.lightning - dt * 3.5);
    const flash = this.lightning > 0.5 || (this.lightning > 0.1 && this.lightning < 0.3) ? this.lightning : 0;
    u.flash!.value = flash * 0.6;

    mixHex(this.sun.color, a.sun, b.sun, t);
    this.sun.intensity = (a.sunIntensity + (b.sunIntensity - a.sunIntensity) * t) * this.look.light * twilight + flash * 3;
    this.followShadow(player);
    this.hemi.intensity = (a.hemi + (b.hemi - a.hemi) * t) * (0.6 + this.look.light * 0.4) + flash * 2;
    this.hemi.color.copy(u.zenith!.value).lerp(u.horizon!.value, 0.6);
    this.hemi.groundColor.copy(u.ground!.value);
    mixHex(this.fog.color, a.fog, b.fog, t).multiply(this.look.tint);
    this.fog.density = (a.fogDensity + (b.fogDensity - a.fogDensity) * t) * this.look.fog;
    this.renderer.toneMappingExposure = (a.exposure ?? 1) + ((b.exposure ?? 1) - (a.exposure ?? 1)) * t;

    for (const fx of [this.precip, ...this.fading]) {
      if (!fx) continue;
      const u = fx.uniforms;
      u.uTime.value = time;
      u.uOrigin.value.set(player.x, player.y + 8, player.z);
      const goal = fx === this.precip ? this.precipTarget : 0;
      u.uOpacity.value += Math.sign(goal - u.uOpacity.value) * Math.min(Math.abs(goal - u.uOpacity.value), dt * 0.25);
    }
    this.fading = this.fading.filter((fx) => {
      if (fx.uniforms.uOpacity.value > 0.001) return true;
      this.drop(fx);
      return false;
    });

    // Refresh the reflection environment occasionally as the sky changes.
    this.envAge += dt;
    if (this.envAge > (this.quality.reflections ? 4 : 20)) {
      this.envAge = 0;
      const next = this.pmrem.fromScene(this.envScene, 0.02);
      this.world.scene.environment = next.texture;
      this.world.scene.environmentIntensity = 0.45;
      this.envTarget?.dispose();
      this.envTarget = next;
    }
  }

  private drop(fx: ReturnType<typeof makeParticles>): void {
    this.world.scene.remove(fx.points);
    fx.points.geometry.dispose();
    (fx.points.material as THREE.Material).dispose();
  }

  /** Snap the shadow camera to whole texels so edges do not crawl as the player walks. */
  private followShadow(player: THREE.Vector3): void {
    const texel = 110 / this.quality.shadowMapSize;
    const right = lightRight.set(0, 1, 0).cross(this.sunDirection).normalize();
    const up = lightUp.copy(this.sunDirection).cross(right);
    const x = player.dot(right), y = player.dot(up);
    const target = this.sun.target.position.copy(player)
      .addScaledVector(right, Math.round(x / texel) * texel - x)
      .addScaledVector(up, Math.round(y / texel) * texel - y);
    this.sun.position.copy(target).addScaledVector(this.sunDirection, 150);
  }

  dispose(): void {
    for (const fx of [this.precip, ...this.fading]) if (fx) this.drop(fx);
    this.precip = null;
    this.fading = [];
    this.world.scene.remove(this.sky, this.hemi, this.sun, this.sun.target);
    this.sky.geometry.dispose();
    this.skyMat.dispose();
    this.sun.dispose();
    this.envTarget?.dispose();
    this.pmrem.dispose();
    this.world.scene.environment = null;
  }
}
