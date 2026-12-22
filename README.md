# Project Timemachine

A first-person 3D time-travel exploration game for the browser, by DevFoundy.

Start in a temporal laboratory, pick a year on the timeline, ride the jump, and explore: 66 million BCE, Giza 2500 BCE, Athens 450 BCE, Rome 100 CE, a medieval town 1200 CE, a Japanese castle town 1600 CE, London 1850, New York 1920, Tokyo 2026 and a **fictional** 2200. Every discovery is labelled **evidence**, **reconstruction** or **speculative**.

## Run

```bash
npm install
```
```bash
npm run dev
```
```bash
npm run build
```

Requires Node 22+ and a browser with WebGL 2.

## Controls

| Input | Action |
|---|---|
| WASD / arrows | Move (arrows left/right turn) |
| Shift | Run |
| Mouse (click to capture, or drag) | Look |
| E | Examine, collect, use console, return through portal |
| T | Timeline (in the lab) |
| J / P / O | Journal / photo mode / settings |
| R | Return to the lab |
| Esc | Close panel |

Settings cover graphics preset (Low, Medium, High, Ultra), five volume buses, look speed, day length, time of day, weather and reduced motion. Progress is stored in `localStorage`.

## Technology

Three.js (`WebGLRenderer`), TypeScript, Vite, Web Audio. Geometry, textures and audio are generated in code; no downloaded assets. See [ARCHITECTURE](docs/ARCHITECTURE.md), [PERFORMANCE](docs/PERFORMANCE.md) and [LIMITATIONS](docs/LIMITATIONS.md).

## Test

```bash
npm test
```
```bash
npm run bench
```

Tests run headless against the production build served under `/Timemachine-simulator/`.

## Deploy

`.github/workflows/pages.yml` deploys to GitHub Pages when run manually, after Pages is enabled with source "GitHub Actions".
