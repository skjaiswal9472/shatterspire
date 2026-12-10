import React, { useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flame,
  Hand,
  Heart,
  Lock,
  Sword,
  Upload,
  Wind,
  Zap,
} from "lucide-react";
import { translate } from "@/i18n";
import type { GameHudSnapshot, LocaleCode } from "@/game/types";

export type HudActionName =
  | "jump"
  | "strike"
  | "interact"
  | "shatter"
  | "dash"
  | "whirlwind"
  | "heal";

interface OnScreenControlsProps {
  hud: GameHudSnapshot;
  locale: LocaleCode;
  onControlInput: (control: "up" | "down" | "left" | "right" | "sprint", active: boolean) => void;
  onAction: (action: HudActionName) => void;
}

export function OnScreenControls({
  hud,
  locale,
  onControlInput,
  onAction,
}: OnScreenControlsProps) {
  const [pressedAction, setPressedAction] = useState<string | null>(null);

  const holdProps = (control: "up" | "down" | "left" | "right" | "sprint") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      onControlInput(control, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onControlInput(control, false);
    },
    onPointerCancel: () => onControlInput(control, false),
    onLostPointerCapture: () => onControlInput(control, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const tapAction = (id: string, action: HudActionName) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      setPressedAction(id);
      onAction(action);
    },
    onPointerUp: () => setPressedAction((cur) => (cur === id ? null : cur)),
    onPointerLeave: () => setPressedAction((cur) => (cur === id ? null : cur)),
    onPointerCancel: () => setPressedAction((cur) => (cur === id ? null : cur)),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const dirBtnClass = (active: boolean) =>
    `touch-none select-none flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-sm border transition-all duration-100 cursor-pointer ${
      active
        ? "scale-95 border-amber-300 bg-amber-400/90 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.6)]"
        : "border-sky-400/35 bg-slate-950/80 text-sky-100 hover:border-sky-300/70 hover:bg-slate-900"
    }`;

  const actBtnClass = (
    id: string,
    tone: "amber" | "sky" | "emerald" | "rose" | "purple",
    highlight = false,
  ) => {
    const isPressed = pressedAction === id;
    const toneStyles: Record<typeof tone, string> = {
      amber: "border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35",
      sky: "border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/35",
      emerald: "border-emerald-400/60 bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/40",
      rose: "border-rose-400/55 bg-rose-500/20 text-rose-200 hover:bg-rose-500/35",
      purple: "border-purple-400/55 bg-purple-500/20 text-purple-200 hover:bg-purple-500/35",
    };
    return `touch-none select-none flex flex-col items-center justify-center gap-0.5 rounded-sm border px-2 py-1.5 min-w-[50px] sm:px-2.5 sm:py-2 sm:min-w-[60px] text-[9px] sm:text-[10px] font-bold uppercase tracking-wider transition-all duration-100 cursor-pointer ${
      isPressed ? "scale-90 brightness-125 shadow-[0_0_16px_rgba(255,255,255,0.35)]" : ""
    } ${
      highlight
        ? "border-amber-300 bg-amber-400/90 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.65)] animate-pulse"
        : toneStyles[tone]
    }`;
  };

  return (
    <div
      className="pointer-events-auto flex w-full items-end justify-between gap-2 sm:gap-3"
      data-game-controls="onscreen"
    >
      {/* Directional Movement Pad */}
      <div className="grid shrink-0 grid-cols-[40px_40px_40px] gap-1 rounded-sm border border-slate-800/80 bg-slate-950/65 p-1.5 backdrop-blur-md sm:grid-cols-[44px_44px_44px] sm:gap-1.5 sm:p-2">
        <div />
        <button
          type="button"
          aria-label="Move Up"
          data-game-ctrl="up"
          className={dirBtnClass(hud.activeInputs.up)}
          {...holdProps("up")}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Left"
          data-game-ctrl="left"
          className={dirBtnClass(hud.activeInputs.left)}
          {...holdProps("left")}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="Move Down"
          data-game-ctrl="down"
          className={dirBtnClass(hud.activeInputs.down)}
          {...holdProps("down")}
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="Move Right"
          data-game-ctrl="right"
          className={dirBtnClass(hud.activeInputs.right)}
          {...holdProps("right")}
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex max-w-[228px] flex-wrap items-end justify-end gap-1.5 rounded-sm border border-slate-800/80 bg-slate-950/65 p-1.5 backdrop-blur-md sm:max-w-none sm:gap-2 sm:p-2">
        <button
          type="button"
          data-game-ctrl="sprint"
          className={`touch-none select-none flex min-w-[50px] flex-col items-center justify-center gap-0.5 rounded-sm border px-2 py-1.5 text-[9px] font-bold tracking-wider uppercase transition-all cursor-pointer sm:min-w-[60px] sm:px-2.5 sm:py-2 sm:text-[10px] ${
            hud.activeInputs.sprint
              ? "scale-95 border-cyan-300 bg-cyan-400 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.6)]"
              : "border-sky-400/45 bg-slate-900/85 text-sky-200 hover:border-sky-300"
          }`}
          {...holdProps("sprint")}
        >
          <Wind className="h-4 w-4" />
          <span>{translate(locale, "touch.sprint")}</span>
          <span className="text-[8px] opacity-75">SHIFT</span>
        </button>

        <button
          type="button"
          data-game-ctrl="jump"
          className={actBtnClass("jump", "sky")}
          {...tapAction("jump", "jump")}
        >
          <Upload className="h-4 w-4" />
          <span>{translate(locale, "touch.jump")}</span>
          <span className="text-[8px] opacity-75">SPACE</span>
        </button>

        <button
          type="button"
          data-game-ctrl="interact"
          className={actBtnClass("interact", "emerald", Boolean(hud.nearbyInteractableKey))}
          {...tapAction("interact", "interact")}
        >
          <Hand className="h-4 w-4" />
          <span>{translate(locale, "touch.interact")}</span>
          <span className="text-[8px] opacity-75">E</span>
        </button>

        <button
          type="button"
          data-game-ctrl="dash"
          className={actBtnClass("dash", "purple")}
          {...tapAction("dash", "dash")}
        >
          <Zap className="h-4 w-4" />
          <span>{translate(locale, "touch.dash")}</span>
          <span className="text-[8px] opacity-75">R</span>
        </button>

        <button
          type="button"
          data-game-ctrl="attack"
          className={actBtnClass("attack", "amber")}
          {...tapAction("attack", "strike")}
        >
          <Sword className="h-4 w-4" />
          <span>{translate(locale, "touch.strike")}</span>
          <span className="text-[8px] opacity-75">ENTER</span>
        </button>

        <button
          type="button"
          data-game-ctrl="special"
          className={actBtnClass("special", "rose", hud.resonance > 0)}
          {...tapAction("special", "shatter")}
        >
          <Flame className="h-4 w-4" />
          <span>{translate(locale, "touch.shatter")}</span>
          <span className="text-[8px] opacity-75">F</span>
        </button>

        {hud.whirlwindUnlocked ? (
          <button
            type="button"
            data-game-ctrl="whirlwind"
            disabled={hud.whirlwindCooldownRatio > 0.01}
            className={`${actBtnClass("whirlwind", "amber", hud.whirlwindCooldownRatio <= 0.01)} disabled:cursor-not-allowed disabled:opacity-55`}
            {...tapAction("whirlwind", "whirlwind")}
          >
            <Sword className="h-4 w-4" />
            <span>{translate(locale, "hud.spin")}</span>
            <span className="text-[8px] opacity-75">
              {hud.whirlwindCooldownRatio <= 0.01
                ? "Q"
                : `${Math.round((1 - hud.whirlwindCooldownRatio) * 100)}%`}
            </span>
          </button>
        ) : (
          <button
            type="button"
            data-game-ctrl="whirlwind-locked"
            disabled
            className="hidden sm:flex touch-none select-none min-w-[60px] cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-sm border border-slate-800 bg-slate-950/75 px-2.5 py-2 text-[10px] font-bold tracking-wider text-slate-500 uppercase opacity-70"
          >
            <Lock className="h-4 w-4" />
            <span>{translate(locale, "hud.spin")}</span>
            <span className="text-[8px]">{translate(locale, "common.locked")}</span>
          </button>
        )}

        {hud.healingUnlocked ? (
          <button
            type="button"
            data-game-ctrl="heal"
            disabled={hud.healingCooldownRatio > 0.01}
            className={`${actBtnClass("heal", "emerald", hud.healingCooldownRatio <= 0.01)} disabled:cursor-not-allowed disabled:opacity-55`}
            {...tapAction("heal", "heal")}
          >
            <Heart className="h-4 w-4" />
            <span>{translate(locale, "hud.heal")}</span>
            <span className="text-[8px] opacity-75">
              {hud.healingCooldownRatio <= 0.01
                ? "H"
                : `${Math.round((1 - hud.healingCooldownRatio) * 100)}%`}
            </span>
          </button>
        ) : (
          <button
            type="button"
            data-game-ctrl="heal-locked"
            disabled
            className="hidden sm:flex touch-none select-none min-w-[60px] cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-sm border border-slate-800 bg-slate-950/75 px-2.5 py-2 text-[10px] font-bold tracking-wider text-slate-500 uppercase opacity-70"
          >
            <Lock className="h-4 w-4" />
            <span>{translate(locale, "hud.heal")}</span>
            <span className="text-[8px]">{translate(locale, "common.locked")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
