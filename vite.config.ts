import { defineConfig } from 'vite';
// Relative base: works at a domain root and under /Timemachine-simulator/ on GitHub Pages.
export default defineConfig({
  // Parallel dev servers (scripts with DEV=1) each need their own dependency cache.
  cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite',
  optimizeDeps: { include: ['three', ...['postprocessing/EffectComposer', 'postprocessing/RenderPass', 'postprocessing/ShaderPass', 'postprocessing/UnrealBloomPass', 'postprocessing/OutputPass', 'objects/Water', 'utils/BufferGeometryUtils'].map((m) => `three/addons/${m}.js`)] },
  base: './', server: { open: false }, preview: { open: false }, build: { chunkSizeWarningLimit: 900 } });
