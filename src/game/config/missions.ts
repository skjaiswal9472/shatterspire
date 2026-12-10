import type { MissionDefinition, PlayerProfile } from "@/game/types";

export const MISSIONS: MissionDefinition[] = [
  {
    id: "story_1",
    category: "story",
    difficulty: "easy",
    biome: "sunspire",
    weather: "sun_dust",
    waves: 3,
    optionalGoalType: "high_hp",
    optionalGoalTarget: 75,
    reward: { gold: 120, gems: 10, xp: 140, tokens: 1 },
    bonusReward: { gold: 60, gems: 5, xp: 60, tokens: 1 },
  },
  {
    id: "story_2",
    category: "story",
    difficulty: "normal",
    biome: "frostlight",
    weather: "snow",
    waves: 4,
    shrineTarget: 2,
    optionalGoalType: "super_dodges",
    optionalGoalTarget: 3,
    unlockRequirement: { missionId: "story_1" },
    reward: { gold: 200, gems: 18, xp: 240, tokens: 2 },
    bonusReward: { gold: 90, gems: 8, xp: 90, tokens: 1 },
  },
  {
    id: "story_3",
    category: "story",
    difficulty: "hard",
    biome: "obsidian",
    weather: "embers",
    waves: 5,
    bossArchetype: "warden_boss",
    optionalGoalType: "super_dodges",
    optionalGoalTarget: 4,
    unlockRequirement: { missionId: "story_2" },
    reward: { gold: 380, gems: 35, xp: 450, tokens: 4 },
    bonusReward: { gold: 150, gems: 15, xp: 150, tokens: 2 },
  },
  {
    id: "side_1",
    category: "side",
    difficulty: "normal",
    biome: "sunspire",
    weather: "sun_dust",
    waves: 3,
    collectibleTarget: 4,
    optionalGoalType: "high_hp",
    optionalGoalTarget: 65,
    reward: { gold: 180, gems: 15, xp: 190, tokens: 2 },
    bonusReward: { gold: 80, gems: 8, xp: 80, tokens: 1 },
  },
  {
    id: "bonus_1",
    category: "challenge",
    difficulty: "hard",
    biome: "stormwatch",
    weather: "rain",
    waves: 3,
    timeLimitSec: 95,
    optionalGoalType: "combo",
    optionalGoalTarget: 10,
    unlockRequirement: { missionId: "story_1" },
    reward: { gold: 260, gems: 22, xp: 280, tokens: 3 },
    bonusReward: { gold: 120, gems: 12, xp: 120, tokens: 1 },
  },
  {
    id: "challenge_1",
    category: "challenge",
    difficulty: "hard",
    biome: "frostlight",
    weather: "snow",
    waves: 2,
    perfectDodgeTarget: 4,
    optionalGoalType: "high_hp",
    optionalGoalTarget: 70,
    unlockRequirement: { missionId: "story_1" },
    reward: { gold: 240, gems: 24, xp: 260, tokens: 3 },
    bonusReward: { gold: 110, gems: 10, xp: 100, tokens: 1 },
  },
  {
    id: "daily_1",
    category: "daily",
    difficulty: "normal",
    biome: "sunspire",
    weather: "sun_dust",
    waves: 2,
    optionalGoalType: "combo",
    optionalGoalTarget: 8,
    reward: { gold: 160, gems: 15, xp: 180, tokens: 2 },
    bonusReward: { gold: 70, gems: 6, xp: 70, tokens: 1 },
  },
  {
    id: "weekly_1",
    category: "weekly",
    difficulty: "hard",
    biome: "obsidian",
    weather: "embers",
    waves: 3,
    bossArchetype: "warden_boss",
    optionalGoalType: "super_dodges",
    optionalGoalTarget: 4,
    reward: { gold: 420, gems: 40, xp: 500, tokens: 5 },
    bonusReward: { gold: 180, gems: 15, xp: 180, tokens: 2 },
  },
  {
    id: "event_1",
    category: "event",
    difficulty: "normal",
    biome: "stormwatch",
    weather: "rain",
    waves: 3,
    collectibleTarget: 5,
    optionalGoalType: "collectibles",
    optionalGoalTarget: 7,
    reward: { gold: 250, gems: 30, xp: 300, tokens: 3 },
    bonusReward: { gold: 120, gems: 15, xp: 120, tokens: 2 },
  },
  {
    id: "secret_1",
    category: "secret",
    difficulty: "heroic",
    biome: "twilight",
    weather: "void_stars",
    waves: 3,
    bossArchetype: "twilight_boss",
    optionalGoalType: "super_dodges",
    optionalGoalTarget: 5,
    unlockRequirement: { missionId: "story_2", minPerfectDodges: 5 },
    reward: { gold: 600, gems: 65, xp: 750, tokens: 8 },
    bonusReward: { gold: 250, gems: 25, xp: 250, tokens: 4 },
  },
];

export function getMissionById(id: string): MissionDefinition {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

export function isMissionUnlocked(mission: MissionDefinition, profile: PlayerProfile): boolean {
  const req = mission.unlockRequirement;
  if (!req) return true;
  if (req.missionId && !profile.completedMissions.includes(req.missionId)) {
    return false;
  }
  if (req.minLevel && profile.level < req.minLevel) {
    return false;
  }
  if (req.minPerfectDodges && profile.stats.totalSuperDodges < req.minPerfectDodges) {
    return false;
  }
  return true;
}
