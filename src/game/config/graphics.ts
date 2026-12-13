import type { GraphicsPreferences, GraphicsQuality } from "@/game/types";

const GRAPHICS_STORAGE_KEY = "shatterspire_graphics_v1";

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPreferences> = {
  low: {
    quality: "low",
    resolutionScale: 0.75,
    shadowQuality: "off",
    antialias: false,
    particleDensity: 0.35,
    viewDistance: 80,
    postBloomTint: false,
    bloomEnabled: false,
    toonOutlines: false,
    vignetteGrade: false,
    filmGrain: false,
  },
  medium: {
    quality: "medium",
    resolutionScale: 0.9,
    shadowQuality: "low",
    antialias: true,
    particleDensity: 0.7,
    viewDistance: 105,
    postBloomTint: true,
    bloomEnabled: true,
    toonOutlines: true,
    vignetteGrade: true,
    filmGrain: false,
  },
  high: {
    quality: "high",
    resolutionScale: 1.0,
    shadowQuality: "high",
    antialias: true,
    particleDensity: 1.0,
    viewDistance: 130,
    postBloomTint: true,
    bloomEnabled: true,
    toonOutlines: true,
    vignetteGrade: true,
    filmGrain: false,
  },
  ultra: {
    quality: "ultra",
    resolutionScale: 1.0,
    shadowQuality: "high",
    antialias: true,
    particleDensity: 1.3,
    viewDistance: 150,
    postBloomTint: true,
    bloomEnabled: true,
    toonOutlines: true,
    vignetteGrade: true,
    filmGrain: false,
  },
};

export function getEffectivePostSettings(
  prefs: GraphicsPreferences,
  reducedMotion = false,
): {
  useComposer: boolean;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  vignetteStrength: number;
  filmGrainStrength: number;
  outlinesEnabled: boolean;
} {
  if (prefs.quality === "low") {
    return {
      useComposer: false,
      bloomStrength: 0,
      bloomRadius: 0,
      bloomThreshold: 1,
      vignetteStrength: 0,
      filmGrainStrength: 0,
      outlinesEnabled: false,
    };
  }
  const bloomOn = prefs.bloomEnabled !== false && prefs.postBloomTint;
  const vignetteOn = prefs.vignetteGrade !== false;
  const grainOn = Boolean(prefs.filmGrain) && !reducedMotion;
  const useComposer = bloomOn || vignetteOn || grainOn;

  const isMedium = prefs.quality === "medium";
  return {
    useComposer,
    bloomStrength: bloomOn ? (isMedium ? 0.24 : prefs.quality === "ultra" ? 0.48 : 0.36) : 0,
    bloomRadius: isMedium ? 0.32 : 0.45,
    bloomThreshold: isMedium ? 0.88 : 0.8,
    vignetteStrength: vignetteOn ? (isMedium ? 0.22 : 0.32) : 0,
    filmGrainStrength: grainOn ? (prefs.quality === "ultra" ? 0.055 : 0.04) : 0,
    outlinesEnabled: prefs.toonOutlines !== false,
  };
}

export function detectRecommendedGraphics(): GraphicsPreferences {
  if (typeof window === "undefined") {
    return { ...GRAPHICS_PRESETS.high };
  }
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4;
  const isTouch = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;

  if (cores <= 2 || mem <= 2) {
    return { ...GRAPHICS_PRESETS.low };
  }
  if (isTouch || cores <= 4 || mem <= 4) {
    return { ...GRAPHICS_PRESETS.medium };
  }
  if (cores >= 8 && mem >= 8) {
    return { ...GRAPHICS_PRESETS.ultra };
  }
  return { ...GRAPHICS_PRESETS.high };
}

export function loadGraphicsPrefs(): GraphicsPreferences {
  if (typeof window === "undefined") return { ...GRAPHICS_PRESETS.high };
  try {
    const raw = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (!raw) return detectRecommendedGraphics();
    const parsed = JSON.parse(raw) as Partial<GraphicsPreferences>;
    const tier: GraphicsQuality =
      parsed.quality === "low" ||
      parsed.quality === "medium" ||
      parsed.quality === "high" ||
      parsed.quality === "ultra"
        ? parsed.quality
        : "high";
    return { ...GRAPHICS_PRESETS[tier], ...parsed, quality: tier };
  } catch {
    return detectRecommendedGraphics();
  }
}

export function saveGraphicsPrefs(prefs: GraphicsPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}
