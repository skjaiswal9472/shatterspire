import React, { useState } from "react";
import { Coins, Gem, Shield, Sparkles, Sword } from "lucide-react";
import { GameButton } from "./GameButton";
import { EQUIPMENT_CATALOG, SKIN_CATALOG } from "@/game/config/catalog";
import { translate, type TranslationKey } from "@/i18n";
import type { ItemRarity, LocaleCode, PlayerProfile } from "@/game/types";

interface InventoryModalProps {
  profile: PlayerProfile;
  locale: LocaleCode;
  onBuyOrUpgradeItem: (itemId: string) => void;
  onEquipItem: (itemId: string) => void;
  onBuyOrEquipSkin: (skinId: string) => void;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

const RARITY_STYLES: Record<ItemRarity, string> = {
  common: "border-slate-700 text-slate-300",
  rare: "border-sky-400/60 text-sky-300",
  epic: "border-purple-400/60 text-purple-300",
  legendary: "border-amber-400/80 text-amber-300",
};

export function InventoryModal({
  profile,
  locale,
  onBuyOrUpgradeItem,
  onEquipItem,
  onBuyOrEquipSkin,
  onClose,
  onHoverSound,
  onClickSound,
}: InventoryModalProps) {
  const [tab, setTab] = useState<"gear" | "skins">("gear");

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      data-game-modal="inventory"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-sm border border-sky-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-extrabold tracking-widest text-amber-300 uppercase">
            {translate(locale, "inventory.title")}
          </h2>
          <GameButton size="sm" variant="ghost" onClick={onClose} onHoverSound={onHoverSound} onClickSound={onClickSound}>
            {translate(locale, "common.close")}
          </GameButton>
        </div>

        <div className="mt-4 flex gap-2">
          <GameButton
            size="sm"
            variant={tab === "gear" ? "primary" : "ghost"}
            onClick={() => setTab("gear")}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
          >
            <Sword className="h-3.5 w-3.5" />
            {translate(locale, "inventory.tab.gear")}
          </GameButton>
          <GameButton
            size="sm"
            variant={tab === "skins" ? "primary" : "ghost"}
            onClick={() => setTab("skins")}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {translate(locale, "inventory.tab.skins")}
          </GameButton>
        </div>

        <div className="mt-5 grid flex-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {tab === "gear" &&
            EQUIPMENT_CATALOG.map((item) => {
              const ownedLv = profile.ownedItems[item.id] ?? 0;
              const isEquipped =
                profile.equipped.weapon === item.id ||
                profile.equipped.armor === item.id ||
                profile.equipped.charm === item.id;
              const upgradeCost = 90 * ownedLv;
              const canAffordBuy =
                profile.currencies.gold >= item.costGold &&
                profile.currencies.gems >= item.costGems;
              const canAffordUpgrade = ownedLv > 0 && ownedLv < 5 && profile.currencies.gold >= upgradeCost;

              return (
                <div
                  key={item.id}
                  data-game-item={item.id}
                  className={`flex flex-col justify-between rounded-sm border bg-slate-900/90 p-4 ${RARITY_STYLES[item.rarity]}`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase">
                      <span>{item.slot}</span>
                      <span>
                        {item.rarity} {ownedLv > 0 ? `• Lv ${ownedLv}/5` : ""}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-white">
                      {translate(locale, `item.${item.id}.name` as TranslationKey)}
                    </h3>
                    <p className="mt-1 text-xs text-slate-300">
                      {translate(locale, `item.${item.id}.desc` as TranslationKey)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {ownedLv === 0 ? (
                      <GameButton
                        size="sm"
                        variant="primary"
                        className="w-full"
                        disabled={!canAffordBuy}
                        onClick={() => onBuyOrUpgradeItem(item.id)}
                        onHoverSound={onHoverSound}
                        onClickSound={onClickSound}
                      >
                        <Coins className="h-3.5 w-3.5" /> {item.costGold}
                        {item.costGems > 0 && (
                          <>
                            <Gem className="ms-1 h-3.5 w-3.5" /> {item.costGems}
                          </>
                        )}{" "}
                        • {translate(locale, "common.buy")}
                      </GameButton>
                    ) : (
                      <>
                        <GameButton
                          size="sm"
                          variant={isEquipped ? "secondary" : "primary"}
                          className="flex-1"
                          disabled={isEquipped}
                          onClick={() => onEquipItem(item.id)}
                          onHoverSound={onHoverSound}
                          onClickSound={onClickSound}
                        >
                          {translate(locale, isEquipped ? "common.equipped" : "common.equip")}
                        </GameButton>
                        <GameButton
                          size="sm"
                          variant="ghost"
                          disabled={!canAffordUpgrade}
                          onClick={() => onBuyOrUpgradeItem(item.id)}
                          onHoverSound={onHoverSound}
                          onClickSound={onClickSound}
                        >
                          {ownedLv >= 5
                            ? translate(locale, "common.maxed")
                            : `${translate(locale, "common.upgrade")} (${upgradeCost}g)`}
                        </GameButton>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

          {tab === "skins" &&
            SKIN_CATALOG.map((skin) => {
              const owned = profile.ownedSkins.includes(skin.id);
              const equipped = profile.equippedSkin === skin.id;
              const meetsLevel = !skin.unlockLevel || profile.level >= skin.unlockLevel;
              const canAfford =
                meetsLevel &&
                profile.currencies.gold >= skin.costGold &&
                profile.currencies.gems >= skin.costGems;

              return (
                <div
                  key={skin.id}
                  data-game-skin={skin.id}
                  className={`flex flex-col justify-between rounded-sm border bg-slate-900/90 p-4 ${RARITY_STYLES[skin.rarity]}`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase">
                      <span>{skin.rarity}</span>
                      {skin.unlockLevel && <span>Lv {skin.unlockLevel}+</span>}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-sm border"
                        style={{
                          backgroundColor: skin.armorColor,
                          borderColor: skin.trimColor,
                          boxShadow: `0 0 16px ${skin.glowColor}55`,
                        }}
                      >
                        <Shield className="h-6 w-6" style={{ color: skin.glowColor }} />
                      </div>
                      <h3 className="text-base font-bold text-white">
                        {translate(locale, `skin.${skin.id}.name` as TranslationKey)}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-4">
                    {owned ? (
                      <GameButton
                        size="sm"
                        variant={equipped ? "secondary" : "primary"}
                        className="w-full"
                        disabled={equipped}
                        onClick={() => onBuyOrEquipSkin(skin.id)}
                        onHoverSound={onHoverSound}
                        onClickSound={onClickSound}
                      >
                        {translate(locale, equipped ? "common.equipped" : "common.equip")}
                      </GameButton>
                    ) : (
                      <GameButton
                        size="sm"
                        variant="primary"
                        className="w-full"
                        disabled={!canAfford}
                        onClick={() => onBuyOrEquipSkin(skin.id)}
                        onHoverSound={onHoverSound}
                        onClickSound={onClickSound}
                      >
                        {skin.costGold}g + {skin.costGems} Gems • {translate(locale, "common.buy")}
                      </GameButton>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
