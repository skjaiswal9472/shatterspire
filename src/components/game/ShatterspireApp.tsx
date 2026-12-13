"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  Backpack,
  Compass,
  Gift,
  GraduationCap,
  MessageSquarePlus,
  Settings,
  ShoppingBag,
  Swords,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { AchievementsModal } from "./AchievementsModal";
import { CurrencyBar } from "./CurrencyBar";
import { EndRunModal } from "./EndRunModal";
import { FeedbackModal } from "./FeedbackModal";
import { GameButton } from "./GameButton";
import { GameHud } from "./GameHud";
import { InventoryModal } from "./InventoryModal";
import { LeaderboardModal } from "./LeaderboardModal";
import { MissionSelectModal } from "./MissionSelectModal";
import { ProfileModal } from "./ProfileModal";
import { ProgressionModal } from "./ProgressionModal";
import { RelicDraftModal } from "./RelicDraftModal";
import { RewardsModal } from "./RewardsModal";
import { SettingsModal } from "./SettingsModal";
import { ShopModal } from "./ShopModal";
import { getMissionById } from "@/game/config/missions";
import {
  GRAPHICS_PRESETS,
  loadGraphicsPrefs,
  saveGraphicsPrefs,
} from "@/game/config/graphics";
import { ShatterspireEngine } from "@/game/engine/ShatterspireEngine";
import {
  addCoinsToProfile,
  buyCharacter,
  buyOrEquipSkin,
  buyOrUpgradeItem,
  buyOrUpgradeSkill,
  canClaimDailyLogin,
  claimAchievement,
  claimDailyLogin,
  createDefaultProfile,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  equipCharacter,
  equipItem,
  loadLocalProfile,
  migrateProfile,
  normalizeAccessibilitySettings,
  recordRunCompletion,
  saveLocalProfile,
  upgradeWeaponStat,
} from "@/game/progression/ProfileStore";
import { isRtlLocale, translate, type TranslationKey } from "@/i18n";
import type {
  AccessibilitySettings,
  CharacterId,
  GameHudSnapshot,
  GraphicsPreferences,
  HubModalState,
  LocaleCode,
  MissionReward,
  PlayerProfile,
  SkillId,
  WeaponUpgradeTrack,
} from "@/game/types";

declare global {
  interface Window {
    __GAME_AUTOMATION__?: {
      getState: () => GameHudSnapshot & { locale: LocaleCode; profile: PlayerProfile };
      dispatchAction: (action: string, payload?: Record<string, unknown>) => GameHudSnapshot;
      stepSimulation: (ms: number) => GameHudSnapshot;
      setLocale: (locale: LocaleCode) => void;
      getEventLog: () => unknown[];
    };
  }
}

const INITIAL_HUD: GameHudSnapshot = {
  screen: "title",
  missionId: "story_1",
  biome: "sunspire",
  weather: "sun_dust",
  wave: 0,
  maxWaves: 3,
  endlessMode: false,
  isBossWave: false,
  bossNameKey: null,
  bossHp: 0,
  bossMaxHp: 0,
  playerHp: 100,
  playerMaxHp: 100,
  isSprinting: false,
  nearbyInteractableKey: null,
  dashCooldownRatio: 0,
  whirlwindCooldownRatio: 0,
  whirlwindUnlocked: false,
  healingCooldownRatio: 0,
  healingUnlocked: false,
  doubleJumpUnlocked: false,
  coinMagnetRadius: 3.6,
  equippedCharacter: "char_aria",
  equippedWeapon: "wpn_bronze",
  playerGoldTotal: 100,
  critHits: 0,
  lastCritTimestamp: 0,
  resonance: 0,
  maxResonance: 3,
  combo: 0,
  maxCombo: 0,
  score: 0,
  kills: 0,
  perfectDashes: 0,
  collectiblesPicked: 0,
  collectibleTarget: 0,
  shrinesCleared: 0,
  shrineTarget: 0,
  timeRemainingSec: null,
  optionalGoalMet: false,
  runGoldEarned: 0,
  runGemsEarned: 0,
  runXpEarned: 0,
  runTokensEarned: 0,
  relics: [],
  relicChoices: [],
  enemiesRemaining: 0,
  onboardingStep: "complete",
  onboardingProgress: 0,
  onboardingTarget: 1,
  onboardingActive: false,
  bannerKey: null,
  bannerWave: null,
  toastTextKey: null,
  fps: 60,
  perf: {
    avgFps: 60,
    low1PctFps: 60,
    avgFrameMs: 16.6,
    drawCalls: 0,
    geometries: 0,
    textures: 0,
    pooledSparksActive: 0,
  },
  elapsedMs: 0,
  playerPos: { x: 0, z: 5.5 },
  playerY: 0,
  activeInputs: {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
  },
  enemies: [],
  collectibles: [],
  damageNumbers: [],
  subtitles: [],
  screenFlashColor: null,
  screenFlashAlpha: 0,
  accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
  lastHitTimestamp: 0,
  lastPerfectDashTimestamp: 0,
  runNonce: "init",
};

export function ShatterspireApp() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShatterspireEngine | null>(null);

  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [profile, setProfile] = useState<PlayerProfile>(() => createDefaultProfile());
  const [locale, setLocale] = useState<LocaleCode>("en");
  const [graphicsPrefs, setGraphicsPrefs] = useState<GraphicsPreferences>(() => ({
    ...GRAPHICS_PRESETS.high,
  }));
  const [sfxVolume, setSfxVolume] = useState(0.65);
  const [musicVolume, setMusicVolume] = useState(0.35);
  const [hubModal, setHubModal] = useState<HubModalState>("none");
  const [lastRewards, setLastRewards] = useState<MissionReward | null>(null);
  const [leveledUpTo, setLeveledUpTo] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [arenaReady, setArenaReady] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const localeRef = useRef(locale);
  const profileRef = useRef(profile);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const persistProfile = useCallback((next: PlayerProfile, syncToServer = true) => {
    setProfile(next);
    profileRef.current = next;
    saveLocalProfile(next);
    engineRef.current?.setProfile(next);
    if (syncToServer && typeof fetch !== "undefined") {
      void fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: next }),
      }).catch(() => {});
    }
  }, []);

  const syncShopTransaction = useCallback(
    (next: PlayerProfile, payload: Record<string, unknown>) => {
      persistProfile(next, false);
      if (typeof fetch === "undefined") return;
      const transactionId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function"
            ? `tx_${Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, "0")).join("")}`
            : `tx_${Date.now().toString(36)}_fallback`;
      void fetch("/api/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactionId, ...payload }),
      }).catch(() => {});
    },
    [persistProfile],
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Hydrate local profile & graphics prefs asynchronously post-mount, then reconcile with server profile if newer
    const local = loadLocalProfile();
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const prefs = loadGraphicsPrefs();
      setGraphicsPrefs(prefs);
      engineRef.current?.setGraphicsPreferences(prefs);

      setProfile(local);
      profileRef.current = local;
      engineRef.current?.setProfile(local);
    });

    fetch("/api/profile")
      .then((r) => r.json())
      .then((data: { profile?: Partial<PlayerProfile> | null }) => {
        if (cancelled || !data?.profile) return;
        const remote = migrateProfile(data.profile);
        if (
          remote.stats.totalRuns >= local.stats.totalRuns &&
          remote.currencies.gold + remote.level * 1000 >=
            local.currencies.gold + local.level * 1000
        ) {
          setProfile(remote);
          profileRef.current = remote;
          saveLocalProfile(remote);
          engineRef.current?.setProfile(remote);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new ShatterspireEngine({
      container: mountRef.current,
      callbacks: {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onRunFinished: (snapshot, outcome) => {
          const prevProfile = profileRef.current;
          const bossKilled =
            outcome === "victory" && Boolean(getMissionById(snapshot.missionId).bossArchetype)
              ? 1
              : 0;
          const result = recordRunCompletion(prevProfile, {
            missionId: snapshot.missionId,
            outcome,
            score: snapshot.score,
            kills: snapshot.kills,
            perfectDashes: snapshot.perfectDashes,
            maxCombo: snapshot.maxCombo,
            collectiblesPicked: snapshot.collectiblesPicked,
            bossesDefeated: bossKilled,
            optionalGoalMet: snapshot.optionalGoalMet,
            runGoldEarned: snapshot.runGoldEarned,
            runGemsEarned: snapshot.runGemsEarned,
            runXpEarned: snapshot.runXpEarned,
            runTokensEarned: snapshot.runTokensEarned,
          });
          setLastRewards(result.totalAwarded);
          setLeveledUpTo(result.leveledUp ? result.profile.level : null);
          if (result.leveledUp) {
            engine.sound.playLevelUp();
          }
          persistProfile(result.profile);
        },
        onBankMidRunCoins: (gold, gems, xp) => {
          const updated = addCoinsToProfile(profileRef.current, gold, gems, xp);
          persistProfile(updated);
        },
        onReady: () => {
          setArenaReady(true);
        },
        onError: () => {
          setWebglError(true);
          setArenaReady(true);
        },
      },
      initialGraphicsPrefs: graphicsPrefs,
      initialLocale: locale,
      initialProfile: profileRef.current,
    });
    engineRef.current = engine;

    window.__GAME_AUTOMATION__ = {
      getState: () => ({
        ...engine.getHudSnapshot(),
        locale: localeRef.current,
        profile: profileRef.current,
      }),
      dispatchAction: (action, payload) => engine.dispatchAction(action, payload),
      stepSimulation: (ms) => engine.stepSimulation(ms),
      setLocale: (next) => {
        setLocale(next);
        engine.analytics.setLocale(next);
      },
      getEventLog: () => engine.analytics.getRecentEvents(),
    };

    const fallbackTimer = setTimeout(() => setArenaReady(true), 1200);

    const nav = performance.getEntriesByType?.("navigation")?.[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (nav) {
      engine.analytics.track("perf_load", {
        domMs: Math.round(nav.domContentLoadedEventEnd),
        quality: graphicsPrefs.quality,
      });
    }

    const onWindowError = (evt: ErrorEvent) => {
      engine.analytics.track("game_error", {
        message: String(evt.message || "runtime_error").slice(0, 100),
      });
    };
    window.addEventListener("error", onWindowError);

    return () => {
      clearTimeout(fallbackTimer);
      window.removeEventListener("error", onWindowError);
      delete window.__GAME_AUTOMATION__;
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartMission = useCallback(
    (missionId: string, withOnboarding = false) => {
      setHubModal("none");
      setLastRewards(null);
      setLeveledUpTo(null);
      const next = { ...profileRef.current, activeMissionId: missionId };
      persistProfile(next);
      engineRef.current?.startNewRun(withOnboarding, missionId);
    },
    [persistProfile],
  );

  const handleChangeLocale = useCallback((next: LocaleCode) => {
    setLocale(next);
    engineRef.current?.analytics.setLocale(next);
  }, []);

  const handleChangeGraphicsPrefs = useCallback((next: GraphicsPreferences) => {
    setGraphicsPrefs(next);
    saveGraphicsPrefs(next);
    engineRef.current?.setGraphicsPreferences(next);
  }, []);

  const handleChangeAccessibility = useCallback(
    (next: AccessibilitySettings) => {
      const clean = normalizeAccessibilitySettings(next);
      persistProfile({ ...profileRef.current, accessibility: clean });
    },
    [persistProfile],
  );

  const handleSfx = useCallback(
    (vol: number) => {
      setSfxVolume(vol);
      engineRef.current?.sound.setVolumes(vol, musicVolume);
    },
    [musicVolume],
  );

  const handleMusic = useCallback(
    (vol: number) => {
      setMusicVolume(vol);
      engineRef.current?.sound.setVolumes(sfxVolume, vol);
    },
    [sfxVolume],
  );

  const hoverSound = useCallback(() => {
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiHover();
  }, []);

  const clickSound = useCallback(() => {
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
  }, []);

  const handleClaimDaily = useCallback(() => {
    const res = claimDailyLogin(profileRef.current);
    if (!res.ok) return;
    engineRef.current?.sound.playReward();
    syncShopTransaction(res.profile, { action: "claim_daily" });
    if (res.reward) {
      showToast(`+${res.reward.gold} Gold, +${res.reward.gems} Gems!`);
    }
  }, [syncShopTransaction, showToast]);

  const handleBuyOrUpgradeItem = useCallback(
    (itemId: string) => {
      const res = buyOrUpgradeItem(profileRef.current, itemId);
      if (!res.ok) return;
      engineRef.current?.sound.playReward();
      syncShopTransaction(res.profile, { action: "buy_or_upgrade_item", targetId: itemId });
    },
    [syncShopTransaction],
  );

  const handleEquipItem = useCallback(
    (itemId: string) => {
      const next = equipItem(profileRef.current, itemId);
      syncShopTransaction(next, { action: "equip_item", targetId: itemId });
    },
    [syncShopTransaction],
  );

  const handleBuyOrEquipSkin = useCallback(
    (skinId: string) => {
      const res = buyOrEquipSkin(profileRef.current, skinId);
      if (!res.ok) return;
      engineRef.current?.sound.playReward();
      syncShopTransaction(res.profile, { action: "buy_or_equip_skin", targetId: skinId });
    },
    [syncShopTransaction],
  );

  const handleBuyOrUpgradeSkill = useCallback(
    (skillId: SkillId) => {
      const res = buyOrUpgradeSkill(profileRef.current, skillId);
      if (!res.ok) {
        if (res.reason === "insufficient_funds") {
          showToast(translate(localeRef.current, "shop.insufficient_toast"));
        }
        return;
      }
      engineRef.current?.sound.playLevelUp();
      syncShopTransaction(res.profile, { action: "buy_or_upgrade_skill", targetId: skillId });
      showToast(translate(localeRef.current, "shop.purchased_toast"));
    },
    [syncShopTransaction, showToast],
  );

  const handleBuyCharacter = useCallback(
    (charId: CharacterId) => {
      const res = buyCharacter(profileRef.current, charId);
      if (!res.ok) {
        if (res.reason === "insufficient_funds") {
          showToast(translate(localeRef.current, "shop.insufficient_toast"));
        }
        return;
      }
      engineRef.current?.sound.playReward();
      syncShopTransaction(res.profile, { action: "buy_character", targetId: charId });
      showToast(translate(localeRef.current, "shop.purchased_toast"));
    },
    [syncShopTransaction, showToast],
  );

  const handleEquipCharacter = useCallback(
    (charId: CharacterId) => {
      const res = equipCharacter(profileRef.current, charId);
      if (!res.ok) return;
      engineRef.current?.sound.playUiClick();
      syncShopTransaction(res.profile, { action: "equip_character", targetId: charId });
    },
    [syncShopTransaction],
  );

  const handleUpgradeWeaponStat = useCallback(
    (weaponId: string, track: WeaponUpgradeTrack) => {
      const res = upgradeWeaponStat(profileRef.current, weaponId, track);
      if (!res.ok) {
        if (res.reason === "insufficient_funds") {
          showToast(translate(localeRef.current, "shop.insufficient_toast"));
        }
        return;
      }
      engineRef.current?.sound.playReward();
      syncShopTransaction(res.profile, {
        action: "upgrade_weapon_stat",
        targetId: weaponId,
        track,
      });
      showToast(translate(localeRef.current, "shop.upgraded_toast"));
    },
    [syncShopTransaction, showToast],
  );

  const handleClaimAchievement = useCallback(
    (achId: string) => {
      const res = claimAchievement(profileRef.current, achId);
      if (!res.ok) return;
      engineRef.current?.sound.playAchievement();
      syncShopTransaction(res.profile, { action: "claim_achievement", targetId: achId });
      showToast(translate(localeRef.current, "common.claimed"));
    },
    [syncShopTransaction, showToast],
  );

  // Close any open hub modal cleanly with Escape key without bubbling to arena pause/resume
  useEffect(() => {
    if (hubModal === "none") return;
    const onModalEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setHubModal("none");
      }
    };
    window.addEventListener("keydown", onModalEscape, { capture: true });
    return () => window.removeEventListener("keydown", onModalEscape, { capture: true });
  }, [hubModal]);

  const dailyReady = canClaimDailyLogin(profile);
  const activeMission = getMissionById(profile.activeMissionId);

  return (
    <div
      dir={isRtlLocale(locale) ? "rtl" : "ltr"}
      lang={locale === "pseudo" ? "en" : locale}
      className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 select-none"
      data-game-screen={hud.screen}
      data-game-locale={locale}
    >
      {/* 3D WebGL Arena Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Arena Initialization Loading Indicator */}
      {!arenaReady && (
        <div
          className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm"
          data-game-loading="arena"
        >
          <div className="rounded-sm border border-sky-400/40 bg-slate-900/95 px-6 py-4 text-center shadow-2xl">
            <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
            <p className="text-xs font-bold tracking-widest text-sky-200 uppercase">
              {translate(locale, "loading.arena")}
            </p>
          </div>
        </div>
      )}

      {/* Graceful WebGL Fallback Notice */}
      {webglError && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-sm border border-rose-400/50 bg-slate-950/95 px-4 py-2 text-xs text-rose-200">
          {translate(locale, "loading.webgl_fallback")}
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-sm border border-amber-300 bg-slate-950/95 px-5 py-2 text-sm font-bold text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.4)]">
          {toastMsg}
        </div>
      )}

      {/* Title Screen / AAA Hub */}
      {hud.screen === "title" && (
        <div
          className="absolute inset-0 z-10 flex flex-col justify-between bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/80 p-4 sm:p-6"
          data-game-modal="title"
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CurrencyBar profile={profile} locale={locale} />
            <div className="flex flex-wrap gap-2">
              <GameButton
                size="sm"
                variant="secondary"
                onClick={() => setHubModal("leaderboard")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_leaderboard"
              >
                <Trophy className="h-4 w-4" />
                {translate(locale, "menu.leaderboard")}
              </GameButton>
              <GameButton
                size="sm"
                variant="ghost"
                onClick={() => setHubModal("feedback")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_feedback"
              >
                <MessageSquarePlus className="h-4 w-4 text-sky-300" />
                {translate(locale, "menu.feedback")}
              </GameButton>
              <GameButton
                size="sm"
                variant="ghost"
                onClick={() => setHubModal("settings")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_settings"
              >
                <Settings className="h-4 w-4" />
                {translate(locale, "menu.settings")}
              </GameButton>
            </div>
          </div>

          {/* Center Hero Title Card */}
          <div className="mx-auto my-auto w-full max-w-2xl rounded-sm border border-amber-400/35 bg-slate-950/80 p-6 text-center shadow-[0_0_60px_rgba(2,132,199,0.22)] backdrop-blur-md sm:p-8">
            <div className="mx-auto mb-2.5 inline-flex items-center gap-2 rounded-xs border border-sky-400/40 bg-sky-950/60 px-3 py-1 text-xs font-bold tracking-[0.2em] text-sky-300 uppercase">
              <Swords className="h-3.5 w-3.5 text-amber-300" />
              {translate(locale, "game.subtitle")}
            </div>
            <h1 className="bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 bg-clip-text px-1 text-3xl font-black tracking-[0.06em] text-transparent uppercase sm:px-2 sm:text-5xl sm:tracking-[0.1em]">
              {translate(locale, "game.title")}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {translate(locale, "game.tagline")}
            </p>

            <div className="mt-5 inline-block rounded-xs border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs text-sky-200">
              {translate(locale, `missions.${activeMission.id}.title` as TranslationKey)}
            </div>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <GameButton
                size="lg"
                variant="primary"
                onClick={() =>
                  engineRef.current?.startNewRun(
                    profile.stats.totalRuns === 0,
                    profile.activeMissionId,
                  )
                }
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="start_game"
              >
                {translate(locale, "menu.play")}
              </GameButton>
              <GameButton
                size="lg"
                variant="secondary"
                onClick={() => setHubModal("shop")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_shop"
              >
                <ShoppingBag className="h-4 w-4 text-amber-300" />
                {translate(locale, "menu.shop")}
              </GameButton>
              <GameButton
                size="lg"
                variant="secondary"
                onClick={() => setHubModal("missions")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_missions"
              >
                <Compass className="h-4 w-4" />
                {translate(locale, "menu.missions")}
              </GameButton>
            </div>

            {/* Hub Feature Dock */}
            <div className="mt-5 flex flex-wrap justify-center gap-2 border-t border-slate-800 pt-4">
              <GameButton
                size="sm"
                variant={dailyReady ? "primary" : "secondary"}
                onClick={() => setHubModal("rewards")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_rewards"
              >
                <Gift className="h-3.5 w-3.5" />
                {translate(locale, "menu.rewards")}
              </GameButton>
              <GameButton
                size="sm"
                variant="secondary"
                onClick={() => setHubModal("inventory")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_inventory"
              >
                <Backpack className="h-3.5 w-3.5" />
                {translate(locale, "menu.inventory")}
              </GameButton>
              <GameButton
                size="sm"
                variant="secondary"
                onClick={() => setHubModal("progression")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_progression"
              >
                <Zap className="h-3.5 w-3.5" />
                {translate(locale, "menu.progression")}
              </GameButton>
              <GameButton
                size="sm"
                variant="secondary"
                onClick={() => setHubModal("achievements")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_achievements"
              >
                <Award className="h-3.5 w-3.5" />
                {translate(locale, "menu.achievements")}
              </GameButton>
              <GameButton
                size="sm"
                variant="ghost"
                onClick={() => engineRef.current?.startNewRun(true, "story_1")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="replay_tutorial"
              >
                <GraduationCap className="h-3.5 w-3.5 text-cyan-300" />
                {translate(locale, "menu.tutorial")}
              </GameButton>
              <GameButton
                size="sm"
                variant="ghost"
                onClick={() => setHubModal("profile")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_profile"
              >
                <User className="h-3.5 w-3.5" />
                {translate(locale, "menu.profile")}
              </GameButton>
            </div>

            <div className="mt-4 text-xs text-slate-400">
              {translate(locale, "menu.controls_hint")}
            </div>
          </div>

          <div />
        </div>
      )}

      {/* Active In-Game HUD */}
      {hud.screen === "playing" && (
        <GameHud
          hud={hud}
          locale={locale}
          onPause={() => engineRef.current?.pauseGame()}
          onSkipOnboarding={() => engineRef.current?.skipOnboarding()}
          onControlInput={(ctrl, active) => engineRef.current?.setControlInput(ctrl, active)}
          onAction={(action) => {
            if (action === "jump") engineRef.current?.triggerJump();
            if (action === "strike") engineRef.current?.triggerStrike();
            if (action === "interact") engineRef.current?.triggerInteract();
            if (action === "shatter") engineRef.current?.triggerShatter();
            if (action === "dash") engineRef.current?.triggerDash();
            if (action === "whirlwind") engineRef.current?.triggerWhirlwind();
            if (action === "heal") engineRef.current?.triggerHeal();
          }}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {/* Pause Overlay */}
      {hud.screen === "paused" && hubModal === "none" && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
          data-game-modal="paused"
        >
          <div className="w-full max-w-sm rounded-sm border border-sky-400/40 bg-slate-950/95 p-6 text-center shadow-2xl">
            <h2 className="text-2xl font-black tracking-widest text-amber-300 uppercase">
              {translate(locale, "hud.pause")}
            </h2>
            <div className="mt-6 flex flex-col gap-3">
              <GameButton
                variant="primary"
                onClick={() => engineRef.current?.resumeGame()}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="resume"
              >
                {translate(locale, "menu.continue")}
              </GameButton>
              <GameButton
                variant="secondary"
                onClick={() => setHubModal("shop")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_shop"
              >
                <ShoppingBag className="h-4 w-4 text-amber-300" />
                {translate(locale, "menu.shop")}
              </GameButton>
              <GameButton
                variant="secondary"
                onClick={() => setHubModal("feedback")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_feedback"
              >
                <MessageSquarePlus className="h-4 w-4 text-sky-300" />
                {translate(locale, "menu.feedback")}
              </GameButton>
              <GameButton
                variant="secondary"
                onClick={() => setHubModal("settings")}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="open_settings"
              >
                {translate(locale, "menu.settings")}
              </GameButton>
              <GameButton
                variant="ghost"
                onClick={() => engineRef.current?.startNewRun(false, profile.activeMissionId)}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="restart_run"
              >
                {translate(locale, "menu.restart")}
              </GameButton>
              <GameButton
                variant="danger"
                onClick={() => engineRef.current?.returnToTitle()}
                onHoverSound={hoverSound}
                onClickSound={clickSound}
                data-game-action="back_title"
              >
                {translate(locale, "menu.back_title")}
              </GameButton>
            </div>
          </div>
        </div>
      )}

      {/* Relic Draft */}
      {hud.screen === "relic_draft" && (
        <RelicDraftModal
          choices={hud.relicChoices}
          locale={locale}
          onSelect={(id) => engineRef.current?.selectRelic(id)}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {/* Victory / Defeat */}
      {(hud.screen === "victory" || hud.screen === "defeat") && hubModal === "none" && (
        <EndRunModal
          hud={hud}
          locale={locale}
          rewardsAwarded={lastRewards}
          leveledUpTo={leveledUpTo}
          defaultCallsign={profile.callsign}
          onRestart={() => engineRef.current?.startNewRun(false, hud.missionId)}
          onContinueEndless={() => engineRef.current?.continueEndless()}
          onOpenLeaderboard={() => setHubModal("leaderboard")}
          onBackTitle={() => engineRef.current?.returnToTitle()}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {/* Hub Modals */}
      {hubModal === "missions" && (
        <MissionSelectModal
          profile={profile}
          locale={locale}
          onStartMission={(id) => handleStartMission(id, false)}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "inventory" && (
        <InventoryModal
          profile={profile}
          locale={locale}
          onBuyOrUpgradeItem={handleBuyOrUpgradeItem}
          onEquipItem={handleEquipItem}
          onBuyOrEquipSkin={handleBuyOrEquipSkin}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "progression" && (
        <ProgressionModal
          profile={profile}
          locale={locale}
          onUnlockSkill={handleBuyOrUpgradeSkill}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "shop" && (
        <ShopModal
          profile={profile}
          locale={locale}
          onBuyCharacter={handleBuyCharacter}
          onEquipCharacter={handleEquipCharacter}
          onBuyItem={handleBuyOrUpgradeItem}
          onEquipItem={handleEquipItem}
          onUpgradeWeaponStat={handleUpgradeWeaponStat}
          onBuyOrUpgradeSkill={handleBuyOrUpgradeSkill}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "rewards" && (
        <RewardsModal
          profile={profile}
          locale={locale}
          onClaimDaily={handleClaimDaily}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "achievements" && (
        <AchievementsModal
          profile={profile}
          locale={locale}
          onClaimAchievement={handleClaimAchievement}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "profile" && (
        <ProfileModal
          profile={profile}
          locale={locale}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "settings" && (
        <SettingsModal
          locale={locale}
          graphicsPrefs={graphicsPrefs}
          accessibility={normalizeAccessibilitySettings(profile.accessibility)}
          sfxVolume={sfxVolume}
          musicVolume={musicVolume}
          onChangeLocale={handleChangeLocale}
          onChangeGraphicsPrefs={handleChangeGraphicsPrefs}
          onChangeAccessibility={handleChangeAccessibility}
          onChangeSfx={handleSfx}
          onChangeMusic={handleMusic}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "leaderboard" && (
        <LeaderboardModal
          locale={locale}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}

      {hubModal === "feedback" && (
        <FeedbackModal
          locale={locale}
          onClose={() => setHubModal("none")}
          onHoverSound={hoverSound}
          onClickSound={clickSound}
        />
      )}
    </div>
  );
}
