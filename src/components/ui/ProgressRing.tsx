import React from "react";
import { cn } from "./cn";

export type ProgressRingTone = "brand" | "fresh" | "blush";

export interface ProgressRingProps {
  /** Progress percentage from 0 to 100. */
  value: number;
  size?: number;
  strokeWidth?: number;
  tone?: ProgressRingTone;
  label?: string;
  sublabel?: string;
  className?: string;
}

const toneStroke: Record<ProgressRingTone, string> = {
  brand: "stroke-brand",
  fresh: "stroke-fresh",
  blush: "stroke-blush",
};

/**
 * Circular progress ring for milestones and protein/budget goals.
 */
export function ProgressRing({
  value,
  size = 76,
  strokeWidth = 7,
  tone = "fresh",
  label,
  sublabel,
  className,
}: ProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-border"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={cn("transition-[stroke-dashoffset] duration-300", toneStroke[tone])}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center tnum">
        <span className="text-[14px] font-extrabold leading-none text-ink">
          {label ?? `${Math.round(clamped)}%`}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[10px] font-semibold text-muted">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

