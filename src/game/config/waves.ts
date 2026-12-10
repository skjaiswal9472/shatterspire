import type { EnemyArchetype, MissionDefinition } from "@/game/types";

export interface EnemyArchetypeConfig {
  archetype: EnemyArchetype;
  maxHp: number;
  moveSpeed: number;
  radius: number;
  attackRange: number;
  telegraphSec: number;
  cooldownSec: number;
  damage: number;
  attackRadius: number;
  scoreValue: number;
}

export const ENEMY_CONFIGS: Record<EnemyArchetype, EnemyArchetypeConfig> = {
  training_dummy: {
    archetype: "training_dummy",
    maxHp: 60,
    moveSpeed: 0,
    radius: 0.72,
    attackRange: 4.5,
    telegraphSec: 1.1,
    cooldownSec: 2.0,
    damage: 10,
    attackRadius: 2.8,
    scoreValue: 50,
  },
  skitter: {
    archetype: "skitter",
    maxHp: 58,
    moveSpeed: 5.5,
    radius: 0.65,
    attackRange: 2.35,
    telegraphSec: 0.62,
    cooldownSec: 1.35,
    damage: 14,
    attackRadius: 2.1,
    scoreValue: 120,
  },
  weaver: {
    archetype: "weaver",
    maxHp: 50,
    moveSpeed: 3.1,
    radius: 0.7,
    attackRange: 10.5,
    telegraphSec: 0.85,
    cooldownSec: 2.2,
    damage: 16,
    attackRadius: 0.55,
    scoreValue: 170,
  },
  crusher: {
    archetype: "crusher",
    maxHp: 135,
    moveSpeed: 3.25,
    radius: 0.95,
    attackRange: 3.1,
    telegraphSec: 0.92,
    cooldownSec: 2.0,
    damage: 24,
    attackRadius: 3.15,
    scoreValue: 260,
  },
  phantom: {
    archetype: "phantom",
    maxHp: 78,
    moveSpeed: 6.7,
    radius: 0.62,
    attackRange: 2.8,
    telegraphSec: 0.52,
    cooldownSec: 1.1,
    damage: 18,
    attackRadius: 2.25,
    scoreValue: 240,
  },
  shrine: {
    archetype: "shrine",
    maxHp: 110,
    moveSpeed: 0,
    radius: 0.85,
    attackRange: 6.5,
    telegraphSec: 1.4,
    cooldownSec: 3.2,
    damage: 12,
    attackRadius: 3.4,
    scoreValue: 220,
  },
  warden_boss: {
    archetype: "warden_boss",
    maxHp: 540,
    moveSpeed: 3.85,
    radius: 1.35,
    attackRange: 4.4,
    telegraphSec: 0.88,
    cooldownSec: 1.65,
    damage: 26,
    attackRadius: 4.35,
    scoreValue: 1500,
  },
  twilight_boss: {
    archetype: "twilight_boss",
    maxHp: 680,
    moveSpeed: 4.5,
    radius: 1.4,
    attackRange: 4.8,
    telegraphSec: 0.78,
    cooldownSec: 1.45,
    damage: 28,
    attackRadius: 4.6,
    scoreValue: 2200,
  },
};

export interface WaveSpawnEntry {
  archetype: EnemyArchetype;
  count: number;
}

export const MAX_STORY_WAVES = 5;

export function getWaveSpawns(wave: number, mission?: MissionDefinition): WaveSpawnEntry[] {
  if (mission) {
    const isFinalWave = wave === mission.waves;
    const entries: WaveSpawnEntry[] = [];

    if (mission.shrineTarget && wave === 1) {
      entries.push({ archetype: "shrine", count: mission.shrineTarget });
    }

    if (isFinalWave && mission.bossArchetype) {
      entries.push({ archetype: mission.bossArchetype, count: 1 });
      entries.push({ archetype: "skitter", count: 2 });
      entries.push({ archetype: "weaver", count: 1 });
      if (mission.bossArchetype === "twilight_boss") {
        entries.push({ archetype: "phantom", count: 2 });
      }
      return entries;
    }

    const diffScale =
      mission.difficulty === "heroic" ? 2 : mission.difficulty === "hard" ? 1 : 0;

    entries.push({ archetype: "skitter", count: 3 + Math.min(4, wave) + diffScale });
    if (wave >= 2 || mission.difficulty !== "easy") {
      entries.push({ archetype: "weaver", count: 1 + Math.floor(wave / 2) });
    }
    if (wave >= 3 || mission.id === "weekly_1") {
      entries.push({ archetype: "crusher", count: 1 + (wave >= 4 ? 1 : 0) });
    }
    if (mission.biome === "stormwatch" || mission.biome === "twilight" || wave >= 4) {
      entries.push({ archetype: "phantom", count: 1 + (mission.difficulty === "heroic" ? 1 : 0) });
    }
    return entries;
  }

  switch (wave) {
    case 1:
      return [{ archetype: "skitter", count: 4 }];
    case 2:
      return [
        { archetype: "skitter", count: 4 },
        { archetype: "weaver", count: 2 },
      ];
    case 3:
      return [
        { archetype: "skitter", count: 4 },
        { archetype: "weaver", count: 2 },
        { archetype: "crusher", count: 1 },
      ];
    case 4:
      return [
        { archetype: "skitter", count: 5 },
        { archetype: "weaver", count: 3 },
        { archetype: "crusher", count: 2 },
      ];
    case 5:
      return [
        { archetype: "warden_boss", count: 1 },
        { archetype: "skitter", count: 2 },
        { archetype: "weaver", count: 1 },
      ];
    default: {
      const surge = Math.max(1, wave - 5);
      return [
        { archetype: "skitter", count: 4 + Math.min(6, surge) },
        { archetype: "weaver", count: 2 + Math.min(4, Math.floor(surge / 2)) },
        { archetype: "crusher", count: 1 + Math.min(3, Math.floor((surge + 1) / 2)) },
        ...(wave % 5 === 0 ? [{ archetype: "warden_boss" as const, count: 1 }] : []),
      ];
    }
  }
}
