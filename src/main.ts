/** Game shell: state machine, world lifecycle, interaction and the frame loop. */
import * as THREE from 'three';
import { AudioEngine } from './audio/engine';
import { Environment } from './core/environment';
import { Player, resolve } from './core/player';
import { Pipeline } from './core/post';
import { PRESETS } from './core/quality';
import { firstRun, persist, record, save, visit } from './core/store';
import type { PointOfInterest, World } from './core/types';
import { DESTINATIONS } from './destinations/registry';
import { capsule, type Capsule } from './kit/capsule';
import { buildLab } from './lab';
import { TEXTURE_KINDS, textureSet } from './kit/textures';
import { Ui } from './ui/ui';
import { ARRIVE, LAUNCH, TUNNEL, Tunnel, launchCamera } from './warp/cinematic';

interface Active {
  id: string | null; // null = laboratory
  world: World;
  env: Environment;
  capsule: Capsule;
  markers: Map<string, THREE.Object3D>;
  hour: number;
  /** Seconds until the weather next changes by itself. */
  weatherIn: number;
}

interface Warp {
  target: string | null;
  t: number;
  from: { pos: THREE.Vector3; quat: THREE.Quaternion; fov: number };
  next: Active | null;
  loading: boolean;
  primed: boolean;
  phase: 'launch' | 'tunnel' | 'arrive';
}

const canvas = document.getElementById('view') as HTMLCanvasElement;
const BASE_FOV = 72;

class Game {
  private renderer: THREE.WebGLRenderer;
  private pipeline!: Pipeline;
  private player = new Player(canvas);
  private audio = new AudioEngine();
  private ui: Ui;
  private tunnel = new Tunnel();
  private active!: Active;
  private warp: Warp | null = null;
  private started = false;
  private time = 0;
  private last = performance.now();
  private focus: { label: string; use: () => void } | null = null;
  private photo = { fov: 60, roll: 0, hour: 12, filter: 0 };
  private wantCapture = false;
  private fps = 60;
  private frames: number[] = [];
  private readonly firstRun = firstRun;

  constructor() {
    this.ui = new Ui(DESTINATIONS, {
      start: () => this.start(),
      travel: (id) => this.travel(id),
      returnToLab: () => this.travel(null),
      settingsChanged: (what) => {
        if (what === 'volume') this.audio.applyVolumes();
        if (what === 'preset') void this.applyPreset();
      },
      openPanel: (name) => this.openPanel(name),
      closed: () => this.closePanel(),
      capture: () => { this.wantCapture = true; },
      photo: (p) => { this.photo = { ...p }; },
      setWeather: (w) => this.setWeather(w as World['weather'][number]),
      travelHour: (h) => { this.active.hour = h; },
    });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.makePipeline();
    this.active = this.makeActive(null, buildLab(this.buildContext(), this.labActions()));
    this.enter(this.active);
    this.player.onStep = (s, run) => this.audio.footstep(s, run);
    addEventListener('resize', () => this.pipeline.resize());
    addEventListener('keydown', (e) => this.key(e));
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ui.fatal('The graphics context was lost. Reload the page, or choose a lower graphics preset.'); });
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private get quality() { return PRESETS[save.settings.preset]; }
  private buildContext() { return { quality: this.quality, renderer: this.renderer }; }
  private labActions() { return { openTimeline: () => this.ui.timeline(this.lastDestination), openJournal: () => this.openPanel('journal') }; }
  private lastDestination: string | null = 'egypt';
  /** Seconds between natural weather changes; a manual choice holds four times as long. */
  private weatherEvery = 150;

  private makePipeline(): void {
    this.pipeline?.dispose();
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.pipeline = new Pipeline(this.renderer, this.quality);
  }

  private makeActive(id: string | null, world: World): Active {
    const env = new Environment(this.renderer, world, this.quality, () => this.audio.thunder());
    env.setWeather(world.weather[0]!);
    const machine = capsule();
    const [x, , z] = world.portal;
    machine.group.position.set(x, world.groundHeight(x, z), z);
    world.scene.add(machine.group);
    const markers = new Map<string, THREE.Object3D>();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.85 });
    const shardMat = new THREE.MeshStandardMaterial({ color: 0x2a1650, emissive: 0xa77bff, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.5 });
    if (id !== null) {
      for (const p of world.pois) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), ringMat);
        m.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 6, 32), ringMat));
        m.position.set(p.position[0], p.position[1] + 0.9, p.position[2]);
        world.scene.add(m);
        markers.set(p.id, m);
      }
      for (const c of world.collectibles) {
        if (save.journal.some((e) => e.id === `${id}:${c.id}`)) continue;
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), shardMat);
        m.position.set(...c.position);
        world.scene.add(m);
        markers.set(c.id, m);
      }
    }
    return { id, world, env, capsule: machine, markers, hour: world.startHour, weatherIn: this.weatherEvery };
  }

  /** Make `a` the live world: player at spawn, audio zones, HUD. */
  private enter(a: Active): void {
    const meta = DESTINATIONS.find((d) => d.meta.id === a.id)?.meta;
    const s = a.world.spawn;
    this.player.teleport(s.x, s.z, s.yaw, a.world);
    this.pipeline.setGrade(a.world.grade);
    this.audio.setZones([...a.world.audio, { kind: 'hum', position: [a.world.portal[0], 2, a.world.portal[2]], volume: 0.4, radius: 9 }]);
    this.audio.setWeather(a.env.weather);
    this.pipeline.camera.fov = BASE_FOV;
    this.pipeline.camera.updateProjectionMatrix();
    if (meta) this.ui.setEra(meta.region, meta.name, meta.yearLabel);
    else this.ui.setEra('DevFoundy', 'Temporal Laboratory', 'present day · console ahead');
  }

  private dispose(a: Active): void {
    a.env.dispose();
    a.world.dispose(); // also disposes the capsule and markers, which live in the world scene
  }

  private start(): void {
    this.audio.unlock();
    this.audio.setZones([...this.active.world.audio]);
    this.ui.hideTitle();
    this.ui.setHud(true, this.active.id === null);
    this.started = true;
    this.player.enabled = true;
    canvas.focus();
    this.prepareTextures();
    this.autoPreset();
  }

  /** Generate texture sets during idle lab time so travel does not stall on them. */
  private prepareTextures(): void {
    const queue = [...TEXTURE_KINDS];
    const size = this.quality.textureSize;
    const next = () => {
      const kind = queue.shift();
      if (!kind || this.warp) return;
      textureSet(kind, size);
      setTimeout(next, 120);
    };
    setTimeout(next, 800);
  }

  private key(e: KeyboardEvent): void {
    if (!this.started || this.warp || e.repeat || e.metaKey || e.ctrlKey) return;
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    if (e.code === 'Escape' && this.ui.panelName) return this.closePanel();
    if (typing) return;
    const toggle = (name: 'journal' | 'settings' | 'photo') => (this.ui.panelName === name ? this.closePanel() : this.openPanel(name));
    if (e.code === 'KeyJ') toggle('journal');
    else if (e.code === 'KeyO') toggle('settings');
    else if (e.code === 'KeyP') toggle('photo');
    else if (e.code === 'KeyE') { if (this.ui.panelName === 'poi') this.closePanel(); else if (!this.ui.panelName) this.focus?.use(); }
    else if (e.code === 'KeyT' && this.active.id === null) { if (this.ui.panelName === 'photo') this.leavePhoto(); this.releaseForPanel(); this.ui.timeline(this.lastDestination); }
    else if (e.code === 'KeyR' && this.active.id !== null) this.travel(null);
  }

  private releaseForPanel(): void {
    this.player.enabled = false;
    this.player.releaseLock();
  }

  private openPanel(name: 'journal' | 'settings' | 'photo'): void {
    if (!this.started || this.warp) return;
    if (this.ui.panelName === 'photo') this.leavePhoto();
    this.releaseForPanel();
    const a = this.active;
    if (name === 'journal') this.ui.journal(a.id ? { sites: a.world.pois.length, knowledge: a.world.collectibles.length } : { sites: 0, knowledge: 0 });
    if (name === 'settings') this.ui.settings(a.id ? a.world : null, a.env.weather, a.hour);
    if (name === 'photo') {
      this.ui.photoMode(a.hour, a.world.skyKeys.length > 1);
      this.player.enabled = true; // keep composing: move and look while the toolbar is open
      this.player.allowLock = false; // drag to look, so the toolbar stays clickable
      a.markers.forEach((m) => { m.visible = false; });
    }
  }

  private closePanel(): void {
    if (this.ui.panelName === 'photo') this.leavePhoto();
    this.ui.close();
    this.player.enabled = true;
    canvas.focus();
  }

  private leavePhoto(): void {
    this.ui.close();
    this.ui.setHud(true, this.active.id === null);
    this.player.allowLock = true;
    this.pipeline.setEffect('filterMode', 0);
    this.pipeline.camera.fov = BASE_FOV;
    this.pipeline.camera.updateProjectionMatrix();
    this.active.markers.forEach((m) => { m.visible = true; });
  }

  /** Player's choice: apply it and leave it alone for a while. */
  private setWeather(w: World['weather'][number]): void {
    this.active.weatherIn = this.weatherEvery * 4;
    this.changeWeather(w);
  }

  private changeWeather(w: World['weather'][number]): void {
    this.active.env.setWeather(w);
    this.audio.setWeather(w);
  }

  private travel(target: string | null): void {
    if (this.warp || target === this.active.id) return;
    if (this.ui.panelName === 'photo') this.leavePhoto();
    this.ui.close();
    this.releaseForPanel();
    this.ui.setHud(false);
    this.pipeline.setEffect('filterMode', 0);
    if (target) this.lastDestination = target;
    const cam = this.pipeline.camera;
    this.warp = { target, t: 0, phase: 'launch', next: null, loading: false, primed: false, from: { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov } };
    this.audio.warp(LAUNCH, TUNNEL);
    const meta = DESTINATIONS.find((d) => d.meta.id === target)?.meta;
    this.ui.warpCaption(meta ? `DESTINATION LOCKED · ${meta.yearLabel.toUpperCase()}` : 'RETURNING TO THE LABORATORY');
  }

  /** Build the next world while the tunnel hides the hitch. */
  private async load(w: Warp): Promise<void> {
    w.loading = true;
    const old = this.active;
    let next: Active;
    try {
      const build = w.target ? await DESTINATIONS.find((d) => d.meta.id === w.target)!.load() : null;
      next = this.makeActive(w.target, build ? build(this.buildContext()) : buildLab(this.buildContext(), this.labActions()));
      // Environment map first: it changes which shader programs the materials need.
      const s = next.world.spawn;
      next.env.update(0.016, this.time, next.hour, new THREE.Vector3(s.x, next.world.groundHeight(s.x, s.z), s.z));
      await this.renderer.compileAsync(next.world.scene, this.pipeline.camera);
    } catch (err) {
      console.error(err);
      this.warp = null;
      this.ui.warpCaption(null);
      this.ui.setHud(true, old.id === null);
      this.ui.toast('The jump failed: that destination could not be loaded. You are still here.', 7000);
      this.player.enabled = true;
      this.pipeline.setEffect('warp', 0);
      this.pipeline.setEffect('flash', 0);
      this.pipeline.camera.fov = BASE_FOV;
      this.pipeline.camera.updateProjectionMatrix();
      old.capsule.setCharge(0);
      this.pipeline.setGrade(old.world.grade);
      this.audio.setZones([...old.world.audio]);
      this.audio.setWeather(old.env.weather);
      return;
    }
    w.next = next;
  }

  private stepWarp(dt: number): THREE.Scene {
    const w = this.warp!;
    const calm = save.settings.reducedMotion;
    const cam = this.pipeline.camera;
    w.t += dt;
    this.pipeline.setEffect('time', this.time);
    if (w.phase === 'launch') {
      const a = this.active;
      const p = Math.min(1, w.t / LAUNCH);
      a.capsule.setCharge(p);
      this.tickWorld(a, dt);
      const [x, , z] = a.world.portal;
      launchCamera(cam, w.from, new THREE.Vector3(x, a.world.groundHeight(x, z) + 2.35, z), w.t, calm);
      this.pipeline.setEffect('warp', calm ? 0 : p * p * p);
      this.pipeline.setEffect('flash', Math.max(0, (w.t - LAUNCH + 0.5) * 2));
      if (w.t >= LAUNCH) { w.phase = 'tunnel'; w.t = 0; cam.fov = 90; cam.updateProjectionMatrix(); this.audio.clearZones(); void this.load(w); }
      return a.world.scene;
    }
    if (w.phase === 'tunnel') {
      if (w.next && !w.primed) {
        // One covered frame through the real pipeline uploads textures and builds post-pass programs.
        w.primed = true;
        const s = w.next.world.spawn;
        cam.position.set(s.x, w.next.world.groundHeight(s.x, s.z) + 1.68, s.z);
        cam.rotation.set(0, s.yaw, 0, 'YXZ');
        this.pipeline.render(w.next.world.scene);
      }
      this.tunnel.frame(cam, w.t, calm);
      this.pipeline.setGrade({ tint: [1, 1, 1], saturation: 1.1, contrast: 1.05, vignette: 0.3, bloom: 0.45 });
      this.pipeline.setEffect('warp', calm ? 0 : 0.25);
      this.pipeline.setEffect('flash', Math.max(0, 1 - w.t * 2.5, w.next ? (w.t - TUNNEL + 0.4) * 2.5 : 0));
      if (w.t >= TUNNEL && w.next) {
        this.dispose(this.active);
        this.active = w.next;
        w.phase = 'arrive';
        w.t = 0;
        this.enter(this.active);
        this.ui.warpCaption(null);
      }
      return this.tunnel.scene;
    }
    const a = this.active;
    this.tickWorld(a, dt);
    this.player.update(dt, a.world, cam);
    const p = Math.min(1, w.t / ARRIVE);
    a.capsule.setCharge(1 - p);
    this.pipeline.setEffect('flash', 1 - p * 1.4);
    this.pipeline.setEffect('warp', calm ? 0 : (1 - p) ** 2 * 0.6);
    if (p >= 1) this.arrived();
    return a.world.scene;
  }

  private arrived(): void {
    this.warp = null;
    this.pipeline.setEffect('flash', 0);
    this.pipeline.setEffect('warp', 0);
    this.player.enabled = true;
    const a = this.active;
    this.ui.setHud(true, a.id === null);
    canvas.focus();
    const meta = DESTINATIONS.find((d) => d.meta.id === a.id)?.meta;
    if (meta) {
      visit(meta.id);
      this.ui.toast(`${meta.yearLabel}. ${meta.framing}`, 7000);
    }
  }

  private tickWorld(a: Active, dt: number): void {
    if (a.id !== null && this.ui.panelName !== 'photo') a.hour = (a.hour + (dt * 24) / save.settings.dayLength) % 24;
    const hour = this.ui.panelName === 'photo' ? this.photo.hour : a.hour;
    if (a.id !== null && a.world.weather.length > 1 && this.ui.panelName !== 'photo' && (a.weatherIn -= dt) <= 0) {
      const others = a.world.weather.filter((w) => w !== a.env.weather);
      this.changeWeather(others[Math.floor(Math.random() * others.length)]!);
      a.weatherIn = this.weatherEvery * (0.8 + Math.random() * 0.4);
    }
    a.env.update(dt, this.time, hour, this.player.position);
    a.world.update(dt, {
      time: this.time, hour, camera: this.pipeline.camera, playerPosition: this.player.position,
      sunDirection: a.env.sunDirection, daylight: a.env.daylight, weather: a.env.weather,
    });
    a.capsule.update(dt, this.time);
    let i = 0;
    for (const m of a.markers.values()) { m.rotation.y += dt * 1.4; m.position.y += Math.sin(this.time * 2 + i++) * dt * 0.12; }
  }

  /** Pick what E would use: the closest thing in front of the player. */
  private findFocus(): void {
    const a = this.active;
    const pos = this.player.position;
    const fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    let best = Infinity, found: { label: string; use: () => void } | null = null;
    const consider = (x: number, z: number, radius: number, label: string, use: () => void) => {
      const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz);
      if (d > radius) return;
      if (d > 1.2 && (dx * fx + dz * fz) / d < 0.35) return;
      if (d < best) { best = d; found = { label, use }; }
    };
    for (const p of a.world.pois) consider(p.position[0], p.position[2], p.radius ?? 3.2, a.id ? `Examine: ${p.title}` : p.title, () => this.examine(p));
    for (const c of a.world.collectibles) {
      const m = a.markers.get(c.id);
      if (!m) continue;
      consider(c.position[0], c.position[2], 2.4, `Collect: ${c.title}`, () => {
        record({ id: `${a.id}:${c.id}`, dest: a.id!, kind: 'knowledge', title: c.title, status: c.status, body: c.fact, sources: [] });
        this.audio.ui('collect');
        this.ui.toast(`Knowledge collected: ${c.title}. ${c.fact}`, 6500);
        a.world.scene.remove(m);
        (m as THREE.Mesh).geometry.dispose();
        a.markers.delete(c.id);
      });
    }
    if (a.id !== null) consider(a.world.portal[0], a.world.portal[2], 3.4, 'Return to the laboratory', () => this.travel(null));
    this.focus = found;
  }

  private examine(p: PointOfInterest): void {
    if (this.ui.panelName === 'photo') this.leavePhoto();
    this.audio.ui(this.active.id ? 'discover' : 'click');
    if (p.onInteract) { this.releaseForPanel(); p.onInteract(); return; }
    const a = this.active;
    record({ id: `${a.id}:${p.id}`, dest: a.id!, kind: 'site', title: p.title, status: p.status, body: p.body, note: p.note, sources: p.sources });
    this.releaseForPanel();
    this.ui.poiCard(p);
  }

  private async applyPreset(showSettings = true): Promise<void> {
    const old = this.active;
    const { x, z } = this.player.position;
    const yaw = this.player.yaw;
    this.makePipeline();
    const build = old.id ? await DESTINATIONS.find((d) => d.meta.id === old.id)!.load() : null;
    const next = this.makeActive(old.id, build ? build(this.buildContext()) : buildLab(this.buildContext(), this.labActions()));
    next.hour = old.hour;
    next.env.setWeather(old.env.weather);
    this.dispose(old);
    this.active = next;
    this.enter(next);
    this.player.teleport(x, z, yaw, next.world);
    if (showSettings) this.ui.settings(next.id ? next.world : null, next.env.weather, next.hour);
  }

  /** New players start on High; if the lab runs slowly, drop to Medium and say so. */
  private autoPreset(): void {
    setTimeout(() => {
      if (!this.firstRun || this.warp || this.ui.panelName || save.settings.preset !== 'high' || this.fps >= 40) return;
      save.settings.preset = 'medium';
      persist();
      void this.applyPreset(false);
      this.ui.toast('Graphics set to Medium for smoother play. Change it in Settings (O).', 7000);
    }, 6000);
  }

  private frame(): void {
    const now = performance.now();
    const raw = (now - this.last) / 1000;
    this.frames.push(raw * 1000);
    if (this.frames.length > 600) this.frames.shift();
    const dt = Math.min(0.1, raw);
    this.last = now;
    this.time += dt;
    this.fps += (1 / Math.max(raw, 1e-4) - this.fps) * 0.05;
    const cam = this.pipeline.camera;
    let scene: THREE.Scene;
    if (this.warp) scene = this.stepWarp(dt);
    else {
      const a = this.active;
      this.pipeline.setEffect('time', this.time);
      this.tickWorld(a, dt);
      if (!this.started) {
        // Title backdrop: a slow orbit of the machine.
        const [px, , pz] = a.world.portal;
        const t = this.time * 0.09;
        cam.position.set(px + Math.sin(t) * 9, 3.2, pz + Math.cos(t) * 9);
        cam.lookAt(px - Math.cos(t) * 2.5, 2.1, pz + Math.sin(t) * 2.5);
      } else {
        this.player.update(dt, a.world, cam);
        if (this.ui.panelName === 'photo') {
          cam.rotation.z = this.photo.roll;
          if (cam.fov !== this.photo.fov) { cam.fov = this.photo.fov; cam.updateProjectionMatrix(); }
          this.pipeline.setEffect('filterMode', this.photo.filter);
        }
        this.findFocus();
        this.ui.prompt(this.ui.panelName ? null : this.focus?.label ?? null);
        this.ui.drawMap(a.world, this.player.position.x, this.player.position.z, this.player.yaw, new Set(save.journal.filter((e) => e.dest === a.id).map((e) => e.id.slice(e.dest.length + 1))));
      }
      scene = a.world.scene;
    }
    this.audio.setListener(cam);
    this.pipeline.render(scene);
    if (this.wantCapture) {
      // Same task as the render, so the drawing buffer is still valid without preserveDrawingBuffer.
      this.wantCapture = false;
      this.savePhoto();
    }
  }

  private savePhoto(): void {
    canvas.toBlob((blob) => {
      if (!blob) return this.ui.toast('Could not capture the photo.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `timemachine-${this.active.id ?? 'lab'}-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      this.audio.ui('shutter');
      this.ui.toast('Photo saved.');
    }, 'image/png');
  }

  /** Test and benchmark hooks. */
  readonly debug = {
    state: () => ({
      dest: this.active.id, warping: !!this.warp, started: this.started, panel: this.ui.panelName, focus: this.focus?.label ?? null,
      pos: { x: this.player.position.x, y: this.player.position.y, z: this.player.position.z }, yaw: this.player.yaw, hour: this.active.hour,
      weather: this.active.env.weather, preset: save.settings.preset, journal: save.journal.length, fps: this.fps,
      shadows: this.renderer.shadowMap.enabled, pixelRatio: this.renderer.getPixelRatio(), fov: this.pipeline.camera.fov,
    }),
    info: () => ({ geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles }),
    destinations: () => DESTINATIONS.map((d) => d.meta.id),
    world: () => {
      const w = this.active.world;
      return {
        spawn: w.spawn, bounds: w.bounds, portal: w.portal, weather: w.weather,
        pois: w.pois.map((p) => ({ id: p.id, title: p.title, position: p.position, radius: p.radius ?? 3.2, status: p.status, sources: p.sources.length })),
        collectibles: w.collectibles.map((c) => ({ id: c.id, position: c.position })),
        routes: w.routes,
      };
    },
    /** True when the point is walkable: collision resolution leaves it where it is. */
    free: (x: number, z: number) => { const r = resolve(this.active.world, x, z); return Math.hypot(r.x - x, r.z - z) < 0.02; },
    teleport: (x: number, z: number, yaw = 0, pitch = 0) => { this.player.teleport(x, z, yaw, this.active.world); this.player.pitch = pitch; },
    setHour: (h: number) => { this.active.hour = h; },
    setWeather: (w: World['weather'][number]) => this.setWeather(w),
    /** Test hook: shorten the natural weather cycle. */
    setWeatherInterval: (s: number) => { this.weatherEvery = s; this.active.weatherIn = s; },
    travel: (id: string | null) => this.travel(id),
    audio: () => this.audio.debug(),
    /** Frame times (ms) since the last reset. */
    frames: (reset = false) => { const out = [...this.frames]; if (reset) this.frames.length = 0; return out; },
    gpu: () => { const gl = this.renderer.getContext(); const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'unknown'; },
  };
}

export type Debug = Game['debug'];
declare global { interface Window { __tm?: Debug } }

try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This game needs WebGL 2, which this browser or device does not provide.');
  window.__tm = new Game().debug;
} catch (err) {
  console.error(err);
  new Ui([], {} as never).fatal(err instanceof Error ? err.message : String(err));
}
