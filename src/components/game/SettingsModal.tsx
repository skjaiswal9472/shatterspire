import React from "react";
import { Sparkles } from "lucide-react";
import { GameButton } from "./GameButton";
import { detectRecommendedGraphics, GRAPHICS_PRESETS } from "@/game/config/graphics";
import { LOCALE_LABELS, translate, type TranslationKey } from "@/i18n";
import type {
  AccessibilitySettings,
  GraphicsPreferences,
  GraphicsQuality,
  LocaleCode,
} from "@/game/types";

interface SettingsModalProps {
  locale: LocaleCode;
  graphicsPrefs: GraphicsPreferences;
  accessibility: AccessibilitySettings;
  sfxVolume: number;
  musicVolume: number;
  onChangeLocale: (locale: LocaleCode) => void;
  onChangeGraphicsPrefs: (prefs: GraphicsPreferences) => void;
  onChangeAccessibility: (next: AccessibilitySettings) => void;
  onChangeSfx: (vol: number) => void;
  onChangeMusic: (vol: number) => void;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

const LOCALES: LocaleCode[] = ["en", "es", "ar", "pseudo"];

export function SettingsModal({
  locale,
  graphicsPrefs,
  accessibility,
  sfxVolume,
  musicVolume,
  onChangeLocale,
  onChangeGraphicsPrefs,
  onChangeAccessibility,
  onChangeSfx,
  onChangeMusic,
  onClose,
  onHoverSound,
  onClickSound,
}: SettingsModalProps) {
  const applyPreset = (tier: GraphicsQuality) => {
    onChangeGraphicsPrefs({ ...GRAPHICS_PRESETS[tier] });
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      data-game-modal="settings"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-sm border border-sky-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold tracking-widest text-amber-300 uppercase">
            {translate(locale, "settings.title")}
          </h2>
          <GameButton
            size="sm"
            variant="secondary"
            onClick={() => onChangeGraphicsPrefs(detectRecommendedGraphics())}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="auto_detect_graphics"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {translate(locale, "settings.auto_detect")}
          </GameButton>
        </div>

        <div className="mt-5 space-y-4">
          {/* Graphics Presets */}
          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-300 uppercase">
              {translate(locale, "settings.graphics")}
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(["low", "medium", "high", "ultra"] as const).map((tier) => (
                <GameButton
                  key={tier}
                  size="sm"
                  variant={graphicsPrefs.quality === tier ? "primary" : "ghost"}
                  onClick={() => applyPreset(tier)}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                  data-game-action={`graphics_${tier}`}
                >
                  {translate(locale, `settings.graphics.${tier}`)}
                </GameButton>
              ))}
            </div>
          </div>

          {/* Resolution Scale */}
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300 uppercase">
              <span>{translate(locale, "settings.resolution")}</span>
              <span className="font-mono text-amber-300">
                {Math.round(graphicsPrefs.resolutionScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.0}
              step={0.05}
              value={graphicsPrefs.resolutionScale}
              onChange={(e) =>
                onChangeGraphicsPrefs({
                  ...graphicsPrefs,
                  resolutionScale: Number(e.target.value),
                })
              }
              className="w-full accent-amber-400"
            />
          </div>

          {/* Shadows */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300 uppercase">
              {translate(locale, "settings.shadows")}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["off", "low", "high"] as const).map((sq) => (
                <GameButton
                  key={sq}
                  size="sm"
                  variant={graphicsPrefs.shadowQuality === sq ? "primary" : "ghost"}
                  onClick={() => onChangeGraphicsPrefs({ ...graphicsPrefs, shadowQuality: sq })}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                >
                  {sq}
                </GameButton>
              ))}
            </div>
          </div>

          {/* Particles */}
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300 uppercase">
              <span>{translate(locale, "settings.particles")}</span>
              <span className="font-mono text-sky-300">
                {Math.round(graphicsPrefs.particleDensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.35}
              max={1.3}
              step={0.15}
              value={graphicsPrefs.particleDensity}
              onChange={(e) =>
                onChangeGraphicsPrefs({
                  ...graphicsPrefs,
                  particleDensity: Number(e.target.value),
                })
              }
              className="w-full accent-sky-400"
            />
          </div>

          {/* View Distance */}
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300 uppercase">
              <span>{translate(locale, "settings.view_dist")}</span>
              <span className="font-mono text-sky-300">{graphicsPrefs.viewDistance}m</span>
            </div>
            <input
              type="range"
              min={70}
              max={150}
              step={10}
              value={graphicsPrefs.viewDistance}
              onChange={(e) =>
                onChangeGraphicsPrefs({
                  ...graphicsPrefs,
                  viewDistance: Number(e.target.value),
                })
              }
              className="w-full accent-sky-400"
            />
          </div>

          {/* SFX Volume */}
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300 uppercase">
              <span>{translate(locale, "settings.sfx")}</span>
              <span className="font-mono text-amber-300">{Math.round(sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sfxVolume}
              onChange={(e) => onChangeSfx(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          {/* Music Volume */}
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300 uppercase">
              <span>{translate(locale, "settings.music")}</span>
              <span className="font-mono text-amber-300">{Math.round(musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={musicVolume}
              onChange={(e) => onChangeMusic(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </div>

          {/* Language / Locale */}
          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-300 uppercase">
              {translate(locale, "settings.language")}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {LOCALES.map((loc) => (
                <GameButton
                  key={loc}
                  size="sm"
                  variant={locale === loc ? "primary" : "ghost"}
                  onClick={() => onChangeLocale(loc)}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                  data-game-locale-btn={loc}
                >
                  {LOCALE_LABELS[loc]}
                </GameButton>
              ))}
            </div>
          </div>

          {/* Accessibility & Comfort Controls */}
          <div className="border-t border-slate-800 pt-4">
            <label className="mb-2.5 block text-xs font-bold tracking-wider text-amber-300 uppercase">
              {translate(locale, "settings.accessibility")}
            </label>

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300 uppercase">
                  <span>{translate(locale, "settings.shake")}</span>
                  <span className="font-mono text-amber-300">
                    {Math.round(accessibility.shakeIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={accessibility.shakeIntensity}
                  onChange={(e) =>
                    onChangeAccessibility({
                      ...accessibility,
                      shakeIntensity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-400"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300 uppercase">
                  <span>{translate(locale, "settings.flash")}</span>
                  <span className="font-mono text-sky-300">
                    {Math.round(accessibility.flashIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={accessibility.flashIntensity}
                  onChange={(e) =>
                    onChangeAccessibility({
                      ...accessibility,
                      flashIntensity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-400"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    ["reducedMotion", "settings.reduced_motion"],
                    ["colorblindTelegraphs", "settings.colorblind"],
                    ["audioSubtitles", "settings.subtitles"],
                    ["damageNumbers", "settings.damage_numbers"],
                    ["softLockOn", "settings.soft_lock"],
                  ] as const
                ).map(([field, labelKey]) => {
                  const active = accessibility[field];
                  return (
                    <GameButton
                      key={field}
                      size="sm"
                      variant={active ? "primary" : "ghost"}
                      onClick={() =>
                        onChangeAccessibility({ ...accessibility, [field]: !active })
                      }
                      onHoverSound={onHoverSound}
                      onClickSound={onClickSound}
                      data-game-toggle={field}
                    >
                      {translate(locale, labelKey as TranslationKey)}
                    </GameButton>
                  );
                })}

                <GameButton
                  size="sm"
                  variant={graphicsPrefs.filmGrain ? "primary" : "ghost"}
                  disabled={graphicsPrefs.quality === "low" || accessibility.reducedMotion}
                  onClick={() =>
                    onChangeGraphicsPrefs({
                      ...graphicsPrefs,
                      filmGrain: !graphicsPrefs.filmGrain,
                    })
                  }
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                  data-game-toggle="filmGrain"
                >
                  {translate(locale, "settings.film_grain")}
                </GameButton>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <GameButton
            variant="secondary"
            onClick={onClose}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="close_settings"
          >
            {translate(locale, "settings.close")}
          </GameButton>
        </div>
      </div>
    </div>
  );
}
