import React from "react";
import { CheckCircle2, Coins, Lock, Zap } from "lucide-react";
import { GameButton } from "./GameButton";
import { SKILL_TREE, getSkillUpgradeCost, xpRequiredForLevel } from "@/game/config/catalog";
import { translate, type TranslationKey } from "@/i18n";
import type { LocaleCode, PlayerProfile, SkillId } from "@/game/types";

interface ProgressionModalProps {
  profile: PlayerProfile;
  locale: LocaleCode;
  onUnlockSkill: (skillId: SkillId) => void;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function ProgressionModal({
  profile,
  locale,
  onUnlockSkill,
  onClose,
  onHoverSound,
  onClickSound,
}: ProgressionModalProps) {
  const needed = xpRequiredForLevel(profile.level);
  const xpPct = Math.min(100, Math.round((profile.currencies.xp / Math.max(1, needed)) * 100));

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      data-game-modal="progression"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-sm border border-purple-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-extrabold tracking-widest text-amber-300 uppercase">
            {translate(locale, "skills.title")}
          </h2>
          <GameButton size="sm" variant="ghost" onClick={onClose} onHoverSound={onHoverSound} onClickSound={onClickSound}>
            {translate(locale, "common.close")}
          </GameButton>
        </div>

        {/* XP Bar */}
        <div className="mt-4 rounded-sm border border-slate-800 bg-slate-900/90 p-4">
          <div className="flex items-center justify-between text-sm font-bold">
            <span className="text-amber-300">
              {translate(locale, "currency.level", { level: profile.level })}
            </span>
            <span className="font-mono text-sky-300">
              {profile.currencies.xp} / {needed} {translate(locale, "currency.xp")}
            </span>
          </div>
          <div className="mt-2 h-3 w-full overflow-hidden rounded-xs bg-slate-950">
            <div
              className="h-full bg-gradient-to-r from-sky-500 via-cyan-400 to-amber-300 transition-all"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>

        <div className="mt-5 grid flex-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {SKILL_TREE.map((skill) => {
            const curLv =
              profile.skillLevels?.[skill.id] ??
              (profile.unlockedSkills.includes(skill.id) ? 1 : 0);
            const maxed = curLv >= skill.maxLevel;
            const hasPrereq = !skill.requires || profile.unlockedSkills.includes(skill.requires);
            const meetsLevel = profile.level >= skill.minLevel;
            const costGold = getSkillUpgradeCost(skill, curLv);
            const canAfford =
              (curLv > 0 || profile.currencies.tokens >= skill.costTokens) &&
              profile.currencies.gold >= costGold;
            const canUnlock = !maxed && hasPrereq && meetsLevel && canAfford;

            return (
              <div
                key={skill.id}
                data-game-skill={skill.id}
                className={`flex flex-col justify-between rounded-sm border p-4 ${
                  curLv > 0
                    ? "border-emerald-400/60 bg-emerald-950/30"
                    : canUnlock
                      ? "border-amber-400/60 bg-slate-900/90"
                      : "border-slate-800 bg-slate-950/80 opacity-80"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-purple-300">
                      Lv {skill.minLevel}+ • {curLv}/{skill.maxLevel}
                    </span>
                    {maxed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : !meetsLevel || !hasPrereq ? (
                      <Lock className="h-4 w-4 text-slate-500" />
                    ) : (
                      <Zap className="h-4 w-4 text-amber-300" />
                    )}
                  </div>
                  <h3 className="mt-2 text-base font-bold text-white">
                    {translate(locale, `skill.${skill.id}.name` as TranslationKey)}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {translate(locale, `skill.${skill.id}.desc` as TranslationKey)}
                  </p>
                  {skill.requires && !hasPrereq && (
                    <div className="mt-2 text-[11px] text-amber-300">
                      Needs: {translate(locale, `skill.${skill.requires}.name` as TranslationKey)}
                    </div>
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
                      disabled={!canUnlock}
                      onClick={() => onUnlockSkill(skill.id)}
                      onHoverSound={onHoverSound}
                      onClickSound={onClickSound}
                    >
                      <Coins className="h-3.5 w-3.5" /> {costGold} •{" "}
                      {curLv === 0 ? translate(locale, "common.buy") : translate(locale, "common.upgrade")}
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
