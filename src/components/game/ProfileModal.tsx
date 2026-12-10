import React from "react";
import { User } from "lucide-react";
import { GameButton } from "./GameButton";
import { translate, type TranslationKey } from "@/i18n";
import type { LocaleCode, PlayerProfile } from "@/game/types";

interface ProfileModalProps {
  profile: PlayerProfile;
  locale: LocaleCode;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function ProfileModal({
  profile,
  locale,
  onClose,
  onHoverSound,
  onClickSound,
}: ProfileModalProps) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      data-game-modal="profile"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-sm border border-sky-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <User className="h-6 w-6 text-sky-400" />
            <h2 className="text-2xl font-extrabold tracking-widest text-amber-300 uppercase">
              {translate(locale, "profile.title")}
            </h2>
          </div>
          <GameButton size="sm" variant="ghost" onClick={onClose} onHoverSound={onHoverSound} onClickSound={onClickSound}>
            {translate(locale, "common.close")}
          </GameButton>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatBox label={translate(locale, "end.stat.kills")} value={profile.stats.totalKills} />
          <StatBox
            label={translate(locale, "end.stat.perfect_dashes")}
            value={profile.stats.totalSuperDodges}
          />
          <StatBox label={translate(locale, "end.stat.max_combo")} value={`${profile.stats.bestCombo}x`} />
          <StatBox label={translate(locale, "end.stat.score")} value={profile.stats.bestScore.toLocaleString()} />
        </div>

        <h3 className="mt-6 text-sm font-bold tracking-wider text-slate-300 uppercase">
          {translate(locale, "profile.recent")}
        </h3>

        <div className="mt-2 flex-1 overflow-y-auto rounded-sm border border-slate-800 bg-slate-900/70">
          {profile.history.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-400">
              {translate(locale, "profile.no_history")}
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {profile.history.map((h, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                  <div>
                    <span className="font-bold text-white">
                      {translate(locale, `missions.${h.missionId}.title` as TranslationKey)}
                    </span>
                    <span
                      className={`ms-2 rounded-xs px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        h.outcome === "victory"
                          ? "bg-emerald-950 text-emerald-300"
                          : "bg-rose-950 text-rose-300"
                      }`}
                    >
                      {h.outcome}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-slate-300">
                    <span>{h.score.toLocaleString()} pts</span>
                    <span className="text-amber-300">+{h.goldEarned}g</span>
                    <span className="text-sky-300">+{h.xpEarned} XP</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-sm border border-slate-800 bg-slate-900/80 p-3 text-center">
      <div className="text-[11px] text-slate-400 uppercase">{label}</div>
      <div className="mt-1 font-mono text-xl font-bold text-white">{value}</div>
    </div>
  );
}
