import React, { useState } from "react";
import { CheckCircle2, Clock, Coins, Flame, Gem, Lock, Sparkles, Star } from "lucide-react";
import { GameButton } from "./GameButton";
import { isMissionUnlocked, MISSIONS } from "@/game/config/missions";
import { getTodayKey, getWeekKey } from "@/game/progression/ProfileStore";
import { translate, type TranslationKey } from "@/i18n";
import type { LocaleCode, MissionCategory, PlayerProfile } from "@/game/types";

interface MissionSelectModalProps {
  profile: PlayerProfile;
  locale: LocaleCode;
  onStartMission: (missionId: string) => void;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

type FilterTab = "all" | "story" | "side" | "daily" | "challenge" | "secret";

export function MissionSelectModal({
  profile,
  locale,
  onStartMission,
  onClose,
  onHoverSound,
  onClickSound,
}: MissionSelectModalProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const today = getTodayKey();
  const week = getWeekKey();

  const filtered = MISSIONS.filter((m) => {
    if (filter === "all") return true;
    if (filter === "daily") return m.category === "daily" || m.category === "weekly";
    if (filter === "secret") return m.category === "event" || m.category === "secret";
    return m.category === filter;
  });

  const tabs: Array<{ id: FilterTab; labelKey: TranslationKey }> = [
    { id: "all", labelKey: "missions.filter.all" },
    { id: "story", labelKey: "missions.filter.story" },
    { id: "side", labelKey: "missions.filter.side" },
    { id: "daily", labelKey: "missions.filter.daily" },
    { id: "challenge", labelKey: "missions.filter.challenge" },
    { id: "secret", labelKey: "missions.filter.secret" },
  ];

  const diffColors: Record<string, string> = {
    easy: "border-emerald-400/50 text-emerald-300 bg-emerald-950/60",
    normal: "border-sky-400/50 text-sky-300 bg-sky-950/60",
    hard: "border-amber-400/50 text-amber-300 bg-amber-950/60",
    heroic: "border-fuchsia-400/50 text-fuchsia-300 bg-fuchsia-950/60",
  };

  const catBadges: Record<MissionCategory, string> = {
    story: "STORY",
    side: "SIDE",
    daily: "DAILY",
    weekly: "WEEKLY",
    challenge: "CHALLENGE",
    event: "EVENT",
    secret: "SECRET",
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      data-game-modal="missions"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-sm border border-amber-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-extrabold tracking-widest text-amber-300 uppercase">
            {translate(locale, "missions.title")}
          </h2>
          <GameButton
            size="sm"
            variant="ghost"
            onClick={onClose}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="close_missions"
          >
            {translate(locale, "common.close")}
          </GameButton>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <GameButton
              key={t.id}
              size="sm"
              variant={filter === t.id ? "primary" : "ghost"}
              onClick={() => setFilter(t.id)}
              onHoverSound={onHoverSound}
              onClickSound={onClickSound}
            >
              {translate(locale, t.labelKey)}
            </GameButton>
          ))}
        </div>

        <div className="mt-5 grid flex-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => {
            const unlocked = isMissionUnlocked(m, profile);
            const completed =
              m.category === "daily"
                ? profile.dailyCompletions[m.id] === today
                : m.category === "weekly"
                  ? profile.weeklyCompletions[m.id] === week
                  : profile.completedMissions.includes(m.id);
            const perfect = profile.perfectMissions.includes(m.id);

            const titleKey = `missions.${m.id}.title` as TranslationKey;
            const descKey = `missions.${m.id}.desc` as TranslationKey;
            const unlockHintKey: TranslationKey | null =
              m.id === "story_2"
                ? "mission.unlock.story_1"
                : m.id === "story_3"
                  ? "mission.unlock.story_2"
                  : m.id === "secret_1"
                    ? "mission.unlock.secret"
                    : m.unlockRequirement?.missionId
                      ? "mission.unlock.story_1"
                      : null;

            return (
              <div
                key={m.id}
                data-game-mission-card={m.id}
                className={`flex flex-col justify-between rounded-sm border p-4 transition-all ${
                  unlocked
                    ? "border-sky-400/30 bg-slate-900/90 hover:-translate-y-0.5 hover:border-amber-300/70"
                    : "border-slate-800 bg-slate-950/70 opacity-70"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="rounded-xs border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-300">
                      {catBadges[m.category]}
                    </span>
                    <span
                      className={`rounded-xs border px-2 py-0.5 text-[10px] font-bold uppercase ${diffColors[m.difficulty]}`}
                    >
                      {m.difficulty}
                    </span>
                  </div>

                  <h3 className="mt-2.5 flex items-center gap-1.5 text-base font-bold text-white">
                    {!unlocked && <Lock className="h-4 w-4 text-slate-400" />}
                    {completed && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    {translate(locale, titleKey)}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {translate(locale, descKey)}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-300">
                    <span className="rounded-xs bg-slate-950 px-2 py-0.5">
                      {translate(locale, "missions.waves_label", { waves: m.waves })}
                    </span>
                    {m.timeLimitSec && (
                      <span className="inline-flex items-center gap-1 rounded-xs bg-rose-950/70 px-2 py-0.5 text-rose-200">
                        <Clock className="h-3 w-3" /> {m.timeLimitSec}s
                      </span>
                    )}
                    {perfect && (
                      <span className="inline-flex items-center gap-1 rounded-xs bg-amber-950/70 px-2 py-0.5 text-amber-300">
                        <Star className="h-3 w-3" /> {translate(locale, "common.perfect")}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Coins className="h-3 w-3" /> +{m.reward.gold}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-300">
                      <Gem className="h-3 w-3" /> +{m.reward.gems}
                    </span>
                    <span className="inline-flex items-center gap-1 text-purple-300">
                      <Sparkles className="h-3 w-3" /> +{m.reward.tokens}
                    </span>
                    <span className="text-emerald-300">+{m.reward.xp} XP</span>
                  </div>
                </div>

                <div className="mt-4">
                  {unlocked ? (
                    <GameButton
                      size="sm"
                      variant={completed ? "secondary" : "primary"}
                      className="w-full"
                      onClick={() => onStartMission(m.id)}
                      onHoverSound={onHoverSound}
                      onClickSound={onClickSound}
                      data-game-action={`play_mission_${m.id}`}
                    >
                      <Flame className="h-3.5 w-3.5" />
                      {translate(locale, "missions.start")}
                    </GameButton>
                  ) : (
                    <div className="rounded-xs border border-slate-800 bg-slate-950 px-3 py-1.5 text-center text-[11px] text-slate-400">
                      {unlockHintKey ? translate(locale, unlockHintKey) : translate(locale, "common.locked")}
                    </div>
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
