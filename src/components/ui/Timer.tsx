"use client";

import React, { useEffect, useRef, useState } from "react";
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
 * Countdown timer (mm:ss) anchored to Date.now() so it stays accurate in background tabs,
 * fires onExpire once per countdown, and shifts to blush pink under 2 minutes.
 */
export function Timer({ seconds, label, onExpire, className }: TimerProps) {
  const normalized = Math.max(0, Math.floor(seconds));
  const [remaining, setRemaining] = useState(normalized);

  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  const endTimeRef = useRef<number>(0);
  const hasExpiredRef = useRef(false);

  useEffect(() => {
    endTimeRef.current = Date.now() + normalized * 1000;
    hasExpiredRef.current = false;

    const sync = () => {
      const next = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0 && !hasExpiredRef.current) {
        hasExpiredRef.current = true;
        onExpireRef.current?.();
      }
      return next;
    };

    if (sync() === 0) {
      return;
    }

    const id = setInterval(() => {
      if (sync() === 0) {
        clearInterval(id);
      }
    }, 250);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        if (sync() === 0) {
          clearInterval(id);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [normalized]);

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
          ? "bg-blush-soft text-blush-text"
          : "bg-brand-soft text-brand-text",
        className,
      )}
    >
      <Clock size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
      {label && <span className="font-semibold">{label}</span>}
      <span>{formatMMSS(remaining)}</span>
    </span>
  );
}
