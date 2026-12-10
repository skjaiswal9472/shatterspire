import React from "react";
import { Coins, Gem, ShieldCheck, Sparkles } from "lucide-react";
import { xpRequiredForLevel } from "@/game/config/catalog";
import { translate } from "@/i18n";
import type { LocaleCode, PlayerProfile } from "@/game/types";

interface CurrencyBarProps {
  profile: PlayerProfile;
  locale: LocaleCode;
}

export function CurrencyBar({ profile, locale }: CurrencyBarProps) {
  const needed = xpRequiredForLevel(profile.level);
  const pct = Math.min(100, Math.round((profile.currencies.xp / Math.max(1, needed)) * 100));

  return (
    <div
      className="flex flex-wrap items-center gap-2.5 rounded-sm border border-sky-400/30 bg-slate-950/90 px-3.5 py-2 text-xs shadow-lg backdrop-blur-md"
      data-game-currencies="bar"
    >
      <div className="flex items-center gap-2 border-e border-slate-800 pe-3">
        <span className="rounded-xs bg-amber-400/20 px-2 py-0.5 font-bold text-amber-300">
          {translate(locale, "currency.level", { level: profile.level })}
        </span>
        <div className="w-20">
          <div className="h-1.5 w-full overflow-hidden rounded-xs bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {profile.currencies.xp}/{needed} {translate(locale, "currency.xp")}
          </div>
        </div>
      </div>

      <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
        <Coins className="h-3.5 w-3.5" />
        {profile.currencies.gold.toLocaleString()} {translate(locale, "currency.gold")}
      </span>

      <span className="inline-flex items-center gap-1 font-mono font-bold text-sky-300">
        <Gem className="h-3.5 w-3.5" />
        {profile.currencies.gems.toLocaleString()} {translate(locale, "currency.gems")}
      </span>

      <span className="inline-flex items-center gap-1 font-mono font-bold text-purple-300">
        <Sparkles className="h-3.5 w-3.5" />
        {profile.currencies.tokens.toLocaleString()} {translate(locale, "currency.tokens")}
      </span>

      <span className="hidden items-center gap-1 text-slate-400 sm:inline-flex">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
        {profile.callsign}
      </span>
    </div>
  );
}
