# SHATTERSPIRE — Phase 1 Game Design Document

## 1. High Concept
**Shatterspire** is a third-person 3D arena action roguelite built with Three.js and Next.js. You pilot the **Vanguard**, an astral sentinel armed with a kinetic phase-blade, fighting escalating waves of corrupted constructs atop a suspended obsidian spire.

## 2. Core Pillars
- **Player Fantasy**: High-skill kinetic blade dancer who turns lethal enemy attacks into explosive counter-momentum.
- **Goal**: Clear 5 escalating waves—culminating in the **Spire Warden** boss—while chaining combos and drafting synergistic Relics (with an Endless Surge option after Wave 5).
- **Pressure**:
  - Multi-archetype threats (aggressive **Skitter Rushers**, ranged **Arc Weavers**, heavy **Obsidian Crushers**) creating overlapping danger zones.
  - Hard arena edge (void ring) and solid astral pillars requiring spatial awareness.
  - Dash cooldown (1.15s) prevents mindless dodge-spam unless earned via skill.
- **Defining Twist — Kinetic Resonance (Perfect Dash)**:
  - Dashing *through* an active enemy attack telegraph right before impact triggers a **Phase Echo**:
    1. Brief 55ms kinetic hitstop + cyan shockwave flare.
    2. Instant Dash cooldown refund.
    3. Grants **+1 Resonance Charge** (up to 3).
    4. Next Heavy / Shatter Strike (`Right Click` / `K` / `E`) consumes Resonance to unleash an amplified radial astral blast.

## 3. Core Gameplay Loop
1. **Engage & Read**: Third-person angled camera tracks the Vanguard; enemies telegraph strikes with expanding crimson ground rings and emissive wind-up poses.
2. **Move, Strike, & Dash**:
   - `WASD` / Arrow Keys: Responsive 8-way planar locomotion with acceleration damping & procedural lean.
   - `Left Click` / `J`: 3-hit directional arc blade combo (slashes alternate left/right/spin).
   - `Space` / `Shift`: Invulnerability Dash (i-frames) with ghost trail.
   - `Right Click` / `K` / `E`: Shatter Slam (radius AoE, bonus damage & knockback per Resonance charge).
3. **Relic Draft (Between Waves)**: Choose 1 of 3 tactical Relics:
   - **Echo Blades**: +25% basic strike damage & wider slash arc.
   - **Volt Step**: Dashing leaves a lightning shockwave dealing 18 damage on contact.
   - **Siphon Core**: Kills restore +6 HP (and +12 on Perfect Dash kills).
   - **Chrono Edge**: Reduces Dash cooldown by 25% and extends i-frame window.
   - **Titan Breaker**: +40% Shatter Slam radius & +35% heavy damage.
   - **Astral Surge**: +15% Move Speed and +20% Attack Speed.
4. **Escalate / Victory / Defeat**: Server-validated score submission to the persistent Next.js leaderboard, run breakdown, and instant rematch.

## 4. Onboarding Integration (Step 9)
Playable **Trial Phase (Wave 0)** inside the live arena before Wave 1:
- **Beat 1 (Move)**: Reach the luminous Waypoint Ring (`WASD` / Arrows).
- **Beat 2 (Strike)**: Shatter 2 Training Constructs (`Left Click` / `J`).
- **Beat 3 (Perfect Dash & Shatter)**: Dash (`Space`/`Shift`) through the dummy's red telegraph to earn Resonance, then trigger Shatter Slam (`Right Click`/`K`/`E`).
- Includes an immediate **Skip Onboarding** control and adaptive auto-completion if the player executes mechanics early.
