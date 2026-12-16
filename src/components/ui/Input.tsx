"use client";

import React, { forwardRef, useId } from "react";
import { cn } from "./cn";

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  label?: string;
  hint?: string;
  error?: string;
  /** Set `currency` for a built-in ₹ prefix, or pass a custom prefix string/node. */
  variant?: "default" | "currency";
  prefix?: React.ReactNode;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

/**
 * Accessible form input with 44px height, optional ₹ currency prefix, and error state.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    variant = "default",
    prefix,
    leftIcon,
    rightSlot,
    id,
    className,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const resolvedPrefix = variant === "currency" ? "₹" : prefix;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-[13px] font-semibold text-ink"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          "flex min-h-[44px] items-center gap-2 rounded-md border bg-surface px-3 transition-colors",
          "focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25",
          error ? "border-danger" : "border-border-strong",
        )}
      >
        {leftIcon && (
          <span className="inline-flex shrink-0 text-muted">{leftIcon}</span>
        )}
        {resolvedPrefix && (
          <span className="shrink-0 text-[15px] font-bold text-muted select-none tnum">
            {resolvedPrefix}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn(
            "w-full min-w-0 bg-transparent py-2 text-[15px] text-ink placeholder:text-muted/80 focus:outline-none",
            variant === "currency" && "tnum font-semibold",
          )}
          {...props}
        />
        {rightSlot && <span className="inline-flex shrink-0">{rightSlot}</span>}
      </div>
      {error ? (
        <p className="text-[12px] font-semibold text-danger">{error}</p>
      ) : hint ? (
        <p className="text-[12px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

