/** The time machine itself: centrepiece of the lab and the return portal in every era. */
import * as THREE from 'three';
import { makeParticles } from './particles';
import { flat, glow } from './materials';

export interface Capsule {
  group: THREE.Group;
  /** 0 = idle, 1 = full power. */
  setCharge(v: number): void;
  update(dt: number, time: number): void;
}

export function capsule(): Capsule {
  const group = new THREE.Group();
  const brass = flat(0xb08a4a, { metalness: 0.9, roughness: 0.3 });
  const steel = flat(0x4a515c, { metalness: 0.85, roughness: 0.35 });
  const core = glow(0x55e6ff, 2);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, y = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.y = y;
    o.castShadow = o.receiveShadow = true;
    group.add(o);
    return o;
  };
  mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.24, 48), steel, 0.12);
  mesh(new THREE.TorusGeometry(2.3, 0.07, 10, 64), brass, 0.25).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(1.5, 0.05, 8, 48), core, 0.26).rotation.x = Math.PI / 2;
  const rings = [2.1, 1.82, 1.56].map((r, i) => {
    const pivot = new THREE.Group();
    pivot.position.y = 2.35;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.085, 12, 72), i === 1 ? steel : brass);
    ring.castShadow = true;
    pivot.add(ring);
    for (let k = 0; k < 8; k++) {
      const node = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.24), core);
      node.position.set(Math.cos((k / 8) * Math.PI * 2) * r, Math.sin((k / 8) * Math.PI * 2) * r, 0);
      pivot.add(node);
    }
    group.add(pivot);
    return pivot;
  });
  const halo = (color: number, strength: number, fade: number) => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uFade: { value: fade } },
    vertexShader: `varying vec3 vN, vV; varying float vH;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vH = uv.y; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength, uFade; varying vec3 vN, vV; varying float vH;
      void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 2.2) * mix(1.0, pow(1.0 - vH, 1.6) * smoothstep(0.0, 0.08, vH), uFade);
        gl_FragColor = vec4(uColor, a * uStrength); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const orbMat = halo(0x9ff4ff, 0.7, 0);
  const orb = mesh(new THREE.SphereGeometry(0.75, 32, 24), orbMat, 2.35);
  orb.castShadow = false;
  const beamMat = halo(0x3fc8ff, 0.22, 1);
  mesh(new THREE.CylinderGeometry(1.1, 2, 6, 48, 1, true), beamMat, 3.2).castShadow = false;
  const sparks = makeParticles({ count: 220, area: [3.6, 4.6, 3.6], position: [0, 2.4, 0], velocity: [0, 0.5, 0], color: 0x8fefff, size: 0.05, additive: true, opacity: 0.7, drift: 0.2 });
  group.add(sparks.points);
  const light = new THREE.PointLight(0x55d8ff, 10, 18, 1.5);
  light.position.y = 2.4;
  group.add(light);

  let charge = 0;
  const world = new THREE.Vector3();
  return {
    group,
    setCharge: (v) => { charge = v; },
    update(dt, time) {
      const speed = 0.25 + charge * charge * 11;
      rings[0]!.rotation.y += dt * speed;
      rings[1]!.rotation.x += dt * speed * 1.37;
      rings[2]!.rotation.y -= dt * speed * 1.8;
      rings[2]!.rotation.z += dt * speed * 0.6;
      orb.scale.setScalar(1 + Math.sin(time * 3) * 0.06 + charge * 1.6);
      orbMat.uniforms['uStrength']!.value = 0.7 + charge * 1.2;
      beamMat.uniforms['uStrength']!.value = 0.22 + charge * 0.8;
      core.emissiveIntensity = 2 + charge * 5;
      light.intensity = 10 + charge * 90;
      group.getWorldPosition(world);
      sparks.uniforms.uOrigin.value.set(world.x, world.y + 2.4, world.z);
      sparks.uniforms.uTime.value = time * (1 + charge * 4);
    },
  };
}
