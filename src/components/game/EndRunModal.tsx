import React, { useState } from "react";
import { Coins, Gem, Sparkles } from "lucide-react";
import { GameButton } from "./GameButton";
import { computeRunSignature } from "@/lib/runValidation";
import { translate } from "@/i18n";
import type { GameHudSnapshot, LocaleCode, MissionReward, RunSubmissionPayload } from "@/game/types";

interface EndRunModalProps {
  hud: GameHudSnapshot;
  locale: LocaleCode;
  rewardsAwarded: MissionReward | null;
  leveledUpTo: number | null;
  defaultCallsign: string;
  onRestart: () => void;
  onContinueEndless: () => void;
  onOpenLeaderboard: () => void;
  onBackTitle: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function EndRunModal({
  hud,
  locale,
  rewardsAwarded,
  leveledUpTo,
  defaultCallsign,
  onRestart,
  onContinueEndless,
  onOpenLeaderboard,
  onBackTitle,
  onHoverSound,
  onClickSound,
}: EndRunModalProps) {
  const isVictory = hud.screen === "victory";
  const [callsign, setCallsign] = useState(defaultCallsign || "Hero");
  const [status, setStatus] = useState<"idle" | "submitting" | "submitted" | "error">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting" || status === "submitted") return;
    setStatus("submitting");

    const waveReached = Math.max(1, hud.wave);
    const outcome = isVictory ? "victory" : "defeat";
    const payload: RunSubmissionPayload = {
      callsign,
      missionId: hud.missionId,
      score: hud.score,
      waveReached,
      kills: hud.kills,
      perfectDashes: hud.perfectDashes,
      maxCombo: hud.maxCombo,
      outcome,
      relics: hud.relics,
      durationMs: Math.max(1000, hud.elapsedMs),
      runNonce: hud.runNonce,
      signature: computeRunSignature({
        score: hud.score,
        waveReached,
        kills: hud.kills,
        perfectDashes: hud.perfectDashes,
        outcome,
        runNonce: hud.runNonce,
      }),
    };

    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("server_rejected");
      setStatus("submitted");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      data-game-modal={hud.screen}
    >
      <div className="w-full max-w-xl rounded-sm border border-amber-400/40 bg-slate-950/95 p-6 shadow-2xl sm:p-8">
        <div className="text-center">
          <h2
            className={`text-3xl font-black tracking-widest uppercase ${
              isVictory ? "text-amber-300" : "text-rose-400"
            }`}
          >
            {translate(locale, isVictory ? "end.victory_title" : "end.defeat_title")}
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {translate(locale, isVictory ? "end.victory_sub" : "end.defeat_sub")}
          </p>
        </div>

        {leveledUpTo && (
          <div className="mt-4 rounded-sm border border-amber-300 bg-amber-950/60 p-3 text-center text-sm font-extrabold tracking-wider text-amber-200 uppercase shadow-[0_0_24px_rgba(251,191,36,0.35)]">
            {translate(locale, "end.level_up", { level: leveledUpTo })}
          </div>
        )}

        {rewardsAwarded && (
          <div className="mt-4 rounded-sm border border-sky-400/30 bg-slate-900/90 p-3">
            <div className="mb-2 text-center text-xs font-bold tracking-wider text-sky-300 uppercase">
              {translate(locale, "end.rewards_earned")}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-sm font-bold">
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Coins className="h-4 w-4" /> +{rewardsAwarded.gold}
              </span>
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Gem className="h-4 w-4" /> +{rewardsAwarded.gems}
              </span>
              <span className="inline-flex items-center gap-1 text-purple-300">
                <Sparkles className="h-4 w-4" /> +{rewardsAwarded.tokens}
              </span>
              <span className="text-emerald-300">+{rewardsAwarded.xp} XP</span>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatTile label={translate(locale, "end.stat.score")} value={hud.score.toLocaleString()} accent />
          <StatTile label={translate(locale, "end.stat.wave")} value={Math.max(1, hud.wave)} />
          <StatTile label={translate(locale, "end.stat.kills")} value={hud.kills} />
          <StatTile label={translate(locale, "end.stat.perfect_dashes")} value={hud.perfectDashes} />
          <StatTile label={translate(locale, "end.stat.max_combo")} value={`${hud.maxCombo}x`} />
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={callsign}
            maxLength={18}
            onChange={(e) => setCallsign(e.target.value)}
            placeholder={translate(locale, "end.callsign")}
            className="flex-1 rounded-sm border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            disabled={status === "submitted"}
          />
          <GameButton
            type="submit"
            variant="secondary"
            disabled={status === "submitting" || status === "submitted"}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
          >
            {status === "submitting"
              ? translate(locale, "end.submitting")
              : status === "submitted"
                ? translate(locale, "end.submitted")
                : status === "error"
                  ? translate(locale, "end.submit_error")
                  : translate(locale, "end.submit_score")}
          </GameButton>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {isVictory && (
            <GameButton
              variant="primary"
              onClick={onContinueEndless}
              onHoverSound={onHoverSound}
              onClickSound={onClickSound}
              data-game-action="continue_endless"
            >
              {translate(locale, "menu.endless")}
            </GameButton>
          )}
          <GameButton
            variant={isVictory ? "secondary" : "primary"}
            onClick={onRestart}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="restart_run"
          >
            {translate(locale, "menu.restart")}
          </GameButton>
          <GameButton
            variant="ghost"
            onClick={onOpenLeaderboard}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
          >
            {translate(locale, "menu.leaderboard")}
          </GameButton>
          <GameButton
            variant="ghost"
            onClick={onBackTitle}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
          >
            {translate(locale, "menu.back_title")}
          </GameButton>
        </div>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="rounded-sm border border-slate-800 bg-slate-900/80 p-3 text-center">
      <div className="text-[11px] tracking-wider text-slate-400 uppercase">{label}</div>
      <div
        className={`mt-1 font-mono text-xl font-bold ${accent ? "text-amber-300" : "text-white"}`}
      >
        {value}
      </div>
    </div>
  );
}
