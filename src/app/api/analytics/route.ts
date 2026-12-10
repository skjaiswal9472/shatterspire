import { NextResponse } from "next/server";
import { appendAnalyticsEvents } from "@/lib/storage";
import type { AnalyticsEvent } from "@/game/analytics/AnalyticsClient";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { events?: AnalyticsEvent[] };
    const events = Array.isArray(body?.events) ? body.events.slice(0, 50) : [];
    const valid = events.filter(
      (e) => e && typeof e.name === "string" && typeof e.timestamp === "string",
    );
    await appendAnalyticsEvents(valid);
    return NextResponse.json({ ok: true, accepted: valid.length });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
