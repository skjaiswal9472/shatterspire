import type {
  AchievementDefinition,
  CharacterDefinition,
  CharacterId,
  EquipmentDefinition,
  MissionReward,
  PlayerProfile,
  SkillDefinition,
  SkillId,
  SkinDefinition,
  WeaponUpgradeLevels,
  WeaponUpgradeTrack,
} from "@/game/types";

export const MAX_WEAPON_UPGRADE_LEVEL = 5;

export const CHARACTER_CATALOG: CharacterDefinition[] = [
  {
    id: "char_aria",
    rarity: "common",
    isDefault: true,
    costGold: 0,
    hpBonus: 0,
    speedBonus: 0,
    attackBonus: 0,
    defenseBonus: 0,
    specialId: "sky_blast",
    armorColor: "#1e293b",
    trimColor: "#f59e0b",
    glowColor: "#38bdf8",
    capeColor: "#0284c7",
  },
  {
    id: "char_bram",
    rarity: "common",
    costGold: 180,
    hpBonus: 30,
    speedBonus: -0.04,
    attackBonus: 0.02,
    defenseBonus: 0.12,
    specialId: "shield_slam",
    armorColor: "#334155",
    trimColor: "#cbd5e1",
    glowColor: "#60a5fa",
    capeColor: "#1d4ed8",
  },
  {
    id: "char_lyra",
    rarity: "rare",
    costGold: 340,
    hpBonus: -10,
    speedBonus: 0.12,
    attackBonus: 0.06,
    defenseBonus: 0,
    specialId: "tempest_dash",
    armorColor: "#064e3b",
    trimColor: "#a7f3d0",
    glowColor: "#34d399",
    capeColor: "#059669",
  },
  {
    id: "char_kael",
    rarity: "epic",
    costGold: 540,
    unlockLevel: 2,
    hpBonus: 0,
    speedBonus: 0.04,
    attackBonus: 0.14,
    defenseBonus: 0.05,
    specialId: "ember_nova",
    armorColor: "#451a03",
    trimColor: "#fdba74",
    glowColor: "#fb923c",
    capeColor: "#dc2626",
  },
  {
    id: "char_orion",
    rarity: "legendary",
    costGold: 820,
    unlockLevel: 3,
    hpBonus: 15,
    speedBonus: 0.06,
    attackBonus: 0.12,
    defenseBonus: 0.08,
    specialId: "starfall_surge",
    armorColor: "#1e1b4b",
    trimColor: "#fde047",
    glowColor: "#e879f9",
    capeColor: "#7e22ce",
  },
];

export const EQUIPMENT_CATALOG: EquipmentDefinition[] = [
  // Weapons (Starter + 8 Progression Swords)
  {
    id: "wpn_bronze",
    slot: "weapon",
    rarity: "common",
    costGold: 0,
    costGems: 0,
    attackBonus: 0,
    attackSpeedBonus: 0,
    critChanceBonus: 0.03,
    specialBonus: 0,
    specialEffect: "none",
    bladeStyle: "standard",
    hpBonus: 0,
    speedBonus: 0,
    dashBonus: 0,
    bladeColor: "#38bdf8",
    trimColor: "#f59e0b",
  },
  {
    id: "wpn_wood",
    slot: "weapon",
    rarity: "common",
    costGold: 60,
    costGems: 0,
    attackBonus: 0.08,
    attackSpeedBonus: 0.1,
    critChanceBonus: 0.05,
    specialBonus: 0.04,
    specialEffect: "quick_swing",
    bladeStyle: "oak",
    hpBonus: 0,
    speedBonus: 0.03,
    dashBonus: 0,
    bladeColor: "#d97706",
    trimColor: "#fde68a",
  },
  {
    id: "wpn_iron",
    slot: "weapon",
    rarity: "common",
    costGold: 130,
    costGems: 0,
    attackBonus: 0.14,
    attackSpeedBonus: 0.05,
    critChanceBonus: 0.06,
    specialBonus: 0.06,
    specialEffect: "heavy_knockback",
    bladeStyle: "iron",
    hpBonus: 5,
    speedBonus: 0.02,
    dashBonus: 0,
    bladeColor: "#cbd5e1",
    trimColor: "#64748b",
  },
  {
    id: "wpn_skyedge",
    slot: "weapon",
    rarity: "rare",
    costGold: 220,
    costGems: 0,
    attackBonus: 0.2,
    attackSpeedBonus: 0.09,
    critChanceBonus: 0.09,
    specialBonus: 0.08,
    specialEffect: "sky_slash",
    bladeStyle: "slender",
    hpBonus: 0,
    speedBonus: 0.05,
    dashBonus: 0.03,
    bladeColor: "#22d3ee",
    trimColor: "#e2e8f0",
  },
  {
    id: "wpn_sunfire",
    slot: "weapon",
    rarity: "rare",
    costGold: 360,
    costGems: 0,
    attackBonus: 0.3,
    attackSpeedBonus: 0.1,
    critChanceBonus: 0.12,
    specialBonus: 0.12,
    specialEffect: "burn",
    bladeStyle: "flame",
    hpBonus: 10,
    speedBonus: 0.06,
    dashBonus: 0,
    bladeColor: "#fb923c",
    trimColor: "#fde047",
  },
  {
    id: "wpn_frostbite",
    slot: "weapon",
    rarity: "epic",
    costGold: 480,
    costGems: 0,
    attackBonus: 0.36,
    attackSpeedBonus: 0.13,
    critChanceBonus: 0.14,
    specialBonus: 0.14,
    specialEffect: "chill",
    bladeStyle: "frost",
    hpBonus: 12,
    speedBonus: 0.06,
    dashBonus: 0.04,
    bladeColor: "#67e8f9",
    trimColor: "#bae6fd",
  },
  {
    id: "wpn_stormcaller",
    slot: "weapon",
    rarity: "epic",
    costGold: 560,
    costGems: 0,
    attackBonus: 0.4,
    attackSpeedBonus: 0.15,
    critChanceBonus: 0.16,
    specialBonus: 0.16,
    specialEffect: "chain_spark",
    bladeStyle: "thunder",
    hpBonus: 10,
    speedBonus: 0.08,
    dashBonus: 0.06,
    bladeColor: "#facc15",
    trimColor: "#38bdf8",
  },
  {
    id: "wpn_shadow",
    slot: "weapon",
    rarity: "legendary",
    costGold: 720,
    costGems: 0,
    attackBonus: 0.46,
    attackSpeedBonus: 0.17,
    critChanceBonus: 0.22,
    specialBonus: 0.18,
    specialEffect: "life_drain",
    bladeStyle: "shadow",
    hpBonus: 15,
    speedBonus: 0.09,
    dashBonus: 0.08,
    bladeColor: "#c084fc",
    trimColor: "#f472b6",
  },
  {
    id: "wpn_astral",
    slot: "weapon",
    rarity: "legendary",
    costGold: 920,
    costGems: 0,
    attackBonus: 0.55,
    attackSpeedBonus: 0.2,
    critChanceBonus: 0.25,
    specialBonus: 0.24,
    specialEffect: "dragon_blast",
    bladeStyle: "dragon",
    hpBonus: 20,
    speedBonus: 0.1,
    dashBonus: 0.08,
    bladeColor: "#f59e0b",
    trimColor: "#fef08a",
  },
  // Armor
  {
    id: "arm_tunic",
    slot: "armor",
    rarity: "common",
    costGold: 0,
    costGems: 0,
    attackBonus: 0,
    hpBonus: 0,
    speedBonus: 0,
    dashBonus: 0,
    bladeColor: "#38bdf8",
    trimColor: "#f59e0b",
  },
  {
    id: "arm_frostplate",
    slot: "armor",
    rarity: "rare",
    costGold: 160,
    costGems: 0,
    attackBonus: 0,
    hpBonus: 25,
    speedBonus: 0,
    dashBonus: 0,
    bladeColor: "#38bdf8",
    trimColor: "#bae6fd",
  },
  {
    id: "arm_obsidian",
    slot: "armor",
    rarity: "epic",
    costGold: 340,
    costGems: 18,
    attackBonus: 0.08,
    hpBonus: 45,
    speedBonus: 0.04,
    dashBonus: 0.05,
    bladeColor: "#fb7185",
    trimColor: "#f59e0b",
  },
  {
    id: "arm_starlight",
    slot: "armor",
    rarity: "legendary",
    costGold: 580,
    costGems: 42,
    attackBonus: 0.15,
    hpBonus: 70,
    speedBonus: 0.08,
    dashBonus: 0.1,
    bladeColor: "#fbbf24",
    trimColor: "#fef08a",
  },
  // Charms
  {
    id: "chm_pebble",
    slot: "charm",
    rarity: "common",
    costGold: 0,
    costGems: 0,
    attackBonus: 0,
    hpBonus: 0,
    speedBonus: 0,
    dashBonus: 0,
    bladeColor: "#38bdf8",
    trimColor: "#f59e0b",
  },
  {
    id: "chm_volt",
    slot: "charm",
    rarity: "rare",
    costGold: 170,
    costGems: 0,
    attackBonus: 0.06,
    hpBonus: 10,
    speedBonus: 0.08,
    dashBonus: 0.1,
    bladeColor: "#facc15",
    trimColor: "#fef08a",
  },
  {
    id: "chm_chrono",
    slot: "charm",
    rarity: "legendary",
    costGold: 480,
    costGems: 35,
    attackBonus: 0.14,
    hpBonus: 20,
    speedBonus: 0.12,
    dashBonus: 0.22,
    bladeColor: "#a78bfa",
    trimColor: "#f5d0fe",
  },
];

export const SKIN_CATALOG: SkinDefinition[] = [
  {
    id: "skin_azure",
    rarity: "common",
    costGold: 0,
    costGems: 0,
    armorColor: "#1e293b",
    trimColor: "#f59e0b",
    glowColor: "#38bdf8",
    capeColor: "#0284c7",
  },
  {
    id: "skin_solar",
    rarity: "rare",
    costGold: 220,
    costGems: 15,
    armorColor: "#451a03",
    trimColor: "#fde047",
    glowColor: "#fb923c",
    capeColor: "#dc2626",
  },
  {
    id: "skin_frost",
    rarity: "epic",
    costGold: 320,
    costGems: 25,
    unlockLevel: 2,
    armorColor: "#0f172a",
    trimColor: "#e0f2fe",
    glowColor: "#67e8f9",
    capeColor: "#0ea5e9",
  },
  {
    id: "skin_twilight",
    rarity: "legendary",
    costGold: 450,
    costGems: 45,
    unlockLevel: 4,
    armorColor: "#1e1b4b",
    trimColor: "#f0abfc",
    glowColor: "#d946ef",
    capeColor: "#7e22ce",
  },
];

export const SKILL_TREE: SkillDefinition[] = [
  {
    id: "blade_mastery",
    category: "combat",
    minLevel: 1,
    maxLevel: 5,
    costTokens: 0,
    costGold: 90,
    upgradeGoldBase: 75,
  },
  {
    id: "double_strike",
    category: "combat",
    minLevel: 1,
    maxLevel: 5,
    costTokens: 0,
    costGold: 150,
    upgradeGoldBase: 100,
    requires: "blade_mastery",
  },
  {
    id: "critical_strike",
    category: "combat",
    minLevel: 1,
    maxLevel: 5,
    costTokens: 0,
    costGold: 130,
    upgradeGoldBase: 90,
  },
  {
    id: "swift_foot",
    category: "mobility",
    minLevel: 1,
    maxLevel: 5,
    costTokens: 0,
    costGold: 80,
    upgradeGoldBase: 70,
  },
  {
    id: "double_jump",
    category: "mobility",
    minLevel: 1,
    maxLevel: 3,
    costTokens: 0,
    costGold: 140,
    upgradeGoldBase: 110,
  },
  {
    id: "vitality_1",
    category: "defense",
    minLevel: 1,
    maxLevel: 5,
    costTokens: 0,
    costGold: 80,
    upgradeGoldBase: 70,
  },
  {
    id: "guardian_shield",
    category: "defense",
    minLevel: 2,
    maxLevel: 5,
    costTokens: 0,
    costGold: 180,
    upgradeGoldBase: 110,
    requires: "vitality_1",
  },
  {
    id: "healing_wave",
    category: "active",
    minLevel: 1,
    maxLevel: 5,
    costTokens: 0,
    costGold: 160,
    upgradeGoldBase: 105,
    cooldownSec: 12,
    activeKey: "H",
  },
  {
    id: "whirlwind_skill",
    category: "active",
    minLevel: 2,
    maxLevel: 5,
    costTokens: 0,
    costGold: 220,
    upgradeGoldBase: 120,
    cooldownSec: 3.5,
    activeKey: "Q",
    requires: "blade_mastery",
  },
  {
    id: "echo_refund",
    category: "utility",
    minLevel: 2,
    maxLevel: 5,
    costTokens: 0,
    costGold: 160,
    upgradeGoldBase: 95,
    requires: "swift_foot",
  },
  {
    id: "coin_magnet",
    category: "utility",
    minLevel: 1,
    maxLevel: 5,
    costTokens: 0,
    costGold: 110,
    upgradeGoldBase: 85,
  },
];

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: "ach_first_blood",
    category: "beginner",
    target: 5,
    statKey: "totalKills",
    reward: { gold: 80, gems: 5, xp: 60, tokens: 1 },
  },
  {
    id: "ach_first_mission",
    category: "mission",
    target: 1,
    statKey: "completedMissionsCount",
    reward: { gold: 120, gems: 10, xp: 100, tokens: 1 },
  },
  {
    id: "ach_dodge_spark",
    category: "combat",
    target: 5,
    statKey: "totalSuperDodges",
    reward: { gold: 140, gems: 12, xp: 120, tokens: 1 },
  },
  {
    id: "ach_combo_king",
    category: "mastery",
    target: 12,
    statKey: "bestCombo",
    reward: { gold: 200, gems: 18, xp: 160, tokens: 2 },
  },
  {
    id: "ach_gem_finder",
    category: "exploration",
    target: 6,
    statKey: "collectiblesFound",
    reward: { gold: 150, gems: 15, xp: 120, tokens: 1 },
  },
  {
    id: "ach_gear_collector",
    category: "collection",
    target: 5,
    statKey: "itemsOwnedCount",
    reward: { gold: 180, gems: 20, xp: 150, tokens: 2 },
  },
  {
    id: "ach_slayer_50",
    category: "combat",
    target: 50,
    statKey: "totalKills",
    reward: { gold: 300, gems: 25, xp: 240, tokens: 2 },
  },
  {
    id: "ach_boss_bane",
    category: "mastery",
    target: 1,
    statKey: "bossesDefeated",
    reward: { gold: 320, gems: 30, xp: 280, tokens: 3 },
  },
  {
    id: "ach_level_5",
    category: "special",
    target: 5,
    statKey: "level",
    reward: { gold: 350, gems: 35, xp: 0, tokens: 3 },
  },
  {
    id: "ach_streak_3",
    category: "special",
    target: 3,
    statKey: "loginStreak",
    reward: { gold: 220, gems: 25, xp: 180, tokens: 2 },
  },
  {
    id: "ach_mission_5",
    category: "mission",
    target: 5,
    statKey: "completedMissionsCount",
    reward: { gold: 400, gems: 40, xp: 350, tokens: 4 },
  },
  {
    id: "ach_secret_echo",
    category: "hidden",
    hidden: true,
    target: 1,
    statKey: "secretCleared",
    reward: { gold: 500, gems: 55, xp: 500, tokens: 5 },
  },
];

export const DAILY_CALENDAR_REWARDS: MissionReward[] = [
  { gold: 80, gems: 5, xp: 50, tokens: 0 },
  { gold: 120, gems: 8, xp: 75, tokens: 1 },
  { gold: 160, gems: 12, xp: 100, tokens: 1 },
  { gold: 220, gems: 16, xp: 130, tokens: 1 },
  { gold: 280, gems: 22, xp: 170, tokens: 2 },
  { gold: 350, gems: 28, xp: 220, tokens: 2 },
  { gold: 550, gems: 50, xp: 350, tokens: 4 },
];

export function xpRequiredForLevel(level: number): number {
  return Math.round(140 * Math.pow(1.28, Math.max(0, level - 1)));
}

export function getCharacterById(id: string): CharacterDefinition {
  return CHARACTER_CATALOG.find((c) => c.id === id) ?? CHARACTER_CATALOG[0];
}

export function getEquipmentById(id: string): EquipmentDefinition | undefined {
  return EQUIPMENT_CATALOG.find((e) => e.id === id);
}

export function getSkinById(id: string): SkinDefinition {
  return SKIN_CATALOG.find((s) => s.id === id) ?? SKIN_CATALOG[0];
}

export function getSkillById(id: SkillId): SkillDefinition | undefined {
  return SKILL_TREE.find((s) => s.id === id);
}

export function getDefaultWeaponUpgrades(): WeaponUpgradeLevels {
  return { damage: 0, speed: 0, crit: 0, special: 0 };
}

export function getWeaponUpgrades(
  profile: Pick<PlayerProfile, "weaponUpgrades"> | null | undefined,
  weaponId: string,
): WeaponUpgradeLevels {
  const raw = profile?.weaponUpgrades?.[weaponId];
  return {
    damage: raw?.damage ?? 0,
    speed: raw?.speed ?? 0,
    crit: raw?.crit ?? 0,
    special: raw?.special ?? 0,
  };
}

export function getWeaponUpgradeCost(currentTrackLevel: number): number {
  return 55 + currentTrackLevel * 45;
}

export function getSkillUpgradeCost(skill: SkillDefinition, currentLevel: number): number {
  if (currentLevel <= 0) return skill.costGold;
  return skill.upgradeGoldBase + currentLevel * 55;
}

export function getWeaponEffectiveStats(
  weaponId: string,
  profile?: Pick<PlayerProfile, "ownedItems" | "weaponUpgrades"> | null,
): {
  damageBonus: number;
  attackSpeedBonus: number;
  critChanceBonus: number;
  specialBonus: number;
  upgradeSum: number;
  nextPreview: Record<WeaponUpgradeTrack, number>;
} {
  const def = getEquipmentById(weaponId);
  const baseLv = Math.max(1, profile?.ownedItems?.[weaponId] ?? 1);
  const upg = getWeaponUpgrades(profile, weaponId);
  const legacyScale = 1 + (baseLv - 1) * 0.14;

  const damageBonus = (def?.attackBonus ?? 0) * legacyScale + upg.damage * 0.08;
  const attackSpeedBonus = (def?.attackSpeedBonus ?? 0) + upg.speed * 0.04;
  const critChanceBonus = (def?.critChanceBonus ?? 0.03) + upg.crit * 0.04;
  const specialBonus = (def?.specialBonus ?? 0) + upg.special * 0.08;

  return {
    damageBonus,
    attackSpeedBonus,
    critChanceBonus,
    specialBonus,
    upgradeSum: upg.damage + upg.speed + upg.crit + upg.special,
    nextPreview: {
      damage: damageBonus + 0.08,
      speed: attackSpeedBonus + 0.04,
      crit: critChanceBonus + 0.04,
      special: specialBonus + 0.08,
    },
  };
}
