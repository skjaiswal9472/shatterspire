import React from "react";

export interface GameButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  onHoverSound?: () => void;
  onClickSound?: () => void;
}

export function GameButton({
  variant = "primary",
  size = "md",
  className = "",
  onHoverSound,
  onClickSound,
  onMouseEnter,
  onClick,
  disabled,
  children,
  ...rest
}: GameButtonProps) {
  const base =
    "relative inline-flex items-center justify-center gap-2 font-semibold tracking-wide uppercase transition-all duration-150 select-none " +
    "border rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 " +
    "active:translate-y-0.5 disabled:opacity-40 disabled:pointer-events-none cursor-pointer";

  const sizes: Record<NonNullable<GameButtonProps["size"]>, string> = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-5 py-2.5 text-sm",
    lg: "px-7 py-3.5 text-base",
  };

  const variants: Record<NonNullable<GameButtonProps["variant"]>, string> = {
    primary:
      "bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 border-amber-200/80 shadow-[0_0_20px_rgba(245,158,11,0.35)] hover:from-amber-300 hover:to-amber-500 hover:shadow-[0_0_28px_rgba(251,191,36,0.55)]",
    secondary:
      "bg-slate-900/90 text-sky-200 border-sky-400/40 shadow-[inset_0_1px_0_rgba(56,189,248,0.25)] hover:bg-slate-800/95 hover:border-sky-300/80 hover:text-white",
    ghost:
      "bg-slate-950/60 text-slate-300 border-slate-700/80 hover:bg-slate-800/80 hover:text-white hover:border-slate-500",
    danger:
      "bg-rose-950/80 text-rose-200 border-rose-500/50 hover:bg-rose-900/90 hover:border-rose-400",
  };

  return (
    <button
      disabled={disabled}
      onMouseEnter={(e) => {
        if (!disabled) onHoverSound?.();
        onMouseEnter?.(e);
      }}
      onClick={(e) => {
        if (!disabled) onClickSound?.();
        onClick?.(e);
      }}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
