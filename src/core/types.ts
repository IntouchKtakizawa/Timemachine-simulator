/** Shared contracts. Destinations depend only on this file and src/kit. */
import type * as THREE from 'three';

export type Evidence = 'evidence' | 'reconstruction' | 'speculative';

export interface Source { title: string; url?: string }

export interface PointOfInterest {
  id: string;
  title: string;
  /** World position of the interaction target; y is eye-level friendly. */
  position: [number, number, number];
  status: Evidence;
  body: string;
  /** What is known versus what was invented for this scene. */
  note?: string;
  sources: Source[];
  radius?: number;
  onInteract?: () => void;
}

export interface Collectible {
  id: string;
  title: string;
  position: [number, number, number];
  status: Evidence;
  fact: string;
}

export type Collider =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'box'; x: number; z: number; hx: number; hz: number; rot?: number };

export type Surface = 'sand' | 'grass' | 'stone' | 'wood' | 'metal' | 'mud' | 'snow' | 'water';

export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'fog' | 'storm' | 'dust' | 'snow' | 'ash';

export type AmbienceKind =
  | 'wind' | 'water' | 'fire' | 'crowd' | 'birds' | 'insects' | 'machinery'
  | 'market' | 'traffic' | 'hum' | 'bells' | 'rain' | 'leaves' | 'creature';

export interface AudioZone {
  kind: AmbienceKind;
  /** Omit position for a non-spatial bed. */
  position?: [number, number, number];
  volume?: number;
  radius?: number;
}

export interface SkyKey {
  /** Hour 0..24 */
  t: number;
  zenith: number; horizon: number; ground: number;
  sun: number; sunIntensity: number;
  hemi: number; fog: number; fogDensity: number;
  exposure?: number;
}

export interface MinimapShape {
  type: 'rect' | 'circle' | 'line';
  x: number; z: number; w?: number; h?: number; r?: number; x2?: number; z2?: number;
  color: string;
}

export interface Grade {
  tint: [number, number, number];
  saturation: number;
  contrast: number;
  vignette: number;
  bloom: number;
}

export interface World {
  scene: THREE.Scene;
  spawn: { x: number; z: number; yaw: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  groundHeight(x: number, z: number): number;
  surfaceAt(x: number, z: number): Surface;
  colliders: Collider[];
  pois: PointOfInterest[];
  collectibles: Collectible[];
  /** Position of the return portal (the time machine capsule). */
  portal: [number, number, number];
  audio: AudioZone[];
  weather: WeatherKind[];
  skyKeys: SkyKey[];
  startHour: number;
  grade: Grade;
  minimap: MinimapShape[];
  routes: [number, number][][];
  update(dt: number, ctx: FrameContext): void;
  dispose(): void;
}

export interface FrameContext {
  time: number;
  hour: number;
  camera: THREE.PerspectiveCamera;
  playerPosition: THREE.Vector3;
  /** Unit vector toward the sun or moon. */
  sunDirection: THREE.Vector3;
  /** 0 = night, 1 = full day */
  daylight: number;
  weather: WeatherKind;
}

export interface BuildContext {
  quality: QualitySettings;
  renderer: THREE.WebGLRenderer;
}

export interface DestinationMeta {
  id: string;
  name: string;
  year: number;
  yearLabel: string;
  region: string;
  blurb: string;
  /** Overall honesty statement shown on arrival and in the timeline. */
  framing: string;
  fictional?: boolean;
}

export interface Destination {
  meta: DestinationMeta;
  load(): Promise<(ctx: BuildContext) => World>;
}

export type PresetName = 'low' | 'medium' | 'high' | 'ultra';

export interface QualitySettings {
  name: PresetName;
  pixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  bloom: boolean;
  msaa: number;
  /** Multiplier for instance, particle and NPC counts. */
  density: number;
  textureSize: number;
  reflections: boolean;
  viewDistance: number;
}
