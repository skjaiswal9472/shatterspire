import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { sanitizeCallsign, validateRunPayload } from "@/lib/runValidation";
import {
  getClientIdentifier,
  parseBoundedJson,
  resolveSessionFromRequest,
  verifySameOriginRequest,
} from "@/lib/security";
import { appendLeaderboardEntry, consumeRunNonce } from "@/lib/storage";
import type { LeaderboardEntry, RunSubmissionPayload } from "@/game/types";

const MAX_RUN_BYTES = 16 * 1024;

export async function POST(req: Request) {
  const csrf = verifySameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const { sessionId } = resolveSessionFromRequest(req);
  const rl = checkRateLimit(`runs:${getClientIdentifier(req, sessionId)}`, 15, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const parsed = await parseBoundedJson<RunSubmissionPayload>(req, MAX_RUN_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  const body = parsed.data;
  const validation = validateRunPayload(body);
  if (!validation.ok) {
    return NextResponse.json({ ok: false, error: validation.reason }, { status: 400 });
  }

  const freshNonce = await consumeRunNonce(body.runNonce);
  if (!freshNonce) {
    return NextResponse.json({ ok: false, error: "replay_detected" }, { status: 409 });
  }

  const entry: LeaderboardEntry = {
    id: `run_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
    callsign: sanitizeCallsign(body.callsign || "Hero"),
    missionId: typeof body.missionId === "string" ? body.missionId : "story_1",
    score: Math.floor(body.score),
    waveReached: body.waveReached,
    kills: body.kills,
    perfectDashes: body.perfectDashes,
    maxCombo: Math.max(0, Math.floor(body.maxCombo || 0)),
    outcome: body.outcome,
    relics: body.relics,
    durationMs: Math.floor(body.durationMs),
    createdAt: new Date().toISOString(),
  };

  const leaderboard = await appendLeaderboardEntry(entry);
  return NextResponse.json({ ok: true, entry, leaderboard });
}
