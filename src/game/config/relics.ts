import {
  getCharacterById,
  getEquipmentById,
  getWeaponEffectiveStats,
} from "./catalog";
import type {
  CharacterSpecialId,
  PlayerProfile,
  RelicDefinition,
  RelicId,
  SkillId,
  WeaponSpecialEffect,
} from "@/game/types";

export const RELIC_CATALOG: Record<RelicId, RelicDefinition> = {
  echo_blades: { id: "echo_blades", accent: "#38bdf8", icon: "sword" },
  volt_step: { id: "volt_step", accent: "#facc15", icon: "zap" },
  siphon_core: { id: "siphon_core", accent: "#34d399", icon: "heart" },
  chrono_edge: { id: "chrono_edge", accent: "#a78bfa", icon: "clock" },
  titan_breaker: { id: "titan_breaker", accent: "#fb7185", icon: "flame" },
  astral_surge: { id: "astral_surge", accent: "#2dd4bf", icon: "wind" },
};

export const ALL_RELIC_IDS = Object.keys(RELIC_CATALOG) as RelicId[];

export interface ComputedPlayerStats {
  maxHp: number;
  moveSpeed: number;
  attackDamageMultiplier: number;
  attackArcMultiplier: number;
  attackCooldownMultiplier: number;
  dashCooldownSec: number;
  dashIFrameSec: number;
  defenseReduction: number;
  critChance: number;
  critDamageMultiplier: number;
  doubleStrikeChance: number;
  doubleStrikeDamageRatio: number;
  doubleJumpMax: number;
  coinMagnetRadius: number;
  healSkillAmount: number;
  healSkillCooldownSec: number;
  healingUnlocked: boolean;
  shatterRadiusMultiplier: number;
  shatterDamageMultiplier: number;
  voltDashDamage: number;
  siphonHealOnKill: number;
  resonancePerEcho: number;
  whirlwindUnlocked: boolean;
  whirlwindDamageMultiplier: number;
  weaponEffect: WeaponSpecialEffect;
  characterSpecial: CharacterSpecialId;
}

function getSkillLevel(
  profile: Pick<PlayerProfile, "unlockedSkills" | "skillLevels"> | null | undefined,
  id: SkillId,
): number {
  if (!profile) return 0;
  const lv = profile.skillLevels?.[id] ?? 0;
  if (lv > 0) return lv;
  return profile.unlockedSkills.includes(id) ? 1 : 0;
}

export function computePlayerStats(
  relics: RelicId[],
  profile?: Pick<
    PlayerProfile,
    "equipped" | "ownedItems" | "unlockedSkills" | "skillLevels" | "equippedCharacter" | "weaponUpgrades"
  > | null,
): ComputedPlayerStats {
  const counts = new Map<RelicId, number>();
  for (const id of relics) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const echo = counts.get("echo_blades") ?? 0;
  const volt = counts.get("volt_step") ?? 0;
  const siphon = counts.get("siphon_core") ?? 0;
  const chrono = counts.get("chrono_edge") ?? 0;
  const titan = counts.get("titan_breaker") ?? 0;
  const surge = counts.get("astral_surge") ?? 0;

  let gearAtk = 0;
  let gearHp = 0;
  let gearSpd = 0;
  let gearDash = 0;
  let weaponAtkSpd = 0;
  let weaponCrit = 0.03;
  let weaponSpecial = 0;
  let weaponEffect: WeaponSpecialEffect = "none";

  const charDef = getCharacterById(profile?.equippedCharacter ?? "char_aria");

  if (profile) {
    const equippedWeapon = getEquipmentById(profile.equipped.weapon);
    weaponEffect = equippedWeapon?.specialEffect ?? "none";
    const wpnEffective = getWeaponEffectiveStats(profile.equipped.weapon, profile);
    gearAtk += wpnEffective.damageBonus;
    weaponAtkSpd = wpnEffective.attackSpeedBonus;
    weaponCrit = wpnEffective.critChanceBonus;
    weaponSpecial = wpnEffective.specialBonus;
    gearHp += equippedWeapon?.hpBonus ?? 0;
    gearSpd += equippedWeapon?.speedBonus ?? 0;
    gearDash += equippedWeapon?.dashBonus ?? 0;

    for (const itemId of [profile.equipped.armor, profile.equipped.charm]) {
      const def = getEquipmentById(itemId);
      if (!def) continue;
      const upgradeLv = Math.max(1, profile.ownedItems[itemId] ?? 1);
      const upgradeScale = 1 + (upgradeLv - 1) * 0.18;
      gearAtk += def.attackBonus * upgradeScale;
      gearHp += Math.round(def.hpBonus * upgradeScale);
      gearSpd += def.speedBonus * upgradeScale;
      gearDash += def.dashBonus * upgradeScale;
    }
  }

  const vitalityLv = getSkillLevel(profile, "vitality_1");
  const swiftLv = getSkillLevel(profile, "swift_foot");
  const masteryLv = getSkillLevel(profile, "blade_mastery");
  const shieldLv = getSkillLevel(profile, "guardian_shield");
  const echoLv = getSkillLevel(profile, "echo_refund");
  const whirlwindLv = getSkillLevel(profile, "whirlwind_skill");
  const doubleStrikeLv = getSkillLevel(profile, "double_strike");
  const critLv = getSkillLevel(profile, "critical_strike");
  const healLv = getSkillLevel(profile, "healing_wave");
  const doubleJumpLv = getSkillLevel(profile, "double_jump");
  const magnetLv = getSkillLevel(profile, "coin_magnet");

  const skillHp = vitalityLv * 20 + shieldLv * 12;
  const skillSpeed = swiftLv * 0.06;
  const skillAtk = masteryLv * 0.1 + (masteryLv > 0 ? 0.05 : 0);
  const skillDefense = shieldLv * 0.055;

  const charDashBonus = charDef.specialId === "tempest_dash" ? 0.14 : 0;
  const charShatterRad = charDef.specialId === "ember_nova" ? 0.22 : 0;
  const charShatterDmg =
    charDef.specialId === "starfall_surge" || charDef.specialId === "ember_nova" ? 0.16 : 0;

  return {
    maxHp: Math.max(70, 100 + charDef.hpBonus + gearHp + skillHp),
    moveSpeed:
      9.4 *
      Math.pow(1.15, surge) *
      Math.max(0.75, 1 + charDef.speedBonus + gearSpd + skillSpeed),
    attackDamageMultiplier:
      (1 + echo * 0.25) * (1 + charDef.attackBonus + gearAtk + skillAtk),
    attackArcMultiplier:
      (1 + echo * 0.2) * (weaponEffect === "sky_slash" ? 1.18 : 1.0),
    attackCooldownMultiplier:
      Math.pow(0.83, surge) * Math.max(0.62, 1 - weaponAtkSpd),
    dashCooldownSec: Math.max(
      0.42,
      1.15 * Math.pow(0.75, chrono) * (1 - Math.min(0.45, gearDash + charDashBonus)),
    ),
    dashIFrameSec: 0.28 + chrono * 0.09,
    defenseReduction: Math.min(0.45, charDef.defenseBonus + skillDefense),
    critChance: Math.min(0.65, weaponCrit + critLv * 0.06),
    critDamageMultiplier: 1.65 + critLv * 0.08,
    doubleStrikeChance: doubleStrikeLv > 0 ? Math.min(1, 0.45 + (doubleStrikeLv - 1) * 0.14) : 0,
    doubleStrikeDamageRatio: doubleStrikeLv > 0 ? 0.35 + (doubleStrikeLv - 1) * 0.08 : 0,
    doubleJumpMax: doubleJumpLv > 0 ? Math.min(2, doubleJumpLv) : 0,
    coinMagnetRadius: 3.6 + magnetLv * 2.2,
    healSkillAmount: healLv > 0 ? 26 + (healLv - 1) * 9 : 0,
    healSkillCooldownSec: Math.max(7, 13 - healLv * 1.0),
    healingUnlocked: healLv > 0,
    shatterRadiusMultiplier: 1 + titan * 0.4 + charShatterRad,
    shatterDamageMultiplier:
      (1 + titan * 0.35) * (1 + gearAtk * 0.55 + weaponSpecial + charShatterDmg),
    voltDashDamage: volt * 20,
    siphonHealOnKill: siphon * 6,
    resonancePerEcho: echoLv > 0 ? 2 + Math.floor((echoLv - 1) / 3) : 1,
    whirlwindUnlocked: whirlwindLv > 0,
    whirlwindDamageMultiplier: 1 + Math.max(0, whirlwindLv - 1) * 0.18 + weaponSpecial * 0.5,
    weaponEffect,
    characterSpecial: charDef.specialId,
  };
}

export function rollRelicChoices(owned: RelicId[], rng: () => number = Math.random): RelicId[] {
  const unowned = ALL_RELIC_IDS.filter((id) => !owned.includes(id));
  const pool = unowned.length >= 3 ? [...unowned] : [...ALL_RELIC_IDS];
  const picked: RelicId[] = [];
  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}
