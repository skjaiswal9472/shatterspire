"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Flame,
  Hammer,
  Heart,
  Lock,
  Shield,
  ShoppingBag,
  Sparkles,
  Sword,
  UserCheck,
  Users,
  Wind,
  Zap,
} from "lucide-react";
import { GameButton } from "./GameButton";
import { Shop3DPreview } from "./Shop3DPreview";
import {
  CHARACTER_CATALOG,
  EQUIPMENT_CATALOG,
  getCharacterById,
  getEquipmentById,
  getSkillUpgradeCost,
  getWeaponEffectiveStats,
  getWeaponUpgradeCost,
  getWeaponUpgrades,
  MAX_WEAPON_UPGRADE_LEVEL,
  SKILL_TREE,
} from "@/game/config/catalog";
import { translate, type TranslationKey } from "@/i18n";
import type {
  CharacterId,
  ItemRarity,
  LocaleCode,
  PlayerProfile,
  SkillId,
  WeaponUpgradeTrack,
} from "@/game/types";

export type ShopTab = "characters" | "weapons" | "upgrades" | "skills";

interface ShopModalProps {
  profile: PlayerProfile;
  locale: LocaleCode;
  onBuyCharacter: (charId: CharacterId) => void;
  onEquipCharacter: (charId: CharacterId) => void;
  onBuyItem: (itemId: string) => void;
  onEquipItem: (itemId: string) => void;
  onUpgradeWeaponStat: (weaponId: string, track: WeaponUpgradeTrack) => void;
  onBuyOrUpgradeSkill: (skillId: SkillId) => void;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

interface PendingPurchase {
  title: string;
  costGold: number;
  onConfirm: () => void;
}

const RARITY_STYLES: Record<ItemRarity, string> = {
  common: "border-slate-700 text-slate-300",
  rare: "border-sky-400/65 text-sky-300",
  epic: "border-purple-400/70 text-purple-300",
  legendary: "border-amber-400/85 text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.12)]",
};

const SKILL_ICONS: Record<SkillId, React.ReactNode> = {
  blade_mastery: <Sword className="h-4 w-4 text-amber-300" />,
  double_strike: <Zap className="h-4 w-4 text-yellow-300" />,
  critical_strike: <Flame className="h-4 w-4 text-orange-400" />,
  swift_foot: <Wind className="h-4 w-4 text-cyan-300" />,
  double_jump: <Wind className="h-4 w-4 text-emerald-300" />,
  vitality_1: <Heart className="h-4 w-4 text-rose-400" />,
  guardian_shield: <Shield className="h-4 w-4 text-sky-300" />,
  healing_wave: <Heart className="h-4 w-4 text-emerald-400" />,
  whirlwind_skill: <Sword className="h-4 w-4 text-amber-400" />,
  echo_refund: <Sparkles className="h-4 w-4 text-purple-300" />,
  coin_magnet: <Coins className="h-4 w-4 text-amber-300" />,
};

export function ShopModal({
  profile,
  locale,
  onBuyCharacter,
  onEquipCharacter,
  onBuyItem,
  onEquipItem,
  onUpgradeWeaponStat,
  onBuyOrUpgradeSkill,
  onClose,
  onHoverSound,
  onClickSound,
}: ShopModalProps) {
  const [tab, setTab] = useState<ShopTab>("characters");
  const [previewCharId, setPreviewCharId] = useState<CharacterId>(profile.equippedCharacter);
  const [previewWeaponId, setPreviewWeaponId] = useState<string>(profile.equipped.weapon);
  const [selectedUpgradeWeaponId, setSelectedUpgradeWeaponId] = useState<string>(
    profile.equipped.weapon,
  );
  const [pending, setPending] = useState<PendingPurchase | null>(null);

  const weaponsList = useMemo(
    () => EQUIPMENT_CATALOG.filter((item) => item.slot === "weapon"),
    [],
  );
  const gearList = useMemo(
    () => EQUIPMENT_CATALOG.filter((item) => item.slot !== "weapon"),
    [],
  );
  const ownedWeapons = useMemo(
    () => weaponsList.filter((w) => (profile.ownedItems[w.id] ?? 0) > 0),
    [weaponsList, profile.ownedItems],
  );

  const activeUpgradeWeaponId =
    ownedWeapons.some((w) => w.id === selectedUpgradeWeaponId)
      ? selectedUpgradeWeaponId
      : (ownedWeapons[0]?.id ?? "wpn_bronze");

  const previewChar = getCharacterById(previewCharId);
  const previewWeapon = getEquipmentById(previewWeaponId) ?? weaponsList[0];

  const askConfirm = (title: string, costGold: number, onConfirm: () => void) => {
    setPending({ title, costGold, onConfirm });
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-md sm:p-5"
      data-game-modal="shop"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-6xl flex-col rounded-sm border border-amber-400/45 bg-slate-950/95 p-4 shadow-[0_0_60px_rgba(245,158,11,0.18)] sm:p-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-amber-400/50 bg-amber-500/15 text-amber-300">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-widest text-amber-300 uppercase sm:text-2xl">
                {translate(locale, "shop.title")}
              </h2>
              <p className="text-xs text-slate-400">{translate(locale, "shop.subtitle")}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-2 rounded-sm border border-amber-400/50 bg-amber-950/35 px-3.5 py-1.5 font-mono text-sm font-black text-amber-300"
              data-game-shop-coins={profile.currencies.gold}
            >
              <Coins className="h-4 w-4 text-amber-300" />
              <span>{profile.currencies.gold.toLocaleString()}</span>
              <span className="text-xs font-semibold text-amber-200/80">
                {translate(locale, "currency.gold")}
              </span>
            </div>
            <GameButton
              size="sm"
              variant="ghost"
              onClick={onClose}
              onHoverSound={onHoverSound}
              onClickSound={onClickSound}
              data-game-action="close_shop"
            >
              {translate(locale, "common.close")}
            </GameButton>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          <GameButton
            size="sm"
            variant={tab === "characters" ? "primary" : "secondary"}
            onClick={() => setTab("characters")}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-shop-tab="characters"
          >
            <Users className="h-3.5 w-3.5" />
            {translate(locale, "shop.tab.characters")}
          </GameButton>
          <GameButton
            size="sm"
            variant={tab === "weapons" ? "primary" : "secondary"}
            onClick={() => setTab("weapons")}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-shop-tab="weapons"
          >
            <Sword className="h-3.5 w-3.5" />
            {translate(locale, "shop.tab.weapons")}
          </GameButton>
          <GameButton
            size="sm"
            variant={tab === "upgrades" ? "primary" : "secondary"}
            onClick={() => setTab("upgrades")}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-shop-tab="upgrades"
          >
            <Hammer className="h-3.5 w-3.5" />
            {translate(locale, "shop.tab.upgrades")}
          </GameButton>
          <GameButton
            size="sm"
            variant={tab === "skills" ? "primary" : "secondary"}
            onClick={() => setTab("skills")}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-shop-tab="skills"
          >
            <Zap className="h-3.5 w-3.5" />
            {translate(locale, "shop.tab.skills")}
          </GameButton>
        </div>

        {/* Tab Body */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {/* CHARACTERS TAB */}
          {tab === "characters" && (
            <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
              {/* 3D Hero Preview Card */}
              <div className="flex flex-col gap-3 rounded-sm border border-sky-400/35 bg-slate-900/80 p-3.5">
                <Shop3DPreview
                  mode="character"
                  characterId={previewChar.id}
                  weaponId={profile.equipped.weapon}
                  skinId={profile.equippedSkin}
                  accentColor={previewChar.glowColor}
                />
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase">
                    <span style={{ color: previewChar.glowColor }}>{previewChar.rarity}</span>
                    {previewChar.unlockLevel && <span>Lv {previewChar.unlockLevel}+</span>}
                  </div>
                  <h3 className="mt-1 text-base font-black text-white">
                    {translate(locale, `char.${previewChar.id}.name` as TranslationKey)}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {translate(locale, `char.${previewChar.id}.desc` as TranslationKey)}
                  </p>
                  <div className="mt-2 rounded-xs border border-amber-400/30 bg-amber-950/30 px-2.5 py-1.5 text-xs text-amber-200">
                    <span className="font-bold">{translate(locale, "shop.special_label")}: </span>
                    {translate(
                      locale,
                      `char.special.${previewChar.specialId}` as TranslationKey,
                    )}
                  </div>
                </div>
              </div>

              {/* Character Cards Grid */}
              <div className="grid gap-3 sm:grid-cols-2">
                {CHARACTER_CATALOG.map((char) => {
                  const owned = profile.ownedCharacters.includes(char.id);
                  const equipped = profile.equippedCharacter === char.id;
                  const meetsLevel = !char.unlockLevel || profile.level >= char.unlockLevel;
                  const canAfford = profile.currencies.gold >= char.costGold;

                  return (
                    <div
                      key={char.id}
                      data-game-character={char.id}
                      onMouseEnter={() => setPreviewCharId(char.id)}
                      onClick={() => setPreviewCharId(char.id)}
                      className={`flex cursor-pointer flex-col justify-between rounded-sm border bg-slate-900/90 p-4 transition-all hover:border-amber-300/70 ${
                        previewCharId === char.id ? "ring-1 ring-amber-300/60 " : ""
                      }${RARITY_STYLES[char.rarity]}`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase">
                          <span>{char.rarity}</span>
                          {equipped ? (
                            <span className="inline-flex items-center gap-1 text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {translate(locale, "common.equipped")}
                            </span>
                          ) : char.unlockLevel && !meetsLevel ? (
                            <span className="inline-flex items-center gap-1 text-rose-300">
                              <Lock className="h-3 w-3" /> Lv {char.unlockLevel}+
                            </span>
                          ) : owned ? (
                            <span className="text-sky-300">{translate(locale, "shop.owned")}</span>
                          ) : null}
                        </div>

                        <h3 className="mt-1.5 text-base font-extrabold text-white">
                          {translate(locale, `char.${char.id}.name` as TranslationKey)}
                        </h3>
                        <p className="mt-1 text-xs text-slate-300">
                          {translate(locale, `char.${char.id}.desc` as TranslationKey)}
                        </p>

                        {/* Attribute Chips */}
                        <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px]">
                          <div className="rounded-xs bg-slate-950/80 px-2 py-1 text-slate-200">
                            HP: {100 + char.hpBonus}
                          </div>
                          <div className="rounded-xs bg-slate-950/80 px-2 py-1 text-slate-200">
                            {translate(locale, "shop.stat.attack")}: {Math.round((1 + char.attackBonus) * 100)}%
                          </div>
                          <div className="rounded-xs bg-slate-950/80 px-2 py-1 text-slate-200">
                            {translate(locale, "shop.stat.speed")}: {Math.round((1 + char.speedBonus) * 100)}%
                          </div>
                          <div className="rounded-xs bg-slate-950/80 px-2 py-1 text-slate-200">
                            {translate(locale, "shop.stat.defense")}: {Math.round(char.defenseBonus * 100)}%
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 pt-2">
                        {owned ? (
                          <GameButton
                            size="sm"
                            variant={equipped ? "secondary" : "primary"}
                            className="w-full"
                            disabled={equipped}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEquipCharacter(char.id);
                            }}
                            onHoverSound={onHoverSound}
                            onClickSound={onClickSound}
                            data-game-shop-action={`equip_${char.id}`}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            {translate(locale, equipped ? "common.equipped" : "common.equip")}
                          </GameButton>
                        ) : !meetsLevel ? (
                          <GameButton size="sm" variant="ghost" className="w-full" disabled>
                            <Lock className="h-3.5 w-3.5" /> Lv {char.unlockLevel}+
                          </GameButton>
                        ) : (
                          <GameButton
                            size="sm"
                            variant="primary"
                            className="w-full"
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              askConfirm(
                                translate(locale, `char.${char.id}.name` as TranslationKey),
                                char.costGold,
                                () => onBuyCharacter(char.id),
                              );
                            }}
                            onHoverSound={onHoverSound}
                            onClickSound={onClickSound}
                            data-game-shop-action={`buy_${char.id}`}
                          >
                            <Coins className="h-3.5 w-3.5" /> {char.costGold} •{" "}
                            {canAfford
                              ? translate(locale, "common.buy")
                              : translate(locale, "shop.need_coins")}
                          </GameButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* WEAPONS TAB */}
          {tab === "weapons" && (
            <div className="space-y-5">
              <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
                {/* 3D Sword Preview */}
                <div className="flex flex-col gap-3 rounded-sm border border-sky-400/35 bg-slate-900/80 p-3.5">
                  <Shop3DPreview
                    mode="weapon"
                    characterId={profile.equippedCharacter}
                    weaponId={previewWeapon.id}
                    skinId={profile.equippedSkin}
                    accentColor={previewWeapon.bladeColor}
                  />
                  <div>
                    <div className="text-[11px] font-bold uppercase" style={{ color: previewWeapon.bladeColor }}>
                      {previewWeapon.rarity}
                    </div>
                    <h3 className="mt-1 text-base font-black text-white">
                      {translate(locale, `item.${previewWeapon.id}.name` as TranslationKey)}
                    </h3>
                    <p className="mt-1 text-xs text-slate-300">
                      {translate(locale, `item.${previewWeapon.id}.desc` as TranslationKey)}
                    </p>
                    <div className="mt-2 rounded-xs border border-sky-400/30 bg-sky-950/35 px-2.5 py-1.5 text-xs text-sky-200">
                      <span className="font-bold">{translate(locale, "shop.effect_label")}: </span>
                      {translate(
                        locale,
                        `weapon.effect.${previewWeapon.specialEffect ?? "none"}` as TranslationKey,
                      )}
                    </div>
                  </div>
                </div>

                {/* Swords Grid */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {weaponsList.map((weapon) => {
                    const ownedLv = profile.ownedItems[weapon.id] ?? 0;
                    const isEquipped = profile.equipped.weapon === weapon.id;
                    const canAfford = profile.currencies.gold >= weapon.costGold;
                    const eff = getWeaponEffectiveStats(weapon.id, profile);

                    return (
                      <div
                        key={weapon.id}
                        data-game-item={weapon.id}
                        onMouseEnter={() => setPreviewWeaponId(weapon.id)}
                        onClick={() => setPreviewWeaponId(weapon.id)}
                        className={`flex cursor-pointer flex-col justify-between rounded-sm border bg-slate-900/90 p-4 transition-all hover:border-amber-300/70 ${
                          previewWeaponId === weapon.id ? "ring-1 ring-amber-300/60 " : ""
                        }${RARITY_STYLES[weapon.rarity]}`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-bold uppercase">
                            <span>{weapon.rarity}</span>
                            {isEquipped ? (
                              <span className="text-emerald-300">
                                {translate(locale, "common.equipped")}
                              </span>
                            ) : ownedLv > 0 ? (
                              <span className="text-sky-300">
                                +{eff.upgradeSum} {translate(locale, "shop.upgrades_short")}
                              </span>
                            ) : null}
                          </div>
                          <h3 className="mt-1 text-base font-extrabold text-white">
                            {translate(locale, `item.${weapon.id}.name` as TranslationKey)}
                          </h3>
                          <p className="mt-1 text-xs text-slate-300">
                            {translate(locale, `item.${weapon.id}.desc` as TranslationKey)}
                          </p>
                          <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-[11px]">
                            <div className="rounded-xs bg-slate-950/80 px-2 py-1 text-amber-200">
                              +{Math.round(eff.damageBonus * 100)}% {translate(locale, "shop.stat.dmg")}
                            </div>
                            <div className="rounded-xs bg-slate-950/80 px-2 py-1 text-cyan-200">
                              +{Math.round(eff.attackSpeedBonus * 100)}% {translate(locale, "shop.stat.spd")}
                            </div>
                            <div className="rounded-xs bg-slate-950/80 px-2 py-1 text-yellow-200">
                              {Math.round(eff.critChanceBonus * 100)}% {translate(locale, "shop.stat.crit")}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3">
                          {ownedLv > 0 ? (
                            <GameButton
                              size="sm"
                              variant={isEquipped ? "secondary" : "primary"}
                              className="w-full"
                              disabled={isEquipped}
                              onClick={(e) => {
                                e.stopPropagation();
                                onEquipItem(weapon.id);
                              }}
                              onHoverSound={onHoverSound}
                              onClickSound={onClickSound}
                              data-game-shop-action={`equip_${weapon.id}`}
                            >
                              {translate(locale, isEquipped ? "common.equipped" : "common.equip")}
                            </GameButton>
                          ) : (
                            <GameButton
                              size="sm"
                              variant="primary"
                              className="w-full"
                              disabled={!canAfford}
                              onClick={(e) => {
                                e.stopPropagation();
                                askConfirm(
                                  translate(locale, `item.${weapon.id}.name` as TranslationKey),
                                  weapon.costGold,
                                  () => onBuyItem(weapon.id),
                                );
                              }}
                              onHoverSound={onHoverSound}
                              onClickSound={onClickSound}
                              data-game-shop-action={`buy_${weapon.id}`}
                            >
                              <Coins className="h-3.5 w-3.5" /> {weapon.costGold} •{" "}
                              {canAfford
                                ? translate(locale, "common.buy")
                                : translate(locale, "shop.need_coins")}
                            </GameButton>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Armor & Charms Row */}
              <div className="border-t border-slate-800 pt-4">
                <h3 className="mb-3 text-xs font-bold tracking-widest text-slate-400 uppercase">
                  {translate(locale, "shop.armor_and_charms")}
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {gearList.map((gear) => {
                    const ownedLv = profile.ownedItems[gear.id] ?? 0;
                    const isEquipped =
                      profile.equipped.armor === gear.id || profile.equipped.charm === gear.id;
                    const canAfford =
                      profile.currencies.gold >= gear.costGold &&
                      profile.currencies.gems >= gear.costGems;
                    return (
                      <div
                        key={gear.id}
                        className={`flex flex-col justify-between rounded-sm border bg-slate-900/90 p-3.5 ${RARITY_STYLES[gear.rarity]}`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                            <span>{gear.slot}</span>
                            <span>{gear.rarity}</span>
                          </div>
                          <h4 className="mt-1 text-sm font-bold text-white">
                            {translate(locale, `item.${gear.id}.name` as TranslationKey)}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-300">
                            {translate(locale, `item.${gear.id}.desc` as TranslationKey)}
                          </p>
                        </div>
                        <div className="mt-3">
                          {ownedLv > 0 ? (
                            <GameButton
                              size="sm"
                              variant={isEquipped ? "secondary" : "primary"}
                              className="w-full"
                              disabled={isEquipped}
                              onClick={() => onEquipItem(gear.id)}
                              onHoverSound={onHoverSound}
                              onClickSound={onClickSound}
                            >
                              {translate(locale, isEquipped ? "common.equipped" : "common.equip")}
                            </GameButton>
                          ) : (
                            <GameButton
                              size="sm"
                              variant="primary"
                              className="w-full"
                              disabled={!canAfford}
                              onClick={() =>
                                askConfirm(
                                  translate(locale, `item.${gear.id}.name` as TranslationKey),
                                  gear.costGold,
                                  () => onBuyItem(gear.id),
                                )
                              }
                              onHoverSound={onHoverSound}
                              onClickSound={onClickSound}
                            >
                              <Coins className="h-3.5 w-3.5" /> {gear.costGold} •{" "}
                              {translate(locale, "common.buy")}
                            </GameButton>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* WEAPON UPGRADES TAB */}
          {tab === "upgrades" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {ownedWeapons.map((w) => (
                  <GameButton
                    key={w.id}
                    size="sm"
                    variant={activeUpgradeWeaponId === w.id ? "primary" : "secondary"}
                    onClick={() => setSelectedUpgradeWeaponId(w.id)}
                    onHoverSound={onHoverSound}
                    onClickSound={onClickSound}
                    data-game-upgrade-weapon={w.id}
                  >
                    <Sword className="h-3.5 w-3.5" />
                    {translate(locale, `item.${w.id}.name` as TranslationKey)}
                    {profile.equipped.weapon === w.id ? " ★" : ""}
                  </GameButton>
                ))}
              </div>

              {(() => {
                const eff = getWeaponEffectiveStats(activeUpgradeWeaponId, profile);
                const tracks = getWeaponUpgrades(profile, activeUpgradeWeaponId);
                const upgradeCards: Array<{
                  track: WeaponUpgradeTrack;
                  labelKey: TranslationKey;
                  currentText: string;
                  nextText: string;
                }> = [
                  {
                    track: "damage",
                    labelKey: "shop.upgrade.damage",
                    currentText: `+${Math.round(eff.damageBonus * 100)}%`,
                    nextText: `+${Math.round(eff.nextPreview.damage * 100)}%`,
                  },
                  {
                    track: "speed",
                    labelKey: "shop.upgrade.speed",
                    currentText: `+${Math.round(eff.attackSpeedBonus * 100)}%`,
                    nextText: `+${Math.round(eff.nextPreview.speed * 100)}%`,
                  },
                  {
                    track: "crit",
                    labelKey: "shop.upgrade.crit",
                    currentText: `${Math.round(eff.critChanceBonus * 100)}%`,
                    nextText: `${Math.round(eff.nextPreview.crit * 100)}%`,
                  },
                  {
                    track: "special",
                    labelKey: "shop.upgrade.special",
                    currentText: `+${Math.round(eff.specialBonus * 100)}%`,
                    nextText: `+${Math.round(eff.nextPreview.special * 100)}%`,
                  },
                ];

                return (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {upgradeCards.map((card) => {
                      const lv = tracks[card.track];
                      const maxed = lv >= MAX_WEAPON_UPGRADE_LEVEL;
                      const cost = getWeaponUpgradeCost(lv);
                      const canAfford = !maxed && profile.currencies.gold >= cost;

                      return (
                        <div
                          key={card.track}
                          data-game-upgrade-track={card.track}
                          className="flex flex-col justify-between rounded-sm border border-sky-400/35 bg-slate-900/90 p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="text-amber-300 uppercase">
                                {translate(locale, card.labelKey)}
                              </span>
                              <span className="font-mono text-sky-300">
                                Lv {lv} / {MAX_WEAPON_UPGRADE_LEVEL}
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center gap-2 text-sm font-bold text-white">
                              <span>{card.currentText}</span>
                              {!maxed && (
                                <>
                                  <span className="text-slate-400">→</span>
                                  <span className="text-emerald-300">{card.nextText}</span>
                                </>
                              )}
                            </div>

                            <div className="mt-2.5 flex gap-1">
                              {Array.from({ length: MAX_WEAPON_UPGRADE_LEVEL }).map((_, idx) => (
                                <span
                                  key={idx}
                                  className={`h-2 flex-1 rounded-xs ${
                                    idx < lv ? "bg-amber-400 shadow-[0_0_8px_#fbbf24]" : "bg-slate-800"
                                  }`}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="mt-4">
                            {maxed ? (
                              <div className="rounded-xs border border-emerald-500/40 bg-emerald-950/50 py-1.5 text-center text-xs font-bold text-emerald-300">
                                {translate(locale, "common.maxed")}
                              </div>
                            ) : (
                              <GameButton
                                size="sm"
                                variant="primary"
                                className="w-full"
                                disabled={!canAfford}
                                onClick={() =>
                                  askConfirm(
                                    `${translate(locale, `item.${activeUpgradeWeaponId}.name` as TranslationKey)} — ${translate(locale, card.labelKey)}`,
                                    cost,
                                    () => onUpgradeWeaponStat(activeUpgradeWeaponId, card.track),
                                  )
                                }
                                onHoverSound={onHoverSound}
                                onClickSound={onClickSound}
                                data-game-shop-action={`upgrade_${activeUpgradeWeaponId}_${card.track}`}
                              >
                                <Coins className="h-3.5 w-3.5" /> {cost} •{" "}
                                {canAfford
                                  ? translate(locale, "common.upgrade")
                                  : translate(locale, "shop.need_coins")}
                              </GameButton>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* SKILLS TAB */}
          {tab === "skills" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SKILL_TREE.map((skill) => {
                const curLv =
                  profile.skillLevels?.[skill.id] ??
                  (profile.unlockedSkills.includes(skill.id) ? 1 : 0);
                const maxed = curLv >= skill.maxLevel;
                const meetsLevel = profile.level >= skill.minLevel;
                const hasPrereq =
                  !skill.requires || profile.unlockedSkills.includes(skill.requires);
                const cost = getSkillUpgradeCost(skill, curLv);
                const canAfford =
                  !maxed &&
                  meetsLevel &&
                  hasPrereq &&
                  profile.currencies.gold >= cost &&
                  (curLv > 0 || profile.currencies.tokens >= skill.costTokens);

                return (
                  <div
                    key={skill.id}
                    data-game-skill={skill.id}
                    className={`flex flex-col justify-between rounded-sm border p-4 ${
                      curLv > 0
                        ? "border-emerald-400/55 bg-slate-900/95"
                        : canAfford
                          ? "border-amber-400/60 bg-slate-900/90"
                          : "border-slate-800 bg-slate-950/85 opacity-85"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase">
                        <span className="inline-flex items-center gap-1.5 text-purple-300">
                          {SKILL_ICONS[skill.id]}
                          {skill.category}
                          {skill.activeKey ? ` (${skill.activeKey})` : ""}
                        </span>
                        <span className="font-mono text-sky-300">
                          Lv {curLv}/{skill.maxLevel}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-extrabold text-white">
                        {translate(locale, `skill.${skill.id}.name` as TranslationKey)}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">
                        {translate(locale, `skill.${skill.id}.desc` as TranslationKey)}
                      </p>

                      {skill.requires && !hasPrereq && (
                        <div className="mt-2 text-[11px] text-amber-300">
                          <Lock className="mr-1 inline h-3 w-3" />
                          {translate(locale, `skill.${skill.requires}.name` as TranslationKey)}
                        </div>
                      )}
                      {!meetsLevel && (
                        <div className="mt-1 text-[11px] text-rose-300">Lv {skill.minLevel}+</div>
                      )}
                    </div>

                    <div className="mt-4">
                      {maxed ? (
                        <div className="rounded-xs border border-emerald-500/40 bg-emerald-950/50 py-1.5 text-center text-xs font-bold text-emerald-300">
                          {translate(locale, "common.maxed")}
                        </div>
                      ) : (
                        <GameButton
                          size="sm"
                          variant="primary"
                          className="w-full"
                          disabled={!canAfford}
                          onClick={() =>
                            askConfirm(
                              translate(locale, `skill.${skill.id}.name` as TranslationKey),
                              cost,
                              () => onBuyOrUpgradeSkill(skill.id),
                            )
                          }
                          onHoverSound={onHoverSound}
                          onClickSound={onClickSound}
                          data-game-shop-action={`skill_${skill.id}`}
                        >
                          <Coins className="h-3.5 w-3.5" /> {cost} •{" "}
                          {!meetsLevel || !hasPrereq
                            ? translate(locale, "common.locked")
                            : profile.currencies.gold < cost
                              ? translate(locale, "shop.need_coins")
                              : curLv === 0
                                ? translate(locale, "common.buy")
                                : translate(locale, "common.upgrade")}
                        </GameButton>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Purchase Confirmation Dialog */}
        {pending && (
          <div
            className="absolute inset-0 z-40 flex items-center justify-center rounded-sm bg-slate-950/80 p-4 backdrop-blur-xs"
            data-game-modal="shop-confirm"
          >
            <div className="w-full max-w-sm rounded-sm border border-amber-400/70 bg-slate-950 p-5 text-center shadow-2xl">
              <h3 className="text-lg font-black tracking-wide text-amber-300 uppercase">
                {translate(locale, "shop.confirm_title")}
              </h3>
              <p className="mt-2 text-sm font-semibold text-white">{pending.title}</p>
              <div className="mt-3 rounded-xs border border-slate-800 bg-slate-900 p-3 text-xs text-slate-300">
                <div className="flex items-center justify-between">
                  <span>{translate(locale, "shop.price")}:</span>
                  <span className="font-mono font-bold text-amber-300">
                    {pending.costGold} {translate(locale, "currency.gold")}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span>{translate(locale, "shop.balance_after")}:</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {Math.max(0, profile.currencies.gold - pending.costGold)}{" "}
                    {translate(locale, "currency.gold")}
                  </span>
                </div>
              </div>
              <div className="mt-4 flex gap-2.5">
                <GameButton
                  size="sm"
                  variant="ghost"
                  className="flex-1"
                  onClick={() => setPending(null)}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                  data-game-shop-action="cancel_purchase"
                >
                  {translate(locale, "common.cancel")}
                </GameButton>
                <GameButton
                  size="sm"
                  variant="primary"
                  className="flex-1"
                  onClick={() => {
                    pending.onConfirm();
                    setPending(null);
                  }}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                  data-game-shop-action="confirm_purchase"
                >
                  {translate(locale, "shop.confirm_btn")}
                </GameButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
