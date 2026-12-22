/** Time-travel sequence: launch (in the current world) → tunnel (destination loads) → arrival. */
import * as THREE from 'three';
import { clamp, smooth } from '../kit/math';
import { makeParticles } from '../kit/particles';

export const LAUNCH = 4.2, TUNNEL = 6, ARRIVE = 1.4;

export class Tunnel {
  readonly scene = new THREE.Scene();
  private material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { time: { value: 0 }, progress: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float time, progress;
      varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float x0 = mod(i.x, w), x1 = mod(i.x + 1.0, w);
        return mix(mix(h(vec2(x0,i.y)), h(vec2(x1,i.y)), f.x), mix(h(vec2(x0,i.y+1.0)), h(vec2(x1,i.y+1.0)), f.x), f.y); }
      void main(){
        float a = vUv.x, d = vUv.y;
        float twist = a + d * 0.9 + time * 0.07;
        float swirl = n(vec2(twist * 8.0, d * 14.0 + time * 5.0), 8.0) * 0.65 + n(vec2(twist * 24.0, d * 40.0 + time * 11.0), 24.0) * 0.35;
        float streak = pow(n(vec2(a * 140.0, d * 6.0 + time * 9.0), 140.0), 7.0) * 2.6;
        float ring = pow(0.5 + 0.5 * sin(d * 90.0 + time * 16.0), 24.0) * 0.5;
        vec3 deep = vec3(0.015, 0.02, 0.09), mid = mix(vec3(0.05, 0.45, 0.85), vec3(0.95, 0.55, 0.16), smoothstep(0.55, 1.0, progress));
        vec3 col = mix(deep, mid, pow(swirl, 2.2) * 1.7) + vec3(0.7, 0.9, 1.0) * (streak + ring * swirl);
        col += vec3(1.0) * smoothstep(0.82, 1.0, d) * (0.3 + progress);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  private debris = makeParticles({ count: 700, area: [7, 7, 60], position: [0, 0, -24], velocity: [0, 0, 34], size: 0.06, color: 0xbfe9ff, additive: true, drift: 0.1 });

  constructor() {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 80, 96, 1, true), this.material);
    tube.rotation.x = -Math.PI / 2; // uv.y = 1 is the far end, ahead of the camera
    tube.position.z = -30;
    this.scene.add(tube, this.debris.points);
    this.scene.background = new THREE.Color(0x02030a);
  }

  /** `t` is seconds inside the tunnel. */
  frame(camera: THREE.PerspectiveCamera, t: number, calm: boolean): void {
    this.material.uniforms['time']!.value = t * (calm ? 0.25 : 1);
    this.material.uniforms['progress']!.value = clamp(t / TUNNEL);
    this.debris.uniforms.uTime.value = t * (calm ? 0.3 : 1);
    const k = calm ? 0 : 1;
    camera.position.set(Math.sin(t * 1.7) * 0.5 * k, Math.cos(t * 2.3) * 0.35 * k, 6);
    camera.rotation.set(Math.cos(t * 2.3) * 0.03 * k, Math.sin(t * 1.7) * 0.05 * k, Math.sin(t * 0.8) * 0.5 * k);
  }
}

const look = new THREE.Matrix4(), target = new THREE.Quaternion(), shake = new THREE.Vector3();

/** Pull the camera toward the machine while everything vibrates. */
export function launchCamera(camera: THREE.PerspectiveCamera, from: { pos: THREE.Vector3; quat: THREE.Quaternion; fov: number }, focus: THREE.Vector3, t: number, calm: boolean): void {
  const p = clamp(t / LAUNCH);
  const e = smooth(p);
  const dir = from.pos.clone().sub(focus).setY(0);
  if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
  const end = focus.clone().addScaledVector(dir.normalize(), 1.2);
  camera.position.lerpVectors(from.pos, end, e * e);
  target.setFromRotationMatrix(look.lookAt(camera.position, focus, camera.up));
  camera.quaternion.slerpQuaternions(from.quat, target, smooth(clamp(t / 1.2)));
  if (!calm) {
    const s = p * p * 0.09;
    camera.position.add(shake.set(Math.sin(t * 61), Math.sin(t * 47 + 1), Math.sin(t * 53 + 2)).multiplyScalar(s));
    camera.rotateZ(Math.sin(t * 37) * p * p * 0.03);
  }
  camera.fov = from.fov + (calm ? 0 : p * p * p * 34);
  camera.updateProjectionMatrix();
}
