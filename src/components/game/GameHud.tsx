import React from "react";
import { Clock, Coins, Flame, Heart, Pause, Shield, Sparkles, Sword, Wind, Zap } from "lucide-react";
import { GameButton } from "./GameButton";
import { OnScreenControls, type HudActionName } from "./OnScreenControls";
import { RELIC_CATALOG } from "@/game/config/relics";
import { translate, type TranslationKey } from "@/i18n";
import type { GameHudSnapshot, LocaleCode, RelicId } from "@/game/types";

interface GameHudProps {
  hud: GameHudSnapshot;
  locale: LocaleCode;
  onPause: () => void;
  onSkipOnboarding: () => void;
  onControlInput: (control: "up" | "down" | "left" | "right" | "sprint", active: boolean) => void;
  onAction: (action: HudActionName) => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function RelicIcon({ id, className = "w-4 h-4" }: { id: RelicId; className?: string }) {
  const icon = RELIC_CATALOG[id].icon;
  switch (icon) {
    case "sword":
      return <Sword className={className} />;
    case "zap":
      return <Zap className={className} />;
    case "heart":
      return <Heart className={className} />;
    case "clock":
      return <Clock className={className} />;
    case "flame":
      return <Flame className={className} />;
    case "wind":
      return <Wind className={className} />;
  }
}

export function GameHud({
  hud,
  locale,
  onPause,
  onSkipOnboarding,
  onControlInput,
  onAction,
  onHoverSound,
  onClickSound,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const dashReady = hud.dashCooldownRatio <= 0.01;
  const dashFillPct = Math.round((1 - hud.dashCooldownRatio) * 100);

  const onboardingTitleKey: TranslationKey =
    hud.onboardingStep === "move"
      ? "onboarding.move.title"
      : hud.onboardingStep === "strike"
        ? "onboarding.strike.title"
        : "onboarding.perfect_dash.title";

  const onboardingDescKey: TranslationKey =
    hud.onboardingStep === "move"
      ? "onboarding.move.desc"
      : hud.onboardingStep === "strike"
        ? "onboarding.strike.desc"
        : "onboarding.perfect_dash.desc";

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-6"
      data-game-hud="active"
      data-game-hp={hud.playerHp}
      data-game-wave={hud.wave}
      data-game-score={hud.score}
    >
      {/* Screen Hit/Dodge Flash Overlay */}
      {hud.screenFlashColor && hud.screenFlashAlpha > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-75"
          style={{
            backgroundColor: hud.screenFlashColor,
            opacity: hud.screenFlashAlpha,
          }}
        />
      )}

      {/* Projected Floating Damage Numbers */}
      {hud.damageNumbers.length > 0 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" data-game-dmg-layer="true">
          {hud.damageNumbers.map((d) => (
            <span
              key={d.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 font-mono font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
                d.isSuper
                  ? "text-xl sm:text-2xl"
                  : d.isCrit
                    ? "text-lg sm:text-xl"
                    : "text-sm sm:text-base"
              }`}
              style={{
                left: `${d.xPct}%`,
                top: `${d.yPct}%`,
                color: d.color,
              }}
            >
              {d.isHeal ? `+${d.amount}` : d.isCrit ? `${d.amount}!` : d.amount}
            </span>
          ))}
        </div>
      )}

      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-3">
        {/* Top-Left: Integrity, Dash, Resonance, Relics */}
        <div className="pointer-events-auto w-44 max-w-full justify-self-start rounded-sm border border-sky-400/30 bg-slate-950/80 p-2 shadow-lg backdrop-blur-md sm:w-64 sm:p-3">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold tracking-wider text-sky-200 uppercase">
            <span>{translate(locale, "hud.hp")}</span>
            <span className="font-mono text-amber-300">
              {hud.playerHp} / {hud.playerMaxHp}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-xs border border-slate-700 bg-slate-900">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 transition-all duration-100"
              style={{ width: `${hpPct}%` }}
            />
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-3">
            {/* Dash Cooldown */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-300 uppercase">
                <span>{translate(locale, "hud.dash")}</span>
                <span className={dashReady ? "text-cyan-300" : "text-slate-400"}>
                  {dashReady ? translate(locale, "hud.ready") : `${dashFillPct}%`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-xs bg-slate-800">
                <div
                  className={`h-full transition-all duration-75 ${dashReady ? "bg-cyan-400 shadow-[0_0_8px_#22d3ee]" : "bg-sky-700"}`}
                  style={{ width: `${dashFillPct}%` }}
                />
              </div>
            </div>

            {/* Resonance Pips */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-300 uppercase">
                <span>{translate(locale, "hud.resonance")}</span>
                <span className="font-mono text-amber-300">
                  {hud.resonance}/{hud.maxResonance}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: hud.maxResonance }).map((_, i) => {
                  const active = i < hud.resonance;
                  return (
                    <span
                      key={i}
                      className={`h-2.5 flex-1 rounded-xs border transition-all ${
                        active
                          ? "border-amber-200 bg-amber-400 shadow-[0_0_10px_#fbbf24]"
                          : "border-slate-700 bg-slate-900"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {(hud.whirlwindUnlocked || hud.healingUnlocked || hud.doubleJumpUnlocked) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {hud.whirlwindUnlocked && (
                <div className="flex flex-1 items-center justify-between rounded-xs border border-amber-400/30 bg-slate-900/70 px-2 py-1 text-[11px]">
                  <span className="font-semibold text-amber-200">{translate(locale, "hud.spin")}</span>
                  <span className="font-mono text-cyan-300">
                    {hud.whirlwindCooldownRatio <= 0.01
                      ? translate(locale, "hud.ready")
                      : `${Math.round((1 - hud.whirlwindCooldownRatio) * 100)}%`}
                  </span>
                </div>
              )}
              {hud.healingUnlocked && (
                <div className="flex flex-1 items-center justify-between rounded-xs border border-emerald-400/35 bg-slate-900/70 px-2 py-1 text-[11px]">
                  <span className="font-semibold text-emerald-200">{translate(locale, "hud.heal")}</span>
                  <span className="font-mono text-emerald-300">
                    {hud.healingCooldownRatio <= 0.01
                      ? translate(locale, "hud.ready")
                      : `${Math.round((1 - hud.healingCooldownRatio) * 100)}%`}
                  </span>
                </div>
              )}
              {hud.doubleJumpUnlocked && (
                <div className="rounded-xs border border-sky-400/30 bg-slate-900/70 px-2 py-1 text-[10px] font-bold text-sky-200">
                  2x {translate(locale, "touch.jump")}
                </div>
              )}
            </div>
          )}

          {hud.relics.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/90 pt-2">
              <span className="text-[10px] tracking-wider text-slate-400 uppercase">
                {translate(locale, "hud.relics_label")}:
              </span>
              {hud.relics.map((id, idx) => (
                <span
                  key={`${id}-${idx}`}
                  title={translate(locale, `relic.${id}.name` as TranslationKey)}
                  className="inline-flex items-center gap-1 rounded-xs border border-amber-400/35 bg-slate-900 px-1.5 py-0.5 text-[11px] text-amber-200"
                >
                  <RelicIcon id={id} className="h-3 w-3" />
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center: Wave & Boss Bar */}
        <div className="flex flex-col items-center gap-2">
          <div className="rounded-sm border border-amber-400/40 bg-slate-950/85 px-5 py-2 text-center shadow-lg backdrop-blur-md">
            <div className="text-xs font-bold tracking-[0.2em] text-amber-300 uppercase">
              {hud.onboardingActive
                ? translate(locale, "onboarding.title")
                : hud.endlessMode
                  ? translate(locale, "hud.endless_wave", { wave: hud.wave })
                  : translate(locale, "hud.wave_of", { wave: hud.wave, max: hud.maxWaves })}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-300">
              <span>{translate(locale, "hud.enemies", { count: hud.enemiesRemaining })}</span>
              {hud.timeRemainingSec !== null && (
                <span className="font-mono font-bold text-rose-300">
                  • {translate(locale, "hud.time_left", { sec: hud.timeRemainingSec })}
                </span>
              )}
              {hud.collectibleTarget > 0 && (
                <span className="font-mono text-sky-300">
                  •{" "}
                  {translate(locale, "hud.orbs", {
                    count: hud.collectiblesPicked,
                    target: hud.collectibleTarget,
                  })}
                </span>
              )}
              {hud.shrineTarget > 0 && (
                <span className="font-mono text-rose-300">
                  •{" "}
                  {translate(locale, "hud.shrines", {
                    count: hud.shrinesCleared,
                    target: hud.shrineTarget,
                  })}
                </span>
              )}
              {hud.optionalGoalMet && hud.kills > 0 && (
                <span className="font-bold text-emerald-300">
                  • {translate(locale, "hud.bonus_ok")}
                </span>
              )}
            </div>
          </div>

          {hud.isBossWave && hud.bossNameKey && (
            <div className="w-72 max-w-[85vw] rounded-sm border border-rose-500/50 bg-slate-950/90 px-3 py-2 shadow-xl backdrop-blur-md">
              <div className="mb-1 flex items-center justify-between text-xs font-bold tracking-wider text-rose-300 uppercase">
                <span className="flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-rose-400" />
                  {translate(locale, hud.bossNameKey as TranslationKey)}
                </span>
                <span className="font-mono text-rose-200">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-xs bg-slate-900">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 transition-all duration-100"
                  style={{
                    width: `${hud.bossMaxHp > 0 ? Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Live Coins, Score, Combo, FPS, Pause */}
        <div className="pointer-events-auto flex items-start gap-1.5 justify-self-end sm:gap-2.5">
          <div
            className="rounded-sm border border-amber-400/45 bg-slate-950/85 px-2.5 py-1.5 text-end shadow-lg backdrop-blur-md sm:px-3.5 sm:py-2"
            data-game-hud-coins={hud.playerGoldTotal}
          >
            <div className="flex items-center justify-end gap-1 text-[10px] font-bold tracking-wider text-amber-300 uppercase sm:text-[11px]">
              <Coins className="h-3 w-3 text-amber-300 sm:h-3.5 sm:w-3.5" />
              {translate(locale, "currency.gold")}
            </div>
            <div className="font-mono text-sm font-black text-amber-200 sm:text-lg">
              {hud.playerGoldTotal.toLocaleString()}
            </div>
            {hud.runGoldEarned > 0 && (
              <div className="font-mono text-[10px] font-bold text-emerald-300">
                +{hud.runGoldEarned} {translate(locale, "hud.run_coins")}
              </div>
            )}
          </div>

          <div className="rounded-sm border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-end shadow-lg backdrop-blur-md sm:px-4 sm:py-2">
            <div className="text-[11px] tracking-wider text-slate-400 uppercase">
              {translate(locale, "hud.score")}
            </div>
            <div className="font-mono text-lg font-bold text-white">
              {hud.score.toLocaleString()}
            </div>
            <div className="flex items-center justify-end gap-2 text-xs">
              {hud.combo > 1 && (
                <span className="font-bold text-amber-300">
                  {translate(locale, "hud.combo", { combo: hud.combo })}
                </span>
              )}
              <span className="font-mono text-slate-300">
                {translate(locale, "hud.fps", { fps: hud.fps })}
              </span>
              <span className="hidden font-mono text-[10px] text-slate-400 sm:inline">
                1%L:{hud.perf.low1PctFps} • {hud.perf.drawCalls}dc
              </span>
            </div>
          </div>

          <GameButton
            variant="secondary"
            size="sm"
            onClick={onPause}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="pause"
            aria-label={translate(locale, "hud.pause")}
          >
            <Pause className="h-4 w-4" />
            <span className="hidden sm:inline">{translate(locale, "hud.pause")}</span>
          </GameButton>
        </div>
      </div>

      {/* Center Dynamic Banner */}
      {hud.bannerKey && (
        <div className="pointer-events-none mx-auto my-auto text-center">
          <div className="inline-flex items-center gap-2 rounded-sm border border-amber-300/60 bg-slate-950/85 px-6 py-2.5 text-lg font-extrabold tracking-[0.22em] text-amber-300 uppercase shadow-[0_0_30px_rgba(245,158,11,0.35)] backdrop-blur-md sm:text-2xl">
            <Sparkles className="h-5 w-5 text-sky-400" />
            {translate(
              locale,
              hud.bannerKey as TranslationKey,
              hud.bannerWave !== null ? { wave: hud.bannerWave } : undefined,
            )}
          </div>
        </div>
      )}

      {/* Bottom Area: Interaction Prompt + Onboarding Guidance + On-Screen Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          {hud.onboardingActive ? (
            <div
              className="pointer-events-auto max-w-md rounded-sm border border-cyan-400/50 bg-slate-950/90 p-3.5 shadow-[0_0_24px_rgba(34,211,238,0.2)] backdrop-blur-md"
              data-game-onboarding={hud.onboardingStep}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold tracking-widest text-cyan-300 uppercase">
                  {translate(locale, "onboarding.title")}
                </span>
                <GameButton
                  variant="ghost"
                  size="sm"
                  onClick={onSkipOnboarding}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                  data-game-action="skip_onboarding"
                >
                  {translate(locale, "onboarding.skip")}
                </GameButton>
              </div>
              <h3 className="mt-1 text-sm font-bold text-white">
                {translate(locale, onboardingTitleKey)}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                {translate(locale, onboardingDescKey, {
                  progress: hud.onboardingProgress,
                  target: hud.onboardingTarget,
                })}
              </p>
            </div>
          ) : (
            <div />
          )}

          {hud.nearbyInteractableKey && (
            <div
              className="pointer-events-auto mx-auto rounded-sm border border-amber-300 bg-slate-950/95 px-4 py-2 text-xs font-extrabold tracking-wider text-amber-300 uppercase shadow-[0_0_22px_rgba(251,191,36,0.45)]"
              data-game-interact-prompt={hud.nearbyInteractableKey}
            >
              {translate(locale, hud.nearbyInteractableKey as TranslationKey)}
            </div>
          )}

          {hud.subtitles.length > 0 && (
            <div
              className="pointer-events-none mx-auto flex flex-col items-center gap-1"
              data-game-subtitles="active"
            >
              {hud.subtitles.map((s) => (
                <span
                  key={s.id}
                  className="rounded-xs border border-sky-400/45 bg-slate-950/90 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-sky-100 shadow-md"
                >
                  {translate(locale, s.key as TranslationKey)}
                </span>
              ))}
            </div>
          )}
        </div>

        <OnScreenControls
          hud={hud}
          locale={locale}
          onControlInput={onControlInput}
          onAction={onAction}
        />
      </div>
    </div>
  );
}
