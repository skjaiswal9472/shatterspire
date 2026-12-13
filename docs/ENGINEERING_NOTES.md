# SHATTERSPIRE — Engineering Notes & Phase 0 Baseline

- **Branch**: `feat/phase-0-baseline` (branched from `main` @ `1681c9f`)
- **Stack**: Next.js `16.5.1` (App Router + Turbopack), React `19.1.0`, TypeScript `5.8.3`, Three.js `0.176.0`, Tailwind CSS `v4`, Vitest `5.1.2`, ESLint `9` (`eslint-config-next` `16.5.1`)
- **Live URL**: https://shatterspire.vercel.app

---

## 1. Phase 0 Fixes Applied (Build, Lint & CI Repair Only)

No gameplay or visual features were altered in Phase 0. Only broken tooling/CI gates were repaired:

1. **Repaired `npm run lint` (`package.json`, `eslint.config.mjs`, `package-lock.json`)**:
   - Next.js 16 removed `next lint`, causing `npm run lint` to exit with code `1` (`Invalid project directory provided: ...\lint`).
   - Added `eslint@^9` and `eslint-config-next@16.5.1` (`devDependencies`), created flat ESLint config [`eslint.config.mjs`](../eslint.config.mjs), and updated `"lint": "eslint src"` in [`package.json`](../package.json).
   - Fixed the 3 lint errors + 1 warning revealed by ESLint:
     - Moved `localeRef.current` / `profileRef.current` updates out of render into `useEffect` hooks and moved post-mount `localStorage` hydration into an async microtask in [`ShatterspireApp.tsx`](../src/components/game/ShatterspireApp.tsx) (`react-hooks/refs`, `react-hooks/set-state-in-effect`).
     - Removed unused `CharacterId` type import in [`catalog.ts`](../src/game/config/catalog.ts).
2. **Removed Vite CJS/ESM Warning (`vitest.config.mts`)**:
   - Replaced `vitest.config.ts` (`__dirname`) with [`vitest.config.mts`](../vitest.config.mts) using `import.meta.dirname`.
3. **Added Lint Gate & `feat/**` Trigger to CI (`.github/workflows/ci.yml`)**:
   - Added `npm run lint` between Typecheck and Tests and added `"feat/**"` to `on.push.branches`.

---

## 2. Verification & Bundle Baseline (`feat/phase-0-baseline`)

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| Typecheck | `npx tsc --noEmit` | **PASS** (exit `0`) | Clean across all source files |
| Lint | `npm run lint` (`eslint src`) | **PASS** (exit `0`) | 0 errors, 0 warnings |
| Tests | `npm test` (`vitest run`) | **PASS** (`18/18`) | 1 test file (`src/game/__tests__/shatterspire.test.ts`), `2.02s`, 0 warnings |
| Build | `npm run build` (`next build`) | **PASS** (exit `0`) | Next.js `16.5.1` Turbopack; `9/9` static/dynamic routes |

### Client Bundle Size (`.next/static` after `next build`)
- **Total `.next/static`**: **`1366 KB`** (~`1.33 MB`)
- Largest JS chunks: `36d44_quhuywj.js` (`744.5 KB`), `0rv3z29efv-iz.js` (`224.2 KB`), `3l6_9zknbrs9d.js` (`183.5 KB`), `0cz1d0mv5g_q7.js` (`110.0 KB`), `0uyl-6artxdov.js` (`16.5 KB`), `12zzghlqdi8c5.js` (`13.4 KB`), `turbopack-2lihmh2pdnr2x.js` (`10.3 KB`)
- CSS bundle: `0jikihytnax3j.css` (`63.2 KB`)

---

## 3. Load Time & FPS Baseline Across Presets

- **Live Production Load Timing** (`https://shatterspire.vercel.app/`, Desktop `1280×720`):
  - `DOMContentLoaded`: **`1681 ms`**
  - `loadEventEnd`: **`2614 ms`**
- **Active Wave 1 Combat FPS (`http://localhost:3460/` headless Chromium / SwiftShader software WebGL)**:

| Viewport | Preset | HUD Avg FPS | HUD 1% Low FPS | Derived 1%-Low Frame Time (`1000 / 1%L`) | Draw Calls (`dc`) |
| --- | --- | --- | --- | --- | --- |
| Desktop `1280×720` | `low` | `23 FPS` | `15` | `~66.7 ms` | `74` |
| Desktop `1280×720` | `medium` | `23 FPS` | `15` | `~66.7 ms` | `77` |
| Desktop `1280×720` | `high` | `23 FPS` | `10` | `~100.0 ms` | `77` |
| Desktop `1280×720` | `ultra` | `23 FPS` | `15` | `~66.7 ms` | `77` |
| Mobile `390×844` | `low` | `28 FPS` (peak `30`) | Not rendered (`< 640px`) | N/A | Not rendered (`< 640px`) |

> **Measurement Caveat**: Headless Chromium inside this environment runs software WebGL (SwiftShader) and blocks `page.evaluate`, so telemetry (`FPS`, `1%L`, `dc`) was read directly from the live `[data-game-hud="active"]` DOM overlay, and worst 1% frame time is derived from `1000 / low1PctFps` rather than raw JS `requestAnimationFrame` delta sampling.

---

## 4. Known Issues & Regression Guardrails for Phases 2–6

1. **Software WebGL Post-Processing Budget**: In headless Chromium SwiftShader (CPU-emulated WebGL), `UnrealBloomPass` runs at `17–20 FPS` (`medium`/`high`/`ultra`), whereas `low` bypasses `EffectComposer` and runs at `24 FPS` / `67 dc` (`-7 dc` via instanced pillars). Hardware GPUs run the composer pass in sub-millisecond time.
2. **Ephemeral Server Persistence**: `/api/profile`, `/api/runs`, `/api/leaderboard`, `/api/analytics`, and `/api/feedback` write to `/tmp/shatterspire-data` on Vercel Serverless (ephemeral across cold instances; tracked for Phase 5).
3. **Remaining Feature Scope (Phases 2–6)**:
   - Phase 2: Expanded enemy roster (6+ new behaviors + affixes), 3-phase bosses, arena hazards/layouts, Style meter (`D–S`), unique hero actives/passives + 2 heroes.
   - Phase 3: Roguelite Relic System v2 (25+ relics, sets, cursed relics, reroll/banish), mutators, branching map, seeded Daily Challenge, Endless v2.
   - Phase 4: Hero/weapon mastery, 40+ achievements, bestiary, relic codex, economy simulation test.
   - Phase 5: Managed DB adapter + optional cross-device recovery code.
   - Phase 6: Key rebinding, Gamepad API, PWA shell, Playwright smoke suite.

---

## 5. Phase 1 Benchmark Comparison (Graphics & Game Feel)

- **Branch**: `feat/phase-1-graphics-gamefeel`
- **Client Bundle Size (`.next/static`)**: **`1409.6 KB`** (`+43.6 KB` over Phase 0's `1366 KB`)
- **Desktop (`1280×720`, Wave 1 Active Combat, headless Chromium SwiftShader)**:

| Preset | Phase 0 FPS / 1%L / dc | Phase 1 FPS / 1%L / dc | Notes |
| --- | --- | --- | --- |
| `low` | `23 FPS` / `15` / `74 dc` | **`24 FPS` / `15` / `67 dc`** | Post-FX, skyDome & outlines off; instanced pillars saved `7 dc` |
| `medium` | `23 FPS` / `15` / `77 dc` | `20 FPS` / `10` / `1 post dc` | `UnrealBloomPass` + vignette + toon outlines active; composer resets final pass `dc` counter to `1` |
| `high` | `23 FPS` / `10` / `77 dc` | `19 FPS` / `10` / `1 post dc` | Full shadow map + bloom + biome grading + outlines |
| `ultra` | `23 FPS` / `15` / `77 dc` | `17 FPS` / `10` / `1 post dc` | Max shadow/bloom/particles |
| Mobile `low` (`390×844`) | `28 FPS` | `22–24 FPS` | Contact shadows & sword trails active; `0` D-pad overlaps |
