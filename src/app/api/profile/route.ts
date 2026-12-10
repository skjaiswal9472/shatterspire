import { NextResponse } from "next/server";
import { migrateProfile } from "@/game/progression/ProfileStore";
import { readServerProfile, writeServerProfile } from "@/lib/storage";
import type { PlayerProfile } from "@/game/types";

export async function GET() {
  const saved = await readServerProfile();
  return NextResponse.json({ profile: saved ? migrateProfile(saved) : null });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { profile?: Partial<PlayerProfile> };
    if (!body?.profile) {
      return NextResponse.json({ ok: false, error: "missing_profile" }, { status: 400 });
    }
    const clean = migrateProfile(body.profile);
    await writeServerProfile(clean);
    return NextResponse.json({ ok: true, profile: clean });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
