import type { PresetName, QualitySettings } from './types';

export const PRESETS: Record<PresetName, QualitySettings> = {
  low: { name: 'low', pixelRatio: 0.75, shadows: false, shadowMapSize: 512, bloom: false, msaa: 0, density: 0.35, textureSize: 256, reflections: false, viewDistance: 320 },
  medium: { name: 'medium', pixelRatio: 1, shadows: true, shadowMapSize: 1024, bloom: true, msaa: 0, density: 0.65, textureSize: 256, reflections: false, viewDistance: 500 },
  high: { name: 'high', pixelRatio: 1.25, shadows: true, shadowMapSize: 2048, bloom: true, msaa: 4, density: 1, textureSize: 512, reflections: true, viewDistance: 700 },
  ultra: { name: 'ultra', pixelRatio: 2, shadows: true, shadowMapSize: 4096, bloom: true, msaa: 4, density: 1.4, textureSize: 512, reflections: true, viewDistance: 900 },
};
