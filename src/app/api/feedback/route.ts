import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  getClientIdentifier,
  parseBoundedJson,
  resolveSessionFromRequest,
  sanitizePlainText,
  verifySameOriginRequest,
} from "@/lib/security";
import { appendFeedbackEntry } from "@/lib/storage";
import type { LocaleCode } from "@/game/types";

const MAX_FEEDBACK_BYTES = 4 * 1024;
const VALID_CATEGORIES = new Set(["bug", "balance", "idea", "praise"]);
const VALID_LOCALES = new Set<LocaleCode>(["en", "es", "ar", "pseudo"]);

export async function POST(req: Request) {
  const csrf = verifySameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const { sessionId } = resolveSessionFromRequest(req);
  const rl = checkRateLimit(`feedback:${getClientIdentifier(req, sessionId)}`, 10, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const parsed = await parseBoundedJson<{
    category?: string;
    rating?: number;
    message?: string;
    locale?: LocaleCode;
  }>(req, MAX_FEEDBACK_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  const category =
    typeof parsed.data.category === "string" && VALID_CATEGORIES.has(parsed.data.category)
      ? parsed.data.category
      : "idea";
  const rating =
    typeof parsed.data.rating === "number" && Number.isFinite(parsed.data.rating)
      ? Math.max(1, Math.min(5, Math.round(parsed.data.rating)))
      : 5;
  const message = sanitizePlainText(parsed.data.message, 400);
  if (message.length < 3) {
    return NextResponse.json({ ok: false, error: "message_too_short" }, { status: 400 });
  }
  const locale = parsed.data.locale && VALID_LOCALES.has(parsed.data.locale) ? parsed.data.locale : "en";

  const id = `fb_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
  await appendFeedbackEntry({
    id,
    category,
    rating,
    message,
    locale,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true, id });
}
