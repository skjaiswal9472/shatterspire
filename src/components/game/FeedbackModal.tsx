"use client";

import React, { useState } from "react";
import { CheckCircle2, MessageSquarePlus, Star } from "lucide-react";
import { GameButton } from "./GameButton";
import { translate } from "@/i18n";
import type { LocaleCode } from "@/game/types";

interface FeedbackModalProps {
  locale: LocaleCode;
  onClose: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

export function FeedbackModal({
  locale,
  onClose,
  onHoverSound,
  onClickSound,
}: FeedbackModalProps) {
  const [category, setCategory] = useState<"bug" | "balance" | "idea" | "praise">("idea");
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3 || status === "sending" || status === "sent") return;
    setStatus("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, rating, message: message.trim(), locale }),
      });
      if (!res.ok) throw new Error("feedback_rejected");
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      data-game-modal="feedback"
    >
      <div className="w-full max-w-md rounded-sm border border-sky-400/40 bg-slate-950/95 p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-widest text-amber-300 uppercase sm:text-xl">
            <MessageSquarePlus className="h-5 w-5 text-sky-400" />
            {translate(locale, "feedback.title")}
          </h2>
          <GameButton
            size="sm"
            variant="ghost"
            onClick={onClose}
            onHoverSound={onHoverSound}
            onClickSound={onClickSound}
            data-game-action="close_feedback"
          >
            {translate(locale, "common.close")}
          </GameButton>
        </div>

        <p className="mt-2 text-xs text-slate-300">{translate(locale, "feedback.subtitle")}</p>

        {status === "sent" ? (
          <div className="mt-5 rounded-sm border border-emerald-400/50 bg-emerald-950/35 p-5 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
            <p className="mt-2 text-sm font-bold text-emerald-200">
              {translate(locale, "feedback.thanks")}
            </p>
            <GameButton size="sm" variant="primary" className="mt-4" onClick={onClose}>
              {translate(locale, "common.close")}
            </GameButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(["bug", "balance", "idea", "praise"] as const).map((cat) => (
                <GameButton
                  key={cat}
                  type="button"
                  size="sm"
                  variant={category === cat ? "primary" : "ghost"}
                  onClick={() => setCategory(cat)}
                  onHoverSound={onHoverSound}
                  onClickSound={onClickSound}
                >
                  {translate(locale, `feedback.cat.${cat}`)}
                </GameButton>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-xs border border-slate-800 bg-slate-900/75 px-3 py-2">
              <span className="text-xs font-bold text-slate-300">
                {translate(locale, "feedback.rating")}
              </span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Rate ${n}`}
                    onClick={() => setRating(n)}
                    className="cursor-pointer p-0.5 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-600"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={400}
              rows={3}
              required
              placeholder={translate(locale, "feedback.placeholder")}
              className="w-full rounded-sm border border-slate-700 bg-slate-900 p-3 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />

            {status === "error" && (
              <p className="text-xs text-rose-400">{translate(locale, "feedback.error")}</p>
            )}

            <GameButton
              type="submit"
              variant="primary"
              className="w-full"
              disabled={status === "sending" || message.trim().length < 3}
              onHoverSound={onHoverSound}
              onClickSound={onClickSound}
              data-game-action="submit_feedback"
            >
              {status === "sending"
                ? translate(locale, "end.submitting")
                : translate(locale, "feedback.submit")}
            </GameButton>
          </form>
        )}
      </div>
    </div>
  );
}
