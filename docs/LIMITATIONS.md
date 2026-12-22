# Limitations

## History
- About 50 of 141 sites and shards had a main claim checked by web search, often against secondary sources. The other roughly 90 were judged plausible but **not checked**. A historian has not reviewed any of it.
- Many citations point to an institution's homepage, not to a page supporting the specific claim. Five sites refused automated checking (IPCC ×2, JR East, Met Police, UK Parliament).
- Layouts are composite and compressed; distances and some monument sizes are not to scale.
- Open questions: whether New York patrolmen still wore helmets in 1920; a 2024 study suggests the Athenian Hephaisteion (not shown) may have stood by 450 BCE.

## Technology
- WebGL 2 only. The optional WebGPU path was not built.
- No GLTF/GLB assets: all models are procedural, so characters and animals are stylised, not realistic.
- "Volumetric" light is faked with additive geometry. Only the sun casts shadows. Reflections are planar water or environment maps.
- Audio is synthesised; crowds are abstract murmur, not speech. It was checked for signal and volume routing, not judged by ear.
- NPCs follow fixed routes and do not path-find or avoid each other.

## Platform
- Desktop keyboard and mouse only. No touch or gamepad controls.
- Tested only in headless Chromium on macOS (Apple Silicon). Safari, Firefox, Windows and real pointer-lock feel are untested.
- Progress lives in one browser's `localStorage`.
