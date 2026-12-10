import React, { useEffect } from "react";
import { GameButton } from "./GameButton";
import { RelicIcon } from "./GameHud";
import { RELIC_CATALOG } from "@/game/config/relics";
import { translate, type TranslationKey } from "@/i18n";
import type { LocaleCode, RelicId } from "@/game/types";

interface RelicDraftModalProps {
  choices: RelicId[];
  locale: LocaleCode;
  onSelect: (id: RelicId) => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function RelicDraftModal({
  choices,
  locale,
  onSelect,
  onHoverSound,
  onClickSound,
}: RelicDraftModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "1" && choices[0]) onSelect(choices[0]);
      if (e.key === "2" && choices[1]) onSelect(choices[1]);
      if (e.key === "3" && choices[2]) onSelect(choices[2]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choices, onSelect]);

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      data-game-modal="relic_draft"
    >
      <div className="w-full max-w-4xl rounded-sm border border-amber-400/40 bg-slate-950/95 p-6 shadow-[0_0_50px_rgba(0,0,0,0.8)] sm:p-8">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-widest text-amber-300 uppercase sm:text-3xl">
            {translate(locale, "relic.draft_title")}
          </h2>
          <p className="mt-1.5 text-sm text-slate-300">
            {translate(locale, "relic.draft_subtitle")}
          </p>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {choices.map((id, index) => {
            const def = RELIC_CATALOG[id];
            const nameKey = `relic.${id}.name` as TranslationKey;
            const descKey = `relic.${id}.desc` as TranslationKey;
            return (
              <div
                key={id}
                className="group flex flex-col justify-between rounded-sm border border-sky-400/30 bg-slate-900/90 p-5 transition-all hover:-translate-y-1 hover:border-amber-300/80 hover:shadow-[0_0_24px_rgba(251,191,36,0.2)]"
                data-game-relic-card={id}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-sm border border-slate-700 bg-slate-950"
                      style={{ color: def.accent }}
                    >
                      <RelicIcon id={id} className="h-6 w-6" />
                    </span>
                    <span className="rounded-xs border border-slate-700 px-2 py-0.5 font-mono text-xs text-slate-400">
                      [{index + 1}]
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold tracking-wide text-white">
                    {translate(locale, nameKey)}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {translate(locale, descKey)}
                  </p>
                </div>

                <GameButton
                  variant="primary"
                  size="sm"
                  className="mt-6 w-full"
                  onClick={() => onSelect(id)}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                  data-game-action={`select_relic_${id}`}
                >
                  {translate(locale, "relic.select")}
                </GameButton>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
