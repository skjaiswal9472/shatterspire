import type { LocaleCode } from "@/game/types";

export type AnalyticsEventName =
  | "session_start"
  | "onboarding_step"
  | "wave_start"
  | "wave_clear"
  | "perfect_dash"
  | "relic_selected"
  | "player_hit"
  | "run_end"
  | "perf_frame_drop"
  | "perf_load"
  | "game_error"
  | "locale_changed";

export interface AnalyticsEvent {
  name: AnalyticsEventName;
  timestamp: string;
  sessionId: string;
  locale: LocaleCode;
  payload: Record<string, string | number | boolean>;
}

/**
 * Failure-safe analytics client. Never throws or blocks gameplay if network/adblockers block /api/analytics.
 */
export class AnalyticsClient {
  private readonly sessionId: string;
  private locale: LocaleCode = "en";
  private readonly history: AnalyticsEvent[] = [];
  private readonly pending: AnalyticsEvent[] = [];
  private flushing = false;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(initialLocale: LocaleCode = "en") {
    this.locale = initialLocale;
    this.sessionId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function"
          ? `sess_${Array.from(crypto.getRandomValues(new Uint8Array(16)))
              .map((b) => b.toString(16).padStart(2, "0"))
              .join("")}`
          : "sess_fallback";
  }

  public setLocale(next: LocaleCode): void {
    if (this.locale === next) return;
    const prev = this.locale;
    this.locale = next;
    this.track("locale_changed", { from: prev, to: next });
  }

  public track(
    name: AnalyticsEventName,
    payload: Record<string, string | number | boolean> = {},
  ): void {
    const evt: AnalyticsEvent = {
      name,
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId,
      locale: this.locale,
      payload,
    };

    this.history.push(evt);
    if (this.history.length > 200) {
      this.history.shift();
    }

    this.pending.push(evt);
    if (this.pending.length > 50) {
      this.pending.shift();
    }

    this.scheduleFlush();
  }

  public getRecentEvents(): AnalyticsEvent[] {
    return [...this.history];
  }

  private scheduleFlush(): void {
    if (typeof window === "undefined") return;
    if (this.flushTimer !== null) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flush();
    }, 800);
  }

  public async flush(): Promise<void> {
    if (typeof fetch === "undefined" || this.flushing || this.pending.length === 0) {
      return;
    }
    this.flushing = true;
    const batch = this.pending.splice(0, this.pending.length);
    try {
      await fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: batch }),
        keepalive: true,
      });
    } catch {
      // Intentionally swallow network/blocker failures so analytics never degrade gameplay.
    } finally {
      this.flushing = false;
    }
  }
}
