import fs from "node:fs/promises";
import path from "node:path";
import type { LeaderboardEntry, PlayerProfile } from "@/game/types";
import type { AnalyticsEvent } from "@/game/analytics/AnalyticsClient";

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "shatterspire-data")
  : path.join(process.cwd(), ".data");
const LEADERBOARD_FILE = path.join(DATA_DIR, "leaderboard.json");
const ANALYTICS_FILE = path.join(DATA_DIR, "analytics.ndjson");
const PROFILE_FILE = path.join(DATA_DIR, "profile.json");

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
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

export async function readServerProfile(): Promise<PlayerProfile | null> {
  try {
    const raw = await fs.readFile(PROFILE_FILE, "utf8");
    return JSON.parse(raw) as PlayerProfile;
  } catch {
    return null;
  }
}

export async function writeServerProfile(profile: PlayerProfile): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(PROFILE_FILE, JSON.stringify(profile, null, 2), "utf8");
}
