import crypto from "node:crypto";
import { NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "ss_sid";
const SESSION_ID_RE = /^[a-f0-9]{24,64}$/;
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  return EPHEMERAL_SECRET;
}

function signSessionId(sessionId: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(sessionId)
    .digest("hex")
    .slice(0, 32);
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
  } catch {
    return false;
  }
}

export function isValidSessionId(sessionId: string): boolean {
  return SESSION_ID_RE.test(sessionId);
}

export function resolveSessionFromRequest(req: Request): {
  sessionId: string;
  isNew: boolean;
} {
  const cookieHeader = req.headers.get("cookie") ?? "";
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key !== SESSION_COOKIE_NAME) continue;
    const rawVal = decodeURIComponent(pair.slice(eqIdx + 1).trim());
    const dotIdx = rawVal.indexOf(".");
    if (dotIdx === -1) continue;
    const id = rawVal.slice(0, dotIdx);
    const sig = rawVal.slice(dotIdx + 1);
    if (!isValidSessionId(id)) continue;
    const expected = signSessionId(id);
    if (timingSafeHexEqual(sig, expected)) {
      return { sessionId: id, isNew: false };
    }
  }

  return {
    sessionId: crypto.randomBytes(16).toString("hex"),
    isNew: true,
  };
}

export function attachSessionCookie(res: NextResponse, req: Request, sessionId: string): NextResponse {
  const sig = signSessionId(sessionId);
  const proto = req.headers.get("x-forwarded-proto") ?? "";
  const isHttps = proto.includes("https") || req.url.startsWith("https://");
  res.cookies.set(SESSION_COOKIE_NAME, `${sessionId}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
  return res;
}

export function getClientIdentifier(req: Request, fallbackSessionId?: string): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return `ip:${first.slice(0, 64)}`;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return `ip:${realIp.slice(0, 64)}`;
  if (fallbackSessionId && isValidSessionId(fallbackSessionId)) {
    return `sid:${fallbackSessionId}`;
  }
  return "ip:local";
}

export function verifySameOriginRequest(req: Request): { ok: boolean; reason?: string } {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    return { ok: false, reason: "cross_site_blocked" };
  }

  const origin = req.headers.get("origin");
  let fallbackUrlHost: string | null = null;
  if (origin && req.url) {
    try {
      fallbackUrlHost = new URL(req.url).host;
    } catch {
      fallbackUrlHost = null;
    }
  }
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? fallbackUrlHost;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost !== host.toLowerCase()) {
        return { ok: false, reason: "origin_mismatch" };
      }
    } catch {
      return { ok: false, reason: "invalid_origin" };
    }
  }

  return { ok: true };
}

export async function parseBoundedJson<T>(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "payload_too_large" };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, status: 400, error: "unreadable_body" };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return { ok: false, status: 413, error: "payload_too_large" };
  }

  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, status: 400, error: "invalid_json_object" };
    }
    return { ok: true, data: stripDangerousKeys(parsed) as T };
  } catch {
    return { ok: false, status: 400, error: "malformed_json" };
  }
}

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(k)) continue;
      out[k] = stripDangerousKeys(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function sanitizePlainText(input: unknown, maxLen: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .trim()
    .slice(0, maxLen);
}
