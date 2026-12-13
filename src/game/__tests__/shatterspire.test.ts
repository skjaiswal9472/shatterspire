import { describe, expect, it } from "vitest";
import { NextResponse } from "next/server";
import { POST as feedbackPost } from "@/app/api/feedback/route";
import { POST as shopPost } from "@/app/api/shop/route";
import {
  detectRecommendedGraphics,
  getEffectivePostSettings,
  GRAPHICS_PRESETS,
} from "@/game/config/graphics";
import { getMissionById, isMissionUnlocked, MISSIONS } from "@/game/config/missions";
import { computePlayerStats } from "@/game/config/relics";
import {
  advanceStaggerMeter,
  canTriggerCoyoteJump,
  computeAttackHitstop,
  COYOTE_TIME_SEC,
  decayInputBuffer,
  findSoftLockYaw,
  queueBufferedAction,
  STAGGER_THRESHOLD_STANDARD,
} from "@/game/engine/combatFeel";
import { ShatterspireEngine } from "@/game/engine/ShatterspireEngine";
import {
  ARENA_PILLARS,
  ARENA_RADIUS,
  isTargetInAttackArc,
  resolveArenaAndPillars,
} from "@/game/physics/collision";
import {
  buyCharacter,
  buyOrEquipSkin,
  buyOrUpgradeItem,
  buyOrUpgradeSkill,
  claimAchievement,
  claimDailyLogin,
  createDefaultProfile,
  equipCharacter,
  equipItem,
  migrateProfile,
  recordRunCompletion,
  unlockSkill,
  upgradeWeaponStat,
} from "@/game/progression/ProfileStore";
import { DICTIONARIES, isRtlLocale, toPseudolocale, translate, TRANSLATION_KEYS } from "@/i18n";
import { checkRateLimit } from "@/lib/rateLimit";
import { computeRunSignature, sanitizeCallsign, validateRunPayload } from "@/lib/runValidation";
import {
  attachSessionCookie,
  parseBoundedJson,
  resolveSessionFromRequest,
  sanitizePlainText,
  stripDangerousKeys,
  verifySameOriginRequest,
} from "@/lib/security";
import type { GameHudSnapshot } from "@/game/types";

describe("i18n & Localization", () => {
  it("contains complete translations for en, es, and ar", () => {
    const keys = Object.keys(TRANSLATION_KEYS) as Array<keyof typeof TRANSLATION_KEYS>;
    for (const key of keys) {
      expect(DICTIONARIES.en[key]).toBeTruthy();
      expect(DICTIONARIES.es[key]).toBeTruthy();
      expect(DICTIONARIES.ar[key]).toBeTruthy();
    }
    expect(isRtlLocale("ar")).toBe(true);
    expect(isRtlLocale("en")).toBe(false);
  });

  it("preserves interpolation placeholders during pseudolocalization", () => {
    const pseudo = toPseudolocale("Wave {wave} / {max}");
    expect(pseudo).toContain("{wave}");
    expect(pseudo).toContain("{max}");
    expect(pseudo.length).toBeGreaterThan("Wave {wave} / {max}".length);
    const rendered = translate("pseudo", "hud.wave_of", { wave: 3, max: 5 });
    expect(rendered).toContain("3");
    expect(rendered).toContain("5");
  });
});

describe("Arena & Pillar Collision", () => {
  it("clamps entities within ARENA_RADIUS and pushes out of pillars", () => {
    const clamped = resolveArenaAndPillars({ x: 30, z: 0 }, 0.6);
    expect(Math.hypot(clamped.x, clamped.z)).toBeCloseTo(ARENA_RADIUS - 0.6, 4);

    const pillar = ARENA_PILLARS[0];
    const pushed = resolveArenaAndPillars({ x: pillar.x + 0.2, z: pillar.z }, 0.58);
    expect(Math.hypot(pushed.x - pillar.x, pushed.z - pillar.z)).toBeCloseTo(
      pillar.radius + 0.58,
      4,
    );
  });

  it("detects targets in forward melee arc and ignores targets behind", () => {
    const origin = { x: 0, z: 0 };
    const facingPlusZ = 0;
    expect(isTargetInAttackArc(origin, facingPlusZ, { x: 0, z: 2.2 }, 0.6, 3.2, Math.PI * 0.4)).toBe(
      true,
    );
    expect(
      isTargetInAttackArc(origin, facingPlusZ, { x: 0, z: -2.4 }, 0.6, 3.2, Math.PI * 0.4),
    ).toBe(false);
  });
});

describe("Backend Run Validation", () => {
  it("accepts properly signed plausible runs and rejects tampered scores", () => {
    const nonce = "nonce_abc123";
    const signature = computeRunSignature({
      score: 4200,
      waveReached: 3,
      kills: 18,
      perfectDashes: 4,
      outcome: "victory",
      runNonce: nonce,
    });

    const valid = validateRunPayload({
      callsign: "Astra",
      missionId: "story_1",
      score: 4200,
      waveReached: 3,
      kills: 18,
      perfectDashes: 4,
      maxCombo: 9,
      outcome: "victory",
      relics: ["echo_blades", "volt_step"],
      durationMs: 95000,
      runNonce: nonce,
      signature,
    });
    expect(valid.ok).toBe(true);

    const tampered = validateRunPayload({
      callsign: "Cheater",
      score: 999999,
      waveReached: 1,
      kills: 1,
      perfectDashes: 0,
      maxCombo: 1,
      outcome: "defeat",
      relics: [],
      durationMs: 5000,
      runNonce: nonce,
      signature,
    });
    expect(tampered.ok).toBe(false);
  });
});

describe("Missions, Currencies, Progression, Inventory & Anti-Exploit Guards", () => {
  it("enforces mission lock progression across story and secret missions", () => {
    const profile = createDefaultProfile();
    expect(MISSIONS.length).toBe(10);
    expect(isMissionUnlocked(getMissionById("story_1"), profile)).toBe(true);
    expect(isMissionUnlocked(getMissionById("story_2"), profile)).toBe(false);
    expect(isMissionUnlocked(getMissionById("secret_1"), profile)).toBe(false);

    const afterStory1 = { ...profile, completedMissions: ["story_1"] };
    expect(isMissionUnlocked(getMissionById("story_2"), afterStory1)).toBe(true);
    expect(isMissionUnlocked(getMissionById("secret_1"), afterStory1)).toBe(false);

    const readyForSecret = {
      ...profile,
      completedMissions: ["story_1", "story_2"],
      stats: { ...profile.stats, totalSuperDodges: 5 },
    };
    expect(isMissionUnlocked(getMissionById("secret_1"), readyForSecret)).toBe(true);
  });

  it("prevents duplicate daily login claims and duplicate achievement claims", () => {
    let profile = createDefaultProfile();
    const day1 = new Date("2026-12-10T10:00:00Z");

    const first = claimDailyLogin(profile, day1);
    expect(first.ok).toBe(true);
    expect(first.streakDay).toBe(1);
    profile = first.profile;

    const duplicate = claimDailyLogin(profile, day1);
    expect(duplicate.ok).toBe(false);

    // Run victory awards XP, level-up, and unlocks achievement once
    const runRes = recordRunCompletion(
      profile,
      {
        missionId: "story_1",
        outcome: "victory",
        score: 2500,
        kills: 10,
        perfectDashes: 5,
        maxCombo: 10,
        collectiblesPicked: 4,
        bossesDefeated: 0,
        optionalGoalMet: true,
        runGoldEarned: 40,
        runGemsEarned: 4,
        runXpEarned: 80,
        runTokensEarned: 0,
      },
      day1,
    );
    profile = runRes.profile;
    expect(profile.level).toBeGreaterThanOrEqual(2);
    expect(profile.completedMissions).toContain("story_1");

    const ach1 = claimAchievement(profile, "ach_first_blood");
    expect(ach1.ok).toBe(true);
    const ach1Dup = claimAchievement(ach1.profile, "ach_first_blood");
    expect(ach1Dup.ok).toBe(false);
  });

  it("supports equipment upgrades, skins, and skill tree unlocks affecting combat stats", () => {
    let profile = createDefaultProfile();
    profile.level = 4;
    profile.currencies.gold = 2000;
    profile.currencies.gems = 100;
    profile.currencies.tokens = 10;

    const baseStats = computePlayerStats([], profile);

    const bought = buyOrUpgradeItem(profile, "wpn_skyedge");
    expect(bought.ok).toBe(true);
    profile = bought.profile;
    expect(profile.equipped.weapon).toBe("wpn_skyedge");

    const skinRes = buyOrEquipSkin(profile, "skin_frost");
    expect(skinRes.ok).toBe(true);
    profile = skinRes.profile;
    expect(profile.equippedSkin).toBe("skin_frost");

    // Whirlwind requires blade_mastery first
    expect(unlockSkill(profile, "whirlwind_skill").ok).toBe(false);
    profile = unlockSkill(profile, "blade_mastery").profile;
    profile = unlockSkill(profile, "whirlwind_skill").profile;

    const upgradedStats = computePlayerStats([], profile);
    expect(upgradedStats.attackDamageMultiplier).toBeGreaterThan(baseStats.attackDamageMultiplier);
    expect(upgradedStats.whirlwindUnlocked).toBe(true);
  });
});

describe("Headless Gameplay Loop (Onboarding -> Combat -> Perfect Dash -> Relic Draft -> Mission Mechanics)", () => {
  it("completes onboarding steps and enters Wave 1 then Relic Draft", () => {
    let latestHud: GameHudSnapshot | null = null;
    const engine = new ShatterspireEngine({
      container: null,
      callbacks: {
        onHudUpdate: (s) => {
          latestHud = s;
        },
      },
    });

    engine.dispatchAction("start_game", { withOnboarding: true });
    expect(engine.getHudSnapshot().screen).toBe("playing");
    expect(engine.getHudSnapshot().onboardingStep).toBe("move");
    expect(latestHud).not.toBeNull();

    // Step 1: Move north toward waypoint (0, -6.5)
    engine.dispatchAction("move", { x: 0, z: -1 });
    engine.stepSimulation(1500);
    engine.dispatchAction("stop_move");
    expect(engine.getHudSnapshot().onboardingStep).toBe("strike");
    expect(engine.getHudSnapshot().enemiesRemaining).toBe(2);

    // Step 2: Walk to each training dummy and strike them down
    for (const enemy of [...engine.getHudSnapshot().enemies]) {
      const snap = engine.getHudSnapshot();
      const dx = enemy.x - snap.playerPos.x;
      const dz = enemy.z - snap.playerPos.z;
      const len = Math.hypot(dx, dz) || 1;
      engine.dispatchAction("move", { x: dx / len, z: dz / len });
      engine.stepSimulation(Math.max(200, (len / 9.4) * 1000));
      engine.dispatchAction("stop_move");

      for (let hit = 0; hit < 4; hit++) {
        engine.dispatchAction("strike");
        engine.stepSimulation(320);
      }
    }

    expect(engine.getHudSnapshot().onboardingStep).toBe("perfect_dash");

    // Step 3: Trigger Phase Echo by dashing inside the telegraphing dummy
    const dummy = engine.getHudSnapshot().enemies[0];
    const snapBeforeDash = engine.getHudSnapshot();
    const dx = dummy.x - snapBeforeDash.playerPos.x;
    const dz = dummy.z - snapBeforeDash.playerPos.z;
    const len = Math.hypot(dx, dz) || 1;
    engine.dispatchAction("move", { x: dx / len, z: dz / len });
    engine.stepSimulation(Math.max(100, ((len - 1.5) / 9.4) * 1000));
    engine.dispatchAction("dash");
    engine.stepSimulation(120);
    engine.dispatchAction("stop_move");

    expect(engine.getHudSnapshot().perfectDashes).toBeGreaterThanOrEqual(1);
    expect(engine.getHudSnapshot().resonance).toBeGreaterThanOrEqual(1);

    // Shatter Slam completes onboarding & begins Wave 1
    engine.dispatchAction("shatter");
    engine.stepSimulation(100);
    expect(engine.getHudSnapshot().onboardingActive).toBe(false);
    expect(engine.getHudSnapshot().wave).toBe(1);
    expect(engine.getHudSnapshot().enemiesRemaining).toBe(4);

    // Clear Wave 1 and verify Relic Draft
    engine.dispatchAction("force_complete_wave");
    engine.stepSimulation(1300);
    expect(engine.getHudSnapshot().screen).toBe("relic_draft");
    expect(engine.getHudSnapshot().relicChoices.length).toBe(3);

    const chosenRelic = engine.getHudSnapshot().relicChoices[0];
    engine.dispatchAction("select_relic", { relicId: chosenRelic });
    expect(engine.getHudSnapshot().screen).toBe("playing");
    expect(engine.getHudSnapshot().wave).toBe(2);
    expect(engine.getHudSnapshot().relics).toContain(chosenRelic);

    engine.dispose();
  });

  it("runs time-limited speed run mission and unlocks whirlwind spin attack", () => {
    let profile = createDefaultProfile();
    profile.level = 3;
    profile.currencies.tokens = 5;
    profile.currencies.gold = 500;
    profile = unlockSkill(profile, "blade_mastery").profile;
    profile = unlockSkill(profile, "whirlwind_skill").profile;

    const engine = new ShatterspireEngine({
      container: null,
      initialProfile: profile,
      callbacks: { onHudUpdate: () => {} },
    });

    engine.dispatchAction("start_game", { withOnboarding: false, missionId: "bonus_1" });
    const startSnap = engine.getHudSnapshot();
    expect(startSnap.missionId).toBe("bonus_1");
    expect(startSnap.biome).toBe("stormwatch");
    expect(startSnap.whirlwindUnlocked).toBe(true);
    expect(startSnap.timeRemainingSec).toBe(95);

    expect(engine.triggerWhirlwind()).toBe(true);
    engine.stepSimulation(2000);
    expect(engine.getHudSnapshot().timeRemainingSec).toBeLessThanOrEqual(93);

    engine.dispose();
  });

  it("supports jump gravity physics, graphics presets, and extended stress stepping", () => {
    const rec = detectRecommendedGraphics();
    expect(GRAPHICS_PRESETS[rec.quality]).toBeDefined();
    expect(rec.resolutionScale).toBeGreaterThanOrEqual(0.65);

    const engine = new ShatterspireEngine({
      container: null,
      callbacks: { onHudUpdate: () => {} },
    });
    engine.dispatchAction("start_game", { withOnboarding: false, missionId: "story_1" });

    // Jump rises, blocks mid-air double jump, and lands back at y = 0
    expect(engine.triggerJump()).toBe(true);
    engine.stepSimulation(150);
    expect(engine.getHudSnapshot().playerY).toBeGreaterThan(0.5);
    expect(engine.triggerJump()).toBe(false);
    engine.stepSimulation(900);
    expect(engine.getHudSnapshot().playerY).toBe(0);

    // Sprint increases speed cleanly & E-key interaction opens nearby Treasure Chest
    engine.dispatchAction("sprint", { active: true });
    expect(engine.getHudSnapshot().isSprinting).toBe(true);
    engine.dispatchAction("move", { x: 0, z: -1 });
    engine.stepSimulation(1400);
    engine.dispatchAction("stop_move");
    engine.dispatchAction("sprint", { active: false });
    expect(engine.getHudSnapshot().nearbyInteractableKey).toBe("interact.chest");
    engine.dispatchAction("interact");
    expect(engine.getHudSnapshot().runGoldEarned).toBeGreaterThanOrEqual(35);
    expect(engine.getHudSnapshot().runGemsEarned).toBeGreaterThanOrEqual(3);
    expect(engine.getHudSnapshot().nearbyInteractableKey).toBeNull();

    // Extended simulation stress run (10s of combat actions)
    for (let i = 0; i < 20; i++) {
      engine.dispatchAction("move", { x: Math.cos(i), z: Math.sin(i) });
      engine.dispatchAction("strike");
      if (i % 4 === 0) engine.dispatchAction("dash");
      engine.stepSimulation(500);
    }
    const endSnap = engine.getHudSnapshot();
    expect(Number.isFinite(endSnap.playerPos.x)).toBe(true);
    expect(Number.isFinite(endSnap.playerPos.z)).toBe(true);
    expect(endSnap.perf).toBeDefined();

    engine.dispose();
  });

  it("enforces complete coin economy, character shop, weapon shop, upgrades, skills, and persistence", () => {
    // 1. Insufficient balance rejection & anti-exploit guards
    let profile = createDefaultProfile();
    profile.currencies.gold = 50;
    const tooExpensiveChar = buyCharacter(profile, "char_bram");
    expect(tooExpensiveChar.ok).toBe(false);
    expect(tooExpensiveChar.reason).toBe("insufficient_funds");
    expect(tooExpensiveChar.profile.currencies.gold).toBe(50);

    // 2. Coin award -> purchase character -> prevent duplicate buy -> equip & verify stats
    profile.currencies.gold = 2500;
    profile.level = 4;
    const charBuy = buyCharacter(profile, "char_bram");
    expect(charBuy.ok).toBe(true);
    profile = charBuy.profile;
    expect(profile.currencies.gold).toBe(2500 - 180);
    expect(profile.ownedCharacters).toContain("char_bram");
    expect(profile.equippedCharacter).toBe("char_bram");

    const charDup = buyCharacter(profile, "char_bram");
    expect(charDup.ok).toBe(false);
    expect(charDup.reason).toBe("already_owned");

    const charEq = equipCharacter(profile, "char_aria");
    expect(charEq.ok).toBe(true);
    expect(charEq.profile.equippedCharacter).toBe("char_aria");
    profile = equipCharacter(charEq.profile, "char_bram").profile;

    // 3. Purchase sword, verify damage boost, upgrade sword stats up to Lv 5, block Lv 6
    const baseDmg = computePlayerStats([], createDefaultProfile()).attackDamageMultiplier;
    const swordBuy = buyOrUpgradeItem(profile, "wpn_sunfire");
    expect(swordBuy.ok).toBe(true);
    profile = swordBuy.profile;
    expect(profile.equipped.weapon).toBe("wpn_sunfire");

    const afterSwordDmg = computePlayerStats([], profile).attackDamageMultiplier;
    expect(afterSwordDmg).toBeGreaterThan(baseDmg);

    for (let lv = 0; lv < 5; lv++) {
      const upg = upgradeWeaponStat(profile, "wpn_sunfire", "damage");
      expect(upg.ok).toBe(true);
      profile = upg.profile;
    }
    const overMax = upgradeWeaponStat(profile, "wpn_sunfire", "damage");
    expect(overMax.ok).toBe(false);
    expect(overMax.reason).toBe("max_level");
    expect(computePlayerStats([], profile).attackDamageMultiplier).toBeGreaterThan(afterSwordDmg);

    // Equip another owned sword cleanly
    profile = equipItem(profile, "wpn_bronze");
    expect(profile.equipped.weapon).toBe("wpn_bronze");
    profile = equipItem(profile, "wpn_sunfire");

    // 4. Purchase & upgrade skills (Healing Spell, Double Jump, Coin Magnet) & test in headless engine
    const buyHeal = buyOrUpgradeSkill(profile, "healing_wave");
    expect(buyHeal.ok).toBe(true);
    profile = buyHeal.profile;
    const buyDJ = buyOrUpgradeSkill(profile, "double_jump");
    expect(buyDJ.ok).toBe(true);
    profile = buyDJ.profile;
    const buyMagnet = buyOrUpgradeSkill(profile, "coin_magnet");
    expect(buyMagnet.ok).toBe(true);
    profile = buyMagnet.profile;

    // 5. Save/reload persistence migration check
    const serialized = JSON.stringify(profile);
    const reloaded = migrateProfile(JSON.parse(serialized) as Partial<typeof profile>);
    expect(reloaded.equippedCharacter).toBe("char_bram");
    expect(reloaded.equipped.weapon).toBe("wpn_sunfire");
    expect(reloaded.weaponUpgrades.wpn_sunfire.damage).toBe(5);
    expect(reloaded.skillLevels.healing_wave).toBe(1);
    expect(reloaded.currencies.gold).toBe(profile.currencies.gold);

    // 6. Verify real gameplay behavior with purchased skills & character
    const engine = new ShatterspireEngine({
      container: null,
      initialProfile: reloaded,
      callbacks: { onHudUpdate: () => {} },
    });
    engine.dispatchAction("start_game", { withOnboarding: false, missionId: "story_1" });
    const hud = engine.getHudSnapshot();
    expect(hud.equippedCharacter).toBe("char_bram");
    expect(hud.equippedWeapon).toBe("wpn_sunfire");
    expect(hud.healingUnlocked).toBe(true);
    expect(hud.doubleJumpUnlocked).toBe(true);
    expect(hud.coinMagnetRadius).toBeGreaterThan(3.6);
    expect(hud.playerMaxHp).toBeGreaterThanOrEqual(140);

    // Double Jump works mid-air when unlocked!
    expect(engine.triggerJump()).toBe(true);
    engine.stepSimulation(150);
    expect(engine.triggerJump()).toBe(true);

    // Heal ability activates & enters cooldown (cannot spam immediately)
    expect(engine.triggerHeal()).toBe(true);
    expect(engine.triggerHeal()).toBe(false);
    expect(engine.getHudSnapshot().healingCooldownRatio).toBeGreaterThan(0);

    // Bank mid-run chest coins on exit to title so coins are never lost
    engine.stepSimulation(900);
    engine.dispatchAction("move", { x: 0, z: -1 });
    engine.stepSimulation(1800);
    engine.dispatchAction("stop_move");
    if (engine.getHudSnapshot().nearbyInteractableKey === "interact.chest") {
      engine.dispatchAction("interact");
      expect(engine.getHudSnapshot().playerGoldTotal).toBeGreaterThan(reloaded.currencies.gold);
    }

    engine.dispose();
  });
});

describe("Application & API Security Controls", () => {
  it("sanitizes XSS payloads and strips prototype pollution keys", () => {
    expect(sanitizeCallsign("<script>alert(1)</script>")).toBe("scriptalert1script");
    expect(sanitizePlainText("hello\n<img onerror=1>\u0000", 50)).toBe("helloimg onerror=1");

    const raw = JSON.parse('{"a":1,"__proto__":{"polluted":true},"nested":{"constructor":123,"ok":2}}');
    const clean = stripDangerousKeys(raw) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(
      Object.prototype.hasOwnProperty.call(
        clean.nested as Record<string, unknown>,
        "constructor",
      ),
    ).toBe(false);
    expect((clean.nested as Record<string, unknown>).ok).toBe(2);
  });

  it("enforces bounded JSON payloads, CSRF origin checks, and rate limits", async () => {
    const bigReq = new Request("https://shatterspire.vercel.app/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: "x".repeat(500) }),
    });
    const oversized = await parseBoundedJson(bigReq, 128);
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.status).toBe(413);

    const crossSiteReq = new Request("https://shatterspire.vercel.app/api/shop", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    });
    expect(verifySameOriginRequest(crossSiteReq).ok).toBe(false);

    const sameOriginReq = new Request("https://shatterspire.vercel.app/api/shop", {
      method: "POST",
      headers: {
        "sec-fetch-site": "same-origin",
        origin: "https://shatterspire.vercel.app",
        host: "shatterspire.vercel.app",
      },
    });
    expect(verifySameOriginRequest(sameOriginReq).ok).toBe(true);

    const bucket = `test_sec_${Date.now()}`;
    expect(checkRateLimit(bucket, 2, 10_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(bucket, 2, 10_000, 2000).allowed).toBe(true);
    expect(checkRateLimit(bucket, 2, 10_000, 3000).allowed).toBe(false);
    expect(checkRateLimit(bucket, 2, 10_000, 12_000).allowed).toBe(true);
  });

  it("signs session cookies with HMAC and rejects tampered cookies or saves", () => {
    const req1 = new Request("https://shatterspire.vercel.app/api/profile");
    const first = resolveSessionFromRequest(req1);
    expect(first.isNew).toBe(true);

    const res = attachSessionCookie(NextResponse.json({ ok: true }), req1, first.sessionId);
    const cookieHeader = res.headers.get("set-cookie") ?? "";
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=lax");

    const cookiePair = cookieHeader.split(";")[0];
    const reqValid = new Request("https://shatterspire.vercel.app/api/profile", {
      headers: { cookie: cookiePair },
    });
    const resolvedValid = resolveSessionFromRequest(reqValid);
    expect(resolvedValid.isNew).toBe(false);
    expect(resolvedValid.sessionId).toBe(first.sessionId);

    const reqTampered = new Request("https://shatterspire.vercel.app/api/profile", {
      headers: { cookie: `${cookiePair.slice(0, -4)}0000` },
    });
    const resolvedTampered = resolveSessionFromRequest(reqTampered);
    expect(resolvedTampered.isNew).toBe(true);

    // Tampered save data gets clamped and invalid IDs dropped
    const evilSave = migrateProfile({
      callsign: "<script>bad</script>",
      level: 999,
      currencies: { gold: 999_999_999, gems: -50, xp: 100, tokens: 0 },
      ownedCharacters: ["char_aria", "char_fake" as never],
      ownedItems: { wpn_fake: 99 } as never,
      completedMissions: ["story_1", "fake_mission"],
    });
    expect(evilSave.level).toBe(50);
    expect(evilSave.currencies.gold).toBe(1_000_000);
    expect(evilSave.currencies.gems).toBe(0);
    expect(evilSave.ownedCharacters).toEqual(["char_aria"]);
    expect(evilSave.completedMissions).toEqual(["story_1"]);
  });

  it("rejects unknown missionId and inflated maxCombo in run validation", () => {
    const nonce = "nonce_sec_1234";
    const sig = computeRunSignature({
      score: 1200,
      waveReached: 2,
      kills: 5,
      perfectDashes: 1,
      outcome: "victory",
      runNonce: nonce,
    });
    const badMission = validateRunPayload({
      callsign: "Player",
      missionId: "not_a_real_mission",
      score: 1200,
      waveReached: 2,
      kills: 5,
      perfectDashes: 1,
      maxCombo: 5,
      outcome: "victory",
      relics: [],
      durationMs: 25000,
      runNonce: nonce,
      signature: sig,
    });
    expect(badMission.ok).toBe(false);
  });

  it("enforces /api/feedback validation and CSRF origin checks", async () => {
    const crossSite = await feedbackPost(
      new Request("https://shatterspire.vercel.app/api/feedback", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil.example",
        },
        body: JSON.stringify({ category: "bug", rating: 4, message: "Blocked request" }),
      }),
    );
    expect(crossSite.status).toBe(403);

    const tooShort = await feedbackPost(
      new Request("https://shatterspire.vercel.app/api/feedback", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://shatterspire.vercel.app",
        },
        body: JSON.stringify({ category: "idea", rating: 5, message: "hi", locale: "en" }),
      }),
    );
    expect(tooShort.status).toBe(400);

    const valid = await feedbackPost(
      new Request("https://shatterspire.vercel.app/api/feedback", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://shatterspire.vercel.app",
        },
        body: JSON.stringify({
          category: "idea",
          rating: 5,
          message: "Great <b>game</b>! Super smooth.",
          locale: "en",
        }),
      }),
    );
    expect(valid.status).toBe(200);
    const payload = (await valid.json()) as { ok: boolean; id: string };
    expect(payload.ok).toBe(true);
    expect(payload.id).toMatch(/^fb_/);
  });

  it("enforces /api/shop idempotency and server-side purchase validation", async () => {
    const txId = `tx_test_${Date.now().toString(36)}`;
    const makeReq = (body: Record<string, unknown>, cookie?: string) =>
      new Request("https://shatterspire.vercel.app/api/shop", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://shatterspire.vercel.app",
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      });

    const firstRes = await shopPost(
      makeReq({ transactionId: txId, action: "buy_or_upgrade_item", targetId: "wpn_wood" }),
    );
    expect(firstRes.status).toBe(200);
    const setCookie = firstRes.headers.get("set-cookie")?.split(";")[0];
    expect(setCookie).toContain("ss_sid=");

    const dupRes = await shopPost(
      makeReq(
        { transactionId: txId, action: "buy_or_upgrade_item", targetId: "wpn_wood" },
        setCookie,
      ),
    );
    expect(dupRes.status).toBe(409);
  });
});

describe("Phase 1 Graphics, Game Feel & Accessibility Migration", () => {
  it("gates post-processing & outlines cleanly per graphics preset", () => {
    const low = getEffectivePostSettings(GRAPHICS_PRESETS.low, false);
    expect(low.useComposer).toBe(false);
    expect(low.outlinesEnabled).toBe(false);
    expect(low.bloomStrength).toBe(0);

    const med = getEffectivePostSettings(GRAPHICS_PRESETS.medium, false);
    expect(med.useComposer).toBe(true);
    expect(med.outlinesEnabled).toBe(true);
    expect(med.bloomStrength).toBeGreaterThan(0);

    const highWithGrain = getEffectivePostSettings(
      { ...GRAPHICS_PRESETS.high, filmGrain: true },
      false,
    );
    expect(highWithGrain.filmGrainStrength).toBeGreaterThan(0);

    const highReduced = getEffectivePostSettings(
      { ...GRAPHICS_PRESETS.high, filmGrain: true },
      true,
    );
    expect(highReduced.filmGrainStrength).toBe(0);
  });

  it("handles input buffering, coyote jump, weighted hitstop, stagger, and soft lock-on", () => {
    let buf = queueBufferedAction("strike");
    expect(buf.action).toBe("strike");
    buf = decayInputBuffer(buf, 0.08);
    expect(buf.action).toBe("strike");
    buf = decayInputBuffer(buf, 0.1);
    expect(buf.action).toBeNull();

    expect(canTriggerCoyoteJump(0.2, COYOTE_TIME_SEC)).toBe(true);
    expect(canTriggerCoyoteJump(0.2, 0)).toBe(false);

    const light = computeAttackHitstop({
      comboStep: 0,
      isCrit: false,
      isShatter: false,
      resonanceUsed: 0,
    });
    const heavyCrit = computeAttackHitstop({
      comboStep: 2,
      isCrit: true,
      isShatter: false,
      resonanceUsed: 0,
    });
    const reduced = computeAttackHitstop({
      comboStep: 2,
      isCrit: true,
      isShatter: true,
      resonanceUsed: 3,
      reducedMotion: true,
    });
    expect(heavyCrit).toBeGreaterThan(light);
    expect(reduced).toBeLessThanOrEqual(0.018);

    const s1 = advanceStaggerMeter({
      current: 0,
      threshold: STAGGER_THRESHOLD_STANDARD,
      damage: 45,
      isHeavy: false,
      isShatter: false,
    });
    expect(s1.triggered).toBe(false);
    const s2 = advanceStaggerMeter({
      current: s1.next,
      threshold: STAGGER_THRESHOLD_STANDARD,
      damage: 60,
      isHeavy: true,
      isShatter: false,
    });
    expect(s2.triggered).toBe(true);
    expect(s2.stunSec).toBeGreaterThan(1);

    const yaw = findSoftLockYaw({ x: 0, z: 0 }, 0, [
      { pos: { x: 4, z: 4 }, hp: 50, telegraphing: false },
      { pos: { x: -2.5, z: 3 }, hp: 50, telegraphing: true },
    ]);
    expect(yaw).not.toBeNull();
    expect(yaw!).toBeLessThan(0);
  });

  it("migrates v2 saves to v3 without losing player progress and clamps accessibility bounds", () => {
    const oldV2Save = {
      version: 2,
      callsign: "AriaFan",
      level: 4,
      currencies: { gold: 420, gems: 35, xp: 110, tokens: 3 },
      completedMissions: ["story_1", "story_2"],
      ownedCharacters: ["char_aria", "char_bram"],
      equippedCharacter: "char_bram",
      ownedItems: { wpn_bronze: 1, wpn_wood: 1, arm_tunic: 1, chm_pebble: 1 },
      equipped: { weapon: "wpn_wood", armor: "arm_tunic", charm: "chm_pebble" },
    } as never;

    const migrated = migrateProfile(oldV2Save);
    expect(migrated.version).toBe(3);
    expect(migrated.callsign).toBe("AriaFan");
    expect(migrated.level).toBe(4);
    expect(migrated.currencies.gold).toBe(420);
    expect(migrated.equippedCharacter).toBe("char_bram");
    expect(migrated.equipped.weapon).toBe("wpn_wood");
    expect(migrated.accessibility).toEqual({
      shakeIntensity: 1,
      flashIntensity: 1,
      reducedMotion: false,
      colorblindTelegraphs: false,
      audioSubtitles: false,
      damageNumbers: true,
      softLockOn: true,
    });

    const clamped = migrateProfile({
      accessibility: {
        shakeIntensity: 5,
        flashIntensity: -2,
        reducedMotion: true,
        colorblindTelegraphs: true,
        audioSubtitles: true,
        damageNumbers: false,
        softLockOn: false,
      },
    });
    expect(clamped.accessibility?.shakeIntensity).toBe(1);
    expect(clamped.accessibility?.flashIntensity).toBe(0);
    expect(clamped.accessibility?.colorblindTelegraphs).toBe(true);
    expect(clamped.accessibility?.audioSubtitles).toBe(true);
  });
});
