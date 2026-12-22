/** Hell Creek floodplain, c. 66 million BCE. North is -z; the river runs north-south along the east. */
import * as THREE from 'three';
import { WorldBuilder } from '../../kit/builder';
import { flock } from '../../kit/fauna';
import { flat, pbr } from '../../kit/materials';
import { fbm, smoothstep } from '../../kit/math';
import { emitter } from '../../kit/particles';
import { terrain } from '../../kit/terrain';
import { plant } from '../../kit/vegetation';
import { water } from '../../kit/water';
import type { BuildContext, Source, World } from '../../core/types';
import { herd, skinMaterial, soarers, type Animal } from './creatures';
import { grove, litter } from './foliage';

const WATER_Y = -0.5;
const HALF_RIVER = 8;
const POND = { x: -36, z: -36, r: 9 };

const river = (z: number) => 24 + 9 * Math.sin(z * 0.032) + 4 * Math.sin(z * 0.08);
/** Distance outside the water's edge; negative inside the river or backwater. */
const bank = (x: number, z: number) => Math.min(Math.abs(x - river(z)) - HALF_RIVER, Math.hypot(x - POND.x, (z - POND.z) * 1.4) - POND.r);

function height(x: number, z: number): number {
  const far = smoothstep(75, 150, Math.hypot(x, z + 10));
  const near = (fbm(x * 0.07, z * 0.07, 4) - 0.45) * 0.34;
  const ridges = far * Math.pow(fbm(x * 0.018 + 7, z * 0.018, 4), 2) * 46;
  const h = Math.max(-0.12, near) + ridges;
  const wet = 1 - smoothstep(-2.5, 2, bank(x, z));
  return h * (1 - wet) - wet * 2.1;
}

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 66);
  const size = ctx.quality.textureSize;
  const bark = pbr('bark', size, { color: 0x7a604a, worldScale: 0.7 });
  const rock = pbr('stone', size, { color: 0x8c7a64, worldScale: 0.3 });
  const strata = [0x6d5a48, 0x9b8567, 0x4f4740, 0xa89478, 0x7c5f46].map((color) => pbr('stone', size, { color, worldScale: 0.45 }));
  const mud = flat(0x2e2316, { roughness: 0.35 });

  b.bounds = { minX: -52, maxX: 42, minZ: -68, maxZ: 44 };
  b.spawn = { x: 0, z: 30, yaw: 0 };
  b.portal = [0, 0, 37];
  b.weather = ['clear', 'cloudy', 'fog', 'rain', 'storm'];
  b.startHour = 8.5;
  b.grade = { tint: [1.04, 1.01, 0.93], saturation: 1.12, contrast: 1.08, vignette: 0.3, bloom: 0.32 };
  b.skyKeys = [
    { t: 0, zenith: 0x1c3566, horizon: 0x34587c, ground: 0x35452f, sun: 0xbcd4ff, sunIntensity: 1.7, hemi: 1.7, fog: 0x223a52, fogDensity: 0.0055, exposure: 1.6 },
    { t: 5.8, zenith: 0x2e4a7c, horizon: 0xeb9a72, ground: 0x3c3424, sun: 0xffa66a, sunIntensity: 1.4, hemi: 0.65, fog: 0xb88a78, fogDensity: 0.009, exposure: 1.05 },
    { t: 8.5, zenith: 0x4c86c4, horizon: 0xd9dcc0, ground: 0x5a5436, sun: 0xfff0c8, sunIntensity: 2.7, hemi: 0.85, fog: 0xb9c4a8, fogDensity: 0.0058, exposure: 0.98 },
    { t: 12.5, zenith: 0x3b78c2, horizon: 0xcfe0e0, ground: 0x60603c, sun: 0xfff8e8, sunIntensity: 3.1, hemi: 0.95, fog: 0xb5cbc4, fogDensity: 0.0042, exposure: 0.9 },
    { t: 17.6, zenith: 0x3c5490, horizon: 0xf7a95a, ground: 0x4a3a22, sun: 0xffa550, sunIntensity: 2.6, hemi: 0.65, fog: 0xcf9060, fogDensity: 0.006 },
    { t: 19.6, zenith: 0x283a70, horizon: 0x8a5670, ground: 0x3a3826, sun: 0xff8a68, sunIntensity: 1.3, hemi: 1.3, fog: 0x3e3a56, fogDensity: 0.006, exposure: 1.45 },
  ];

  const soil = new THREE.Color(0x6e5a36), moss = new THREE.Color(0x5c5228), silt = new THREE.Color(0x85704e), wetMud = new THREE.Color(0x3d3020), badland = new THREE.Color(0xa08664), tmp = new THREE.Color();
  terrain(b, {
    size: 440, segments: ctx.quality.density > 0.5 ? 180 : 120, height, texture: 'ground', texelScale: 0.22,
    color: (x, z, h) => {
      tmp.copy(soil).lerp(moss, smoothstep(0.4, 0.65, fbm(x * 0.055, z * 0.055, 4)));
      const d = bank(x, z);
      tmp.lerp(silt, 1 - smoothstep(1.5, 7, d));
      tmp.lerp(wetMud, 1 - smoothstep(-0.5, 2, d));
      if (h > 4) tmp.lerp(badland, smoothstep(4, 12, h) * (0.5 + 0.5 * Math.round(fbm(h * 0.55, 3, 2) * 2) / 2));
      tmp.offsetHSL(0, 0, (fbm(x * 0.4, z * 0.4, 3) - 0.5) * 0.08);
      return tmp.getHex();
    },
  });
  b.surfaceAt = (x, z) => (b.groundHeight(x, z) < WATER_Y ? 'water' : 'mud');
  water(b, { width: 150, depth: 440, x: 0, y: WATER_Y, color: 0x2b3a1c });

  // Keep the player out of the river and backwater.
  for (let z = -76; z <= 52; z += 3) b.colliders.push({ kind: 'box', x: river(z), z, hx: HALF_RIVER - 0.3, hz: 1.7 });
  b.colliders.push({ kind: 'circle', x: POND.x, z: POND.z, r: POND.r - 3 }, { kind: 'box', x: POND.x, z: POND.z, hx: POND.r - 0.5, hz: 4 });
  for (let z = -70; z < 46; z += 8) b.minimap.push({ type: 'line', x: river(z), z, x2: river(z + 8), z2: z + 8, color: '#3a6f82' });
  b.minimap.push({ type: 'circle', x: POND.x, z: POND.z, r: POND.r, color: '#3a6f82' });

  // Ground cover and animals away from the river are left out of the water's mirror pass.
  const unmirrored = (make: () => void) => {
    const from = b.scene.children.length;
    make();
    for (const o of b.scene.children.slice(from)) o.traverse((c) => c.layers.set(1));
  };
  let camera: THREE.Camera | null = null;
  b.onUpdate((_, c) => { camera = c.camera; camera.layers.enable(1); });
  b.onDispose(() => camera?.layers.disable(1));

  // ── Animals ───────────────────────────────────────────────
  const skin = skinMaterial();
  const animals: Animal[] = [
    { species: 'rex', path: [[-4, 3]], yaw: 1.05 },
    { species: 'triceratops', path: [[-25, 9]], behaviour: 'graze', yaw: 1.9 },
    { species: 'triceratops', path: [[-33, -8]], behaviour: 'graze', yaw: 0.6, scale: 0.94 },
    { species: 'triceratops', path: [[-20, -20], [-14, -34], [-24, -52], [-30, -22]], speed: 0.8 },
    { species: 'triceratops', path: [[-24, 17]], behaviour: 'graze', yaw: 2.4, scale: 0.42 },
    { species: 'edmontosaurus', path: [[6, -13]], behaviour: 'graze', yaw: Math.PI / 2 },
    { species: 'edmontosaurus', path: [[2.5, -24]], behaviour: 'graze', yaw: 1.85, scale: 0.92 },
    { species: 'edmontosaurus', path: [[1, -37]], behaviour: 'watch', yaw: 0.3 },
    { species: 'edmontosaurus', path: [[-4, -40], [3, -52], [-8, -62], [-12, -46]], speed: 1.1 },
    { species: 'edmontosaurus', path: [[-7, -46], [0, -56], [-11, -66], [-14, -50]], speed: 1.1, scale: 0.8 },
    { species: 'edmontosaurus', path: [[0, -32]], behaviour: 'graze', yaw: -0.7, scale: 0.5 },
    { species: 'azhdarchid', path: [[15, 9]], behaviour: 'graze', yaw: 2.3 },
    { species: 'azhdarchid', path: [[19, 3]], behaviour: 'watch', yaw: -0.9 },
    { species: 'azhdarchid', path: [[17, -2], [13, 6], [20, 16], [20, 6]], speed: 0.7, scale: 0.9 },
    { species: 'thescelosaurus', path: [[-9, 18]], behaviour: 'graze', yaw: 1.2 },
    { species: 'thescelosaurus', path: [[-11.5, 21]], behaviour: 'watch', yaw: 1.9 },
    { species: 'thescelosaurus', path: [[-14, 14], [-7, 12], [-10, 24], [-17, 22]], speed: 1.6 },
    { species: 'thescelosaurus', path: [[10, 26], [16, 33], [8, 40], [7, 31]], speed: 1.4, scale: 0.9 },
    { species: 'thescelosaurus', path: [[-40, 2], [-34, 8], [-44, 14]], speed: 1.3 },
    { species: 'ankylosaurus', path: [[-34, 26], [-42, 16], [-38, 32]], speed: 0.45 },
    { species: 'croc', path: [[river(21) - HALF_RIVER - 0.2, 21]], behaviour: 'rest', yaw: 0.3 },
    { species: 'croc', path: [[river(14) - HALF_RIVER + 0.4, 14]], behaviour: 'rest', yaw: 2.6, scale: 0.7 },
    { species: 'croc', path: [[POND.x + POND.r, POND.z + 1]], behaviour: 'rest', yaw: -1.2, scale: 0.85 },
  ];
  const nearRiver = (a: Animal) => a.path.some(([x, z]) => bank(x, z) < 11);
  herd(b, skin, animals.filter(nearRiver));
  unmirrored(() => herd(b, skin, animals.filter((a) => !nearRiver(a))));
  soarers(b, skin, [
    { centre: [10, 30, -55], radius: 34, speed: 0.11, phase: 4.2 },
    { centre: [-20, 42, -80], radius: 45, speed: 0.08, phase: 1.3 },
    { centre: [35, 24, -20], radius: 26, speed: 0.13, phase: 2.8 },
  ]);
  flock(b, 30, [18, 9, -18], 16, 0x2c2a30, 0.22);
  flock(b, 14, [-30, 14, -30], 20, 0x4a3426, 0.3);

  // ── Vegetation ────────────────────────────────────────────
  // Open ground where animals stand and walk, and a corridor from the arrival point to the river.
  const clearings: [number, number, number][] = [[0, 32, 11], [-2, 8, 17], [-25, 9, 9], [-33, -8, 9], [-20, -30, 10], [-24, -50, 8], [3, -20, 12], [-5, -48, 12], [-8, -62, 9], [15, 8, 10], [-11, 18, 8], [-38, 22, 9], [-40, 2, 6], [12, 33, 7], [-42, -18, 7], [13, 22, 6], [0, -35, 8]];
  const open = (x: number, z: number, pad = 0) => clearings.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + pad);
  const free = (x: number, z: number) => bank(x, z) > 3 && !open(x, z);
  // Bare mud around the trackway so the prints can be read.
  const onTrack = (x: number, z: number) => {
    const t = Math.max(0, Math.min(1, ((x - 9.5) * 9.2 - (z - 24.5) * 6) / (9.2 ** 2 + 6 ** 2)));
    return Math.hypot(x - 9.5 - t * 9.2, z - 24.5 + t * 6) < 2.2;
  };

  // Only trees on the river banks need to appear in the water; far stands cast no shadows.
  grove(b, 'broadleaf', b.scatter(b.count(16), [-6, 14, -72, 48], free), { solid: 0.45, scale: [0.85, 1.35] });
  grove(b, 'broadleaf', b.scatter(b.count(18), [28, 56, -90, 60], (x, z) => bank(x, z) > 3), { solid: 0.45, scale: [0.85, 1.35], cast: false });
  unmirrored(() => grove(b, 'broadleaf', b.scatter(b.count(34), [-58, -6, -72, 48], free), { solid: 0.45, scale: [0.85, 1.35] }));
  grove(b, 'redwood', b.scatter(b.count(22), [34, 80, -110, 70], (x, z) => bank(x, z) > 4), { solid: 0.55, scale: [0.75, 1.35], cast: false });
  unmirrored(() => {
    grove(b, 'redwood', b.scatter(b.count(28), [-66, -20, -70, 56], free), { solid: 0.55, scale: [0.75, 1.35] });
    grove(b, 'redwood', [...b.scatter(b.count(30), [-60, 30, -115, -70], free), ...b.scatter(b.count(16), [-100, -66, -90, 60])], { solid: 0.55, scale: [0.75, 1.35], cast: false });
  });
  plant(b, 'palm', b.scatter(b.count(22), [-50, 40, -66, 44], (x, z) => free(x, z) && bank(x, z) < 14), { solid: true, scale: [0.6, 1] });
  plant(b, 'cycad', b.scatter(b.count(60), [-55, 44, -70, 46], free), { solid: true, scale: [0.55, 1.1] });
  unmirrored(() => grove(b, 'fern', [...b.scatter(b.count(470), [-56, 44, -72, 48], (x, z) => bank(x, z) > 1.5 && fbm(x * 0.09, z * 0.09) > 0.46 && !open(x, z, -5) && !onTrack(x, z)), ...b.scatter(b.count(80), [-20, 18, 10, 40], (x, z) => bank(x, z) > 2 && Math.abs(x) > 3 && !onTrack(x, z))], { scale: [0.45, 0.95], cast: false }));
  unmirrored(() => grove(b, 'bush', b.scatter(b.count(110), [-58, 44, -74, 48], free), { scale: [0.6, 1.3], cast: false }));
  unmirrored(() => plant(b, 'flower', b.scatter(b.count(60), [-30, 18, -10, 42], (x, z) => bank(x, z) > 2 && !onTrack(x, z)), { scale: [0.45, 0.75] }));
  unmirrored(() => grove(b, 'horsetail', b.scatter(b.count(80), [-48, 46, -80, 50], (x, z) => { const d = bank(x, z); return d > -0.3 && d < 2.2 && !(Math.hypot(x - 15, z - 8) < 9) && !(Math.hypot(x - 8, z + 18) < 9); }), { cast: false, scale: [0.6, 1.2] }));
  unmirrored(() => grove(b, 'distant', b.scatter(b.count(360), [-200, 200, -210, 160], (x, z) => bank(x, z) > 4 && Math.hypot(x, z + 10) > 85), { cast: false, scale: [0.7, 1.7] }));
  unmirrored(() => litter(b, b.scatter(b.count(1500), [-40, 30, -40, 44], (x, z) => bank(x, z) > 1)));

  // Fallen logs and boulders.
  for (const [x, z, ry, len] of [[-15, 29, 0.5, 6], [9, -2, -1.1, 4.5], [-41, -2, 1.9, 7], [6, -60, 0.2, 6]] as const) {
    b.add(new THREE.CylinderGeometry(0.42, 0.55, len, 14).rotateZ(Math.PI / 2), bark, { x, z, y: 0.36, ry });
    b.add(new THREE.CylinderGeometry(0.13, 0.2, 1.4, 8), bark, { x: x + Math.cos(ry), z: z - Math.sin(ry), y: 0.9, rz: 0.6 });
    b.colliders.push({ kind: 'box', x, z, hx: len / 2, hz: 0.55, rot: ry });
  }
  for (const p of b.scatter(b.count(70), [-55, 45, -75, 48], (x, z) => bank(x, z) > -0.5 && bank(x, z) < 4)) {
    b.add(new THREE.DodecahedronGeometry(b.rand(0.12, 0.45), 0), rock, { x: p.x, z: p.z, y: b.groundHeight(p.x, p.z) + 0.05, ry: b.rand(0, 6), s: [1.3, 0.6, 1] });
  }

  // Cut bank of layered floodplain sediment: the record that will one day hold these animals.
  for (let i = 0; i < 9; i++) {
    const w = 6 - i * 0.48, thick = 0.34 + (i % 3) * 0.12;
    const slab = new THREE.BoxGeometry(w, thick, 18 - i * 0.7, 6, 2, 48);
    const p = slab.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const gully = (fbm(z * 0.55 + 3, i * 0.21, 4) - 0.5) * 2.2 + (fbm(z * 2.3, y * 4 + i, 3) - 0.5) * 0.45;
      p.setXYZ(k, x + (x > 0 ? gully : 0), y + (fbm(x * 1.3, z * 0.7 + i, 3) - 0.5) * 0.22, z);
    }
    slab.computeVertexNormals();
    let base = 0;
    for (let k = 0; k < i; k++) base += 0.34 + (k % 3) * 0.12;
    b.add(slab, strata[i % strata.length]!, { x: -47 - i * 0.24, z: -18, y: base + thick / 2 - 0.08 });
  }
  for (const p of b.scatter(b.count(34), [-45, -42.6, -27, -9])) b.add(new THREE.DodecahedronGeometry(b.rand(0.1, 0.34), 0), b.pick(strata), { x: p.x, z: p.z, y: 0.08, ry: b.rand(0, 6), rx: b.rand(0, 1) });
  b.colliders.push({ kind: 'box', x: -47.5, z: -18, hx: 3, hz: 9 });
  b.minimap.push({ type: 'rect', x: -47, z: -18, w: 5, h: 17, color: '#8c7a64' });

  // Three-toed trackway pressed into the bank mud.
  for (let i = 0; i < 9; i++) {
    const x = 9.5 + i * 1.15, z = 24.5 - i * 0.75 + (i % 2 ? 0.4 : -0.4), y = b.groundHeight(x, z) + 0.045;
    for (const a of [-0.55, 0, 0.55]) b.add(new THREE.SphereGeometry(1, 10, 6), mud, { x: x + Math.cos(a - 0.58) * 0.22, z: z + Math.sin(a - 0.58) * 0.22, y, ry: -(a - 0.58), s: [0.3, 0.03, 0.08] }, false);
    b.add(new THREE.SphereGeometry(0.17, 10, 6), mud, { x, z, y, s: [1, 0.18, 1] }, false);
  }

  // ── Atmosphere ────────────────────────────────────────────
  emitter(b, { count: 700, area: [70, 8, 80], position: [-5, 3, -5], velocity: [0.15, 0.05, 0.1], color: 0xfff1b8, size: 0.035, opacity: 0.5, drift: 0.7 }); // pollen
  emitter(b, { count: 90, area: [40, 12, 40], position: [-8, 6, 8], velocity: [0.4, -0.5, 0.15], color: 0xb08a3a, size: 0.09, opacity: 0.9, drift: 1.2 }); // falling leaves
  emitter(b, { count: 160, area: [18, 1.5, 70], position: [22, 0.3, -5], velocity: [0.1, 0.02, 0.35], color: 0xdbe6dc, size: 1.1, opacity: 0.05, drift: 0.4 }); // river mist
  b.audio.push(
    { kind: 'wind', volume: 0.25 }, { kind: 'insects', volume: 0.3 },
    { kind: 'water', position: [river(16) - 6, 0, 16], volume: 0.75, radius: 24 }, { kind: 'water', position: [river(-30) - 6, 0, -30], volume: 0.6, radius: 26 },
    { kind: 'birds', position: [12, 8, -14], volume: 0.55, radius: 34 }, { kind: 'leaves', position: [-20, 6, 26], volume: 0.5, radius: 30 },
    { kind: 'creature', position: [-4, 4, 1], volume: 0.75, radius: 38 }, { kind: 'creature', position: [-28, 3, 2], volume: 0.45, radius: 30 }, { kind: 'creature', position: [0, 4, -40], volume: 0.5, radius: 36 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  const ERICKSON: Source = { title: 'Erickson et al. (2004), “Gigantism and comparative life-history parameters of tyrannosaurid dinosaurs”, Nature 430: 772–775', url: 'https://doi.org/10.1038/nature02699' };
  const WOODWARD: Source = { title: 'Woodward et al. (2026), “Prolonged growth and extended subadult development in the Tyrannosaurus rex species complex”, PeerJ 14: e20469', url: 'https://doi.org/10.7717/peerj.20469' };
const BITE: Source = { title: 'Bates & Falkingham (2012), “Estimating maximum bite performance in Tyrannosaurus rex using multi-body dynamics”, Biology Letters 8: 660–664', url: 'https://doi.org/10.1098/rsbl.2012.0056' };
  const HORNS: Source = { title: 'Scannella et al. (2014), “Evolutionary trends in Triceratops from the Hell Creek Formation, Montana”, PNAS 111: 10245–10250', url: 'https://doi.org/10.1073/pnas.1313334111' };
  const COMB: Source = { title: 'Bell et al. (2014), “A mummified duck-billed dinosaur with a soft-tissue cock’s comb”, Current Biology 24: 70–75', url: 'https://doi.org/10.1016/j.cub.2013.11.008' };
  const WITTON: Source = { title: 'Witton & Naish (2008), “A reappraisal of azhdarchid pterosaur functional morphology and paleoecology”, PLoS ONE 3: e2271', url: 'https://doi.org/10.1371/journal.pone.0002271' };
  const SERENO: Source = { title: 'Sereno et al. (2026; online 2025), “Duck-billed dinosaur fleshy midline and hooves reveal terrestrial clay-template ‘mummification’”, Science 391', url: 'https://doi.org/10.1126/science.adw3536' };
const FLORA: Source = { title: 'Johnson (2002), “Megaflora of the Hell Creek and lower Fort Union Formations in the western Dakotas”, GSA Special Paper 361' };
  const IMPACT: Source = { title: 'Schulte et al. (2010), “The Chicxulub asteroid impact and mass extinction at the Cretaceous–Paleogene boundary”, Science 327: 1214–1218', url: 'https://doi.org/10.1126/science.1177265' };

  b.poi({ id: 'tyrannosaurus', title: 'Tyrannosaurus rex', position: [-3, 1.3, 14], status: 'reconstruction', radius: 5,
    body: 'About 12 m long, with a skull built to crush bone. Growth rings in fossil bones record its growth year by year. How fast it grew is debated: estimates for reaching full size range from about 20 to 40 years.',
    note: 'The skeleton and bite strength are well studied. Skin colour, stripes, soft tissue, how much the teeth showed and every sound are informed guesses. A 2004 study had it nearly full-grown by about 20; a 2026 study argues for about 40.', sources: [ERICKSON, WOODWARD, BITE] });
  b.poi({ id: 'triceratops', title: 'Triceratops', position: [-18, 1.3, 11], status: 'reconstruction', radius: 4.5,
    body: 'Among the most common large dinosaurs found in the Hell Creek rocks. Two long brow horns, a short nose horn, a shearing beak and a solid bony frill that changed shape as the animal grew.',
    note: 'Grouping these animals together, and the frill’s colour, are invented. Whether Triceratops lived in herds is not settled.', sources: [HORNS] });
  b.poi({ id: 'edmontosaurus', title: 'Edmontosaurus at the water', position: [1, 1.3, -9], status: 'reconstruction', radius: 4,
    body: 'A large duck-billed plant eater with hundreds of tightly packed teeth for grinding tough plants. Bone beds suggest these animals could gather in large numbers.',
    note: 'Rare “mummies” preserve skin, but not colour. Specimens described in 2025 show a fleshy ridge along the neck and back, a row of tail spikes and hooves; the model follows these only loosely. A soft head comb is known from the related Edmontosaurus regalis and is not shown.', sources: [SERENO, COMB] });
  b.poi({ id: 'azhdarchid', title: 'Giants of the air, on foot', position: [8.5, 1.3, 9], status: 'reconstruction', radius: 4,
    body: 'Azhdarchids were pterosaurs with very long necks and toothless beaks. The largest had wingspans near 10 m. Anatomy and trackways suggest they often hunted small animals while walking on the ground.',
    note: 'Only fragments of azhdarchids are known from Hell Creek (one, Infernodrakon, was named in 2025 from a single neck bone), so the body, crest and colours here are based on better-known relatives.', sources: [WITTON] });
  b.poi({ id: 'trackway', title: 'Footprints in the mud', position: [12, 1.3, 23], status: 'speculative',
    body: 'A line of three-toed prints heads for the water. Real trackways record how an animal moved: stride length gives an estimate of speed, and several trails can show animals travelling together.',
    note: 'This particular trackway is invented for the scene.', sources: [] });
  b.poi({ id: 'forest', title: 'A forest with flowers', position: [-15, 1.3, 25], status: 'evidence', radius: 4,
    body: 'Thousands of fossil leaves show that flowering plants made up most of the plant species here, growing alongside conifers such as dawn redwood relatives, ferns, cycad-like plants and palms.',
    note: 'The species mix, density and layout of this grove are compressed and simplified.', sources: [FLORA] });
  b.poi({ id: 'river', title: 'A river on a lowland plain', position: [river(-4) - HALF_RIVER - 1.5, 1.3, -4], status: 'evidence', radius: 4,
    body: 'Hell Creek sediments were laid down by meandering rivers, swamps and floodplains west of a shallow inland sea that once split North America in two.',
    note: 'The course of this channel is invented.', sources: [FLORA] });
  b.poi({ id: 'strata', title: 'A line not yet drawn', position: [-42, 1.3, -20], status: 'evidence', radius: 4,
    body: 'Mud and sand settle here flood by flood. In the geological future, a thin boundary layer rich in iridium will mark an asteroid impact in what is now Mexico, and the end of the non-bird dinosaurs.',
    note: 'Nothing of the impact has happened in this scene, and how long before it you are standing is left open. The outcrop itself is invented.', sources: [IMPACT] });

  b.collectible({ id: 'no-meadows', title: 'No meadows', position: [3, 1, 20], status: 'evidence', fact: 'Early grasses existed by the Late Cretaceous, but there were no grasslands. Ferns and low flowering plants covered open ground.' });
  b.collectible({ id: 'birds', title: 'Birds were already here', position: [-22, 1, 30], status: 'evidence', fact: 'Birds are living dinosaurs. Several kinds flew over this floodplain, though most did not survive the extinction.' });
  b.collectible({ id: 'time', title: 'Closer to you than to Stegosaurus', position: [-12, 1, -10], status: 'evidence', fact: 'Stegosaurus lived about 150 million years ago. Less time separates you from Tyrannosaurus than separates Tyrannosaurus from Stegosaurus.' });
  b.collectible({ id: 'mammals', title: 'Small and furry', position: [-44, 1, 10], status: 'evidence', fact: 'Mammals lived here too, mostly small. Their tiny teeth are among the fossils sieved from Hell Creek sediments.' });
  b.collectible({ id: 'pterosaurs', title: 'Not a dinosaur', position: [12, 1, -1], status: 'evidence', fact: 'Pterosaurs were close relatives of dinosaurs, not dinosaurs themselves. Their wing was stretched mainly from one enormously long finger.' });
  b.collectible({ id: 'armour', title: 'Living armour', position: [-34, 1, 32], status: 'evidence', fact: 'Ankylosaurus carried bony plates set in its skin and a club of fused bone at the end of its tail.' });

  return b.finish();
}
