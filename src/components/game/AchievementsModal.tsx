import React from "react";
import { Award, CheckCircle2, Coins, Gem, Lock, Sparkles } from "lucide-react";
import { GameButton } from "./GameButton";
import { ACHIEVEMENT_CATALOG } from "@/game/config/catalog";
import { getAchievementProgress } from "@/game/progression/ProfileStore";
import { translate, type TranslationKey } from "@/i18n";
import type { LocaleCode, PlayerProfile } from "@/game/types";

interface AchievementsModalProps {
  profile: PlayerProfile;
  locale: LocaleCode;
  onClaimAchievement: (achId: string) => void;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function AchievementsModal({
  profile,
  locale,
  onClaimAchievement,
  onClose,
  onHoverSound,
  onClickSound,
}: AchievementsModalProps) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      data-game-modal="achievements"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-sm border border-amber-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="h-6 w-6 text-amber-400" />
            <h2 className="text-2xl font-extrabold tracking-widest text-amber-300 uppercase">
              {translate(locale, "achievements.title")}
            </h2>
          </div>
          <GameButton size="sm" variant="ghost" onClick={onClose} onHoverSound={onHoverSound} onClickSound={onClickSound}>
            {translate(locale, "common.close")}
          </GameButton>
        </div>

        <div className="mt-5 grid flex-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
          {ACHIEVEMENT_CATALOG.map((ach) => {
            const prog = Math.min(ach.target, getAchievementProgress(profile, ach));
            const done = prog >= ach.target;
            const claimed = profile.claimedAchievements.includes(ach.id);
            const hiddenLocked = ach.hidden && !done && !claimed;
            const pct = Math.round((prog / Math.max(1, ach.target)) * 100);

            return (
              <div
                key={ach.id}
                data-game-achievement={ach.id}
                className={`flex flex-col justify-between rounded-sm border p-4 ${
                  claimed
                    ? "border-emerald-500/40 bg-emerald-950/20"
                    : done
                      ? "border-amber-300 bg-amber-950/30"
                      : "border-slate-800 bg-slate-900/80"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] uppercase">
                    <span className="text-sky-300">{ach.category}</span>
                    {claimed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : hiddenLocked ? (
                      <Lock className="h-4 w-4 text-slate-500" />
                    ) : (
                      <span className="font-mono text-slate-300">
                        {prog}/{ach.target}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-white">
                    {hiddenLocked
                      ? "???"
                      : translate(locale, `ach.${ach.id}.name` as TranslationKey)}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {hiddenLocked
                      ? "Secret Challenge"
                      : translate(locale, `ach.${ach.id}.desc` as TranslationKey)}
                  </p>

                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-xs bg-slate-950">
                    <div className="h-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 pt-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Coins className="h-3 w-3" /> {ach.reward.gold}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-sky-300">
                      <Gem className="h-3 w-3" /> {ach.reward.gems}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-purple-300">
                      <Sparkles className="h-3 w-3" /> {ach.reward.tokens}
                    </span>
                  </div>
                  <GameButton
                    size="sm"
                    variant={done && !claimed ? "primary" : "ghost"}
                    disabled={!done || claimed}
                    onClick={() => onClaimAchievement(ach.id)}
                    onHoverSound={onHoverSound}
                    onClickSound={onClickSound}
                  >
                    {claimed ? translate(locale, "common.claimed") : translate(locale, "common.claim")}
                  </GameButton>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
