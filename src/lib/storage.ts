import fs from "node:fs/promises";
import path from "node:path";
import { isValidSessionId } from "./security";
import type { LeaderboardEntry, PlayerProfile } from "@/game/types";
import type { AnalyticsEvent } from "@/game/analytics/AnalyticsClient";

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "shatterspire-data")
  : path.join(process.cwd(), ".data");
const PROFILES_DIR = path.join(DATA_DIR, "profiles");
const LEADERBOARD_FILE = path.join(DATA_DIR, "leaderboard.json");
const ANALYTICS_FILE = path.join(DATA_DIR, "analytics.ndjson");
const PROFILE_FILE = path.join(DATA_DIR, "profile.json");
const NONCES_FILE = path.join(DATA_DIR, "seen-nonces.json");
const TX_FILE = path.join(DATA_DIR, "processed-tx.json");
const FEEDBACK_FILE = path.join(DATA_DIR, "feedback.ndjson");

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

function resolveSessionProfilePath(sessionId: string): string | null {
  if (!isValidSessionId(sessionId)) return null;
  const base = path.resolve(PROFILES_DIR);
  const target = path.resolve(base, `${sessionId}.json`);
  if (!target.startsWith(base + path.sep)) {
    return null;
  }
  return target;
}

export async function readLeaderboard(limit = 20): Promise<LeaderboardEntry[]> {
  try {
    const raw = await fs.readFile(LEADERBOARD_FILE, "utf8");
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice()
      .sort((a, b) => b.score - a.score || b.waveReached - a.waveReached)
      .slice(0, limit);
  } catch {
    return [];
  }
}

export async function appendLeaderboardEntry(entry: LeaderboardEntry): Promise<LeaderboardEntry[]> {
  await ensureDataDir();
  const current = await readLeaderboard(100);
  const next = [...current, entry]
    .sort((a, b) => b.score - a.score || b.waveReached - a.waveReached)
    .slice(0, 50);
  await fs.writeFile(LEADERBOARD_FILE, JSON.stringify(next, null, 2), "utf8");
  return next.slice(0, 20);
}

export async function appendAnalyticsEvents(events: AnalyticsEvent[]): Promise<void> {
  if (events.length === 0) return;
  await ensureDataDir();
  const lines = events.map((e) => JSON.stringify(e)).join("\n") + "\n";
  await fs.appendFile(ANALYTICS_FILE, lines, "utf8");
}

export async function readServerProfile(sessionId?: string): Promise<PlayerProfile | null> {
  const sessionPath = sessionId ? resolveSessionProfilePath(sessionId) : null;
  const targetFile = sessionPath ?? PROFILE_FILE;
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ targetFile, "utf8");
    return JSON.parse(raw) as PlayerProfile;
  } catch {
    return null;
  }
}

export async function writeServerProfile(
  profile: PlayerProfile,
  sessionId?: string,
): Promise<void> {
  await ensureDataDir();
  const sessionPath = sessionId ? resolveSessionProfilePath(sessionId) : null;
  if (sessionPath) {
    await fs.mkdir(PROFILES_DIR, { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ sessionPath, JSON.stringify(profile, null, 2), "utf8");
    return;
  }
  await fs.writeFile(PROFILE_FILE, JSON.stringify(profile, null, 2), "utf8");
}

async function readIdList(filePath: string): Promise<string[]> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function consumeRunNonce(nonce: string): Promise<boolean> {
  await ensureDataDir();
  const list = await readIdList(NONCES_FILE);
  if (list.includes(nonce)) {
    return false;
  }
  const next = [nonce, ...list].slice(0, 1000);
  await fs.writeFile(NONCES_FILE, JSON.stringify(next), "utf8");
  return true;
}

export async function consumeTransactionId(txKey: string): Promise<boolean> {
  await ensureDataDir();
  const list = await readIdList(TX_FILE);
  if (list.includes(txKey)) {
    return false;
  }
  const next = [txKey, ...list].slice(0, 1000);
  await fs.writeFile(TX_FILE, JSON.stringify(next), "utf8");
  return true;
}

export async function appendFeedbackEntry(entry: {
  id: string;
  category: string;
  rating: number;
  message: string;
  locale: string;
  createdAt: string;
}): Promise<void> {
  await ensureDataDir();
  await fs.appendFile(FEEDBACK_FILE, JSON.stringify(entry) + "\n", "utf8");
}
