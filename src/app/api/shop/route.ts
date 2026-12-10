import { NextResponse } from "next/server";
import {
  buyCharacter,
  buyOrEquipSkin,
  buyOrUpgradeItem,
  buyOrUpgradeSkill,
  claimAchievement,
  claimDailyLogin,
  createDefaultProfile,
  equipCharacter,
  equipItem,
  migrateProfile,
  upgradeWeaponStat,
} from "@/game/progression/ProfileStore";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  attachSessionCookie,
  getClientIdentifier,
  parseBoundedJson,
  resolveSessionFromRequest,
  verifySameOriginRequest,
} from "@/lib/security";
import {
  consumeTransactionId,
  readServerProfile,
  writeServerProfile,
} from "@/lib/storage";
import type { CharacterId, SkillId, WeaponUpgradeTrack } from "@/game/types";

const MAX_SHOP_BYTES = 4 * 1024;
const TX_ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;

type ShopPayload =
  | { transactionId: string; action: "buy_character"; targetId: CharacterId }
  | { transactionId: string; action: "equip_character"; targetId: CharacterId }
  | { transactionId: string; action: "buy_or_upgrade_item"; targetId: string }
  | { transactionId: string; action: "equip_item"; targetId: string }
  | {
      transactionId: string;
      action: "upgrade_weapon_stat";
      targetId: string;
      track: WeaponUpgradeTrack;
    }
  | { transactionId: string; action: "buy_or_upgrade_skill"; targetId: SkillId }
  | { transactionId: string; action: "buy_or_equip_skin"; targetId: string }
  | { transactionId: string; action: "claim_daily" }
  | { transactionId: string; action: "claim_achievement"; targetId: string };

export async function POST(req: Request) {
  const csrf = verifySameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const { sessionId, isNew } = resolveSessionFromRequest(req);
  const rl = checkRateLimit(`shop:${getClientIdentifier(req, sessionId)}`, 40, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const parsed = await parseBoundedJson<ShopPayload>(req, MAX_SHOP_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  const body = parsed.data;
  if (!body.transactionId || !TX_ID_RE.test(body.transactionId)) {
    return NextResponse.json({ ok: false, error: "invalid_transaction_id" }, { status: 400 });
  }

  const uniqueTx = await consumeTransactionId(`${sessionId}:${body.transactionId}`);
  if (!uniqueTx) {
    return NextResponse.json({ ok: false, error: "duplicate_transaction" }, { status: 409 });
  }

  const saved = await readServerProfile(sessionId);
  const profile = saved ? migrateProfile(saved) : createDefaultProfile();

  let result: { ok: boolean; profile: typeof profile; reason?: string };

  switch (body.action) {
    case "buy_character":
      result = buyCharacter(profile, body.targetId);
      break;
    case "equip_character":
      result = equipCharacter(profile, body.targetId);
      break;
    case "buy_or_upgrade_item":
      result = buyOrUpgradeItem(profile, body.targetId);
      break;
    case "equip_item": {
      const next = equipItem(profile, body.targetId);
      result = { ok: next.equipped !== profile.equipped || next.ownedItems[body.targetId] > 0, profile: next };
      break;
    }
    case "upgrade_weapon_stat":
      result = upgradeWeaponStat(profile, body.targetId, body.track);
      break;
    case "buy_or_upgrade_skill":
      result = buyOrUpgradeSkill(profile, body.targetId);
      break;
    case "buy_or_equip_skin":
      result = buyOrEquipSkin(profile, body.targetId);
      break;
    case "claim_daily":
      result = claimDailyLogin(profile);
      break;
    case "claim_achievement":
      result = claimAchievement(profile, body.targetId);
      break;
    default:
      return NextResponse.json({ ok: false, error: "unknown_action" }, { status: 400 });
  }

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason ?? "transaction_rejected", profile },
      { status: 400 },
    );
  }

  await writeServerProfile(result.profile, sessionId);
  const res = NextResponse.json({ ok: true, profile: result.profile });
  if (isNew) {
    attachSessionCookie(res, req, sessionId);
  }
  return res;
}
