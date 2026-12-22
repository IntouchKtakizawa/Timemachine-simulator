# Architecture

Vite + strict TypeScript + Three.js (`WebGLRenderer`). DOM for the HUD. No runtime dependency besides `three`; all geometry, textures and audio are generated in code.

## Layout

| Path | Role |
|---|---|
| `src/core/types.ts` | Shared contracts (`World`, `PointOfInterest`, presets). |
| `src/core/` | Player and collision, sky/weather/day-night (`environment.ts`), post pipeline, settings and journal storage. |
| `src/kit/` | `WorldBuilder` plus terrain, water, vegetation, particles, NPCs, fauna, textures, materials, time capsule. |
| `src/audio/engine.ts` | Procedural spatial audio with five volume buses. |
| `src/warp/` | Launch, tunnel and arrival sequence. |
| `src/lab/` | Laboratory hub. |
| `src/destinations/` | `registry.ts` (metadata) and one folder per era exporting `build(ctx): World`. |
| `src/ui/` | Title, HUD, timeline, journal, settings, photo mode, minimap. |
| `src/main.ts` | State machine, interaction, frame loop, test hooks (`window.__tm`). |

A destination appears in the timeline only when `src/destinations/<id>/index.ts` exists. It is code-split and built during the warp tunnel.

## Writing a destination

Read `types.ts`, `kit/builder.ts` and `destinations/egypt/index.ts` (the reference). Import only `core/types` (types) and `kit/*`.

- Export `build(ctx: BuildContext): World`: create a `WorldBuilder`, populate it, return `b.finish()`.
- Set `bounds`, `spawn`, `portal`, `weather` (first entry is the arrival weather), `startHour`, `grade`, and at least five `skyKeys` covering night to day.
- Ground: `terrain(b, ...)` (sets `groundHeight`); also set `surfaceAt`. Walkable ground must be nearly level: no stairs or platforms the player is expected to climb.
- Static geometry goes through `b.box / b.cylinder / b.roof / b.add` (merged per material). Create each material once and reuse it. Repeated items use `b.instanced`. Scale crowds, scatter and particles with `b.count(n)`.
- Anything with `solid: true` or a manual collider blocks movement. Leave 3 m clear around `spawn` and `portal`, and keep every site reachable on foot. The capsule and site/shard markers are added by the game; do not build them.
- Provide at least 6 sites (`b.poi`), 5 knowledge shards (`b.collectible`), 5 audio zones, 15+ NPCs or animals with varied activities, vegetation, one animated feature and a distant skyline so the horizon is never empty.
- POI `position` is the interaction point (y ≈ 1.3) on walkable ground.

## Kit

- `kit/architecture.ts`: `column` (doric, ionic, corinthian, plain, partial), `arcade` (round arches), `building` (windows that light at night, flat/gable/hip roofs), `windowMaterial`.
- `kit/terrain.ts`, `kit/water.ts`, `kit/vegetation.ts` (`plant`), `kit/particles.ts` (`emitter`, `fire`), `kit/people.ts` (`people`), `kit/fauna.ts` (`flock`, `beast`), `kit/materials.ts` (`pbr`, `flat`, `glow`).

## Budgets (measured in the reference destination at High)

- At most 8 point lights per world, including fires; use emissive materials for the rest.
- At most 600 draw calls and 1.2 million triangles from the spawn view.
- Plain `buildings` merge; do not add one-off materials per object.

## Screenshots

`DEV=1 node scripts/shots.mjs <id> "x,z,yaw,pitch,hour[,weather]" ...` writes `shots/<id>-N.png` and prints draw calls and console errors. Each new run overwrites the same names.

## Honesty rules

- `status`: `evidence` (attested by remains or contemporary records), `reconstruction` (inferred), `speculative` (imagined).
- `note` says what in the scene is invented, compressed or debated.
- Cite only sources you are sure exist. A title without a URL is better than a guessed URL.
- Nothing may appear that did not exist in the stated year. No real brand names or logos.

## Conventions

- Y up, metres, north is -z. `yaw: 0` faces north. Hours are 0–24.
- Seeded randomness only (`b.rand`, `b.pick`, `b.random`), never `Math.random`.

Night must stay readable: at t=0 use sunIntensity (moonlight) about 1, hemi about 0.9, exposure about 1.3.
