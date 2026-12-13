export type ScreenState =
  | "title"
  | "playing"
  | "paused"
  | "relic_draft"
  | "victory"
  | "defeat";

export type HubModalState =
  | "none"
  | "shop"
  | "missions"
  | "profile"
  | "rewards"
  | "inventory"
  | "achievements"
  | "progression"
  | "settings"
  | "leaderboard"
  | "feedback";

export type LocaleCode = "en" | "es" | "ar" | "pseudo";

export type GraphicsQuality = "low" | "medium" | "high" | "ultra";

export interface GraphicsPreferences {
  quality: GraphicsQuality;
  resolutionScale: number; // 0.65 to 1.0
  shadowQuality: "off" | "low" | "high";
  antialias: boolean;
  particleDensity: number; // 0.35 to 1.3
  viewDistance: number; // 70 to 150
  postBloomTint: boolean;
  bloomEnabled?: boolean;
  toonOutlines?: boolean;
  vignetteGrade?: boolean;
  filmGrain?: boolean;
}

export interface AccessibilitySettings {
  shakeIntensity: number; // 0.0 to 1.0
  flashIntensity: number; // 0.0 to 1.0
  reducedMotion: boolean;
  colorblindTelegraphs: boolean;
  audioSubtitles: boolean;
  damageNumbers: boolean;
  softLockOn: boolean;
}

export interface DamageNumberEvent {
  id: string;
  xPct: number;
  yPct: number;
  amount: number;
  isCrit: boolean;
  isHeal?: boolean;
  isSuper?: boolean;
  color: string;
}

export interface PerformanceMetrics {
  avgFps: number;
  low1PctFps: number;
  avgFrameMs: number;
  worstFrameMs?: number;
  drawCalls: number;
  geometries: number;
  textures: number;
  pooledSparksActive: number;
}

export type ArenaBiome = "sunspire" | "frostlight" | "obsidian" | "stormwatch" | "twilight";

export type WeatherType = "sun_dust" | "snow" | "embers" | "rain" | "void_stars";

export type EnemyArchetype =
  | "training_dummy"
  | "skitter"
  | "weaver"
  | "crusher"
  | "phantom"
  | "shrine"
  | "warden_boss"
  | "twilight_boss";

export type RelicId =
  | "echo_blades"
  | "volt_step"
  | "siphon_core"
  | "chrono_edge"
  | "titan_breaker"
  | "astral_surge";

export interface RelicDefinition {
  id: RelicId;
  accent: string;
  icon: "sword" | "zap" | "heart" | "clock" | "flame" | "wind";
}

export type OnboardingStepId = "move" | "strike" | "perfect_dash" | "complete";

export type MissionCategory =
  | "story"
  | "side"
  | "daily"
  | "weekly"
  | "challenge"
  | "event"
  | "secret";

export type MissionDifficulty = "easy" | "normal" | "hard" | "heroic";

export interface MissionReward {
  gold: number;
  gems: number;
  xp: number;
  tokens: number;
}

export interface MissionDefinition {
  id: string;
  category: MissionCategory;
  difficulty: MissionDifficulty;
  biome: ArenaBiome;
  weather: WeatherType;
  waves: number;
  timeLimitSec?: number;
  collectibleTarget?: number;
  perfectDodgeTarget?: number;
  shrineTarget?: number;
  bossArchetype?: "warden_boss" | "twilight_boss";
  optionalGoalType: "high_hp" | "super_dodges" | "combo" | "collectibles";
  optionalGoalTarget: number;
  unlockRequirement?: {
    missionId?: string;
    minLevel?: number;
    minPerfectDodges?: number;
  };
  reward: MissionReward;
  bonusReward: MissionReward;
}

export type ItemSlot = "weapon" | "armor" | "charm";
export type ItemRarity = "common" | "rare" | "epic" | "legendary";

export type CharacterId =
  | "char_aria"
  | "char_bram"
  | "char_lyra"
  | "char_kael"
  | "char_orion";

export type CharacterSpecialId =
  | "sky_blast"
  | "shield_slam"
  | "tempest_dash"
  | "ember_nova"
  | "starfall_surge";

export interface CharacterDefinition {
  id: CharacterId;
  rarity: ItemRarity;
  isDefault?: boolean;
  costGold: number;
  unlockLevel?: number;
  hpBonus: number;
  speedBonus: number;
  attackBonus: number;
  defenseBonus: number;
  specialId: CharacterSpecialId;
  armorColor: string;
  trimColor: string;
  glowColor: string;
  capeColor: string;
}

export type WeaponSpecialEffect =
  | "none"
  | "quick_swing"
  | "heavy_knockback"
  | "sky_slash"
  | "burn"
  | "chill"
  | "chain_spark"
  | "life_drain"
  | "dragon_blast";

export type BladeStyle =
  | "standard"
  | "oak"
  | "iron"
  | "slender"
  | "flame"
  | "frost"
  | "thunder"
  | "shadow"
  | "dragon";

export type WeaponUpgradeTrack = "damage" | "speed" | "crit" | "special";

export interface WeaponUpgradeLevels {
  damage: number; // 0..5
  speed: number; // 0..5
  crit: number; // 0..5
  special: number; // 0..5
}

export interface EquipmentDefinition {
  id: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  costGold: number;
  costGems: number;
  attackBonus: number;
  attackSpeedBonus?: number;
  critChanceBonus?: number;
  specialBonus?: number;
  specialEffect?: WeaponSpecialEffect;
  bladeStyle?: BladeStyle;
  hpBonus: number;
  speedBonus: number;
  dashBonus: number;
  bladeColor: string;
  trimColor: string;
}

export interface SkinDefinition {
  id: string;
  rarity: ItemRarity;
  costGold: number;
  costGems: number;
  unlockLevel?: number;
  armorColor: string;
  trimColor: string;
  glowColor: string;
  capeColor: string;
}

export type SkillId =
  | "vitality_1"
  | "swift_foot"
  | "blade_mastery"
  | "echo_refund"
  | "whirlwind_skill"
  | "guardian_shield"
  | "double_strike"
  | "critical_strike"
  | "healing_wave"
  | "double_jump"
  | "coin_magnet";

export type SkillCategory = "combat" | "defense" | "mobility" | "utility" | "active";

export interface SkillDefinition {
  id: SkillId;
  category: SkillCategory;
  minLevel: number;
  maxLevel: number;
  costTokens: number;
  costGold: number;
  upgradeGoldBase: number;
  cooldownSec?: number;
  activeKey?: string;
  requires?: SkillId;
}

export type AchievementCategory =
  | "beginner"
  | "combat"
  | "exploration"
  | "collection"
  | "mission"
  | "mastery"
  | "hidden"
  | "special";

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  hidden?: boolean;
  target: number;
  statKey:
    | "totalKills"
    | "totalSuperDodges"
    | "completedMissionsCount"
    | "collectiblesFound"
    | "bestCombo"
    | "level"
    | "bossesDefeated"
    | "loginStreak"
    | "itemsOwnedCount"
    | "secretCleared";
  reward: MissionReward;
}

export interface PlayerCurrencies {
  gold: number;
  gems: number;
  xp: number;
  tokens: number;
}

export interface PlayerStatsSummary {
  totalKills: number;
  totalSuperDodges: number;
  totalRuns: number;
  totalVictories: number;
  bossesDefeated: number;
  collectiblesFound: number;
  bestCombo: number;
  bestScore: number;
  secretCleared: number;
}

export interface PlayerProfile {
  version: number;
  callsign: string;
  level: number;
  currencies: PlayerCurrencies;
  skillPoints: number;
  unlockedSkills: SkillId[];
  skillLevels: Partial<Record<SkillId, number>>;
  completedMissions: string[];
  perfectMissions: string[];
  dailyCompletions: Record<string, string>; // missionId -> YYYY-MM-DD
  weeklyCompletions: Record<string, string>; // missionId -> YYYY-Www
  lastLoginDate: string | null;
  loginStreak: number;
  claimedAchievements: string[];
  ownedCharacters: CharacterId[];
  equippedCharacter: CharacterId;
  ownedItems: Record<string, number>; // itemId -> upgrade level (1..5)
  weaponUpgrades: Record<string, WeaponUpgradeLevels>; // weaponId -> per-stat levels (0..5)
  equipped: {
    weapon: string;
    armor: string;
    charm: string;
  };
  ownedSkins: string[];
  equippedSkin: string;
  activeMissionId: string;
  stats: PlayerStatsSummary;
  accessibility?: AccessibilitySettings;
  history: Array<{
    missionId: string;
    outcome: "victory" | "defeat";
    score: number;
    goldEarned: number;
    xpEarned: number;
    timestamp: string;
  }>;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface EnemyHudSummary {
  id: string;
  archetype: EnemyArchetype;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  telegraphing: boolean;
  telegraphProgress: number;
}

export interface CollectibleHudSummary {
  id: string;
  kind: "gold" | "gem" | "heal" | "star_orb";
  x: number;
  z: number;
}

export interface GameHudSnapshot {
  screen: ScreenState;
  missionId: string;
  biome: ArenaBiome;
  weather: WeatherType;
  wave: number;
  maxWaves: number;
  endlessMode: boolean;
  isBossWave: boolean;
  bossNameKey: string | null;
  bossHp: number;
  bossMaxHp: number;
  playerHp: number;
  playerMaxHp: number;
  isSprinting: boolean;
  nearbyInteractableKey: string | null;
  dashCooldownRatio: number;
  whirlwindCooldownRatio: number;
  whirlwindUnlocked: boolean;
  healingCooldownRatio: number;
  healingUnlocked: boolean;
  doubleJumpUnlocked: boolean;
  coinMagnetRadius: number;
  equippedCharacter: CharacterId;
  equippedWeapon: string;
  playerGoldTotal: number;
  critHits: number;
  lastCritTimestamp: number;
  resonance: number;
  maxResonance: number;
  combo: number;
  maxCombo: number;
  score: number;
  kills: number;
  perfectDashes: number;
  collectiblesPicked: number;
  collectibleTarget: number;
  shrinesCleared: number;
  shrineTarget: number;
  timeRemainingSec: number | null;
  optionalGoalMet: boolean;
  runGoldEarned: number;
  runGemsEarned: number;
  runXpEarned: number;
  runTokensEarned: number;
  relics: RelicId[];
  relicChoices: RelicId[];
  enemiesRemaining: number;
  onboardingStep: OnboardingStepId;
  onboardingProgress: number;
  onboardingTarget: number;
  onboardingActive: boolean;
  bannerKey: string | null;
  bannerWave: number | null;
  toastTextKey: string | null;
  fps: number;
  perf: PerformanceMetrics;
  elapsedMs: number;
  playerPos: Vec2;
  playerY: number;
  activeInputs: {
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
    sprint: boolean;
  };
  enemies: EnemyHudSummary[];
  collectibles: CollectibleHudSummary[];
  damageNumbers: DamageNumberEvent[];
  subtitles: Array<{ id: string; key: string }>;
  screenFlashColor: string | null;
  screenFlashAlpha: number;
  accessibility: AccessibilitySettings;
  lastHitTimestamp: number;
  lastPerfectDashTimestamp: number;
  runNonce: string;
}

export interface LeaderboardEntry {
  id: string;
  callsign: string;
  missionId?: string;
  score: number;
  waveReached: number;
  kills: number;
  perfectDashes: number;
  maxCombo: number;
  outcome: "victory" | "defeat";
  relics: RelicId[];
  durationMs: number;
  createdAt: string;
}

export interface RunSubmissionPayload {
  callsign: string;
  missionId?: string;
  score: number;
  waveReached: number;
  kills: number;
  perfectDashes: number;
  maxCombo: number;
  outcome: "victory" | "defeat";
  relics: RelicId[];
  durationMs: number;
  runNonce: string;
  signature: string;
}
