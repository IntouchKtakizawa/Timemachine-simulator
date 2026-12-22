/** The DevFoundy temporal laboratory. */
import * as THREE from 'three';
import { WorldBuilder } from '../kit/builder';
import { flat, glow, pbr } from '../kit/materials';
import { emitter } from '../kit/particles';
import type { BuildContext, World } from '../core/types';

export interface LabActions { openTimeline(): void; openJournal(): void }

function hologramPanel(title: string, lines: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(20,90,120,0.28)';
  g.fillRect(0, 0, 512, 320);
  g.strokeStyle = '#7ff0ff';
  g.lineWidth = 4;
  g.strokeRect(6, 6, 500, 308);
  g.fillStyle = '#dffcff';
  g.font = '700 38px ui-monospace, Menlo, monospace';
  g.fillText(title, 28, 60);
  g.font = '24px ui-monospace, Menlo, monospace';
  lines.forEach((l, i) => g.fillText(l, 28, 112 + i * 36));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.owned = true;
  return t;
}

export function buildLab(ctx: BuildContext, actions: LabActions): World {
  const b = new WorldBuilder(ctx, 7);
  const size = ctx.quality.textureSize;
  const floor = pbr('metal', size, { color: 0x3a4350, metalness: 0.75, roughness: 0.7, worldScale: 0.25 });
  const wall = pbr('metal', size, { color: 0x2a303b, metalness: 0.6, worldScale: 0.2 });
  const brass = flat(0xa9834a, { metalness: 0.9, roughness: 0.32 });
  const dark = flat(0x171b22, { metalness: 0.5, roughness: 0.55 });
  const strip = glow(0x49d8ff, 1.8);
  const amber = glow(0xffa53a, 2.2);

  b.bounds = { minX: -13, maxX: 13, minZ: -13, maxZ: 13 };
  b.spawn = { x: 0, z: 9, yaw: 0 };
  b.portal = [0, 0, -5];
  b.surfaceAt = () => 'metal';
  b.weather = ['clear'];
  b.startHour = 0;
  b.skyKeys = [{ t: 0, zenith: 0x03050b, horizon: 0x0a1226, ground: 0x05070a, sun: 0xaecbff, sunIntensity: 1.1, hemi: 0.9, fog: 0x070b16, fogDensity: 0.012, exposure: 1.15 }];
  b.grade = { tint: [0.96, 1, 1.06], saturation: 1.08, contrast: 1.06, vignette: 0.42, bloom: 0.55 };

  b.add(new THREE.CircleGeometry(15, 72), floor, { rx: -Math.PI / 2 }, false);
  for (const r of [3.6, 6.8, 10.4]) b.add(new THREE.RingGeometry(r, r + 0.07, 96), strip, { rx: -Math.PI / 2, y: 0.012 }, false, false);

  // Twelve wall bays with ribs, light strips and pipe runs.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const x = Math.sin(a) * 14, z = Math.cos(a) * 14;
    b.box(7.4, 7, 0.5, wall, { x, z, ry: a });
    b.colliders.push({ kind: 'box', x, z, hx: 3.7, hz: 0.6, rot: a });
    b.box(0.5, 7.6, 1.1, dark, { x: Math.sin(a + Math.PI / 12) * 13.7, z: Math.cos(a + Math.PI / 12) * 13.7, ry: a + Math.PI / 12 });
    b.box(4.6, 0.09, 0.1, i % 3 ? strip : amber, { x: Math.sin(a) * 13.7, z: Math.cos(a) * 13.7, y: 4.6, ry: a });
    b.box(4.6, 0.06, 0.1, strip, { x: Math.sin(a) * 13.7, z: Math.cos(a) * 13.7, y: 0.25, ry: a });
    for (const h of [5.4, 5.9]) b.add(new THREE.CylinderGeometry(0.12, 0.12, 7.2, 10), brass, { x: Math.sin(a) * 13.45, z: Math.cos(a) * 13.45, y: h, rz: Math.PI / 2, ry: a });
  }
  // Open dome ribs overhead.
  for (let i = 0; i < 6; i++) b.add(new THREE.TorusGeometry(14, 0.16, 8, 64, Math.PI), dark, { y: 1, ry: (i / 6) * Math.PI }, false, false);
  b.add(new THREE.TorusGeometry(4.2, 0.3, 10, 64), brass, { y: 8.5, rx: Math.PI / 2 }, false, false);

  // Capacitor columns with animated charge rings.
  const chargeRings: THREE.Mesh[] = [];
  for (const [x, z] of [[-7, -7], [7, -7], [-10, 3], [10, 3]] as const) {
    b.cylinder(0.75, 0.9, 0.7, dark, { x, z, solid: true });
    b.cylinder(0.34, 0.34, 3.6, glow(0x2aa8ff, 0.8), { x, z, y: 0.7 });
    b.cylinder(0.8, 0.65, 0.5, dark, { x, z, y: 4.3 });
    for (let k = 0; k < 3; k++) {
      const ring = b.object(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 32), brass));
      ring.position.set(x, 1.4 + k, z);
      ring.rotation.x = Math.PI / 2;
      chargeRings.push(ring);
    }
    b.audio.push({ kind: 'hum', position: [x, 2, z], volume: 0.35, radius: 9 });
  }

  // Meshing gears on the back wall.
  const gear = (r: number, teeth: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i <= teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r : r * 0.86;
      if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(rr, 0);
    }
    s.holes.push(new THREE.Path().absarc(0, 0, r * 0.3, 0, Math.PI * 2, true));
    return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  };
  const gears = ([[-6.2, 3, -12, 1.5, 20, 0.35], [-4, 4.1, -12.05, 0.95, 13, -0.54], [6, 2.8, -12, 1.7, 22, -0.3], [8, 4.4, -11.4, 0.8, 11, 0.66]] as const).map(([x, y, z, r, t, speed]) => {
    const m = b.object(new THREE.Mesh(gear(r, t), brass));
    m.position.set(x, y, z);
    return { m, speed };
  });
  // Pistons.
  const pistons = [-9.5, -8.4, -7.3].map((z, i) => {
    b.cylinder(0.32, 0.32, 1.5, dark, { x: 11.2, z, solid: true });
    const rod = b.object(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 12), brass));
    rod.position.set(11.2, 1.8, z);
    return { rod, phase: i * 2.1 };
  });
  b.audio.push({ kind: 'machinery', position: [11, 1.5, -8], volume: 0.5, radius: 16 }, { kind: 'machinery', position: [-6, 3, -11], volume: 0.3, radius: 14 }, { kind: 'hum', position: [0, 2, -5], volume: 0.6, radius: 18 });

  // Volumetric light shafts.
  const shaft = new THREE.MeshBasicMaterial({ color: 0x79b8ff, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z] of [[-5.5, 1], [5.5, 1], [0, 6], [0, -5]] as const) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 2.3, 9, 32, 1, true), shaft);
    cone.position.set(x, 4.5, z);
    b.scene.add(cone);
    b.light(0x9cc8ff, 16, 13, { x, y: 5.5, z });
  }
  b.light(0xffa04a, 12, 12, { x: 9, y: 2.5, z: -9 }, 0.08);
  emitter(b, { count: 700, area: [26, 7, 26], position: [0, 3.5, 0], color: 0xbfe0ff, size: 0.022, opacity: 0.5, additive: true, drift: 0.4, velocity: [0, 0.03, 0] });

  // Control console: the way to every era.
  b.box(3, 0.95, 0.9, dark, { x: 0, z: 2.2, solid: true });
  b.box(3.1, 0.08, 1.05, brass, { x: 0, z: 2.2, y: 0.95 });
  for (let i = 0; i < 18; i++) b.box(0.09, 0.05, 0.09, i % 5 === 0 ? amber : strip, { x: -1.25 + (i % 9) * 0.31, z: 2.35 + Math.floor(i / 9) * 0.2, y: 1.03 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06), new THREE.MeshBasicMaterial({ map: hologramPanel('TIMELINE', ['10 eras catalogued', 'capsule: ready', '> press E']), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  screen.position.set(0, 1.85, 2);
  b.scene.add(screen);

  const side = (x: number, z: number, ry: number, title: string, lines: string[]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.62), new THREE.MeshBasicMaterial({ map: hologramPanel(title, lines), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(x, 2.3, z);
    m.rotation.y = ry;
    b.scene.add(m);
    return m;
  };
  const archive = side(-6.5, 4, 0.9, 'ARCHIVE', ['your discoveries', '> press E']);
  const protocol = side(6.5, 4, -0.9, 'PROTOCOL', ['EVIDENCE: attested', 'RECONSTRUCTION: inferred', 'SPECULATIVE: imagined']);
  b.box(0.5, 1.3, 0.5, dark, { x: -6.5, z: 4, solid: true });

  const globe = new THREE.Group();
  globe.position.set(-9, 2.4, -3);
  globe.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0x66e8ff, wireframe: true, transparent: true, opacity: 0.45 })));
  globe.add(new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.012, 6, 80), strip));
  b.scene.add(globe);
  b.cylinder(0.55, 0.75, 0.9, dark, { x: -9, z: -3, solid: true });

  b.onUpdate((dt, c) => {
    gears.forEach((g) => { g.m.rotation.z += dt * g.speed; });
    pistons.forEach((p) => { p.rod.position.y = 1.7 + Math.sin(c.time * 2.4 + p.phase) * 0.45; });
    chargeRings.forEach((r, i) => { r.position.y = 1.0 + ((c.time * 0.7 + (i % 3)) % 3); });
    globe.rotation.y += dt * 0.3;
    globe.children[1]!.rotation.x = 1.2 + Math.sin(c.time * 0.4) * 0.3;
    for (const [i, p] of [screen, archive, protocol].entries()) p.position.y = (i ? 2.3 : 1.85) + Math.sin(c.time * 1.4 + i) * 0.03;
  });

  b.poi({ id: 'lab-console', title: 'Timeline console', position: [0, 1.2, 2.2], status: 'speculative', body: 'Choose a destination and a year.', sources: [], radius: 3, onInteract: actions.openTimeline });
  b.poi({ id: 'lab-archive', title: 'Discovery archive', position: [-6.5, 1.6, 4], status: 'speculative', body: 'Your journal.', sources: [], radius: 3, onInteract: actions.openJournal });
  return b.finish();
}
