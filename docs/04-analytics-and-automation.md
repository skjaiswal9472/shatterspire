# Analytics Taxonomy & Remote Game Automation

## 1. Language-Independent Analytics Taxonomy
All event names are snake_case English identifiers; `locale` is attached solely as privacy-safe context. Transport (`AnalyticsClient.ts`) uses non-blocking `fetch` with a capped local queue and never throws or stalls gameplay if offline or blocked.

- `session_start` `{ locale, graphicsProfile, viewport }`
- `onboarding_step` `{ stepId, action: "started" | "completed" | "skipped", durationMs }`
- `wave_start` `{ wave, isBoss }`
- `wave_clear` `{ wave, durationMs, hpRemaining, comboMax }`
- `perfect_dash` `{ wave, enemyArchetype, resonanceCharges }`
- `relic_selected` `{ wave, relicId }`
- `player_hit` `{ wave, damage, sourceArchetype, hpAfter }`
- `run_end` `{ outcome: "victory" | "defeat" | "abandoned", waveReached, score, kills, durationMs }`
- `perf_frame_drop` `{ avgFps, minFps, wave }`
- `locale_changed` `{ from, to }`

## 2. Remote Game Automation Interface (`window.__GAME_AUTOMATION__`)
Exposed for AI agents, Chrome DevTools inspection, and automated E2E/CI test suites:
- `getState()`: Returns complete semantic snapshot (screen, wave, player HP/pos/dash/resonance, enemy count/positions/telegraphs, onboarding step, active locale, FPS).
- `dispatchAction(action, payload)`: Semantic actions (`start_game`, `skip_onboarding`, `move`, `strike`, `dash`, `shatter`, `select_relic`, `pause`, `resume`, `set_locale`, `set_graphics`).
- `stepSimulation(ms)`: Deterministic simulation advance for headless/CI verification.
- `getEventLog()`: Recent game + analytics events for assertions.
- Plus semantic `data-game-*` attributes on all HUD & menu DOM elements (`data-game-screen`, `data-game-action`, `data-game-hp`, `data-game-wave`, etc.).
