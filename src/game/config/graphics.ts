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
  },
  medium: {
    quality: "medium",
    resolutionScale: 0.9,
    shadowQuality: "low",
    antialias: true,
    particleDensity: 0.7,
    viewDistance: 105,
    postBloomTint: true,
  },
  high: {
    quality: "high",
    resolutionScale: 1.0,
    shadowQuality: "high",
    antialias: true,
    particleDensity: 1.0,
    viewDistance: 130,
    postBloomTint: true,
  },
  ultra: {
    quality: "ultra",
    resolutionScale: 1.0,
    shadowQuality: "high",
    antialias: true,
    particleDensity: 1.3,
    viewDistance: 150,
    postBloomTint: true,
  },
};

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
