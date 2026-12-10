import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  getClientIdentifier,
  parseBoundedJson,
  resolveSessionFromRequest,
  sanitizePlainText,
  verifySameOriginRequest,
} from "@/lib/security";
import { appendAnalyticsEvents } from "@/lib/storage";
import type { AnalyticsEvent, AnalyticsEventName } from "@/game/analytics/AnalyticsClient";
import type { LocaleCode } from "@/game/types";

const MAX_ANALYTICS_BYTES = 16 * 1024;
const VALID_EVENTS = new Set<AnalyticsEventName>([
  "session_start",
  "onboarding_step",
  "wave_start",
  "wave_clear",
  "perfect_dash",
  "relic_selected",
  "player_hit",
  "run_end",
  "perf_frame_drop",
  "perf_load",
  "game_error",
  "locale_changed",
]);
const VALID_LOCALES = new Set<LocaleCode>(["en", "es", "ar", "pseudo"]);

function sanitizePayload(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string | number | boolean> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 12);
  for (const [k, v] of entries) {
    const cleanKey = sanitizePlainText(k, 32);
    if (!cleanKey) continue;
    if (typeof v === "boolean") out[cleanKey] = v;
    else if (typeof v === "number" && Number.isFinite(v)) out[cleanKey] = v;
    else if (typeof v === "string") out[cleanKey] = sanitizePlainText(v, 120);
  }
  return out;
}

export async function POST(req: Request) {
  const csrf = verifySameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const { sessionId } = resolveSessionFromRequest(req);
  const rl = checkRateLimit(`analytics:${getClientIdentifier(req, sessionId)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const parsed = await parseBoundedJson<{ events?: AnalyticsEvent[] }>(req, MAX_ANALYTICS_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  const events = Array.isArray(parsed.data?.events) ? parsed.data.events.slice(0, 50) : [];
  const valid: AnalyticsEvent[] = [];
  for (const e of events) {
    if (!e || typeof e !== "object") continue;
    if (!VALID_EVENTS.has(e.name)) continue;
    const ts = sanitizePlainText(e.timestamp, 40);
    if (!ts) continue;
    valid.push({
      name: e.name,
      timestamp: ts,
      sessionId: sanitizePlainText(e.sessionId, 64) || sessionId,
      locale: VALID_LOCALES.has(e.locale) ? e.locale : "en",
      payload: sanitizePayload(e.payload),
    });
  }

  await appendAnalyticsEvents(valid);
  return NextResponse.json({ ok: true, accepted: valid.length });
}
