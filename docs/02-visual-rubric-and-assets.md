# Visual Quality Rubric & Asset Pipeline

## 1. AAA Reference Benchmarks
- **Combat Readability & Silhouettes**: *Hades II* / *Curse of the Dead Gods* (high-contrast emissive telegraphs against dark slate floor).
- **3D Kinetic Feedback & Lighting**: *Risk of Rain 2* (crisp rim-lit low-to-mid-poly silhouettes, glowing particle trails, punchy hit flashes).

## 2. Visual Rubric (Scored Across Live Gameplay States)
| Dimension | Target Standard | Verification State |
|---|---|---|
| **Frame Composition** | Angled 3rd-person follow cam (`FOV 48`), arena bounds & threats readable at a glance | Idle, Wave 1 combat, Boss phase |
| **Material & Lighting Contrast** | Obsidian slate floor (`roughness 0.55`, subtle grid rune shader/texture), directional warm key + cool astral rim light + dynamic point lights on player/projectiles | Active combat & dash |
| **Collision vs Visual Separation** | Simple 2D/3D cylinder & circle-arc collision bounds strictly decoupled from multi-part visual meshes | Pillar collision & melee hit arcs |
| **Telegraph Clarity** | Unmistakable expanding crimson rings + wind-up scale/emissive pulse 0.55s–0.9s before impact | Enemy attack wind-up |
| **Game-Native HUD** | Diegetic obsidian-and-gold bevel panels, custom segmented HP/Resonance pips, full hover/focus/active/disabled states—never default browser widgets | Title, Combat, Relic Draft, Pause |

## 3. Optimized Asset Pipeline
- **Procedural Geometry & Canvas PBR Maps** (`src/game/assets/MeshFactory.ts`, `src/game/assets/TextureFactory.ts`):
  - Shared `BufferGeometry` & `MeshStandardMaterial` pools cached once at engine boot (disposed cleanly on unmount).
  - Generated procedural normal/albedo/emissive tile textures on offscreen `<canvas>` for the astral stone floor and rune pillars—zero external CDN failures and sub-50ms startup.
  - Articulated hierarchical rigs (`Group` pivots for torso, head/visor, weapon arm, blade trail, cape) enabling procedural run tilt, slash swing, wind-up anticipation, and hit-recoil without heavy external `.glb` downloads in Phase 1.
