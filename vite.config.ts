import { defineConfig } from 'vite';
// Relative base: works at a domain root and under /Timemachine-simulator/ on GitHub Pages.
export default defineConfig({ base: './', server: { open: false }, preview: { open: false }, build: { chunkSizeWarningLimit: 900 } });
