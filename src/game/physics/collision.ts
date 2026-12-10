import type { Vec2 } from "@/game/types";

export const ARENA_RADIUS = 16.8;

export interface PillarCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
}

/**
 * Simple cylindrical gameplay collision bodies separated strictly from detailed visual meshes.
 */
export const ARENA_PILLARS: PillarCollider[] = [
  { id: "pillar_nw", x: -7.5, z: -7.5, radius: 1.05, height: 3.4 },
  { id: "pillar_ne", x: 7.5, z: -7.5, radius: 1.05, height: 3.4 },
  { id: "pillar_sw", x: -7.5, z: 7.5, radius: 1.05, height: 3.4 },
  { id: "pillar_se", x: 7.5, z: 7.5, radius: 1.05, height: 3.4 },
];

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function distance2D(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function circleOverlap(a: Vec2, radiusA: number, b: Vec2, radiusB: number): boolean {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const sum = radiusA + radiusB;
  return dx * dx + dz * dz <= sum * sum;
}

/**
 * Resolves planar collision against solid arena pillars and clamps entity inside the circular arena boundary.
 */
export function resolveArenaAndPillars(
  pos: Vec2,
  entityRadius: number,
  pillars: PillarCollider[] = ARENA_PILLARS,
  arenaRadius: number = ARENA_RADIUS,
): Vec2 {
  let x = pos.x;
  let z = pos.z;

  for (const pillar of pillars) {
    const dx = x - pillar.x;
    const dz = z - pillar.z;
    const minDist = pillar.radius + entityRadius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = minDist / dist;
        x = pillar.x + dx * push;
        z = pillar.z + dz * push;
      } else {
        x = pillar.x + minDist;
      }
    }
  }

  const maxDist = Math.max(0.5, arenaRadius - entityRadius);
  const centerDistSq = x * x + z * z;
  if (centerDistSq > maxDist * maxDist) {
    const dist = Math.sqrt(centerDistSq);
    x = (x / dist) * maxDist;
    z = (z / dist) * maxDist;
  }

  return { x, z };
}

/**
 * Directional melee arc trace: checks if a circular hurtbox intersects a forward-facing weapon sweep.
 * Forward angle uses atan2(dx, dz) convention so 0 faces +Z and Math.PI/2 faces +X.
 */
export function isTargetInAttackArc(
  origin: Vec2,
  facingYaw: number,
  target: Vec2,
  targetRadius: number,
  range: number,
  halfArcRadians: number,
): boolean {
  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const dist = Math.hypot(dx, dz);
  if (dist > range + targetRadius) {
    return false;
  }
  if (dist <= targetRadius + 0.45) {
    return true;
  }
  const angleToTarget = Math.atan2(dx, dz);
  const diff = Math.abs(normalizeAngle(angleToTarget - facingYaw));
  const angularSlack = Math.asin(Math.min(1, targetRadius / Math.max(0.01, dist)));
  return diff <= halfArcRadians + angularSlack;
}
