import { NextResponse } from "next/server";
import { migrateProfile } from "@/game/progression/ProfileStore";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  attachSessionCookie,
  getClientIdentifier,
  parseBoundedJson,
  resolveSessionFromRequest,
  verifySameOriginRequest,
} from "@/lib/security";
import { readServerProfile, writeServerProfile } from "@/lib/storage";
import type { PlayerProfile } from "@/game/types";

const MAX_PROFILE_BYTES = 32 * 1024;

export async function GET(req: Request) {
  const { sessionId, isNew } = resolveSessionFromRequest(req);
  const rl = checkRateLimit(`profile:get:${getClientIdentifier(req, sessionId)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const saved = await readServerProfile(sessionId);
  const res = NextResponse.json({ profile: saved ? migrateProfile(saved) : null });
  if (isNew) {
    attachSessionCookie(res, req, sessionId);
  }
  return res;
}

export async function POST(req: Request) {
  const csrf = verifySameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const { sessionId, isNew } = resolveSessionFromRequest(req);
  const rl = checkRateLimit(`profile:post:${getClientIdentifier(req, sessionId)}`, 45, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const parsed = await parseBoundedJson<{ profile?: Partial<PlayerProfile> }>(req, MAX_PROFILE_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  if (!parsed.data?.profile || typeof parsed.data.profile !== "object") {
    return NextResponse.json({ ok: false, error: "missing_profile" }, { status: 400 });
  }

  const incomingCurrencies = parsed.data.profile.currencies;
  if (
    incomingCurrencies &&
    ((typeof incomingCurrencies.gold === "number" &&
      (!Number.isFinite(incomingCurrencies.gold) ||
        incomingCurrencies.gold < 0 ||
        incomingCurrencies.gold > 1_000_000)) ||
      (typeof incomingCurrencies.gems === "number" &&
        (!Number.isFinite(incomingCurrencies.gems) ||
          incomingCurrencies.gems < 0 ||
          incomingCurrencies.gems > 100_000)))
  ) {
    return NextResponse.json({ ok: false, error: "invalid_currency_bounds" }, { status: 400 });
  }

  const clean = migrateProfile(parsed.data.profile);
  const existingRaw = await readServerProfile(sessionId);
  if (existingRaw) {
    const existing = migrateProfile(existingRaw);
    const goldJump = clean.currencies.gold - existing.currencies.gold;
    const runDelta = clean.stats.totalRuns - existing.stats.totalRuns;
    const achDelta = clean.claimedAchievements.length - existing.claimedAchievements.length;
    const dailyChanged = clean.lastLoginDate !== existing.lastLoginDate;
    // Reject implausible server-side currency spikes not backed by runs, achievements, or daily login
    if (goldJump > 2500 && runDelta <= 0 && achDelta <= 0 && !dailyChanged) {
      return NextResponse.json({ ok: false, error: "suspicious_balance_jump" }, { status: 400 });
    }
  }

  await writeServerProfile(clean, sessionId);
  const res = NextResponse.json({ ok: true, profile: clean });
  if (isNew) {
    attachSessionCookie(res, req, sessionId);
  }
  return res;
}
