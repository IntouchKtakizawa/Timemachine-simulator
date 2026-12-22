/** Fully procedural spatial audio. No samples: noise, oscillators, filters and HRTF panners. */
import type * as THREE from 'three';
import { save } from '../core/store';
import type { AmbienceKind, AudioZone, Surface, WeatherKind } from '../core/types';

export type Bus = 'master' | 'ambience' | 'effects' | 'footsteps' | 'cinematic';

interface Voice { out: GainNode; stop: () => void }

export class AudioEngine {
  ctx: AudioContext | null = null;
  private buses = {} as Record<Bus, GainNode>;
  private noise!: AudioBuffer;
  private voices: Voice[] = [];
  private rainVoice: Voice | null = null;
  private meter!: AnalyserNode;

  /** Must run from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    this.meter = ctx.createAnalyser();
    comp.connect(this.meter).connect(ctx.destination);
    for (const bus of ['master', 'ambience', 'effects', 'footsteps', 'cinematic'] as Bus[]) {
      const g = ctx.createGain();
      g.connect(bus === 'master' ? comp : this.buses.master);
      this.buses[bus] = g;
    }
    this.applyVolumes();
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { // pink-ish noise
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.2;
      d[i] = last + (Math.random() * 2 - 1) * 0.15;
    }
  }

  applyVolumes(): void {
    if (!this.ctx) return;
    for (const [bus, g] of Object.entries(this.buses)) g.gain.setTargetAtTime(save.settings.volumes[bus as Bus], this.ctx.currentTime, 0.03);
  }

  /** Test hook: current target gain of a bus and instantaneous output level. */
  debug(): { gains: Record<string, number>; rms: number; voices: number; state: string } {
    if (!this.ctx) return { gains: {}, rms: 0, voices: 0, state: 'none' };
    const buf = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(buf);
    return {
      gains: Object.fromEntries(Object.entries(this.buses).map(([k, g]) => [k, g.gain.value])),
      rms: Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length),
      voices: this.voices.length,
      state: this.ctx.state,
    };
  }

  setListener(camera: THREE.Camera): void {
    const l = this.ctx?.listener;
    if (!l) return;
    const e = camera.matrixWorld.elements;
    const [x, y, z] = [e[12]!, e[13]!, e[14]!];
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
      l.forwardX.value = -e[8]!; l.forwardY.value = -e[9]!; l.forwardZ.value = -e[10]!;
      l.upX.value = e[4]!; l.upY.value = e[5]!; l.upZ.value = e[6]!;
    } else {
      l.setPosition(x, y, z);
      l.setOrientation(-e[8]!, -e[9]!, -e[10]!, e[4]!, e[5]!, e[6]!);
    }
  }

  private panner(pos: [number, number, number], radius: number, dest: AudioNode): PannerNode {
    const p = this.ctx!.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'linear';
    p.refDistance = 2;
    p.maxDistance = radius * 2;
    p.rolloffFactor = 1;
    [p.positionX.value, p.positionY.value, p.positionZ.value] = pos;
    p.connect(dest);
    return p;
  }

  private noiseSource(type: BiquadFilterType, freq: number, q: number): { src: AudioBufferSourceNode; filter: BiquadFilterNode } {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    src.connect(filter);
    src.start(0, Math.random() * 2);
    return { src, filter };
  }

  private tone(dest: AudioNode, type: OscillatorType, freq: number, peak: number, dur: number, at = 0, endFreq?: number, attack = 0.01): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private burst(dest: AudioNode, type: BiquadFilterType, freq: number, peak: number, dur: number, at = 0, q = 1, endFreq?: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    f.Q.value = q;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 2);
    src.stop(t + dur + 0.05);
  }

  /** A looping bed or a repeating event emitter for one zone. */
  private voice(kind: AmbienceKind, volume: number, dest: AudioNode): Voice {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.value = volume;
    out.connect(dest);
    const sources: AudioScheduledSourceNode[] = [];
    let timer = 0;
    const bed = (type: BiquadFilterType, freq: number, q: number, gain: number, lfoRate = 0, lfoDepth = 0) => {
      const { src, filter } = this.noiseSource(type, freq, q);
      const g = ctx.createGain();
      g.gain.value = gain;
      filter.connect(g).connect(out);
      sources.push(src);
      if (lfoRate) {
        const lfo = ctx.createOscillator(), amp = ctx.createGain();
        lfo.frequency.value = lfoRate;
        amp.gain.value = lfoDepth;
        lfo.connect(amp).connect(filter.frequency);
        lfo.start();
        sources.push(lfo);
      }
    };
    const drone = (type: OscillatorType, freq: number, gain: number) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = gain;
      o.connect(g).connect(out);
      o.start();
      sources.push(o);
    };
    const every = (min: number, max: number, fn: () => void) => {
      const next = () => { timer = window.setTimeout(() => { if (ctx.state === 'running') fn(); next(); }, (min + Math.random() * (max - min)) * 1000); };
      next();
    };
    const R = (a: number, b: number) => a + Math.random() * (b - a);

    switch (kind) {
      case 'wind': bed('bandpass', 420, 0.6, 0.5, 0.11, 220); break;
      case 'leaves': bed('highpass', 2600, 0.4, 0.12, 0.17, 700); break;
      case 'water': bed('lowpass', 900, 0.7, 0.45, 0.35, 300); bed('bandpass', 2400, 1.5, 0.07, 0.9, 900); break;
      case 'rain': bed('highpass', 1200, 0.3, 0.5); bed('lowpass', 500, 0.5, 0.35); break;
      case 'fire': bed('lowpass', 500, 0.6, 0.35); every(0.05, 0.35, () => this.burst(out, 'highpass', R(1500, 5000), R(0.05, 0.3), 0.03)); break;
      case 'crowd':
      case 'market':
        bed('bandpass', 520, 1.4, 0.3, 0.23, 150);
        every(0.12, 0.5, () => { // voice-like formant blips; no language is imitated
          const f = R(110, 260);
          this.tone(out, 'sawtooth', f, 0.018, R(0.12, 0.35), 0, f * R(0.8, 1.25), 0.04);
          this.burst(out, 'bandpass', R(500, 1800), 0.12, R(0.08, 0.2), 0, 6);
        });
        if (kind === 'market') every(1.5, 5, () => this.tone(out, 'triangle', R(500, 1400), 0.06, 0.25));
        break;
      case 'birds':
        every(0.6, 3.5, () => {
          const f = R(1800, 4200), n = 1 + Math.floor(R(0, 4));
          for (let i = 0; i < n; i++) this.tone(out, 'sine', f * R(0.9, 1.1), 0.09, R(0.05, 0.14), i * 0.13, f * R(0.6, 1.5));
        });
        break;
      case 'insects':
        every(0.3, 1.4, () => { const f = R(4200, 5600); for (let i = 0; i < 6; i++) this.tone(out, 'sine', f, 0.025, 0.035, i * 0.055); });
        break;
      case 'creature':
        every(5, 14, () => {
          const f = R(55, 110);
          this.tone(out, 'sawtooth', f, 0.14, R(1.2, 2.4), 0, f * R(0.5, 0.8), 0.35);
          this.tone(out, 'sine', f * 2.02, 0.12, 1.4, 0.1, f, 0.3);
          this.burst(out, 'bandpass', 300, 0.3, 1.5, 0, 2, 120);
        });
        break;
      case 'machinery':
        drone('sawtooth', 46, 0.05);
        bed('lowpass', 220, 1, 0.3);
        every(0.55, 0.62, () => { this.burst(out, 'bandpass', 240, 0.5, 0.12, 0, 3); this.burst(out, 'highpass', 3000, 0.08, 0.05, 0.28); });
        break;
      case 'traffic':
        bed('lowpass', 240, 0.6, 0.6, 0.07, 90);
        every(2.5, 8, () => { const f = R(280, 430); this.tone(out, 'square', f, 0.035, 0.35, 0, f, 0.03); this.tone(out, 'square', f * 1.26, 0.025, 0.35, 0, undefined, 0.03); });
        break;
      case 'hum': drone('sine', 55, 0.14); drone('sine', 110.4, 0.05); drone('triangle', 220.9, 0.015); bed('bandpass', 1800, 8, 0.05, 0.2, 600); break;
      case 'bells':
        every(7, 16, () => {
          const f = R(260, 340);
          for (let i = 0; i < 3; i++) for (const [m, a] of [[1, 0.12], [2.01, 0.06], [2.98, 0.035], [4.2, 0.02]] as const) this.tone(out, 'sine', f * m, a, 3.2, i * 1.6);
        });
        break;
    }
    return {
      out,
      stop: () => {
        clearTimeout(timer);
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
        setTimeout(() => { sources.forEach((s) => s.stop()); out.disconnect(); }, 600);
      },
    };
  }

  setZones(zones: AudioZone[]): void {
    if (!this.ctx) return;
    this.clearZones();
    for (const z of zones) {
      const dest = z.position ? this.panner(z.position, z.radius ?? 20, this.buses.ambience) : this.buses.ambience;
      this.voices.push(this.voice(z.kind, z.volume ?? 0.5, dest));
    }
  }

  setWeather(w: WeatherKind): void {
    if (!this.ctx) return;
    this.rainVoice?.stop();
    this.rainVoice = null;
    const level = w === 'rain' ? 0.55 : w === 'storm' ? 0.8 : 0;
    if (level) this.rainVoice = this.voice('rain', level, this.buses.ambience);
    else if (w === 'dust' || w === 'snow') this.rainVoice = this.voice('wind', w === 'dust' ? 0.9 : 0.4, this.buses.ambience);
  }

  clearZones(): void {
    this.voices.forEach((v) => v.stop());
    this.voices = [];
    this.rainVoice?.stop();
    this.rainVoice = null;
  }

  footstep(s: Surface, running: boolean): void {
    if (!this.ctx) return;
    const d = this.buses.footsteps, a = running ? 1.3 : 1;
    const table: Record<Surface, [BiquadFilterType, number, number, number]> = {
      sand: ['lowpass', 900, 0.35, 0.16], grass: ['bandpass', 1900, 0.2, 0.14], stone: ['bandpass', 1100, 0.45, 0.07], wood: ['bandpass', 420, 0.7, 0.09],
      metal: ['bandpass', 2400, 0.3, 0.1], mud: ['lowpass', 420, 0.6, 0.18], snow: ['bandpass', 3000, 0.25, 0.14], water: ['lowpass', 1500, 0.5, 0.25],
    };
    const [type, freq, peak, dur] = table[s];
    this.burst(d, type, freq * (0.85 + Math.random() * 0.3), peak * a, dur, 0, 1.2);
    if (s === 'wood') this.tone(d, 'sine', 130, 0.2 * a, 0.09, 0, 80);
    if (s === 'metal') this.tone(d, 'sine', 780 + Math.random() * 120, 0.04 * a, 0.16);
    if (s === 'stone') this.tone(d, 'sine', 180, 0.1 * a, 0.05, 0, 90);
  }

  ui(kind: 'click' | 'discover' | 'collect' | 'shutter' | 'deny'): void {
    if (!this.ctx) return;
    const d = this.buses.effects;
    if (kind === 'click') this.tone(d, 'sine', 880, 0.12, 0.07, 0, 1320);
    if (kind === 'discover') [523, 659, 784].forEach((f, i) => this.tone(d, 'sine', f, 0.14, 0.7, i * 0.09));
    if (kind === 'collect') [880, 1175, 1568, 2093].forEach((f, i) => this.tone(d, 'triangle', f, 0.09, 0.35, i * 0.06));
    if (kind === 'shutter') { this.burst(d, 'highpass', 2500, 0.5, 0.05); this.burst(d, 'highpass', 1800, 0.35, 0.07, 0.09); }
    if (kind === 'deny') this.tone(d, 'square', 160, 0.08, 0.2, 0, 110);
  }

  thunder(): void {
    if (!this.ctx) return;
    const at = 0.4 + Math.random() * 1.5;
    this.burst(this.buses.ambience, 'lowpass', 220, 0.9, 3.5, at, 0.5, 50);
    this.burst(this.buses.ambience, 'lowpass', 1400, 0.35, 0.5, at, 0.5, 200);
  }

  /** The time-travel score: spin-up, tunnel roar, arrival boom. Times are seconds from now. */
  warp(launch: number, tunnel: number): void {
    if (!this.ctx) return;
    const d = this.buses.cinematic;
    this.tone(d, 'sawtooth', 40, 0.12, launch, 0, 520, launch * 0.8);
    this.tone(d, 'sine', 80, 0.25, launch, 0, 1040, launch * 0.8);
    this.burst(d, 'bandpass', 200, 0.5, launch, 0, 4, 4000);
    for (let t = 0, gap = 0.5; t < launch; t += gap, gap *= 0.86) { this.burst(d, 'bandpass', 320, 0.5, 0.09, t, 5); if (gap < 0.05) break; }
    this.tone(d, 'sine', 90, 0.6, 1.4, launch, 30);
    this.burst(d, 'bandpass', 600, 0.55, tunnel, launch, 1.2, 2600);
    this.tone(d, 'sawtooth', 62, 0.09, tunnel, launch, 190, 0.5);
    for (let i = 0; i < 14; i++) { // swirling spatial whooshes around the listener
      const p = this.ctx.createPanner();
      p.panningModel = 'HRTF';
      const a = i * 1.7, at = launch + (i / 14) * tunnel;
      const t = this.ctx.currentTime + at;
      p.positionX.value = this.ctx.listener.positionX?.value ?? 0;
      p.positionY.value = this.ctx.listener.positionY?.value ?? 0;
      p.positionZ.value = this.ctx.listener.positionZ?.value ?? 0;
      p.positionX.setValueAtTime(p.positionX.value + Math.cos(a) * 3, t);
      p.positionZ.setValueAtTime(p.positionZ.value + Math.sin(a) * 3, t);
      p.connect(d);
      this.burst(p, 'bandpass', 900 + i * 110, 0.4, 0.45, at, 3, 300);
    }
    this.tone(d, 'sine', 110, 0.8, 2.2, launch + tunnel, 28, 0.02);
    this.burst(d, 'lowpass', 3000, 0.6, 1.8, launch + tunnel, 0.7, 80);
  }
}
