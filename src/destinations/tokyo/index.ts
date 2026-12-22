/** A fictional composite Tokyo neighbourhood, 2026. North is -z; the shrine lies west (-x). */
import * as THREE from 'three';
import { WorldBuilder } from '../../kit/builder';
import { beast } from '../../kit/fauna';
import { flat, glow, pbr } from '../../kit/materials';
import { emitter } from '../../kit/particles';
import { people, type Person } from '../../kit/people';
import { plant } from '../../kit/vegetation';
import type { BuildContext, Source, World } from '../../core/types';
import { Atlas, FACADE_H, FACADE_W, canvas, facade, horizontal, paving, radial, shopWindow, texture, vendingFront, vertical, type Cell, type FacadeStyle } from './art';
import { beam, broadcastTower, car, lump, train, wire, type V3 } from './props';
import { wetStreet } from './wet';

const JFA: Source = { title: 'Japan Franchise Association: convenience store statistics', url: 'https://www.jfa-fc.or.jp/' };
const JVMA: Source = { title: 'Japan Vending System Manufacturers Association: vending machine statistics', url: 'https://www.jvma.or.jp/' };
const JINJA: Source = { title: 'Association of Shinto Shrines (Jinja Honcho)', url: 'https://www.jinjahoncho.or.jp/en/' };
const JRE: Source = { title: 'East Japan Railway Company (JR East)', url: 'https://www.jreast.co.jp/e/' };

export function build(ctx: BuildContext): World {
  const b = new WorldBuilder(ctx, 2026);
  const r = () => b.random();
  const size = ctx.quality.textureSize;

  b.bounds = { minX: -29, maxX: 21, minZ: -52, maxZ: 34 };
  b.spawn = { x: 0.6, z: 24, yaw: 0 };
  b.portal = [0.6, 0, 30];
  b.weather = ['rain', 'clear', 'cloudy', 'fog', 'storm'];
  b.startHour = 18.8;
  b.grade = { tint: [0.98, 1, 1.06], saturation: 1.16, contrast: 1.08, vignette: 0.34, bloom: 0.5 };
  b.skyKeys = [
    { t: 0, zenith: 0x0a0d24, horizon: 0x3a2a55, ground: 0x0c0b12, sun: 0xaebcff, sunIntensity: 0.9, hemi: 0.95, fog: 0x1d1933, fogDensity: 0.0032, exposure: 1.2 },
    { t: 5.5, zenith: 0x23356a, horizon: 0xd98c86, ground: 0x2a2428, sun: 0xffa888, sunIntensity: 1.1, hemi: 0.75, fog: 0x8d7288, fogDensity: 0.004, exposure: 1.05 },
    { t: 8, zenith: 0x4a86cc, horizon: 0xdfe6ea, ground: 0x6a665e, sun: 0xfff0da, sunIntensity: 2.3, hemi: 0.9, fog: 0xc8d2dc, fogDensity: 0.0026, exposure: 0.95 },
    { t: 12, zenith: 0x3577c6, horizon: 0xd5e2ee, ground: 0x767268, sun: 0xfffaf0, sunIntensity: 2.8, hemi: 1, fog: 0xc6d4e2, fogDensity: 0.0022, exposure: 0.88 },
    { t: 17, zenith: 0x31528c, horizon: 0xf2a878, ground: 0x4a3c34, sun: 0xffb06a, sunIntensity: 2, hemi: 0.8, fog: 0xb98a84, fogDensity: 0.003, exposure: 0.95 },
    { t: 18.8, zenith: 0x1a2458, horizon: 0x9a5080, ground: 0x17121c, sun: 0xff7a80, sunIntensity: 0.9, hemi: 0.95, fog: 0x4c3566, fogDensity: 0.0034, exposure: 1.12 },
    { t: 21, zenith: 0x0d1130, horizon: 0x473066, ground: 0x0e0c16, sun: 0xaebcff, sunIntensity: 0.8, hemi: 0.95, fog: 0x231d3e, fogDensity: 0.0032, exposure: 1.2 },
  ];
  const night = (daylight: number) => Math.max(0, Math.min(1, 1 - daylight * 1.25));

  // ── Materials ─────────────────────────────────────────────
  const asphaltMap = paving('asphalt', r), slabMap = paving('slabs', r);
  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltMap, roughness: ctx.quality.reflections ? 0.5 : 0.16, metalness: ctx.quality.reflections ? 0.1 : 0.45 });
  const slabs = new THREE.MeshStandardMaterial({ map: slabMap, roughness: 0.38, metalness: 0.15 });
  const concrete = pbr('plaster', size, { color: 0x8f8d88, worldScale: 0.3 });
  const darkConcrete = pbr('plaster', size, { color: 0x4d4b4a, worldScale: 0.25 });
  const stone = pbr('stone', size, { color: 0xa7a6a0, worldScale: 0.7 });
  const wood = pbr('wood', size, { color: 0x6e4a2e, worldScale: 0.6 });
  const vermilion = flat(0xc8381f, { roughness: 0.42 });
  const roofTile = flat(0x2a3138, { roughness: 0.35, metalness: 0.4 });
  const metal = flat(0x8a9199, { metalness: 0.85, roughness: 0.35 });
  const darkMetal = flat(0x2b2f34, { metalness: 0.6, roughness: 0.5 });
  const white = flat(0xe9e9e4, { roughness: 0.35 });
  const roadPaint = flat(0xd9d9d2, { roughness: 0.4, emissive: 0x161615 });
  const yellow = flat(0xe0b41c, { roughness: 0.5, emissive: 0x1c1400 });
  const black = flat(0x0d0e10, { roughness: 0.6 });
  const rope = flat(0xc9ad6e);
  const paper = flat(0xf5f2e8, { side: THREE.DoubleSide, emissive: 0x2a2a26 });
  const straw = flat(0xc9a35a);
  const lanternGlow = glow(0xffb868, 1.2);
  const warmLamp = glow(0xffc884, 2.6);
  const coolLamp = glow(0xdcecff, 2.4);
  const shopLamp = glow(0xeaf4ff, 1.3);
  const neon = [glow(0xff3f8e, 2.6), glow(0x35e0ff, 2.4), glow(0xb46bff, 2.6), glow(0xffb02e, 2.4)];

  // ── Sign atlas ────────────────────────────────────────────
  const atlas = new Atlas();
  const signMat = new THREE.MeshBasicMaterial();
  const shopMat = new THREE.MeshBasicMaterial(); // dimmer than signs so interiors keep their depth
  const sign = (cell: Cell, w: number, h: number, x: number, y: number, z: number, ry = 0, mat: THREE.Material = signMat) => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, cell[0] + uv.getX(i) * (cell[2] - cell[0]), cell[1] + uv.getY(i) * (cell[3] - cell[1]));
    b.add(g, mat, { x, y, z, ry }, false, false);
  };
  const V = (t: string, s: string, bg: string, fg: string) => atlas.cell(150, 620, vertical(t, s, bg, fg));
  const blades = [
    V('ラーメン灯月', 'AKARI-TSUKI', '#7a0f14', '#ffe2b0'),
    V('カラオケこだま', 'KODAMA', '#120c3a', '#ff5fb0'),
    V('喫茶そらまめ', 'SORAMAME', '#0d2a22', '#8dffc4'),
    V('ほしみ薬局', 'HOSHIMI', '#f2f0e6', '#1c8a4a'),
    V('焼鳥とりのね', 'TORINONE', '#22110a', '#ffb02e'),
    V('本のまる屋', 'MARUYA BOOKS', '#0b1c3a', '#8fd8ff'),
    V('ネコヤ電機', 'NEKOYA DENKI', '#1a1a1e', '#f8f36a'),
    V('湯処ゆらぎ', 'YURAGI BATHS', '#08253a', '#5ff0ff'),
    V('雨音ホテル', 'AMAOTO', '#2a0a30', '#e79bff'),
    V('占いつきよ', 'TSUKIYO', '#14102a', '#c9b6ff'),
    V('麻雀かもめ', 'KAMOME', '#063a2a', '#f4fff0'),
    V('酒場ほたる', 'HOTARU', '#3a0e06', '#ffd060'),
    V('整体ひだまり', 'HIDAMARI', '#f4ead2', '#c2451c'),
  ];
  const H = (t: string, s: string, bg: string, fg: string) => atlas.cell(512, 144, horizontal(t, s, bg, fg));
  const boards = [
    H('らーめん 灯月', 'SHOYU BROTH • OPEN LATE', '#8c1218', '#fff0d0'),
    H('喫茶 そらまめ', 'coffee & toast', '#16382c', '#f3e9c8'),
    H('ほしみ薬局', 'HOSHIMI DRUGS', '#eef0ea', '#12773c'),
    H('本のまる屋', 'new & used books', '#132a52', '#e8f4ff'),
    H('ひなた写真館', 'HINATA PHOTO', '#2c2c34', '#ffd27a'),
    H('パン工房 こむぎ丸', 'BAKERY', '#5a2e12', '#ffe4ad'),
    H('花の みずき', 'FLOWERS', '#3a1240', '#ffc2e8'),
    H('古着 ゆうやけ', 'SECOND-HAND', '#0e3550', '#ff9d5c'),
  ];
  const konbiniSign = atlas.cell(1024, 150, (g, w, h) => {
    g.fillStyle = '#c4c0b4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#4b2a8c';
    g.fillRect(0, h - 40, w, 40);
    g.fillStyle = '#f2b21b';
    g.fillRect(0, h - 48, w, 8);
    g.fillStyle = '#4b2a8c';
    g.font = `900 74px "Hiragino Sans", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ひなたマート  HINATA MART', w / 2, 56, w - 40);
    g.fillStyle = '#fff';
    g.font = `700 28px sans-serif`;
    g.fillText('24時間営業　ATM・宅配便・公共料金', w / 2, h - 20);
  });
  const screenAd = atlas.cell(512, 300, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#2b0b63');
    gr.addColorStop(0.55, '#c8286e');
    gr.addColorStop(1, '#ff9b42');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,236,200,0.95)';
    g.beginPath();
    g.arc(w * 0.74, h * 0.4, 62, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.font = `900 66px "Hiragino Sans", sans-serif`;
    g.fillText('つきあかり茶', 24, h * 0.66, w - 48);
    g.font = `600 30px sans-serif`;
    g.fillText('TSUKIAKARI TEA — brewed for late trains', 26, h * 0.84, w - 52);
  });
  const hues = [32, 205, 14, 160, 285, 44];
  const shops = hues.map((h) => atlas.cell(320, 220, shopWindow(h, r)));
  const vend = [['#b3232c', 'NOMIMA'], ['#1f4f9c', 'しずく飲料'], ['#e8e8e2', 'ゆげ珈琲'], ['#20262d', 'NOMIMA']].map(([c, n]) =>
    atlas.cell(256, 440, vendingFront(c === '#e8e8e2' ? '#7b4a2a' : c!, n!, r)));
  const lanternFace = atlas.cell(96, 128, (g, w, h) => {
    g.fillStyle = '#d5301f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 8; y < h; y += 14) g.fillRect(0, y, w, 2);
    g.fillStyle = '#fff3d8';
    g.font = `900 62px "Hiragino Sans", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('灯', w / 2, h / 2);
  });

  // ── Ground ────────────────────────────────────────────────
  const floor = (mat: THREE.Material, x0: number, x1: number, z0: number, z1: number, y: number, tile: number) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / tile, uv.getY(i) * (z1 - z0) / tile);
    b.add(g, mat, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y }, false, true);
  };
  floor(asphalt, -260, 260, -330, 160, -0.01, 6);
  for (const [z0, z1] of [[-8, 44], [-80, -20]] as const) {
    floor(slabs, -7.5, -4.6, z0, z1, 0.012, 2.4);
    floor(slabs, 4.6, 7.5, z0, z1, 0.012, 2.4);
    for (const x of [-4.55, 4.55]) b.box(0.14, 0.09, z1 - z0, stone, { x, z: (z0 + z1) / 2 });
    // tactile paving strip
    for (const x of [-5.5, 5.5]) {
      for (const dx of [-0.12, -0.04, 0.04, 0.12]) b.box(0.035, 0.012, z1 - z0 - 0.6, yellow, { x: x + dx, z: (z0 + z1) / 2, y: 0.02 });
    }
  }
  floor(slabs, -30, -7.5, -8, 13, 0.014, 2.4); // shrine precinct
  b.surfaceAt = () => 'stone';
  // zebra crossing, stop lines, lane paint
  for (let z = -10.9; z > -17.4; z -= 0.95) b.box(7.6, 0.008, 0.48, roadPaint, { x: 0, z, y: 0.012 });
  for (const [x, z] of [[-6.2, -16], [6.2, -12]] as const) b.box(0.45, 0.008, 3.7, roadPaint, { x, z, y: 0.012 });
  for (let x = -54; x < 56; x += 3.2) if (Math.abs(x) > 7) b.box(1.7, 0.008, 0.13, roadPaint, { x, z: -14, y: 0.012 });
  for (let z = 36; z > -66; z -= 4) if (z > -7 || z < -22) for (const x of [-0.09, 0.09]) b.box(0.08, 0.008, 2, yellow, { x, z, y: 0.012 });
  for (const s of [-1, 1]) { // diamond warning marks before the crossing
    const z = s < 0 ? -25 : -3;
    for (const [dx, a] of [[-0.45, 0.5], [0.45, -0.5]] as const) for (const dz of [-0.8, 0.8]) b.box(0.13, 0.008, 1.75, roadPaint, { x: s * 2.2 + dx, z: z + dz, y: 0.012, ry: dz > 0 ? a : -a });
  }
  // manholes
  for (const [x, z] of [[1.8, 14], [-2.4, 2], [2.6, -21], [-1.4, -41]] as const) {
    b.cylinder(0.42, 0.42, 0.012, darkMetal, { x, z, y: 0.006 }, 24);
    b.add(new THREE.TorusGeometry(0.3, 0.025, 4, 24).rotateX(Math.PI / 2), metal, { x, z, y: 0.022 }, false);
  }
  if (ctx.quality.reflections) wetStreet(b, 130, 132, 0, -22);
  for (const x of [-4.55, 4.55]) b.minimap.push({ type: 'line', x, z: 40, x2: x, z2: -70, color: '#8a93a0' });
  b.minimap.push({ type: 'rect', x: 0, z: -14, w: 100, h: 8, color: '#2c3038' }, { type: 'rect', x: 0, z: -12, w: 9, h: 100, color: '#30343c' }, { type: 'rect', x: -19, z: 2, w: 22, h: 20, color: '#56604e' });

  // ── Facades ───────────────────────────────────────────────
  const styles: FacadeStyle[] = ['tile', 'office', 'brick', 'glass'];
  const walls = styles.map((s) => {
    const t = facade(s, size, r);
    return new THREE.MeshStandardMaterial({
      map: t.map, emissiveMap: t.glow, emissive: 0xffffff, emissiveIntensity: 1,
      roughness: s === 'glass' ? 0.18 : 0.72, metalness: s === 'glass' ? 0.5 : 0.05,
    });
  });
  const roofFlat = flat(0x3a3c40, { roughness: 0.9 });
  /** Textured shell: four walls with metre-accurate UVs, parapet and roof. */
  const shell = (x0: number, x1: number, z0: number, z1: number, y0: number, h: number, style: number) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const ou = Math.floor(r() * 6) / 6, ov = Math.floor(r() * 6) / 6;
    for (const [len, px, pz, ry] of [[w, cx, z1, 0], [w, cx, z0, Math.PI], [d, x1, cz, Math.PI / 2], [d, x0, cz, -Math.PI / 2]] as const) {
      const g = new THREE.PlaneGeometry(len, h - y0);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / FACADE_W + ou, uv.getY(i) * (h - y0) / FACADE_H + ov);
      b.add(g, walls[style]!, { x: px, z: pz, y: (y0 + h) / 2, ry });
    }
    b.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), roofFlat, { x: cx, z: cz, y: h }, false);
    for (const [pw, pd, px, pz] of [[w, 0.25, cx, z1 - 0.12], [w, 0.25, cx, z0 + 0.12], [0.25, d, x1 - 0.12, cz], [0.25, d, x0 + 0.12, cz]] as const) b.box(pw, 0.6, pd, darkConcrete, { x: px, z: pz, y: h });
  };
  const rooftop = (x0: number, x1: number, z0: number, z1: number, h: number) => {
    const x = b.rand(x0 + 1.4, x1 - 1.4), z = b.rand(z0 + 1.4, z1 - 1.4);
    if (r() < 0.55) { // water tank on legs
      b.cylinder(1.05, 1.05, 1.5, metal, { x, z, y: h + 0.9 });
      b.cylinder(0.2, 1.1, 0.3, metal, { x, z, y: h + 2.4 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.cylinder(0.07, 0.07, 0.95, darkMetal, { x: x + sx * 0.7, z: z + sz * 0.7, y: h });
    } else {
      b.box(2.4, 1.5, 1.8, concrete, { x, z, y: h });
      b.cylinder(0.04, 0.04, 3, darkMetal, { x: x + 0.6, z, y: h + 1.5 });
    }
    for (let i = 0; i < 3; i++) b.box(0.9, 0.55, 0.7, white, { x: b.rand(x0 + 0.8, x1 - 0.8), z: b.rand(z0 + 0.8, z1 - 0.8), y: h });
  };

  const acUnits: V3[] = [];
  let shopIndex = 0, boardIndex = 0, bladeIndex = 0;

  interface Block { x0: number; x1: number; z0: number; z1: number; h: number; style: number; face: 1 | -1; shop?: boolean; balcony?: boolean; blades?: number }
  /** A street-front building. `face` is the x direction its shopfront looks. */
  const block = (o: Block) => {
    const { x0, x1, z0, z1, h, style, face } = o;
    const front = face > 0 ? x1 : x0, d = z1 - z0, cz = (z0 + z1) / 2, cx = (x0 + x1) / 2;
    const ry = face > 0 ? Math.PI / 2 : -Math.PI / 2;
    shell(x0, x1, z0, z1, o.shop === false ? 0 : 3.6, h, style);
    b.colliders.push({ kind: 'box', x: cx, z: cz, hx: (x1 - x0) / 2, hz: d / 2 });
    b.minimap.push({ type: 'rect', x: cx, z: cz, w: x1 - x0, h: d, color: '#5a5468' });
    rooftop(x0, x1, z0, z1, h);
    if (o.shop !== false) {
      b.box(x1 - x0 - 0.5, 3.6, d, darkConcrete, { x: cx - face * 0.25, z: cz });
      const bays = Math.max(1, Math.round(d / 3.6)), bw = d / bays;
      for (let i = 0; i < bays; i++) {
        const z = z0 + bw * (i + 0.5);
        sign(shops[shopIndex++ % shops.length]!, bw - 0.25, 2.35, front - face * 0.2, 1.22, z, ry, shopMat);
        b.box(0.34, 3.6, 0.2, concrete, { x: front - face * 0.1, z: z0 + bw * i + 0.02 });
        sign(boards[boardIndex++ % boards.length]!, Math.min(bw - 0.4, 3.4), 0.85, front + face * 0.06, 3.05, z, ry);
        if (r() < 0.6) { // sloped awning
          b.add(new THREE.BoxGeometry(0.95, 0.06, bw - 0.5), r() < 0.5 ? vermilion : roofTile, { x: front + face * 0.45, y: 2.46, z, rz: -face * 0.28 });
        } else b.box(0.08, 0.06, bw - 0.4, neon[i % 4]!, { x: front + face * 0.04, z, y: 2.5 });
      }
      b.box(0.34, 3.6, 0.2, concrete, { x: front - face * 0.1, z: z1 - 0.1 });
      b.box(0.5, 0.16, d, concrete, { x: front + face * 0.05, z: cz, y: 3.55 });
    }
    // floor ledges, balconies, air-conditioning units and a downpipe
    for (let y = 6.8; y < h - 1; y += 3.2) {
      if (o.balcony) {
        b.box(0.85, 0.12, d - 0.6, concrete, { x: front + face * 0.42, z: cz, y: y - 0.1 });
        b.box(0.05, 0.06, d - 0.6, metal, { x: front + face * 0.82, z: cz, y: y + 0.98 });
        for (let z = z0 + 0.4; z < z1 - 0.3; z += 0.42) b.box(0.03, 1, 0.03, darkMetal, { x: front + face * 0.82, z, y });
      } else b.box(0.22, 0.14, d, concrete, { x: front + face * 0.1, z: cz, y: y - 0.1 });
      if (r() < 0.75) acUnits.push([front + face * 0.28, y + 0.25, b.rand(z0 + 0.8, z1 - 0.8)]);
    }
    b.cylinder(0.07, 0.07, h - 0.5, darkMetal, { x: front + face * 0.1, z: z0 + 0.32 }, 8);
    // projecting blade signs, legible looking along the street
    const n = o.blades ?? 2;
    for (let i = 0; i < n; i++) {
      const cell = blades[bladeIndex++ % blades.length]!;
      const z = z0 + (d * (i + 0.6)) / (n + 0.2), sh = b.rand(2.6, 3.8), sw = sh * 0.242;
      const y = Math.min(h - sh / 2, b.rand(4.6, 8.5)), x = front + face * (sw / 2 + 0.28);
      sign(cell, sw, sh, x, y, z + 0.08, 0);
      sign(cell, sw, sh, x, y, z - 0.08, Math.PI);
      b.box(sw + 0.06, sh + 0.06, 0.14, darkMetal, { x, z, y: y - sh / 2 - 0.03 });
      b.box(0.34, 0.07, 0.07, darkMetal, { x: front + face * 0.16, z, y: y + sh / 2 - 0.2 });
      b.box(0.035, sh, 0.08, neon[(bladeIndex + i) % 4]!, { x: x + face * (sw / 2 + 0.05), z, y: y - sh / 2 });
    }
  };

  // South-west, behind the vending row and around the shrine precinct.
  block({ x0: -18, x1: -7.5, z0: 13, z1: 24, h: 17, style: 0, face: 1, balcony: true, blades: 2 });
  block({ x0: -18, x1: -7.5, z0: 24.3, z1: 34, h: 24, style: 2, face: 1, blades: 2 });
  block({ x0: -30, x1: -18.3, z0: 13, z1: 30, h: 28, style: 1, face: 1, shop: false, blades: 0 });
  shell(-48, -32, -8, 12, 0, 21, 0);
  shell(-46, -31.5, 14, 36, 0, 33, 3);
  // South-east: tall slab, ramen house (built below), konbini, corner tower.
  block({ x0: 7.5, x1: 19, z0: 17.4, z1: 27, h: 21, style: 2, face: -1, blades: 3 });
  block({ x0: 7.5, x1: 19, z0: 27.3, z1: 36, h: 15, style: 0, face: -1, balcony: true });
  shell(19.5, 34, 6, 36, 0, 34, 3);
  // North of the cross street, before the viaduct.
  block({ x0: -19, x1: -7.5, z0: -29, z1: -20, h: 19, style: 3, face: 1, blades: 3 });
  block({ x0: 7.5, x1: 19, z0: -29, z1: -20, h: 14, style: 1, face: -1, blades: 2 });
  // Beyond the viaduct.
  const northH = [16, 23, 13, 27, 18, 15];
  for (let i = 0; i < 6; i++) {
    const z1 = -39 - i * 11.5, z0 = z1 - 11;
    block({ x0: -20, x1: -7.5, z0, z1, h: northH[i]!, style: i % 4, face: 1, balcony: i % 3 === 0, blades: i < 3 ? 3 : 1, shop: i < 4 });
    block({ x0: 7.5, x1: 20, z0, z1, h: northH[5 - i]!, style: (i + 2) % 4, face: -1, balcony: i % 3 === 1, blades: i < 3 ? 3 : 1, shop: i < 4 });
  }
  // Filler so side views never fall off the edge.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x0 = s * (20.5 + i * 13), x1 = s * (32 + i * 13);
    shell(Math.min(x0, x1), Math.max(x0, x1), -32, -19, 0, 11 + ((i * 7 + (s > 0 ? 3 : 0)) % 17), (i + (s > 0 ? 1 : 0)) % 4);
    if (i > 0) shell(Math.min(x0, x1), Math.max(x0, x1), -8, 8, 0, 14 + ((i * 11) % 19), (i + 2) % 4);
  }
  shell(-24, -7.5, 38, 58, 0, 19, 1);
  shell(7.5, 26, 38, 58, 0, 26, 0);
  shell(-6, 8, 66, 80, 0, 30, 3);

  // Large video wall on the north-west corner.
  b.box(8.4, 5.2, 0.4, black, { x: -13.2, z: -19.75, y: 9.4 });
  sign(screenAd, 8, 4.7, -13.2, 12, -19.5);

  // ── Distant city ──────────────────────────────────────────
  for (let i = 0; i < b.count(110); i++) {
    const a = r() * Math.PI * 2, d = b.rand(85, 230);
    const x = Math.cos(a) * d, z = -20 + Math.sin(a) * d;
    if (Math.abs(x) < 24 && z < -90 && z > -260) continue; // keep the tower's sight line open
    if (Math.abs(z + 34) < 14) continue; // viaduct corridor
    const w = b.rand(10, 22), h = b.rand(16, 62) * (d > 140 ? 1.3 : 0.8);
    const x0 = x - w / 2, z0 = z - w / 2;
    if (x0 < 34 && x0 + w > -48 && z0 < 60 && z0 + w > -110) continue;
    shell(x0, x0 + w, z0, z0 + w, 0, h, Math.floor(r() * 4));
    if (h > 50) b.box(0.7, 0.7, 0.7, neon[0]!, { x, z, y: h + 1 });
  }
  for (const [x, z, h] of [[-34, -122, 19], [34, -130, 23], [-27, -160, 40], [30, -172, 34]] as const) shell(x - 8, x + 8, z - 8, z + 8, 0, h, 3);
  broadcastTower(b, 3, -205);

  // ── Elevated railway ──────────────────────────────────────
  const RZ = -34, DECK = 7.1;
  b.box(260, 0.75, 6.6, concrete, { x: 0, z: RZ, y: DECK });
  for (const s of [-1, 1]) {
    b.box(260, 0.95, 0.22, darkConcrete, { x: 0, z: RZ + s * 3.3, y: DECK + 0.5 });
    b.box(260, 0.5, 0.45, darkConcrete, { x: 0, z: RZ + s * 2.4, y: DECK - 0.5 });
    b.box(260, 0.12, 0.14, metal, { x: 0, z: RZ + s * 0.72, y: DECK + 0.76 });
  }
  for (const x of [-58, -44, -31, -18.8, -6.6, 6.6, 18.8, 31, 44, 58]) {
    b.box(0.85, DECK - 0.5, 1.1, concrete, { x, z: RZ - 2.2, solid: true });
    b.box(0.85, DECK - 0.5, 1.1, concrete, { x, z: RZ + 2.2, solid: true });
    b.box(1.05, 0.75, 6.2, concrete, { x, z: RZ, y: DECK - 0.75 });
    for (const s of [-1, 1]) b.box(0.92, 1.3, 1.16, yellow, { x, z: RZ + s * 2.2 });
    for (const s of [-1, 1]) for (let y = 0.15; y < 1.2; y += 0.34) b.box(0.94, 0.15, 1.18, black, { x, z: RZ + s * 2.2, y });
  }
  for (let x = -60; x <= 60; x += 15) {
    for (const s of [-1, 1]) b.box(0.18, 4.6, 0.18, darkMetal, { x, z: RZ + s * 3, y: DECK + 0.7 });
    b.box(0.14, 0.14, 6.2, darkMetal, { x, z: RZ, y: DECK + 5.1 });
  }
  b.add(wire([-120, DECK + 4.6, RZ], [120, DECK + 4.6, RZ], 0, 0.025), black, {}, false);
  for (const x of [-3.6, 3.6]) b.box(1.6, 0.08, 0.3, coolLamp, { x, z: RZ + 0.5, y: DECK - 0.56 });
  // station-style name board on the viaduct
  sign(atlas.cell(640, 110, horizontal('雨音町ガード下', 'AMAOTO-CHO UNDERPASS', '#0f4a36', '#ffffff')), 5.6, 0.96, 0, DECK + 0.98, RZ + 3.44);
  const express = train(b, DECK + 0.82, RZ);
  const trainHum = { kind: 'machinery' as const, position: [0, DECK + 2, RZ] as V3, volume: 0.5, radius: 40 };
  b.audio.push(trainHum);
  b.onUpdate((_, c) => {
    const phase = (c.time + 5) % 24; // one crossing every 24 s, alternating direction
    const dir = Math.floor((c.time + 5) / 24) % 2 ? -1 : 1;
    express.group.visible = phase < 13;
    express.group.position.x = dir * (-110 + phase * 17);
  });

  // ── Utility poles and wires ───────────────────────────────
  const poleZ = [33, 19, 9, -6.5, -22, -44, -58];
  for (const x of [-4.85, 4.85]) {
    const zs = x < 0 ? poleZ : [31, 16.2, 3, -8, -22, -45, -59];
    zs.forEach((z, i) => {
      b.cylinder(0.12, 0.19, 10.4, concrete, { x, z, solid: true }, 10);
      for (const [y, w] of [[10, 1.7], [9.3, 1.3], [7.6, 0.9]] as const) {
        b.box(w, 0.09, 0.09, darkMetal, { x, z, y });
        for (const s of [-1, 1]) b.cylinder(0.05, 0.05, 0.16, white, { x: x + s * w * 0.45, z, y: y + 0.09 }, 6);
      }
      if (i % 2 === 0) b.cylinder(0.32, 0.32, 0.9, darkMetal, { x: x - Math.sign(x) * 0.42, z, y: 7.9 }, 12);
      for (let y = 0.2; y < 1.4; y += 0.4) b.cylinder(0.2, 0.2, 0.2, yellow, { x, z, y }, 10);
      const nz = zs[i + 1];
      if (nz === undefined) return;
      const overRail = z > RZ && nz < RZ;
      for (const [y, dx, sag] of [[10.1, -0.7, 0.4], [10.1, 0.7, 0.55], [9.4, -0.5, 0.5], [9.4, 0.5, 0.35], [7.7, 0.3, 0.7]] as const) {
        if (!overRail) b.add(wire([x + dx, y, z], [x + dx, y, nz], sag), black, {}, false, false);
      }
      b.add(wire([x, 8.6, z], [x + Math.sign(x) * 2.7, 6.2 + r() * 2, z + b.rand(-3, 3)], 0.35), black, {}, false, false);
    });
  }
  for (const z of [19, 3, -7, -44]) b.add(wire([-4.85, 9.8, z + 2], [4.85, 9.3, z - 1.5], 0.6), black, {}, false, false);

  // ── Street lamps and light cones ──────────────────────────
  const soft = radial();
  const pool = new THREE.MeshBasicMaterial({ map: soft, color: 0xffb870, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const coneFade = (() => {
    const [c, g] = canvas(4, 128);
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#fff');
    gr.addColorStop(1, '#000');
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 128);
    return texture(c);
  })();
  const cone = new THREE.MeshBasicMaterial({ map: coneFade, color: 0xffc890, transparent: true, opacity: 0.085, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const splash = (x: number, z: number, radius: number) => b.add(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), pool, { x, z, y: 0.06 }, false, false);
  for (const [x, z] of [[-4.85, 9], [4.85, 3], [-4.85, -6.5], [4.85, -22], [-4.85, -44], [4.85, 31]] as const) {
    const s = -Math.sign(x);
    b.box(1.2, 0.08, 0.08, darkMetal, { x: x + s * 0.6, z, y: 5.9 });
    b.box(0.55, 0.14, 0.26, darkMetal, { x: x + s * 1.25, z, y: 5.82 });
    b.box(0.45, 0.04, 0.2, warmLamp, { x: x + s * 1.25, z, y: 5.79 });
    b.add(new THREE.ConeGeometry(1.9, 5.7, 20, 1, true), cone, { x: x + s * 1.25, z, y: 2.95 }, false, false);
    splash(x + s * 1.25, z, 2.6);
  }

  // ── Traffic signals ───────────────────────────────────────
  const carGreen = glow(0x35ffc4, 2.5), carRed = glow(0xff3428, 0), walkGreen = glow(0x35ffc4, 0), walkRed = glow(0xff3428, 2.5);
  for (const [x, z, s] of [[-4.75, -9.6, 1], [4.75, -18.4, -1]] as const) {
    b.cylinder(0.09, 0.11, 5.6, metal, { x, z, solid: true }, 10);
    b.box(2.2, 0.09, 0.09, metal, { x: x + s * 1.1, z, y: 5.35 });
    // vehicle head faces the cross street
    b.box(0.34, 0.36, 1.15, darkMetal, { x: x + s * 1.9, z, y: 4.9 });
    b.box(0.37, 0.22, 0.22, carGreen, { x: x + s * 1.9, z: z + 0.36, y: 4.97 });
    b.box(0.37, 0.22, 0.22, yellow, { x: x + s * 1.9, z, y: 4.97 });
    b.box(0.37, 0.22, 0.22, carRed, { x: x + s * 1.9, z: z - 0.36, y: 4.97 });
    // pedestrian head faces across the crossing
    b.box(0.34, 0.74, 0.22, darkMetal, { x: x + s * 0.3, z, y: 2.6 });
    b.box(0.24, 0.26, 0.24, walkRed, { x: x + s * 0.3, z, y: 3.02 });
    b.box(0.24, 0.26, 0.24, walkGreen, { x: x + s * 0.3, z, y: 2.68 });
  }
  const CYCLE = 30, WALK = 11;
  let walkPhase = false;
  b.onUpdate((_, c) => {
    const t = c.time % CYCLE;
    walkPhase = t < WALK;
    walkGreen.emissiveIntensity = walkPhase && (t < WALK - 3 || Math.sin(t * 12) > 0) ? 2.6 : 0;
    walkRed.emissiveIntensity = walkPhase ? 0 : 2.6;
    carRed.emissiveIntensity = t < WALK + 2 ? 2.8 : 0;
    carGreen.emissiveIntensity = t >= WALK + 2 && t < CYCLE - 3 ? 2.6 : 0;
  });

  // ── Cars ──────────────────────────────────────────────────
  const carMats = {
    glass: new THREE.MeshStandardMaterial({ color: 0x18242e, roughness: 0.05, metalness: 0.9 }),
    tyre: black, head: glow(0xfff2d0, 3), tail: glow(0xff2318, 2.4),
  };
  const paint = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.18, metalness: 0.6 });
  interface Car { g: THREE.Group; x: number; dir: 1 | -1; speed: number }
  const cars: Car[] = ([[0x1c1f26, 'sedan', -22, 1], [0xf0f0ea, 'kei', 24, 1], [0xe3a21a, 'sedan', 14, -1], [0x2b6f7a, 'kei', -36, -1]] as const).map(([col, kind, x, dir]) => {
    const g = car(paint(col), carMats, kind);
    g.rotation.y = dir > 0 ? 0 : Math.PI;
    g.position.set(x, 0, dir > 0 ? -16 : -12); // keep left
    b.object(g);
    return { g, x, dir, speed: 0 };
  });
  b.onUpdate((dt, c) => {
    const p = c.playerPosition;
    for (const v of cars) {
      const lane = v.g.position.z;
      let gap = 99;
      const ahead = (ox: number) => { const d = (ox - v.x) * v.dir; if (d > 0 && d < gap) gap = d; };
      for (const o of cars) if (o !== v && o.dir === v.dir) ahead(o.x);
      if (Math.abs(p.z - lane) < 2) ahead(p.x);
      const stopAt = -v.dir * 6.6;
      const toLine = (stopAt - v.x) * v.dir;
      if ((c.time % CYCLE) < WALK + 2 && toLine > 1.5 && toLine < gap) gap = toLine + 2.8;
      const want = gap < 4.6 ? 0 : Math.min(6, (gap - 4.4) * 1.3);
      v.speed += (want - v.speed) * Math.min(1, dt * 3);
      v.x += v.dir * v.speed * dt;
      if (v.x * v.dir > 62) v.x = -62 * v.dir;
      v.g.position.x = v.x;
    }
  });
  // a parked delivery van and construction barriers close the streets
  const van = car(paint(0xdfe3e6), carMats, 'kei');
  van.position.set(-25, 0, -18.9);
  b.object(van);
  const barrier = (x: number, z: number, ry: number) => {
    b.box(1.8, 0.28, 0.1, white, { x, z, ry, y: 0.7 });
    b.box(1.8, 0.28, 0.1, white, { x, z, ry, y: 0.3 });
    for (const k of [-0.6, 0, 0.6]) for (const y of [0.3, 0.7]) b.box(0.25, 0.28, 0.12, vermilion, { x: x + Math.cos(ry) * k, z: z - Math.sin(ry) * k, ry, y });
    for (const k of [-0.85, 0.85]) {
      b.box(0.08, 1.15, 0.45, darkMetal, { x: x + Math.cos(ry) * k, z: z - Math.sin(ry) * k, ry });
      b.box(0.14, 0.14, 0.14, neon[3]!, { x: x + Math.cos(ry) * k, z: z - Math.sin(ry) * k, ry, y: 1.16 });
    }
  };
  for (let x = -3.6; x <= 3.7; x += 1.8) barrier(x, -52.6, 0);
  for (const x of [-6, 6]) barrier(x, -52.6, 0);
  for (const s of [-29.6, 21.6]) for (const z of [-19, -10.6, -9]) barrier(s, z, Math.PI / 2);

  // ── Vending machines ──────────────────────────────────────
  const vx = -7.05;
  const bodies = [0xa92029, 0x1d4a94, 0x74452a, 0x23292f].map((c) => flat(c, { roughness: 0.3, metalness: 0.4 }));
  [14.3, 15.6, 16.9, 18.2].forEach((z, i) => {
    b.box(0.82, 1.98, 1.18, bodies[i]!, { x: vx, z, solid: true });
    sign(vend[i]!, 1.08, 1.86, vx + 0.42, 1.02, z, Math.PI / 2);
    b.box(0.86, 0.06, 1.22, coolLamp, { x: vx, z, y: 1.98 });
    splash(vx + 1.3, z, 1.1);
  });
  b.box(0.45, 0.85, 0.5, flat(0x2f6fb0), { x: -7.1, z: 19.4, solid: true }); // bottle bin
  b.light(0xcfe6ff, 3.5, 9, { x: -5.2, y: 1.6, z: 16.2 });
  b.audio.push({ kind: 'hum', position: [vx, 1.2, 16.2], volume: 0.5, radius: 9 });

  // ── Convenience store (walk-up glass front, real interior) ─
  const kz0 = 5.2, kz1 = 17;
  shell(7.5, 19, kz0, kz1, 3.9, 13, 1);
  rooftop(7.5, 19, kz0, kz1, 13);
  const tileFloor = flat(0xb9bec2, { roughness: 0.15, metalness: 0.1, emissive: 0x2c3034 });
  const innerWall = flat(0xd8dad4, { emissive: 0x3c3e3a });
  floor(tileFloor, 7.5, 13, kz0 + 0.1, kz1 - 0.1, 0.05, 1);
  b.box(0.2, 3.9, kz1 - kz0, innerWall, { x: 13.1, z: (kz0 + kz1) / 2 });
  for (const z of [kz0 + 0.1, kz1 - 0.1]) b.box(5.6, 3.9, 0.2, innerWall, { x: 10.3, z });
  b.box(5.8, 0.15, kz1 - kz0, innerWall, { x: 10.3, z: (kz0 + kz1) / 2, y: 3.75 });
  for (let z = kz0 + 1.2; z < kz1; z += 2) b.box(3.6, 0.03, 0.14, shopLamp, { x: 9.8, z, y: 3.72 });
  // shelves stocked with instanced goods
  const goods: { x: number; y: number; z: number; ry: number; s: [number, number, number] }[] = [];
  const shelf = (x: number, z: number, len: number, h: number) => {
    b.box(0.5, 0.08, len, metal, { x, z, y: 0.05 });
    for (let y = 0.45; y <= h; y += 0.42) {
      b.box(0.5, 0.03, len, white, { x, z, y });
      for (let k = -len / 2 + 0.15; k < len / 2 - 0.1; k += 0.19) goods.push({ x: x + b.rand(-0.1, 0.1), y: y + 0.14, z: z + k, ry: 0, s: [1, b.rand(0.6, 1.25), 1] });
    }
  };
  shelf(12.6, 9, 6.4, 2.2);
  shelf(10.8, 7.6, 3.2, 1.3);
  shelf(10.8, 11.4, 2.6, 1.3);
  b.instanced(new THREE.BoxGeometry(0.2, 0.24, 0.15), flat(0xffffff, { roughness: 0.4, emissive: 0x222222 }), goods, [0xe8483c, 0xf4a92c, 0x3f9d58, 0x2f78d0, 0xf2f2ee, 0x9a5ac0, 0xd94f8a, 0x35b8c4, 0xf0d84a], false);
  b.box(0.8, 1.05, 2.8, white, { x: 9.6, z: 14.6, solid: true });
  b.box(0.85, 0.06, 2.85, wood, { x: 9.6, z: 14.6, y: 1.05 });
  b.box(0.35, 0.25, 0.35, black, { x: 9.55, z: 13.7, y: 1.11 });
  // glass front with mullions and sliding door
  const glassFront = new THREE.MeshBasicMaterial({ color: 0x9cc4de, transparent: true, opacity: 0.07, depthWrite: false });
  b.add(new THREE.PlaneGeometry(kz1 - kz0, 2.9), glassFront, { x: 7.52, z: (kz0 + kz1) / 2, y: 1.45, ry: -Math.PI / 2 }, false, false);
  for (const z of [kz0 + 0.1, 7.4, 9.6, 11.1, 12.6, 14.8, kz1 - 0.1]) b.box(0.12, 2.95, 0.09, metal, { x: 7.52, z });
  for (const y of [0, 2.95]) b.box(0.14, 0.12, kz1 - kz0, metal, { x: 7.52, z: (kz0 + kz1) / 2, y });
  b.box(0.3, 0.9, kz1 - kz0 + 0.1, white, { x: 7.5, z: (kz0 + kz1) / 2, y: 3.02 });
  sign(konbiniSign, 8.4, 0.86, 7.33, 3.47, (kz0 + kz1) / 2, -Math.PI / 2);
  b.colliders.push({ kind: 'box', x: 13.2, z: (kz0 + kz1) / 2, hx: 5.8, hz: (kz1 - kz0) / 2 });
  b.minimap.push({ type: 'rect', x: 13.2, z: (kz0 + kz1) / 2, w: 11.4, h: kz1 - kz0, color: '#8a7fc0' });
  for (const z of [6.4, 7.2]) {
    b.cylinder(0.02, 0.02, 0.9, metal, { x: 7.1, z });
    b.box(0.25, 0.5, 0.05, z < 7 ? vermilion : yellow, { x: 7.1, z, y: 0.6, ry: Math.PI / 2 });
  }
  for (let z = 14.6; z < 17; z += 0.55) b.cylinder(0.2, 0.18, 0.8, darkMetal, { x: 7.1, z, solid: true }, 12);
  b.light(0xe8f2ff, 6, 12, { x: 5, y: 3.4, z: 12.1 });
  splash(5.9, 9, 2.8);
  splash(5.9, 13, 2.8);

  // ── Ramen counter ─────────────────────────────────────────
  shell(7.5, 17, -8, 4.9, 3.6, 11, 2);
  rooftop(7.5, 17, -8, 4.9, 11);
  const warmWall = flat(0x8a5a34, { emissive: 0x3a1d08 });
  b.box(0.2, 3.6, 12.9, warmWall, { x: 10.9, z: -1.55 });
  for (const z of [-7.9, 4.8]) b.box(3.4, 3.6, 0.2, wood, { x: 9.2, z });
  b.box(3.6, 0.2, 12.9, wood, { x: 9.2, z: -1.55, y: 3.4 });
  b.box(0.6, 1.02, 9, wood, { x: 7.95, z: -1.5, solid: true });
  b.box(0.85, 0.08, 9.2, wood, { x: 7.85, z: -1.5, y: 1.02 });
  b.colliders.push({ kind: 'box', x: 12.2, z: -1.55, hx: 4.7, hz: 6.45 });
  b.minimap.push({ type: 'rect', x: 12.2, z: -1.55, w: 9.4, h: 12.9, color: '#a8563c' });
  for (let z = -5.2; z < 2.6; z += 1.5) {
    b.cylinder(0.24, 0.24, 0.1, vermilion, { x: 6.85, z, y: 0.56 });
    b.cylinder(0.05, 0.05, 0.56, metal, { x: 6.85, z });
    b.cylinder(0.2, 0.11, 0.13, white, { x: 7.75, z: z + 0.1, y: 1.1 });
  }
  for (const z of [-6, -3, 0, 3]) b.cylinder(0.36, 0.3, 0.55, metal, { x: 10.3, z, y: 0.85 });
  b.box(1, 0.85, 8.6, darkMetal, { x: 10.3, z: -1.5 });
  for (let z = -6.6; z <= 3.6; z += 0.5) b.add(new THREE.PlaneGeometry(0.46, 0.7), z % 1 === 0 ? flat(0x16306a, { side: THREE.DoubleSide, emissive: 0x050a1c }) : vermilion, { x: 7.42, y: 2.62, z, ry: -Math.PI / 2 }, false);
  sign(boards[0]!, 6, 1.1, 7.3, 3.55, -1.55, -Math.PI / 2);
  const lantern = (x: number, y: number, z: number) => {
    const g = new THREE.SphereGeometry(0.27, 16, 12).scale(1, 1.3, 1);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, lanternFace[0] + ((uv.getX(i) * 3) % 1) * (lanternFace[2] - lanternFace[0]), lanternFace[1] + uv.getY(i) * (lanternFace[3] - lanternFace[1]));
    b.add(g, signMat, { x, y, z }, false, false);
    for (const dy of [-0.37, 0.33]) b.cylinder(0.13, 0.13, 0.05, black, { x, z, y: y + dy }, 10);
  };
  for (const z of [-7.3, -5.6, 2.9, 4.4]) lantern(7.05, 2.5, z);
  emitter(b, { count: 110, area: [1.2, 2.6, 8], position: [9, 1.4, -1.5], color: 0xd8d4d0, size: 0.32, opacity: 0.12, plume: true, velocity: [-0.14, 0, 0] });
  b.light(0xff9a50, 7, 11, { x: 6.4, y: 2.1, z: -1.5 });
  splash(6, -1.5, 3.2);

  // ── Shrine ────────────────────────────────────────────────
  const torii = (x: number, scale: number) => {
    const z = 2, s = scale;
    for (const k of [-1, 1]) {
      b.cylinder(0.17 * s, 0.21 * s, 3.7 * s, vermilion, { x, z: z + k * 1.75 * s, solid: true }, 16);
      b.cylinder(0.27 * s, 0.29 * s, 0.32 * s, black, { x, z: z + k * 1.75 * s }, 16);
    }
    b.box(0.2 * s, 0.24 * s, 4.3 * s, vermilion, { x, z, y: 2.85 * s });
    b.box(0.26 * s, 0.24 * s, 4.8 * s, vermilion, { x, z, y: 3.55 * s });
    // curved top lintel
    const curve = (half: number, y: number, t: number, mat: THREE.Material, w: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-half, y + 0.22);
      shape.quadraticCurveTo(0, y - 0.1, half, y + 0.22);
      shape.lineTo(half + 0.04, y + 0.22 + t);
      shape.quadraticCurveTo(0, y - 0.1 + t, -half - 0.04, y + 0.22 + t);
      b.add(new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -w / 2).scale(s, s, s), mat, { x, z, ry: Math.PI / 2 });
    };
    curve(2.7, 3.74, 0.22, vermilion, 0.34);
    curve(2.82, 3.96, 0.16, black, 0.44);
    b.box(0.12 * s, 0.55 * s, 0.4 * s, black, { x, z, y: 3.07 * s });
  };
  torii(-8.6, 1.12);
  torii(-13.4, 0.92);
  // approach, lanterns, fence
  for (let x = -8.2; x > -20; x -= 0.95) for (const z of [1.45, 2.55]) b.box(0.88, 0.05, 1.02, stone, { x, z, y: 0.008 });
  const toro = (x: number, z: number) => {
    b.cylinder(0.3, 0.36, 0.22, stone, { x, z }, 8);
    b.cylinder(0.11, 0.14, 0.9, stone, { x, z, y: 0.22, solid: true }, 8);
    b.cylinder(0.29, 0.19, 0.16, stone, { x, z, y: 1.12 }, 6);
    b.box(0.28, 0.3, 0.28, lanternGlow, { x, z, y: 1.28 });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.box(0.07, 0.32, 0.07, stone, { x: x + dx * 0.16, z: z + dz * 0.16, y: 1.27 });
    b.cylinder(0.04, 0.44, 0.3, stone, { x, z, y: 1.6 }, 6);
    b.add(new THREE.SphereGeometry(0.08, 8, 6), stone, { x, y: 1.96, z });
    splash(x, z, 1.1);
  };
  for (const x of [-11, -15.6]) for (const z of [-0.2, 4.2]) toro(x, z);
  for (const s of [-1, 1]) { // guardian foxes
    const x = -17.6, z = 2 + s * 1.9;
    b.box(0.6, 0.75, 0.7, stone, { x, z, solid: true });
    b.add(new THREE.CapsuleGeometry(0.17, 0.3, 4, 10), stone, { x, y: 1.08, z, rz: -0.25 });
    b.add(new THREE.SphereGeometry(0.14, 12, 10), stone, { x: x + 0.12, y: 1.45, z });
    b.add(new THREE.ConeGeometry(0.06, 0.18, 8).rotateZ(-Math.PI / 2), stone, { x: x + 0.3, y: 1.42, z });
    for (const k of [-0.08, 0.08]) b.add(new THREE.ConeGeometry(0.045, 0.16, 6), stone, { x: x + 0.08, y: 1.62, z: z + k });
    b.add(new THREE.ConeGeometry(0.11, 0.6, 8), stone, { x: x - 0.25, y: 1.25, z, rz: 0.5 });
    b.box(0.19, 0.16, 0.22, vermilion, { x: x + 0.12, z, y: 1.19 });
  }
  // main hall: raised floor, posts, lattice doors, sweeping tiled roof
  const hx = -23.6, hz = 2;
  b.box(4.6, 0.6, 6, stone, { x: hx, z: hz });
  b.colliders.push({ kind: 'box', x: hx, z: hz, hx: 2.6, hz: 3.2 });
  for (let i = 0; i < 3; i++) b.box(0.34, 0.6 - i * 0.18, 2.2, wood, { x: hx + 2.45 + i * 0.32, z: hz });
  b.box(3, 2.5, 4.6, wood, { x: hx - 0.4, z: hz, y: 0.6 });
  for (const z of [-2.55, -0.95, 0.95, 2.55]) b.cylinder(0.12, 0.12, 2.6, vermilion, { x: hx + 1.75, z: hz + z, y: 0.6 }, 10);
  b.box(0.06, 1.9, 1.7, lanternGlow, { x: hx + 1.11, z: hz, y: 0.75 });
  for (let z = -0.8; z <= 0.81; z += 0.2) b.box(0.05, 1.9, 0.05, black, { x: hx + 1.16, z: hz + z, y: 0.75 });
  for (let y = 0.95; y < 2.6; y += 0.4) b.box(0.05, 0.05, 1.7, black, { x: hx + 1.16, z: hz, y });
  b.box(0.3, 0.26, 5.6, vermilion, { x: hx + 1.75, z: hz, y: 3.1 });
  for (const s of [-1, 1]) {
    const roof = new THREE.Shape();
    roof.moveTo(0, 1.9);
    roof.quadraticCurveTo(s * 1.3, 0.55, s * 3.5, 0.28);
    roof.lineTo(s * 3.5, 0.5);
    roof.quadraticCurveTo(s * 1.3, 0.85, 0, 2.25);
    b.add(new THREE.ExtrudeGeometry(roof, { depth: 6.6, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -3.3), roofTile, { x: hx, z: hz, y: 2.95 });
  }
  b.box(0.45, 0.3, 6.9, black, { x: hx, z: hz, y: 5.08 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) b.add(new THREE.BoxGeometry(1.5, 0.1, 0.14), black, { x: hx + k * 0.45, y: 5.65, z: hz + s * 3.1, rz: k * 0.75 });
  for (let z = -3.2; z <= 3.21; z += 0.35) for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 6).rotateZ(Math.PI / 2), black, { x: hx + s * 3.45, y: 3.33, z: hz + z }, false);
  // sacred rope with paper streamers, offering box, bell rope
  b.add(wire([hx + 1.95, 3.05, hz - 2.4], [hx + 1.95, 3.05, hz + 2.4], 0.45, 0.085), rope, {});
  for (const z of [-1.4, -0.45, 0.45, 1.4]) {
    const y = 2.62 + (z * z) * 0.07;
    for (let i = 0; i < 3; i++) b.add(new THREE.PlaneGeometry(0.14, 0.17), paper, { x: hx + 1.97, y: y - 0.16 * i, z: hz + z + (i % 2) * 0.09, ry: Math.PI / 2 }, false);
  }
  b.box(0.6, 0.55, 1.3, wood, { x: hx + 2.55, z: hz, y: 0.6 });
  for (let z = -0.55; z <= 0.56; z += 0.18) b.box(0.62, 0.04, 0.06, black, { x: hx + 2.55, z: hz + z, y: 1.15 });
  b.cylinder(0.035, 0.05, 1.9, straw, { x: hx + 2.2, z: hz, y: 1.35 }, 8);
  b.add(new THREE.SphereGeometry(0.16, 12, 10), flat(0xd6a63e, { metalness: 0.9, roughness: 0.25 }), { x: hx + 2.2, y: 3.3, z: hz });
  // wash basin
  b.box(1.5, 0.6, 0.8, stone, { x: -13, z: 6.6, solid: true });
  b.box(1.3, 0.04, 0.6, flat(0x2a5560, { roughness: 0.02, metalness: 0.8 }), { x: -13, z: 6.6, y: 0.6 });
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.cylinder(0.07, 0.07, 2.2, wood, { x: -13 + dx * 1, z: 6.6 + dz * 0.7 }, 8);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(2.5, 0.08, 1), roofTile, { x: -13, y: 2.4, z: 6.6 + s * 0.45, rx: s * 0.45 });
  for (let i = 0; i < 4; i++) b.box(0.05, 0.05, 0.6, wood, { x: -13.5 + i * 0.33, z: 6.55, y: 0.66 });
  // wishing-plaque rack
  b.box(2.6, 0.1, 0.1, wood, { x: -16, z: 7.6, y: 1.75 });
  for (const x of [-17.3, -14.7]) b.cylinder(0.07, 0.07, 1.9, wood, { x, z: 7.6, solid: true }, 8);
  for (let y = 0.85; y < 1.7; y += 0.34) for (let x = -17.1; x < -14.8; x += 0.27) b.box(0.21, 0.16, 0.025, straw, { x: x + b.rand(-0.03, 0.03), z: 7.55 + b.rand(-0.03, 0.03), y });
  b.add(wire([-18.2, 2.75, 7.4], [-13.8, 2.75, 7.4], 0.2, 0.012), black, {}, false, false);
  for (const x of [-18.2, -13.8]) b.cylinder(0.05, 0.06, 2.8, wood, { x, z: 7.4 }, 8);
  for (const x of [-17.4, -16.5, -15.5, -14.6]) lantern(x, 2.2, 7.4);

  // vermilion-capped fence around the precinct
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
    for (let d = 0; d <= len; d += 0.45) b.box(0.11, 1.05, 0.11, stone, { x: x0 + Math.sin(ry) * d, z: z0 + Math.cos(ry) * d });
    for (const y of [0.35, 0.82]) b.box(0.07, 0.09, len, vermilion, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y, ry });
    b.colliders.push({ kind: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: 0.12, hz: len / 2, rot: ry });
  };
  fence(-7.7, -7.8, -7.7, -0.6);
  fence(-7.7, 4.6, -7.7, 12.6);
  fence(-7.7, -7.8, -29.5, -7.8);
  fence(-18.4, 12.6, -29.5, 12.6);
  fence(-29.5, -7.8, -29.5, 12.6);
  // banners at the entrance
  const banner = atlas.cell(110, 500, vertical('灯ノ森稲荷', '', '#c22a1c', '#ffffff'));
  for (const z of [5.6, 7.2, 8.8, -2, -3.6]) {
    b.cylinder(0.025, 0.025, 2.9, metal, { x: -8.1, z }, 6);
    sign(banner, 0.55, 2.3, -8.1, 1.65, z, Math.PI / 2);
    sign(banner, 0.55, 2.3, -8.12, 1.65, z, -Math.PI / 2);
  }
  plant(b, 'oak', [{ x: -26.5, z: -4.5 }, { x: -27, z: 9 }, { x: -19.5, z: -5.2 }, { x: -20, z: 10 }, { x: -11.5, z: -5.5 }], { solid: true, scale: [0.95, 1.3], tint: 0x4a7a3c });
  plant(b, 'pine', [{ x: -27.6, z: 2 }, { x: -23, z: -5.5 }, { x: -24.5, z: 9.4 }, { x: -15, z: -4 }, { x: -10.4, z: 10.6 }], { solid: true, scale: [0.9, 1.25] });
  plant(b, 'shrub', b.scatter(b.count(46), [-29, -9, -7.2, -5.4]).concat(b.scatter(b.count(30), [-29, -19, 9.6, 12])), { scale: [0.6, 1.1], tint: 0x477a3c });
  plant(b, 'grass', b.scatter(b.count(500), [-29, -8.4, -7.4, 12.2], (x, z) => Math.abs(z - 2) > 3.4 && !(x > -18 && x < -10 && z > 5 && z < 9)), { scale: [0.3, 0.55] });
  b.light(0xffa860, 16, 14, { x: -20, y: 2.2, z: 2 });
  b.light(0xffa868, 16, 14, { x: -14.6, y: 3, z: 5.4 });
  lantern(-13, 1.95, 6.6);
  for (const z of [-0.2, 4.2]) toro(-19.4, z);

  // ── Street furniture ──────────────────────────────────────
  // planters, bicycles, A-frame boards, post box, guard rails
  const planters = [[-7, 26.5], [-7, 30], [7, 19], [7, 28.5], [-6.9, -23], [6.9, -41]] as const;
  for (const [x, z] of planters) b.box(0.5, 0.42, 1.1, darkConcrete, { x, z, solid: true });
  plant(b, 'shrub', planters.map(([x, z]) => ({ x, z })), { scale: [0.55, 0.7], tint: 0x3b6b34 });
  const bike = (x: number, z: number, col: THREE.Material) => {
    for (const k of [-0.55, 0.55]) {
      b.add(new THREE.TorusGeometry(0.32, 0.025, 6, 28), black, { x, z: z + k, y: 0.34, ry: Math.PI / 2 });
      b.add(new THREE.TorusGeometry(0.3, 0.006, 4, 28), metal, { x, z: z + k, y: 0.34, ry: Math.PI / 2 }, false);
    }
    const p = (y: number, dz: number): V3 => [x, y, z + dz];
    for (const [a, c] of [[p(0.34, -0.55), p(0.3, 0)], [p(0.3, 0), p(0.82, -0.2)], [p(0.34, -0.55), p(0.82, -0.2)], [p(0.3, 0), p(0.78, 0.4)], [p(0.82, -0.2), p(0.76, 0.38)], [p(0.34, 0.55), p(1.02, 0.36)]] as const) b.add(beam(a, c, 0.022), col, {});
    b.box(0.1, 0.05, 0.24, black, { x, z: z - 0.22, y: 0.86 });
    b.box(0.52, 0.035, 0.035, black, { x, z: z + 0.36, y: 1.03 });
    b.box(0.34, 0.22, 0.3, metal, { x, z: z + 0.62, y: 0.72 });
    b.colliders.push({ kind: 'box', x, z, hx: 0.25, hz: 0.85 });
  };
  bike(6.9, 20.8, white);
  bike(6.9, 22.6, roofTile);
  bike(-6.9, 21.4, vermilion);
  b.box(0.55, 0.9, 0.5, vermilion, { x: 6.8, z: -22.4, y: 0.35, solid: true });
  b.cylinder(0.1, 0.1, 0.4, darkMetal, { x: 6.8, z: -22.4 });
  for (const [x, z, i] of [[-6.6, 27.8, 1], [6.5, 24.5, 4], [-6.6, -26, 2], [6.5, -40, 0]] as const) {
    for (const s of [-1, 1]) sign(boards[i + 1]!, 0.8, 0.5, x, 0.55, z + s * 0.14, s > 0 ? 0 : Math.PI);
    b.box(0.86, 0.82, 0.22, darkMetal, { x, z });
  }
  for (const [z0, z1] of [[-8.4, -5], [-23.8, -20.4]] as const) for (const x of [-4.75, 4.75]) {
    for (let z = z0; z <= z1; z += 0.85) b.cylinder(0.03, 0.03, 0.8, white, { x, z }, 6);
    b.box(0.06, 0.06, z1 - z0, white, { x, z: (z0 + z1) / 2, y: 0.78 });
  }
  // retrofitted block: external diagonal braces on the north-east corner building
  for (let y = 3.7; y < 12; y += 3.2) for (const z of [-27.2, -22.8]) {
    b.add(beam([7.15, y, z - 2], [7.15, y + 3.1, z + 2], 0.09), white, {});
    b.add(beam([7.15, y + 3.1, z - 2], [7.15, y, z + 2], 0.09), white, {});
    b.box(0.16, 0.16, 4.2, white, { x: 7.15, z, y: y + 3.02 });
  }
  for (const z of [-29, -24.9, -20.6]) b.box(0.18, 9.6, 0.18, white, { x: 7.15, z, y: 3.6 });

  // air-conditioner units, instanced
  b.instanced(new THREE.BoxGeometry(0.42, 0.55, 0.8), white, acUnits.map(([x, y, z]) => ({ x, y, z })), undefined, false);
  b.instanced(new THREE.TorusGeometry(0.17, 0.025, 4, 16), darkMetal, acUnits.map(([x, y, z]) => ({ x: x + (x > 0 ? -0.22 : 0.22), y, z: z + 0.1, ry: Math.PI / 2 })), undefined, false);

  // ── People ────────────────────────────────────────────────
  const hair = () => b.pick([0x14100e, 0x1e1712, 0x2e2018, 0x0e0e12, 0x4a3020]);
  const skin = () => b.pick([0xd9a982, 0xe3b994, 0xc99670, 0xebc6a2, 0xa8714b]);
  const person = (path: [number, number][], extra: Partial<Person> = {}): Person => ({
    path, skin: skin(), top: b.pick([0x1f2a44, 0x2c2c30, 0x6d6f76, 0x8a2f3a, 0xd9d4c8, 0x2f5e57, 0xc58a2c, 0x45386a, 0x1d1d20]),
    bottom: b.pick([0x17181c, 0x2a3450, 0x3b3b3f, 0x6b5a46]), head: 'hair', headColor: hair(), ...extra,
  });
  const crossers: Person[] = [], ends: [number, number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const x = -3.3 + i * 1.1, north = i % 2 === 0;
    const from = north ? -18.7 - r() * 0.7 : -9.3 + r() * 0.7, to = north ? -9.3 : -18.7;
    ends.push([x, from, x + b.rand(-0.3, 0.3), to]);
    crossers.push(person([[x, from], [x, from]], { activity: 'walk', speed: b.rand(1.25, 1.55), yaw: north ? 0 : Math.PI }));
  }
  let wasWalking = false;
  let swapped = false;
  b.onUpdate(() => {
    if (walkPhase === wasWalking) return;
    wasWalking = walkPhase;
    if (!walkPhase) return;
    crossers.forEach((p, i) => {
      const [x0, z0, x1, z1] = ends[i]!;
      const to: [number, number] = swapped ? [x0, z0] : [x1, z1];
      p.path[0] = to;
      p.path[1] = to;
    });
    swapped = !swapped;
  });
  const walkers: Person[] = [
    person([[-6.2, 26], [-6.2, 11], [-5.9, -7], [-6.2, 11]]),
    person([[5.9, -7], [6, 4], [5.8, 18], [6, 4]], { head: 'brim', headColor: 0x2b2b33 }),
    person([[6.2, 22], [6.2, 2], [5.9, -6], [6.2, 2]], { skirt: 'long', bottom: 0x3a2a4a }),
    person([[-2.2, 20], [-2.8, 4], [2.4, -6], [2, 12]], { top: 0x1c2436, bottom: 0x1c2436 }),
    person([[3, -5], [-3.2, 6], [-2, 18], [3, 9]], { skirt: 'short', bottom: 0x22304e, top: 0xf0efe8, scale: 0.92 }),
    person([[3.4, -4], [-2.4, 7], [-1.2, 19], [3.8, 10]], { skirt: 'short', bottom: 0x22304e, top: 0x2a3450, scale: 0.9 }),
    person([[-5.8, -21], [-6, -29], [-5.6, -44], [-6, -29]]),
    person([[6, -48], [5.9, -38], [6, -22], [3, -30]], { head: 'visor', headColor: 0xdddddd }),
    person([[-2, -23], [2, -38], [-1, -49], [-3, -36]], { scale: 0.96 }),
    person([[1.5, -48], [3, -30], [1, -21], [-2.5, -37]], { skirt: 'long', bottom: 0x8a2f3a }),
    ...Array.from({ length: b.count(7) }, () => {
      const x = b.rand(-3.4, 3.4), z = b.rand(-46, -23);
      return person([[x, z], [b.rand(-3.6, 3.6), b.rand(-46, -23)], [b.rand(-5.5, 5.5), b.rand(-30, -23)]], { speed: b.rand(0.8, 1.4) });
    }),
  ];
  const staff: Person[] = [
    person([[10.5, 14.4]], { activity: 'work', yaw: -Math.PI / 2, top: 0x4b2a8c }),
    person([[9.3, -3.4]], { activity: 'work', yaw: -Math.PI / 2, top: 0x1b1b1f, head: 'cloth', headColor: 0xf2f2ee }),
    person([[9.3, 0.8]], { activity: 'work', yaw: -Math.PI / 2, top: 0x1b1b1f, head: 'cloth', headColor: 0x16306a }),
    person([[6.85, -3.7]], { activity: 'sit', yaw: Math.PI / 2 }),
    person([[6.85, -0.7]], { activity: 'sit', yaw: Math.PI / 2, top: 0x2c2c30 }),
    person([[6.85, 0.8]], { activity: 'sit', yaw: Math.PI / 2, top: 0x6d6f76 }),
    person([[-5.6, 15]], { activity: 'idle', yaw: -Math.PI / 2 }),
    person([[-5.5, 17.6]], { activity: 'talk', yaw: -2.6 }),
    person([[-5.9, 18.5]], { activity: 'talk', yaw: 0.5, skirt: 'long', bottom: 0x2f5e57 }),
    person([[6.3, 15.4]], { activity: 'idle', yaw: -2.2 }),
    person([[-19.6, 1.6]], { activity: 'idle', yaw: -Math.PI / 2 }),
    person([[-16.4, 4.8]], { activity: 'work', yaw: 0.7, top: 0xf4f2ec, bottom: 0xb8321f, skirt: 'long' }),
    person([[-11.9, 6.5]], { activity: 'work', yaw: -Math.PI / 2 }),
    person([[-6.2, -9.2]], { activity: 'idle', yaw: Math.PI }),
    person([[5.6, -9]], { activity: 'idle', yaw: Math.PI }),
    person([[6.4, -9.4]], { activity: 'talk', yaw: Math.PI + 0.5 }),
    person([[-5.6, -19.2]], { activity: 'idle', yaw: 0 }),
    person([[-21.5, -20]], { activity: 'work', yaw: Math.PI, top: 0x2f5e9e, head: 'helmet', headColor: 0xf2f2ee }),
  ];
  const before = b.scene.children.length;
  people(b, [...crossers, ...walkers, ...staff]);
  const torsos = b.scene.children[before] as THREE.InstancedMesh;

  // Umbrellas over everyone outdoors on foot, only while it rains.
  const covered = [...Array.from({ length: crossers.length + walkers.length }, (_, i) => i), crossers.length + walkers.length + 6, crossers.length + walkers.length + 9, crossers.length + walkers.length + 13, crossers.length + walkers.length + 14, crossers.length + walkers.length + 16].filter((i) => i % 6 !== 5);
  const canopy = new THREE.SphereGeometry(0.72, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.3).translate(0, -0.42, 0);
  const vinyl = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, emissive: 0x1a222c });
  const brollies = new THREE.InstancedMesh(canopy, vinyl, covered.length);
  const ribs = lump([beam([0, -0.95, 0], [0, 0.3, 0], 0.012), ...Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return beam([0, 0.31, 0], [Math.cos(a) * 0.58, 0.0, Math.sin(a) * 0.58], 0.006, 3);
  })], metal);
  const shafts = new THREE.InstancedMesh(ribs.geometry, metal, covered.length);
  const tints = [0xdfeaf4, 0xdfeaf4, 0xdfeaf4, 0xff5f8a, 0x4a6ad8, 0xdfeaf4, 0xf2c23a, 0x2a2a34];
  const tint = new THREE.Color();
  covered.forEach((_, i) => brollies.setColorAt(i, tint.set(tints[i % tints.length]!)));
  for (const m of [brollies, shafts]) { m.frustumCulled = false; b.scene.add(m); }
  const tm = new THREE.Matrix4(), um = new THREE.Matrix4();
  b.onUpdate((_, c) => {
    const wet = c.weather === 'rain' || c.weather === 'storm';
    brollies.visible = shafts.visible = wet;
    if (!wet) return;
    covered.forEach((who, i) => {
      torsos.getMatrixAt(who, tm);
      const e = tm.elements;
      um.makeTranslation(e[12]!, e[13]! + 0.98, e[14]!);
      brollies.setMatrixAt(i, um);
      shafts.setMatrixAt(i, um);
    });
    brollies.instanceMatrix.needsUpdate = shafts.instanceMatrix.needsUpdate = true;
  });
  beast(b, { path: [[-19, 6.5], [-13, 3.8], [-10, 8.5], [-16, 9.8]], length: 0.55, color: 0xd9a066, speed: 0.35, neck: 0.1, tail: 0.5 });

  // ── Atmosphere, lights, night response ────────────────────
  emitter(b, { count: 260, area: [16, 2.5, 80], position: [0, 1.1, -12], velocity: [0.25, 0, 0.1], color: 0x9a86c0, size: 0.5, opacity: 0.05, drift: 0.6 });
  b.light(0xff4f9a, 30, 22, { x: -5.5, y: 6, z: -21 });
  b.light(0x45d8ff, 30, 22, { x: 5.5, y: 6, z: -40 });
  b.onUpdate((_, c) => {
    const n = night(c.daylight);
    signMat.color.setScalar(0.8 + n * 0.16);
    shopMat.color.setScalar(0.82 - n * 0.2);
    walls.forEach((m, i) => { m.emissiveIntensity = n * (i === 3 ? 1.25 : 1.05); });
    const flicker = Math.sin(c.time * 37) > 0.985 ? 0.3 : 1;
    neon.forEach((m, i) => { m.emissiveIntensity = (0.5 + n * 2.1) * (i === 2 ? flicker : 1); });
    pool.opacity = 0.34 * n;
    cone.opacity = 0.075 * n;
    warmLamp.emissiveIntensity = 0.4 + n * 2.3;
    lanternGlow.emissiveIntensity = 0.25 + n * 0.95;
    coolLamp.emissiveIntensity = 0.6 + n * 0.8;
  });
  b.onDispose(() => { soft.dispose(); coneFade.dispose(); });
  signMat.map = shopMat.map = atlas.texture();

  b.audio.push(
    { kind: 'traffic', position: [0, 1, -14], volume: 0.55, radius: 44 },
    { kind: 'crowd', position: [2, 1.6, -15], volume: 0.45, radius: 26 },
    { kind: 'crowd', position: [6.5, 1.6, -1.5], volume: 0.35, radius: 14 },
    { kind: 'hum', position: [7.5, 2.5, 11], volume: 0.35, radius: 10 },
    { kind: 'leaves', position: [-20, 4, 2], volume: 0.55, radius: 24 },
    { kind: 'bells', position: [-21, 3, 2], volume: 0.3, radius: 18 },
    { kind: 'wind', volume: 0.2 },
  );

  // ── Sites and knowledge ───────────────────────────────────
  b.poi({ id: 'vending', title: 'The vending machine wall', position: [-5.9, 1.3, 16.2], status: 'evidence',
    body: 'Japan has millions of vending machines. Drink machines commonly sell both chilled and heated bottles and cans, marked here with blue price strips for cold and red for hot.',
    note: 'The machines, their brands (NOMIMA and others) and prices are invented. The blue and red labelling is the real convention.', sources: [JVMA] });
  b.poi({ id: 'konbini', title: 'The 24-hour convenience store', position: [6.4, 1.3, 11], status: 'evidence',
    body: 'Japanese convenience stores (konbini) are far more than snack shops: customers pay utility bills, withdraw cash, send parcels and buy hot meals, often at any hour.',
    note: 'HINATA MART is a fictional chain; opening hours and services vary between real stores.', sources: [JFA] });
  b.poi({ id: 'shrine', title: 'A shrine between towers', position: [-10.2, 1.3, 2], status: 'reconstruction', radius: 4,
    body: 'A torii gate marks the boundary of a Shinto shrine. Small neighbourhood shrines survive tucked between modern buildings. Visitors often rinse their hands, then bow twice, clap twice and bow once.',
    note: 'This shrine, its fox guardians (typical of Inari shrines) and its layout are an invented composite. Customs differ between shrines.', sources: [JINJA] });
  b.poi({ id: 'ema', title: 'Wishes on wood', position: [-16, 1.3, 6.4], status: 'evidence',
    body: 'Small wooden plaques called ema are written with wishes or thanks and hung at shrines, for example before examinations.',
    note: 'The plaques here are blank and the rack is invented.', sources: [JINJA] });
  b.poi({ id: 'rail', title: 'Trains overhead', position: [5.6, 1.3, -30.5], status: 'evidence', radius: 4,
    body: 'Much of Tokyo moves by rail, and many central lines run on viaducts so streets can pass underneath. The arches and gaps below them often fill with small shops and eating places.',
    note: 'This line, station name and train livery are fictional, and trains here run far less often than on a busy real line.', sources: [JRE] });
  b.poi({ id: 'tower', title: 'A mast on the skyline', position: [0, 1.3, -48], status: 'reconstruction', radius: 4.5,
    body: 'Tokyo’s real landmarks of this kind are Tokyo Tower (completed 1958, 333 m) and Tokyo Skytree (completed 2012, 634 m), a broadcasting tower.',
    note: 'The tower you see is an invented design and matches neither one. Its distance and height are not to scale.',
    sources: [{ title: 'Tokyo Skytree official website', url: 'https://www.tokyo-skytree.jp/en/' }, { title: 'Tokyo Tower official website', url: 'https://www.tokyotower.co.jp/en/' }] });
  b.poi({ id: 'quake', title: 'Braced against earthquakes', position: [6, 1.3, -25], status: 'evidence',
    body: 'Japan tightened its seismic building standard in 1981. Many older buildings have since been assessed and some strengthened, for instance with steel braces fixed across the outside.',
    note: 'This building and its braces are illustrative, not an engineering design.', sources: [{ title: 'Building Standards Act of Japan (seismic provisions revised 1981)' }] });
  b.poi({ id: 'tactile', title: 'Paving you can feel', position: [5.5, 1.3, -6], status: 'evidence',
    body: 'Raised yellow tactile blocks guide people with visual impairments: bars mean continue, dots warn of a hazard or turning. They were devised by Seiichi Miyake and first installed in Okayama in 1967.',
    note: 'Only the guiding bars are modelled here, and the route is simplified.', sources: [{ title: 'Japanese Industrial Standard JIS T 9251: tactile walking surface indicators' }] });
  b.poi({ id: 'wires', title: 'A sky full of cables', position: [-5.7, 1.3, -2.6], status: 'evidence',
    body: 'Power and communication lines in many Japanese neighbourhoods are still carried on utility poles. National and city programmes are gradually burying them, partly so that fallen poles do not block roads after a disaster.',
    note: 'The wiring here is decorative and not a real network layout.', sources: [{ title: 'Ministry of Land, Infrastructure, Transport and Tourism: utility pole removal policy' }] });

  b.collectible({ id: 'keep-left', title: 'Keep left', position: [3, 1, -7.4], status: 'evidence', fact: 'Traffic in Japan drives on the left, and most cars have the steering wheel on the right.' });
  b.collectible({ id: 'edo', title: 'Once called Edo', position: [-14.6, 1, -1.6], status: 'evidence', fact: 'The city was known as Edo until 1868, when it was renamed Tokyo, “eastern capital”.' });
  b.collectible({ id: 'koban', title: 'The police box', position: [-6, 1, 30.5], status: 'evidence', fact: 'Small neighbourhood police posts called koban are a familiar part of Japanese streets.' });
  b.collectible({ id: 'warning', title: 'Seconds of warning', position: [-5.6, 1, -40], status: 'evidence', fact: 'Japan’s Meteorological Agency began issuing Earthquake Early Warnings to the public in 2007, using the first fast waves to warn before stronger shaking arrives.' });
  b.collectible({ id: 'shinkansen', title: 'Bullet train', position: [2.6, 1, -37], status: 'evidence', fact: 'The first Shinkansen line, between Tokyo and Osaka, opened in 1964, just before the Tokyo Olympics.' });
  b.collectible({ id: 'noren', title: 'The doorway curtain', position: [5.6, 1, 3.6], status: 'evidence', fact: 'A split curtain called a noren hung at a shop entrance usually signals that it is open for business.' });

  return b.finish();
}
