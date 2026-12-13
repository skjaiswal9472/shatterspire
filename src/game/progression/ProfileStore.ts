import {
  ACHIEVEMENT_CATALOG,
  CHARACTER_CATALOG,
  DAILY_CALENDAR_REWARDS,
  EQUIPMENT_CATALOG,
  getCharacterById,
  getDefaultWeaponUpgrades,
  getEquipmentById,
  getSkillById,
  getSkillUpgradeCost,
  getSkinById,
  getWeaponUpgradeCost,
  getWeaponUpgrades,
  MAX_WEAPON_UPGRADE_LEVEL,
  SKILL_TREE,
  SKIN_CATALOG,
  xpRequiredForLevel,
} from "@/game/config/catalog";
import { getMissionById, MISSIONS } from "@/game/config/missions";
import type {
  AccessibilitySettings,
  AchievementDefinition,
  CharacterId,
  MissionReward,
  PlayerProfile,
  SkillId,
  WeaponUpgradeTrack,
} from "@/game/types";

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  shakeIntensity: 1,
  flashIntensity: 1,
  reducedMotion: false,
  colorblindTelegraphs: false,
  audioSubtitles: false,
  damageNumbers: true,
  softLockOn: true,
};

function clampUnitFloat(val: unknown, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, Number(val.toFixed(2))));
}

export function normalizeAccessibilitySettings(
  raw?: Partial<AccessibilitySettings> | null,
): AccessibilitySettings {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_ACCESSIBILITY_SETTINGS };
  }
  return {
    shakeIntensity: clampUnitFloat(raw.shakeIntensity, DEFAULT_ACCESSIBILITY_SETTINGS.shakeIntensity),
    flashIntensity: clampUnitFloat(raw.flashIntensity, DEFAULT_ACCESSIBILITY_SETTINGS.flashIntensity),
    reducedMotion: typeof raw.reducedMotion === "boolean" ? raw.reducedMotion : false,
    colorblindTelegraphs:
      typeof raw.colorblindTelegraphs === "boolean" ? raw.colorblindTelegraphs : false,
    audioSubtitles: typeof raw.audioSubtitles === "boolean" ? raw.audioSubtitles : false,
    damageNumbers: typeof raw.damageNumbers === "boolean" ? raw.damageNumbers : true,
    softLockOn: typeof raw.softLockOn === "boolean" ? raw.softLockOn : true,
  };
}

const PROFILE_STORAGE_KEY = "shatterspire_profile_v1";
const VALID_CHARACTER_IDS = new Set(CHARACTER_CATALOG.map((c) => c.id));
const VALID_EQUIPMENT_IDS = new Set(EQUIPMENT_CATALOG.map((e) => e.id));
const VALID_SKIN_IDS = new Set(SKIN_CATALOG.map((s) => s.id));
const VALID_SKILL_IDS = new Set(SKILL_TREE.map((s) => s.id));
const VALID_MISSION_IDS = new Set(MISSIONS.map((m) => m.id));
const VALID_ACH_IDS = new Set(ACHIEVEMENT_CATALOG.map((a) => a.id));

function clampSafeInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function sanitizeSafeCallsign(raw: unknown): string {
  if (typeof raw !== "string") return "Hero";
  const cleaned = raw.replace(/[^\p{L}\p{N}_\- ]/gu, "").trim().slice(0, 18);
  return cleaned.length >= 2 ? cleaned : "Hero";
}

export function createDefaultProfile(): PlayerProfile {
  return {
    version: 3,
    callsign: "Hero",
    level: 1,
    currencies: {
      gold: 100,
      gems: 10,
      xp: 0,
      tokens: 1,
    },
    skillPoints: 0,
    unlockedSkills: [],
    skillLevels: {},
    completedMissions: [],
    perfectMissions: [],
    dailyCompletions: {},
    weeklyCompletions: {},
    lastLoginDate: null,
    loginStreak: 0,
    claimedAchievements: [],
    ownedCharacters: ["char_aria"],
    equippedCharacter: "char_aria",
    ownedItems: {
      wpn_bronze: 1,
      arm_tunic: 1,
      chm_pebble: 1,
    },
    weaponUpgrades: {
      wpn_bronze: getDefaultWeaponUpgrades(),
    },
    equipped: {
      weapon: "wpn_bronze",
      armor: "arm_tunic",
      charm: "chm_pebble",
    },
    ownedSkins: ["skin_azure"],
    equippedSkin: "skin_azure",
    activeMissionId: "story_1",
    stats: {
      totalKills: 0,
      totalSuperDodges: 0,
      totalRuns: 0,
      totalVictories: 0,
      bossesDefeated: 0,
      collectiblesFound: 0,
      bestCombo: 0,
      bestScore: 0,
      secretCleared: 0,
    },
    accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
    history: [],
  };
}

export function migrateProfile(raw: Partial<PlayerProfile> | null | undefined): PlayerProfile {
  const base = createDefaultProfile();
  if (!raw || typeof raw !== "object") return base;

  const unlockedSkills: SkillId[] = Array.isArray(raw.unlockedSkills)
    ? [...new Set(raw.unlockedSkills.filter((s): s is SkillId => VALID_SKILL_IDS.has(s)))]
    : [];
  const skillLevels: Partial<Record<SkillId, number>> = {};
  for (const sId of VALID_SKILL_IDS) {
    const def = getSkillById(sId);
    const maxLv = def?.maxLevel ?? 5;
    const rawLv = raw.skillLevels?.[sId];
    if (typeof rawLv === "number" && Number.isFinite(rawLv) && rawLv >= 1) {
      skillLevels[sId] = Math.min(maxLv, Math.floor(rawLv));
      if (!unlockedSkills.includes(sId)) unlockedSkills.push(sId);
    } else if (unlockedSkills.includes(sId)) {
      skillLevels[sId] = 1;
    }
  }

  const ownedCharacters: CharacterId[] = Array.isArray(raw.ownedCharacters)
    ? [
        ...new Set<CharacterId>([
          "char_aria",
          ...raw.ownedCharacters.filter((c): c is CharacterId => VALID_CHARACTER_IDS.has(c)),
        ]),
      ]
    : base.ownedCharacters;
  const equippedCharacter: CharacterId =
    raw.equippedCharacter && ownedCharacters.includes(raw.equippedCharacter)
      ? raw.equippedCharacter
      : "char_aria";

  const ownedItems: Record<string, number> = { ...base.ownedItems };
  if (raw.ownedItems && typeof raw.ownedItems === "object") {
    for (const [id, lv] of Object.entries(raw.ownedItems)) {
      if (VALID_EQUIPMENT_IDS.has(id)) {
        ownedItems[id] = clampSafeInt(lv, 1, 5, 1);
      }
    }
  }

  const weaponUpgrades = { ...base.weaponUpgrades };
  for (const itemId of Object.keys(ownedItems)) {
    if (itemId.startsWith("wpn_")) {
      const incoming = raw.weaponUpgrades?.[itemId];
      weaponUpgrades[itemId] = {
        damage: clampSafeInt(incoming?.damage, 0, MAX_WEAPON_UPGRADE_LEVEL, 0),
        speed: clampSafeInt(incoming?.speed, 0, MAX_WEAPON_UPGRADE_LEVEL, 0),
        crit: clampSafeInt(incoming?.crit, 0, MAX_WEAPON_UPGRADE_LEVEL, 0),
        special: clampSafeInt(incoming?.special, 0, MAX_WEAPON_UPGRADE_LEVEL, 0),
      };
    }
  }

  const equipped = {
    weapon:
      raw.equipped?.weapon && ownedItems[raw.equipped.weapon]
        ? raw.equipped.weapon
        : base.equipped.weapon,
    armor:
      raw.equipped?.armor && ownedItems[raw.equipped.armor]
        ? raw.equipped.armor
        : base.equipped.armor,
    charm:
      raw.equipped?.charm && ownedItems[raw.equipped.charm]
        ? raw.equipped.charm
        : base.equipped.charm,
  };

  const ownedSkins = Array.isArray(raw.ownedSkins)
    ? [...new Set(["skin_azure", ...raw.ownedSkins.filter((s) => VALID_SKIN_IDS.has(s))])]
    : base.ownedSkins;
  const equippedSkin =
    raw.equippedSkin && ownedSkins.includes(raw.equippedSkin) ? raw.equippedSkin : "skin_azure";

  return {
    ...base,
    ...raw,
    version: 3,
    callsign: sanitizeSafeCallsign(raw.callsign),
    level: clampSafeInt(raw.level, 1, 50, 1),
    skillPoints: clampSafeInt(raw.skillPoints, 0, 100, 0),
    currencies: {
      gold: clampSafeInt(raw.currencies?.gold, 0, 1_000_000, base.currencies.gold),
      gems: clampSafeInt(raw.currencies?.gems, 0, 100_000, base.currencies.gems),
      xp: clampSafeInt(raw.currencies?.xp, 0, 500_000, base.currencies.xp),
      tokens: clampSafeInt(raw.currencies?.tokens, 0, 10_000, base.currencies.tokens),
    },
    ownedCharacters,
    equippedCharacter,
    ownedItems,
    weaponUpgrades,
    equipped,
    ownedSkins,
    equippedSkin,
    activeMissionId:
      raw.activeMissionId && VALID_MISSION_IDS.has(raw.activeMissionId)
        ? raw.activeMissionId
        : base.activeMissionId,
    unlockedSkills,
    skillLevels,
    completedMissions: Array.isArray(raw.completedMissions)
      ? [...new Set(raw.completedMissions.filter((m) => VALID_MISSION_IDS.has(m)))]
      : [],
    perfectMissions: Array.isArray(raw.perfectMissions)
      ? [...new Set(raw.perfectMissions.filter((m) => VALID_MISSION_IDS.has(m)))]
      : [],
    claimedAchievements: Array.isArray(raw.claimedAchievements)
      ? [...new Set(raw.claimedAchievements.filter((a) => VALID_ACH_IDS.has(a)))]
      : [],
    loginStreak: clampSafeInt(raw.loginStreak, 0, 365, 0),
    dailyCompletions:
      raw.dailyCompletions && typeof raw.dailyCompletions === "object"
        ? raw.dailyCompletions
        : {},
    weeklyCompletions:
      raw.weeklyCompletions && typeof raw.weeklyCompletions === "object"
        ? raw.weeklyCompletions
        : {},
    stats: {
      totalKills: clampSafeInt(raw.stats?.totalKills, 0, 1_000_000, 0),
      totalSuperDodges: clampSafeInt(raw.stats?.totalSuperDodges, 0, 100_000, 0),
      totalRuns: clampSafeInt(raw.stats?.totalRuns, 0, 100_000, 0),
      totalVictories: clampSafeInt(raw.stats?.totalVictories, 0, 100_000, 0),
      bossesDefeated: clampSafeInt(raw.stats?.bossesDefeated, 0, 50_000, 0),
      collectiblesFound: clampSafeInt(raw.stats?.collectiblesFound, 0, 1_000_000, 0),
      bestCombo: clampSafeInt(raw.stats?.bestCombo, 0, 10_000, 0),
      bestScore: clampSafeInt(raw.stats?.bestScore, 0, 2_000_000, 0),
      secretCleared: clampSafeInt(raw.stats?.secretCleared, 0, 10_000, 0),
    },
    accessibility: normalizeAccessibilitySettings(raw.accessibility),
    history: Array.isArray(raw.history) ? raw.history.slice(0, 25) : [],
  };
}

export function loadLocalProfile(): PlayerProfile {
  if (typeof window === "undefined") return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    return migrateProfile(JSON.parse(raw) as Partial<PlayerProfile>);
  } catch {
    return createDefaultProfile();
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTodayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getWeekKey(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function applyRewardAndXp(
  profile: PlayerProfile,
  reward: MissionReward,
): { profile: PlayerProfile; leveledUp: boolean; levelsGained: number } {
  let level = profile.level;
  let xp = profile.currencies.xp + Math.max(0, Math.floor(reward.xp));
  let skillPoints = profile.skillPoints;
  let levelsGained = 0;

  while (xp >= xpRequiredForLevel(level) && level < 50) {
    xp -= xpRequiredForLevel(level);
    level++;
    skillPoints++;
    levelsGained++;
  }

  return {
    leveledUp: levelsGained > 0,
    levelsGained,
    profile: {
      ...profile,
      level,
      skillPoints,
      currencies: {
        gold: profile.currencies.gold + Math.max(0, Math.floor(reward.gold)),
        gems: profile.currencies.gems + Math.max(0, Math.floor(reward.gems)),
        xp,
        tokens: profile.currencies.tokens + Math.max(0, Math.floor(reward.tokens)),
      },
    },
  };
}

export function canClaimDailyLogin(profile: PlayerProfile, now: Date = new Date()): boolean {
  return profile.lastLoginDate !== getTodayKey(now);
}

export function claimDailyLogin(
  profile: PlayerProfile,
  now: Date = new Date(),
): { ok: boolean; profile: PlayerProfile; reward?: MissionReward; streakDay?: number } {
  const today = getTodayKey(now);
  if (profile.lastLoginDate === today) {
    return { ok: false, profile };
  }

  let nextStreak = 1;
  if (profile.lastLoginDate) {
    const prevDate = new Date(`${profile.lastLoginDate}T00:00:00Z`);
    const curDate = new Date(`${today}T00:00:00Z`);
    const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / 86400000);
    if (diffDays === 1) {
      nextStreak = (profile.loginStreak % 7) + 1;
    }
  }

  const reward = DAILY_CALENDAR_REWARDS[(nextStreak - 1) % DAILY_CALENDAR_REWARDS.length];
  const applied = applyRewardAndXp(
    {
      ...profile,
      lastLoginDate: today,
      loginStreak: nextStreak,
    },
    reward,
  );

  return { ok: true, profile: applied.profile, reward, streakDay: nextStreak };
}

export function recordRunCompletion(
  profile: PlayerProfile,
  input: {
    missionId: string;
    outcome: "victory" | "defeat";
    score: number;
    kills: number;
    perfectDashes: number;
    maxCombo: number;
    collectiblesPicked: number;
    bossesDefeated: number;
    optionalGoalMet: boolean;
    runGoldEarned: number;
    runGemsEarned: number;
    runXpEarned: number;
    runTokensEarned: number;
  },
  now: Date = new Date(),
): {
  profile: PlayerProfile;
  totalAwarded: MissionReward;
  leveledUp: boolean;
} {
  const mission = getMissionById(input.missionId);
  const today = getTodayKey(now);
  const week = getWeekKey(now);

  let gold = input.runGoldEarned;
  let gems = input.runGemsEarned;
  let xp = input.runXpEarned;
  let tokens = input.runTokensEarned;

  const completedMissions = [...profile.completedMissions];
  const perfectMissions = [...profile.perfectMissions];
  const dailyCompletions = { ...profile.dailyCompletions };
  const weeklyCompletions = { ...profile.weeklyCompletions };

  if (input.outcome === "victory") {
    let eligibleForFullReward = false;
    if (mission.category === "daily") {
      if (dailyCompletions[mission.id] !== today) {
        dailyCompletions[mission.id] = today;
        eligibleForFullReward = true;
      }
    } else if (mission.category === "weekly") {
      if (weeklyCompletions[mission.id] !== week) {
        weeklyCompletions[mission.id] = week;
        eligibleForFullReward = true;
      }
    } else if (!completedMissions.includes(mission.id)) {
      eligibleForFullReward = true;
    }

    if (!completedMissions.includes(mission.id)) {
      completedMissions.push(mission.id);
    }

    if (eligibleForFullReward) {
      gold += mission.reward.gold;
      gems += mission.reward.gems;
      xp += mission.reward.xp;
      tokens += mission.reward.tokens;
    } else {
      // Repeat clear earns 35% Gold & XP so replay stays rewarding without infinite gem/token exploits
      gold += Math.round(mission.reward.gold * 0.35);
      xp += Math.round(mission.reward.xp * 0.35);
    }

    if (input.optionalGoalMet && !perfectMissions.includes(mission.id)) {
      perfectMissions.push(mission.id);
      gold += mission.bonusReward.gold;
      gems += mission.bonusReward.gems;
      xp += mission.bonusReward.xp;
      tokens += mission.bonusReward.tokens;
    }
  }

  const totalAwarded: MissionReward = { gold, gems, xp, tokens };
  const isSecretClear = input.outcome === "victory" && mission.category === "secret" ? 1 : 0;

  const updatedBase: PlayerProfile = {
    ...profile,
    completedMissions,
    perfectMissions,
    dailyCompletions,
    weeklyCompletions,
    stats: {
      totalKills: profile.stats.totalKills + input.kills,
      totalSuperDodges: profile.stats.totalSuperDodges + input.perfectDashes,
      totalRuns: profile.stats.totalRuns + 1,
      totalVictories: profile.stats.totalVictories + (input.outcome === "victory" ? 1 : 0),
      bossesDefeated: profile.stats.bossesDefeated + input.bossesDefeated,
      collectiblesFound: profile.stats.collectiblesFound + input.collectiblesPicked,
      bestCombo: Math.max(profile.stats.bestCombo, input.maxCombo),
      bestScore: Math.max(profile.stats.bestScore, input.score),
      secretCleared: profile.stats.secretCleared + isSecretClear,
    },
    history: [
      {
        missionId: input.missionId,
        outcome: input.outcome,
        score: input.score,
        goldEarned: gold,
        xpEarned: xp,
        timestamp: now.toISOString(),
      },
      ...profile.history,
    ].slice(0, 25),
  };

  const applied = applyRewardAndXp(updatedBase, totalAwarded);
  return {
    profile: applied.profile,
    totalAwarded,
    leveledUp: applied.leveledUp,
  };
}

export function getAchievementProgress(
  profile: PlayerProfile,
  ach: AchievementDefinition,
): number {
  switch (ach.statKey) {
    case "totalKills":
      return profile.stats.totalKills;
    case "totalSuperDodges":
      return profile.stats.totalSuperDodges;
    case "completedMissionsCount":
      return profile.completedMissions.length;
    case "collectiblesFound":
      return profile.stats.collectiblesFound;
    case "bestCombo":
      return profile.stats.bestCombo;
    case "level":
      return profile.level;
    case "bossesDefeated":
      return profile.stats.bossesDefeated;
    case "loginStreak":
      return profile.loginStreak;
    case "itemsOwnedCount":
      return Object.keys(profile.ownedItems).length;
    case "secretCleared":
      return profile.stats.secretCleared;
  }
}

export function claimAchievement(
  profile: PlayerProfile,
  achId: string,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  const ach = ACHIEVEMENT_CATALOG.find((a) => a.id === achId);
  if (!ach) return { ok: false, profile, reason: "unknown_achievement" };
  if (profile.claimedAchievements.includes(achId)) {
    return { ok: false, profile, reason: "already_claimed" };
  }
  if (getAchievementProgress(profile, ach) < ach.target) {
    return { ok: false, profile, reason: "not_completed" };
  }

  const applied = applyRewardAndXp(
    {
      ...profile,
      claimedAchievements: [...profile.claimedAchievements, achId],
    },
    ach.reward,
  );
  return { ok: true, profile: applied.profile };
}

export function addCoinsToProfile(
  profile: PlayerProfile,
  goldDelta: number,
  gemsDelta = 0,
  xpDelta = 0,
): PlayerProfile {
  return applyRewardAndXp(profile, {
    gold: Math.max(0, Math.floor(goldDelta)),
    gems: Math.max(0, Math.floor(gemsDelta)),
    xp: Math.max(0, Math.floor(xpDelta)),
    tokens: 0,
  }).profile;
}

export function buyCharacter(
  profile: PlayerProfile,
  characterId: CharacterId,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  const charDef = getCharacterById(characterId);
  if (charDef.id !== characterId) {
    return { ok: false, profile, reason: "unknown_character" };
  }
  if (profile.ownedCharacters.includes(characterId)) {
    return { ok: false, profile, reason: "already_owned" };
  }
  if (charDef.unlockLevel && profile.level < charDef.unlockLevel) {
    return { ok: false, profile, reason: "level_too_low" };
  }
  if (profile.currencies.gold < charDef.costGold) {
    return { ok: false, profile, reason: "insufficient_funds" };
  }

  return {
    ok: true,
    profile: {
      ...profile,
      currencies: {
        ...profile.currencies,
        gold: profile.currencies.gold - charDef.costGold,
      },
      ownedCharacters: [...profile.ownedCharacters, characterId],
      equippedCharacter: characterId,
    },
  };
}

export function equipCharacter(
  profile: PlayerProfile,
  characterId: CharacterId,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  if (!profile.ownedCharacters.includes(characterId)) {
    return { ok: false, profile, reason: "not_owned" };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      equippedCharacter: characterId,
    },
  };
}

export function buyOrUpgradeItem(
  profile: PlayerProfile,
  itemId: string,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  const def = getEquipmentById(itemId);
  if (!def) return { ok: false, profile, reason: "unknown_item" };

  const currentLevel = profile.ownedItems[itemId] ?? 0;
  if (currentLevel === 0) {
    if (profile.currencies.gold < def.costGold || profile.currencies.gems < def.costGems) {
      return { ok: false, profile, reason: "insufficient_funds" };
    }
    return {
      ok: true,
      profile: {
        ...profile,
        currencies: {
          ...profile.currencies,
          gold: profile.currencies.gold - def.costGold,
          gems: profile.currencies.gems - def.costGems,
        },
        ownedItems: { ...profile.ownedItems, [itemId]: 1 },
        weaponUpgrades:
          def.slot === "weapon"
            ? {
                ...profile.weaponUpgrades,
                [itemId]: profile.weaponUpgrades[itemId] ?? getDefaultWeaponUpgrades(),
              }
            : profile.weaponUpgrades,
        equipped: { ...profile.equipped, [def.slot]: itemId },
      },
    };
  }

  if (currentLevel >= 5) {
    return { ok: false, profile, reason: "max_level" };
  }
  const upgradeGold = 90 * currentLevel;
  if (profile.currencies.gold < upgradeGold) {
    return { ok: false, profile, reason: "insufficient_gold" };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      currencies: {
        ...profile.currencies,
        gold: profile.currencies.gold - upgradeGold,
      },
      ownedItems: { ...profile.ownedItems, [itemId]: currentLevel + 1 },
    },
  };
}

export function upgradeWeaponStat(
  profile: PlayerProfile,
  weaponId: string,
  track: WeaponUpgradeTrack,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  const def = getEquipmentById(weaponId);
  if (!def || def.slot !== "weapon") {
    return { ok: false, profile, reason: "unknown_weapon" };
  }
  if (!profile.ownedItems[weaponId]) {
    return { ok: false, profile, reason: "not_owned" };
  }

  const currentTracks = getWeaponUpgrades(profile, weaponId);
  const trackLevel = currentTracks[track];
  if (trackLevel >= MAX_WEAPON_UPGRADE_LEVEL) {
    return { ok: false, profile, reason: "max_level" };
  }

  const cost = getWeaponUpgradeCost(trackLevel);
  if (profile.currencies.gold < cost) {
    return { ok: false, profile, reason: "insufficient_funds" };
  }

  const nextTracks = {
    ...currentTracks,
    [track]: trackLevel + 1,
  };

  return {
    ok: true,
    profile: {
      ...profile,
      currencies: {
        ...profile.currencies,
        gold: profile.currencies.gold - cost,
      },
      weaponUpgrades: {
        ...profile.weaponUpgrades,
        [weaponId]: nextTracks,
      },
    },
  };
}

export function equipItem(profile: PlayerProfile, itemId: string): PlayerProfile {
  const def = getEquipmentById(itemId);
  if (!def || !profile.ownedItems[itemId]) return profile;
  return {
    ...profile,
    equipped: {
      ...profile.equipped,
      [def.slot]: itemId,
    },
  };
}

export function buyOrEquipSkin(
  profile: PlayerProfile,
  skinId: string,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  const skin = getSkinById(skinId);
  if (profile.ownedSkins.includes(skin.id)) {
    return {
      ok: true,
      profile: { ...profile, equippedSkin: skin.id },
    };
  }
  if (skin.unlockLevel && profile.level < skin.unlockLevel) {
    return { ok: false, profile, reason: "level_too_low" };
  }
  if (profile.currencies.gold < skin.costGold || profile.currencies.gems < skin.costGems) {
    return { ok: false, profile, reason: "insufficient_funds" };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      currencies: {
        ...profile.currencies,
        gold: profile.currencies.gold - skin.costGold,
        gems: profile.currencies.gems - skin.costGems,
      },
      ownedSkins: [...profile.ownedSkins, skin.id],
      equippedSkin: skin.id,
    },
  };
}

export function buyOrUpgradeSkill(
  profile: PlayerProfile,
  skillId: SkillId,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  const skill = getSkillById(skillId) ?? SKILL_TREE.find((s) => s.id === skillId);
  if (!skill) return { ok: false, profile, reason: "unknown_skill" };

  const curLevel =
    profile.skillLevels?.[skillId] ?? (profile.unlockedSkills.includes(skillId) ? 1 : 0);

  if (curLevel >= skill.maxLevel) {
    return { ok: false, profile, reason: "max_level" };
  }
  if (profile.level < skill.minLevel) {
    return { ok: false, profile, reason: "level_too_low" };
  }
  if (skill.requires && !profile.unlockedSkills.includes(skill.requires)) {
    return { ok: false, profile, reason: "missing_prerequisite" };
  }

  const goldCost = getSkillUpgradeCost(skill, curLevel);
  const tokenCost = curLevel === 0 ? skill.costTokens : 0;
  if (profile.currencies.gold < goldCost || profile.currencies.tokens < tokenCost) {
    return { ok: false, profile, reason: "insufficient_funds" };
  }

  const unlockedSkills = profile.unlockedSkills.includes(skillId)
    ? profile.unlockedSkills
    : [...profile.unlockedSkills, skillId];

  return {
    ok: true,
    profile: {
      ...profile,
      currencies: {
        ...profile.currencies,
        tokens: profile.currencies.tokens - tokenCost,
        gold: profile.currencies.gold - goldCost,
      },
      unlockedSkills,
      skillLevels: {
        ...profile.skillLevels,
        [skillId]: curLevel + 1,
      },
    },
  };
}

export function unlockSkill(
  profile: PlayerProfile,
  skillId: SkillId,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  if (profile.unlockedSkills.includes(skillId)) {
    return { ok: false, profile, reason: "already_unlocked" };
  }
  return buyOrUpgradeSkill(profile, skillId);
}
