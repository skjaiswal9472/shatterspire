import React, { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { GameButton } from "./GameButton";
import { translate } from "@/i18n";
import type { LeaderboardEntry, LocaleCode } from "@/game/types";

interface LeaderboardModalProps {
  locale: LocaleCode;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function LeaderboardModal({
  locale,
  onClose,
  onHoverSound,
  onClickSound,
}: LeaderboardModalProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/leaderboard")
      .then((res) => res.json())
      .then((data: { entries?: LeaderboardEntry[] }) => {
        if (active && Array.isArray(data.entries)) {
          setEntries(data.entries);
        }
      })
      .catch(() => {
        // Ignore offline failure cleanly
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      data-game-modal="leaderboard"
    >
      <div className="w-full max-w-2xl rounded-sm border border-amber-400/40 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <Trophy className="h-6 w-6 text-amber-400" />
          <h2 className="text-xl font-extrabold tracking-widest text-amber-300 uppercase">
            {translate(locale, "leaderboard.title")}
          </h2>
        </div>

        <div className="mt-5 max-h-80 overflow-y-auto rounded-sm border border-slate-800 bg-slate-900/70">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-400">...</div>
          ) : entries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              {translate(locale, "leaderboard.empty")}
            </div>
          ) : (
            <table className="w-full text-start text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/80 text-xs tracking-wider text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-start">{translate(locale, "leaderboard.col.rank")}</th>
                  <th className="px-4 py-2.5 text-start">{translate(locale, "leaderboard.col.callsign")}</th>
                  <th className="px-4 py-2.5 text-end">{translate(locale, "leaderboard.col.wave")}</th>
                  <th className="px-4 py-2.5 text-end">{translate(locale, "leaderboard.col.echoes")}</th>
                  <th className="px-4 py-2.5 text-end">{translate(locale, "leaderboard.col.score")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                {entries.map((entry, idx) => (
                  <tr key={entry.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono text-amber-300">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-semibold">{entry.callsign}</td>
                    <td className="px-4 py-2.5 text-end font-mono">{entry.waveReached}</td>
                    <td className="px-4 py-2.5 text-end font-mono text-cyan-300">{entry.perfectDashes}</td>
                    <td className="px-4 py-2.5 text-end font-mono font-bold text-white">
                      {entry.score.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <GameButton
            variant="secondary"
            onClick={onClose}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="close_leaderboard"
          >
            {translate(locale, "leaderboard.close")}
          </GameButton>
        </div>
      </div>
    </div>
  );
}
