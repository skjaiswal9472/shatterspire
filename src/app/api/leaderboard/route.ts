import { NextResponse } from "next/server";
import { readLeaderboard } from "@/lib/storage";

export async function GET() {
  const entries = await readLeaderboard(20);
  return NextResponse.json({ entries });
}
