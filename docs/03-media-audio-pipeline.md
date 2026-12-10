# Audio & Media Delivery Pipeline

## 1. Media Audit
| Asset Class | Delivery Strategy | Compression / Pooling |
|---|---|---|
| **Combat & UI SFX** | Procedural WebAudio synthesis (`SoundEngine.ts`) | Zero network latency, polyphonic voice-capped (max 16 simultaneous nodes), master/SFX gain buses |
| **Dynamic Arena Pulse** | Layered WebAudio generative synth pulse tied to wave intensity | Intensity-reactive low-pass filter & tempo pulse, independent Music gain slider |
| **Textures** | Offscreen Canvas procedural textures (`512x512` tiled floor, `256x256` glow decals) | Generated once on boot, mipmapped `LinearMipmapLinearFilter`, anisotropic filtering |

## 2. Sound-Effect Families
1. **Locomotion**: Soft astral dash whoosh (filtered noise sweep + sub-bass thump).
2. **Combat Strikes**: 3-pitch-stepped kinetic blade slashes + metallic-crystalline hit crunch.
3. **Kinetic Resonance (Perfect Dash)**: Shimmering harmonic chord chime (`C5-G5-D6`) + subtle low-pass ducking.
4. **Enemy Telegraphs & Projectiles**: Rising warning whine before lunge; plasma bolt zip.
5. **Progression & UI**: Relic draft resonant swell, wave clear brass/synth triad, hover tick & tactile click.
6. **Failure-Safe Context Resume**: `AudioContext` lazily unlocked on first pointer/keyboard gesture; muted gracefully if audio hardware is unavailable.
