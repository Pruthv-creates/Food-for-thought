"use client";

import React from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "./cn";

export interface NumberStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  className?: string;
}

/**
 * Quantity / headcount stepper with 44px touch targets and tabular numbers.
 */
export function NumberStepper({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  label = "Quantity",
  className,
}: NumberStepperProps) {
  const canDec = value - step >= min;
  const canInc = value + step <= max;

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex items-center rounded-md border border-border-strong bg-surface shadow-card",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => canDec && onChange(value - step)}
        disabled={!canDec}
        aria-label={`Decrease ${label.toLowerCase()}`}
        className="inline-flex h-11 w-11 items-center justify-center rounded-l-md text-ink hover:bg-brand-soft hover:text-brand disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
      >
        <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <span className="min-w-[36px] px-2 text-center text-[15px] font-extrabold text-ink tnum">
        {value}
      </span>
      <button
        type="button"
        onClick={() => canInc && onChange(value + step)}
        disabled={!canInc}
        aria-label={`Increase ${label.toLowerCase()}`}
        className="inline-flex h-11 w-11 items-center justify-center rounded-r-md text-brand hover:bg-brand-soft disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
      >
        <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

