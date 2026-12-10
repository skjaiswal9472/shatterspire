import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { getClientIdentifier, resolveSessionFromRequest } from "@/lib/security";
import { readLeaderboard } from "@/lib/storage";

export async function GET(req: Request) {
  const { sessionId } = resolveSessionFromRequest(req);
  const rl = checkRateLimit(`leaderboard:${getClientIdentifier(req, sessionId)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const entries = await readLeaderboard(20);
  return NextResponse.json({ entries });
}
