import React from "react";
import { Check, Coins, Gem, Gift, Sparkles } from "lucide-react";
import { GameButton } from "./GameButton";
import { DAILY_CALENDAR_REWARDS } from "@/game/config/catalog";
import { canClaimDailyLogin } from "@/game/progression/ProfileStore";
import { translate } from "@/i18n";
import type { LocaleCode, PlayerProfile } from "@/game/types";

interface RewardsModalProps {
  profile: PlayerProfile;
  locale: LocaleCode;
  onClaimDaily: () => void;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function RewardsModal({
  profile,
  locale,
  onClaimDaily,
  onClose,
  onHoverSound,
  onClickSound,
}: RewardsModalProps) {
  const claimable = canClaimDailyLogin(profile);
  const completedDays = claimable ? profile.loginStreak % 7 : ((profile.loginStreak - 1) % 7) + 1;

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      data-game-modal="rewards"
    >
      <div className="w-full max-w-3xl rounded-sm border border-amber-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gift className="h-6 w-6 text-amber-400" />
            <h2 className="text-2xl font-extrabold tracking-widest text-amber-300 uppercase">
              {translate(locale, "rewards.title")}
            </h2>
          </div>
          <GameButton size="sm" variant="ghost" onClick={onClose} onHoverSound={onHoverSound} onClickSound={onClickSound}>
            {translate(locale, "common.close")}
          </GameButton>
        </div>

        <p className="mt-2 text-sm text-sky-300">
          {translate(locale, "rewards.streak", { days: profile.loginStreak })}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {DAILY_CALENDAR_REWARDS.map((rew, idx) => {
            const day = idx + 1;
            const isPast = !claimable ? day <= completedDays : day <= profile.loginStreak % 7;
            const isToday = claimable && day === (profile.loginStreak % 7) + 1;
            return (
              <div
                key={day}
                className={`flex flex-col items-center justify-between rounded-sm border p-3 text-center transition-all ${
                  isToday
                    ? "border-amber-300 bg-amber-950/40 shadow-[0_0_20px_rgba(251,191,36,0.28)]"
                    : isPast
                      ? "border-emerald-500/40 bg-emerald-950/25 opacity-80"
                      : "border-slate-800 bg-slate-900/70"
                }`}
              >
                <span className="text-xs font-bold text-slate-200">
                  {translate(locale, "rewards.day", { day })}
                </span>
                <div className="my-2 space-y-1 text-xs">
                  <div className="flex items-center justify-center gap-1 text-amber-300">
                    <Coins className="h-3.5 w-3.5" /> {rew.gold}
                  </div>
                  <div className="flex items-center justify-center gap-1 text-sky-300">
                    <Gem className="h-3.5 w-3.5" /> {rew.gems}
                  </div>
                  {rew.tokens > 0 && (
                    <div className="flex items-center justify-center gap-1 text-purple-300">
                      <Sparkles className="h-3.5 w-3.5" /> {rew.tokens}
                    </div>
                  )}
                </div>
                {isPast ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <span className="text-[10px] text-slate-400">{rew.xp} XP</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-300">
            {claimable ? "" : translate(locale, "rewards.come_back")}
          </span>
          <GameButton
            variant="primary"
            disabled={!claimable}
            onClick={onClaimDaily}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="claim_daily_gift"
          >
            <Gift className="h-4 w-4" />
            {claimable
              ? translate(locale, "rewards.claim_today")
              : translate(locale, "common.claimed")}
          </GameButton>
        </div>
      </div>
    </div>
  );
}
