import { NextResponse } from "next/server";
import { sanitizeCallsign, validateRunPayload } from "@/lib/runValidation";
import { appendLeaderboardEntry } from "@/lib/storage";
import type { LeaderboardEntry, RunSubmissionPayload } from "@/game/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as RunSubmissionPayload;
    const validation = validateRunPayload(body);
    if (!validation.ok) {
      return NextResponse.json({ ok: false, error: validation.reason }, { status: 400 });
    }

    const entry: LeaderboardEntry = {
      id: `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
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
  } catch {
    return NextResponse.json({ ok: false, error: "malformed_request" }, { status: 400 });
  }
}
