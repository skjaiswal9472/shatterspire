import type { Vec2 } from "@/game/types";

export const INPUT_BUFFER_WINDOW_SEC = 0.14;
export const COYOTE_TIME_SEC = 0.11;
export const STAGGER_THRESHOLD_STANDARD = 95;
export const STAGGER_THRESHOLD_BOSS = 240;
export const STAGGER_STUN_SEC = 1.35;

export type BufferedAction = "strike" | "dash" | "shatter" | "jump" | null;

export interface InputBufferState {
  action: BufferedAction;
  timer: number;
}

export function queueBufferedAction(action: Exclude<BufferedAction, null>): InputBufferState {
  return { action, timer: INPUT_BUFFER_WINDOW_SEC };
}

export function decayInputBuffer(state: InputBufferState, dt: number): InputBufferState {
  if (!state.action || state.timer <= 0) {
    return { action: null, timer: 0 };
  }
  const nextTimer = state.timer - dt;
  if (nextTimer <= 0) {
    return { action: null, timer: 0 };
  }
  return { action: state.action, timer: nextTimer };
}

export function canTriggerCoyoteJump(playerY: number, coyoteTimer: number): boolean {
  return playerY <= 0.05 || coyoteTimer > 0;
}

export function computeAttackHitstop(params: {
  comboStep: number;
  isCrit: boolean;
  isShatter: boolean;
  resonanceUsed: number;
  reducedMotion?: boolean;
}): number {
  const { comboStep, isCrit, isShatter, resonanceUsed, reducedMotion } = params;
  let duration = 0.014;
  if (isShatter) {
    duration = 0.036 + resonanceUsed * 0.014;
  } else if (comboStep === 2 || isCrit) {
    duration = comboStep === 2 && isCrit ? 0.044 : 0.03;
  }
  if (reducedMotion) {
    return Math.min(0.018, duration * 0.4);
  }
  return duration;
}

export function advanceStaggerMeter(params: {
  current: number;
  threshold: number;
  damage: number;
  isHeavy: boolean;
  isShatter: boolean;
}): { next: number; triggered: boolean; stunSec: number } {
  const { current, threshold, damage, isHeavy, isShatter } = params;
  const gain = Math.round(damage * (isShatter ? 1.55 : isHeavy ? 1.25 : 0.72));
  const total = current + gain;
  if (total >= threshold) {
    return { next: 0, triggered: true, stunSec: STAGGER_STUN_SEC };
  }
  return { next: total, triggered: false, stunSec: 0 };
}

export interface LockCandidate {
  pos: Vec2;
  hp: number;
  telegraphing?: boolean;
}

export function findSoftLockYaw(
  playerPos: Vec2,
  playerYaw: number,
  candidates: LockCandidate[],
  maxRange = 9.5,
): number | null {
  let bestScore = Number.POSITIVE_INFINITY;
  let bestYaw: number | null = null;
  const forwardX = Math.sin(playerYaw);
  const forwardZ = Math.cos(playerYaw);

  for (const c of candidates) {
    if (c.hp <= 0) continue;
    const dx = c.pos.x - playerPos.x;
    const dz = c.pos.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25 || dist > maxRange) continue;

    const dot = (dx * forwardX + dz * forwardZ) / dist;
    // Allow soft lock within wide forward-ish cone (~100 deg half angle) or if very close
    if (dot < -0.18 && dist > 3.2) continue;

    const telegraphBonus = c.telegraphing ? -2.2 : 0;
    const score = dist + (1 - dot) * 2.2 + telegraphBonus;
    if (score < bestScore) {
      bestScore = score;
      bestYaw = Math.atan2(dx, dz);
    }
  }
  return bestYaw;
}
