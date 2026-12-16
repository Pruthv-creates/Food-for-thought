"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "./cn";

export interface TimerProps {
  /** Initial countdown seconds. */
  seconds: number;
  /** Optional prefix label, e.g. "Closes in". */
  label?: string;
  onExpire?: () => void;
  className?: string;
}

function formatMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Countdown timer (mm:ss) that shifts to blush pink under 2 minutes.
 */
export function Timer({ seconds, label, onExpire, className }: TimerProps) {
  const normalized = Math.max(0, Math.floor(seconds));
  const [prevSeconds, setPrevSeconds] = useState(normalized);
  const [remaining, setRemaining] = useState(normalized);

  if (normalized !== prevSeconds) {
    setPrevSeconds(normalized);
    setRemaining(normalized);
  }

  useEffect(() => {
    if (remaining <= 0) {
      onExpire?.();
      return;
    }
    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [remaining, onExpire]);

  const isUrgent = remaining > 0 && remaining < 120;
  const isExpired = remaining === 0;

  return (
    <span
      role="timer"
      aria-live="off"
      data-urgent={isUrgent ? "true" : "false"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[13px] font-bold tnum transition-colors",
        isUrgent || isExpired
          ? "bg-blush-soft text-blush"
          : "bg-brand-soft text-brand",
        className,
      )}
    >
      <Clock size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
      {label && <span className="font-semibold">{label}</span>}
      <span>{formatMMSS(remaining)}</span>
    </span>
  );
}

