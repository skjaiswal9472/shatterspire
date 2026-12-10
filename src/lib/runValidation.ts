import { MISSIONS } from "@/game/config/missions";
import type { RelicId, RunSubmissionPayload } from "@/game/types";

const VALID_MISSION_IDS = new Set(MISSIONS.map((m) => m.id));

const VALID_RELICS = new Set<RelicId>([
  "echo_blades",
  "volt_step",
  "siphon_core",
  "chrono_edge",
  "titan_breaker",
  "astral_surge",
]);

/**
 * Deterministic lightweight integrity hash shared between client engine and server validator.
 * Note: Prevents casual tampering while staying synchronous in browser & Node without external secrets.
 */
export function computeRunSignature(input: {
  score: number;
  waveReached: number;
  kills: number;
  perfectDashes: number;
  outcome: "victory" | "defeat";
  runNonce: string;
}): string {
  const raw = `ss_v1|${input.runNonce}|${Math.floor(input.score)}|${input.waveReached}|${input.kills}|${input.perfectDashes}|${input.outcome}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function sanitizeCallsign(input: string): string {
  const cleaned = input.replace(/[^\p{L}\p{N}_\- ]/gu, "").trim().slice(0, 18);
  return cleaned.length >= 2 ? cleaned : "Hero";
}

export interface ValidationResult {
  ok: boolean;
  reason?: string;
}

export function validateRunPayload(payload: RunSubmissionPayload): ValidationResult {
  if (!payload || typeof payload !== "object") {
    return { ok: false, reason: "invalid_payload" };
  }
  if (
    payload.missionId !== undefined &&
    (typeof payload.missionId !== "string" || !VALID_MISSION_IDS.has(payload.missionId))
  ) {
    return { ok: false, reason: "invalid_mission" };
  }
  if (!payload.runNonce || typeof payload.runNonce !== "string" || payload.runNonce.length < 6 || payload.runNonce.length > 64) {
    return { ok: false, reason: "missing_nonce" };
  }
  if (payload.outcome !== "victory" && payload.outcome !== "defeat") {
    return { ok: false, reason: "invalid_outcome" };
  }
  if (!Number.isFinite(payload.score) || payload.score < 0 || payload.score > 2_000_000) {
    return { ok: false, reason: "score_out_of_bounds" };
  }
  if (!Number.isInteger(payload.waveReached) || payload.waveReached < 1 || payload.waveReached > 100) {
    return { ok: false, reason: "invalid_wave" };
  }
  if (!Number.isInteger(payload.kills) || payload.kills < 0 || payload.kills > 5000) {
    return { ok: false, reason: "invalid_kills" };
  }
  if (
    !Number.isInteger(payload.perfectDashes) ||
    payload.perfectDashes < 0 ||
    payload.perfectDashes > 2000
  ) {
    return { ok: false, reason: "invalid_perfect_dashes" };
  }
  if (
    payload.maxCombo !== undefined &&
    (!Number.isFinite(payload.maxCombo) || payload.maxCombo < 0 || payload.maxCombo > payload.kills * 20 + 50)
  ) {
    return { ok: false, reason: "invalid_combo" };
  }
  if (!Number.isFinite(payload.durationMs) || payload.durationMs < 500 || payload.durationMs > 7_200_000) {
    return { ok: false, reason: "invalid_duration" };
  }
  if (
    !Array.isArray(payload.relics) ||
    payload.relics.length > 12 ||
    payload.relics.some((r) => !VALID_RELICS.has(r))
  ) {
    return { ok: false, reason: "invalid_relics" };
  }
  const maxPlausibleScore =
    payload.kills * 850 + payload.perfectDashes * 500 + payload.waveReached * 2500 + 5000;
  if (payload.score > maxPlausibleScore) {
    return { ok: false, reason: "implausible_score" };
  }

  const expectedSig = computeRunSignature({
    score: payload.score,
    waveReached: payload.waveReached,
    kills: payload.kills,
    perfectDashes: payload.perfectDashes,
    outcome: payload.outcome,
    runNonce: payload.runNonce,
  });
  if (payload.signature !== expectedSig) {
    return { ok: false, reason: "signature_mismatch" };
  }

  return { ok: true };
}
