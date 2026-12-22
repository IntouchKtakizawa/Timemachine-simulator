# Performance

Measured with `npm run bench`: headless Chromium, ANGLE Metal, **Apple M1 Pro**, 1512×982 viewport at device scale 2, turning through eight headings at each spawn point. Frame times are vsync-capped at 60 Hz.

| Preset | Render scale | FPS (ten eras) | p95 frame | Frames over 25 ms | Longest pause during travel |
|---|---|---|---|---|---|
| Low, run alone | 0.75 | 60 | 18.1–18.5 ms | none | 141–367 ms |
| Low, run right after Ultra | 0.75 | 60 | 17.3–18.5 ms | 2 frames, longest 33 ms | 225 ms – 3.1 s |
| High (default) | 1.25 | 60 | 16.8–18.1 ms | none | 154–461 ms |
| Ultra | 2 (native) | 39–48 | 25–32 ms | 10–132 per ~260 | 141–493 ms |

Per-era draw calls at High are 158–500 and triangles 0.51–1.14 million.

- Ultra does not hold 60 fps on an M1 Pro at Retina resolution. Use High.
- In the Low run that followed Ultra in the same browser, several jumps paused for 1–3 s. A second Low run on its own did not. The cause was not established.
- The travel pause is world construction and shader setup, hidden inside the warp tunnel; the tunnel animation hitches briefly.
- Medium was not benchmarked. No other GPU, integrated Intel/AMD laptop, or Safari/Firefox was measured.
